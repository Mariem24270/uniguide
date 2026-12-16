"""
Configuration Django de UniGuide.

Les valeurs sensibles (clé secrète, identifiants Google, base PostgreSQL)
sont lues depuis le fichier .env (voir .env.example).
"""

import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


def env_bool(name, default=False):
    return os.getenv(name, str(default)).lower() in ('1', 'true', 'yes', 'on')


def env_list(name, default=''):
    return [item.strip() for item in os.getenv(name, default).split(',') if item.strip()]


DEBUG = env_bool('DJANGO_DEBUG', True)
SECRET_KEY = os.getenv('DJANGO_SECRET_KEY', 'dev-only-insecure-key-change-me-' + 'x' * 32)
if not DEBUG and SECRET_KEY.startswith('dev-only'):
    raise RuntimeError('DJANGO_SECRET_KEY doit être défini en production.')

ALLOWED_HOSTS = env_list('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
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

STATIC_URL = 'static/'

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
    'DEFAULT_THROTTLE_RATES': {
        # Limite les tentatives sur les routes d'authentification.
        'auth': os.getenv('AUTH_THROTTLE_RATE', '20/min'),
    },
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=30),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
}

# --- Google OAuth 2.0 (Google Identity Services) ------------------------
# Identifiants d'un client OAuth « Application Web » créé dans Google Cloud Console.
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID', '')
GOOGLE_CLIENT_SECRET = os.getenv('GOOGLE_CLIENT_SECRET', '')


# Adresse du front-end (liens d'invitation).
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://localhost:5173')

# Envoi des e-mails : affichés dans la console en développement.
EMAIL_BACKEND = os.environ.get('EMAIL_BACKEND', 'django.core.mail.backends.console.EmailBackend')
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL', 'UniGuide <no-reply@uniguide.local>')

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
