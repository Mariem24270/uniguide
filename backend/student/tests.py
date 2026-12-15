import shutil
import tempfile
from datetime import timedelta

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from academics.models import Institution, Program, Semester, Subject
from accounts.models import Student, Teacher, User
from assessments.models import Assessment, GradeHistory
from assessments.services import record_grade
from courses.models import Chapter, Course, CourseDocument
from courses.simple_pdf import build_pdf
from notifications.models import Notification
from student.diagnosis import diagnose

MEDIA = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=MEDIA)
class StudentSpaceTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        inst = Institution.objects.create(name='Inst', type='university')
        prog = Program.objects.create(institution=inst, name='Info')
        self.s1 = Semester.objects.create(program=prog, name='S1', order=1)
        self.s2 = Semester.objects.create(program=prog, name='S2', order=2)
        self.math = Subject.objects.create(semester=self.s1, name='Maths', coefficient=3)
        self.algo = Subject.objects.create(semester=self.s1, name='Algo', coefficient=2)
        self.other = Subject.objects.create(semester=self.s2, name='Réseaux', coefficient=1)

        self.teacher_user = User.objects.create_user(
            username='prof', email='prof@x.test', password='pass-12345', role=User.Role.TEACHER)
        self.teacher = Teacher.objects.create(user=self.teacher_user, institution=inst)

        self.alice = self._student('alice', self.s1)
        self.bob = self._student('bob', self.s1)

        self.course = Course.objects.create(subject=self.math, title='Analyse')
        self.chapter = Chapter.objects.create(course=self.course, title='Suites', order_number=1)
        self.doc = CourseDocument(course=self.course, chapter=self.chapter, title='Cours')
        self.doc.file.save('c.pdf', ContentFile(build_pdf('Cours', [('A', 'texte')])), save=True)
        self.hidden = Course.objects.create(subject=self.other, title='Réseaux S2')
        self.hidden_doc = CourseDocument(course=self.hidden, title='Secret')
        self.hidden_doc.file.save('h.pdf', ContentFile(build_pdf('S', [('A', 'b')])), save=True)
        self.draft = Course.objects.create(subject=self.math, title='Brouillon', is_published=False)

    def _student(self, name, semester):
        user = User.objects.create_user(username=name, email=f'{name}@x.test', password='pass-12345')
        return Student.objects.create(user=user, program=semester.program, semester=semester, level='L1', enrollment_status='approved')

    def _client(self, user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    def _grade(self, student, subject, score, days=-10, max_score=20, chapter=None, title='Éval'):
        a = Assessment.objects.create(
            subject=subject, title=title, max_score=max_score, chapter=chapter,
            assessment_date=timezone.localdate() + timedelta(days=days))
        return record_grade(assessment=a, student=student, score=score, modified_by=self.teacher_user)

    # --- V04 : un étudiant ne voit que ses propres notes -------------------------
    def test_student_only_sees_own_grades(self):
        self._grade(self.alice, self.math, 12)
        self._grade(self.bob, self.math, 5)
        res = self._client(self.alice.user).get('/api/student/grades/')
        self.assertEqual(res.status_code, 200)
        scores = [g['score'] for s in res.data['subjects'] for g in s['grades']]
        self.assertEqual(scores, [12.0])

    def test_teacher_cannot_use_student_space(self):
        res = self._client(self.teacher_user).get('/api/student/grades/')
        self.assertEqual(res.status_code, 403)

    def test_anonymous_is_rejected(self):
        self.assertEqual(APIClient().get('/api/student/dashboard/').status_code, 401)

    # --- Cours : uniquement ceux du semestre, publiés ----------------------------
    def test_courses_filtered_by_semester_and_published(self):
        res = self._client(self.alice.user).get('/api/student/subjects/')
        titles = [c['title'] for s in res.data['subjects'] for c in s['courses']]
        self.assertEqual(titles, ['Analyse'])
        c = self._client(self.alice.user)
        self.assertEqual(c.get(f'/api/student/courses/{self.hidden.pk}/').status_code, 404)
        self.assertEqual(c.get(f'/api/student/courses/{self.draft.pk}/').status_code, 404)

    def test_document_download_is_protected(self):
        c = self._client(self.alice.user)
        res = c.get(f'/api/student/documents/{self.doc.pk}/file/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertTrue(b''.join(res.streaming_content).startswith(b'%PDF'))
        self.assertEqual(c.get(f'/api/student/documents/{self.hidden_doc.pk}/file/').status_code, 404)

    def test_incomplete_profile_is_told_to_complete(self):
        user = User.objects.create_user(username='g', email='g@x.test', password='pass-12345')
        Student.objects.create(user=user)
        c = self._client(user)
        self.assertEqual(c.get('/api/student/subjects/').status_code, 403)
        res = c.get('/api/student/dashboard/')
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data['profile_complete'])

    # --- Notes : contraintes et traçabilité (§6.4) -------------------------------
    def test_score_above_max_is_refused(self):
        with self.assertRaises(ValidationError):
            self._grade(self.alice, self.math, 15, max_score=10)

    def test_grade_changes_are_traced(self):
        grade = self._grade(self.alice, self.math, 9)
        record_grade(assessment=grade.assessment, student=self.alice, score=11, modified_by=self.teacher_user)
        history = list(GradeHistory.objects.filter(grade=grade).order_by('modified_at', 'id'))
        self.assertEqual([(h.old_score, float(h.new_score)) for h in history], [(None, 9.0), (9, 11.0)])
        res = self._client(self.alice.user).get('/api/student/grades/')
        self.assertEqual(res.data['subjects'][0]['grades'][0]['history'][0]['new_score'], 11.0)

    # --- Diagnostic (UC05, §7.3) -------------------------------------------------
    def test_diagnosis_says_when_data_is_insufficient(self):
        self._grade(self.alice, self.math, 4)
        report = diagnose(self.alice)
        self.assertFalse(report['data_sufficient'])
        self.assertIsNone(report['general_average'])
        self.assertEqual(report['priorities'], [])
        self.assertIn('insuffisantes', report['message'])

    def test_diagnosis_rules(self):
        self._grade(self.alice, self.math, 8, days=-30, chapter=self.chapter)
        self._grade(self.alice, self.math, 5, max_score=10, days=-20)   # 10/20
        self._grade(self.alice, self.algo, 15, days=-15)
        self._grade(self.alice, self.algo, 16, days=-5)
        report = self._client(self.alice.user).get('/api/student/diagnosis/').data
        rows = {s['name']: s for s in report['subjects']}
        self.assertTrue(report['data_sufficient'])
        self.assertEqual(rows['Maths']['average'], 9.0)
        self.assertEqual(rows['Maths']['status'], 'priority')
        self.assertEqual(rows['Maths']['trend'], 'up')
        self.assertEqual(rows['Maths']['chapters'][0]['status'], 'priority')
        self.assertEqual(rows['Algo']['status'], 'strong')
        self.assertEqual(report['priorities'], [self.math.id])
        self.assertEqual(report['general_average'], round((9 * 3 + 15.5 * 2) / 5, 2))

    def test_subject_without_grades_has_no_status(self):
        self._grade(self.alice, self.math, 12)
        rows = {s['name']: s for s in diagnose(self.alice)['subjects']}
        self.assertEqual(rows['Algo']['status'], 'no_data')
        self.assertEqual(rows['Maths']['confidence'], 'low')


class NotificationTests(TestCase):
    def setUp(self):
        inst = Institution.objects.create(name='Inst', type='university')
        prog = Program.objects.create(institution=inst, name='Info')
        self.s1 = Semester.objects.create(program=prog, name='S1', order=1)
        self.subject = Subject.objects.create(semester=self.s1, name='Maths')
        self.user = User.objects.create_user(username='a', email='a@x.test', password='pass-12345')
        self.student = Student.objects.create(user=self.user, program=prog, semester=self.s1, level='L1', enrollment_status='approved')
        self.other = User.objects.create_user(username='b', email='b@x.test', password='pass-12345')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_new_grade_notifies_the_student(self):
        a = Assessment.objects.create(subject=self.subject, title='DS', assessment_date=timezone.localdate())
        record_grade(assessment=a, student=self.student, score=14, modified_by=None)
        n = Notification.objects.get(user=self.user)
        self.assertEqual(n.kind, 'grade')
        self.assertIn('14/20', n.message)

    def test_new_course_notifies_students_of_the_semester(self):
        with self.captureOnCommitCallbacks(execute=True):
            Course.objects.create(subject=self.subject, title='Nouveau')
        self.assertTrue(Notification.objects.filter(user=self.user, kind='course').exists())
        self.assertFalse(Notification.objects.filter(user=self.other).exists())

    def test_cannot_touch_someone_elses_notification(self):
        mine = Notification.objects.create(user=self.user, title='m')
        theirs = Notification.objects.create(user=self.other, title='t')
        self.assertEqual(self.client.get('/api/notifications/').data['unread'], 1)
        self.assertEqual(self.client.patch(f'/api/notifications/{theirs.pk}/', {'is_read': True}).status_code, 404)
        self.assertEqual(self.client.patch(f'/api/notifications/{mine.pk}/', {'is_read': True}).status_code, 200)
        Notification.objects.create(user=self.user, title='m2')
        self.assertEqual(self.client.post('/api/notifications/read-all/').data['updated'], 1)
        theirs.refresh_from_db()
        self.assertFalse(theirs.is_read)
