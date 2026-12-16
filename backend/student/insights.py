"""
Ce que le diagnostic apporte en plus des moyennes, toujours par des règles explicables :

- la carte des chapitres du semestre : note officielle si elle existe, sinon résultats aux QCM ;
- les actions à faire d'abord, classées par écart à 12/20 × coefficient × proximité d'une évaluation ;
- les évaluations à venir, avec leur poids, pour que l'étudiant simule ses notes.

Un QCM n'est jamais mélangé à une note officielle : la source de chaque résultat est indiquée.
"""

from collections import defaultdict

from django.db.models import Count
from django.utils import timezone

from assessments.models import Assessment, Grade
from coach.models import StudySession
from courses.models import Chapter, Course
from quizzes.models import Quiz

from .diagnosis import WATCH_BELOW, _status, fr

RECOVERING_FROM = 70   # dernier QCM ≥ 70 % après une note faible : le chapitre « remonte »
MAX_ACTIONS = 3


def main_courses(subject_ids):
    """Cours publié le plus fourni de chaque matière (documents, puis le plus récent)."""
    courses = {}
    for c in (Course.objects.filter(subject_id__in=subject_ids, is_published=True)
              .annotate(docs=Count('documents')).order_by('-docs', '-publication_date')):
        courses.setdefault(c.subject_id, c)
    return courses


def chapter_map(student, report):
    """{matière: [chapitres]} dans l'ordre du cours, avec le meilleur indicateur disponible."""
    rows = {r['id']: r for r in report['subjects']}
    graded = {c['id']: c for r in report['subjects'] for c in r['chapters']}
    last_grade = {}
    for chapter_id, day in (Grade.objects.filter(student=student, assessment__chapter__in=graded)
                            .order_by('assessment__assessment_date')
                            .values_list('assessment__chapter_id', 'assessment__assessment_date')):
        last_grade[chapter_id] = day
    quizzes = defaultdict(list)
    for q in (Quiz.objects.filter(owner_id=student.user_id, submitted_at__isnull=False, chapter__isnull=False)
              .order_by('submitted_at')):
        if q.total:
            quizzes[q.chapter_id].append((round(q.score / q.total * 100), q.submitted_at.date()))

    result = {sid: [] for sid in rows}
    chapters = (Chapter.objects.filter(course__subject_id__in=rows, course__is_published=True)
                .select_related('course').order_by('course__publication_date', 'order_number'))
    for ch in chapters:
        grade, done = graded.get(ch.id), quizzes.get(ch.id, [])
        last = done[-1] if done else None
        if grade:
            value, source, status = grade['average'], 'grade', grade['status']
        elif last:
            value, source, status = round(last[0] / 5, 1), 'quiz', _status(last[0] / 5)
        else:
            value, source, status = None, None, 'no_data'
        result[ch.course.subject_id].append({
            'id': ch.id, 'title': ch.title, 'order': ch.order_number,
            'course': {'id': ch.course_id, 'title': ch.course.title},
            'value': value, 'source': source, 'status': status,
            'quiz': {'count': len(done), 'last': last[0]} if last else None,
            'recovering': bool(grade and last and status in ('priority', 'watch') and last[0] >= RECOVERING_FROM
                               and last[1] >= last_grade[ch.id]),
        })
    return result


def future_assessments(student, subject_ids):
    today = timezone.localdate()
    return list(Assessment.objects.filter(subject_id__in=subject_ids, assessment_date__gte=today)
                .exclude(grades__student=student).select_related('chapter').order_by('assessment_date', 'id'))


def _actions(report, chapters, exams, courses):
    today = timezone.localdate()
    actions = []
    for row in report['subjects']:
        coming = [a for a in exams if a.subject_id == row['id'] and (a.assessment_date - today).days <= 14]
        weak = [c for c in chapters[row['id']] if c['status'] in ('priority', 'watch')]
        targets = weak or ([None] if row['id'] in report['priorities'] else [])
        for ch in targets:
            value = ch['value'] if ch else row['average']
            exam = next((a for a in coming if ch and a.chapter_id == ch['id']), None)
            urgency = 2.2 if exam else 1
            if not exam:
                exam = next((a for a in coming if a.chapter_id is None or ch is None), None)
                urgency = 1.6 if exam else 1
            score = (WATCH_BELOW - value) * row['coefficient'] * urgency
            reasons = []
            if ch and ch['source'] == 'quiz':
                score /= 2  # un entraînement pèse moins qu'une note officielle
                reasons.append(f'{ch["quiz"]["last"]} % à ton dernier QCM')
            else:
                reasons.append(f'{fr(value)}/20 {"à ce chapitre" if ch else "de moyenne"}')
            if row['coefficient'] > 1:
                reasons.append(f'coefficient {fr(row["coefficient"])}')
            if ch and ch['recovering']:
                score /= 2
                reasons.append(f'ton dernier QCM remonte à {ch["quiz"]["last"]} %')
            course = ch['course'] if ch else None
            if not course and row['id'] in courses:
                course = {'id': courses[row['id']].id, 'title': courses[row['id']].title}
            actions.append({
                'score': round(score, 2), 'value': value, 'source': ch['source'] if ch else 'grade',
                'status': ch['status'] if ch else row['status'],
                'subject': {'id': row['id'], 'name': row['name']},
                'chapter': {k: ch[k] for k in ('id', 'title', 'order')} if ch else None,
                'course': course, 'reasons': reasons,
                'exam': {'id': exam.id, 'title': exam.title, 'date': exam.assessment_date,
                         'days_left': (exam.assessment_date - today).days} if exam else None,
            })
    actions.sort(key=lambda a: a['score'], reverse=True)
    return actions[:MAX_ACTIONS]


def enrich(student, report):
    """Complète le rapport de `diagnose` pour la page Diagnostic."""
    ids = [r['id'] for r in report['subjects']]
    chapters = chapter_map(student, report)
    exams = future_assessments(student, ids)
    actions = _actions(report, chapters, exams, main_courses(ids)) if report['data_sufficient'] else []

    planned = list(StudySession.objects.filter(student=student, done=False, date__gte=timezone.localdate()))
    for action in actions:
        chapter = action['chapter']
        match = next((s for s in planned if s.subject_id == action['subject']['id']
                      and (chapter is None or s.chapter_id == chapter['id'])), None)
        action['session'] = {'date': match.date, 'start': match.start.strftime('%H:%M')} if match else None

    weights = defaultdict(float)
    for subject_id, weight in Grade.objects.filter(student=student, assessment__subject__in=ids).values_list(
            'assessment__subject_id', 'assessment__weight'):
        weights[subject_id] += float(weight)
    for row in report['subjects']:
        row['map'] = chapters[row['id']]
        row['weight'] = weights[row['id']]
    report['actions'] = actions
    report['to_come'] = [
        {'id': a.id, 'title': a.title, 'kind': a.get_kind_display(), 'date': a.assessment_date,
         'subject_id': a.subject_id, 'weight': float(a.weight), 'max_score': float(a.max_score)}
        for a in exams
    ]
    return report
