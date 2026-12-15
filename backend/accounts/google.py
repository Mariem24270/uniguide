"""
Connexion avec Google (OAuth 2.0 — flux « code d'autorisation » de Google Identity Services).

1. Le front-end ouvre la fenêtre Google (popup) et reçoit un code d'autorisation à usage unique.
2. Le back-end échange ce code contre des jetons auprès de Google, avec le secret client
   (qui ne quitte jamais le serveur).
3. Le jeton d'identité (ID token, JWT signé par Google) est vérifié cryptographiquement :
   signature, émetteur, audience (notre client ID), expiration, e-mail vérifié.
"""

import requests
from django.conf import settings
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
GOOGLE_ISSUERS = ('accounts.google.com', 'https://accounts.google.com')


class GoogleAuthError(Exception):
    """Le code ou le jeton Google est invalide, ou l'identité n'a pas pu être vérifiée."""


class GoogleNotConfigured(Exception):
    """GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET ne sont pas définis côté serveur."""


def is_configured():
    return bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET)


def exchange_code_for_id_token(code):
    """Échange le code d'autorisation (mode popup) contre un ID token Google."""
    if not is_configured():
        raise GoogleNotConfigured

    try:
        response = requests.post(
            GOOGLE_TOKEN_URL,
            data={
                'code': code,
                'client_id': settings.GOOGLE_CLIENT_ID,
                'client_secret': settings.GOOGLE_CLIENT_SECRET,
                # Valeur imposée par Google Identity Services pour le mode popup.
                'redirect_uri': 'postmessage',
                'grant_type': 'authorization_code',
            },
            timeout=10,
        )
    except requests.RequestException as exc:
        raise GoogleAuthError('Google est injoignable.') from exc

    if response.status_code != 200:
        raise GoogleAuthError('Code d’autorisation Google invalide ou expiré.')

    token = response.json().get('id_token')
    if not token:
        raise GoogleAuthError('Google n’a pas renvoyé de jeton d’identité.')
    return token


def verify_id_token(token):
    """
    Vérifie l'ID token et renvoie ses informations (sub, email, given_name…).
    Lève GoogleAuthError si la moindre vérification échoue.
    """
    if not settings.GOOGLE_CLIENT_ID:
        raise GoogleNotConfigured

    try:
        # Vérifie la signature (clés publiques de Google), l'audience et l'expiration.
        info = id_token.verify_oauth2_token(
            token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=10,
        )
    except ValueError as exc:
        raise GoogleAuthError('Jeton Google invalide.') from exc

    if info.get('iss') not in GOOGLE_ISSUERS:
        raise GoogleAuthError('Émetteur du jeton inattendu.')
    if not info.get('sub') or not info.get('email'):
        raise GoogleAuthError('Le jeton Google ne contient pas d’identité.')
    if not info.get('email_verified'):
        raise GoogleAuthError('L’adresse e-mail de ce compte Google n’est pas vérifiée.')

    return info
