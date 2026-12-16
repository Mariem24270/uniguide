"""
Jeu de données de démonstration pour l'espace étudiant.

    python manage.py seed_demo            # crée (idempotent)
    python manage.py seed_demo --reset    # supprime puis recrée

Comptes (mot de passe commun : UniGuide-Demo-2026) :
  étudiant        etudiant.demo@uniguide.test
  enseignant      enseignant.demo@uniguide.test
  administrateur  admin.demo@uniguide.test   (Université Démo des Sciences)
"""

import random

from datetime import date, timedelta

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from academics.models import AcademicYear, Institution, Semester, Subject, TeachingAssignment
from accounts.models import InstitutionManager, Invitation, Student, Teacher, User, invitation_url
from assessments.models import Assessment
from assessments.services import record_grade
from courses.models import Chapter, Course, CourseDocument
from courses.simple_pdf import build_pdf
from notifications.models import Notification
from student.demo_content import CATALOG, GENERIC

INSTITUTION = 'Université Démo des Sciences'
PROGRAM = 'Informatique'
STUDENT_EMAIL = 'etudiant.demo@uniguide.test'
TEACHER_EMAIL = 'enseignant.demo@uniguide.test'
ADMIN_EMAIL = 'admin.demo@uniguide.test'
CLASSMATES = [
    ('Amadou', 'Ba'), ('Fatimetou', 'Sidi'), ('Moussa', 'Kane'), ('Aïssata', 'Sy'), ('Cheikh', 'Diop'),
    ('Khadija', 'Ould Ahmed'), ('Ibrahima', 'Fall'), ('Mariama', 'Diallo'), ('Yacoub', 'Cissé'),
]

# (matière, chapitre, titre, type, note max, poids, jours depuis aujourd'hui, note, note corrigée)
GRADES = [
    (0, 0, 'TP 1 — Variables et types', 'practical', 20, 1, -62, 15, None),
    (0, 1, 'Contrôle 1 — Boucles', 'midterm', 20, 2, -41, 14.5, None),
    (0, 2, 'TP 2 — Tri et recherche', 'practical', 20, 1, -19, 16, None),
    (1, 0, 'Interrogation — Suites', 'quiz', 20, 1, -55, 8, None),
    (1, 1, 'Contrôle 1 — Limites et continuité', 'midterm', 20, 2, -34, 9.5, 10.5),
    (1, 2, 'Interrogation — Dérivation', 'quiz', 20, 1, -12, 13, None),
    (2, 0, 'Contrôle — Représentation des nombres', 'midterm', 20, 2, -30, 14, None),
    (2, 1, 'TP — Circuits logiques', 'practical', 20, 1, -9, 13, None),
    (3, 0, 'Interrogation — Dénombrement', 'quiz', 20, 1, -48, 11, None),
    (3, 1, 'Contrôle — Lois discrètes', 'midterm', 20, 2, -26, 6, None),
    (3, 1, 'Devoir maison — Loi binomiale', 'homework', 10, 1, -7, 4.5, None),
    (4, 0, 'Reading test', 'quiz', 20, 1, -15, 15, None),
]

# Évaluations à venir : (matière, chapitre, titre, type, jours)
UPCOMING = [
    (1, 3, 'Contrôle 2 — Intégration par parties', 'midterm', 5),
    (3, 1, 'Examen — Probabilités discrètes', 'exam', 10),
    (0, None, 'Examen final — Algorithmique', 'exam', 24),
]


class Command(BaseCommand):
    help = 'Crée des cours, PDF, évaluations et notes de démonstration.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Supprime les données de démo avant de recréer.')

    def handle(self, *args, reset=False, **options):
        if not settings.DEMO_PASSWORD:
            raise CommandError('Comptes de démonstration refusés en production (définir DEMO_PASSWORD pour les autoriser).')
        call_command('seed_academics', verbosity=0)
        institution = Institution.objects.get(name=INSTITUTION)
        if reset:
            self._reset()
        elif Subject.objects.filter(semester__program__institution=institution, name=CATALOG[0]['name']).exists():
            self.stdout.write('Données de démo déjà présentes (utilise --reset pour recréer).')
            return
        with transaction.atomic():
            self._seed(institution)
        # Hors transaction : les notifications « nouveau cours » sont envoyées au commit.
        self._curate_notifications(User.objects.get(email=STUDENT_EMAIL))
        self.stdout.write(f'Lien d’invitation de démo (Ousmane Sow) : {self.invite_link}')
        self.stdout.write(self.style.SUCCESS(
            f'Démo prête (mot de passe {settings.DEMO_PASSWORD}) : {STUDENT_EMAIL}, {TEACHER_EMAIL}, {ADMIN_EMAIL}'))

    def _reset(self):
        for doc in CourseDocument.objects.filter(course__subject__semester__program__institution__name__contains='Démo'):
            doc.file.delete(save=False)
        Subject.objects.filter(semester__program__institution__name__contains='Démo').delete()
        User.objects.filter(email__in=[STUDENT_EMAIL, TEACHER_EMAIL, ADMIN_EMAIL]).delete()
        User.objects.filter(email__endswith='@demo.uniguide.test').delete()

    def _seed(self, institution):
        today = timezone.localdate()
        start_year = today.year if today.month >= 9 else today.year - 1
        year, _ = AcademicYear.objects.get_or_create(
            label=f'{start_year}-{start_year + 1}',
            defaults={'start_date': date(start_year, 9, 1), 'end_date': date(start_year + 1, 7, 31)},
        )
        AcademicYear.objects.exclude(pk=year.pk).update(is_current=False)
        year.is_current = True
        year.save()

        admin_user = User.objects.create_user(
            username='admin.demo', email=ADMIN_EMAIL, password=settings.DEMO_PASSWORD,
            first_name='Sidi', last_name='Mohamed', role=User.Role.ADMIN,
        )
        InstitutionManager.objects.create(user=admin_user, institution=institution, job_title='Responsable de la scolarité')

        teacher_user = User.objects.create_user(
            username='enseignant.demo', email=TEACHER_EMAIL, password=settings.DEMO_PASSWORD,
            first_name='Awa', last_name='Diallo', role=User.Role.TEACHER,
        )
        teacher = Teacher.objects.create(user=teacher_user, institution=institution)

        semester = Semester.objects.get(program__institution=institution, program__name=PROGRAM, order=1)

        # L'étudiant est créé avant les cours pour recevoir les notifications « nouveau cours ».
        student_user = User.objects.create_user(
            username='etudiant.demo', email=STUDENT_EMAIL, password=settings.DEMO_PASSWORD,
            first_name='Lina', last_name='Démo', role=User.Role.STUDENT,
        )
        student = Student.objects.create(
            user=student_user, program=semester.program, semester=semester, level='L1', matricule='DEMO-0001', enrollment_status='approved',
        )

        subjects, chapters = [], []
        for offset, item in enumerate(CATALOG):
            subject = Subject.objects.create(semester=semester, name=item['name'], coefficient=item['coefficient'])
            TeachingAssignment.objects.create(teacher=teacher, subject=subject, academic_year=year)
            title, description = item['course']
            course = Course.objects.create(
                subject=subject, teacher=teacher, title=title, description=description,
                publication_date=timezone.now() - timedelta(days=70 - offset * 9),
            )
            subject_chapters = []
            for order, (ch_title, summary, sections) in enumerate(item['chapters'], start=1):
                chapter = Chapter.objects.create(course=course, title=ch_title, order_number=order, summary=summary)
                subject_chapters.append(chapter)
                pdf = build_pdf(f'Chapitre {order} — {ch_title}', sections, subtitle=f'{subject.name} · {semester}')
                doc = CourseDocument(course=course, chapter=chapter, title=f'Chapitre {order} — {ch_title}')
                doc.file.save(f'{subject.pk}-{order}.pdf', ContentFile(pdf), save=True)
            subjects.append(subject)
            chapters.append(subject_chapters)

        classmates = []
        for i, (first, last) in enumerate(CLASSMATES, start=2):
            user = User.objects.create_user(
                username=f'etudiant{i}.demo', email=f'etudiant{i}@demo.uniguide.test', password=None,
                first_name=first, last_name=last, role=User.Role.STUDENT,
            )
            classmates.append(Student.objects.create(
                user=user, program=semester.program, semester=semester, level='L1', matricule=f'DEMO-{i:04d}',
                enrollment_status='approved'))
        rng = random.Random(2026)  # notes reproductibles

        for s_idx, c_idx, title, kind, max_score, weight, days, score, corrected in GRADES:
            assessment = Assessment.objects.create(
                subject=subjects[s_idx], teacher=teacher, chapter=chapters[s_idx][c_idx], title=title,
                kind=kind, max_score=max_score, weight=weight, assessment_date=today + timedelta(days=days),
            )
            record_grade(assessment=assessment, student=student, score=score, modified_by=teacher_user)
            if corrected is not None:
                record_grade(
                    assessment=assessment, student=student, score=corrected, modified_by=teacher_user,
                    comment='Correction après réclamation : exercice 3 réévalué.',
                )
            # Les camarades : la dernière évaluation de chaque matière n'est pas encore totalement notée.
            is_last = days == max(g[6] for g in GRADES if g[0] == s_idx)
            for k, mate in enumerate(classmates):
                if is_last and k >= 6:
                    continue
                value = max(0, min(20, rng.gauss(11.5 - s_idx * 0.4 + (k % 4) - 1.5, 3)))
                record_grade(assessment=assessment, student=mate,
                             score=round(value * max_score / 20 * 2) / 2, modified_by=teacher_user)

        for s_idx, c_idx, title, kind, days in UPCOMING:
            Assessment.objects.create(
                subject=subjects[s_idx], teacher=teacher,
                chapter=chapters[s_idx][c_idx] if c_idx is not None else None,
                title=title, kind=kind, assessment_date=today + timedelta(days=days),
            )

        self._seed_classroom(subjects, teacher_user, student_user, [m.user for m in classmates])
        self._seed_generic(institution, teacher, year)

        # Un enseignant invité qui n'a pas encore activé son compte.
        invited = User.objects.create_user(
            username='enseignant2.demo', email='enseignant2@demo.uniguide.test', password=None,
            first_name='Ousmane', last_name='Sow', role=User.Role.TEACHER,
        )
        Teacher.objects.create(user=invited, institution=institution)
        _, raw = Invitation.issue(invited, institution, admin_user)
        self.invite_link = invitation_url(raw)

    def _seed_generic(self, institution, teacher, year):
        for program_name, names in GENERIC.items():
            semester = Semester.objects.filter(program__name=program_name, order=1).first()
            if semester is None:
                continue
            for name in names:
                # Sans enseignant affecté : l'administrateur de la démo devra s'en charger.
                subject, _ = Subject.objects.get_or_create(semester=semester, name=name, defaults={'coefficient': 2})
                course = Course.objects.create(
                    subject=subject, title=f'{name} — introduction',
                    description='Support de cours d’introduction.',
                )
                chapter = Chapter.objects.create(course=course, title='Introduction', order_number=1)
                pdf = build_pdf(f'{name} — introduction', [
                    ('Objectifs', f'Ce premier chapitre présente les notions de base de la matière « {name} ».'),
                    ('Organisation', 'Cours magistraux, travaux dirigés et un contrôle continu.'),
                ], subtitle=str(semester))
                doc = CourseDocument(course=course, chapter=chapter, title='Introduction')
                doc.file.save(f'{subject.pk}-1.pdf', ContentFile(pdf), save=True)

    def _seed_classroom(self, subjects, teacher_user, student_user, mates):
        """Annonces et commentaires de classe (sans notification : ce sont des données passées)."""
        from classroom.models import Comment, Post

        now = timezone.now()

        def at(obj, days, hours=0):
            type(obj).objects.filter(pk=obj.pk).update(created_at=now - timedelta(days=days, hours=hours))

        threads = [
            (0, 2, 'Bonjour à tous ! L’examen final d’algorithmique portera sur les chapitres 1 à 3. '
                   'Pensez à refaire les exercices sur les boucles et la complexité : ce sont les points les plus '
                   'souvent ratés au contrôle.',
             [(student_user, 'Merci madame ! Est-ce que les tris seront au programme ?', 1),
              (teacher_user, 'Oui, uniquement le tri par sélection et le tri par insertion.', 1),
              (mates[0], 'Merci pour la précision 🙏', 0)]),
            (1, 4, 'Le contrôle 2 d’Analyse 1 aura lieu dans 5 jours (intégration par parties). '
                   'Une séance de révision est prévue jeudi à 10 h en salle B12.',
             [(mates[1], 'Est-ce que la calculatrice est autorisée ?', 3),
              (teacher_user, 'Non, aucune calculatrice pour ce contrôle.', 3)]),
            (0, 12, 'Bienvenue dans la classe d’algorithmique ! Le premier cours et ses PDF sont disponibles '
                    'dans « Travaux et cours ».', []),
        ]
        for s_idx, days, body, comments in threads:
            post = Post.objects.create(subject=subjects[s_idx], author=teacher_user, body=body)
            Post.objects.filter(pk=post.pk).update(created_at=now - timedelta(days=days),
                                                   updated_at=now - timedelta(days=days))
            for author, body_c, d in comments:
                at(Comment.objects.create(post=post, author=author, body=body_c), d, 1)
        course = subjects[0].courses.first()
        if course:
            at(Comment.objects.create(course=course, author=mates[2],
                                      body='Le PDF du chapitre 2 est très clair, merci !'), 20)

    def _curate_notifications(self, user):
        """Les signaux ont créé les notifications ; on les date de façon réaliste pour la démo."""
        now = timezone.now()
        notes = list(Notification.objects.filter(user=user).order_by('kind', 'id'))
        for i, n in enumerate(notes):
            age = timedelta(days=max(0, 60 - i * 3))
            Notification.objects.filter(pk=n.pk).update(created_at=now - age, is_read=i < len(notes) - 4)
        Notification.objects.create(
            user=user, kind=Notification.Kind.REMINDER,
            title='Rappel : contrôle d’Analyse 1 dans 5 jours',
            message='Intégration par parties. Ton diagnostic indique cette matière comme à surveiller.',
            link='/etudiant/diagnostic',
        )
