"""
Confirmation de l'adresse e-mail et mot de passe oublié.

Les liens portent un jeton signé, placé après « # » : cette partie de l'adresse n'est jamais envoyée
aux serveurs, elle n'apparaît donc dans aucun journal.
"""

import logging
import threading

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.cache import cache
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.utils import timezone
from django.utils.html import escape
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from academics.models import Institution

from .enrollment import submit_request
from .models import Invitation, User

logger = logging.getLogger('uniguide.security')

VERIFY_SALT = 'accounts.verify-email'
VERIFY_MAX_AGE = 3 * 24 * 3600
MAX_PER_HOUR = 3  # e-mails de chaque type par adresse : personne ne peut inonder la boîte d'un autre


# --- Envoi ------------------------------------------------------------------

def _deliver(message):
    try:
        message.send()
    except Exception:  # serveur SMTP injoignable, identifiants refusés…
        logger.exception('Un e-mail n’a pas pu être envoyé.')


def _send(user, *, kind, subject, text, button, url, note):
    key = f'mail:{kind}:{user.pk}'
    sent = cache.get(key, 0)
    if sent >= MAX_PER_HOUR:
        return
    cache.set(key, sent + 1, 3600)

    hello = f'Bonjour {user.first_name},' if user.first_name else 'Bonjour,'
    body = f'{hello}\n\n{text}\n\n{url}\n\n{note}\n\nL’équipe UniGuide\n'
    html = f"""<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#0a1d15">
<p style="font-size:20px;font-weight:bold;color:#1d4a37">UniGuide</p>
<p>{escape(hello)}</p><p>{escape(text)}</p>
<p style="margin:28px 0"><a href="{escape(url)}" style="background:#1d4a37;color:#fff;padding:12px 22px;
border-radius:8px;text-decoration:none;font-weight:bold">{escape(button)}</a></p>
<p style="font-size:13px;color:#5b6b63">{escape(note)}</p></div>"""
    message = EmailMultiAlternatives(subject, body, to=[user.email])
    message.attach_alternative(html, 'text/html')
    if settings.EMAIL_BACKEND.endswith('locmem.EmailBackend'):  # tests
        _deliver(message)
    else:
        # En arrière-plan : la durée de la réponse ne révèle pas si un compte existe.
        threading.Thread(target=_deliver, args=(message,), daemon=True).start()


# --- Confirmation de l'adresse ----------------------------------------------

def send_verification(user):
    token = signing.dumps({'id': user.pk, 'email': user.email}, salt=VERIFY_SALT)
    _send(user, kind='verify', subject='Confirme ton adresse e-mail — UniGuide',
          text='Merci de ton inscription sur UniGuide. Confirme ton adresse e-mail pour activer ton compte.',
          button='Confirmer mon adresse', url=f'{settings.FRONTEND_URL}/verification#{token}',
          note='Ce lien est valable 3 jours. Si tu n’as pas créé de compte, ne clique pas et ignore ce message.')


def user_from_verification(token):
    """Renvoie l'utilisateur, ou None si le lien est faux, expiré ou lié à une inscription remplacée."""
    try:
        data = signing.loads(token, salt=VERIFY_SALT, max_age=VERIFY_MAX_AGE)
    except signing.BadSignature:
        return None
    return User.objects.filter(pk=data['id'], email=data['email'], is_active=True).first()


@transaction.atomic
def confirm_email(user):
    """L'adresse est prouvée : la demande d'inscription part alors seulement vers l'établissement."""
    user = User.objects.select_for_update().get(pk=user.pk)
    if user.email_verified:
        return
    user.email_verified = True
    user.save(update_fields=['email_verified'])
    student = getattr(user, 'student', None)
    if student is not None and student.is_profile_complete:
        submit_request(student)
    manager = getattr(user, 'institution_manager', None)
    if (manager is not None and settings.INSTITUTIONS_AUTO_APPROVE
            and manager.institution.status == Institution.Status.PENDING):
        manager.institution.status = Institution.Status.ACTIVE
        manager.institution.save(update_fields=['status'])


@transaction.atomic
def discard_unverified(email):
    """
    Une inscription jamais confirmée ne réserve pas l'adresse : elle est remplacée par la nouvelle.
    (Un compte non confirmé n'a jamais pu se connecter, il ne contient donc aucun travail.)
    """
    for user in User.objects.filter(email=email, email_verified=False):
        manager = getattr(user, 'institution_manager', None)
        institution = manager.institution if manager else None
        user.delete()
        if (institution and institution.status == Institution.Status.PENDING
                and not institution.managers.exists()):
            institution.delete()


# --- Mot de passe oublié ----------------------------------------------------

def send_password_reset(user):
    # Le jeton dépend du mot de passe actuel : il ne sert qu'une fois.
    token = f'{urlsafe_base64_encode(str(user.pk).encode())}.{default_token_generator.make_token(user)}'
    _send(user, kind='reset', subject='Nouveau mot de passe — UniGuide',
          text='Tu as demandé un nouveau mot de passe. Choisis-le avec le bouton ci-dessous.',
          button='Choisir un mot de passe', url=f'{settings.FRONTEND_URL}/nouveau-mot-de-passe#{token}',
          note='Ce lien est valable 1 heure et ne sert qu’une fois. Si tu n’as rien demandé, ignore ce message : '
               'ton mot de passe ne change pas.')


def user_from_reset(token):
    uid, _, secret = token.partition('.')
    try:
        user = User.objects.filter(pk=int(urlsafe_base64_decode(uid)), is_active=True).first()
    except (ValueError, OverflowError):
        return None
    return user if user and default_token_generator.check_token(user, secret) else None


@transaction.atomic
def reset_password(user, password):
    user.set_password(password)
    user.save(update_fields=['password'])
    # Recevoir ce lien prouve aussi que l'adresse appartient bien à l'utilisateur.
    confirm_email(user)
    Invitation.objects.filter(user=user, accepted_at__isnull=True, revoked=False).update(accepted_at=timezone.now())
