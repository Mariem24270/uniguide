from datetime import date, timedelta

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from academics.models import AcademicYear, Institution, Program, Semester, Subject, TeachingAssignment
from accounts.models import Student, Teacher, User
from assessments.models import Assessment
from assessments.services import record_grade
from courses.models import Course
from notifications.models import Notification

from .models import Comment, Post


class ClassroomTests(TestCase):
    def setUp(self):
        cache.clear()
        inst = Institution.objects.create(name='Inst', status='active')
        prog = Program.objects.create(institution=inst, name='Info')
        self.s1 = Semester.objects.create(program=prog, name='S1', order=1)
        s2 = Semester.objects.create(program=prog, name='S2', order=2)
        self.algo = Subject.objects.create(semester=self.s1, name='Algo')
        self.maths = Subject.objects.create(semester=self.s1, name='Maths')
        u = User.objects.create_user(username='prof', email='prof@x.test', password='p-12345678', role='teacher')
        self.prof_user = u
        self.teacher = Teacher.objects.create(user=u, institution=inst)
        TeachingAssignment.objects.create(teacher=self.teacher, subject=self.algo, academic_year=AcademicYear.current())
        self.alice = self.student('alice', self.s1)
        self.carl = self.student('carl', self.s1)
        self.bob = self.student('bob', s2)

    def student(self, name, semester):
        user = User.objects.create_user(username=name, email=f'{name}@x.test', password='p-12345678',
                                        first_name=name.title(), last_name='Test')
        return Student.objects.create(user=user, program=semester.program, semester=semester, level='L1',
                                      matricule=name.upper(), enrollment_status='approved')

    def as_user(self, user):
        c = APIClient()
        c.force_authenticate(user)
        return c

    def test_class_lists(self):
        prof = self.as_user(self.prof_user).get('/api/classes/').data
        self.assertEqual(prof['role'], 'teacher')
        self.assertEqual([c['id'] for c in prof['classes']], [self.algo.id])
        self.assertEqual(prof['classes'][0]['students_count'], 2)
        alice = self.as_user(self.alice.user).get('/api/classes/').data
        self.assertEqual({c['id'] for c in alice['classes']}, {self.algo.id, self.maths.id})
        self.assertEqual(self.as_user(self.bob.user).get('/api/classes/').data['classes'], [])

    def test_access_isolation(self):
        self.assertEqual(self.as_user(self.bob.user).get(f'/api/classes/{self.algo.id}/stream/').status_code, 404)
        self.assertEqual(self.as_user(self.prof_user).get(f'/api/classes/{self.maths.id}/').status_code, 404)

    def test_teacher_posts_students_notified(self):
        prof = self.as_user(self.prof_user)
        res = prof.post(f'/api/classes/{self.algo.id}/posts/', {'body': 'DS lundi'}, format='json')
        self.assertEqual(res.status_code, 201)
        n = Notification.objects.filter(user=self.alice.user, title__startswith='Nouvelle annonce').first()
        self.assertEqual(n.link, f'/etudiant/classes/{self.algo.id}')
        self.assertFalse(Notification.objects.filter(user=self.bob.user).exists())
        post_id = res.data['id']
        self.assertEqual(prof.patch(f'/api/classes/posts/{post_id}/', {'body': 'DS mardi'}, format='json')
                         .status_code, 200)
        self.assertEqual(Post.objects.get().body, 'DS mardi')
        self.assertEqual(prof.delete(f'/api/classes/posts/{post_id}/').status_code, 204)
        self.assertFalse(Post.objects.exists())

    def test_student_cannot_post_or_edit(self):
        alice = self.as_user(self.alice.user)
        self.assertEqual(alice.post(f'/api/classes/{self.algo.id}/posts/', {'body': 'x'}, format='json')
                         .status_code, 403)
        post = Post.objects.create(subject=self.algo, author=self.prof_user, body='Bonjour')
        self.assertEqual(alice.delete(f'/api/classes/posts/{post.id}/').status_code, 403)
        self.assertEqual(self.as_user(self.bob.user).delete(f'/api/classes/posts/{post.id}/').status_code, 404)

    def test_comments(self):
        post = Post.objects.create(subject=self.algo, author=self.prof_user, body='Bonjour')
        alice, carl = self.as_user(self.alice.user), self.as_user(self.carl.user)
        res = alice.post(f'/api/classes/{self.algo.id}/comments/', {'post': post.id, 'body': 'Merci'}, format='json')
        self.assertEqual(res.status_code, 201)
        n = Notification.objects.get(user=self.prof_user)
        self.assertEqual(n.link, f'/enseignant/classes/{self.algo.id}')
        cid = res.data['id']
        self.assertEqual(carl.delete(f'/api/classes/comments/{cid}/').status_code, 403)
        self.assertEqual(alice.delete(f'/api/classes/comments/{cid}/').status_code, 204)

        course = Course.objects.create(subject=self.algo, teacher=self.teacher, title='Graphes')
        res = carl.post(f'/api/classes/{self.algo.id}/comments/', {'course': course.id, 'body': '?'}, format='json')
        self.assertEqual(res.status_code, 201)
        self.assertEqual(self.as_user(self.prof_user).delete(f'/api/classes/comments/{res.data["id"]}/')
                         .status_code, 204)
        # Cours d'une autre classe : refusé.
        other = Course.objects.create(subject=self.maths, title='Analyse')
        res = carl.post(f'/api/classes/{self.algo.id}/comments/', {'course': other.id, 'body': '?'}, format='json')
        self.assertEqual(res.status_code, 404)
        self.assertEqual(Comment.objects.count(), 0)

    def test_stream_merges_posts_and_published_courses(self):
        Post.objects.create(subject=self.algo, author=self.prof_user, body='Bienvenue')
        Course.objects.create(subject=self.algo, teacher=self.teacher, title='Publié')
        Course.objects.create(subject=self.algo, teacher=self.teacher, title='Brouillon', is_published=False)
        items = self.as_user(self.alice.user).get(f'/api/classes/{self.algo.id}/stream/').data['items']
        self.assertEqual(sorted(i['type'] for i in items), ['course', 'post'])
        work = self.as_user(self.alice.user).get(f'/api/classes/{self.algo.id}/classwork/').data
        self.assertEqual([c['title'] for c in work['courses']], ['Publié'])
        work = self.as_user(self.prof_user).get(f'/api/classes/{self.algo.id}/classwork/').data
        self.assertEqual(len(work['courses']), 2)

    def test_people_hides_emails_from_students(self):
        people = self.as_user(self.alice.user).get(f'/api/classes/{self.algo.id}/people/').data
        self.assertEqual(len(people['students']), 2)
        self.assertNotIn('email', people['students'][0])
        people = self.as_user(self.prof_user).get(f'/api/classes/{self.algo.id}/people/').data
        self.assertIn('email', people['students'][0])

    def test_gradebook(self):
        a = Assessment.objects.create(subject=self.algo, title='DS1', assessment_date=date.today() - timedelta(days=1))
        record_grade(assessment=a, student=self.alice, score=14, modified_by=self.prof_user)
        record_grade(assessment=a, student=self.carl, score=8, modified_by=self.prof_user)
        book = self.as_user(self.prof_user).get(f'/api/classes/{self.algo.id}/gradebook/').data
        self.assertEqual(book['grades'][f'{self.alice.id}:{a.id}'], 14.0)
        self.assertEqual(book['summary']['at_risk'], 1)
        mine = self.as_user(self.alice.user).get(f'/api/classes/{self.algo.id}/gradebook/').data
        self.assertEqual(mine['grades'], {a.id: 14.0})
        self.assertNotIn('students', mine)


class TeacherCreatesClassTests(ClassroomTests):
    def test_teacher_creates_own_class(self):
        prof = self.as_user(self.prof_user)
        programs = prof.get('/api/teacher/programs/').data
        self.assertEqual(programs[0]['name'], 'Info')
        res = prof.post('/api/teacher/classes/', {'program': programs[0]['id'], 'semester_order': 1,
                                                  'name': 'Réseaux', 'coefficient': 2}, format='json')
        self.assertEqual(res.status_code, 201, res.data)
        ids = [c['id'] for c in prof.get('/api/classes/').data['classes']]
        self.assertIn(res.data['id'], ids)
        # Le paramètre « teacher » envoyé par le client est ignoré : impossible de créer pour un autre.
        other = User.objects.create_user(username='p2', email='p2@x.test', password='p-12345678', role='teacher')
        t2 = Teacher.objects.create(user=other, institution=self.teacher.institution)
        res = prof.post('/api/teacher/classes/', {'teacher': t2.id, 'program_name': 'Physique',
                                                  'semester_order': 1, 'name': 'Optique'}, format='json')
        self.assertEqual(res.status_code, 201)
        self.assertFalse(TeachingAssignment.objects.filter(teacher=t2).exists())
        # Un étudiant ne peut pas créer de classe.
        self.assertEqual(self.as_user(self.alice.user).post('/api/teacher/classes/', {}, format='json').status_code, 403)


class ExistingSubjectClassTests(TestCase):
    """Choisir une matière existante : son semestre en découle, pas de choix séparé."""

    def setUp(self):
        cache.clear()
        ClassroomTests.setUp(self)

    # Réutilise le jeu de données de ClassroomTests.
    student = ClassroomTests.student
    as_user = ClassroomTests.as_user

    def test_teacher_takes_free_existing_subject_but_not_a_taken_one(self):
        prof = self.as_user(self.prof_user)
        programs = prof.get('/api/teacher/programs/').data
        maths = next(s for s in programs[0]['subjects'] if s['name'] == 'Maths')
        self.assertEqual(maths['semester'], self.s1.id)
        res = prof.post('/api/teacher/classes/', {'subject': maths['id']}, format='json')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertTrue(TeachingAssignment.objects.filter(teacher=self.teacher, subject=self.maths).exists())
        # Une matière déjà tenue par un autre enseignant : refusée en libre-service.
        other = User.objects.create_user(username='p3', email='p3@x.test', password='p-12345678', role='teacher')
        t3 = Teacher.objects.create(user=other, institution=self.teacher.institution)
        res = self.as_user(other).post('/api/teacher/classes/', {'subject': self.algo.id}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertFalse(TeachingAssignment.objects.filter(teacher=t3).exists())
