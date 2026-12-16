"""
Blocage temporaire après plusieurs mots de passe incorrects.

Deux compteurs : compte + adresse IP (strict) et compte seul (large, contre une attaque répartie sur
plusieurs machines, sans qu'un inconnu puisse trop facilement bloquer quelqu'un d'autre).
"""

import hashlib
import logging

from django.conf import settings
from django.contrib.auth.backends import ModelBackend
from django.core.cache import cache
from django.core.exceptions import PermissionDenied
from rest_framework.throttling import BaseThrottle

logger = logging.getLogger('uniguide.security')


def client_ip(request):
    # Même règle que la limitation de débit : X-Forwarded-For n'est lu que derrière un proxy de confiance.
    return BaseThrottle().get_ident(request) if request is not None else ''


def _keys(request, email):
    account = str(email or '').strip().lower()

    def key(*parts):
        return 'login:' + hashlib.sha256('|'.join(parts).encode()).hexdigest()

    return (
        (key(account, client_ip(request)), settings.LOGIN_MAX_FAILURES),
        (key(account), settings.LOGIN_MAX_FAILURES_ACCOUNT),
    )


def is_locked(request, email):
    return any(cache.get(key, 0) >= limit for key, limit in _keys(request, email))


def record_failure(request, email):
    for key, _ in _keys(request, email):
        # set() plutôt que incr() : incr() remettrait la durée par défaut du cache (5 minutes).
        cache.set(key, cache.get(key, 0) + 1, settings.LOGIN_LOCK_SECONDS)
    logger.warning('Échec de connexion depuis %s.', client_ip(request))


def clear_failures(request, email):
    cache.delete(_keys(request, email)[0][0])


def unlock(request, email):
    """Après un mot de passe réinitialisé par e-mail : le propriétaire est identifié, on repart de zéro."""
    cache.delete_many([key for key, _ in _keys(request, email)])


class LockoutBackend(ModelBackend):
    """Utilisé par l'API et par l'administration Django."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        email = str(username or kwargs.get('email') or '').strip().lower()
        if is_locked(request, email):
            raise PermissionDenied
        user = super().authenticate(request, username=email, password=password)
        if user is None:
            record_failure(request, email)
        else:
            clear_failures(request, email)
        return user
