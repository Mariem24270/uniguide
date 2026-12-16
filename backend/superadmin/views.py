"""Espace super-administrateur de la plateforme : établissements et utilisateurs."""

from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.fields import BooleanField
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from academics.models import Institution
from accounts.models import InstitutionManager, Invitation, User, invitation_url
from notifications.models import Notification


class IsPlatformAdmin(BasePermission):
    message = 'Cet espace est réservé au super-administrateur de la plateforme.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_platform_admin)


class PlatformView(APIView):
    permission_classes = [IsPlatformAdmin]


def institution_row(inst):
    return {
        'id': inst.id,
        'name': inst.name,
        'type': inst.type,
        'type_label': inst.get_type_display(),
        'address': inst.address,
        'status': inst.status,
        'status_label': inst.get_status_display(),
        'created_at': inst.created_at,
        'programs': inst.programs_count,
        'teachers': inst.teachers_count,
        'students': inst.students_count,
        'managers': [
            {'name': m.user.get_full_name(), 'email': m.user.email, 'job_title': m.job_title}
            for m in inst.managers.all()
        ],
    }


def confirmed_institutions():
    """Sans les inscriptions dont l'adresse e-mail n'a pas encore été confirmée."""
    return Institution.objects.exclude(
        status=Institution.Status.PENDING,
        pk__in=InstitutionManager.objects.filter(user__email_verified=False).values('institution'))


def institutions_qs():
    return confirmed_institutions().annotate(
        programs_count=Count('programs', distinct=True),
        teachers_count=Count('teachers', distinct=True),
        students_count=Count('programs__students', distinct=True),
    ).prefetch_related(Prefetch('managers', queryset=InstitutionManager.objects.select_related('user')))


class OverviewView(PlatformView):
    def get(self, request):
        by_status = dict(confirmed_institutions().values_list('status').annotate(n=Count('id')))
        by_role = dict(User.objects.values_list('role').annotate(n=Count('id')))
        pending = institutions_qs().filter(status=Institution.Status.PENDING).order_by('-created_at')[:5]
        return Response({
            'institutions': {s: by_status.get(s, 0) for s in Institution.Status.values},
            'users': {r: by_role.get(r, 0) for r in User.Role.values},
            'pending': [institution_row(i) for i in pending],
        })


class InstitutionListView(PlatformView):
    def get(self, request):
        qs = institutions_qs().order_by('-created_at', 'name')
        if request.query_params.get('status'):
            qs = qs.filter(status=request.query_params['status'])
        if request.query_params.get('q'):
            qs = qs.filter(name__icontains=request.query_params['q'])
        return Response([institution_row(i) for i in qs])


class InstitutionDetailView(PlatformView):
    """PATCH {"status": "active" | "suspended"} — valider, suspendre ou réactiver un établissement."""

    def patch(self, request, pk):
        inst = get_object_or_404(Institution, pk=pk)
        new_status = request.data.get('status')
        if new_status not in (Institution.Status.ACTIVE, Institution.Status.SUSPENDED):
            return Response({'status': ['Statut invalide.']}, status=status.HTTP_400_BAD_REQUEST)
        previous = inst.status
        inst.status = new_status
        inst.save(update_fields=['status'])

        if previous != new_status:
            title, message = (
                ('Établissement validé', f'{inst.name} est actif : vous pouvez créer vos filières et inviter vos enseignants.')
                if new_status == Institution.Status.ACTIVE else
                ('Établissement suspendu', f'L’accès de {inst.name} à UniGuide est suspendu. Contactez l’équipe UniGuide.')
            )
            Notification.objects.bulk_create(
                Notification(user=m.user, kind=Notification.Kind.INFO, title=title, message=message,
                             link='/etablissement')
                for m in inst.managers.select_related('user')
            )
        return Response(institution_row(institutions_qs().get(pk=pk)))


def user_institution(user):
    for attr in ('teacher', 'institution_manager'):
        profile = getattr(user, attr, None)
        if profile is not None:
            return profile.institution.name
    student = getattr(user, 'student', None)
    if student is not None and student.program_id:
        return student.program.institution.name
    return None


class UserListView(PlatformView):
    def get(self, request):
        qs = (
            User.objects.select_related(
                'teacher__institution', 'institution_manager__institution', 'student__program__institution')
            .order_by('-date_joined')
        )
        params = request.query_params
        if params.get('role'):
            qs = qs.filter(role=params['role'])
        if params.get('q'):
            q = params['q']
            qs = qs.filter(Q(email__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q))
        total = qs.count()
        return Response({
            'total': total,
            'results': [
                {
                    'id': u.id, 'email': u.email, 'first_name': u.first_name, 'last_name': u.last_name,
                    'role': u.role, 'role_label': u.get_role_display(), 'is_active': u.is_active,
                    'has_google': bool(u.google_sub),
                    # Compte créé par invitation mais pas encore activé (aucun mot de passe choisi).
                    'activated': u.has_usable_password() or bool(u.google_sub),
                    'date_joined': u.date_joined, 'last_login': u.last_login,
                    'institution': user_institution(u),
                }
                for u in qs[:200]
            ],
        })


class UserDetailView(PlatformView):
    """PATCH {"is_active": bool} — impossible sur soi-même ou sur un autre super-administrateur."""

    def patch(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        if user.pk == request.user.pk or user.is_superuser:
            return Response({'detail': 'Ce compte ne peut pas être modifié ici.'}, status=status.HTTP_403_FORBIDDEN)
        if 'is_active' in request.data:
            user.is_active = BooleanField().run_validation(request.data['is_active'])
            user.save(update_fields=['is_active'])
        return Response({'id': user.id, 'is_active': user.is_active})




class UserInvitationView(PlatformView):
    """
    POST — génère un nouveau lien d'invitation pour un compte pas encore activé.
    L'ancien lien ne peut pas être réaffiché (seule son empreinte est stockée) : il est révoqué.
    """

    def post(self, request, pk):
        user = get_object_or_404(User.objects.select_related('teacher__institution', 'institution_manager__institution'), pk=pk)
        if user.has_usable_password() or user.google_sub:
            return Response({'detail': 'Ce compte est déjà activé.'}, status=status.HTTP_409_CONFLICT)
        profile = getattr(user, 'teacher', None) or getattr(user, 'institution_manager', None)
        if profile is None:
            return Response({'detail': 'Ce compte n’est rattaché à aucun établissement.'}, status=status.HTTP_400_BAD_REQUEST)
        _, raw = Invitation.issue(user, profile.institution, request.user)
        return Response({'invite_url': invitation_url(raw)})
