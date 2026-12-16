"""
QCM d'entraînement : un étudiant (inscription validée) sur les cours publiés de son semestre,
un enseignant sur ses propres cours. Chacun ne voit que ses QCM.

Deux moteurs :
- « ai » : un vrai modèle d'IA (Ollama/Qwen open source, ou Claude) lit le texte du cours et rédige
  les questions ; la génération tourne en tâche de fond et le navigateur suit l'avancement ;
- « free » : sans IA, banque de questions de l'enseignant + questions tirées du texte des PDF.
"""

import random
from datetime import timedelta

from django.conf import settings
from django.db.models import Count, Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from courses.models import Chapter, Course, CourseDocument

from .ai import provider_status
from .generator import GenerationError
from .local import LocalGenerationError, build as build_local
from .models import BankQuestion, Quiz
from .tasks import start_generation

FREE_ENGINE = 'gratuit'


def allowed_courses(user):
    """Cours sur lesquels l'utilisateur peut s'entraîner (None = aucun accès)."""
    if user.role == User.Role.STUDENT:
        student = getattr(user, 'student', None)
        if student and student.is_enrolled:
            return Course.objects.filter(subject__semester_id=student.semester_id, is_published=True)
    if user.role == User.Role.TEACHER:
        teacher = getattr(user, 'teacher', None)
        if teacher and teacher.institution.is_active:
            from teacher.permissions import assigned_subjects
            return Course.objects.filter(subject__in=assigned_subjects(teacher))
    return None


class CanPractice(BasePermission):
    message = 'Les QCM sont disponibles une fois ton inscription validée par ton établissement.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and allowed_courses(request.user) is not None)


class GenerateSerializer(serializers.Serializer):
    course = serializers.IntegerField()
    chapter = serializers.IntegerField(required=False, allow_null=True)
    difficulty = serializers.ChoiceField(choices=Quiz.Difficulty.choices, default=Quiz.Difficulty.MEDIUM)
    count = serializers.IntegerField(min_value=3, default=10)
    kind = serializers.ChoiceField(choices=Quiz.Kind.choices, default=Quiz.Kind.SINGLE)
    # ai = modèle d'IA configuré (QUIZ_AI_PROVIDER) ; free = banque de l'enseignant + texte des PDF, sans IA.
    engine = serializers.ChoiceField(choices=['ai', 'free'], required=False)

    def validate_count(self, value):
        if value > settings.QUIZ_MAX_QUESTIONS:
            raise serializers.ValidationError(f'{settings.QUIZ_MAX_QUESTIONS} questions au maximum.')
        return value


class AnswerField(serializers.Field):
    """Une réponse : null (sans réponse), un indice, ou une liste d'indices (choix multiples)."""

    def to_internal_value(self, data):
        if data is None or data == -1:
            return []
        values = data if isinstance(data, list) else [data]
        if not all(isinstance(v, int) and not isinstance(v, bool) and 0 <= v <= 3 for v in values):
            raise serializers.ValidationError('Réponse invalide.')
        return sorted(set(values))


class SubmitSerializer(serializers.Serializer):
    answers = serializers.ListField(child=AnswerField(allow_null=True))


def correct_set(question):
    """Bonnes réponses d'une question (les anciens QCM stockaient un seul indice « answer »)."""
    return sorted(question['answers']) if 'answers' in question else [question['answer']]


def expire_if_stale(quiz):
    """Une génération interrompue (serveur redémarré…) ne reste pas « en cours » indéfiniment."""
    limit = timedelta(seconds=settings.OLLAMA_TIMEOUT * 3 + 120)
    if quiz.status == Quiz.Status.GENERATING and timezone.now() - quiz.updated_at > limit:
        quiz.status, quiz.error = Quiz.Status.FAILED, 'La génération a été interrompue. Relance un nouveau QCM.'
        quiz.save(update_fields=['status', 'error', 'updated_at'])
    return quiz


def quiz_summary(quiz):
    return {
        'id': quiz.id,
        'title': quiz.title,
        'course': {'id': quiz.course_id, 'title': quiz.course.title, 'subject': quiz.course.subject.name},
        'chapter': {'id': quiz.chapter_id, 'title': quiz.chapter.title} if quiz.chapter_id else None,
        'difficulty': quiz.difficulty,
        'difficulty_label': quiz.get_difficulty_display(),
        'kind': quiz.kind,
        'kind_label': quiz.get_kind_display(),
        'status': quiz.status,
        'requested': quiz.requested or quiz.total,
        'progress': len(quiz.questions),
        'error': quiz.error,
        'warning': quiz.warning,
        'total': quiz.total if quiz.status == Quiz.Status.READY else 0,
        'score': quiz.score,
        'created_at': quiz.created_at,
        'submitted_at': quiz.submitted_at,
    }


def quiz_detail(quiz):
    """Les bonnes réponses, explications et passages du cours ne partent qu'une fois le QCM soumis."""
    data = {**quiz_summary(quiz), 'sources': quiz.sources, 'model': quiz.model, 'questions': []}
    if quiz.status != Quiz.Status.READY:
        return data
    done = quiz.submitted_at is not None
    review = {}
    for i, q in enumerate(quiz.questions):
        item = {'question': q['question'], 'choices': q['choices'], 'notion': q.get('notion', ''),
                'multiple': len(correct_set(q)) > 1 or quiz.kind == Quiz.Kind.MULTIPLE}
        if done:
            given = quiz.answers[i] if i < len(quiz.answers or []) else []
            given = given if isinstance(given, list) else ([] if given is None else [given])
            answers = correct_set(q)
            item.update(answers=answers, answer=answers[0], given=given, correct=sorted(given) == answers,
                        explanation=q.get('explanation', ''), page=q.get('page'), document=q.get('document'),
                        passage=q.get('passage', ''))
            if not item['correct']:
                key = item['notion'] or 'Notions générales du cours'
                entry = review.setdefault(key, {'notion': key, 'questions': [], 'pages': []})
                entry['questions'].append(i + 1)
                where = {'document': q.get('document'), 'page': q.get('page')}
                if q.get('page') and where not in entry['pages']:
                    entry['pages'].append(where)
        data['questions'].append(item)
    if done:
        data['review'] = list(review.values())
    return data


def generations_today(user):
    """Seules les générations par IA sont limitées par jour."""
    return (Quiz.objects.filter(owner=user, created_at__gte=timezone.now() - timedelta(days=1))
            .exclude(model=FREE_ENGINE).count())


def free_quiz(*, course, chapter, documents, difficulty, count):
    """QCM sans IA : questions de l'enseignant d'abord, complétées par celles tirées du texte des PDF."""
    bank = BankQuestion.objects.filter(course=course).select_related('chapter')
    if chapter:
        bank = bank.filter(chapter=chapter)
    picked = [q.as_quiz_item() for q in bank.order_by('?')[:count]]
    generated, problem = [], None
    if len(picked) < count and documents:
        extra = Chapter.objects.filter(course__subject=course.subject).exclude(pk=getattr(chapter, 'pk', None))
        try:
            generated = build_local(course=course, chapter=chapter, documents=documents,
                                    count=count - len(picked), difficulty=difficulty,
                                    extra_headings=[c.title for c in extra])
        except LocalGenerationError as exc:
            problem = str(exc)
    questions = picked + generated
    if len(questions) < 3:
        raise GenerationError(
            problem or 'Pas assez de contenu pour un QCM gratuit : ajoute des PDF au cours, '
            'ou demande à l’enseignant de remplir la banque de questions.', 422)
    random.shuffle(questions)
    return questions


class QuizListView(APIView):
    permission_classes = [IsAuthenticated, CanPractice]

    def get(self, request):
        courses = (
            allowed_courses(request.user)
            .select_related('subject')
            .prefetch_related(Prefetch('chapters', Chapter.objects.annotate(
                docs=Count('documents', distinct=True), bank=Count('bank_questions', distinct=True))))
            .annotate(docs=Count('documents', distinct=True), bank=Count('bank_questions', distinct=True))
            .order_by('subject__name', 'title')
        )
        quizzes = [expire_if_stale(q) for q in
                   Quiz.objects.filter(owner=request.user).select_related('course__subject', 'chapter')[:50]]
        done = [q for q in quizzes if q.score is not None and q.total]
        return Response({
            'available': True,
            'ai': provider_status(),
            'max_questions': settings.QUIZ_MAX_QUESTIONS,
            'remaining_today': max(settings.QUIZ_DAILY_LIMIT - generations_today(request.user), 0),
            'daily_limit': settings.QUIZ_DAILY_LIMIT,
            'courses': [
                {
                    'id': c.id, 'title': c.title, 'subject': c.subject.name, 'documents': c.docs, 'bank': c.bank,
                    'chapters': [{'id': ch.id, 'title': ch.title, 'order': ch.order_number, 'documents': ch.docs,
                                  'bank': ch.bank} for ch in c.chapters.all()],
                }
                for c in courses
            ],
            'quizzes': [quiz_summary(q) for q in quizzes],
            'stats': {
                'completed': len(done),
                'average': round(sum(q.score / q.total for q in done) / len(done) * 100) if done else None,
            },
        })

    def post(self, request):
        data = GenerateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        data = data.validated_data
        # Droits : seuls les cours accessibles à l'utilisateur (sinon 404, sans rien révéler).
        course = get_object_or_404(allowed_courses(request.user).select_related('subject'), pk=data['course'])
        chapter = None
        documents = CourseDocument.objects.filter(course=course).order_by('chapter__order_number', 'id')
        if data.get('chapter'):
            chapter = get_object_or_404(Chapter, pk=data['chapter'], course=course)
            documents = documents.filter(chapter=chapter)
        documents = [d for d in documents if d.file.name.lower().endswith('.pdf')]
        ai = provider_status()
        engine = data.get('engine') or ('ai' if ai['available'] else 'free')
        scope = chapter.title if chapter else course.title
        common = dict(owner=request.user, course=course, chapter=chapter, difficulty=data['difficulty'],
                      sources=[{'id': d.id, 'title': d.title} for d in documents])

        if engine == 'free':
            try:
                questions = free_quiz(course=course, chapter=chapter, documents=documents,
                                      difficulty=data['difficulty'], count=data['count'])
            except GenerationError as exc:
                return Response({'detail': str(exc)}, status=exc.status)
            quiz = Quiz.objects.create(**common, title=f'QCM — {scope}', questions=questions, model=FREE_ENGINE,
                                       kind=Quiz.Kind.SINGLE, requested=data['count'], status=Quiz.Status.READY)
            return Response(quiz_detail(quiz), status=status.HTTP_201_CREATED)

        if not ai['available']:
            return Response({'detail': f'Le modèle d’IA n’est pas disponible : {ai["reason"]}'},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if not documents and not (course.description.strip() or (chapter and chapter.summary.strip())):
            where = 'ce chapitre' if chapter else 'ce cours'
            return Response({'detail': f'Aucun support dans {where} : l’IA n’a aucun contenu sur lequel s’appuyer.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if generations_today(request.user) >= settings.QUIZ_DAILY_LIMIT:
            return Response({'detail': f'Limite de {settings.QUIZ_DAILY_LIMIT} QCM par IA et par jour atteinte. '
                                       'Le mode sans IA reste disponible.'},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)
        running = Quiz.objects.filter(owner=request.user, status=Quiz.Status.GENERATING)
        if any(expire_if_stale(q).status == Quiz.Status.GENERATING for q in running):
            return Response({'detail': 'Un QCM est déjà en cours de génération : attends qu’il soit prêt.'},
                            status=status.HTTP_409_CONFLICT)

        quiz = Quiz.objects.create(**common, title=f'QCM — {scope}', questions=[], model=ai['model'],
                                   kind=data['kind'], requested=data['count'], status=Quiz.Status.GENERATING)
        start_generation(quiz, documents)
        quiz.refresh_from_db()
        return Response(quiz_detail(quiz), status=status.HTTP_202_ACCEPTED)


class QuizDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_quiz(self, request, pk):
        quiz = get_object_or_404(Quiz.objects.select_related('course__subject', 'chapter'), pk=pk, owner=request.user)
        return expire_if_stale(quiz)

    def get(self, request, pk):
        return Response(quiz_detail(self.get_quiz(request, pk)))

    def delete(self, request, pk):
        self.get_quiz(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class QuizSubmitView(QuizDetailView):
    def post(self, request, pk):
        quiz = self.get_quiz(request, pk)
        if quiz.status != Quiz.Status.READY:
            return Response({'detail': 'Ce QCM n’est pas encore prêt.'}, status=status.HTTP_409_CONFLICT)
        if quiz.submitted_at:
            return Response({'detail': 'Ce QCM a déjà été corrigé.'}, status=status.HTTP_409_CONFLICT)
        data = SubmitSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        answers = [a or [] for a in data.validated_data['answers']][:quiz.total]
        answers += [[]] * (quiz.total - len(answers))
        quiz.answers = answers
        quiz.score = sum(given == correct_set(q) for given, q in zip(answers, quiz.questions))
        quiz.submitted_at = timezone.now()
        quiz.save(update_fields=['answers', 'score', 'submitted_at'])
        return Response(quiz_detail(quiz))


# ------------------------------------------------------------------ Banque de questions (enseignant)

class BankQuestionSerializer(serializers.ModelSerializer):
    chapter_title = serializers.CharField(source='chapter.title', read_only=True, default=None)

    class Meta:
        model = BankQuestion
        fields = ['id', 'course', 'chapter', 'chapter_title', 'question', 'choices', 'answer', 'explanation',
                  'notion', 'created_at']
        read_only_fields = ['course', 'created_at']

    def validate_choices(self, value):
        choices = [str(c).strip() for c in value if str(c).strip()]
        if not 2 <= len(choices) <= 4:
            raise serializers.ValidationError('Donne entre 2 et 4 propositions.')
        if len({c.lower() for c in choices}) != len(choices):
            raise serializers.ValidationError('Les propositions doivent être différentes.')
        return choices

    def validate(self, attrs):
        choices = attrs.get('choices', getattr(self.instance, 'choices', []))
        answer = attrs.get('answer', getattr(self.instance, 'answer', None))
        if answer is None or not 0 <= answer < len(choices):
            raise serializers.ValidationError({'answer': 'Indique laquelle des propositions est la bonne.'})
        chapter = attrs.get('chapter')
        course = self.context['course']
        if chapter and chapter.course_id != course.id:
            raise serializers.ValidationError({'chapter': 'Ce chapitre n’appartient pas à ce cours.'})
        return attrs


def teacher_course(request, course_id):
    if request.user.role != User.Role.TEACHER:
        return None
    courses = allowed_courses(request.user)
    return get_object_or_404(courses, pk=course_id) if courses is not None else None


class BankListView(APIView):
    """GET/POST /api/quizzes/bank/?course=<id> — l'enseignant gère les questions de ses cours."""

    permission_classes = [IsAuthenticated]

    def course(self, request):
        course_id = request.query_params.get('course') or request.data.get('course')
        if not str(course_id or '').isdigit():
            raise serializers.ValidationError({'course': 'Cours manquant.'})
        course = teacher_course(request, int(course_id))
        if course is None:
            self.permission_denied(request, message='Seul l’enseignant du cours gère sa banque de questions.')
        return course

    def get(self, request):
        course = self.course(request)
        qs = BankQuestion.objects.filter(course=course).select_related('chapter')
        return Response(BankQuestionSerializer(qs, many=True).data)

    def post(self, request):
        course = self.course(request)
        ser = BankQuestionSerializer(data=request.data, context={'course': course})
        ser.is_valid(raise_exception=True)
        ser.save(course=course, author=request.user)
        return Response(ser.data, status=status.HTTP_201_CREATED)


class BankDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, request, pk):
        question = get_object_or_404(BankQuestion.objects.select_related('course', 'chapter'), pk=pk)
        if teacher_course(request, question.course_id) is None:
            self.permission_denied(request)
        return question

    def patch(self, request, pk):
        question = self.get_object(request, pk)
        ser = BankQuestionSerializer(question, data=request.data, partial=True, context={'course': question.course})
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)

    def delete(self, request, pk):
        self.get_object(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
