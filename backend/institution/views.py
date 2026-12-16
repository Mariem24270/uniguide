from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.fields import BooleanField
from rest_framework.response import Response
from rest_framework.views import APIView

from academics.models import AcademicYear, Program, Semester, Subject, TeachingAssignment
from accounts.enrollment import review
from accounts.models import Invitation, Student, Teacher, invitation_url
from accounts.serializers import institution_info

from .permissions import IsActiveInstitutionManager, IsInstitutionManager, manager_institution
from .serializers import (
    AssignmentSerializer,
    ClassCreateSerializer,
    ProgramSerializer,
    EnrollmentDecisionSerializer,
    StudentEditSerializer,
    StudentRowSerializer,
    SubjectSerializer,
    TeacherInviteSerializer,
    TeacherSerializer,
    teacher_status,
)


class InstitutionView(APIView):
    permission_classes = [IsActiveInstitutionManager]

    @property
    def institution(self):
        return manager_institution(self.request.user)

    def ctx(self, **extra):
        return {'institution': self.institution, 'request': self.request,
                'year_id': AcademicYear.current().id, **extra}


class OverviewView(InstitutionView):
    """Tableau de bord de l'établissement (accessible même en attente de validation)."""

    permission_classes = [IsInstitutionManager]

    def get(self, request):
        inst = self.institution
        year = AcademicYear.current()
        subjects = Subject.objects.filter(semester__program__institution=inst)
        teachers = Teacher.objects.filter(institution=inst)
        unassigned = subjects.exclude(assignments__academic_year=year).count()
        pending = sum(
            teacher_status(t) == 'invited'
            for t in teachers.select_related('user').prefetch_related('user__invitations')
        )
        return Response({
            'institution': {**institution_info(inst), 'address': inst.address},
            'academic_year': year.label,
            'counts': {
                'programs': Program.objects.filter(institution=inst).count(),
                'subjects': subjects.count(),
                'teachers': teachers.filter(user__is_active=True).count(),
                'students': Student.objects.enrolled().filter(program__institution=inst).count(),
                'pending_students': Student.objects.filter(
                    program__institution=inst, enrollment_status=Student.Enrollment.PENDING,
                    user__is_active=True, user__email_verified=True).count(),
                'pending_invitations': pending,
                'unassigned_subjects': unassigned,
            },
        })


# --- Structure : filières, semestres, matières --------------------------------------------

class ProgramListView(InstitutionView):
    def get(self, request):
        programs = (
            Program.objects.filter(institution=self.institution)
            .annotate(students_count=Count(
                'students', filter=Q(students__enrollment_status=Student.Enrollment.APPROVED), distinct=True))
            .prefetch_related(Prefetch('semesters', queryset=Semester.objects.order_by('order')))
        )
        return Response(ProgramSerializer(programs, many=True, context=self.ctx()).data)

    def post(self, request):
        serializer = ProgramSerializer(data=request.data, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        program = serializer.save()
        return Response(ProgramSerializer(program, context=self.ctx()).data, status=status.HTTP_201_CREATED)


class ProgramDetailView(InstitutionView):
    def get_object(self, pk):
        return get_object_or_404(Program, pk=pk, institution=self.institution)

    def patch(self, request, pk):
        serializer = ProgramSerializer(self.get_object(pk), data=request.data, partial=True, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        return Response(ProgramSerializer(serializer.save(), context=self.ctx()).data)

    def delete(self, request, pk):
        program = self.get_object(pk)
        if program.students.exists() or Subject.objects.filter(semester__program=program).exists():
            return Response(
                {'detail': 'Impossible de supprimer une filière qui contient des matières ou des étudiants.'},
                status=status.HTTP_409_CONFLICT)
        program.semesters.all().delete()
        program.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SubjectListView(InstitutionView):
    def queryset(self):
        return (
            Subject.objects.filter(semester__program__institution=self.institution)
            .select_related('semester__program')
            .annotate(courses_count=Count('courses', distinct=True))
            .prefetch_related(Prefetch(
                'assignments', queryset=TeachingAssignment.objects.select_related('teacher__user')))
            .order_by('semester__program__name', 'semester__order', 'name')
        )

    def get(self, request):
        qs = self.queryset()
        if request.query_params.get('program'):
            qs = qs.filter(semester__program_id=request.query_params['program'])
        if request.query_params.get('semester'):
            qs = qs.filter(semester_id=request.query_params['semester'])
        return Response(SubjectSerializer(qs, many=True, context=self.ctx()).data)

    def post(self, request):
        serializer = SubjectSerializer(data=request.data, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        subject = serializer.save()
        return Response(SubjectSerializer(self.queryset().get(pk=subject.pk), context=self.ctx()).data,
                        status=status.HTTP_201_CREATED)


class SubjectDetailView(SubjectListView):
    def patch(self, request, pk):
        subject = get_object_or_404(self.queryset(), pk=pk)
        data = {k: v for k, v in request.data.items() if k in ('name', 'coefficient')}
        serializer = SubjectSerializer(subject, data=data, partial=True, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(SubjectSerializer(self.queryset().get(pk=pk), context=self.ctx()).data)

    def delete(self, request, pk):
        subject = get_object_or_404(self.queryset(), pk=pk)
        if subject.courses.exists() or subject.assessments.exists():
            return Response(
                {'detail': 'Cette matière contient déjà des cours ou des évaluations : elle ne peut pas être supprimée.'},
                status=status.HTTP_409_CONFLICT)
        subject.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Enseignants ----------------------------------------------------------------------------

class TeacherListView(InstitutionView):
    def queryset(self):
        return (
            Teacher.objects.filter(institution=self.institution)
            .select_related('user')
            .prefetch_related(
                Prefetch('assignments', queryset=TeachingAssignment.objects.select_related('subject__semester__program')),
                'user__invitations',
            )
            .order_by('user__last_name', 'user__first_name')
        )

    def get(self, request):
        return Response(TeacherSerializer(self.queryset(), many=True, context=self.ctx()).data)

    def post(self, request):
        """Crée le compte enseignant et renvoie le lien d'invitation (affiché une seule fois)."""
        serializer = TeacherInviteSerializer(data=request.data, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        teacher = serializer.save()
        data = TeacherSerializer(self.queryset().get(pk=teacher.pk), context=self.ctx()).data
        return Response({**data, 'invite_url': teacher.invite_url}, status=status.HTTP_201_CREATED)


class TeacherDetailView(TeacherListView):
    def patch(self, request, pk):
        """Modifier le nom, ou activer / désactiver le compte (`is_active`)."""
        teacher = get_object_or_404(self.queryset(), pk=pk)
        user = teacher.user
        for field in ('first_name', 'last_name'):
            value = str(request.data.get(field, '')).strip()
            if value:
                setattr(user, field, value[:150])
        if 'is_active' in request.data:
            user.is_active = BooleanField().run_validation(request.data['is_active'])
        user.save()
        return Response(TeacherSerializer(self.queryset().get(pk=pk), context=self.ctx()).data)


class TeacherInvitationView(TeacherListView):
    """POST : génère un nouveau lien d'invitation (l'ancien devient invalide)."""

    def post(self, request, pk):
        teacher = get_object_or_404(self.queryset(), pk=pk)
        if teacher.user.has_usable_password() or teacher.user.google_sub:
            return Response({'detail': 'Ce compte est déjà activé.'}, status=status.HTTP_409_CONFLICT)
        _, raw = Invitation.issue(teacher.user, self.institution, request.user)
        return Response({'invite_url': invitation_url(raw)})


class AssignmentListView(InstitutionView):
    def post(self, request):
        serializer = AssignmentSerializer(data=request.data, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        assignment, created = TeachingAssignment.objects.get_or_create(
            academic_year=AcademicYear.current(), **serializer.validated_data)
        return Response({'id': assignment.id}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class ClassCreateView(InstitutionView):
    """POST : crée filière/matière si besoin et l'affecte à l'enseignant (sa classe apparaît aussitôt)."""

    def post(self, request):
        serializer = ClassCreateSerializer(data=request.data, context=self.ctx())
        serializer.is_valid(raise_exception=True)
        subject = serializer.save()
        return Response({'id': subject.id, 'name': subject.name}, status=status.HTTP_201_CREATED)


class AssignmentDetailView(InstitutionView):
    def delete(self, request, pk):
        assignment = get_object_or_404(TeachingAssignment, pk=pk, teacher__institution=self.institution)
        assignment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Étudiants (lecture seule) ---------------------------------------------------------------

class StudentListView(InstitutionView):
    def get(self, request):
        qs = (
            Student.objects.filter(program__institution=self.institution, user__email_verified=True)
            .select_related('user', 'program', 'semester')
            .order_by('user__last_name', 'user__first_name')
        )
        params = request.query_params
        if params.get('status') in Student.Enrollment.values:
            qs = qs.filter(enrollment_status=params['status'])
        if params.get('program'):
            qs = qs.filter(program_id=params['program'])
        if params.get('semester'):
            qs = qs.filter(semester_id=params['semester'])
        if params.get('q'):
            q = params['q']
            qs = qs.filter(Q(user__first_name__icontains=q) | Q(user__last_name__icontains=q)
                           | Q(user__email__icontains=q) | Q(matricule__icontains=q))
        return Response(StudentRowSerializer(qs[:500], many=True).data)


class StudentEnrollmentView(InstitutionView):
    """
    Valider ou refuser une demande d'inscription. Seul l'établissement choisi par l'étudiant
    peut le faire ; la décision est horodatée et nominative (traçabilité).
    """

    def post(self, request, pk):
        student = get_object_or_404(
            Student.objects.select_related('user', 'program__institution', 'semester'),
            pk=pk, program__institution=self.institution,
            user__email_verified=True)
        serializer = EnrollmentDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if 'matricule' in data:
            student.matricule = data['matricule'].strip()
            student.save(update_fields=['matricule'])
        review(student, approve=data['decision'] == 'approve', reviewer=request.user, note=data['note'])
        return Response(StudentRowSerializer(student).data)


class StudentDetailView(InstitutionView):
    """PATCH : l'établissement corrige l'identité ou le parcours d'un de ses étudiants."""

    def patch(self, request, pk):
        student = get_object_or_404(
            Student.objects.select_related('user', 'program', 'semester'), pk=pk, program__institution=self.institution,
            user__email_verified=True)
        serializer = StudentEditSerializer(data=request.data, context={'student': student, 'institution': self.institution})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(StudentRowSerializer(student).data)
