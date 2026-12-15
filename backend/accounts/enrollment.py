"""Demandes d'inscription des étudiants : seul l'établissement choisi peut les valider."""

from django.utils import timezone

from notifications.models import Notification

from .models import InstitutionManager, Student


def _notify(user_ids, **fields):
    Notification.objects.bulk_create(Notification(user_id=uid, **fields) for uid in user_ids)


def submit_request(student):
    """Place l'inscription en attente et prévient les administrateurs de l'établissement."""
    student.request_enrollment()
    student.save()
    institution = student.program.institution
    managers = InstitutionManager.objects.filter(
        institution=institution, user__is_active=True).values_list('user_id', flat=True)
    name = student.user.get_full_name() or student.user.email
    _notify(
        list(managers), kind=Notification.Kind.INFO,
        title='Nouvelle demande d’inscription',
        message=f'{name} demande à rejoindre {student.program.name} ({student.semester.name}).',
        link='/etablissement/etudiants?statut=pending',
    )


def review(student, *, approve, reviewer, note=''):
    student.enrollment_status = Student.Enrollment.APPROVED if approve else Student.Enrollment.REJECTED
    student.enrollment_reviewed_at = timezone.now()
    student.enrollment_reviewed_by = reviewer
    student.enrollment_note = '' if approve else note.strip()
    student.save(update_fields=['enrollment_status', 'enrollment_reviewed_at', 'enrollment_reviewed_by',
                                'enrollment_note'])
    institution = student.program.institution.name
    if approve:
        title, message = 'Inscription validée', f'{institution} a validé ton inscription. Bienvenue !'
    else:
        title = 'Inscription refusée'
        message = f'{institution} n’a pas validé ton inscription.' + (f' Motif : {student.enrollment_note}' if
                                                                       student.enrollment_note else '')
    _notify([student.user_id], kind=Notification.Kind.INFO, title=title, message=message, link='/etudiant')
    return student
