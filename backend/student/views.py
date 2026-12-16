from django.db.models import Count, Prefetch
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework.generics import RetrieveAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from academics.models import Subject
from assessments.models import Assessment, Grade, GradeHistory
from courses.models import Course, CourseDocument
from notifications.models import Notification

from .diagnosis import diagnose
from .insights import enrich
from .permissions import HasCompleteProfile, IsStudent
from .serializers import (
    CourseDetailSerializer,
    CourseSummarySerializer,
    GradeSerializer,
    SubjectWithCoursesSerializer,
)


def visible_courses(student):
    """Cours publiés du semestre de l'étudiant : la seule source autorisée pour les cours et les PDF."""
    return (
        Course.objects.filter(subject__semester_id=student.semester_id, is_published=True)
        .select_related('subject', 'teacher__user')
        .annotate(chapters_count=Count('chapters', distinct=True), documents_count=Count('documents', distinct=True))
    )


def own_grades(student):
    """Uniquement les notes de l'étudiant connecté (V04)."""
    return (
        Grade.objects.filter(student=student)
        .select_related('assessment__subject', 'assessment__chapter')
        .prefetch_related(Prefetch('history', queryset=GradeHistory.objects.order_by('modified_at')))
    )


class DashboardView(APIView):
    permission_classes = [IsStudent]

    def get(self, request):
        student = request.user.student
        unread = Notification.objects.filter(user=request.user, is_read=False).count()
        if not student.is_profile_complete:
            return Response({'profile_complete': False, 'unread_notifications': unread})
        if not student.is_enrolled:
            # Demande en attente ou refusée : aucune donnée de l'établissement n'est exposée.
            return Response({'profile_complete': True, 'enrolled': False, 'unread_notifications': unread})

        report = diagnose(student)
        by_id = {s['id']: s for s in report['subjects']}
        priorities = [by_id[pk] for pk in report['priorities'][:3]]
        recent_grades = own_grades(student).order_by('-assessment__assessment_date', '-id')[:5]
        recent_courses = visible_courses(student).order_by('-publication_date')[:4]
        today = timezone.localdate()
        upcoming = (
            Assessment.objects.filter(subject__semester_id=student.semester_id, assessment_date__gte=today)
            .exclude(grades__student=student)
            .select_related('subject')
            .order_by('assessment_date')[:5]
        )
        return Response({
            'profile_complete': True,
            'unread_notifications': unread,
            'diagnosis': {
                'data_sufficient': report['data_sufficient'],
                'message': report['message'],
                'general_average': report['general_average'],
                'provisional_average': report['provisional_average'],
                'total_grades': report['total_grades'],
                'subjects_evaluated': report['subjects_evaluated'],
                'subjects_total': report['subjects_total'],
            },
            'priorities': [
                {k: s[k] for k in ('id', 'name', 'average', 'status', 'trend', 'coefficient', 'factors')}
                for s in priorities
            ],
            'subjects': [
                {k: s[k] for k in ('id', 'name', 'average', 'status', 'coefficient')} for s in report['subjects']
            ],
            'recent_grades': GradeSerializer(recent_grades, many=True).data,
            'recent_courses': CourseSummarySerializer(recent_courses, many=True).data,
            'upcoming_assessments': [
                {
                    'id': a.id, 'title': a.title, 'kind': a.get_kind_display(), 'date': a.assessment_date,
                    'subject': a.subject.name, 'days_left': (a.assessment_date - today).days,
                }
                for a in upcoming
            ],
        })


class SubjectsView(APIView):
    """Matières du semestre avec leurs cours publiés (UC03)."""

    permission_classes = [HasCompleteProfile]

    def get(self, request):
        student = request.user.student
        by_subject = {}
        for course in visible_courses(student).order_by('-publication_date'):
            by_subject.setdefault(course.subject_id, []).append(course)
        subjects = Subject.objects.filter(semester_id=student.semester_id).order_by('-coefficient', 'name')
        data = SubjectWithCoursesSerializer(subjects, many=True, context={'courses_by_subject': by_subject}).data
        return Response({'semester': str(student.semester), 'subjects': data})


class CourseDetailView(RetrieveAPIView):
    permission_classes = [HasCompleteProfile]
    serializer_class = CourseDetailSerializer

    def get_queryset(self):
        return visible_courses(self.request.user.student).prefetch_related('chapters', 'documents')


class DocumentFileView(APIView):
    """Sert le PDF uniquement si le cours est visible pour l'étudiant ; sinon 404 (on ne révèle rien)."""

    permission_classes = [HasCompleteProfile]

    def get(self, request, pk):
        courses = visible_courses(request.user.student).values('id')
        doc = CourseDocument.objects.filter(pk=pk, course__in=courses).first()
        if doc is None or not doc.file:
            raise Http404
        try:
            handle = doc.file.open('rb')
        except FileNotFoundError as exc:
            raise Http404 from exc
        filename = f'{doc.title}.pdf'
        return FileResponse(handle, content_type='application/pdf', filename=filename)


class GradesView(APIView):
    """Notes de l'étudiant connecté, regroupées par matière (UC04)."""

    permission_classes = [HasCompleteProfile]

    def get(self, request):
        student = request.user.student
        grades = own_grades(student).order_by('assessment__assessment_date', 'id')
        groups = {}
        for g in grades:
            s = g.assessment.subject
            groups.setdefault(s.id, {'id': s.id, 'name': s.name, 'coefficient': float(s.coefficient), 'grades': []})
            groups[s.id]['grades'].append(g)

        report = diagnose(student) if student.semester_id else None
        averages = {s['id']: s['average'] for s in report['subjects']} if report else {}
        subjects = []
        for group in groups.values():
            group['average'] = averages.get(group['id'])
            group['grades'] = GradeSerializer(group['grades'], many=True).data
            subjects.append(group)
        subjects.sort(key=lambda s: s['name'])
        return Response({
            'subjects': subjects,
            'total': sum(len(s['grades']) for s in subjects),
            'general_average': report['general_average'] if report else None,
            'data_sufficient': report['data_sufficient'] if report else False,
        })


class DiagnosisView(APIView):
    permission_classes = [HasCompleteProfile]

    def get(self, request):
        student = request.user.student
        return Response(enrich(student, diagnose(student)))
