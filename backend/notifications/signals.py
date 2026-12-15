"""Notifications automatiques (cahier des charges §4.8) : nouveau cours, nouvelle note."""

from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from accounts.models import Student
from assessments.models import Grade
from courses.models import Course

from student.diagnosis import fr

from .models import Notification


@receiver(post_save, sender=Grade)
def notify_new_grade(sender, instance, created, **kwargs):
    assessment = instance.assessment
    verb = 'publiée' if created else 'mise à jour'
    Notification.objects.create(
        user=instance.student.user,
        kind=Notification.Kind.GRADE,
        title=f'Note {verb} : {assessment.subject.name}',
        message=f'{assessment.title} — {fr(instance.score, 2)}/{fr(assessment.max_score, 2)}',
        link='/etudiant/notes',
    )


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
