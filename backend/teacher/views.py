from datetime import timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Count, Max, Prefetch
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from assessments.models import Assessment, Grade, GradeHistory
from assessments.services import record_grade
from courses.models import Chapter, Course, CourseDocument

from .permissions import IsTeacher, assigned_subjects, subject_students
from .serializers import (
    AssessmentSerializer,
    ChapterSerializer,
    CourseSerializer,
    DocumentSerializer,
    GradeBatchSerializer,
)
from .stats import class_report


class TeacherView(APIView):
    permission_classes = [IsTeacher]

    @property
    def teacher(self):
        return self.request.user.teacher

    def subjects(self):
        return assigned_subjects(self.teacher)

    def my_courses(self):
        return Course.objects.filter(subject__in=self.subjects()).select_related('subject')

    def my_assessments(self):
        return (
            Assessment.objects.filter(subject__in=self.subjects())
            .select_related('subject', 'chapter')
            .annotate(graded_count=Count('grades', distinct=True))
        )

    def students_count(self, subjects):
        from accounts.models import Student

        counts = dict(
            Student.objects.enrolled().filter(semester__in=[s.semester_id for s in subjects])
            .values_list('semester').annotate(n=Count('id'))
        )
        return {s.id: counts.get(s.semester_id, 0) for s in subjects}

    def ctx(self, **extra):
        return {'subjects': self.subjects(), 'request': self.request, **extra}


def subject_info(subject, **extra):
    return {
        'id': subject.id, 'name': subject.name, 'coefficient': float(subject.coefficient),
        'semester': subject.semester.name, 'program': subject.semester.program.name, **extra,
    }


class DashboardView(TeacherView):
    def get(self, request):
        subjects = list(self.subjects().order_by('semester__program__name', 'semester__order', 'name'))
        counts = self.students_count(subjects)
        today = timezone.localdate()
        assessments = list(self.my_assessments().order_by('assessment_date'))

        rows = []
        for subject in subjects:
            summary, _ = class_report(subject)
            courses = Course.objects.filter(subject=subject)
            rows.append(subject_info(
                subject,
                students=counts[subject.id],
                courses=courses.filter(is_published=True).count(),
                drafts=courses.filter(is_published=False).count(),
                assessments=sum(1 for a in assessments if a.subject_id == subject.id),
                class_average=summary['class_average'],
                at_risk=summary['at_risk'],
            ))

        def brief(a):
            return {
                'id': a.id, 'title': a.title, 'kind': a.get_kind_display(), 'date': a.assessment_date,
                'subject': a.subject.name, 'graded': a.graded_count, 'students': counts.get(a.subject_id, 0),
                'days_left': (a.assessment_date - today).days,
            }

        to_grade = [brief(a) for a in assessments
                    if a.assessment_date <= today and a.graded_count < counts.get(a.subject_id, 0)]
        upcoming = [brief(a) for a in assessments if today < a.assessment_date <= today + timedelta(days=30)]
        return Response({
            'subjects': rows,
            'to_grade': to_grade[-6:][::-1],
            'upcoming': upcoming[:6],
            'totals': {
                'subjects': len(rows),
                'students': sum(counts[s.id] for s in subjects),
                'at_risk': sum(r['at_risk'] for r in rows),
                'to_grade': len(to_grade),
            },
        })


class SubjectListView(TeacherView):
    def get(self, request):
        subjects = list(self.subjects().order_by('semester__program__name', 'semester__order', 'name'))
        counts = self.students_count(subjects)
        return Response([subject_info(s, students=counts[s.id]) for s in subjects])


class SubjectDetailView(TeacherView):
    def get(self, request, pk):
        subject = get_object_or_404(self.subjects(), pk=pk)
        counts = self.students_count([subject])
        summary, _ = class_report(subject)
        courses = (
            Course.objects.filter(subject=subject)
            .annotate(chapters_count=Count('chapters', distinct=True), documents_count=Count('documents', distinct=True))
            .order_by('-publication_date')
        )
        assessments = self.my_assessments().filter(subject=subject).order_by('-assessment_date')
        chapters = Chapter.objects.filter(course__subject=subject).select_related('course').order_by(
            'course__title', 'order_number')
        return Response({
            **subject_info(subject, students=counts[subject.id]),
            'summary': summary,
            'courses': [
                {
                    'id': c.id, 'title': c.title, 'description': c.description, 'is_published': c.is_published,
                    'publication_date': c.publication_date, 'chapters_count': c.chapters_count,
                    'documents_count': c.documents_count,
                }
                for c in courses
            ],
            'assessments': AssessmentSerializer(
                assessments, many=True, context={'students_count': counts}).data,
            'chapters': [{'id': ch.id, 'title': ch.title, 'course': ch.course.title} for ch in chapters],
        })


class SubjectStudentsView(TeacherView):
    """Étudiants de la matière avec leur moyenne, statut et tendance (périmètre de l'enseignant)."""

    def get(self, request, pk):
        subject = get_object_or_404(self.subjects(), pk=pk)
        summary, rows = class_report(subject)
        return Response({'subject': subject_info(subject), 'summary': summary, 'students': rows})


class SubjectAgendaView(TeacherView):
    """Évaluations du semestre, pour choisir une date sans surcharger les étudiants.

    Pour les matières des autres enseignants, seuls le type, la matière et la date sont donnés.
    """

    def get(self, request, pk):
        subject = get_object_or_404(self.subjects(), pk=pk)
        rows = []
        for a in Assessment.objects.filter(subject__semester=subject.semester_id).select_related('subject'):
            row = {'date': a.assessment_date, 'kind': a.kind, 'subject': a.subject.name, 'own': a.subject_id == subject.id}
            if row['own']:
                row.update(id=a.id, title=a.title, weight=float(a.weight))
            rows.append(row)
        return Response(rows)


# --- Cours, chapitres, documents ------------------------------------------------------------

class CourseCreateView(TeacherView):
    def post(self, request):
        serializer = CourseSerializer(data=request.data, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        course = serializer.save(teacher=self.teacher)
        return Response(CourseSerializer(course).data, status=status.HTTP_201_CREATED)


class CourseDetailView(TeacherView):
    def get_object(self, pk):
        return get_object_or_404(
            self.my_courses().prefetch_related('chapters', Prefetch('documents', CourseDocument.objects.order_by(
                'chapter__order_number', 'id'))), pk=pk)

    def get(self, request, pk):
        return Response(CourseSerializer(self.get_object(pk)).data)

    def patch(self, request, pk):
        course = self.get_object(pk)
        data = {k: v for k, v in request.data.items() if k in ('title', 'description', 'is_published')}
        serializer = CourseSerializer(course, data=data, partial=True, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        was_published = course.is_published
        course = serializer.save()
        if course.is_published and not was_published:
            course.publication_date = timezone.now()
            course.save(update_fields=['publication_date'])
        return Response(CourseSerializer(self.get_object(pk)).data)

    def delete(self, request, pk):
        course = self.get_object(pk)
        for doc in course.documents.all():
            doc.file.delete(save=False)
        course.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ChapterCreateView(TeacherView):
    def post(self, request, pk):
        course = get_object_or_404(self.my_courses(), pk=pk)
        serializer = ChapterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        last = course.chapters.aggregate(m=Max('order_number'))['m'] or 0
        chapter = serializer.save(course=course, order_number=last + 1)
        return Response(ChapterSerializer(chapter).data, status=status.HTTP_201_CREATED)


class ChapterDetailView(TeacherView):
    def get_object(self, pk):
        return get_object_or_404(Chapter, pk=pk, course__in=self.my_courses())

    def patch(self, request, pk):
        serializer = ChapterSerializer(self.get_object(pk), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        return Response(ChapterSerializer(serializer.save()).data)

    def delete(self, request, pk):
        self.get_object(pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class DocumentUploadView(TeacherView):
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        course = get_object_or_404(self.my_courses(), pk=pk)
        serializer = DocumentSerializer(data=request.data, context={'course': course})
        serializer.is_valid(raise_exception=True)
        doc = serializer.save(course=course, file_type='pdf')
        return Response(DocumentSerializer(doc).data, status=status.HTTP_201_CREATED)


class DocumentDetailView(TeacherView):
    def get_object(self, pk):
        return get_object_or_404(CourseDocument, pk=pk, course__in=self.my_courses())

    def get(self, request, pk):
        doc = self.get_object(pk)
        try:
            return FileResponse(doc.file.open('rb'), content_type='application/pdf', filename=f'{doc.title}.pdf')
        except FileNotFoundError as exc:
            raise Http404 from exc

    def patch(self, request, pk):
        """Classer un PDF dans un chapitre du même cours (ou le sortir : chapter = null), ou le renommer."""
        doc = self.get_object(pk)
        fields = []
        if 'chapter' in request.data:
            chapter_id = request.data.get('chapter')
            if chapter_id in (None, ''):
                doc.chapter = None
            else:
                chapter = Chapter.objects.filter(pk=chapter_id, course=doc.course).first()
                if chapter is None:
                    return Response({'chapter': ['Chapitre inconnu pour ce cours.']}, status=status.HTTP_400_BAD_REQUEST)
                doc.chapter = chapter
            fields.append('chapter')
        if 'title' in request.data:
            title = str(request.data.get('title', '')).strip()[:200]
            if not title:
                return Response({'title': ['Titre requis.']}, status=status.HTTP_400_BAD_REQUEST)
            doc.title = title
            fields.append('title')
        if fields:
            doc.save(update_fields=fields)
        return Response({'id': doc.id, 'title': doc.title, 'chapter': doc.chapter_id})

    def delete(self, request, pk):
        doc = self.get_object(pk)
        doc.file.delete(save=False)
        doc.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Évaluations et notes -------------------------------------------------------------------

class AssessmentCreateView(TeacherView):
    def post(self, request):
        serializer = AssessmentSerializer(data=request.data, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        assessment = serializer.save(teacher=self.teacher)
        return Response(AssessmentSerializer(assessment).data, status=status.HTTP_201_CREATED)


class AssessmentDetailView(TeacherView):
    def get_object(self, pk):
        return get_object_or_404(self.my_assessments(), pk=pk)

    def patch(self, request, pk):
        assessment = self.get_object(pk)
        serializer = AssessmentSerializer(assessment, data=request.data, partial=True, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(AssessmentSerializer(self.get_object(pk)).data)

    def delete(self, request, pk):
        assessment = self.get_object(pk)
        if assessment.grades.exists():
            return Response(
                {'detail': 'Des notes ont déjà été saisies : cette évaluation ne peut plus être supprimée.'},
                status=status.HTTP_409_CONFLICT)
        assessment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AssessmentGradesView(TeacherView):
    """
    GET  : liste d'appel de l'évaluation (tous les étudiants du semestre, avec leur note éventuelle).
    POST : {"grades": [{"student": id, "score": 14.5, "comment": ""}, …]}
           Chaque saisie passe par record_grade (validation + historique + notification).
    """

    def get_assessment(self, pk):
        return get_object_or_404(self.my_assessments(), pk=pk)

    def roster(self, assessment):
        students = list(subject_students(assessment.subject))
        grades = {
            g.student_id: g
            for g in Grade.objects.filter(assessment=assessment).annotate(changes=Count('history'))
        }
        rows = []
        for s in students:
            g = grades.get(s.id)
            rows.append({
                'student': s.id, 'first_name': s.user.first_name, 'last_name': s.user.last_name,
                'matricule': s.matricule,
                'score': float(g.score) if g else None,
                'comment': g.comment if g else '',
                'updated_at': g.updated_at if g else None,
                'modified': bool(g and g.changes > 1),
            })
        return {
            'assessment': AssessmentSerializer(assessment).data,
            'subject': subject_info(assessment.subject),
            'rows': rows,
        }

    def get(self, request, pk):
        return Response(self.roster(self.get_assessment(pk)))

    def post(self, request, pk):
        assessment = self.get_assessment(pk)
        serializer = GradeBatchSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        allowed = {s.id: s for s in subject_students(assessment.subject)}
        existing = {g.student_id: g for g in Grade.objects.filter(assessment=assessment)}
        errors, saved = {}, 0

        with transaction.atomic():
            for entry in serializer.validated_data['grades']:
                student = allowed.get(entry['student'])
                if student is None:
                    errors[entry['student']] = 'Étudiant hors de ton périmètre.'
                    continue
                if entry['score'] is None:
                    continue  # une note officielle ne s'efface pas ; on ignore les cases vides
                current = existing.get(student.id)
                if current and current.score == entry['score'] and current.comment == entry['comment']:
                    continue
                if entry['score'] > assessment.max_score:
                    errors[student.id] = f'La note ne peut pas dépasser {assessment.max_score:g}.'
                    continue
                try:
                    record_grade(assessment=assessment, student=student, score=entry['score'],
                                 modified_by=request.user, comment=entry['comment'])
                    saved += 1
                except DjangoValidationError as exc:
                    errors[student.id] = ' '.join(exc.messages)
            if errors:
                transaction.set_rollback(True)

        if errors:
            return Response({'detail': 'Certaines notes sont invalides : rien n’a été enregistré.',
                             'errors': {str(k): v for k, v in errors.items()}}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'saved': saved, **self.roster(self.get_assessment(pk))})


class GradeHistoryView(TeacherView):
    def get(self, request, pk):
        assessment = get_object_or_404(self.my_assessments(), pk=pk)
        history = (
            GradeHistory.objects.filter(grade__assessment=assessment)
            .select_related('grade__student__user', 'modified_by')
            .order_by('-modified_at')
        )
        return Response([
            {
                'student': f'{h.grade.student.user.first_name} {h.grade.student.user.last_name}'.strip(),
                'old_score': float(h.old_score) if h.old_score is not None else None,
                'new_score': float(h.new_score),
                'modified_by': h.modified_by.get_full_name() if h.modified_by else None,
                'modified_at': h.modified_at,
            }
            for h in history
        ])


# --- Créer sa propre classe (comme dans une salle de classe en ligne) ---------------------------

class ProgramOptionsView(TeacherView):
    """Filières et semestres de l'établissement de l'enseignant, pour créer une classe."""

    def get(self, request):
        from academics.models import AcademicYear, Program, TeachingAssignment

        def ordered(program):  # garde le préchargement (pas de nouvelle requête)
            return sorted(program.semesters.all(), key=lambda s: s.order)

        year = AcademicYear.current()
        programs = Program.objects.filter(institution=self.teacher.institution).prefetch_related(
            'semesters__subjects',
            Prefetch('semesters__subjects__assignments',
                     queryset=TeachingAssignment.objects.filter(academic_year=year).select_related('teacher__user')))
        return Response([
            {'id': p.id, 'name': p.name,
             'semesters': [{'id': s.id, 'name': s.name, 'order': s.order} for s in ordered(p)],
             'subjects': [
                 {'id': sub.id, 'name': sub.name, 'semester': s.id, 'semester_name': s.name,
                  'coefficient': float(sub.coefficient),
                  'teachers': [{'id': a.teacher_id, 'name': a.teacher.user.get_full_name() or a.teacher.user.email}
                               for a in sub.assignments.all()]}
                 for s in ordered(p) for sub in sorted(s.subjects.all(), key=lambda x: x.name)
             ]}
            for p in programs.order_by('name')
        ])


class ClassCreateView(TeacherView):
    """
    POST : l'enseignant crée une classe (matière d'un semestre) qui lui est aussitôt attribuée
    pour l'année en cours. Elle reste dans son établissement ; l'administrateur la voit et peut
    retirer l'affectation.
    """

    def post(self, request):
        from institution.serializers import ClassCreateSerializer

        data = {**request.data, 'teacher': self.teacher.id}
        serializer = ClassCreateSerializer(data=data, context={'institution': self.teacher.institution,
                                                             'self_service': True})
        serializer.is_valid(raise_exception=True)
        subject = serializer.save()
        return Response({'id': subject.id, 'name': subject.name}, status=status.HTTP_201_CREATED)
