"""Outils d'accompagnement de l'étudiant : assistant de cours, planning de révision."""

from django.db import models


class Conversation(models.Model):
    """Discussion de l'étudiant avec l'assistant, ancrée sur les documents d'un cours."""

    student = models.ForeignKey('accounts.Student', on_delete=models.CASCADE, related_name='conversations')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='conversations')
    title = models.CharField('titre', max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        verbose_name = 'conversation'

    def __str__(self):
        return self.title


class Message(models.Model):
    class Role(models.TextChoices):
        USER = 'user', 'Étudiant'
        ASSISTANT = 'assistant', 'Assistant'

    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name='messages')
    role = models.CharField(max_length=10, choices=Role.choices)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'id']
        verbose_name = 'message'


class StudyPreference(models.Model):
    """Disponibilités de l'étudiant pour le planning de révision."""

    student = models.OneToOneField('accounts.Student', on_delete=models.CASCADE, related_name='study_preference')
    minutes_per_day = models.PositiveSmallIntegerField('minutes par jour', default=90)
    rest_day = models.PositiveSmallIntegerField('jour de repos (0 = lundi)', null=True, blank=True)


class StudySession(models.Model):
    """Séance de révision proposée par le planning ; l'étudiant la coche une fois faite."""

    class Kind(models.TextChoices):
        REVIEW = 'review', 'Revoir le cours'
        PRACTICE = 'practice', 'S’entraîner (QCM)'
        EXAM = 'exam', 'Préparer l’évaluation'

    student = models.ForeignKey('accounts.Student', on_delete=models.CASCADE, related_name='study_sessions')
    date = models.DateField()
    subject = models.ForeignKey('academics.Subject', on_delete=models.CASCADE, related_name='+')
    course = models.ForeignKey('courses.Course', on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    chapter = models.ForeignKey('courses.Chapter', on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.REVIEW)
    minutes = models.PositiveSmallIntegerField(default=45)
    reason = models.CharField('pourquoi', max_length=200, blank=True)
    done = models.BooleanField(default=False)
    done_at = models.DateTimeField(null=True, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['date', 'order', 'id']
        verbose_name = 'séance de révision'
