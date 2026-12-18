"""API de l'accompagnement étudiant : assistant de cours, planning de révision, progression."""

from collections import defaultdict
from datetime import timedelta

from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from assessments.models import Assessment, Grade
from courses.models import CourseDocument
from quizzes.generator import GenerationError, pick_documents
from quizzes.models import Quiz
from student.diagnosis import diagnose, on_20, r1, weighted_mean
from student.permissions import HasCompleteProfile
from student.views import visible_courses

from .assistant import reply
from .models import Conversation, Message, StudySession
from .planner import (
    EXAM_WINDOW,
    HORIZON_DAYS,
    SESSION_MINUTES,
    build_plan,
    day_slots,
    overlaps,
    preference_for,
    refresh_plan,
    to_minutes,
)

DAILY_MESSAGES = getattr(settings, 'COACH_DAILY_MESSAGES', 40)


class StudentView(APIView):
    permission_classes = [HasCompleteProfile]

    @property
    def student(self):
        return self.request.user.student


# --- Assistant de cours -------------------------------------------------------------------------

def conversation_row(c):
    return {
        'id': c.id, 'title': c.title, 'updated_at': c.updated_at,
        'course': {'id': c.course_id, 'title': c.course.title, 'subject': c.course.subject.name},
    }


def message_row(m):
    return {'id': m.id, 'role': m.role, 'content': m.content, 'created_at': m.created_at}


def messages_today(student):
    since = timezone.now() - timedelta(days=1)
    return Message.objects.filter(conversation__student=student, role=Message.Role.USER, created_at__gte=since).count()


# class ConversationListView(StudentView):
#     def get(self, request):
#         from quizzes.generator import is_configured

#         courses = (visible_courses(self.student).order_by('subject__name', 'title'))
#         conversations = Conversation.objects.filter(student=self.student).select_related('course__subject')[:50]
#         return Response({
#             'available': is_configured(),
#             'remaining_today': max(DAILY_MESSAGES - messages_today(self.student), 0),
#             'courses': [{'id': c.id, 'title': c.title, 'subject': c.subject.name, 'documents': c.documents_count}
#                         for c in courses],
#             'conversations': [conversation_row(c) for c in conversations],
#         })

#     def post(self, request):
#         course_id = request.data.get('course')
#         course = get_object_or_404(visible_courses(self.student), pk=course_id)
#         conversation = Conversation.objects.create(student=self.student, course=course, title=course.title)
#         return Response({**conversation_row(conversation), 'messages': []}, status=status.HTTP_201_CREATED)



class ConversationListView(StudentView):
    def get(self, request):
        from quizzes.ai import provider_status

        courses = visible_courses(self.student).order_by(
            'subject__name', 'title'
        )
        conversations = (
            Conversation.objects.filter(student=self.student)
            .select_related('course__subject')[:50]
        )

        return Response({
            'available': provider_status(refresh=True)['available'],
            'remaining_today': max(
                DAILY_MESSAGES - messages_today(self.student), 0
            ),
            'courses': [
                {
                    'id': c.id,
                    'title': c.title,
                    'subject': c.subject.name,
                    'documents': c.documents_count
                }
                for c in courses
            ],
            'conversations': [
                conversation_row(c) for c in conversations
            ],
        })

    def post(self, request):
        course_id = request.data.get('course')

        course = get_object_or_404(
            visible_courses(self.student),
            pk=course_id
        )

        conversation = Conversation.objects.create(
            student=self.student,
            course=course,
            title=course.title
        )

        return Response(
            {
                **conversation_row(conversation),
                'messages': []
            },
            status=status.HTTP_201_CREATED
        )



class ConversationDetailView(StudentView):
    def get_object(self, pk):
        return get_object_or_404(
            Conversation.objects.select_related('course__subject'), pk=pk, student=self.student)

    def get(self, request, pk):
        c = self.get_object(pk)
        return Response({**conversation_row(c), 'messages': [message_row(m) for m in c.messages.all()]})

    def delete(self, request, pk):
        self.get_object(pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AskSerializer(serializers.Serializer):
    content = serializers.CharField(max_length=4000, trim_whitespace=True)


class MessageCreateView(ConversationDetailView):
    def post(self, request, pk):
        conversation = self.get_object(pk)
        # Le cours doit toujours être visible (dépublié, changement de semestre…)
        if not visible_courses(self.student).filter(pk=conversation.course_id).exists():
            return Response({'detail': 'Ce cours n’est plus disponible.'}, status=status.HTTP_404_NOT_FOUND)
        data = AskSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        if messages_today(self.student) >= DAILY_MESSAGES:
            return Response({'detail': f'Limite de {DAILY_MESSAGES} questions par jour atteinte. Reviens demain !'},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)

        question = data.validated_data['content']
        history = [(m.role, m.content) for m in conversation.messages.all()] + [('user', question)]
        documents = [d for d in CourseDocument.objects.filter(course=conversation.course)
                     .order_by('chapter__order_number', 'id') if d.file.name.lower().endswith('.pdf')]
        kept, _ = pick_documents(documents)
        try:
            answer = reply(course=conversation.course, documents=kept, history=history)
        except GenerationError as exc:
            return Response({'detail': str(exc)}, status=exc.status)

        user_msg = Message.objects.create(conversation=conversation, role=Message.Role.USER, content=question)
        bot_msg = Message.objects.create(conversation=conversation, role=Message.Role.ASSISTANT, content=answer)
        if conversation.messages.count() == 2:
            conversation.title = question[:120]
        conversation.save()  # met à jour updated_at
        return Response({'question': message_row(user_msg), 'answer': message_row(bot_msg),
                         'title': conversation.title}, status=status.HTTP_201_CREATED)


# --- Planning de révision -----------------------------------------------------------------------

class DaySerializer(serializers.Serializer):
    start = serializers.TimeField(format='%H:%M')
    minutes = serializers.ChoiceField(choices=[0, 45, 90, 135, 180])

    def validate(self, day):
        row = {'start': day['start'].strftime('%H:%M'), 'minutes': day['minutes']}
        slots = day_slots(row)
        if slots and slots[-1] + SESSION_MINUTES > 24 * 60:
            raise serializers.ValidationError('La journée dépasse minuit : commence plus tôt ou réduis la durée.')
        return row


class PreferenceSerializer(serializers.Serializer):
    week = DaySerializer(many=True)

    def validate_week(self, week):
        if len(week) != 7:
            raise serializers.ValidationError('Indique les sept jours de la semaine.')
        if not any(d['minutes'] for d in week):
            raise serializers.ValidationError('Garde au moins un jour de révision.')
        return week


class SessionSerializer(serializers.Serializer):
    done = serializers.BooleanField(required=False)
    date = serializers.DateField(required=False)
    start = serializers.TimeField(required=False)

    def validate(self, data):
        session = self.instance
        if 'date' not in data and 'start' not in data:
            return data
        if session.done:
            raise serializers.ValidationError('Cette séance est déjà faite : elle ne peut plus être déplacée.')
        today = timezone.localdate()
        day, start = data.get('date', session.date), data.get('start', session.start)
        if not today <= day < today + timedelta(days=HORIZON_DAYS):
            raise serializers.ValidationError('Choisis un jour parmi les sept prochains.')
        begin = to_minutes(start)
        if begin + session.minutes > 24 * 60:
            raise serializers.ValidationError('La séance dépasserait minuit.')
        others = StudySession.objects.filter(student=session.student, date=day).exclude(pk=session.pk)
        if any(overlaps(begin, s, session.minutes) for s in others):
            raise serializers.ValidationError('Tu as déjà une séance à cette heure-là.')
        return data


def session_row(s):
    end = to_minutes(s.start) + s.minutes
    return {
        'id': s.id, 'date': s.date, 'start': s.start.strftime('%H:%M'), 'end': f'{end // 60:02d}:{end % 60:02d}',
        'kind': s.kind, 'kind_label': s.get_kind_display(), 'minutes': s.minutes,
        'reason': s.reason, 'done': s.done, 'pinned': s.pinned,
        'subject': {'id': s.subject_id, 'name': s.subject.name},
        'course': {'id': s.course_id, 'title': s.course.title} if s.course_id else None,
        'chapter': {'id': s.chapter_id, 'title': s.chapter.title, 'order': s.chapter.order_number}
        if s.chapter_id else None,
    }


class PlanningView(StudentView):
    def payload(self):
        today = timezone.localdate()
        mine = StudySession.objects.filter(student=self.student)
        sessions = list(mine.filter(date__gte=today, date__lt=today + timedelta(days=HORIZON_DAYS))
                        .select_related('subject', 'course', 'chapter'))
        recent = mine.filter(date__gte=today - timedelta(days=7), date__lt=today)
        yesterday = mine.filter(date=today - timedelta(days=1))
        exams = (Assessment.objects.filter(subject__semester=self.student.semester_id, assessment_date__gte=today,
                                           assessment_date__lte=today + timedelta(days=EXAM_WINDOW))
                 .exclude(grades__student=self.student).select_related('subject').order_by('assessment_date', 'id'))
        return {
            'preferences': {'week': preference_for(self.student).week},
            'today': today,
            'sessions': [session_row(s) for s in sessions],
            'exams': [
                {
                    'id': a.id, 'title': a.title, 'kind': a.get_kind_display(), 'date': a.assessment_date,
                    'days_left': (a.assessment_date - today).days,
                    'subject': {'id': a.subject_id, 'name': a.subject.name},
                    'minutes': sum(s.minutes for s in sessions
                                   if s.subject_id == a.subject_id and s.date <= a.assessment_date),
                }
                for a in exams
            ],
            'last_week': {'planned': recent.count(), 'done': recent.filter(done=True).count()},
            'missed_yesterday': yesterday.filter(done=False).count(),
        }

    def get(self, request):
        refresh_plan(self.student)
        return Response(self.payload())

    def post(self, request):
        data = PreferenceSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        pref = preference_for(self.student)
        pref.week = data.validated_data['week']
        pref.save(update_fields=['week'])
        build_plan(self.student)
        return Response(self.payload())


class SessionView(StudentView):
    """PATCH : cocher une séance, ou la déplacer (elle reste alors à sa place aux recalculs suivants)."""

    def patch(self, request, pk):
        session = get_object_or_404(StudySession.objects.select_related('subject', 'course', 'chapter'),
                                    pk=pk, student=self.student)
        ser = SessionSerializer(session, data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        if 'done' in data:
            session.done = data['done']
            session.done_at = timezone.now() if session.done else None
        if 'date' in data or 'start' in data:
            session.date = data.get('date', session.date)
            session.start = data.get('start', session.start)
            session.pinned = True
        session.save()
        return Response(session_row(session))


# --- Progression --------------------------------------------------------------------------------

class ProgressView(StudentView):
    def get(self, request):
        student = self.student
        report = diagnose(student)
        subjects = {r['id']: r for r in report['subjects']}
        grades = (Grade.objects.filter(student=student, assessment__subject_id__in=subjects)
                  .select_related('assessment__subject').order_by('assessment__assessment_date', 'id'))

        # Moyenne générale « telle qu'elle était » après chaque note : même calcul que le diagnostic.
        per_subject = defaultdict(list)
        timeline = []
        for g in grades:
            a = g.assessment
            value = on_20(g.score, a.max_score)
            per_subject[a.subject_id].append((value, float(a.weight)))
            averages = [(weighted_mean(v), subjects[sid]['coefficient']) for sid, v in per_subject.items()]
            timeline.append({
                'date': a.assessment_date, 'subject_id': a.subject_id, 'subject': a.subject.name,
                'title': a.title, 'value': r1(value), 'general': r1(weighted_mean(averages)),
            })

        series = defaultdict(list)
        for point in timeline:
            series[point['subject_id']].append({'date': point['date'], 'value': point['value'],
                                                'title': point['title']})

        quizzes = (Quiz.objects.filter(owner=request.user, submitted_at__isnull=False)
                   .select_related('course__subject').order_by('submitted_at'))
        practice = defaultdict(lambda: {'count': 0, 'ratio': 0.0})
        for q in quizzes:
            if not q.total:
                continue
            p = practice[q.course.subject_id]
            p['count'] += 1
            p['ratio'] += q.score / q.total

        today = timezone.localdate()
        weeks = []
        for i in range(3, -1, -1):
            start = today - timedelta(days=today.weekday() + 7 * i)
            end = start + timedelta(days=7)
            done = StudySession.objects.filter(student=student, done=True, date__gte=start, date__lt=end)
            weeks.append({
                'start': start,
                'sessions': done.count(),
                'minutes': sum(done.values_list('minutes', flat=True)),
                'quizzes': quizzes.filter(submitted_at__date__gte=start, submitted_at__date__lt=end).count(),
            })

        month_ago = today - timedelta(days=30)
        before = [p['general'] for p in timeline if p['date'] <= month_ago]
        return Response({
            'general_average': report['general_average'],
            'provisional_average': report['provisional_average'],
            'data_sufficient': report['data_sufficient'],
            'month_ago_average': before[-1] if before else None,
            'timeline': timeline,
            'subjects': [
                {
                    'id': r['id'], 'name': r['name'], 'coefficient': r['coefficient'], 'average': r['average'],
                    'status': r['status'], 'trend': r['trend'], 'series': series.get(r['id'], []),
                    'practice': {
                        'count': practice[r['id']]['count'],
                        'average': round(practice[r['id']]['ratio'] / practice[r['id']]['count'] * 100)
                        if practice[r['id']]['count'] else None,
                    },
                }
                for r in report['subjects']
            ],
            'weeks': weeks,
            'totals': {
                'grades': len(timeline),
                'quizzes': quizzes.count(),
                'sessions_done': StudySession.objects.filter(student=student, done=True).count(),
                'questions': Message.objects.filter(conversation__student=student, role=Message.Role.USER).count(),
            },
        })

