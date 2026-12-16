import logging

from django.conf import settings
from rest_framework import status
from rest_framework.parsers import JSONParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError

from .emails import (
    confirm_email,
    reset_password,
    send_password_reset,
    send_verification,
    user_from_reset,
    user_from_verification,
)
from .google import GoogleAuthError, GoogleNotConfigured, exchange_code_for_id_token, verify_id_token
from .lockout import is_locked, unlock
from .models import Invitation, User
from .serializers import (
    AcceptInvitationSerializer,
    EmailSerializer,
    GoogleAuthSerializer,
    InstitutionRegisterSerializer,
    LoginSerializer,
    PasswordChangeSerializer,
    PasswordResetSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
)
from .services import get_or_create_google_user, issue_tokens, revoke_refresh_token, rotate_refresh_token

security_log = logging.getLogger('uniguide.security')


def set_refresh_cookie(response, refresh):
    """Cookie illisible par le JavaScript, jamais envoyé depuis un autre site, limité aux routes de session."""
    response.set_cookie(
        settings.REFRESH_COOKIE, refresh, path=settings.REFRESH_COOKIE_PATH,
        max_age=int(settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds()),
        httponly=True, secure=not settings.DEBUG, samesite='Strict',
    )
    return response


def clear_refresh_cookie(response):
    response.delete_cookie(settings.REFRESH_COOKIE, path=settings.REFRESH_COOKIE_PATH, samesite='Strict')
    return response


def auth_response(user, http_status=status.HTTP_200_OK, **extra):
    user.refresh_from_db()
    access, refresh = issue_tokens(user)
    return set_refresh_cookie(
        Response({'user': UserSerializer(user).data, 'access': access, **extra}, status=http_status), refresh)


def registered(user):
    """Compte créé, mais aucune session tant que l'adresse n'est pas confirmée."""
    send_verification(user)
    return Response({'email': user.email, 'verification_required': True}, status=status.HTTP_201_CREATED)


def is_ajax(request):
    """Un formulaire ou un lien placé sur un autre site ne peut pas envoyer cet en-tête (protection CSRF)."""
    return request.headers.get('X-Requested-With') == 'XmlHttpRequest'


FORBIDDEN_ORIGIN = {'detail': 'Requête non autorisée.'}


class AuthView(APIView):
    """Base des routes publiques d'authentification (avec limitation de débit)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    parser_classes = [JSONParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'


class RegisterView(AuthView):
    """POST /api/auth/register/ — inscription par e-mail et mot de passe."""

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return registered(serializer.save())


class LoginView(AuthView):
    """POST /api/auth/login/ — connexion par e-mail et mot de passe."""

    def post(self, request):
        if isinstance(request.data, dict) and is_locked(request, request.data.get('email')):
            return Response(
                {'detail': 'Trop d’essais incorrects. Réessaie dans 15 minutes.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS)
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        if not user.email_verified:
            return Response(
                {'detail': 'Confirme d’abord ton adresse e-mail avec le lien que nous t’avons envoyé.',
                 'code': 'email_unverified'},
                status=status.HTTP_403_FORBIDDEN)
        return auth_response(user)


class GoogleAuthView(AuthView):
    """
    POST /api/auth/google/ — inscription ou connexion avec Google.

    Corps : {"code": "<code d'autorisation reçu par la popup Google>"}.
    L'en-tête X-Requested-With est exigé (recommandation Google contre le CSRF
    pour le mode popup : un formulaire tiers ne peut pas l'envoyer).
    """

    def post(self, request):
        if not is_ajax(request):
            return Response(FORBIDDEN_ORIGIN, status=status.HTTP_400_BAD_REQUEST)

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


class EmailVerifyView(AuthView):
    """POST /api/auth/email/verify/ {"token"} — confirme l'adresse. N'ouvre pas de session : il faut se connecter."""

    def post(self, request):
        user = user_from_verification(str(request.data.get('token', '')))
        if user is None:
            return Response({'detail': 'Ce lien est invalide ou a expiré.'}, status=status.HTTP_400_BAD_REQUEST)
        confirm_email(user)
        return Response({'email': user.email})


class EmailRequestView(AuthView):
    """Envoi d'un e-mail sur demande. La réponse est toujours la même : elle ne dit pas si le compte existe."""

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email=serializer.validated_data['email'].strip().lower(), is_active=True).first()
        if user is not None:
            self.send(user)
        return Response({'sent': True})


class EmailResendView(EmailRequestView):
    """POST /api/auth/email/resend/ {"email"} — renvoie le lien de confirmation."""

    def send(self, user):
        if not user.email_verified:
            send_verification(user)


class PasswordForgotView(EmailRequestView):
    """POST /api/auth/password/forgot/ {"email"} — envoie un lien pour choisir un nouveau mot de passe."""

    def send(self, user):
        send_password_reset(user)


class PasswordResetView(AuthView):
    """POST /api/auth/password/reset/ {"token", "password"} — ferme aussi toutes les sessions ouvertes."""

    def post(self, request):
        user = user_from_reset(str(request.data.get('token', '')))
        if user is None:
            return Response({'detail': 'Ce lien est invalide, expiré ou déjà utilisé.'},
                            status=status.HTTP_400_BAD_REQUEST)
        serializer = PasswordResetSerializer(data=request.data, context={'user': user})
        serializer.is_valid(raise_exception=True)
        reset_password(user, serializer.validated_data['password'])
        unlock(request, user.email)
        security_log.info('Mot de passe réinitialisé par e-mail (compte %s).', user.pk)
        return Response({'email': user.email})


class SessionView(AuthView):
    """
    POST   /api/auth/session/ — renouvelle la session à partir du cookie (nouveau jeton d'accès).
    DELETE /api/auth/session/ — déconnexion : le jeton est révoqué côté serveur.
    """

    throttle_scope = 'session'

    def post(self, request):
        if not is_ajax(request):
            return Response(FORBIDDEN_ORIGIN, status=status.HTTP_400_BAD_REQUEST)
        try:
            access, refresh = rotate_refresh_token(request.COOKIES.get(settings.REFRESH_COOKIE, ''))
        except TokenError:
            return clear_refresh_cookie(
                Response({'detail': 'Session expirée. Reconnecte-toi.'}, status=status.HTTP_401_UNAUTHORIZED))
        return set_refresh_cookie(Response({'access': access}), refresh)

    def delete(self, request):
        if not is_ajax(request):
            return Response(FORBIDDEN_ORIGIN, status=status.HTTP_400_BAD_REQUEST)
        revoke_refresh_token(request.COOKIES.get(settings.REFRESH_COOKIE, ''))
        return clear_refresh_cookie(Response(status=status.HTTP_204_NO_CONTENT))


class PasswordView(APIView):
    """POST /api/auth/password/ — changer son mot de passe ; toutes les autres sessions sont fermées."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password'

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={'user': request.user})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['password'])
        request.user.save(update_fields=['password'])
        security_log.info('Mot de passe modifié (compte %s).', request.user.pk)
        return auth_response(request.user)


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
        return registered(serializer.save())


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
