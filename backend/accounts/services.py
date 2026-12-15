import secrets

from django.db import transaction
from rest_framework_simplejwt.tokens import RefreshToken

from .google import GoogleAuthError
from .models import Student, User


def generate_username(email):
    """Identifiant interne unique (la connexion se fait par e-mail)."""
    local_part = email.split('@')[0][:100]
    return f'{local_part}-{secrets.token_hex(4)}'


def issue_tokens(user):
    refresh = RefreshToken.for_user(user)
    return {'access': str(refresh.access_token), 'refresh': str(refresh)}


@transaction.atomic
def get_or_create_google_user(info):
    """
    Retrouve ou crée le compte correspondant à une identité Google vérifiée.

    - compte déjà lié à ce Google (`sub`) : on le récupère ;
    - compte existant avec la même adresse e-mail : on lui lie Google ;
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
            user.save(update_fields=['google_sub'])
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
