import secrets

from django.db import transaction
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.utils import get_md5_hash_password

from .emails import confirm_email
from .google import GoogleAuthError
from .models import Student, User


def generate_username(email):
    """Identifiant interne unique (la connexion se fait par e-mail)."""
    local_part = email.split('@')[0][:100]
    return f'{local_part}-{secrets.token_hex(4)}'


def issue_tokens(user):
    """Nouveau couple (jeton d'accès, jeton de renouvellement)."""
    refresh = RefreshToken.for_user(user)
    return str(refresh.access_token), str(refresh)


@transaction.atomic
def rotate_refresh_token(raw):
    """
    Échange un jeton de renouvellement contre un nouveau couple ; l'ancien ne peut plus servir.
    Renvoie (accès, renouvellement) ou lève TokenError.
    """
    old = RefreshToken(raw)  # signature, expiration et liste noire
    user = User.objects.select_for_update().filter(pk=old.get(api_settings.USER_ID_CLAIM), is_active=True).first()
    if user is None or old.get(api_settings.REVOKE_TOKEN_CLAIM) != get_md5_hash_password(user.password):
        raise TokenError('Session révoquée.')
    old.check_blacklist()  # revérifié sous verrou : deux requêtes simultanées ne peuvent pas réutiliser le jeton
    old.blacklist()
    return issue_tokens(user)


def revoke_refresh_token(raw):
    try:
        RefreshToken(raw).blacklist()
    except TokenError:
        pass  # déjà expiré ou révoqué


@transaction.atomic
def get_or_create_google_user(info):
    """
    Retrouve ou crée le compte correspondant à une identité Google vérifiée.

    - compte déjà lié à ce Google (`sub`) : on le récupère ;
    - compte existant avec la même adresse e-mail : on lui lie Google, et son ancien mot de passe est
      supprimé si l'adresse n'avait pas été confirmée (il a pu être choisi par quelqu'un d'autre) ;
    - sinon : création d'un compte étudiant (sans mot de passe utilisable).

    Renvoie (user, created).
    """
    sub = info['sub']
    email = info['email'].strip().lower()

    user = User.objects.select_for_update().filter(google_sub=sub).first()
    created = False

    if user is None:
        user = User.objects.select_for_update().filter(email=email).first()
        if user is not None:
            if user.google_sub and user.google_sub != sub:
                raise GoogleAuthError('Cette adresse est déjà liée à un autre compte Google.')
            user.google_sub = sub
            # Même prudence pour un compte invité : le lien d'invitation est passé par l'établissement.
            if not user.email_verified or user.invitations.exists():
                user.set_unusable_password()
            user.save(update_fields=['google_sub', 'password'])
            confirm_email(user)
            user.refresh_from_db()
        else:
            user = User.objects.create_user(
                username=generate_username(email),
                email=email,
                password=None,  # mot de passe inutilisable : connexion via Google
                first_name=info.get('given_name', '')[:150],
                last_name=info.get('family_name', '')[:150],
                role=User.Role.STUDENT,
                google_sub=sub,
            )
            created = True

    if not user.is_active:
        raise GoogleAuthError('Ce compte est désactivé.')

    # Un compte invité par son établissement est activé par une connexion Google
    # avec la même adresse vérifiée : l'invitation est alors considérée comme acceptée.
    from django.utils import timezone

    from .models import Invitation

    Invitation.objects.filter(user=user, accepted_at__isnull=True, revoked=False).update(accepted_at=timezone.now())

    if user.role == User.Role.STUDENT:
        Student.objects.get_or_create(user=user)

    return user, created
