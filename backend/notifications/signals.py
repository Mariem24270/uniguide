"""
Notifications automatiques (cahier des charges §4.8) : nouveau cours, nouvelle évaluation.
Les notes sont notifiées par assessments.services.record_grade (seulement si la note change).
"""

from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from accounts.models import Student
from assessments.models import Assessment
from courses.models import Course

from .models import Notification


@receiver(post_save, sender=Assessment)
def notify_new_assessment(sender, instance, created, **kwargs):
    """Une évaluation est programmée : les étudiants inscrits du semestre sont prévenus."""
    if not created:
        return
    subject = instance.subject

    def send():
        users = Student.objects.enrolled().filter(semester=subject.semester_id).values_list('user_id', flat=True)
        Notification.objects.bulk_create(
            Notification(
                user_id=user_id,
                kind=Notification.Kind.REMINDER,
                title=f'Évaluation programmée : {subject.name}',
                message=f'{instance.title} — le {instance.assessment_date:%d/%m/%Y}',
                link=f'/etudiant/classes/{subject.id}',
            )
            for user_id in users
        )

    transaction.on_commit(send)


@receiver(post_save, sender=Course)
def notify_new_course(sender, instance, created, **kwargs):
    if not instance.is_published:
        return
    # On notifie une seule fois, à la première publication.
    if not created and Notification.objects.filter(
        kind=Notification.Kind.COURSE, link=f'/etudiant/cours/{instance.pk}'
    ).exists():
        return

    def send():
        users = Student.objects.enrolled().filter(semester=instance.subject.semester_id).values_list('user_id', flat=True)
        Notification.objects.bulk_create(
            Notification(
                user_id=user_id,
                kind=Notification.Kind.COURSE,
                title=f'Nouveau cours : {instance.subject.name}',
                message=instance.title,
                link=f'/etudiant/cours/{instance.pk}',
            )
            for user_id in users
        )

    transaction.on_commit(send)
