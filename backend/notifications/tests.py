"""Chaque événement important crée bien une notification, une seule fois, pour les bonnes personnes."""

from datetime import timedelta

from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from academics.models import AcademicYear, Institution, Program, Semester, Subject, TeachingAssignment
from accounts.emails import confirm_email
from accounts.models import InstitutionManager, Student, Teacher, User
from assessments.models import Assessment
from courses.models import Course

from .models import Notification


class NotificationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.inst = Institution.objects.create(name='Inst', status='active')
        prog = Program.objects.create(institution=self.inst, name='Info')
        self.s1 = Semester.objects.create(program=prog, name='S1', order=1)
        self.subject = Subject.objects.create(semester=self.s1, name='Algo')
        prof = User.objects.create_user(username='prof', email='prof@x.test', password='p-12345678', role='teacher')
        teacher = Teacher.objects.create(user=prof, institution=self.inst)
        TeachingAssignment.objects.create(teacher=teacher, subject=self.subject, academic_year=AcademicYear.current())
        self.prof = APIClient()
        self.prof.force_authenticate(prof)
        self.teacher = teacher
        self.alice = self.student('alice', 'approved')
        self.paul = self.student('paul', 'pending')
        admin = User.objects.create_user(username='adm', email='adm@x.test', password='p-12345678', role='admin')
        InstitutionManager.objects.create(user=admin, institution=self.inst)
        self.admin = admin

    def student(self, name, status):
        user = User.objects.create_user(username=name, email=f'{name}@x.test', password='p-12345678')
        return Student.objects.create(user=user, program=self.s1.program, semester=self.s1, level='L1',
                                      enrollment_status=status)

    def notes(self, student, **filters):
        return Notification.objects.filter(user=student.user, **filters)

    def test_new_assessment_and_grades(self):
        with self.captureOnCommitCallbacks(execute=True):
            res = self.prof.post('/api/teacher/assessments/', {
                'subject': self.subject.id, 'title': 'DS 1', 'kind': 'midterm', 'max_score': 20, 'weight': 1,
                'assessment_date': str(timezone.localdate() + timedelta(days=5)),
            }, format='json')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(self.notes(self.alice, kind='reminder').count(), 1)
        self.assertEqual(self.notes(self.paul).count(), 0)  # inscription non validée : rien

        url = f"/api/teacher/assessments/{res.data['id']}/grades/"
        self.prof.post(url, {'grades': [{'student': self.alice.id, 'score': 12}]}, format='json')
        self.assertEqual(self.notes(self.alice, kind='grade').get().title, 'Nouvelle note : Algo')
        # Réenregistrer la même note ne renotifie pas
        self.prof.post(url, {'grades': [{'student': self.alice.id, 'score': 12, 'comment': 'Bien'}]}, format='json')
        self.assertEqual(self.notes(self.alice, kind='grade').count(), 1)
        # Une vraie correction est notifiée, avec l'ancienne et la nouvelle note
        self.prof.post(url, {'grades': [{'student': self.alice.id, 'score': 14}]}, format='json')
        last = self.notes(self.alice, kind='grade').order_by('-id').first()
        self.assertEqual(last.title, 'Note modifiée : Algo')
        self.assertIn('12 → 14', last.message)

    def test_course_published_once(self):
        with self.captureOnCommitCallbacks(execute=True):
            course = Course.objects.create(subject=self.subject, teacher=self.teacher, title='Boucles')
        with self.captureOnCommitCallbacks(execute=True):
            course.title = 'Boucles (v2)'
            course.save()
        self.assertEqual(self.notes(self.alice, kind='course').count(), 1)

    def test_enrollment_notifies_admin_then_student(self):
        cache.clear()
        APIClient().post('/api/auth/register/', {
            'first_name': 'Zoé', 'last_name': 'K', 'email': 'zoe@x.test', 'password': 'Un-Mot-De-Passe-77',
            'program': self.s1.program_id, 'semester': self.s1.id, 'level': 'L1',
        }, format='json')
        confirm_email(User.objects.get(email='zoe@x.test'))
        admin = APIClient()
        admin.force_authenticate(self.admin)
        data = admin.get('/api/notifications/').data
        self.assertEqual(data['unread'], 1)
        self.assertEqual(data['results'][0]['link'], '/etablissement/etudiants?statut=pending')
        zoe = Student.objects.get(user__email='zoe@x.test')
        admin.post(f'/api/institution/students/{zoe.id}/enrollment/', {'decision': 'approve'}, format='json')
        self.assertEqual(self.notes(zoe).get().title, 'Inscription validée')

    def test_read_state_is_private(self):
        n = Notification.objects.create(user=self.alice.user, title='x')
        other = APIClient()
        other.force_authenticate(self.paul.user)
        self.assertEqual(other.patch(f'/api/notifications/{n.id}/', {'is_read': True}, format='json').status_code, 404)
        me = APIClient()
        me.force_authenticate(self.alice.user)
        me.patch(f'/api/notifications/{n.id}/', {'is_read': True}, format='json')
        self.assertEqual(me.get('/api/notifications/').data['unread'], 0)
