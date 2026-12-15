"""
Génération d'un QCM à partir des PDF d'un cours, avec Claude (API Anthropic).

Les PDF sont envoyés tels quels (blocs « document ») : Claude lit le texte, les tableaux
et les figures, sans extraction locale. La réponse est contrainte par un schéma JSON
(structured outputs) puis revalidée ici avant d'être enregistrée.
"""

import base64
import importlib.util
import json

from django.conf import settings

MAX_DOCUMENTS = 6
MAX_TOTAL_BYTES = 24 * 1024 * 1024  # la requête complète est limitée à 32 Mo

DIFFICULTY_HINTS = {
    'easy': 'facile : définitions, vocabulaire et notions essentielles, formulées simplement',
    'medium': 'intermédiaire : compréhension et application directe des notions',
    'hard': 'difficile : raisonnement, cas pratiques, pièges fréquents et liens entre notions',
}

SYSTEM_PROMPT = """Tu es un enseignant universitaire qui rédige des QCM d'entraînement en français.
Tu t'appuies uniquement sur les documents de cours fournis : chaque question, chaque bonne réponse et \
chaque explication doivent pouvoir être vérifiées dans ces documents. N'invente pas de notion absente du cours.

Pour chaque question :
- exactement 4 propositions, une seule correcte, plausibles et de longueur comparable ;
- pas de « toutes les réponses » ni « aucune des réponses » ;
- varie la position de la bonne réponse ;
- l'explication (2 à 3 phrases) dit pourquoi la bonne réponse est correcte et corrige l'erreur la plus probable ;
- « notion » nomme en quelques mots la partie du cours évaluée.
Couvre l'ensemble des documents plutôt qu'une seule section, sans répéter deux fois la même idée."""

SCHEMA = {
    'type': 'object',
    'properties': {
        'title': {'type': 'string'},
        'questions': {
            'type': 'array',
            'items': {
                'type': 'object',
                'properties': {
                    'question': {'type': 'string'},
                    'choices': {'type': 'array', 'items': {'type': 'string'}},
                    'answer': {'type': 'integer'},
                    'explanation': {'type': 'string'},
                    'notion': {'type': 'string'},
                },
                'required': ['question', 'choices', 'answer', 'explanation', 'notion'],
                'additionalProperties': False,
            },
        },
    },
    'required': ['title', 'questions'],
    'additionalProperties': False,
}


class GenerationError(Exception):
    """Erreur affichable telle quelle à l'utilisateur."""

    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


def is_configured():
    return bool(settings.ANTHROPIC_API_KEY) and importlib.util.find_spec('anthropic') is not None


def pick_documents(documents):
    """Garde les documents dans les limites de l'API ; renvoie (gardés, ignorés)."""
    kept, skipped, total = [], [], 0
    for doc in documents:
        try:
            size = doc.file.size
        except (FileNotFoundError, OSError):
            skipped.append(doc)
            continue
        if len(kept) >= MAX_DOCUMENTS or total + size > MAX_TOTAL_BYTES:
            skipped.append(doc)
            continue
        kept.append(doc)
        total += size
    return kept, skipped


def _document_block(doc):
    with doc.file.open('rb') as fh:
        data = base64.standard_b64encode(fh.read()).decode('ascii')
    return {
        'type': 'document',
        'source': {'type': 'base64', 'media_type': 'application/pdf', 'data': data},
        'title': doc.title[:200],
    }


def _clean(raw, count):
    """Revalide la sortie du modèle : on ne garde que des questions complètes et cohérentes."""
    questions = []
    for item in raw.get('questions', []):
        choices = [str(c).strip() for c in item.get('choices', []) if str(c).strip()]
        answer = item.get('answer')
        question = str(item.get('question', '')).strip()
        if not question or len(choices) != 4 or len(set(choices)) != 4:
            continue
        if not isinstance(answer, int) or not 0 <= answer < 4:
            continue
        questions.append({
            'question': question,
            'choices': choices,
            'answer': answer,
            'explanation': str(item.get('explanation', '')).strip(),
            'notion': str(item.get('notion', '')).strip()[:80],
        })
    return questions[:count]


def generate(*, course, chapter, documents, difficulty, count):
    """Appelle Claude et renvoie {'title', 'questions', 'model'}. Lève GenerationError."""
    if not is_configured():
        raise GenerationError(
            'Le générateur de QCM n’est pas encore configuré sur ce serveur (clé API Anthropic manquante).', 503)

    import anthropic

    scope = f'le chapitre « {chapter.title} » du cours' if chapter else 'le cours'
    context = [f'Matière : {course.subject.name}', f'Cours : {course.title}']
    if course.description:
        context.append(f'Description du cours : {course.description}')
    if chapter:
        context.append(f'Chapitre {chapter.order_number} : {chapter.title}')
        if chapter.summary:
            context.append(f'Résumé du chapitre : {chapter.summary}')
    instructions = (
        '\n'.join(context)
        + f'\n\nRédige un QCM de {count} questions sur {scope}, à partir des documents ci-dessus. '
        f'Niveau {DIFFICULTY_HINTS[difficulty]}. '
        'Donne un titre court au QCM. Pour « answer », indique l’indice (0 à 3) de la bonne proposition.'
    )
    content = [_document_block(doc) for doc in documents]
    content.append({'type': 'text', 'text': instructions})

    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    try:
        response = client.beta.messages.create(
            model=settings.QUIZ_MODEL,
            max_tokens=16000,
            system=SYSTEM_PROMPT,
            messages=[{'role': 'user', 'content': content}],
            output_config={'effort': 'medium', 'format': {'type': 'json_schema', 'schema': SCHEMA}},
            # En cas de refus par les filtres de sécurité, l'API relance sur un modèle de repli.
            betas=['server-side-fallback-2026-07-01'],
            fallbacks='default',
        )
    except anthropic.AuthenticationError as exc:
        raise GenerationError('La clé API du générateur est invalide : contactez l’administrateur.', 503) from exc
    except anthropic.RateLimitError as exc:
        raise GenerationError('Le générateur est très sollicité. Réessaie dans une minute.', 503) from exc
    except anthropic.BadRequestError as exc:
        raise GenerationError(
            'Les documents de ce cours n’ont pas pu être lus (PDF trop volumineux ou illisible). '
            'Essaie avec un seul chapitre.', 422) from exc
    except anthropic.APIStatusError as exc:
        raise GenerationError('Le générateur est momentanément indisponible. Réessaie plus tard.') from exc
    except anthropic.APIConnectionError as exc:
        raise GenerationError('Impossible de joindre le générateur (connexion réseau).') from exc

    if response.stop_reason == 'refusal':
        raise GenerationError('Le générateur n’a pas pu traiter ce contenu.', 422)
    if response.stop_reason == 'max_tokens':
        raise GenerationError('Le QCM demandé est trop long : réduis le nombre de questions.', 422)
    text = next((b.text for b in response.content if b.type == 'text'), '')
    try:
        raw = json.loads(text)
    except json.JSONDecodeError as exc:
        raise GenerationError('Le générateur a renvoyé une réponse inattendue. Réessaie.') from exc

    questions = _clean(raw, count)
    if not questions:
        raise GenerationError('Aucune question exploitable n’a été produite. Réessaie.')
    title = str(raw.get('title', '')).strip()[:200] or f'QCM — {chapter.title if chapter else course.title}'
    return {'title': title, 'questions': questions, 'model': response.model}
