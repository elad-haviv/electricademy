"""Extract Hebrew text from a PDF in logical order: chars by position → visual lines → logical."""
import re, sys
from pdfminer.high_level import extract_pages
from pdfminer.layout import LTChar, LTTextContainer, LTTextLine, LTAnno

HEB = re.compile(r'[֐-׿]')
STRONG_L = re.compile(r'[A-Za-z0-9]')
MIRROR = {'(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<', '{': '}', '}': '{'}

def chars_of(layout):
    for el in layout:
        if isinstance(el, LTChar):
            yield el
        elif hasattr(el, '__iter__'):
            yield from chars_of(el)

TOKEN = r"[A-Za-z0-9][A-Za-z0-9.,:/%+\-–=×*°Ω'\"]*"
RUN = re.compile(TOKEN + r"(?: +" + TOKEN + r")*")

def visual_to_logical(vis):
    """vis: string in left-to-right visual order of an RTL paragraph line."""
    if not HEB.search(vis):
        return vis
    s = vis[::-1]
    s = ''.join(MIRROR.get(c, c) for c in s)
    s = RUN.sub(lambda m: m.group(0)[::-1], s)
    # trailing punctuation that belongs after a number in logical order (e.g. "1991," reversed to ",1991")
    return s

def tidy(t):
    t = re.sub(r'([א-ת"\']) ?([.,:;])([A-Za-z0-9][A-Za-z0-9\-/]*)(?=\s|$)', r'\1 \3\2', t)
    t = re.sub(r'^\.(\d+)(?=\s)', r'\1.', t)
    t = re.sub(r'^\)(\d+|[א-ת])(?=\s)', r'\1)', t)
    t = re.sub(r'([א-ת]) "([א-ת])(?=[\s,.:;)]|$)', r'\1"\2', t)
    t = re.sub(r'(\S) +"(?=[\s,.:;)]|$)', r'\1"', t)
    t = re.sub(r' +([,.:;?!)\]])', r'\1', t)
    t = re.sub(r'([(\[]) +', r'\1', t)
    t = re.sub(r' {2,}', ' ', t)
    return t.strip()

def drop_margin(words):
    """Drop vertical margin notes ("יש למקם דף זה אחרי דף"): 3+ words sharing the exact same x-range, outside the text column."""
    from collections import Counter
    if len(words) < 20:
        return words
    key = lambda w: (round(w[0], 1), round(w[2], 1))
    x0s = sorted(w[0] for w in words); x1s = sorted(w[2] for w in words)
    left = x0s[len(x0s) // 20]; right = x1s[-1 - len(x1s) // 20]
    note = {'יש', 'למקם', 'דף', 'זה', 'אחרי', 'שי', 'םקמל', 'ףד', 'הז', 'ירחא'}
    groups = {}
    for w in words:
        groups.setdefault(key(w), []).append(w[4])
    is_note = lambda ts: all(t in note or re.fullmatch(r'[\d\-]+', t) for t in ts)
    cols = {k for k, ts in groups.items() if len(ts) >= 3 and (k[1] < left - 2 or k[0] > right + 2 or is_note(ts))}
    return [w for w in words if key(w) not in cols]

def lines_words(path):
    """Words from `pdftotext -bbox-layout` (letters in visual order), grouped into visual lines."""
    import subprocess, html as H
    xml = subprocess.run(['pdftotext', '-bbox-layout', path, '-'], capture_output=True, text=True).stdout
    res = []
    for pno, page in enumerate(re.findall(r'<page .*?</page>', xml, re.S)):
        words = [(float(a), float(b), float(c), float(d), H.unescape(t)) for a, b, c, d, t in re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', page)]
        words = drop_margin(words)
        rows = []
        for w in sorted(words, key=lambda w: (w[1] + w[3]) / 2):
            y = (w[1] + w[3]) / 2; h = w[3] - w[1]
            for r in rows:
                if abs(r['y'] - y) < h * 0.4 and abs(r['h'] - h) < h * 0.5:
                    r['w'].append(w); break
            else:
                rows.append({'y': y, 'h': h, 'w': [w]})
        for r in sorted(rows, key=lambda r: r['y']):
            ws = sorted(r['w'], key=lambda w: w[0])
            # pieces of one word that pdftotext split apart touch each other; real spaces are ~2pt+
            vis = ws[0][4]
            for prev, w in zip(ws, ws[1:]):
                vis += ('' if w[0] - prev[2] < 0.9 else ' ') + w[4]
            text = tidy(visual_to_logical(vis))
            if len(text.replace(' ', '')) <= 2 and not re.fullmatch(r'\d+', text):
                continue
            res.append({'text': text, 'x0': ws[0][0], 'x1': ws[-1][2], 'y': r['y'], 'size': r['h'], 'page': pno})
    return res

def lines_chars(path):
    res = []
    for pno, page in enumerate(extract_pages(path)):
        chars = [c for c in chars_of(page) if c.get_text().strip()]
        rows = []
        for c in sorted(chars, key=lambda c: (-(c.y0 + c.y1) / 2, c.x0)):
            y = (c.y0 + c.y1) / 2
            for r in rows:
                if abs(r['y'] - y) < max(2.5, (c.y1 - c.y0) * 0.45):
                    r['c'].append(c); break
            else:
                rows.append({'y': y, 'c': [c]})
        for r in sorted(rows, key=lambda r: -r['y']):
            cs = sorted(r['c'], key=lambda c: c.x0)
            widths = sorted(c.x1 - c.x0 for c in cs)
            w = widths[len(widths) // 2]
            gaps = sorted(cs[i].x0 - cs[i - 1].x1 for i in range(1, len(cs)))
            thr = w * 0.3 + 0.6
            if len(gaps) > 10:
                med = gaps[len(gaps) // 2]; p90 = gaps[int(len(gaps) * 0.9)]
                if p90 - med > 0.8:
                    thr = min(thr, med + (p90 - med) * 0.5)
            vis = ''
            for i, c in enumerate(cs):
                if i and c.x0 - cs[i - 1].x1 > thr:
                    vis += ' '
                vis += c.get_text()
            text = tidy(visual_to_logical(vis))
            if len(text.replace(' ', '')) <= 2 and not re.fullmatch(r'\d+', text):
                continue
            res.append({'text': text, 'x0': cs[0].x0, 'x1': cs[-1].x1, 'y': page.height - r['y'], 'size': max(c.size for c in cs), 'page': pno})
    return res

def fragmentation(lines):
    toks = [t for l in lines for t in l['text'].split() if HEB.search(t)]
    if not toks:
        return 1.0
    return sum(1 for t in toks if len(re.sub(r'[^א-ת]', '', t)) == 1 and t not in ('ו', 'ה', 'ב', 'ל', 'מ', 'ש')) / len(toks)

def badness(text):
    toks = [t for t in text.split() if HEB.search(t)]
    singles = sum(1 for t in toks if len(re.sub(r'[^א-ת]', '', t)) == 1 and t not in ('ו', 'ה', 'ב', 'ל', 'מ', 'ש'))
    glued = sum(1 for t in toks if len(re.sub(r'[^א-ת]', '', t)) >= 14)
    return singles + 2 * glued

def lines_of(path):
    a = lines_words(path)
    if fragmentation(a) < 0.03:
        return a
    try:
        b = lines_chars(path)
    except Exception:
        return a
    if fragmentation(b) >= fragmentation(a):
        return a
    for l in b:
        if badness(l['text']) == 0:
            continue
        near = [x for x in a if x['page'] == l['page'] and abs(x['y'] - l['y']) < 4]
        if near:
            alt = min(near, key=lambda x: abs(x['y'] - l['y']))
            if badness(alt['text']) < badness(l['text']):
                l['text'] = alt['text']
    return b

if __name__ == '__main__':
    for l in lines_of(sys.argv[1]):
        print(f"{l['size']:.0f}|{l['text']}")
