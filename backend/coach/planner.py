"""
Emploi du temps de révision sur 7 jours, fondé sur des règles explicables (pas d'IA) :

- les séances se placent dans les disponibilités de l'étudiant (heure et durée, jour par jour) ;
- chaque matière reçoit un poids = coefficient × besoin (moyenne ou chapitre faible → besoin fort) ;
- une évaluation proche augmente fortement ce poids, jusqu'à la veille (« préparer l'évaluation ») ;
- dans une matière, les chapitres fragiles passent d'abord ; on alterne « revoir » et « s'entraîner (QCM) » ;
- on évite deux séances de la même matière le même jour, sauf veille d'évaluation.

Le planning se recalcule chaque jour, et dès qu'une note ou une évaluation change. Les séances faites
ou déplacées par l'étudiant ne bougent jamais. Chaque séance porte une phrase « pourquoi ».
"""

import hashlib
from datetime import datetime, timedelta

from django.db import transaction
from django.utils import timezone

from assessments.models import Assessment, Grade
from courses.models import Chapter
from student.diagnosis import diagnose, fr
from student.insights import chapter_map, main_courses

from .models import StudyPreference, StudySession

HORIZON_DAYS = 7
SESSION_MINUTES = 45
BREAK_MINUTES = 10
EXAM_WINDOW = 21
RECENT_DAYS = 14
WEAKNESS = {'priority': 0, 'watch': 1, 'no_data': 2, 'strong': 3}


def preference_for(student):
    pref, _ = StudyPreference.objects.get_or_create(student=student)
    return pref


def to_minutes(value):
    """'18:30' ou time(18, 30) → 1110."""
    if isinstance(value, str):
        hours, minutes = value.split(':')[:2]
        return int(hours) * 60 + int(minutes)
    return value.hour * 60 + value.minute


def day_slots(day):
    """Heures de début (en minutes) des séances d'une journée de disponibilité."""
    start = to_minutes(day['start'])
    return [start + i * (SESSION_MINUTES + BREAK_MINUTES) for i in range(day['minutes'] // SESSION_MINUTES)]


def overlaps(start, session, minutes=SESSION_MINUTES):
    other = to_minutes(session.start)
    return start < other + session.minutes and other < start + minutes


def signature(student):
    """Change dès que le planning doit être recalculé : nouveau jour, note, évaluation ou chapitre."""
    semester = student.semester_id
    data = [
        timezone.localdate().isoformat(), semester,
        list(Assessment.objects.filter(subject__semester=semester).order_by('id')
             .values_list('id', 'assessment_date', 'chapter_id')),
        list(Grade.objects.filter(student=student).order_by('id').values_list('id', 'score')),
        list(Chapter.objects.filter(course__subject__semester=semester, course__is_published=True)
             .order_by('id').values_list('id', flat=True)),
    ]
    return hashlib.sha256(repr(data).encode()).hexdigest()


def refresh_plan(student):
    """Recalcule le planning seulement si les données ont changé depuis la dernière fois."""
    if preference_for(student).signature != signature(student):
        build_plan(student)


def _need(average, chapters):
    """Besoin de révision d'une matière (0,3 à 1,2) : sa moyenne, ou son chapitre le plus fragile."""
    def need(value):
        return max(0.3, min(1.2, (16 - value) / 8))
    weakest = min((c['value'] for c in chapters if c['status'] in ('priority', 'watch')), default=None)
    base = 0.6 if average is None else need(average)
    return base if weakest is None else max(base, need(weakest) * 0.8)


def _why(row, exam, chapter):
    weak = chapter and chapter['status'] in ('priority', 'watch')
    level = ''
    if weak:
        level = f'{fr(chapter["value"])}/20' if chapter['source'] == 'grade' else f'{chapter["quiz"]["last"]} % au QCM'
    if exam:
        # Une date, pas « dans 3 jours » : la phrase reste vraie si la séance est déplacée.
        return f'« {exam.title} » le {exam.assessment_date:%d/%m}' + (f', chapitre fragile ({level})' if weak else '')
    if weak:
        return f'Chapitre fragile : {level}'
    if row['status'] == 'priority':
        return f'Moyenne de {fr(row["average"])}/20 : matière prioritaire'
    if row['status'] == 'watch':
        return f'Moyenne de {fr(row["average"])}/20 : à consolider'
    if row['average'] is None:
        return 'Pas encore de note : prendre de l’avance'
    return 'Entretenir une matière solide'


@transaction.atomic
def build_plan(student):
    """(Re)construit les séances libres (ni faites, ni déplacées) à partir d'aujourd'hui."""
    today = timezone.localdate()
    pref = preference_for(student)
    report = diagnose(student)
    rows = {r['id']: r for r in report['subjects']}
    upcoming = StudySession.objects.filter(student=student, date__gte=today)
    upcoming.filter(done=False, pinned=False).delete()
    StudyPreference.objects.filter(pk=pref.pk).update(signature=signature(student))

    exams = {}
    for a in (Assessment.objects.filter(subject_id__in=rows, assessment_date__gte=today,
                                        assessment_date__lte=today + timedelta(days=EXAM_WINDOW))
              .exclude(grades__student=student).order_by('assessment_date')):
        exams.setdefault(a.subject_id, a)
    courses = main_courses(list(rows))
    # Sans cours publié ni évaluation, il n'y a rien à réviser dans la matière.
    rows = {sid: r for sid, r in rows.items() if sid in courses or sid in exams}

    # Continuité : ce qui vient d'être fait compte dans la rotation, et un cours revu appelle son QCM.
    used = {sid: 0.0 for sid in rows}
    last = {}
    recent = set()
    for s in StudySession.objects.filter(student=student, done=True, date__gte=today - timedelta(days=RECENT_DAYS)):
        last[s.subject_id] = s
        recent.add(s.chapter_id)
        if s.date >= today - timedelta(days=3) and s.subject_id in used:
            used[s.subject_id] += 0.5
    chapters = {}
    for sid, items in chapter_map(student, report).items():
        def rank(c, sid=sid):
            prev = last.get(sid)
            to_practise = prev and prev.kind == StudySession.Kind.REVIEW and prev.chapter_id == c['id']
            return (not to_practise, c['id'] in recent, WEAKNESS[c['status']],
                    c['value'] if c['status'] != 'no_data' else 0)
        chapters[sid] = sorted(items, key=rank)
    last_kind = {sid: s.kind for sid, s in last.items()}
    cursor = {sid: 0 for sid in rows}

    kept = {}
    for s in upcoming:  # séances faites ou déplacées : elles restent à leur place
        kept.setdefault(s.date, []).append(s)

    sessions = []
    for offset in range(HORIZON_DAYS):
        day = today + timedelta(days=offset)
        fixed = kept.get(day, [])
        slots = day_slots(pref.week[day.weekday()])
        room = max(0, len(slots) - len(fixed))
        slots = [t for t in slots if not any(overlaps(t, s) for s in fixed)][:room]
        taken = [s.subject_id for s in fixed]
        for s in fixed:
            if s.subject_id in used:
                used[s.subject_id] += 1
        for order, start in enumerate(slots):
            best, best_score = None, None
            for sid, row in rows.items():
                exam = exams.get(sid)
                days_left = (exam.assessment_date - day).days if exam else None
                score = row['coefficient'] * _need(row['average'], chapters[sid]) - used[sid] * 0.9
                if exam and days_left >= 0:
                    score += 6 / (days_left + 1)
                if sid in taken and days_left != 1:
                    score -= 100
                if best_score is None or score > best_score:
                    best, best_score = sid, score
            if best is None:
                break
            exam = exams.get(best)
            if exam and exam.assessment_date < day:
                exam = None  # évaluation passée : la matière redevient « normale »
            days_left = (exam.assessment_date - day).days if exam else None
            course = courses.get(best)
            can_practise = bool(course and course.docs)  # un QCM se construit à partir d'un PDF
            again = best in taken
            if exam and days_left <= 2 and not again:
                kind = StudySession.Kind.EXAM
            elif can_practise and (again or last_kind.get(best) == StudySession.Kind.REVIEW):
                kind = StudySession.Kind.PRACTICE
            else:
                kind = StudySession.Kind.REVIEW

            items = chapters[best]
            chapter = None
            if exam and exam.chapter_id and days_left <= 7:
                chapter = next((c for c in items if c['id'] == exam.chapter_id), None)
            elif items and kind == StudySession.Kind.EXAM:
                chapter = items[0] if items[0]['status'] in ('priority', 'watch') else None
            elif items:
                chapter = items[cursor[best] % len(items)]
                if kind == StudySession.Kind.PRACTICE or not can_practise:
                    cursor[best] += 1  # chapitre revu puis pratiqué → on passe au suivant
            sessions.append(StudySession(
                student=student, date=day, subject_id=best, order=order, minutes=SESSION_MINUTES,
                start=(datetime.min + timedelta(minutes=start)).time(),
                course_id=chapter['course']['id'] if chapter else course.id if course else None,
                chapter_id=chapter['id'] if chapter else None,
                kind=kind, reason=_why(rows[best], exam, chapter)[:200],
            ))
            last_kind[best] = kind
            used[best] += 1
            taken.append(best)
    StudySession.objects.bulk_create(sessions)
    return sessions
