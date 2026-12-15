from django.test import TestCase
from rest_framework.test import APIClient

from .models import Institution, Program, Semester


class AcademicStructureTests(TestCase):
    def test_structure_is_public_and_nested(self):
        institution = Institution.objects.create(name='Université Test')
        program = Program.objects.create(institution=institution, name='Informatique')
        Semester.objects.create(program=program, name='S2', order=2)
        Semester.objects.create(program=program, name='S1', order=1)

        response = APIClient().get('/api/academics/structure/')
        self.assertEqual(response.status_code, 200)
        semesters = response.data[0]['programs'][0]['semesters']
        self.assertEqual([s['name'] for s in semesters], ['S1', 'S2'])
