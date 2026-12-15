"""Statistiques d'une matière pour l'enseignant — mêmes règles que le diagnostic étudiant."""

from collections import defaultdict

from assessments.models import Grade
from student.diagnosis import _Entry, _status, _trend, on_20, r1, weighted_mean

from .permissions import subject_students


def class_report(subject):
    students = list(subject_students(subject))
    grades = (
        Grade.objects.filter(assessment__subject=subject, student__in=students)
        .select_related('assessment')
        .order_by('assessment__assessment_date', 'id')
    )
    per_student = defaultdict(list)
    for g in grades:
        a = g.assessment
        per_student[g.student_id].append(_Entry(g, on_20(g.score, a.max_score), float(a.weight)))

    rows = []
    for s in students:
        entries = per_student[s.id]
        avg = weighted_mean([(e.value, e.weight) for e in entries])
        rows.append({
            'id': s.id,
            'first_name': s.user.first_name,
            'last_name': s.user.last_name,
            'email': s.user.email,
            'matricule': s.matricule,
            'average': r1(avg),
            'status': _status(avg),
            'trend': _trend(entries),
            'grades_count': len(entries),
            'last_grades': [r1(e.value) for e in entries[-5:]],
        })

    graded = [r['average'] for r in rows if r['average'] is not None]
    summary = {
        'students': len(rows),
        'graded_students': len(graded),
        'class_average': r1(sum(graded) / len(graded)) if graded else None,
        'at_risk': sum(1 for r in rows if r['status'] == 'priority'),
        'watch': sum(1 for r in rows if r['status'] == 'watch'),
    }
    return summary, rows
