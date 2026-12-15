from django.db import models


class Institution(models.Model):
    """Université ou institut supérieur (INSTITUTION)."""

    class Type(models.TextChoices):
        UNIVERSITY = 'university', 'Université'
        INSTITUTE = 'institute', 'Institut supérieur'

    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente de validation'
        ACTIVE = 'active', 'Actif'
        SUSPENDED = 'suspended', 'Suspendu'

    name = models.CharField('nom', max_length=200, unique=True)
    type = models.CharField('type', max_length=20, choices=Type.choices, default=Type.UNIVERSITY)
    address = models.CharField('adresse', max_length=255, blank=True)
    # Un établissement inscrit en ligne reste en attente jusqu'à sa validation par la plateforme.
    status = models.CharField('statut', max_length=20, choices=Status.choices, default=Status.ACTIVE)
    created_at = models.DateTimeField('créé le', auto_now_add=True, null=True)

    @property
    def is_active(self):
        return self.status == self.Status.ACTIVE

    class Meta:
        ordering = ['name']
        verbose_name = 'établissement'

    def __str__(self):
        return self.name


class Program(models.Model):
    """Filière d'un établissement (PROGRAM)."""

    institution = models.ForeignKey(Institution, on_delete=models.PROTECT, related_name='programs')
    name = models.CharField('nom', max_length=200)

    class Meta:
        ordering = ['name']
        verbose_name = 'filière'
        constraints = [
            models.UniqueConstraint(fields=['institution', 'name'], name='unique_program_per_institution'),
        ]

    def __str__(self):
        return f'{self.name} — {self.institution}'


class Semester(models.Model):
    """Semestre d'une filière (SEMESTER)."""

    program = models.ForeignKey(Program, on_delete=models.PROTECT, related_name='semesters')
    name = models.CharField('nom', max_length=50)
    order = models.PositiveSmallIntegerField('ordre', default=1)

    class Meta:
        ordering = ['program', 'order']
        verbose_name = 'semestre'
        constraints = [
            models.UniqueConstraint(fields=['program', 'name'], name='unique_semester_per_program'),
        ]

    def __str__(self):
        return f'{self.name} — {self.program.name}'


class AcademicYear(models.Model):
    """Année universitaire (ACADEMIC_YEAR)."""

    @classmethod
    def current(cls):
        """Année marquée « en cours », sinon celle qui contient la date du jour (créée au besoin)."""
        from datetime import date

        from django.utils import timezone

        year = cls.objects.filter(is_current=True).first()
        if year:
            return year
        today = timezone.localdate()
        start = today.year if today.month >= 9 else today.year - 1
        year, _ = cls.objects.get_or_create(
            label=f'{start}-{start + 1}',
            defaults={'start_date': date(start, 9, 1), 'end_date': date(start + 1, 7, 31), 'is_current': True},
        )
        return year

    label = models.CharField('libellé', max_length=20, unique=True)
    start_date = models.DateField('début')
    end_date = models.DateField('fin')
    is_current = models.BooleanField('année en cours', default=False)

    class Meta:
        ordering = ['-start_date']
        verbose_name = 'année universitaire'

    def __str__(self):
        return self.label


class Subject(models.Model):
    """Matière d'un semestre (SUBJECT), avec son coefficient."""

    semester = models.ForeignKey(Semester, on_delete=models.PROTECT, related_name='subjects')
    name = models.CharField('nom', max_length=200)
    coefficient = models.DecimalField('coefficient', max_digits=4, decimal_places=1, default=1)

    class Meta:
        ordering = ['semester', 'name']
        verbose_name = 'matière'
        constraints = [
            models.UniqueConstraint(fields=['semester', 'name'], name='unique_subject_per_semester'),
            models.CheckConstraint(condition=models.Q(coefficient__gt=0), name='subject_coefficient_positive'),
        ]

    def __str__(self):
        return f'{self.name} ({self.semester})'


class TeachingAssignment(models.Model):
    """Affectation d'un enseignant à une matière pour une année (TEACHING_ASSIGNMENT)."""

    teacher = models.ForeignKey('accounts.Teacher', on_delete=models.CASCADE, related_name='assignments')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='assignments')
    academic_year = models.ForeignKey(AcademicYear, on_delete=models.PROTECT, related_name='assignments')

    class Meta:
        verbose_name = 'affectation'
        constraints = [
            models.UniqueConstraint(
                fields=['teacher', 'subject', 'academic_year'], name='unique_teaching_assignment'
            ),
        ]

    def __str__(self):
        return f'{self.teacher} → {self.subject.name} ({self.academic_year})'
