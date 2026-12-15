from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Assessment(models.Model):
    """Évaluation d'une matière, éventuellement liée à un chapitre (ASSESSMENT)."""

    class Kind(models.TextChoices):
        QUIZ = 'quiz', 'Interrogation'
        HOMEWORK = 'homework', 'Devoir'
        PRACTICAL = 'practical', 'TP'
        MIDTERM = 'midterm', 'Contrôle'
        EXAM = 'exam', 'Examen'

    subject = models.ForeignKey('academics.Subject', on_delete=models.CASCADE, related_name='assessments')
    teacher = models.ForeignKey(
        'accounts.Teacher', on_delete=models.SET_NULL, null=True, blank=True, related_name='assessments'
    )
    chapter = models.ForeignKey(
        'courses.Chapter', on_delete=models.SET_NULL, null=True, blank=True, related_name='assessments'
    )
    title = models.CharField('titre', max_length=200)
    kind = models.CharField('type', max_length=20, choices=Kind.choices, default=Kind.MIDTERM)
    max_score = models.DecimalField('note maximale', max_digits=5, decimal_places=2, default=20)
    weight = models.DecimalField('poids dans la moyenne', max_digits=4, decimal_places=2, default=1)
    assessment_date = models.DateField("date de l'évaluation")

    class Meta:
        ordering = ['assessment_date']
        verbose_name = 'évaluation'
        constraints = [
            models.CheckConstraint(condition=models.Q(max_score__gt=0), name='assessment_max_score_positive'),
            models.CheckConstraint(condition=models.Q(weight__gt=0), name='assessment_weight_positive'),
        ]

    def __str__(self):
        return f'{self.title} — {self.subject.name}'


class Grade(models.Model):
    """Note d'un étudiant à une évaluation (GRADE). Une seule note finale par évaluation."""

    assessment = models.ForeignKey(Assessment, on_delete=models.CASCADE, related_name='grades')
    student = models.ForeignKey('accounts.Student', on_delete=models.CASCADE, related_name='grades')
    score = models.DecimalField('note', max_digits=5, decimal_places=2)
    comment = models.CharField('commentaire', max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'note'
        constraints = [
            models.UniqueConstraint(fields=['assessment', 'student'], name='unique_grade_per_assessment'),
            models.CheckConstraint(condition=models.Q(score__gte=0), name='grade_score_not_negative'),
        ]

    def __str__(self):
        return f'{self.student} — {self.assessment}: {self.score}'

    def clean(self):
        if self.assessment_id and self.score is not None and self.score > self.assessment.max_score:
            raise ValidationError({'score': f'La note ne peut pas dépasser {self.assessment.max_score}.'})


class GradeHistory(models.Model):
    """Trace de chaque saisie ou modification d'une note officielle (GRADE_HISTORY)."""

    grade = models.ForeignKey(Grade, on_delete=models.CASCADE, related_name='history')
    modified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='grade_changes'
    )
    old_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    new_score = models.DecimalField(max_digits=5, decimal_places=2)
    modified_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-modified_at']
        verbose_name = 'historique de note'
        verbose_name_plural = 'historique des notes'
