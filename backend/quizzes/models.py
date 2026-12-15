from django.conf import settings
from django.db import models


class Quiz(models.Model):
    """
    QCM d'entraînement généré à partir des documents d'un cours.
    Il ne remplace jamais une note officielle : le score reste propre à son auteur.
    Les questions (avec réponses et explications) sont stockées côté serveur ;
    les bonnes réponses ne sont envoyées qu'après la soumission.
    """

    class Difficulty(models.TextChoices):
        EASY = 'easy', 'Facile'
        MEDIUM = 'medium', 'Intermédiaire'
        HARD = 'hard', 'Difficile'

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='quizzes')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='quizzes')
    chapter = models.ForeignKey(
        'courses.Chapter', on_delete=models.SET_NULL, null=True, blank=True, related_name='quizzes')
    difficulty = models.CharField('difficulté', max_length=10, choices=Difficulty.choices, default=Difficulty.MEDIUM)
    title = models.CharField('titre', max_length=200)
    questions = models.JSONField(default=list)
    sources = models.JSONField('documents utilisés', default=list)
    model = models.CharField('modèle', max_length=60, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    answers = models.JSONField(null=True, blank=True)
    score = models.PositiveSmallIntegerField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'QCM'
        verbose_name_plural = 'QCM'

    def __str__(self):
        return self.title

    @property
    def total(self):
        return len(self.questions)
