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

from quizzes.models import Quiz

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
        self.assertEqual(data['preferences']['week'][0], {'start': '18:00', 'minutes': 90})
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
        res = self.client.post('/api/coach/planning/', {'week': [{'start': '17:00', 'minutes': 45}] * 7}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(StudySession.objects.filter(pk=first['id'], done=True).exists())
        today = [s for s in res.data['sessions'] if s['date'] == timezone.localdate()]
        self.assertEqual(len(today), 1)  # 45 min/jour → 1 séance (celle déjà faite)

    def test_weak_chapter_comes_first_and_diagnosis_agrees(self):
        teacher = User.objects.get(username='t')
        day = timezone.localdate() - timedelta(days=5)
        for chapter, score in ((self.ch1, 16), (self.ch2, 5)):
            a = Assessment.objects.create(subject=self.algo, title=f'TP {chapter.title}', max_score=20, chapter=chapter,
                                          assessment_date=day)
            record_grade(assessment=a, student=self.student, score=score, modified_by=teacher)
        sessions = self.client.get('/api/coach/planning/').data['sessions']
        algo = [s for s in sessions if s['subject']['name'] == 'Algo']
        self.assertEqual(algo[0]['chapter']['title'], 'while')
        self.assertIn('5/20', algo[0]['reason'])
        report = self.client.get('/api/student/diagnosis/').data
        action = report['actions'][0]
        self.assertEqual(action['chapter']['title'], 'while')
        self.assertEqual(action['session']['date'], algo[0]['date'])
        row = next(r for r in report['subjects'] if r['name'] == 'Algo')
        self.assertEqual([(c['title'], c['status']) for c in row['map']], [('for', 'strong'), ('while', 'priority')])
        self.assertEqual(row['weight'], 3.0)
        self.assertEqual([a['title'] for a in report['to_come']], ['DS Maths'])

    def test_quiz_feeds_the_map_without_becoming_a_grade(self):
        Quiz.objects.create(owner=self.student.user, course=self.course, chapter=self.ch2, title='x', status='ready',
                            questions=[{}, {}, {}, {}], score=1, submitted_at=timezone.now())
        row = next(r for r in self.client.get('/api/student/diagnosis/').data['subjects'] if r['name'] == 'Algo')
        cell = next(c for c in row['map'] if c['title'] == 'while')
        self.assertEqual((cell['source'], cell['status'], cell['quiz']['last']), ('quiz', 'priority', 25))
        self.assertEqual(row['average'], 7.0)

    def test_move_session_is_kept_and_conflicts_are_refused(self):
        sessions = self.client.get('/api/coach/planning/').data['sessions']
        first, second = sessions[0], sessions[1]
        url = f"/api/coach/sessions/{first['id']}/"
        clash = self.client.patch(url, {'date': second['date'], 'start': second['start']}, format='json')
        self.assertEqual(clash.status_code, 400)
        far = timezone.localdate() + timedelta(days=9)
        self.assertEqual(self.client.patch(url, {'date': far}, format='json').status_code, 400)
        target = timezone.localdate() + timedelta(days=3)
        moved = self.client.patch(url, {'date': target, 'start': '08:30'}, format='json')
        self.assertEqual((moved.status_code, moved.data['end'], moved.data['pinned']), (200, '09:15', True))
        self.client.post('/api/coach/planning/', {'week': [{'start': '20:00', 'minutes': 90}] * 7}, format='json')
        kept = StudySession.objects.get(pk=first['id'])
        self.assertEqual((kept.date, kept.start.hour), (target, 8))
        self.assertEqual(StudySession.objects.filter(student=self.student, date=target).count(), 2)

    def test_plan_adapts_to_new_assessment_and_rejects_bad_week(self):
        ids = [s['id'] for s in self.client.get('/api/coach/planning/').data['sessions']]
        self.assertEqual(ids, [s['id'] for s in self.client.get('/api/coach/planning/').data['sessions']])
        Assessment.objects.create(subject=self.algo, title='Examen Algo', max_score=20,
                                  assessment_date=timezone.localdate() + timedelta(days=5))
        data = self.client.get('/api/coach/planning/').data
        self.assertTrue(any('Examen Algo' in s['reason'] for s in data['sessions']))
        self.assertEqual([e['title'] for e in data['exams']], ['DS Maths', 'Examen Algo'])
        rest = [{'start': '18:00', 'minutes': 0}] * 7
        late = [{'start': '23:00', 'minutes': 90}] * 7
        for week in (rest, late, rest[:3]):
            self.assertEqual(self.client.post('/api/coach/planning/', {'week': week}, format='json').status_code, 400)

    def test_progress(self):
        data = self.client.get('/api/coach/progress/').data
        self.assertEqual(data['totals']['grades'], 1)
        self.assertEqual(data['timeline'][0]['general'], 7.0)
        self.assertEqual(data['month_ago_average'], 7.0)
        self.assertEqual(len(data['weeks']), 4)
        algo = next(s for s in data['subjects'] if s['name'] == 'Algo')
        self.assertEqual(algo['series'][0]['value'], 7.0)
