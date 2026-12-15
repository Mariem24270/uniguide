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
    return grade
