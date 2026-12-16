"""
Lancement de la génération IA en tâche de fond : la requête HTTP répond tout de suite (202)
et le navigateur suit l'avancement. Un petit modèle local peut mettre plusieurs minutes.
"""

import logging
import threading

from django.conf import settings
from django.db import close_old_connections, transaction
from django.utils import timezone

from .ai import generate_questions, provider_status
from .generator import GenerationError
from .models import Quiz

log = logging.getLogger(__name__)


def run_generation(quiz_id, document_ids):
    from courses.models import CourseDocument

    quiz = Quiz.objects.select_related('course__subject', 'chapter').get(pk=quiz_id)
    documents = list(CourseDocument.objects.filter(pk__in=document_ids).order_by('chapter__order_number', 'id'))

    def progress(questions):
        Quiz.objects.filter(pk=quiz.pk).update(questions=questions, updated_at=timezone.now())

    try:
        questions, warning = generate_questions(
            course=quiz.course, chapter=quiz.chapter, documents=documents, difficulty=quiz.difficulty,
            kind=quiz.kind, count=quiz.requested, on_progress=progress)
    except GenerationError as exc:
        provider_status(refresh=True)
        Quiz.objects.filter(pk=quiz.pk).update(status=Quiz.Status.FAILED, error=str(exc), updated_at=timezone.now())
        return
    except Exception:  # erreur inattendue : on la journalise et on l'affiche proprement
        log.exception('Échec de génération du QCM %s', quiz_id)
        Quiz.objects.filter(pk=quiz.pk).update(
            status=Quiz.Status.FAILED, error='Une erreur inattendue a interrompu la génération. Réessaie.',
            updated_at=timezone.now())
        return
    Quiz.objects.filter(pk=quiz.pk).update(status=Quiz.Status.READY, questions=questions, warning=warning,
                                           updated_at=timezone.now())


def _run_in_thread(quiz_id, document_ids):
    # Un thread a sa propre connexion à la base : on la libère proprement avant et après.
    close_old_connections()
    try:
        run_generation(quiz_id, document_ids)
    finally:
        close_old_connections()


def start_generation(quiz, documents):
    ids = [d.id for d in documents]
    if not settings.QUIZ_ASYNC:
        run_generation(quiz.id, ids)
        return
    transaction.on_commit(
        lambda: threading.Thread(target=_run_in_thread, args=(quiz.id, ids), daemon=True, name=f'quiz-{quiz.id}').start())
