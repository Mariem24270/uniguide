from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .google import GoogleAuthError, GoogleNotConfigured, exchange_code_for_id_token, verify_id_token
from .models import Invitation
from .serializers import (
    AcceptInvitationSerializer,
    GoogleAuthSerializer,
    InstitutionRegisterSerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
)
from .services import get_or_create_google_user, issue_tokens


def auth_response(user, http_status=status.HTTP_200_OK, **extra):
    user.refresh_from_db()
    return Response({'user': UserSerializer(user).data, **issue_tokens(user), **extra}, status=http_status)


class AuthView(APIView):
    """Base des routes publiques d'authentification (avec limitation de débit)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'


class RegisterView(AuthView):
    """POST /api/auth/register/ — inscription par e-mail et mot de passe."""

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return auth_response(user, status.HTTP_201_CREATED)


class LoginView(AuthView):
    """POST /api/auth/login/ — connexion par e-mail et mot de passe."""

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        return auth_response(serializer.validated_data['user'])


class GoogleAuthView(AuthView):
    """
    POST /api/auth/google/ — inscription ou connexion avec Google.

    Corps : {"code": "<code d'autorisation reçu par la popup Google>"}.
    L'en-tête X-Requested-With est exigé (recommandation Google contre le CSRF
    pour le mode popup : un formulaire tiers ne peut pas l'envoyer).
    """

    def post(self, request):
        if request.headers.get('X-Requested-With') != 'XmlHttpRequest':
            return Response({'detail': 'Requête non autorisée.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            token = exchange_code_for_id_token(serializer.validated_data['code'])
            info = verify_id_token(token)
            user, created = get_or_create_google_user(info)
        except GoogleNotConfigured:
            return Response(
                {'detail': 'La connexion avec Google n’est pas encore configurée sur le serveur.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except GoogleAuthError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return auth_response(
            user,
            status.HTTP_201_CREATED if created else status.HTTP_200_OK,
            created=created,
        )


class MeView(APIView):
    """GET / PATCH /api/auth/me/ — profil de l'utilisateur connecté."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user.refresh_from_db()
        return Response(UserSerializer(user).data)


class InstitutionRegisterView(AuthView):
    """POST /api/auth/register-institution/ — inscription d'un établissement et de son administrateur."""

    def post(self, request):
        serializer = InstitutionRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return auth_response(serializer.save(), status.HTTP_201_CREATED)


class InvitationView(AuthView):
    """
    GET  /api/auth/invitations/<jeton>/ — informations de l'invitation (pour l'écran d'activation).
    POST /api/auth/invitations/<jeton>/ — choix du mot de passe et activation du compte.
    """

    invalid = {'detail': 'Ce lien d’invitation est invalide ou a expiré. Demande un nouveau lien à ton établissement.'}

    def get(self, request, token):
        invitation = Invitation.find_valid(token)
        if invitation is None:
            return Response(self.invalid, status=status.HTTP_404_NOT_FOUND)
        user = invitation.user
        return Response({
            'email': user.email, 'first_name': user.first_name, 'last_name': user.last_name,
            'role': user.role, 'institution': invitation.institution.name, 'expires_at': invitation.expires_at,
        })

    def post(self, request, token):
        invitation = Invitation.find_valid(token)
        if invitation is None:
            return Response(self.invalid, status=status.HTTP_404_NOT_FOUND)
        serializer = AcceptInvitationSerializer(data=request.data, context={'invitation': invitation})
        serializer.is_valid(raise_exception=True)
        return auth_response(serializer.save())
