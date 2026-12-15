"""
Qui appartient à quelle classe ?
- l'enseignant : les matières qui lui sont affectées pour l'année en cours ;
- l'étudiant : les matières du semestre dans lequel il est inscrit.
"""

from django.http import Http404

from academics.models import Subject
from accounts.models import Student, Teacher, User
from teacher.permissions import assigned_subjects


def classes_for(user):
    if user.role == User.Role.TEACHER:
        teacher = getattr(user, 'teacher', None)
        if teacher and teacher.institution.is_active:
            return 'teacher', assigned_subjects(teacher)
    if user.role == User.Role.STUDENT:
        student = getattr(user, 'student', None)
        if student and student.is_enrolled:
            return 'student', Subject.objects.filter(semester_id=student.semester_id).select_related(
                'semester__program')
    return None, Subject.objects.none()


def get_class(user, pk):
    role, subjects = classes_for(user)
    subject = subjects.filter(pk=pk).first()
    if subject is None:
        raise Http404
    return subject, role


def class_teachers(subject):
    from academics.models import AcademicYear

    return list(
        Teacher.objects.filter(assignments__subject=subject, assignments__academic_year=AcademicYear.current())
        .select_related('user').distinct()
    )


def class_students(subject):
    return list(
        Student.objects.enrolled().filter(semester_id=subject.semester_id)
        .select_related('user').order_by('user__last_name', 'user__first_name')
    )
