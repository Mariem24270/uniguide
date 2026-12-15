from rest_framework.permissions import BasePermission

from accounts.models import User


class IsStudent(BasePermission):
    """Réservé aux comptes étudiants (un enseignant ou un admin n'accède pas à l'espace étudiant)."""

    message = "Cet espace est réservé aux étudiants."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user and user.is_authenticated and user.role == User.Role.STUDENT and hasattr(user, 'student')
        )


class HasCompleteProfile(IsStudent):
    """
    Cours, notes, diagnostic, QCM : le parcours doit être renseigné ET l'inscription validée
    par l'établissement (un compte qui se déclare étudiant n'est pas encore un étudiant).
    """

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        student = request.user.student
        if not student.is_profile_complete:
            self.message = 'Complète ton parcours académique pour accéder à cette page.'
            return False
        if not student.is_enrolled:
            self.message = 'Ton inscription doit d’abord être validée par ton établissement.'
            return False
        return True


IsEnrolledStudent = HasCompleteProfile
