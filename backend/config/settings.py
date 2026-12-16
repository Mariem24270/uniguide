"""
Configuration Django de UniGuide.

Les valeurs sensibles (clé secrète, identifiants Google, base PostgreSQL)
sont lues depuis le fichier .env (voir .env.example).
"""

import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


def env_bool(name, default=False):
    return os.getenv(name, str(default)).lower() in ('1', 'true', 'yes', 'on')


def env_list(name, default=''):
    return [item.strip() for item in os.getenv(name, default).split(',') if item.strip()]


# Sécurisé par défaut : le mode développement doit être demandé explicitement (DJANGO_DEBUG=true).
DEBUG = env_bool('DJANGO_DEBUG', False)
SECRET_KEY = os.getenv('DJANGO_SECRET_KEY', '')
ALLOWED_HOSTS = env_list('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1' if DEBUG else '')
# Adresse du front-end (liens d'invitation).
FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:5173' if DEBUG else '').rstrip('/')

if DEBUG:
    SECRET_KEY = SECRET_KEY or 'dev-only-insecure-key-change-me-' + 'x' * 32
else:
    # En production, une configuration dangereuse empêche le démarrage au lieu de passer inaperçue.
    if len(SECRET_KEY) < 50 or SECRET_KEY.startswith(('dev-only', 'change-me', 'django-insecure')):
        raise ImproperlyConfigured('DJANGO_SECRET_KEY doit être une valeur aléatoire d’au moins 50 caractères.')
    if not ALLOWED_HOSTS or '*' in ALLOWED_HOSTS:
        raise ImproperlyConfigured('DJANGO_ALLOWED_HOSTS doit contenir le nom de domaine du site (jamais « * »).')
    if not FRONTEND_URL.startswith('https://'):
        raise ImproperlyConfigured('FRONTEND_URL doit être l’adresse publique du site, en https://.')
    if not os.getenv('POSTGRES_DB'):
        raise ImproperlyConfigured('POSTGRES_DB est obligatoire en production (SQLite est réservé au développement).')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework_simplejwt.token_blacklist',
    'academics',
    'accounts',
    'courses',
    'assessments',
    'notifications.apps.NotificationsConfig',
    'student',
    'institution',
    'teacher',
    'superadmin',
    'classroom',
    'quizzes',
    'coach',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'config.middleware.ApiHeadersMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Base de données : PostgreSQL si POSTGRES_DB est défini, sinon SQLite (développement).
if os.getenv('POSTGRES_DB'):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.getenv('POSTGRES_DB'),
            'USER': os.getenv('POSTGRES_USER', ''),
            'PASSWORD': os.getenv('POSTGRES_PASSWORD', ''),
            'HOST': os.getenv('POSTGRES_HOST', 'localhost'),
            'PORT': os.getenv('POSTGRES_PORT', '5432'),
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

AUTH_USER_MODEL = 'accounts.User'
# Vérification du mot de passe avec blocage temporaire après plusieurs échecs (API et administration).
AUTHENTICATION_BACKENDS = ['accounts.lockout.LockoutBackend']
LOGIN_MAX_FAILURES = 5  # par compte et par adresse IP
LOGIN_MAX_FAILURES_ACCOUNT = 50  # par compte, toutes adresses confondues (attaque répartie)
LOGIN_LOCK_SECONDS = 15 * 60

# Compteurs (limitation de débit, blocages). En production ils sont partagés entre les processus via la base.
CACHES = {
    'default': (
        {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'} if DEBUG else
        {'BACKEND': 'django.core.cache.backends.db.DatabaseCache', 'LOCATION': 'django_cache',
         'OPTIONS': {'MAX_ENTRIES': 50000}}
    )
}

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'fr-fr'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
if not DEBUG:
    # Fichiers statiques de l'administration Django, servis par l'application elle-même.
    MIDDLEWARE.insert(1, 'whitenoise.middleware.WhiteNoiseMiddleware')

# --- Sécurité HTTP ------------------------------------------------------
# Nombre de serveurs intermédiaires de confiance (Caddy, nginx…) devant Django. L'adresse IP du
# visiteur n'est lue dans X-Forwarded-For que dans ce cas : sinon n'importe qui pourrait la falsifier.
TRUSTED_PROXIES = int(os.getenv('TRUSTED_PROXIES', '0' if DEBUG else '1'))
if TRUSTED_PROXIES:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

SECURE_SSL_REDIRECT = not DEBUG
SECURE_REDIRECT_EXEMPT = [r'^api/health/$']  # sonde interne du conteneur, en HTTP
SECURE_HSTS_SECONDS = 0 if DEBUG else int(os.getenv('HSTS_SECONDS', str(30 * 24 * 3600)))
SECURE_REFERRER_POLICY = 'same-origin'
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_AGE = 8 * 3600  # session de l'administration Django
X_FRAME_OPTIONS = 'DENY'
CSRF_TRUSTED_ORIGINS = [] if DEBUG else [FRONTEND_URL]
# HSTS n'est volontairement pas étendu aux sous-domaines ni préchargé : ils peuvent appartenir à d'autres sites.
SILENCED_SYSTEM_CHECKS = ['security.W005', 'security.W021']

# Adresse de l'administration Django (à personnaliser en production).
ADMIN_PATH = os.getenv('DJANGO_ADMIN_PATH', 'admin').strip('/') + '/'

# Fichiers déposés (PDF de cours). Ils ne sont jamais servis publiquement :
# le téléchargement passe par une vue qui vérifie les droits de l'étudiant.
MEDIA_ROOT = BASE_DIR / 'media'
MEDIA_URL = '/media/'
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# --- API REST -----------------------------------------------------------
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
        *(['rest_framework.renderers.BrowsableAPIRenderer'] if DEBUG else []),
    ],
    'NUM_PROXIES': TRUSTED_PROXIES,
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        # Par adresse IP : une école entière peut partager la même, les limites en tiennent compte.
        'anon': '120/min',
        'auth': os.getenv('AUTH_THROTTLE_RATE', '30/min'),
        'session': '120/min',
        # Par utilisateur connecté.
        'user': '300/min',
        'password': '10/hour',
    },
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=15),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    # Changer de mot de passe invalide immédiatement tous les jetons déjà émis.
    'CHECK_REVOKE_TOKEN': True,
}
# Le jeton de renouvellement n'est jamais donné au JavaScript : il voyage dans un cookie HttpOnly.
REFRESH_COOKIE = 'uniguide_refresh'
REFRESH_COOKIE_PATH = '/api/auth/'

# --- Google OAuth 2.0 (Google Identity Services) ------------------------
# Identifiants d'un client OAuth « Application Web » créé dans Google Cloud Console.
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID', '')
GOOGLE_CLIENT_SECRET = os.getenv('GOOGLE_CLIENT_SECRET', '')


# E-mails (confirmation d'adresse, mot de passe oublié) : serveur SMTP si EMAIL_HOST est défini.
# Sinon, en développement, chaque message est écrit dans un fichier du dossier backend/emails/.
EMAIL_HOST = os.getenv('EMAIL_HOST', '')
if EMAIL_HOST:
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
    EMAIL_PORT = int(os.getenv('EMAIL_PORT') or 587)
    EMAIL_USE_SSL = EMAIL_PORT == 465
    EMAIL_USE_TLS = not EMAIL_USE_SSL
    EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
    EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
    EMAIL_TIMEOUT = 20
elif DEBUG:
    EMAIL_BACKEND = 'django.core.mail.backends.filebased.EmailBackend'
    EMAIL_FILE_PATH = BASE_DIR / 'emails'
else:
    raise ImproperlyConfigured('EMAIL_HOST est obligatoire : sans e-mail, personne ne peut confirmer son inscription.')
DEFAULT_FROM_EMAIL = os.getenv('EMAIL_FROM') or f"UniGuide <{os.getenv('EMAIL_HOST_USER') or 'no-reply@uniguide.local'}>"
PASSWORD_RESET_TIMEOUT = 3600  # secondes

# Les établissements inscrits en ligne doivent être validés depuis /admin,
# sauf si cette option est activée (pratique pour une démonstration).
INSTITUTIONS_AUTO_APPROVE = env_bool('INSTITUTIONS_AUTO_APPROVE', False)

# --- Génération de QCM (Claude, API Anthropic) ----------------------------
# La clé reste côté serveur. Sans clé, la fonctionnalité est simplement indiquée comme non configurée.
ANTHROPIC_API_KEY = os.getenv('ANTHROPIC_API_KEY', '')
QUIZ_MODEL = os.getenv('QUIZ_MODEL', 'claude-opus-5-5')
QUIZ_DAILY_LIMIT = int(os.getenv('QUIZ_DAILY_LIMIT', '10'))  # générations par utilisateur et par jour

# Génération de QCM par IA. QUIZ_AI_PROVIDER = ollama (modèle open source, local ou distant)
# ou anthropic (Claude, payant, utilise ANTHROPIC_API_KEY et QUIZ_MODEL).
QUIZ_AI_PROVIDER = os.getenv('QUIZ_AI_PROVIDER', 'ollama').strip().lower()
OLLAMA_BASE_URL = os.getenv('OLLAMA_BASE_URL', 'http://127.0.0.1:11434').rstrip('/')
OLLAMA_MODEL = os.getenv('OLLAMA_MODEL', 'qwen2.5:3b')
OLLAMA_API_KEY = os.getenv('OLLAMA_API_KEY', '')  # facultatif : serveur distant protégé (Authorization: Bearer)
OLLAMA_TIMEOUT = int(os.getenv('OLLAMA_TIMEOUT', '900'))  # secondes par appel au modèle
OLLAMA_NUM_CTX = int(os.getenv('OLLAMA_NUM_CTX', '8192'))  # fenêtre de contexte demandée au modèle
QUIZ_BATCH_SIZE = int(os.getenv('QUIZ_BATCH_SIZE', '3'))  # questions demandées par appel au modèle
QUIZ_CHUNK_CHARS = int(os.getenv('QUIZ_CHUNK_CHARS', '6000'))  # taille d'un extrait de cours envoyé au modèle
QUIZ_VERIFY = os.getenv('QUIZ_VERIFY', '1') == '1'  # contre-vérification de chaque corrigé (Ollama)
QUIZ_MAX_QUESTIONS = int(os.getenv('QUIZ_MAX_QUESTIONS', '30'))
QUIZ_ASYNC = os.getenv('QUIZ_ASYNC', '1') == '1'  # génération en tâche de fond (désactivée dans les tests)
COACH_DAILY_MESSAGES = int(os.getenv('COACH_DAILY_MESSAGES', '40'))  # questions à l'assistant par jour

# Mot de passe des comptes créés par seed_demo. Vide en production : la commande refuse alors de s'exécuter.
DEMO_PASSWORD = os.getenv('DEMO_PASSWORD', 'UniGuide-Demo-2026' if DEBUG else '')

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {'simple': {'format': '{asctime} {levelname} {name} {message}', 'style': '{'}},
    'handlers': {'console': {'class': 'logging.StreamHandler', 'formatter': 'simple'}},
    'loggers': {
        'uniguide': {'handlers': ['console'], 'level': 'INFO'},
        **({} if DEBUG else {'django': {'handlers': ['console'], 'level': 'WARNING', 'propagate': False}}),
    },
}
