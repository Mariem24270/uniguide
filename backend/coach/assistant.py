# """
# Assistant de cours : Claude répond aux questions de l'étudiant à partir des PDF du cours choisi.

# Les documents sont placés au début de la conversation avec un point de cache (prompt caching) :
# d'une question à l'autre, seuls les nouveaux messages sont facturés au plein tarif.
# """

# from django.conf import settings

# from quizzes.generator import GenerationError, _document_block, is_configured

# HISTORY_LIMIT = 20  # derniers messages renvoyés au modèle

# SYSTEM_PROMPT = """Tu es le tuteur de cours d'un étudiant sur UniGuide. Tu réponds en français, avec bienveillance.

# Appuie-toi d'abord sur les documents du cours fournis :
# - quand ta réponse vient du cours, indique de quel document ou chapitre elle provient ;
# - si la question dépasse le cours, dis-le clairement, puis donne une explication générale prudente ;
# - ne fabrique jamais de citation, de formule ou de référence absente des documents.

# Ta pédagogie :
# - explique simplement, étape par étape, avec un exemple concret quand c'est utile ;
# - pour un exercice, guide le raisonnement (indices, méthode) avant de donner la solution complète,
#   sauf si l'étudiant la demande explicitement après avoir essayé ;
# - termine, quand c'est pertinent, par une courte question pour vérifier la compréhension.

# Mise en forme : paragraphes courts, listes à puces avec « - », **gras** pour les notions clés,
# `code` pour le code. Pas de tableaux ni de titres. Reste concis : 250 mots maximum sauf demande contraire."""


# def reply(*, course, documents, history):
#     """history : [(role, content), …] se terminant par la question de l'étudiant. Renvoie le texte."""
#     if not is_configured():
#         raise GenerationError(
#             'L’assistant n’est pas encore configuré sur ce serveur (clé API Anthropic manquante).', 503)

#     import anthropic

#     context = f'Matière : {course.subject.name}\nCours : {course.title}'
#     if course.description:
#         context += f'\nDescription : {course.description}'
#     doc_blocks = [_document_block(doc) for doc in documents]
#     if doc_blocks:
#         doc_blocks[-1]['cache_control'] = {'type': 'ephemeral'}
#     intro = doc_blocks + [{'type': 'text', 'text': f'{context}\n\nVoici les documents de mon cours.'}]

#     messages = [
#         {'role': 'user', 'content': intro},
#         {'role': 'assistant', 'content': 'Bien reçu. Pose-moi ta question sur ce cours.'},
#     ]
#     messages += [{'role': role, 'content': content} for role, content in history[-HISTORY_LIMIT:]]

#     client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
#     try:
#         response = client.beta.messages.create(
#             model=settings.QUIZ_MODEL,
#             max_tokens=4000,
#             system=SYSTEM_PROMPT,
#             messages=messages,
#             output_config={'effort': 'medium'},
#             betas=['server-side-fallback-2026-07-01'],
#             fallbacks='default',
#         )
#     except anthropic.AuthenticationError as exc:
#         raise GenerationError('La clé API de l’assistant est invalide : contacte l’administrateur.', 503) from exc
#     except anthropic.RateLimitError as exc:
#         raise GenerationError('L’assistant est très sollicité. Réessaie dans une minute.', 503) from exc
#     except anthropic.BadRequestError as exc:
#         raise GenerationError('Les documents de ce cours n’ont pas pu être lus par l’assistant.', 422) from exc
#     except anthropic.APIStatusError as exc:
#         raise GenerationError('L’assistant est momentanément indisponible. Réessaie plus tard.') from exc
#     except anthropic.APIConnectionError as exc:
#         raise GenerationError('Impossible de joindre l’assistant (connexion réseau).') from exc

#     if response.stop_reason == 'refusal':
#         raise GenerationError('L’assistant ne peut pas répondre à cette demande.', 422)
#     text = '\n\n'.join(b.text for b in response.content if b.type == 'text').strip()
#     if not text:
#         raise GenerationError('L’assistant n’a pas produit de réponse. Réessaie.')
#     return text



"""
Assistant de cours : Ollama répond aux questions de l'étudiant
à partir des PDF du cours choisi.
"""

import requests
from django.conf import settings

from quizzes.generator import GenerationError
from quizzes.local import extract_text
from quizzes.ai import _ollama_headers, provider_status

HISTORY_LIMIT = 20
MAX_DOCUMENT_CHARS = 12000

SYSTEM_PROMPT = """Tu es le tuteur de cours d'un étudiant sur UniGuide.
Tu réponds en français, avec bienveillance.

Appuie-toi d'abord sur les documents du cours fournis :
- quand ta réponse vient du cours, indique le document ou le chapitre ;
- si la question dépasse le cours, dis-le clairement ;
- ne fabrique jamais de citation, de formule ou de référence absente des documents.

Ta pédagogie :
- explique simplement, étape par étape, avec un exemple concret quand c'est utile ;
- pour un exercice, guide le raisonnement avant de donner la solution complète,
  sauf si l'étudiant la demande explicitement après avoir essayé ;
- termine, quand c'est pertinent, par une courte question pour vérifier la compréhension.

Mise en forme : paragraphes courts, listes à puces avec « - »,
**gras** pour les notions clés, `code` pour le code.
Pas de tableaux ni de titres. Reste concis : 250 mots maximum sauf demande contraire.
"""


def reply(*, course, documents, history):
    """Envoie le cours et l'historique à Ollama, puis renvoie sa réponse."""

    status_info = provider_status(refresh=True)
    if not status_info['available']:
        raise GenerationError(
            status_info.get('reason') or "Le serveur Ollama n'est pas disponible.",
            503
        )

    context = f"Matière : {course.subject.name}\nCours : {course.title}"
    if course.description:
        context += f"\nDescription : {course.description}"

    # Extraction du texte des PDF
    document_texts = []
    for doc in documents:
        pages = extract_text(doc)
        content = "\n\n".join(
            f"[Page {i + 1}]\n{page}"
            for i, page in enumerate(pages) if page.strip()
        )
        if content:
            document_texts.append(
                f"Document : {doc.title}\n{content}"
            )

    documents_context = "\n\n".join(document_texts)

    if len(documents_context) > MAX_DOCUMENT_CHARS:
        documents_context = documents_context[:MAX_DOCUMENT_CHARS]
        documents_context += "\n\n[Fin du texte extrait : contenu tronqué.]"

    prompt = (
        f"{context}\n\n"
        f"DOCUMENTS DU COURS :\n{documents_context or 'Aucun texte PDF exploitable.'}"
    )

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": prompt},
        {"role": "assistant", "content": "Bien reçu. Pose-moi ta question sur ce cours."},
    ]

    messages.extend(
        {"role": role, "content": content}
        for role, content in history[-HISTORY_LIMIT:]
    )

    body = {
        "model": settings.OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "keep_alive": "15m",
        "options": {
            "temperature": 0.3,
            "num_ctx": settings.OLLAMA_NUM_CTX,
            "num_predict": 1500,
        },
    }

    try:
        response = requests.post(
            f"{settings.OLLAMA_BASE_URL}/api/chat",
            json=body,
            headers=_ollama_headers(),
            timeout=(5, settings.OLLAMA_TIMEOUT),
        )
        response.raise_for_status()

    except requests.Timeout as exc:
        raise GenerationError(
            "Le modèle IA met trop de temps à répondre. Réessaie.",
            504
        ) from exc

    except requests.RequestException as exc:
        raise GenerationError(
            "Impossible de joindre le serveur Ollama. Vérifie qu'il est démarré.",
            503
        ) from exc

    try:
        answer = response.json()["message"]["content"].strip()
    except (KeyError, ValueError, TypeError) as exc:
        raise GenerationError(
            "Le modèle Ollama a renvoyé une réponse illisible."
        ) from exc

    if not answer:
        raise GenerationError("L'assistant n'a pas produit de réponse.")

    return answer
