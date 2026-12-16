import shutil
import tempfile
from datetime import date

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from academics.models import AcademicYear, Institution, Program, Semester, Subject, TeachingAssignment
from accounts.models import Student, Teacher, User
from assessments.models import Assessment, GradeHistory
from courses.simple_pdf import build_pdf
from notifications.models import Notification

MEDIA = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=MEDIA)
class TeacherSpaceTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        self.inst = Institution.objects.create(name='Inst')
        prog = Program.objects.create(institution=self.inst, name='Info')
        self.s1 = Semester.objects.create(program=prog, name='S1', order=1)
        self.s2 = Semester.objects.create(program=prog, name='S2', order=2)
        self.mine = Subject.objects.create(semester=self.s1, name='Algo')
        self.other = Subject.objects.create(semester=self.s1, name='Maths')
        year = AcademicYear.current()

        u = User.objects.create_user(username='prof', email='prof@x.test', password='p-12345678', role='teacher')
        self.teacher = Teacher.objects.create(user=u, institution=self.inst)
        TeachingAssignment.objects.create(teacher=self.teacher, subject=self.mine, academic_year=year)

        self.alice = self.student('alice', self.s1)
        self.bob = self.student('bob', self.s2)  # autre semestre : hors périmètre
        self.client = APIClient()
        self.client.force_authenticate(u)

    def student(self, name, semester):
        user = User.objects.create_user(username=name, email=f'{name}@x.test', password='p-12345678')
        return Student.objects.create(user=user, program=semester.program, semester=semester, level='L1', enrollment_status='approved')

    def assessment(self, subject=None, max_score=20):
        return Assessment.objects.create(subject=subject or self.mine, title='DS', max_score=max_score,
                                         assessment_date=date.today())

    def test_only_assigned_subjects(self):
        ids = [s['id'] for s in self.client.get('/api/teacher/subjects/').data]
        self.assertEqual(ids, [self.mine.id])
        self.assertEqual(self.client.get(f'/api/teacher/subjects/{self.other.id}/').status_code, 404)
        foreign = self.assessment(self.other)
        self.assertEqual(self.client.get(f'/api/teacher/assessments/{foreign.id}/grades/').status_code, 404)

    def test_agenda_shows_semester_without_leaking_other_subjects(self):
        own = self.assessment()
        self.assessment(self.other)
        self.assessment(Subject.objects.create(semester=self.s2, name='Réseaux'))  # autre semestre : absent
        rows = {r['subject']: r for r in self.client.get(f'/api/teacher/subjects/{self.mine.id}/agenda/').data}
        self.assertEqual(set(rows), {'Algo', 'Maths'})
        self.assertEqual((rows['Algo']['id'], rows['Algo']['weight']), (own.id, 1.0))
        self.assertEqual(set(rows['Maths']), {'date', 'kind', 'subject', 'own'})
        self.assertEqual(self.client.get(f'/api/teacher/subjects/{self.other.id}/agenda/').status_code, 404)

    def test_cannot_create_course_on_unassigned_subject(self):
        res = self.client.post('/api/teacher/courses/', {'subject': self.other.id, 'title': 'X'}, format='json')
        self.assertEqual(res.status_code, 400)

    def test_published_course_reaches_students(self):
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post('/api/teacher/courses/', {'subject': self.mine.id, 'title': 'Tri',
                                                              'is_published': True}, format='json')
        self.assertEqual(res.status_code, 201)
        course_id = res.data['id']
        pdf = SimpleUploadedFile('c.pdf', build_pdf('Tri', [('A', 'b')]), content_type='application/pdf')
        up = self.client.post(f'/api/teacher/courses/{course_id}/documents/', {'title': 'Support', 'file': pdf})
        self.assertEqual(up.status_code, 201)

        student = APIClient()
        student.force_authenticate(self.alice.user)
        detail = student.get(f'/api/student/courses/{course_id}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data['documents'][0]['title'], 'Support')
        self.assertTrue(Notification.objects.filter(user=self.alice.user, kind='course').exists())
        self.assertFalse(Notification.objects.filter(user=self.bob.user).exists())

    def test_move_document_into_chapter(self):
        course = self.client.post('/api/teacher/courses/', {'subject': self.mine.id, 'title': 'C'}, format='json').data
        pdf = SimpleUploadedFile('c.pdf', build_pdf('C', [('A', 'b')]), content_type='application/pdf')
        doc = self.client.post(f"/api/teacher/courses/{course['id']}/documents/", {'title': 'Support', 'file': pdf}).data
        chapter = self.client.post(f"/api/teacher/courses/{course['id']}/chapters/", {'title': 'Intro'}, format='json').data
        res = self.client.patch(f"/api/teacher/documents/{doc['id']}/", {'chapter': chapter['id']}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['chapter'], chapter['id'])
        # Chapitre d'un autre cours : refusé.
        other = self.client.post('/api/teacher/courses/', {'subject': self.mine.id, 'title': 'D'}, format='json').data
        foreign = self.client.post(f"/api/teacher/courses/{other['id']}/chapters/", {'title': 'X'}, format='json').data
        res = self.client.patch(f"/api/teacher/documents/{doc['id']}/", {'chapter': foreign['id']}, format='json')
        self.assertEqual(res.status_code, 400)
        res = self.client.patch(f"/api/teacher/documents/{doc['id']}/", {'chapter': None}, format='json')
        self.assertIsNone(res.data['chapter'])

    def test_draft_course_is_hidden_until_published(self):
        res = self.client.post('/api/teacher/courses/', {'subject': self.mine.id, 'title': 'Brouillon',
                                                          'is_published': False}, format='json')
        student = APIClient()
        student.force_authenticate(self.alice.user)
        self.assertEqual(student.get(f"/api/student/courses/{res.data['id']}/").status_code, 404)
        self.client.patch(f"/api/teacher/courses/{res.data['id']}/", {'is_published': True}, format='json')
        self.assertEqual(student.get(f"/api/student/courses/{res.data['id']}/").status_code, 200)

    def test_rejects_fake_pdf(self):
        res = self.client.post('/api/teacher/courses/', {'subject': self.mine.id, 'title': 'T'}, format='json')
        # Le second porte l'en-tête d'un PDF mais n'en est pas un.
        for content in (b'MZ\x90\x00 not a pdf', b'%PDF-1.4 <script>alert(1)</script>'):
            fake = SimpleUploadedFile('virus.pdf', content, content_type='application/pdf')
            up = self.client.post(f"/api/teacher/courses/{res.data['id']}/documents/", {'title': 'x', 'file': fake})
            self.assertEqual(up.status_code, 400)

    def test_roster_contains_only_students_of_the_semester(self):
        a = self.assessment()
        rows = self.client.get(f'/api/teacher/assessments/{a.id}/grades/').data['rows']
        self.assertEqual([r['student'] for r in rows], [self.alice.id])

    def test_grade_entry_is_validated_traced_and_visible_to_student(self):
        a = self.assessment(max_score=10)
        bad = self.client.post(f'/api/teacher/assessments/{a.id}/grades/',
                               {'grades': [{'student': self.alice.id, 'score': 12}]}, format='json')
        self.assertEqual(bad.status_code, 400)
        outsider = self.client.post(f'/api/teacher/assessments/{a.id}/grades/',
                                    {'grades': [{'student': self.bob.id, 'score': 5}]}, format='json')
        self.assertEqual(outsider.status_code, 400)

        ok = self.client.post(f'/api/teacher/assessments/{a.id}/grades/',
                              {'grades': [{'student': self.alice.id, 'score': 7.5}]}, format='json')
        self.assertEqual(ok.status_code, 200)
        self.client.post(f'/api/teacher/assessments/{a.id}/grades/',
                         {'grades': [{'student': self.alice.id, 'score': 8, 'comment': 'Révisé'}]}, format='json')
        history = GradeHistory.objects.filter(grade__assessment=a).order_by('modified_at', 'id')
        self.assertEqual([float(h.new_score) for h in history], [7.5, 8.0])
        self.assertEqual(history.last().modified_by, self.teacher.user)

        student = APIClient()
        student.force_authenticate(self.alice.user)
        grades = student.get('/api/student/grades/').data
        self.assertEqual(grades['subjects'][0]['grades'][0]['score'], 8.0)
        self.assertEqual(Notification.objects.filter(user=self.alice.user, kind='grade').count(), 2)

    def test_cannot_delete_graded_assessment(self):
        a = self.assessment()
        self.client.post(f'/api/teacher/assessments/{a.id}/grades/',
                         {'grades': [{'student': self.alice.id, 'score': 12}]}, format='json')
        self.assertEqual(self.client.delete(f'/api/teacher/assessments/{a.id}/').status_code, 409)
        res = self.client.patch(f'/api/teacher/assessments/{a.id}/', {'max_score': 10}, format='json')
        self.assertEqual(res.status_code, 400)

    def test_class_report(self):
        a = self.assessment()
        self.client.post(f'/api/teacher/assessments/{a.id}/grades/',
                         {'grades': [{'student': self.alice.id, 'score': 6}]}, format='json')
        data = self.client.get(f'/api/teacher/subjects/{self.mine.id}/students/').data
        self.assertEqual(data['summary']['at_risk'], 1)
        self.assertEqual(data['students'][0]['status'], 'priority')

    def test_suspended_institution_blocks_teacher(self):
        self.inst.status = Institution.Status.SUSPENDED
        self.inst.save()
        self.assertEqual(self.client.get('/api/teacher/dashboard/').status_code, 403)

    def test_student_cannot_use_teacher_space(self):
        c = APIClient()
        c.force_authenticate(self.alice.user)
        self.assertEqual(c.get('/api/teacher/dashboard/').status_code, 403)
