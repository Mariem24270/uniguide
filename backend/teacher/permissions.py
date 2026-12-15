from rest_framework.permissions import BasePermission

from academics.models import AcademicYear, Subject
from accounts.models import Student, User


class IsTeacher(BasePermission):
    message = 'Cet espace est réservé aux enseignants.'

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.role == User.Role.TEACHER):
            return False
        teacher = getattr(user, 'teacher', None)
        if teacher is None:
            return False
        if not teacher.institution.is_active:
            self.message = 'Ton établissement n’est pas encore actif sur UniGuide.'
            return False
        return True


def assigned_subjects(teacher):
    """
    Matières attribuées à l'enseignant pour l'année en cours : le seul périmètre
    qu'il peut gérer (cahier des charges §2).
    """
    return (
        Subject.objects.filter(assignments__teacher=teacher, assignments__academic_year=AcademicYear.current())
        .select_related('semester__program')
        .distinct()
    )


def subject_students(subject):
    """Étudiants concernés par une matière : ceux inscrits dans son semestre."""
    return (
        Student.objects.enrolled().filter(semester_id=subject.semester_id)
        .select_related('user')
        .order_by('user__last_name', 'user__first_name')
    )
