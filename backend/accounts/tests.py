import os
import re
import subprocess
import sys
from unittest.mock import patch

from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import Client as DjangoClient
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient

from academics.models import Institution, Program, Semester
from notifications.models import Notification

from .google import GoogleAuthError, verify_id_token
from .models import InstitutionManager, Student, User

GOOGLE_SETTINGS = {'GOOGLE_CLIENT_ID': 'test-client.apps.googleusercontent.com', 'GOOGLE_CLIENT_SECRET': 'secret'}
GOOGLE_INFO = {
    'iss': 'https://accounts.google.com',
    'sub': '1234567890',
    'email': 'Awa.Diop@gmail.com',
    'email_verified': True,
    'given_name': 'Awa',
    'family_name': 'Diop',
}
AJAX = {'HTTP_X_REQUESTED_WITH': 'XmlHttpRequest'}


class AcademicFixtureMixin:
    @classmethod
    def setUpTestData(cls):
        institution = Institution.objects.create(name='Université Test')
        cls.program = Program.objects.create(institution=institution, name='Informatique')
        cls.semester = Semester.objects.create(program=cls.program, name='S1', order=1)
        other_program = Program.objects.create(institution=institution, name='Mathématiques')
        cls.other_semester = Semester.objects.create(program=other_program, name='S1', order=1)

    def setUp(self):
        self.client = APIClient()

    def register_payload(self, **overrides):
        payload = {
            'first_name': 'Moussa',
            'last_name': 'Ba',
            'email': 'moussa@example.com',
            'password': 'Revision-2026!',
            'program': self.program.id,
            'semester': self.semester.id,
            'level': 'L1',
        }
        payload.update(overrides)
        return payload

    def register_verified(self):
        self.client.post('/api/auth/register/', self.register_payload(), format='json')
        User.objects.filter(email='moussa@example.com').update(email_verified=True)
        return self.client.post('/api/auth/login/', {'email': 'moussa@example.com', 'password': 'Revision-2026!'},
                                format='json')


class RegisterLoginTests(AcademicFixtureMixin, TestCase):
    def test_register_creates_student_without_opening_a_session(self):
        response = self.client.post('/api/auth/register/', self.register_payload(email='Moussa@Example.com'), format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertNotIn('access', response.data)
        self.assertNotIn('uniguide_refresh', response.cookies)
        user = User.objects.get(email='moussa@example.com')
        self.assertEqual(user.role, User.Role.STUDENT)
        self.assertTrue(user.student.is_profile_complete)

    def test_register_rejects_duplicate_email(self):
        self.register_verified()
        response = self.client.post('/api/auth/register/', self.register_payload(email='MOUSSA@example.com'), format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('email', response.data)

    def test_register_rejects_semester_from_another_program(self):
        response = self.client.post(
            '/api/auth/register/', self.register_payload(semester=self.other_semester.id), format='json'
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('semester', response.data)

    def test_register_rejects_weak_password(self):
        response = self.client.post('/api/auth/register/', self.register_payload(password='12345678'), format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('password', response.data)

    def test_login_success_and_failure(self):
        self.register_verified()
        ok = self.client.post('/api/auth/login/', {'email': 'MOUSSA@example.com', 'password': 'Revision-2026!'}, format='json')
        self.assertEqual(ok.status_code, 200, ok.data)
        bad = self.client.post('/api/auth/login/', {'email': 'moussa@example.com', 'password': 'mauvais'}, format='json')
        self.assertEqual(bad.status_code, 400)

    def test_me_requires_authentication(self):
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_me_returns_profile_with_token(self):
        tokens = self.register_verified().data
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        response = self.client.get('/api/auth/me/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['email'], 'moussa@example.com')
        self.assertEqual(response.data['student']['program_name'], 'Informatique')


@override_settings(**GOOGLE_SETTINGS)
class GoogleAuthTests(AcademicFixtureMixin, TestCase):
    def post_google(self, **extra):
        return self.client.post('/api/auth/google/', {'code': 'auth-code'}, format='json', **extra)

    @patch('accounts.views.verify_id_token', return_value=GOOGLE_INFO)
    @patch('accounts.views.exchange_code_for_id_token', return_value='id-token')
    def test_new_google_user_is_created_as_student(self, exchange, verify):
        response = self.post_google(**AJAX)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(response.data['created'])
        exchange.assert_called_once_with('auth-code')
        verify.assert_called_once_with('id-token')

        user = User.objects.get(email='awa.diop@gmail.com')
        self.assertEqual(user.google_sub, '1234567890')
        self.assertEqual(user.first_name, 'Awa')
        self.assertFalse(user.has_usable_password())
        self.assertFalse(user.student.is_profile_complete)
        self.assertTrue(response.data['user']['has_google'])

    @patch('accounts.views.verify_id_token', return_value=GOOGLE_INFO)
    @patch('accounts.views.exchange_code_for_id_token', return_value='id-token')
    def test_returning_google_user_is_retrieved(self, *_):
        self.post_google(**AJAX)
        response = self.post_google(**AJAX)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['created'])
        self.assertEqual(User.objects.count(), 1)

    @patch('accounts.views.verify_id_token', return_value={**GOOGLE_INFO, 'email': 'moussa@example.com'})
    @patch('accounts.views.exchange_code_for_id_token', return_value='id-token')
    def test_existing_email_account_is_linked_to_google(self, *_):
        self.client.post('/api/auth/register/', self.register_payload(), format='json')
        response = self.post_google(**AJAX)
        self.assertEqual(response.status_code, 200)
        user = User.objects.get(email='moussa@example.com')
        self.assertEqual(user.google_sub, '1234567890')
        # L'adresse n'avait jamais été vérifiée : le mot de passe a pu être choisi par un usurpateur.
        self.assertFalse(user.has_usable_password())
        self.assertEqual(Student.objects.filter(user=user).count(), 1)

    @patch('accounts.views.verify_id_token', side_effect=GoogleAuthError('Jeton Google invalide.'))
    @patch('accounts.views.exchange_code_for_id_token', return_value='forged')
    def test_invalid_token_is_rejected(self, *_):
        response = self.post_google(**AJAX)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(User.objects.count(), 0)

    def test_missing_csrf_header_is_rejected(self):
        response = self.post_google()
        self.assertEqual(response.status_code, 400)

    @override_settings(GOOGLE_CLIENT_ID='', GOOGLE_CLIENT_SECRET='')
    def test_unconfigured_google_returns_503(self):
        response = self.post_google(**AJAX)
        self.assertEqual(response.status_code, 503)

    @patch('accounts.views.verify_id_token', return_value=GOOGLE_INFO)
    @patch('accounts.views.exchange_code_for_id_token', return_value='id-token')
    def test_google_user_can_complete_profile(self, *_):
        tokens = self.post_google(**AJAX).data
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        response = self.client.patch(
            '/api/auth/me/',
            {'program': self.program.id, 'semester': self.semester.id, 'level': 'L2'},
            format='json',
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data['student']['is_profile_complete'])


@override_settings(**GOOGLE_SETTINGS)
class VerifyIdTokenTests(TestCase):
    """Vérifie les contrôles appliqués au contenu du jeton, une fois la signature validée."""

    @patch('accounts.google.id_token.verify_oauth2_token')
    def test_valid_token(self, verify):
        verify.return_value = GOOGLE_INFO
        self.assertEqual(verify_id_token('token')['sub'], '1234567890')
        # L'audience attendue est bien notre client ID.
        self.assertEqual(verify.call_args.args[2], GOOGLE_SETTINGS['GOOGLE_CLIENT_ID'])

    @patch('accounts.google.id_token.verify_oauth2_token', side_effect=ValueError('bad signature'))
    def test_bad_signature(self, _):
        with self.assertRaises(GoogleAuthError):
            verify_id_token('token')

    @patch('accounts.google.id_token.verify_oauth2_token')
    def test_unverified_email(self, verify):
        verify.return_value = {**GOOGLE_INFO, 'email_verified': False}
        with self.assertRaises(GoogleAuthError):
            verify_id_token('token')

    @patch('accounts.google.id_token.verify_oauth2_token')
    def test_wrong_issuer(self, verify):
        verify.return_value = {**GOOGLE_INFO, 'iss': 'https://evil.example.com'}
        with self.assertRaises(GoogleAuthError):
            verify_id_token('token')


class SessionSecurityTests(AcademicFixtureMixin, TestCase):
    PASSWORD = 'Revision-2026!'

    def setUp(self):
        super().setUp()
        cache.clear()
        self.register_verified()
        self.user = User.objects.get(email='moussa@example.com')

    def login(self, password=PASSWORD, email='moussa@example.com', **extra):
        return APIClient().post('/api/auth/login/', {'email': email, 'password': password}, format='json', **extra)

    def renew(self, raw):
        client = APIClient()
        client.cookies['uniguide_refresh'] = raw
        return client.post('/api/auth/session/', **AJAX)

    def test_refresh_token_is_only_in_a_protected_cookie(self):
        res = self.login()
        self.assertNotIn('refresh', res.data)
        cookie = res.cookies['uniguide_refresh']
        self.assertTrue(cookie['httponly'])
        self.assertEqual(cookie['samesite'], 'Strict')
        self.assertEqual(cookie['path'], '/api/auth/')
        self.assertEqual(res['Cache-Control'], 'private, no-store')

    def test_refresh_rotates_and_old_token_is_refused(self):
        old = self.login().cookies['uniguide_refresh'].value
        res = self.renew(old)
        self.assertEqual(res.status_code, 200)
        self.assertNotEqual(res.cookies['uniguide_refresh'].value, old)
        self.assertEqual(self.renew(old).status_code, 401)

    def test_refresh_requires_the_ajax_header(self):
        self.assertEqual(self.client.post('/api/auth/session/').status_code, 400)
        self.assertEqual(self.client.delete('/api/auth/session/').status_code, 400)

    def test_logout_revokes_the_session_on_the_server(self):
        raw = self.client.cookies['uniguide_refresh'].value
        self.assertEqual(self.client.delete('/api/auth/session/', **AJAX).status_code, 204)
        self.assertEqual(self.renew(raw).status_code, 401)

    def test_invalid_or_missing_cookie(self):
        self.assertEqual(self.renew('n-importe-quoi').status_code, 401)
        self.assertEqual(APIClient().post('/api/auth/session/', **AJAX).status_code, 401)

    def test_disabled_account_cannot_refresh(self):
        raw = self.login().cookies['uniguide_refresh'].value
        User.objects.filter(pk=self.user.pk).update(is_active=False)
        self.assertEqual(self.renew(raw).status_code, 401)

    def test_password_change_closes_every_other_session(self):
        other = self.login()
        mine = APIClient()
        mine.credentials(HTTP_AUTHORIZATION=f"Bearer {self.login().data['access']}")
        bad = mine.post('/api/auth/password/', {'current': 'faux', 'password': 'Nouveau-Passe-77'}, format='json')
        self.assertEqual(bad.status_code, 400)
        weak = mine.post('/api/auth/password/', {'current': self.PASSWORD, 'password': '12345678'}, format='json')
        self.assertEqual(weak.status_code, 400)
        ok = mine.post('/api/auth/password/', {'current': self.PASSWORD, 'password': 'Nouveau-Passe-77'}, format='json')
        self.assertEqual(ok.status_code, 200, ok.data)

        stolen = APIClient()
        stolen.credentials(HTTP_AUTHORIZATION=f"Bearer {other.data['access']}")
        self.assertEqual(stolen.get('/api/auth/me/').status_code, 401)
        self.assertEqual(self.renew(other.cookies['uniguide_refresh'].value).status_code, 401)
        self.assertEqual(self.renew(ok.cookies['uniguide_refresh'].value).status_code, 200)

    def test_login_is_locked_after_five_failures(self):
        for _ in range(5):
            self.assertEqual(self.login('mauvais').status_code, 400)
        self.assertEqual(self.login().status_code, 429)  # même avec le bon mot de passe
        self.assertEqual(self.login(email='MOUSSA@example.com').status_code, 429)
        # Les autres comptes et les autres adresses ne sont pas touchés.
        self.assertEqual(self.login(email='autre@example.com').status_code, 400)
        self.assertEqual(self.login(REMOTE_ADDR='10.0.0.9').status_code, 200)

    def test_forged_ip_header_does_not_bypass_the_lock(self):
        for i in range(5):
            self.login('mauvais', HTTP_X_FORWARDED_FOR=f'1.2.3.{i}')
        self.assertEqual(self.login(HTTP_X_FORWARDED_FOR='9.9.9.9').status_code, 429)

    def test_admin_login_is_locked_too(self):
        User.objects.create_superuser(username='chef', email='chef@example.com', password=self.PASSWORD)
        admin = DjangoClient()
        url = '/admin/login/'
        for _ in range(5):
            admin.post(url, {'username': 'chef@example.com', 'password': 'mauvais'})
        admin.post(url, {'username': 'chef@example.com', 'password': self.PASSWORD})
        self.assertNotIn('_auth_user_id', admin.session)
        cache.clear()
        admin.post(url, {'username': 'chef@example.com', 'password': self.PASSWORD})
        self.assertIn('_auth_user_id', admin.session)

    def test_cross_site_form_login_is_refused(self):
        res = self.client.post('/api/auth/login/', {'email': 'moussa@example.com', 'password': self.PASSWORD},
                               format='multipart')
        self.assertEqual(res.status_code, 415)


class EmailFlowTests(AcademicFixtureMixin, TestCase):
    PASSWORD = 'Revision-2026!'

    def setUp(self):
        super().setUp()
        cache.clear()
        self.manager = User.objects.create_user(username='m', email='m@example.com', password=None, role='admin')
        InstitutionManager.objects.create(user=self.manager, institution=self.program.institution)

    def post(self, path, **data):
        return self.client.post(f'/api/auth/{path}/', data, format='json')

    def register(self, **extra):
        return self.post('register', **self.register_payload(**extra))

    def login(self, password=PASSWORD):
        return self.post('login', email='moussa@example.com', password=password)

    def last_token(self):
        return re.search(r'#(\S+)', mail.outbox[-1].body).group(1)

    def test_account_works_only_after_the_email_is_confirmed(self):
        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(mail.outbox[0].to, ['moussa@example.com'])
        refused = self.login()
        self.assertEqual((refused.status_code, refused.data['code']), (403, 'email_unverified'))
        # L'établissement ne voit pas une inscription non confirmée.
        admin = APIClient()
        admin.force_authenticate(self.manager)
        self.assertEqual(admin.get('/api/institution/students/').data, [])
        self.assertEqual(Notification.objects.count(), 0)

        self.assertEqual(self.post('email/verify', token=self.last_token()).status_code, 200)
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(len(admin.get('/api/institution/students/').data), 1)
        self.post('email/verify', token=self.last_token())  # second clic : sans effet
        self.assertEqual(Notification.objects.filter(user=self.manager).count(), 1)

    def test_wrong_password_does_not_reveal_that_the_email_is_unconfirmed(self):
        self.register()
        self.assertEqual(self.login('mauvais').status_code, 400)

    def test_forged_or_expired_link(self):
        self.register()
        token = self.last_token()
        self.assertEqual(self.post('email/verify', token=token + 'x').status_code, 400)
        self.assertEqual(self.post('email/verify').status_code, 400)
        with patch('accounts.emails.VERIFY_MAX_AGE', -1):
            self.assertEqual(self.post('email/verify', token=token).status_code, 400)

    def test_unconfirmed_registration_does_not_reserve_the_address(self):
        self.register()
        old = self.last_token()
        self.assertEqual(self.register(password='Autre-Passe-2026!').status_code, 201)
        self.assertEqual(User.objects.filter(email='moussa@example.com').count(), 1)
        self.assertEqual(self.post('email/verify', token=old).status_code, 400)
        self.post('email/verify', token=self.last_token())
        self.assertEqual(self.login('Autre-Passe-2026!').status_code, 200)

    def test_resend(self):
        self.register()
        self.assertEqual(self.post('email/resend', email='moussa@example.com').status_code, 200)
        self.assertEqual(len(mail.outbox), 2)

    def test_forgotten_password(self):
        session = self.register_verified()
        mail.outbox.clear()
        self.assertEqual(self.post('password/forgot', email='MOUSSA@example.com').status_code, 200)
        token = self.last_token()
        self.assertEqual(self.post('password/reset', token=token, password='12345678').status_code, 400)
        for _ in range(5):
            self.login('mauvais')
        self.assertEqual(self.post('password/reset', token=token, password='Tout-Nouveau-88').status_code, 200)
        self.assertEqual(self.post('password/reset', token=token, password='Encore-Un-99!').status_code, 400)
        self.assertEqual(self.login().status_code, 400)
        self.assertEqual(self.login('Tout-Nouveau-88').status_code, 200)
        stolen = APIClient()
        stolen.credentials(HTTP_AUTHORIZATION=f"Bearer {session.data['access']}")
        self.assertEqual(stolen.get('/api/auth/me/').status_code, 401)

    def test_reset_link_expires(self):
        self.register_verified()
        self.post('password/forgot', email='moussa@example.com')
        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            res = self.post('password/reset', token=self.last_token(), password='Tout-Nouveau-88')
        self.assertEqual(res.status_code, 400)
        for bad in ('', 'x', 'MQ.x', '%%%.abc'):
            self.assertEqual(self.post('password/reset', token=bad, password='Tout-Nouveau-88').status_code, 400)

    def test_forgot_never_reveals_accounts_and_is_limited(self):
        self.register_verified()
        mail.outbox.clear()
        unknown = self.post('password/forgot', email='inconnu@example.com')
        self.assertEqual(len(mail.outbox), 0)
        answers = [self.post('password/forgot', email='moussa@example.com') for _ in range(5)]
        self.assertTrue(all((r.status_code, r.data) == (unknown.status_code, unknown.data) for r in answers))
        self.assertEqual(len(mail.outbox), 3)


class ProductionSettingsTests(SimpleTestCase):
    """La production refuse de démarrer avec une configuration dangereuse."""

    GOOD = {
        'DJANGO_DEBUG': 'false', 'DJANGO_SECRET_KEY': 'k3-Zp9_qLw7Xv2Tn5' * 4, 'DJANGO_ALLOWED_HOSTS': 'uniguide.example',
        'FRONTEND_URL': 'https://uniguide.example', 'POSTGRES_DB': 'x', 'EMAIL_HOST': 'smtp.example',
    }

    def check(self, **env):
        return subprocess.run(
            [sys.executable, 'manage.py', 'check', '--deploy', '--fail-level', 'WARNING'],
            cwd=settings.BASE_DIR, env={**os.environ, **self.GOOD, **env}, capture_output=True, text=True)

    def test_good_configuration_has_no_warning(self):
        res = self.check()
        self.assertEqual(res.returncode, 0, res.stderr)

    def test_dangerous_configurations_are_refused(self):
        for bad in ({'DJANGO_SECRET_KEY': 'change-me'}, {'DJANGO_ALLOWED_HOSTS': '*'}, {'DJANGO_ALLOWED_HOSTS': ''},
                    {'FRONTEND_URL': 'http://uniguide.example'}, {'POSTGRES_DB': ''}, {'EMAIL_HOST': ''}):
            with self.subTest(bad):
                self.assertNotEqual(self.check(**bad).returncode, 0)
