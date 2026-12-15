import shutil
import tempfile
from unittest import mock

from django.core.files.base import ContentFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from academics.models import AcademicYear, Institution, Program, Semester, Subject, TeachingAssignment
from accounts.models import Student, Teacher, User
from courses.models import Chapter, Course, CourseDocument
from courses.simple_pdf import build_pdf

from . import generator
from .models import Quiz

MEDIA = tempfile.mkdtemp()

FAKE = {
    'title': 'QCM Boucles',
    'questions': [
        {'question': 'Que fait une boucle for ?', 'choices': ['Répète', 'Trie', 'Compile', 'Supprime'],
         'answer': 0, 'explanation': 'Elle répète un bloc.', 'notion': 'Boucles'},
        {'question': 'Mauvaise question', 'choices': ['A', 'B'], 'answer': 0, 'explanation': '', 'notion': ''},
        {'question': 'Une boucle while s’arrête…', 'choices': ['jamais', 'quand la condition est fausse',
                                                             'après 10 tours', 'au hasard'],
         'answer': 1, 'explanation': 'Condition évaluée à chaque tour.', 'notion': 'Boucles'},
    ],
}


def fake_response(payload):
    import json
    block = mock.Mock(type='text', text=json.dumps(payload))
    return mock.Mock(stop_reason='end_turn', content=[block], model='claude-opus-5-5')


@override_settings(MEDIA_ROOT=MEDIA, ANTHROPIC_API_KEY='test-key', QUIZ_DAILY_LIMIT=3)
class QuizTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        inst = Institution.objects.create(name='Inst', status='active')
        prog = Program.objects.create(institution=inst, name='Info')
        s1 = Semester.objects.create(program=prog, name='S1', order=1)
        s2 = Semester.objects.create(program=prog, name='S2', order=2)
        algo = Subject.objects.create(semester=s1, name='Algo')
        other = Subject.objects.create(semester=s2, name='Réseaux')
        prof = User.objects.create_user(username='prof', email='prof@x.test', password='p-12345678', role='teacher')
        teacher = Teacher.objects.create(user=prof, institution=inst)
        TeachingAssignment.objects.create(teacher=teacher, subject=algo, academic_year=AcademicYear.current())
        self.prof = prof
        self.course = Course.objects.create(subject=algo, teacher=teacher, title='Boucles')
        self.chapter = Chapter.objects.create(course=self.course, title='La boucle for', order_number=1)
        pdf = build_pdf('Boucles', [('for', 'Une boucle for répète un bloc.')], 'Algo')
        doc = CourseDocument(course=self.course, chapter=self.chapter, title='Chapitre 1')
        doc.file.save('ch1.pdf', ContentFile(pdf), save=True)
        self.empty_course = Course.objects.create(subject=algo, teacher=teacher, title='Sans PDF')
        self.foreign = Course.objects.create(subject=other, title='Autre semestre')
        self.alice = self.make_student('alice', s1, 'approved')
        self.pending = self.make_student('paul', s1, 'pending')

    def make_student(self, name, semester, enrollment):
        user = User.objects.create_user(username=name, email=f'{name}@x.test', password='p-12345678')
        Student.objects.create(user=user, program=semester.program, semester=semester, level='L1',
                               enrollment_status=enrollment)
        return user

    def client_for(self, user):
        c = APIClient()
        c.force_authenticate(user)
        return c

    def generate(self, user, **data):
        with mock.patch('anthropic.resources.beta.messages.Messages.create', return_value=fake_response(FAKE)) as m:
            res = self.client_for(user).post('/api/quizzes/', {'course': self.course.id, 'count': 5, **data},
                                             format='json')
        return res, m

    def test_generate_hides_answers_until_submitted(self):
        res, call = self.generate(self.alice, chapter=self.chapter.id, difficulty='easy')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(len(res.data['questions']), 2)  # la question invalide est écartée
        self.assertNotIn('answer', res.data['questions'][0])
        # Le PDF du chapitre est envoyé au modèle
        content = call.call_args.kwargs['messages'][0]['content']
        self.assertEqual(content[0]['type'], 'document')
        self.assertEqual(call.call_args.kwargs['model'], 'claude-opus-5-5')

        quiz_id = res.data['id']
        alice = self.client_for(self.alice)
        res = alice.post(f'/api/quizzes/{quiz_id}/submit/', {'answers': [0, 3]}, format='json')
        self.assertEqual(res.data['score'], 1)
        self.assertTrue(res.data['questions'][0]['correct'])
        self.assertEqual(res.data['questions'][1]['answer'], 1)
        self.assertEqual(alice.post(f'/api/quizzes/{quiz_id}/submit/', {'answers': [0, 1]},
                                    format='json').status_code, 409)
        listing = alice.get('/api/quizzes/').data
        self.assertEqual(listing['stats'], {'completed': 1, 'average': 50})

    def test_scope_and_enrollment(self):
        self.assertEqual(self.client_for(self.pending).get('/api/quizzes/').status_code, 403)
        res, _ = self.generate(self.alice, course=self.foreign.id)
        self.assertEqual(res.status_code, 404)
        res, _ = self.generate(self.alice, course=self.empty_course.id)
        self.assertEqual(res.status_code, 400)
        # Un enseignant peut tester un QCM sur son propre cours
        res, _ = self.generate(self.prof)
        self.assertEqual(res.status_code, 201)
        # Personne d'autre ne voit ce QCM
        self.assertEqual(self.client_for(self.alice).get(f"/api/quizzes/{res.data['id']}/").status_code, 404)

    def test_daily_limit(self):
        for _ in range(3):
            self.assertEqual(self.generate(self.alice)[0].status_code, 201)
        self.assertEqual(self.generate(self.alice)[0].status_code, 429)

    @override_settings(ANTHROPIC_API_KEY='')
    def test_not_configured(self):
        self.assertFalse(self.client_for(self.alice).get('/api/quizzes/').data['available'])
        res, call = self.generate(self.alice)
        self.assertEqual(res.status_code, 503)
        call.assert_not_called()
        self.assertEqual(Quiz.objects.count(), 0)

    def test_clean_rejects_bad_answers(self):
        bad = {'questions': [{'question': 'Q', 'choices': ['a', 'b', 'c', 'd'], 'answer': 7}]}
        self.assertEqual(generator._clean(bad, 5), [])
