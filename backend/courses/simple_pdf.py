"""
Générateur PDF minimal (texte seul, Helvetica, encodage WinAnsi) sans dépendance.
Utilisé pour produire les supports de cours de démonstration. Le texte reste
extractible, ce qui servira à l'indexation RAG de l'assistant.
"""

import textwrap

PAGE_W, PAGE_H = 595, 842  # A4 en points
MARGIN = 64


# Caractères absents de WinAnsi (Helvetica standard) : équivalents lisibles.
_FALLBACK = str.maketrans({'≥': '>=', '≤': '<=', '≠': '!=', '→': '->', '∞': 'infini', '−': '-'})


def _esc(text):
    raw = text.translate(_FALLBACK).encode('cp1252', errors='replace')
    return raw.replace(b'\\', b'\\\\').replace(b'(', b'\\(').replace(b')', b'\\)')


def _layout(title, subtitle, sections):
    """Retourne une liste de pages ; chaque page est une liste de (police, taille, texte)."""
    lines = [('F2', 20, title)]
    if subtitle:
        lines += [('F1', 11, subtitle)]
    lines += [('F1', 8, '')]
    for heading, body in sections:
        lines += [('F1', 6, ''), ('F2', 13, heading), ('F1', 4, '')]
        for para in body.split('\n'):
            wrapped = textwrap.wrap(para, 88) or ['']
            lines += [('F1', 11, w) for w in wrapped] + [('F1', 5, '')]

    pages, current, y = [], [], PAGE_H - MARGIN
    for font, size, text in lines:
        step = size * 1.45
        if y - step < MARGIN:
            pages.append(current)
            current, y = [], PAGE_H - MARGIN
        y -= step
        if text:
            current.append((font, size, y, text))
    pages.append(current)
    return pages


def build_pdf(title, sections, subtitle=''):
    pages = _layout(title, subtitle, sections)
    objects = []  # contenu brut de chaque objet, index + 1 = numéro

    def add(body):
        objects.append(body)
        return len(objects)

    catalog = add(b'')  # rempli plus bas
    pages_id = add(b'')
    f1 = add(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
    f2 = add(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')

    kids = []
    for number, page in enumerate(pages, start=1):
        ops = [b'0.06 0.16 0.12 rg']
        for font, size, y, text in page:
            ops.append(b'BT /%s %d Tf %d %.1f Td (%s) Tj ET' % (font.encode(), size, MARGIN, y, _esc(text)))
        footer = f'UniGuide · {title} · page {number}/{len(pages)}'
        ops.append(b'0.45 0.45 0.45 rg BT /F1 8 Tf %d 36 Td (%s) Tj ET' % (MARGIN, _esc(footer)))
        stream = b'\n'.join(ops)
        content = add(b'<< /Length %d >>\nstream\n%s\nendstream' % (len(stream), stream))
        kids.append(add(
            b'<< /Type /Page /Parent %d 0 R /MediaBox [0 0 %d %d] /Contents %d 0 R '
            b'/Resources << /Font << /F1 %d 0 R /F2 %d 0 R >> >> >>' % (pages_id, PAGE_W, PAGE_H, content, f1, f2)
        ))

    objects[catalog - 1] = b'<< /Type /Catalog /Pages %d 0 R >>' % pages_id
    objects[pages_id - 1] = b'<< /Type /Pages /Kids [%s] /Count %d >>' % (
        b' '.join(b'%d 0 R' % k for k in kids), len(kids))
    # Les métadonnées utilisent PDFDocEncoding : on passe en UTF-16BE pour garder les accents et tirets.
    title_hex = ('\ufeff' + title).encode('utf-16-be').hex().upper().encode()
    info = add(b'<< /Title <%s> /Producer (UniGuide) >>' % title_hex)

    out = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
    offsets = []
    for i, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b'%d 0 obj\n' % i + body + b'\nendobj\n'
    xref = len(out)
    out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objects) + 1)
    out += b''.join(b'%010d 00000 n \n' % o for o in offsets)
    out += b'trailer\n<< /Size %d /Root %d 0 R /Info %d 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (
        len(objects) + 1, catalog, info, xref)
    return bytes(out)
