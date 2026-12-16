from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from academics.models import Institution, Program, Semester, Subject, TeachingAssignment
from accounts.emails import confirm_email
from accounts.models import InstitutionManager, Invitation, Teacher, User, hash_token


def make_manager(name, status=Institution.Status.ACTIVE):
    inst = Institution.objects.create(name=name, status=status)
    user = User.objects.create_user(username=name, email=f'admin@{name}.test', password='pass-12345',
                                    role=User.Role.ADMIN)
    InstitutionManager.objects.create(user=user, institution=inst)
    return inst, user


class InstitutionSignupTests(TestCase):
    payload = {
        'institution_name': 'Institut Nouveau', 'institution_type': 'institute', 'first_name': 'Awa',
        'last_name': 'Ba', 'email': 'direction@nouveau.test', 'password': 'Un-Mot-De-Passe-77',
    }

    def setUp(self):
        cache.clear()

    def test_signup_creates_pending_institution_and_admin(self):
        res = APIClient().post('/api/auth/register-institution/', self.payload, format='json')
        self.assertEqual(res.status_code, 201)
        user = User.objects.get(email=self.payload['email'])
        self.assertEqual(user.role, 'admin')
        self.assertEqual(user.institution_manager.institution.status, 'pending')
        # Invisible pour les étudiants tant qu'il n'est pas validé
        names = [i['name'] for i in APIClient().get('/api/academics/structure/').data]
        self.assertNotIn('Institut Nouveau', names)

    @override_settings(INSTITUTIONS_AUTO_APPROVE=True)
    def test_auto_approve_option(self):
        APIClient().post('/api/auth/register-institution/', self.payload, format='json')
        user = User.objects.get(email=self.payload['email'])
        self.assertEqual(user.institution_manager.institution.status, 'pending')
        confirm_email(user)
        self.assertEqual(Institution.objects.get(name=self.payload['institution_name']).status, 'active')

    def test_pending_institution_cannot_invite(self):
        _, user = make_manager('attente', Institution.Status.PENDING)
        c = APIClient()
        c.force_authenticate(user)
        self.assertEqual(c.get('/api/institution/overview/').status_code, 200)
        res = c.post('/api/institution/teachers/', {'first_name': 'A', 'last_name': 'B', 'email': 'x@y.test'})
        self.assertEqual(res.status_code, 403)


class TeacherInvitationTests(TestCase):
    def setUp(self):
        cache.clear()  # remet à zéro la limitation de débit des routes d'authentification
        self.inst, self.admin = make_manager('alpha')
        prog = Program.objects.create(institution=self.inst, name='Info')
        sem = Semester.objects.create(program=prog, name='S1', order=1)
        self.subject = Subject.objects.create(semester=sem, name='Algo')
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def invite(self, **extra):
        data = {'first_name': 'Awa', 'last_name': 'Diallo', 'email': 'awa@alpha.test', 'subjects': [self.subject.id],
                **extra}
        return self.client.post('/api/institution/teachers/', data, format='json')

    def test_invite_then_accept(self):
        res = self.invite()
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data['status'], 'invited')
        self.assertEqual(res.data['subjects'][0]['name'], 'Algo')
        token = res.data['invite_url'].rsplit('/', 1)[1]
        # Le jeton n'est jamais stocké en clair
        self.assertFalse(Invitation.objects.filter(token_hash=token).exists())
        self.assertTrue(Invitation.objects.filter(token_hash=hash_token(token)).exists())

        anon = APIClient()
        info = anon.get(f'/api/auth/invitations/{token}/')
        self.assertEqual(info.data['email'], 'awa@alpha.test')
        self.assertEqual(info.data['institution'], 'alpha')
        # Pas de connexion avant activation
        self.assertEqual(anon.post('/api/auth/login/', {'email': 'awa@alpha.test', 'password': 'x'}, format='json').status_code, 400)

        res = anon.post(f'/api/auth/invitations/{token}/', {'password': 'Un-Mot-De-Passe-77'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['user']['role'], 'teacher')
        self.assertEqual(anon.post(f'/api/auth/invitations/{token}/', {'password': 'Autre-Passe-88'}, format='json').status_code, 404)
        login = anon.post('/api/auth/login/', {'email': 'awa@alpha.test', 'password': 'Un-Mot-De-Passe-77'}, format='json')
        self.assertEqual(login.status_code, 200)

    def test_new_link_revokes_old_one(self):
        res = self.invite()
        old = res.data['invite_url'].rsplit('/', 1)[1]
        new = self.client.post(f"/api/institution/teachers/{res.data['id']}/invitation/").data['invite_url']
        self.assertEqual(APIClient().get(f'/api/auth/invitations/{old}/').status_code, 404)
        self.assertEqual(APIClient().get(f"/api/auth/invitations/{new.rsplit('/', 1)[1]}/").status_code, 200)

    def test_disabled_teacher_cannot_log_in(self):
        res = self.invite()
        token = res.data['invite_url'].rsplit('/', 1)[1]
        APIClient().post(f'/api/auth/invitations/{token}/', {'password': 'Un-Mot-De-Passe-77'}, format='json')
        self.client.patch(f"/api/institution/teachers/{res.data['id']}/", {'is_active': False}, format='json')
        login = APIClient().post('/api/auth/login/', {'email': 'awa@alpha.test', 'password': 'Un-Mot-De-Passe-77'}, format='json')
        self.assertEqual(login.status_code, 400)

    def test_disabled_teacher_cannot_come_back_with_an_old_link(self):
        res = self.invite()
        token = res.data['invite_url'].rsplit('/', 1)[1]
        self.client.patch(f"/api/institution/teachers/{res.data['id']}/", {'is_active': 'false'}, format='json')
        res = APIClient().post(f'/api/auth/invitations/{token}/', {'password': 'Un-Mot-De-Passe-77'}, format='json')
        self.assertEqual(res.status_code, 404)

    def test_admin_cannot_touch_another_institution(self):
        other_inst, _ = make_manager('beta')
        prog = Program.objects.create(institution=other_inst, name='Info')
        sem = Semester.objects.create(program=prog, name='S1', order=1)
        foreign_subject = Subject.objects.create(semester=sem, name='Réseaux')
        u = User.objects.create_user(username='t', email='t@beta.test', password='p-12345678', role='teacher')
        foreign_teacher = Teacher.objects.create(user=u, institution=other_inst)

        self.assertEqual(self.invite(subjects=[foreign_subject.id]).status_code, 400)
        self.assertEqual(
            self.client.patch(f'/api/institution/teachers/{foreign_teacher.id}/', {'is_active': False},
                              format='json').status_code, 404)
        self.assertEqual(self.client.patch(f'/api/institution/subjects/{foreign_subject.id}/', {'name': 'x'},
                                           format='json').status_code, 404)
        res = self.client.post('/api/institution/assignments/',
                               {'teacher': foreign_teacher.id, 'subject': self.subject.id}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertEqual([s['name'] for s in self.client.get('/api/institution/subjects/').data], ['Algo'])

    def test_structure_creation(self):
        res = self.client.post('/api/institution/programs/', {'name': 'Génie civil', 'semesters_count': 4},
                               format='json')
        self.assertEqual(res.status_code, 201)
        self.assertEqual([s['name'] for s in res.data['semesters']], ['S1', 'S2', 'S3', 'S4'])
        sem = res.data['semesters'][0]['id']
        res = self.client.post('/api/institution/subjects/', {'semester': sem, 'name': 'Topographie',
                                                               'coefficient': 2}, format='json')
        self.assertEqual(res.status_code, 201)
        dup = self.client.post('/api/institution/subjects/', {'semester': sem, 'name': 'topographie'}, format='json')
        self.assertEqual(dup.status_code, 400)

    def test_student_cannot_use_institution_space(self):
        u = User.objects.create_user(username='s', email='s@x.test', password='p-12345678')
        c = APIClient()
        c.force_authenticate(u)
        self.assertEqual(c.get('/api/institution/overview/').status_code, 403)


class ClassCreateTests(TestCase):
    def setUp(self):
        cache.clear()
        self.inst, admin = make_manager('beta')
        self.client = APIClient()
        self.client.force_authenticate(admin)
        self.client.post('/api/institution/teachers/', {'first_name': 'Awa', 'last_name': 'D', 'email': 'awa@beta.test'},
                         format='json')
        self.teacher = Teacher.objects.get(user__email='awa@beta.test')

    def test_new_program_subject_and_assignment_in_one_step(self):
        res = self.client.post('/api/institution/classes/', {
            'teacher': self.teacher.id, 'program_name': 'Mathématiques', 'semester_order': 2,
            'name': 'Algèbre', 'coefficient': 3}, format='json')
        self.assertEqual(res.status_code, 201, res.data)
        subject = Subject.objects.get(pk=res.data['id'])
        self.assertEqual((subject.semester.program.name, subject.semester.order), ('Mathématiques', 2))
        self.assertEqual(subject.semester.program.semesters.count(), 6)
        self.assertTrue(TeachingAssignment.objects.filter(teacher=self.teacher, subject=subject).exists())
        # Même matière dans la même filière/semestre : refusée.
        again = self.client.post('/api/institution/classes/', {
            'teacher': self.teacher.id, 'program': subject.semester.program_id, 'semester_order': 2,
            'name': 'algèbre'}, format='json')
        self.assertEqual(again.status_code, 400)
        self.assertIn('name', again.data)

    def test_requires_a_program(self):
        res = self.client.post('/api/institution/classes/', {'teacher': self.teacher.id, 'semester_order': 1,
                                                              'name': 'X'}, format='json')
        self.assertEqual(res.status_code, 400)


class StudentEnrollmentTests(TestCase):
    """Une inscription étudiante n'ouvre aucun accès tant que l'établissement ne l'a pas validée."""

    def setUp(self):
        cache.clear()
        self.inst, self.admin = make_manager('ecole')
        self.other_inst, self.other_admin = make_manager('autre')
        self.prog = Program.objects.create(institution=self.inst, name='Sécurité')
        self.s1 = Semester.objects.create(program=self.prog, name='S1', order=1)
        self.s2 = Semester.objects.create(program=self.prog, name='S2', order=2)
        Subject.objects.create(semester=self.s1, name='Réseaux')
        res = APIClient().post('/api/auth/register/', {
            'first_name': 'Inès', 'last_name': 'Sow', 'email': 'ines@exemple.test',
            'password': 'Un-Mot-De-Passe-77', 'program': self.prog.id, 'semester': self.s1.id, 'level': 'L1',
        }, format='json')
        self.assertEqual(res.status_code, 201)
        self.user = User.objects.get(email='ines@exemple.test')
        self.assertEqual(self.user.student.enrollment_status, 'pending')
        confirm_email(self.user)
        self.student_client = APIClient()
        self.student_client.force_authenticate(self.user)
        self.admin_client = APIClient()
        self.admin_client.force_authenticate(self.admin)

    def decide(self, client, decision, **extra):
        res = client.post(f'/api/institution/students/{self.user.student.id}/enrollment/',
                          {'decision': decision, **extra}, format='json')
        # Le client étudiant reprend l'utilisateur tel qu'en base (comme à chaque vraie requête).
        self.user = User.objects.get(pk=self.user.pk)
        self.student_client.force_authenticate(self.user)
        return res

    def test_pending_student_has_no_access(self):
        self.assertEqual(self.student_client.get('/api/student/subjects/').status_code, 403)
        self.assertEqual(self.student_client.get('/api/student/grades/').status_code, 403)
        self.assertEqual(self.student_client.get('/api/classes/').data['classes'], [])
        dash = self.student_client.get('/api/student/dashboard/').data
        self.assertFalse(dash['enrolled'])
        # L'administrateur est prévenu et voit la demande
        self.assertTrue(self.admin.notifications.filter(title__icontains='inscription').exists())
        rows = self.admin_client.get('/api/institution/students/?status=pending').data
        self.assertEqual([r['email'] for r in rows], ['ines@exemple.test'])

    def test_approval_opens_access_and_is_traced(self):
        res = self.decide(self.admin_client, 'approve', matricule='SEC-001')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['status'], 'approved')
        student = self.user.student
        student.refresh_from_db()
        self.assertEqual(student.enrollment_reviewed_by, self.admin)
        self.assertEqual(student.matricule, 'SEC-001')
        self.assertEqual(self.student_client.get('/api/student/subjects/').status_code, 200)
        self.assertEqual(len(self.student_client.get('/api/classes/').data['classes']), 1)

    def test_rejection_keeps_access_closed(self):
        self.decide(self.admin_client, 'reject', note='Inconnu de la scolarité')
        self.assertEqual(self.student_client.get('/api/student/subjects/').status_code, 403)
        me = self.student_client.get('/api/auth/me/').data
        self.assertEqual(me['student']['enrollment_status'], 'rejected')
        self.assertEqual(me['student']['enrollment_note'], 'Inconnu de la scolarité')

    def test_other_institution_cannot_decide(self):
        self.assertEqual(self.decide(APIClient(), 'approve').status_code, 401)
        other = APIClient()
        other.force_authenticate(self.other_admin)
        self.assertEqual(self.decide(other, 'approve').status_code, 404)

    def test_approved_profile_is_locked_for_student(self):
        self.decide(self.admin_client, 'approve')
        for change in ({'semester': self.s2.id}, {'first_name': 'Autre'}, {'matricule': 'X1'}):
            res = self.student_client.patch('/api/auth/me/', change, format='json')
            self.assertEqual(res.status_code, 400, change)
        # Renvoyer les mêmes valeurs n'est pas une modification
        res = self.student_client.patch('/api/auth/me/', {'first_name': 'Inès'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data['student']['is_locked'])

    def test_pending_student_can_still_correct_parcours(self):
        res = self.student_client.patch('/api/auth/me/', {'semester': self.s2.id}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['student']['enrollment_status'], 'pending')

    def test_institution_edits_student(self):
        self.decide(self.admin_client, 'approve')
        sid = self.user.student.id
        res = self.admin_client.patch(f'/api/institution/students/{sid}/',
                                      {'semester': self.s2.id, 'matricule': 'SEC-9', 'last_name': 'Sow-Ba'},
                                      format='json')
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual((res.data['semester'], res.data['matricule'], res.data['last_name'], res.data['status']),
                         (self.s2.id, 'SEC-9', 'Sow-Ba', 'approved'))
        other_prog = Program.objects.create(institution=self.other_inst, name='Ailleurs')
        res = self.admin_client.patch(f'/api/institution/students/{sid}/', {'program': other_prog.id}, format='json')
        self.assertEqual(res.status_code, 400)
        other = APIClient()
        other.force_authenticate(self.other_admin)
        self.assertEqual(other.patch(f'/api/institution/students/{sid}/', {'matricule': 'Z'},
                                     format='json').status_code, 404)

    def test_pending_student_not_in_teacher_rosters(self):
        from teacher.permissions import subject_students
        subject = Subject.objects.get(name='Réseaux')
        self.assertEqual(list(subject_students(subject)), [])
        self.decide(self.admin_client, 'approve')
        self.assertEqual(len(subject_students(subject)), 1)
