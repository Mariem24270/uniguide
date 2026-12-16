"""
Génération de QCM par un vrai modèle d'IA, à partir du contenu réel des cours.

Chaîne de traitement :
1. Extraction du texte des PDF du cours, page par page (pypdf), plus la description du cours et
   le résumé des chapitres rédigés par l'enseignant.
2. Découpage en extraits (QUIZ_CHUNK_CHARS) : chaque appel au modèle ne reçoit qu'un extrait,
   ce qui garde des réponses rapides sur un petit modèle local et couvre tout le cours.
3. Appel au modèle (Ollama : Qwen ou tout modèle open source ; ou Claude) avec une sortie
   JSON contrainte par schéma.
4. Validation stricte de chaque question : propositions, bonne(s) réponse(s), et surtout
   ancrage dans le cours : le passage cité doit se retrouver dans le texte de l'extrait,
   sinon la question est écartée (le modèle ne doit rien inventer).

Le fournisseur et le modèle se changent par variables d'environnement (voir config/settings.py).
"""

import ast
import copy
import json
import math
import random
import re
import time
import unicodedata

import requests
from django.conf import settings

from .generator import GenerationError
from .local import extract_text

DIFFICULTY_HINTS = {
    'easy': 'FACILE : définitions, vocabulaire et notions essentielles, formulées simplement.',
    'medium': 'MOYEN : compréhension et application directe des notions du cours.',
    'hard': 'DIFFICILE : raisonnement, cas pratiques, comparaisons entre notions et pièges fréquents.',
}

KIND_RULES = {
    'single': 'Chaque question a UNE SEULE bonne réponse : "correct" contient 1 texte et "wrong" contient 3 textes faux.',
    'multiple': ('Chaque question a PLUSIEURS bonnes réponses. L’énoncé est de la forme « Parmi les affirmations suivantes '
                 'sur <notion>, lesquelles sont vraies ? ». "correct" contient 2 ou 3 affirmations vraies, chacune sur un '
                 'fait DIFFÉRENT de l’extrait. "wrong" contient 2 affirmations fausses, obtenues en changeant un fait '
                 'précis de l’extrait (formule, rôle, condition).'),
}

SYSTEM_PROMPT = """Tu es un enseignant universitaire francophone qui rédige des QCM d'entraînement.
Règle absolue : tu t'appuies UNIQUEMENT sur l'extrait de cours fourni. Chaque question, chaque bonne réponse et \
chaque explication doivent pouvoir être vérifiées dans cet extrait. N'utilise aucune connaissance extérieure et \
n'invente aucune notion, formule ou exemple absent de l'extrait.

Pour chaque question :
- l'énoncé est clair, en français, et évalue la compréhension d'une notion (jamais « de quoi parle le cours ? ») ;
- les propositions sont plausibles, de longueur comparable, sans « toutes les réponses » ni « aucune des réponses » ;
- les mauvaises propositions sont des erreurs crédibles qu'un étudiant pourrait faire ;
- "explanation" (2 à 3 phrases) explique POURQUOI la bonne réponse est vraie : rappelle la règle ou la définition \
du cours, puis applique-la à la question. N'y parle pas des mauvaises réponses et ne cite aucune lettre ;
- "correct" donne le texte court de la ou des bonnes réponses, identique à la conclusion de "explanation" ;
- "wrong" donne des réponses réellement fausses, différentes de la bonne réponse ;
- "notion" nomme en quelques mots la partie du cours évaluée ;
- "page" est le numéro indiqué par le marqueur [page N] du passage utilisé ;
- "passage" recopie MOT POUR MOT une phrase de l'extrait qui justifie la bonne réponse.
Ne pose jamais deux fois la même question. Si l'extrait ne contient pas assez d'informations pour le nombre de \
questions demandé, rédige seulement celles qui sont possibles, mets "insufficient" à true et explique pourquoi dans "reason"."""

SCHEMA = {
    'type': 'object',
    'properties': {
        'insufficient': {'type': 'boolean'},
        'reason': {'type': 'string'},
        'questions': {
            'type': 'array',
            'items': {
                'type': 'object',
                'properties': {
                    # Le passage d'abord : le modèle cite le cours avant de rédiger la question.
                    'passage': {'type': 'string'},
                    'page': {'type': 'integer'},
                    'notion': {'type': 'string'},
                    'question': {'type': 'string'},
                    'explanation': {'type': 'string'},
                    # Texte des réponses, jamais d'indice : un petit modèle se trompe souvent de numéro.
                    'correct': {'type': 'array', 'items': {'type': 'string'}},
                    'wrong': {'type': 'array', 'items': {'type': 'string'}},
                },
                'required': ['passage', 'page', 'notion', 'question', 'explanation', 'correct', 'wrong'],
                'additionalProperties': False,
            },
        },
    },
    'required': ['insufficient', 'reason', 'questions'],
    'additionalProperties': False,
}

MIN_COURSE_CHARS = 250
TOKENS_PER_QUESTION = 450  # budget de sortie par question (une question complète en utilise ~250)


def bounded_schema(wanted, kind):
    """Schéma borné pour les modèles locaux : sans limites, un petit modèle peut écrire sans jamais s'arrêter."""
    schema = copy.deepcopy(SCHEMA)
    schema['properties']['reason']['maxLength'] = 200
    questions = schema['properties']['questions']
    # Au moins une question : sinon un petit modèle se déclare vite « insuffisant ». Les contrôles
    # d'ancrage et la contre-vérification décident ensuite si le cours suffit vraiment.
    questions.update(minItems=1, maxItems=wanted)
    props = questions['items']['properties']
    for field, limit in (('passage', 300), ('notion', 60), ('question', 250), ('explanation', 450)):
        props[field]['maxLength'] = limit
    single = kind == 'single'
    props['correct'].update(minItems=1 if single else 2, maxItems=1 if single else 3)
    props['wrong'].update(minItems=3 if single else 2, maxItems=3 if single else 2)
    for field in ('correct', 'wrong'):
        props[field]['items']['maxLength'] = 140
    return schema


def _parse_output(text):
    """JSON du modèle ; si la sortie a été coupée, récupère les questions déjà complètes."""
    try:
        raw = json.loads(text)
        return raw if isinstance(raw, dict) else {'questions': []}
    except ValueError:
        pass
    found, decoder = [], json.JSONDecoder()
    start = text.find('[', max(text.find('"questions"'), 0))
    pos = text.find('{', start) if start >= 0 else -1
    while pos >= 0:
        try:
            item, end = decoder.raw_decode(text, pos)
        except ValueError:
            break
        found.append(item)
        pos = text.find('{', end)
    return {'questions': found}


# ----------------------------------------------------------------------------- Fournisseur

_status_cache = {'at': 0.0, 'value': None}


def provider_status(refresh=False):
    """État du modèle configuré : {'available', 'provider', 'model', 'label', 'reason'} (mis en cache 20 s)."""
    if not refresh and _status_cache['value'] and time.monotonic() - _status_cache['at'] < 20:
        return _status_cache['value']
    provider = settings.QUIZ_AI_PROVIDER
    if provider == 'anthropic':
        from .generator import is_configured
        ok = is_configured()
        value = {'available': ok, 'provider': 'anthropic', 'model': settings.QUIZ_MODEL,
                 'label': f'Claude ({settings.QUIZ_MODEL})',
                 'reason': '' if ok else 'Clé ANTHROPIC_API_KEY absente du fichier backend/.env.'}
    else:
        model = settings.OLLAMA_MODEL
        value = {'available': False, 'provider': 'ollama', 'model': model, 'label': f'{model} via Ollama', 'reason': ''}
        try:
            res = requests.get(f'{settings.OLLAMA_BASE_URL}/api/tags', headers=_ollama_headers(), timeout=2)
            res.raise_for_status()
            names = {m.get('name') for m in res.json().get('models', [])} | {m.get('model') for m in res.json().get('models', [])}
            if model in names or f'{model}:latest' in names:
                value['available'] = True
            else:
                value['reason'] = f'Le modèle « {model} » n’est pas installé sur le serveur Ollama (ollama pull {model}).'
        except (requests.RequestException, ValueError):
            value['reason'] = f'Le serveur d’IA Ollama ne répond pas ({settings.OLLAMA_BASE_URL}). Lancez « ollama serve ».'
    _status_cache.update(at=time.monotonic(), value=value)
    return value


def _ollama_headers():
    return {'Authorization': f'Bearer {settings.OLLAMA_API_KEY}'} if settings.OLLAMA_API_KEY else {}


def _call_ollama(system, prompt, schema, max_tokens, temperature=0.3):
    body = {
        'model': settings.OLLAMA_MODEL,
        'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': prompt}],
        'format': schema,  # sortie JSON contrainte par le schéma
        'stream': False,
        'keep_alive': '15m',
        'options': {'temperature': temperature, 'num_ctx': settings.OLLAMA_NUM_CTX, 'num_predict': max_tokens},
    }
    try:
        res = requests.post(f'{settings.OLLAMA_BASE_URL}/api/chat', json=body, headers=_ollama_headers(),
                            timeout=(5, settings.OLLAMA_TIMEOUT))
    except requests.Timeout as exc:
        raise GenerationError('Le modèle d’IA a mis trop de temps à répondre. Réessaie avec moins de questions '
                              'ou un seul chapitre.', 504) from exc
    except requests.RequestException as exc:
        raise GenerationError(f'Le serveur d’IA (Ollama) est injoignable à {settings.OLLAMA_BASE_URL}. '
                              'Il doit être démarré avec « ollama serve ».', 503) from exc
    if res.status_code == 404:
        raise GenerationError(f'Le modèle « {settings.OLLAMA_MODEL} » n’est pas installé sur le serveur d’IA '
                              f'(commande : ollama pull {settings.OLLAMA_MODEL}).', 503)
    if res.status_code >= 400:
        detail = ''
        try:
            detail = res.json().get('error', '')
        except ValueError:
            pass
        raise GenerationError(f'Le serveur d’IA a renvoyé une erreur. {detail}'.strip(), 502)
    try:
        return res.json()['message']['content']
    except (KeyError, ValueError, TypeError) as exc:
        raise GenerationError('Le modèle d’IA a renvoyé une réponse illisible. Réessaie.') from exc


def _call_anthropic(system, prompt):
    import anthropic

    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    try:
        response = client.beta.messages.create(
            model=settings.QUIZ_MODEL,
            max_tokens=16000,
            system=system,
            messages=[{'role': 'user', 'content': prompt}],
            output_config={'effort': 'medium', 'format': {'type': 'json_schema', 'schema': SCHEMA}},
            betas=['server-side-fallback-2026-07-01'],
            fallbacks='default',
        )
    except anthropic.AuthenticationError as exc:
        raise GenerationError('La clé API Anthropic est invalide.', 503) from exc
    except anthropic.APIConnectionError as exc:
        raise GenerationError('Impossible de joindre l’API Anthropic.', 503) from exc
    except anthropic.APIStatusError as exc:
        raise GenerationError('Le modèle Claude est momentanément indisponible.', 503) from exc
    if response.stop_reason == 'refusal':
        raise GenerationError('Le modèle n’a pas pu traiter ce contenu.', 422)
    text = next((b.text for b in response.content if b.type == 'text'), '')
    try:
        return json.loads(text)
    except ValueError as exc:
        raise GenerationError('Le modèle a renvoyé une réponse illisible. Réessaie.') from exc


def call_model(system, prompt, wanted, kind, temperature=0.3):
    if settings.QUIZ_AI_PROVIDER == 'anthropic':
        return _call_anthropic(system, prompt)
    return _parse_output(_call_ollama(system, prompt, bounded_schema(wanted, kind),
                                       TOKENS_PER_QUESTION * wanted + 150, temperature))


# ----------------------------------------------------------------------------- Contenu du cours

def _norm(text):
    text = unicodedata.normalize('NFKD', text.lower())
    text = ''.join(ch for ch in text if not unicodedata.combining(ch))
    return re.findall(r'[a-z0-9]+', text)


def course_pages(course, chapter, documents):
    """Unités de texte réelles du cours : [{'doc', 'page', 'text'}], dans l'ordre du cours."""
    units = []
    intro = [course.description.strip()] if course.description.strip() else []
    if chapter and chapter.summary.strip():
        intro.append(f'Résumé du chapitre « {chapter.title} » : {chapter.summary.strip()}')
    for doc in documents:
        pages = extract_text(doc)
        lines = [line.strip() for page in pages for line in page.splitlines() if line.strip()]
        repeated = {line for line in set(lines) if lines.count(line) > 1 and len(pages) > 1 and len(line) < 90}
        for number, page in enumerate(pages, start=1):
            kept = [' '.join(line.split()) for line in page.splitlines()
                    if line.strip() and line.strip() not in repeated
                    and not re.search(r'page\s+\d+\s*/\s*\d+', line, re.I)]
            text = '\n'.join(kept).strip()
            if len(text) >= 40:
                units.append({'doc': doc.title, 'page': number, 'text': text})
    # La présentation écrite par l'enseignant ne sert de matière que s'il n'y a pas assez de support.
    if intro and sum(len(u['text']) for u in units) < MIN_COURSE_CHARS:
        units.insert(0, {'doc': 'Présentation du cours par l’enseignant', 'page': 0, 'text': '\n'.join(intro)})
    return units


def make_chunks(units, size):
    """Regroupe les pages en extraits d'au plus `size` caractères (une page trop longue est coupée)."""
    chunks, current, length = [], [], 0
    for unit in units:
        pieces = [unit['text'][i:i + size] for i in range(0, len(unit['text']), size)] or ['']
        for piece in pieces:
            part = {**unit, 'text': piece}
            if current and length + len(piece) > size:
                chunks.append(current)
                current, length = [], 0
            current.append(part)
            length += len(piece)
    if current:
        chunks.append(current)
    return chunks


def render_chunk(chunk):
    out, last_doc = [], None
    for part in chunk:
        if part['doc'] != last_doc:
            out.append(f'### Document « {part["doc"]} »')
            last_doc = part['doc']
        out.append(f'[page {part["page"]}]\n{part["text"]}')
    return '\n\n'.join(out)


# ----------------------------------------------------------------------------- Validation

def _grounding(passage, chunk):
    """Retrouve le passage cité dans l'extrait : (partie du cours, score de recouvrement 0–1)."""
    words = [w for w in _norm(passage) if len(w) > 2]
    if len(words) < 4:
        return None, 0.0
    best, score = None, 0.0
    for part in chunk:
        vocab = set(_norm(part['text']))
        ratio = sum(w in vocab for w in words) / len(words)
        if ratio > score:
            best, score = part, ratio
    return best, score


def _value(text):
    """Valeur d'une proposition purement numérique (« 3 × 4 », « 5! / (2! 3!) », « C(5, 2) = 10 »), sinon None."""
    expr = text.split('=')[-1].strip().rstrip('.').replace('×', '*').replace('÷', '/').replace('^', '**').replace('−', '-')
    expr = re.sub(r'(\d),(\d)', r'\1.\2', expr)
    expr = re.sub(r'(\d+)!', lambda m: str(math.factorial(min(int(m[1]), 50))), expr)
    expr = re.sub(r'(?<=[\d)])\s+(?=[\d(])|(?<=\d)(?=\()|(?<=\))(?=[\d(])', '*', expr)
    if not re.fullmatch(r'[\d.\s()*/+-]{1,80}', expr):
        return None

    def run(node):
        if isinstance(node, ast.Constant):
            return node.value
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
            return -run(node.operand) if isinstance(node.op, ast.USub) else run(node.operand)
        if isinstance(node, ast.BinOp):
            a, b = run(node.left), run(node.right)
            if isinstance(node.op, ast.Add):
                return a + b
            if isinstance(node.op, ast.Sub):
                return a - b
            if isinstance(node.op, ast.Mult):
                return a * b
            if isinstance(node.op, ast.Div):
                return a / b
            if isinstance(node.op, ast.Pow) and abs(a) <= 1000 and abs(b) <= 20:
                return a ** b
        raise ValueError

    try:
        return round(float(run(ast.parse(expr, mode='eval').body)), 9)
    except (ValueError, SyntaxError, ArithmeticError, TypeError):
        return None


def clean_question(item, kind, chunk):
    """Valide une question du modèle ; renvoie None si elle est incomplète ou non ancrée dans le cours."""
    question = str(item.get('question', '')).strip()
    correct = [str(c).strip() for c in item.get('correct') or [] if str(c).strip()]
    wrong = [str(c).strip() for c in item.get('wrong') or [] if str(c).strip()][:max(0, 4 - len(correct))]
    choices, answers = correct + wrong, list(range(len(correct)))
    if len(question) < 10 or len(choices) != 4 or len({' '.join(c.lower().split()) for c in choices}) != 4:
        return None
    if any(re.fullmatch(r'[A-Da-d][.)]?', c) for c in choices):
        return None  # le modèle a écrit des lettres au lieu du texte des propositions
    if kind == 'single':
        right = _value(correct[0]) if correct else None
        if right is not None and any(_value(c) == right for c in wrong):
            return None  # une « mauvaise » proposition a la même valeur que la bonne (3 × 4 et 4 × 3)
    if not (len(correct) == 1 if kind == 'single' else 2 <= len(correct) <= 3):
        return None
    part, score = _grounding(str(item.get('passage', '')), chunk)
    if part is None or score < 0.6:
        return None  # passage introuvable dans le cours : question potentiellement inventée
    # Mélange des propositions : la position de la bonne réponse ne doit rien révéler.
    order = list(range(4))
    random.shuffle(order)
    return {
        'question': question,
        'choices': [choices[i] for i in order],
        'answers': sorted(order.index(a) for a in answers),
        'explanation': str(item.get('explanation', '')).strip() or 'Voir le passage du cours indiqué.',
        'notion': str(item.get('notion', '')).strip()[:80],
        'page': part['page'] or None,
        'document': part['doc'],
        'passage': str(item.get('passage', '')).strip()[:400],
        'origin': 'ai',
    }


def _overlap(a, b):
    sa, sb = ({w for w in _norm(t) if not w.isdigit()} for t in (a, b))
    return len(sa & sb) / len(sa | sb) if sa and sb else 0.0


def is_repeat(new, others):
    """Même question, ou même passage interrogé presque de la même façon (seuls les nombres changent…)."""
    def answers(q):
        return {' '.join(_norm(q['choices'][i])) for i in q['answers']}

    def same(q):
        shared = answers(new) & answers(q)
        if len(new['answers']) > 1:  # l'énoncé est toujours du même modèle : on compare les affirmations vraies
            return len(shared) * 2 >= len(new['answers'])
        same_passage = _overlap(new['passage'], q['passage']) > 0.8
        return (same_passage and bool(shared)) or _overlap(new['question'], q['question']) >= (0.5 if same_passage else 0.85)

    return any(same(q) for q in others)


def passes_check(q, chunk):
    """
    Contre-vérification : le modèle répond à la question sans connaître le corrigé, avec la seule
    page du cours concernée. S'il ne retrouve pas la même réponse, la question est écartée.
    """
    if settings.QUIZ_AI_PROVIDER != 'ollama' or not settings.QUIZ_VERIFY:
        return True
    expected = {q['choices'][i] for i in q['answers']}
    page = next((p['text'] for p in chunk if p['doc'] == q['document'] and p['page'] == (q['page'] or 0)), q['passage'])
    intro = f'Page du cours :\n"""\n{page}\n"""\n\n'
    system = 'Tu es un correcteur rigoureux. Tu réponds en t’appuyant uniquement sur la page de cours fournie.'
    if len(expected) > 1:
        # Chaque affirmation est jugée séparément : plus fiable que « recopie toutes les vraies ».
        keys = [f'affirmation_{i}' for i in range(1, 5)]
        schema = {'type': 'object', 'properties': {k: {'type': 'string', 'enum': ['vraie', 'fausse']} for k in keys},
                  'required': keys}
        prompt = (intro + f'Question : {q["question"]}\n'
                  + '\n'.join(f'{k} : {c}' for k, c in zip(keys, q['choices']))
                  + '\n\nCompare chaque affirmation à la page. Réponds « vraie » si la page la confirme, '
                    '« fausse » si elle la contredit ou n’en parle pas.')
    else:
        schema = {'type': 'object', 'properties': {
            'reasoning': {'type': 'string', 'maxLength': 350},
            'answer': {'type': 'string', 'enum': q['choices']},
        }, 'required': ['reasoning', 'answer']}
        prompt = (intro + f'Question : {q["question"]}\nPropositions :\n'
                  + '\n'.join(f'- {c}' for c in q['choices'])
                  + '\n\nRaisonne en une ou deux phrases (fais le calcul si besoin), puis recopie dans "answer" '
                    'la seule proposition vraie.')
    try:
        given = json.loads(_call_ollama(system, prompt, schema, 300, temperature=0))
        if len(expected) > 1:
            return {c for k, c in zip(keys, q['choices']) if given[k] == 'vraie'} == expected
        return {given['answer']} == expected
    except (ValueError, KeyError, TypeError):
        return False


# ----------------------------------------------------------------------------- Génération

def generate_questions(*, course, chapter, documents, difficulty, kind, count, on_progress=None):
    """
    Génère `count` questions à partir du cours. Renvoie (questions, avertissement).
    Lève GenerationError si le cours est trop pauvre ou si le modèle échoue.
    """
    units = course_pages(course, chapter, documents)
    total_chars = sum(len(u['text']) for u in units)
    if total_chars < MIN_COURSE_CHARS:
        raise GenerationError(
            'Ce cours ne contient pas assez de texte exploitable pour générer un QCM fidèle '
            '(PDF absent, scanné en image ou trop court). Demande à ton enseignant d’ajouter un support.', 422)

    chunks = make_chunks(units, settings.QUIZ_CHUNK_CHARS)
    batch = max(1, settings.QUIZ_BATCH_SIZE)
    batches = math.ceil(count / batch)
    # Répartit les appels sur tout le cours, du début à la fin.
    order = [chunks[round(i * (len(chunks) - 1) / max(batches - 1, 1))] for i in range(batches)] if len(chunks) > 1 else chunks * batches
    order += [c for c in chunks if c not in order]  # extraits restants si des appels échouent

    questions, reasons, attempts, tried = [], [], 0, {}
    max_attempts = 2 * batches + 2
    queue = list(order)
    while len(questions) < count and attempts < max_attempts and queue:
        chunk = queue.pop(0)
        attempts += 1
        # Après le premier passage, on demande une question de plus (certaines seront écartées)
        # et on vise les pages les moins interrogées : sinon le modèle se répète.
        wanted = min(batch, count - len(questions) + (attempts > 1))
        focus = chunk
        if attempts > 1 and len(chunk) > 1:
            def usage(part):
                key = (part['doc'], part['page'])
                return (sum((q['document'], q['page'] or 0) == key for q in questions) + tried.get(key, 0),
                        -len(part['text']))
            focus = [min(chunk, key=usage)]
            key = (focus[0]['doc'], focus[0]['page'])
            tried[key] = tried.get(key, 0) + 1
        avoid = '\n'.join(f'- {q["question"]}' for q in questions[-15:])
        prompt = (
            f'Matière : {course.subject.name}\nCours : {course.title}'
            + (f'\nChapitre : {chapter.title}' if chapter else '')
            + f'\n\nEXTRAIT DU COURS :\n"""\n{render_chunk(focus)}\n"""\n\n'
            f'Rédige {wanted} question(s) de QCM en français sur cet extrait uniquement.\n'
            f'Niveau {DIFFICULTY_HINTS[difficulty]}\n{KIND_RULES[kind]}'
            + (f'\nNe repose aucune de ces questions déjà posées :\n{avoid}' if avoid else '')
        )
        raw = call_model(SYSTEM_PROMPT, prompt, wanted, kind, temperature=min(0.3 + 0.1 * (attempts - 1), 0.7))
        if raw.get('insufficient') and raw.get('reason'):
            reasons.append(str(raw['reason'])[:200])
        added = 0
        for item in raw.get('questions', []) if isinstance(raw.get('questions'), list) else []:
            q = clean_question(item, kind, chunk)
            if q and not is_repeat(q, questions) and passes_check(q, chunk):
                questions.append(q)
                added += 1
                if on_progress:
                    on_progress(questions)
                if len(questions) >= count:
                    break
        if (added or len(chunks) == 1) and chunk not in queue:
            queue.append(chunk)  # un extrait riche peut resservir si d'autres sont pauvres
        if on_progress:
            on_progress(questions)

    if len(questions) < min(3, count):
        why = reasons[0] if reasons else 'les questions produites n’étaient pas assez fidèles au cours'
        raise GenerationError(f'Impossible de générer un QCM fiable sur ce contenu : {why}.', 422)
    warning = ''
    if len(questions) < count:
        warning = (f'Seulement {len(questions)} question(s) sur les {count} demandées ont passé les vérifications '
                   'de fidélité au cours.')
    return questions, warning
