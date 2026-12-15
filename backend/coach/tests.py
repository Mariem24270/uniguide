import shutil
import tempfile
from datetime import timedelta
from unittest import mock

from django.core.files.base import ContentFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from academics.models import Institution, Program, Semester, Subject
from accounts.models import Student, User
from assessments.models import Assessment
from assessments.services import record_grade
from courses.models import Chapter, Course, CourseDocument
from courses.simple_pdf import build_pdf

from .models import Conversation, StudySession

MEDIA = tempfile.mkdtemp()


def fake_reply(text):
    return mock.Mock(stop_reason='end_turn', content=[mock.Mock(type='text', text=text)], model='claude-opus-5-5')


@override_settings(MEDIA_ROOT=MEDIA, ANTHROPIC_API_KEY='test-key')
class CoachTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        inst = Institution.objects.create(name='Inst', status='active')
        prog = Program.objects.create(institution=inst, name='Info')
        s1 = Semester.objects.create(program=prog, name='S1', order=1)
        self.algo = Subject.objects.create(semester=s1, name='Algo', coefficient=4)
        self.maths = Subject.objects.create(semester=s1, name='Maths', coefficient=2)
        self.course = Course.objects.create(subject=self.algo, title='Boucles')
        self.ch1 = Chapter.objects.create(course=self.course, title='for', order_number=1)
        self.ch2 = Chapter.objects.create(course=self.course, title='while', order_number=2)
        doc = CourseDocument(course=self.course, chapter=self.ch1, title='Chapitre 1')
        doc.file.save('c1.pdf', ContentFile(build_pdf('Boucles', [('for', 'Une boucle for répète.')])), save=True)
        user = User.objects.create_user(username='a', email='a@x.test', password='p-12345678')
        self.student = Student.objects.create(user=user, program=prog, semester=s1, level='L1',
                                              enrollment_status='approved')
        self.client = APIClient()
        self.client.force_authenticate(user)
        teacher = User.objects.create_user(username='t', email='t@x.test', password='p-12345678', role='teacher')
        self.exam = Assessment.objects.create(subject=self.maths, title='DS Maths', max_score=20,
                                              assessment_date=timezone.localdate() + timedelta(days=2))
        past = Assessment.objects.create(subject=self.algo, title='Interro', max_score=20,
                                         assessment_date=timezone.localdate() - timedelta(days=40))
        record_grade(assessment=past, student=self.student, score=7, modified_by=teacher)

    def test_assistant_conversation(self):
        listing = self.client.get('/api/coach/conversations/').data
        self.assertTrue(listing['available'])
        self.assertEqual([c['id'] for c in listing['courses']], [self.course.id])
        conv = self.client.post('/api/coach/conversations/', {'course': self.course.id}, format='json').data
        with mock.patch('anthropic.resources.beta.messages.Messages.create',
                        return_value=fake_reply('Une **boucle** répète un bloc.')) as call:
            res = self.client.post(f"/api/coach/conversations/{conv['id']}/messages/",
                                   {'content': 'C’est quoi une boucle ?'}, format='json')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['answer']['content'], 'Une **boucle** répète un bloc.')
        sent = call.call_args.kwargs['messages']
        self.assertEqual(sent[0]['content'][0]['type'], 'document')
        self.assertIn('cache_control', sent[0]['content'][0])
        self.assertEqual(sent[-1], {'role': 'user', 'content': 'C’est quoi une boucle ?'})
        detail = self.client.get(f"/api/coach/conversations/{conv['id']}/").data
        self.assertEqual([m['role'] for m in detail['messages']], ['user', 'assistant'])
        self.assertEqual(detail['title'], 'C’est quoi une boucle ?')

    def test_assistant_isolation_and_enrollment(self):
        other = User.objects.create_user(username='b', email='b@x.test', password='p-12345678')
        Student.objects.create(user=other, program=self.student.program, semester=self.student.semester,
                               level='L1', enrollment_status='approved')
        conv = Conversation.objects.create(student=self.student, course=self.course, title='x')
        c = APIClient()
        c.force_authenticate(other)
        self.assertEqual(c.get(f'/api/coach/conversations/{conv.id}/').status_code, 404)
        self.student.enrollment_status = 'pending'
        self.student.save()
        self.client.force_authenticate(User.objects.get(pk=self.student.user_id))
        self.assertEqual(self.client.get('/api/coach/conversations/').status_code, 403)
        self.assertEqual(self.client.get('/api/coach/planning/').status_code, 403)

    @override_settings(ANTHROPIC_API_KEY='')
    def test_assistant_not_configured(self):
        conv = Conversation.objects.create(student=self.student, course=self.course, title='x')
        res = self.client.post(f'/api/coach/conversations/{conv.id}/messages/', {'content': 'Salut'}, format='json')
        self.assertEqual(res.status_code, 503)
        self.assertEqual(conv.messages.count(), 0)

    def test_planning_prioritises_exam_and_weak_subject(self):
        data = self.client.get('/api/coach/planning/').data
        sessions = data['sessions']
        self.assertTrue(sessions)
        self.assertEqual(data['preferences']['minutes_per_day'], 90)
        today = [s for s in sessions if s['date'] == timezone.localdate()]
        self.assertEqual(len(today), 2)
        # Évaluation de maths dans 2 jours : préparation dès aujourd'hui, et la matière faible (algo) aussi
        self.assertEqual({s['subject']['name'] for s in today}, {'Maths', 'Algo'})
        maths = next(s for s in today if s['subject']['name'] == 'Maths')
        self.assertEqual(maths['kind'], 'exam')
        self.assertIn('DS Maths', maths['reason'])
        algo = next(s for s in today if s['subject']['name'] == 'Algo')
        self.assertEqual(algo['chapter']['title'], 'for')
        # Pas de séance de maths après l'évaluation
        exam_day = self.exam.assessment_date
        self.assertFalse(any(s['subject']['name'] == 'Maths' and s['kind'] == 'exam' and s['date'] > exam_day
                             for s in sessions))

    def test_marking_done_and_rebuild_keeps_done(self):
        sessions = self.client.get('/api/coach/planning/').data['sessions']
        first = sessions[0]
        res = self.client.patch(f"/api/coach/sessions/{first['id']}/", {'done': True}, format='json')
        self.assertTrue(res.data['done'])
        res = self.client.post('/api/coach/planning/', {'minutes_per_day': 45, 'rest_day': None}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(StudySession.objects.filter(pk=first['id'], done=True).exists())
        today = [s for s in res.data['sessions'] if s['date'] == timezone.localdate()]
        self.assertEqual(len(today), 1)  # 45 min/jour → 1 séance (celle déjà faite)

    def test_progress(self):
        data = self.client.get('/api/coach/progress/').data
        self.assertEqual(data['totals']['grades'], 1)
        self.assertEqual(data['timeline'][0]['general'], 7.0)
        self.assertEqual(data['month_ago_average'], 7.0)
        self.assertEqual(len(data['weeks']), 4)
        algo = next(s for s in data['subjects'] if s['name'] == 'Algo')
        self.assertEqual(algo['series'][0]['value'], 7.0)
