from rest_framework.permissions import BasePermission

from accounts.models import User


def manager_institution(user):
    profile = getattr(user, 'institution_manager', None)
    return profile.institution if profile else None


class IsInstitutionManager(BasePermission):
    message = 'Cet espace est réservé aux administrateurs d’établissement.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == User.Role.ADMIN and manager_institution(user))


class IsActiveInstitutionManager(IsInstitutionManager):
    """Tant que l'établissement n'est pas validé, il ne peut ni structurer ni inviter."""

    message = 'Ton établissement est en attente de validation par l’équipe UniGuide.'

    def has_permission(self, request, view):
        return super().has_permission(request, view) and manager_institution(request.user).is_active
