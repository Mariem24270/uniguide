from django.conf import settings
from django.db import models


class Notification(models.Model):
    """Alerte ou rappel destiné à un utilisateur (NOTIFICATION)."""

    class Kind(models.TextChoices):
        COURSE = 'course', 'Nouveau cours'
        GRADE = 'grade', 'Nouvelle note'
        REMINDER = 'reminder', 'Rappel'
        INFO = 'info', 'Information'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.INFO)
    title = models.CharField('titre', max_length=200)
    message = models.TextField('message', blank=True)
    link = models.CharField('lien', max_length=200, blank=True)
    is_read = models.BooleanField('lue', default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'notification'
        indexes = [models.Index(fields=['user', 'is_read'])]

    def __str__(self):
        return self.title
