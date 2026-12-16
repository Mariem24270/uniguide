"""
Générateur de QCM gratuit, sans IA : il lit le texte des PDF du cours (pypdf) et fabrique
deux types de questions vérifiables dans le cours lui-même.

- Définition → notion : « Quelle notion correspond à cette définition ? », les propositions
  étant les intertitres du cours (les autres notions servent de distracteurs).
- Texte à trous : une phrase du cours dont un terme important est masqué ; les distracteurs
  sont d'autres termes importants du même cours.

Les questions sont plus simples que celles d'un modèle d'IA, mais toujours fidèles au cours :
chaque explication cite la phrase et le document d'origine.
"""

import random
import re
from collections import Counter

STOPWORDS = set("""
a à au aux avec ce ces cet cette ceci cela comme dans de des du donc elle elles en entre est et être
il ils je la le les leur leurs lui mais même ne ni nous on ou où par pas pour plus qu que qui quand sa
se ses si son sont sur ta te tes ton tous tout toute toutes très tu un une vos votre vous y ainsi
alors après aussi autre autres avant bien car celle celles celui ceux chaque chez dont doit doivent
encore été fait faire font hors ici jamais leur lors moins non nombre parmi peut peuvent plusieurs
puis sans selon sera seront soit sous tandis tel telle tels toujours trop vers voici voilà afin
avoir ayant cas page partie exemple exemples chapitre cours suivant suivante suivants deux trois
quelle quel quels quelles comment pourquoi lorsque lorsqu jusqu quelque quelques également
""".split())

WORD = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ][A-Za-zÀ-ÖØ-öø-ÿœŒæÆ'’-]*")
SENTENCE_SPLIT = re.compile(r'(?<=[.?]|(?<![(!\w])!)\s+(?=[A-ZÀ-ÖØ-Þ«])')
FOOTER = re.compile(r'page\s+\d+\s*/\s*\d+|^\d+$', re.I)


class LocalGenerationError(Exception):
    pass


def extract_text(doc):
    """Texte brut d'un PDF ; une chaîne vide si le fichier est illisible ou scanné."""
    from pypdf import PdfReader

    try:
        with doc.file.open('rb') as fh:
            reader = PdfReader(fh)
            pages = [page.extract_text() or '' for page in reader.pages[:60]]
    except Exception:  # PDF corrompu, chiffré, introuvable…
        return []
    return pages


def _is_heading(line):
    words = line.split()
    return (
        1 <= len(words) <= 7
        and len(line) <= 70
        and not line.endswith(('.', ',', ';'))
        and line[0].isupper()
        and not any(ch.isdigit() for ch in line[:2])
        and sum(1 for w in words if w.isalpha() or "'" in w or '’' in w) >= max(1, len(words) - 1)
    )


def _sections(pages, title):
    """Découpe le texte en (intertitre, corps) en retirant en-têtes et pieds de page répétés."""
    seen = Counter(line.strip() for page in pages for line in set(page.splitlines()) if line.strip())
    repeated = {line for line, n in seen.items() if n > 1 and len(pages) > 1}
    lines = []
    for page in pages:
        for raw in page.splitlines():
            line = ' '.join(raw.split())
            if not line or line in repeated or FOOTER.search(line) or '·' in line:
                continue
            lines.append(line)
    # La première ligne est le titre du document : elle n'est pas une notion.
    if lines and (lines[0] == title or title.startswith(lines[0]) or lines[0].startswith('Chapitre')):
        lines = lines[1:]

    sections, heading, body = [], None, []
    for line in lines:
        if _is_heading(line):
            if heading and body:
                sections.append((heading, _join(body)))
            heading, body = line, []
        else:
            body.append(line)
    if heading and body:
        sections.append((heading, _join(body)))
    if not sections and body:
        sections.append((None, _join(body)))
    return sections


def _join(lines):
    text = ''
    for line in lines:
        if text.endswith('-') and not text.endswith(' -'):
            text = text[:-1] + line
        else:
            text = f'{text} {line}' if text else line
    return text


def _sentences(text):
    return [s.strip() for s in SENTENCE_SPLIT.split(text) if 40 <= len(s.strip()) <= 320]


def _keywords(texts):
    counts = Counter()
    for text in texts:
        for w in WORD.findall(text):
            low = w.lower().strip("'’-")
            if len(low) >= 5 and low not in STOPWORDS:
                counts[low] += 1
    return counts


def _shuffle_choices(rng, good, wrong):
    choices = [good, *wrong[:3]]
    rng.shuffle(choices)
    return choices, choices.index(good)


def build(*, course, chapter, documents, count, difficulty, extra_headings=()):
    """Renvoie une liste de questions au format des QCM UniGuide."""
    rng = random.Random()
    corpus = []  # (document, intertitre, corps)
    for doc in documents:
        for heading, body in _sections(extract_text(doc), doc.title):
            corpus.append((doc, heading, body))
    if not corpus:
        raise LocalGenerationError(
            'Le texte de ces PDF n’a pas pu être lu (document scanné ou image) : '
            'demande à ton enseignant d’ajouter des questions à la banque du cours.')

    headings = list(dict.fromkeys(h for _, h, _ in corpus if h))
    distractor_headings = list(dict.fromkeys([*headings, *extra_headings]))
    keywords = _keywords(body for _, _, body in corpus)
    questions, used = [], set()

    # 1. Définition → notion (meilleure qualité : prioritaire, surtout en facile).
    definitions = []
    for doc, heading, body in corpus:
        sents = _sentences(body)
        if heading and sents and len(distractor_headings) >= 4:
            definitions.append((doc, heading, sents[0]))
    rng.shuffle(definitions)
    for doc, heading, sentence in definitions:
        others = [h for h in distractor_headings if h != heading]
        rng.shuffle(others)
        if len(others) < 3:
            continue
        choices, answer = _shuffle_choices(rng, heading, others)
        questions.append({
            'question': f'Quelle notion du cours correspond à cette description ?\n« {_mask(sentence, heading)} »',
            'choices': choices,
            'answer': answer,
            'explanation': f'Dans « {doc.title} », la partie « {heading} » indique : {sentence}',
            'notion': heading[:80],
            'origin': 'text',
        })
        used.add(sentence)

    # 2. Textes à trous sur les termes importants du cours.
    cloze = []
    vocab = [w for w, n in keywords.most_common(60)]
    for doc, heading, body in corpus:
        for sentence in _sentences(body):
            if sentence in used:
                continue
            terms = [w for w in WORD.findall(sentence) if w.lower() in keywords and len(w) >= 5]
            terms.sort(key=lambda w: -keywords[w.lower()])
            if terms:
                cloze.append((doc, heading, sentence, terms[0] if difficulty != 'hard' else rng.choice(terms)))
    rng.shuffle(cloze)
    for doc, heading, sentence, term in cloze:
        others = [w for w in vocab if w != term.lower() and abs(len(w) - len(term)) <= 5]
        rng.shuffle(others)
        if len(others) < 3:
            continue
        good = term.lower()
        choices, answer = _shuffle_choices(rng, good, others)
        blank = re.sub(rf'\b{re.escape(term)}\b', '_____', sentence, count=1)
        questions.append({
            'question': f'Complète la phrase du cours :\n« {blank} »',
            'choices': choices,
            'answer': answer,
            'explanation': f'Phrase exacte du cours « {doc.title} » : {sentence}',
            'notion': (heading or chapter.title if chapter else heading or course.title)[:80],
            'origin': 'text',
        })

    if difficulty == 'easy':
        questions.sort(key=lambda q: q['question'].startswith('Complète'))
    elif difficulty == 'hard':
        questions.sort(key=lambda q: not q['question'].startswith('Complète'))
    return questions[:count]


def _mask(sentence, heading):
    """Évite que la définition contienne déjà la réponse."""
    for word in heading.split():
        if len(word) >= 5:
            sentence = re.sub(rf'\b{re.escape(word)}\w*', '…', sentence, flags=re.I)
    return re.sub(r'…(\s*…)+', '…', sentence)
