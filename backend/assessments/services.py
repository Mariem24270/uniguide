from django.db import transaction

from .models import Grade, GradeHistory


@transaction.atomic
def record_grade(*, assessment, student, score, modified_by, comment=''):
    """
    Saisit ou modifie une note en garantissant la traçabilité (cahier des charges §6.4) :
    validation 0 ≤ note ≤ note maximale, puis entrée dans l'historique.
    """
    grade = Grade.objects.select_for_update().filter(assessment=assessment, student=student).first()
    old_score = grade.score if grade else None

    if grade is None:
        grade = Grade(assessment=assessment, student=student)
    grade.score = score
    grade.comment = comment
    grade.full_clean()
    grade.save()

    if old_score != grade.score:
        GradeHistory.objects.create(grade=grade, modified_by=modified_by, old_score=old_score, new_score=grade.score)
        notify_grade(grade, old_score)
    return grade


def notify_grade(grade, old_score):
    """Prévient l'étudiant d'une note nouvelle ou réellement modifiée (jamais pour un simple réenregistrement)."""
    from notifications.models import Notification
    from student.diagnosis import fr

    a = grade.assessment
    on = fr(a.max_score, 2)
    if old_score is None:
        title, message = f'Nouvelle note : {a.subject.name}', f'{a.title} — {fr(grade.score, 2)}/{on}'
    else:
        title = f'Note modifiée : {a.subject.name}'
        message = f'{a.title} — {fr(old_score, 2)} → {fr(grade.score, 2)}/{on}'
    Notification.objects.create(user=grade.student.user, kind=Notification.Kind.GRADE, title=title,
                                message=message, link='/etudiant/notes')
