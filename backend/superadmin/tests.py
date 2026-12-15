from django.test import TestCase
from rest_framework.test import APIClient

from academics.models import Institution
from accounts.models import InstitutionManager, User
from notifications.models import Notification


class PlatformTests(TestCase):
    def setUp(self):
        self.root = User.objects.create_superuser('root', 'root@x.test', 'p-12345678')
        self.inst = Institution.objects.create(name='Nouveau', status=Institution.Status.PENDING)
        self.manager = User.objects.create_user(username='m', email='m@x.test', password='p-12345678', role='admin')
        InstitutionManager.objects.create(user=self.manager, institution=self.inst)
        self.client = APIClient()
        self.client.force_authenticate(self.root)

    def test_superuser_gets_superadmin_role(self):
        self.assertEqual(self.root.role, 'superadmin')

    def test_approve_institution_notifies_its_admins(self):
        res = self.client.patch(f'/api/superadmin/institutions/{self.inst.id}/', {'status': 'active'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.inst.refresh_from_db()
        self.assertTrue(self.inst.is_active)
        self.assertTrue(Notification.objects.filter(user=self.manager, title='Établissement validé').exists())
        bad = self.client.patch(f'/api/superadmin/institutions/{self.inst.id}/', {'status': 'pending'}, format='json')
        self.assertEqual(bad.status_code, 400)

    def test_overview_lists_pending(self):
        data = self.client.get('/api/superadmin/overview/').data
        self.assertEqual(data['institutions']['pending'], 1)
        self.assertEqual(data['pending'][0]['managers'][0]['email'], 'm@x.test')

    def test_cannot_disable_self_or_other_superadmins(self):
        self.assertEqual(self.client.patch(f'/api/superadmin/users/{self.root.id}/', {'is_active': False},
                                           format='json').status_code, 403)
        res = self.client.patch(f'/api/superadmin/users/{self.manager.id}/', {'is_active': False}, format='json')
        self.assertEqual(res.status_code, 200)

    def test_institution_admin_is_refused(self):
        c = APIClient()
        c.force_authenticate(self.manager)
        self.assertEqual(c.get('/api/superadmin/overview/').status_code, 403)
        self.assertEqual(c.patch(f'/api/superadmin/institutions/{self.inst.id}/', {'status': 'active'},
                                 format='json').status_code, 403)

    def test_new_invitation_link_for_pending_teacher(self):
        from academics.models import Institution as Inst
        from accounts.models import Teacher

        u = User.objects.create_user(username='t', email='t@x.test', password=None, role='teacher')
        Teacher.objects.create(user=u, institution=Inst.objects.get(pk=self.inst.pk))
        res = self.client.post(f'/api/superadmin/users/{u.id}/invitation/')
        self.assertEqual(res.status_code, 200)
        token = res.data['invite_url'].rsplit('/', 1)[1]
        self.assertEqual(APIClient().get(f'/api/auth/invitations/{token}/').status_code, 200)
        # Compte déjà activé : refus
        self.assertEqual(self.client.post(f'/api/superadmin/users/{self.manager.id}/invitation/').status_code, 409)
