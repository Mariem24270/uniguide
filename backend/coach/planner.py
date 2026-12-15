"""
Planning de révision sur 7 jours, fondé sur des règles explicables (pas d'IA) :

- chaque matière reçoit un poids = coefficient × besoin (moyenne faible → besoin fort) ;
- une évaluation proche augmente fortement ce poids, jusqu'à la veille (« préparer l'évaluation ») ;
- les séances alternent « revoir le cours » et « s'entraîner (QCM) », chapitre après chapitre ;
- on évite deux séances de la même matière le même jour, sauf veille d'évaluation.

Chaque séance porte une phrase « pourquoi » pour que l'étudiant comprenne le choix.
"""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from assessments.models import Assessment
from courses.models import Chapter, Course
from student.diagnosis import diagnose, fr

from .models import StudyPreference, StudySession

HORIZON_DAYS = 7
SESSION_MINUTES = 45
EXAM_WINDOW = 21


def preference_for(student):
    pref, _ = StudyPreference.objects.get_or_create(student=student)
    return pref


def _need(row):
    """Besoin de révision d'une matière (0,3 à 1,2) selon sa moyenne."""
    if row['average'] is None:
        return 0.6
    return max(0.3, min(1.2, (16 - row['average']) / 8))


def _chapter_cycle(subject_ids, student):
    """Chapitres des cours publiés, par matière, dans l'ordre du cours."""
    chapters = {sid: [] for sid in subject_ids}
    rows = (
        Chapter.objects.filter(course__subject_id__in=subject_ids, course__is_published=True)
        .select_related('course').order_by('course__publication_date', 'order_number')
    )
    for ch in rows:
        chapters[ch.course.subject_id].append(ch)
    courses = {}
    for c in Course.objects.filter(subject_id__in=subject_ids, is_published=True).order_by('-publication_date'):
        courses.setdefault(c.subject_id, c)
    # On reprend après le dernier chapitre déjà révisé.
    done = set(StudySession.objects.filter(student=student, done=True, chapter__isnull=False)
               .values_list('chapter_id', flat=True))
    for sid, items in chapters.items():
        pending = [ch for ch in items if ch.id not in done]
        chapters[sid] = pending + [ch for ch in items if ch.id in done]
    return chapters, courses


@transaction.atomic
def build_plan(student, start=None):
    """(Re)construit les séances non faites à partir d'aujourd'hui. Renvoie la liste des séances."""
    today = start or timezone.localdate()
    pref = preference_for(student)
    report = diagnose(student)
    rows = {r['id']: r for r in report['subjects']}
    if not rows:
        StudySession.objects.filter(student=student, date__gte=today, done=False).delete()
        return []

    exams = {}
    for a in (Assessment.objects.filter(subject_id__in=rows, assessment_date__gte=today,
                                        assessment_date__lte=today + timedelta(days=EXAM_WINDOW))
              .exclude(grades__student=student).order_by('assessment_date')):
        exams.setdefault(a.subject_id, a)

    chapters, courses = _chapter_cycle(list(rows), student)
    cursor = {sid: 0 for sid in rows}
    last_kind = {}
    used = {sid: 0.0 for sid in rows}

    StudySession.objects.filter(student=student, date__gte=today, done=False).delete()
    already = {}
    for s in StudySession.objects.filter(student=student, date__gte=today, done=True):
        already.setdefault(s.date, []).append(s)

    slots_per_day = max(1, round(pref.minutes_per_day / SESSION_MINUTES))
    sessions = []
    for offset in range(HORIZON_DAYS):
        day = today + timedelta(days=offset)
        if pref.rest_day is not None and day.weekday() == pref.rest_day:
            continue
        done_today = already.get(day, [])
        taken = {s.subject_id for s in done_today}
        for slot in range(len(done_today), slots_per_day):
            best, best_score, why = None, -1, ''
            for sid, row in rows.items():
                exam = exams.get(sid)
                if exam and exam.assessment_date < day:
                    exam = None  # évaluation passée : la matière redevient « normale »
                score = row['coefficient'] * _need(row)
                reason = ''
                if exam:
                    days_left = (exam.assessment_date - day).days
                    score += 6 / (days_left + 1)
                    reason = (f'« {exam.title} » {"demain" if days_left == 1 else "aujourd’hui" if days_left == 0 else f"dans {days_left} jours"}')
                elif row['status'] == 'priority':
                    reason = f'Moyenne de {fr(row["average"])}/20 : matière prioritaire'
                elif row['status'] == 'watch':
                    reason = f'Moyenne de {fr(row["average"])}/20 : à consolider'
                elif row['average'] is None:
                    reason = 'Pas encore de note : prendre de l’avance'
                else:
                    reason = 'Entretenir une matière solide'
                score -= used[sid] * 0.9  # rotation entre matières
                exam_eve = exam and (exam.assessment_date - day).days == 1
                if sid in taken and not exam_eve:
                    score -= 100
                if score > best_score:
                    best, best_score, why = sid, score, reason
            if best is None:
                break
            exam = exams.get(best)
            if exam and exam.assessment_date < day:
                exam = None
            exam_close = exam and 0 <= (exam.assessment_date - day).days <= 2
            second_today = best in {s.subject_id for s in sessions if s.date == day}
            if exam_close and not second_today:
                kind = StudySession.Kind.EXAM
            elif second_today or last_kind.get(best) == StudySession.Kind.REVIEW:
                kind = StudySession.Kind.PRACTICE  # 2e séance la veille d'une évaluation : s'entraîner
            else:
                kind = StudySession.Kind.REVIEW
            chapter = None
            subject_chapters = chapters.get(best) or []
            if exam and exam.chapter_id and (exam.assessment_date - day).days <= 7:
                chapter = exam.chapter  # l'évaluation porte sur ce chapitre : on le travaille en priorité
            elif subject_chapters and kind != StudySession.Kind.EXAM:
                chapter = subject_chapters[cursor[best] % len(subject_chapters)]
                if kind == StudySession.Kind.PRACTICE:
                    cursor[best] += 1  # chapitre revu puis pratiqué → on passe au suivant
            sessions.append(StudySession(
                student=student, date=day, subject_id=best,
                course=chapter.course if chapter else courses.get(best), chapter=chapter,
                kind=kind, minutes=SESSION_MINUTES, reason=why[:200], order=slot,
            ))
            last_kind[best] = kind
            used[best] += 1
            taken.add(best)
    StudySession.objects.bulk_create(sessions)
    return sessions
