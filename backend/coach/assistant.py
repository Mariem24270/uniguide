"""
Assistant de cours : Claude répond aux questions de l'étudiant à partir des PDF du cours choisi.

Les documents sont placés au début de la conversation avec un point de cache (prompt caching) :
d'une question à l'autre, seuls les nouveaux messages sont facturés au plein tarif.
"""

from django.conf import settings

from quizzes.generator import GenerationError, _document_block, is_configured

HISTORY_LIMIT = 20  # derniers messages renvoyés au modèle

SYSTEM_PROMPT = """Tu es le tuteur de cours d'un étudiant sur UniGuide. Tu réponds en français, avec bienveillance.

Appuie-toi d'abord sur les documents du cours fournis :
- quand ta réponse vient du cours, indique de quel document ou chapitre elle provient ;
- si la question dépasse le cours, dis-le clairement, puis donne une explication générale prudente ;
- ne fabrique jamais de citation, de formule ou de référence absente des documents.

Ta pédagogie :
- explique simplement, étape par étape, avec un exemple concret quand c'est utile ;
- pour un exercice, guide le raisonnement (indices, méthode) avant de donner la solution complète,
  sauf si l'étudiant la demande explicitement après avoir essayé ;
- termine, quand c'est pertinent, par une courte question pour vérifier la compréhension.

Mise en forme : paragraphes courts, listes à puces avec « - », **gras** pour les notions clés,
`code` pour le code. Pas de tableaux ni de titres. Reste concis : 250 mots maximum sauf demande contraire."""


def reply(*, course, documents, history):
    """history : [(role, content), …] se terminant par la question de l'étudiant. Renvoie le texte."""
    if not is_configured():
        raise GenerationError(
            'L’assistant n’est pas encore configuré sur ce serveur (clé API Anthropic manquante).', 503)

    import anthropic

    context = f'Matière : {course.subject.name}\nCours : {course.title}'
    if course.description:
        context += f'\nDescription : {course.description}'
    doc_blocks = [_document_block(doc) for doc in documents]
    if doc_blocks:
        doc_blocks[-1]['cache_control'] = {'type': 'ephemeral'}
    intro = doc_blocks + [{'type': 'text', 'text': f'{context}\n\nVoici les documents de mon cours.'}]

    messages = [
        {'role': 'user', 'content': intro},
        {'role': 'assistant', 'content': 'Bien reçu. Pose-moi ta question sur ce cours.'},
    ]
    messages += [{'role': role, 'content': content} for role, content in history[-HISTORY_LIMIT:]]

    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    try:
        response = client.beta.messages.create(
            model=settings.QUIZ_MODEL,
            max_tokens=4000,
            system=SYSTEM_PROMPT,
            messages=messages,
            output_config={'effort': 'medium'},
            betas=['server-side-fallback-2026-07-01'],
            fallbacks='default',
        )
    except anthropic.AuthenticationError as exc:
        raise GenerationError('La clé API de l’assistant est invalide : contacte l’administrateur.', 503) from exc
    except anthropic.RateLimitError as exc:
        raise GenerationError('L’assistant est très sollicité. Réessaie dans une minute.', 503) from exc
    except anthropic.BadRequestError as exc:
        raise GenerationError('Les documents de ce cours n’ont pas pu être lus par l’assistant.', 422) from exc
    except anthropic.APIStatusError as exc:
        raise GenerationError('L’assistant est momentanément indisponible. Réessaie plus tard.') from exc
    except anthropic.APIConnectionError as exc:
        raise GenerationError('Impossible de joindre l’assistant (connexion réseau).') from exc

    if response.stop_reason == 'refusal':
        raise GenerationError('L’assistant ne peut pas répondre à cette demande.', 422)
    text = '\n\n'.join(b.text for b in response.content if b.type == 'text').strip()
    if not text:
        raise GenerationError('L’assistant n’a pas produit de réponse. Réessaie.')
    return text
