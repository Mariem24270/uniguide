"""
Diagnostic pédagogique fondé sur des règles (cahier des charges §4.3, UC05, §7.3).

Toutes les notes sont ramenées sur 20. Les règles sont volontairement simples et
explicables : l'étudiant voit pourquoi une matière est prioritaire. Quand il n'y a
pas assez de notes, le diagnostic le dit au lieu d'inventer une conclusion.
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import timedelta

from django.utils import timezone

from academics.models import Subject
from assessments.models import Assessment, Grade

PRIORITY_BELOW = 10.0       # moyenne < 10 : matière prioritaire
WATCH_BELOW = 12.0          # moyenne < 12 : à surveiller
TREND_THRESHOLD = 1.0       # écart (sur 20) pour parler de progression ou de baisse
MIN_GRADES_GLOBAL = 3       # en dessous, le diagnostic global n'est pas fiable
UPCOMING_DAYS = 14

RULES = [
    {'label': 'Prioritaire', 'rule': f'moyenne inférieure à {PRIORITY_BELOW:g}/20'},
    {'label': 'À surveiller', 'rule': f'moyenne entre {PRIORITY_BELOW:g} et {WATCH_BELOW:g}/20'},
    {'label': 'Solide', 'rule': f'moyenne d’au moins {WATCH_BELOW:g}/20'},
    {'label': 'Tendance', 'rule': f'dernière note comparée aux précédentes (écart de plus de {TREND_THRESHOLD:g} point)'},
    {'label': 'Fiabilité', 'rule': '1 note : faible · 2 notes : moyenne · 3 notes ou plus : bonne'},
    {'label': 'Données suffisantes', 'rule': f'au moins {MIN_GRADES_GLOBAL} notes au total'},
]


def on_20(score, max_score):
    return float(score) / float(max_score) * 20


def weighted_mean(pairs):
    """pairs : [(valeur, poids)]"""
    total = sum(w for _, w in pairs)
    return sum(v * w for v, w in pairs) / total if total else None


def fr(value, digits=1):
    """12.5 -> « 12,5 » ; 8.0 -> « 8 »."""
    text = f'{float(value):.{digits}f}'.rstrip('0').rstrip('.')
    return text.replace('.', ',')


def r1(value):
    return None if value is None else round(value, 2)


@dataclass
class _Entry:
    grade: Grade
    value: float
    weight: float


def _status(avg):
    if avg is None:
        return 'no_data'
    if avg < PRIORITY_BELOW:
        return 'priority'
    if avg < WATCH_BELOW:
        return 'watch'
    return 'strong'


def _trend(entries):
    if len(entries) < 2:
        return None
    previous = sum(e.value for e in entries[:-1]) / (len(entries) - 1)
    delta = entries[-1].value - previous
    if delta > TREND_THRESHOLD:
        return 'up'
    if delta < -TREND_THRESHOLD:
        return 'down'
    return 'stable'


def _confidence(count):
    return {0: None, 1: 'low', 2: 'medium'}.get(count, 'high')


def _analyse_subject(subject, entries, upcoming):
    avg = weighted_mean([(e.value, e.weight) for e in entries])
    status = _status(avg)
    trend = _trend(entries)

    chapters = defaultdict(list)
    for e in entries:
        chapter = e.grade.assessment.chapter
        if chapter:
            chapters[chapter].append(e)
    chapter_rows = sorted(
        (
            {
                'id': ch.id,
                'title': ch.title,
                'order': ch.order_number,
                'average': r1(weighted_mean([(e.value, e.weight) for e in es])),
                'grades_count': len(es),
            }
            for ch, es in chapters.items()
        ),
        key=lambda c: c['order'],
    )
    for c in chapter_rows:
        c['status'] = _status(c['average'])
    weak = [c for c in chapter_rows if c['status'] == 'priority']

    factors, advice = [], []
    if status == 'no_data':
        factors.append('Aucune note pour l’instant : pas de diagnostic possible sur cette matière.')
    else:
        factors.append(f'Moyenne de {fr(avg)}/20 sur {len(entries)} note{"s" if len(entries) > 1 else ""}.')
        if len(entries) == 1:
            factors.append('Une seule note : ce diagnostic reste indicatif.')
        if trend == 'down':
            factors.append('Ta dernière note est en baisse par rapport aux précédentes.')
        elif trend == 'up':
            factors.append('Ta dernière note est en progression : continue ainsi.')
        for c in weak:
            factors.append(f'Chapitre fragile : « {c["title"]} » ({fr(c["average"])}/20).')
        if float(subject.coefficient) >= 3 and status != 'strong':
            factors.append(f'Coefficient élevé ({fr(subject.coefficient)}) : fort impact sur ta moyenne générale.')

    if upcoming:
        nxt = upcoming[0]
        days = (nxt.assessment_date - timezone.localdate()).days
        when = 'aujourd’hui' if days == 0 else f'dans {days} jour{"s" if days > 1 else ""}'
        factors.append(f'{nxt.title} {when}.')

    if status == 'priority':
        advice.append('Reprends les chapitres fragiles avant d’aborder de nouvelles notions.')
        advice.append('Prévois au moins trois séances de révision cette semaine.')
    elif status == 'watch':
        advice.append('Consolide avec des exercices réguliers pour passer au-dessus de 12.')
    elif status == 'strong':
        advice.append('Entretiens tes acquis avec une révision légère par semaine.')
    else:
        advice.append('Consulte les cours publiés pour prendre de l’avance.')
    for c in weak[:2]:
        advice.append(f'Relis le chapitre « {c["title"]} » et refais les exercices associés.')

    # Score de priorité : plus il est élevé, plus la matière doit passer en premier.
    priority_score = 0.0
    if avg is not None:
        priority_score = max(0.0, WATCH_BELOW - avg) * float(subject.coefficient)
        if trend == 'down':
            priority_score += 2
        if upcoming and status != 'strong':
            priority_score += 1.5

    return {
        'id': subject.id,
        'name': subject.name,
        'coefficient': float(subject.coefficient),
        'average': r1(avg),
        'status': status,
        'trend': trend,
        'grades_count': len(entries),
        'confidence': _confidence(len(entries)),
        'chapters': chapter_rows,
        'factors': factors,
        'recommendations': advice,
        'upcoming': [
            {'id': a.id, 'title': a.title, 'date': a.assessment_date, 'kind': a.get_kind_display()} for a in upcoming
        ],
        'priority_score': round(priority_score, 2),
    }


def diagnose(student):
    subjects = list(Subject.objects.filter(semester_id=student.semester_id).order_by('name'))
    grades = (
        Grade.objects.filter(student=student, assessment__subject__in=subjects)
        .select_related('assessment', 'assessment__chapter')
        .order_by('assessment__assessment_date', 'id')
    )
    by_subject = defaultdict(list)
    for g in grades:
        a = g.assessment
        by_subject[a.subject_id].append(_Entry(g, on_20(g.score, a.max_score), float(a.weight)))

    today = timezone.localdate()
    upcoming_qs = (
        Assessment.objects.filter(
            subject__in=subjects, assessment_date__gte=today,
            assessment_date__lte=today + timedelta(days=UPCOMING_DAYS),
        )
        .exclude(grades__student=student)
        .order_by('assessment_date')
    )
    upcoming = defaultdict(list)
    for a in upcoming_qs:
        upcoming[a.subject_id].append(a)

    rows = [_analyse_subject(s, by_subject[s.id], upcoming[s.id]) for s in subjects]
    graded = [r for r in rows if r['average'] is not None]
    total_grades = sum(r['grades_count'] for r in rows)
    general = weighted_mean([(r['average'], r['coefficient']) for r in graded])
    sufficient = total_grades >= MIN_GRADES_GLOBAL

    priorities = sorted(
        (r for r in rows if r['status'] in ('priority', 'watch')),
        key=lambda r: r['priority_score'], reverse=True,
    )

    if not subjects:
        message = 'Aucune matière n’est encore rattachée à ton semestre.'
    elif not sufficient:
        message = (
            f'Données insuffisantes : {total_grades} note{"s" if total_grades > 1 else ""} '
            f'sur les {MIN_GRADES_GLOBAL} nécessaires. Nous préférons ne pas tirer de conclusion trompeuse.'
        )
    elif priorities:
        names = ', '.join(r['name'] for r in priorities[:2])
        message = f'Concentre-toi d’abord sur : {names}.'
    else:
        message = 'Tes résultats sont solides dans toutes les matières évaluées.'

    return {
        'generated_at': timezone.now(),
        'data_sufficient': sufficient,
        'message': message,
        'general_average': r1(general) if sufficient else None,
        'provisional_average': r1(general),
        'total_grades': total_grades,
        'subjects_evaluated': len(graded),
        'subjects_total': len(subjects),
        'priorities': [r['id'] for r in priorities] if sufficient else [],
        'subjects': rows,
        'rules': RULES,
    }
