from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from academics.models import Institution, Program, Semester

from .google import GoogleAuthError, verify_id_token
from .models import Student, User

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


class RegisterLoginTests(AcademicFixtureMixin, TestCase):
    def test_register_creates_student_and_returns_tokens(self):
        response = self.client.post('/api/auth/register/', self.register_payload(email='Moussa@Example.com'), format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        user = User.objects.get(email='moussa@example.com')
        self.assertEqual(user.role, User.Role.STUDENT)
        self.assertTrue(user.student.is_profile_complete)

    def test_register_rejects_duplicate_email(self):
        self.client.post('/api/auth/register/', self.register_payload(), format='json')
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
        self.client.post('/api/auth/register/', self.register_payload(), format='json')
        ok = self.client.post('/api/auth/login/', {'email': 'MOUSSA@example.com', 'password': 'Revision-2026!'}, format='json')
        self.assertEqual(ok.status_code, 200, ok.data)
        bad = self.client.post('/api/auth/login/', {'email': 'moussa@example.com', 'password': 'mauvais'}, format='json')
        self.assertEqual(bad.status_code, 400)

    def test_me_requires_authentication(self):
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_me_returns_profile_with_token(self):
        tokens = self.client.post('/api/auth/register/', self.register_payload(), format='json').data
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
        self.assertTrue(user.has_usable_password())  # le mot de passe reste valable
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
