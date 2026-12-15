from django.core.management.base import BaseCommand
from django.db import transaction

from academics.models import Institution, Program, Semester

# Données de démonstration : à remplacer par les vrais établissements via /admin.
DEMO_STRUCTURE = {
    ('Université Démo des Sciences', Institution.Type.UNIVERSITY): [
        'Informatique',
        'Mathématiques appliquées',
        'Physique-Chimie',
    ],
    ('Institut Démo du Numérique', Institution.Type.INSTITUTE): [
        'Développement des systèmes informatiques',
        'Réseaux et sécurité',
        'Data science et IA',
    ],
}
SEMESTERS = [f'S{i}' for i in range(1, 7)]


class Command(BaseCommand):
    help = 'Crée des établissements, filières et semestres de démonstration (idempotent).'

    @transaction.atomic
    def handle(self, *args, **options):
        for (name, kind), programs in DEMO_STRUCTURE.items():
            institution, _ = Institution.objects.get_or_create(name=name, defaults={'type': kind})
            for program_name in programs:
                program, _ = Program.objects.get_or_create(institution=institution, name=program_name)
                for order, semester_name in enumerate(SEMESTERS, start=1):
                    Semester.objects.get_or_create(program=program, name=semester_name, defaults={'order': order})
        self.stdout.write(self.style.SUCCESS('Structure académique de démonstration prête.'))
