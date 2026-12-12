"""Build content/interpretations entries from the scraped IEC list (iec-items.json) and the PDFs."""
import hashlib, json, os, re, sys, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
import pdftext

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'   # work dir holding iec-items.json and pdfs/ (see README.md)
OUT = sys.argv[2] if len(sys.argv) > 2 else None           # content/interpretations/interpretations.json: IEC entries are replaced, others kept

CAT = {
    "electrical_protections": "protection", "basic_grounding": "foundation-earthing", "generators_installing": "generators",
    "loading_protection_conductors_cables": "conductor-loading", "conductors_installing": "conductors", "cables_installing": "cables",
    "agricultural_yards": "agricultural", "boards_Installing": "switchboards", "finite_circuits": "final-circuits",
    "medical_facilities": "medical", "temporary_facility_construction_sites": "construction-sites", "uninterruptible_power_supplies": "ups",
    "taharam_facilitie_traffic_lights_low_voltage": "traffic-signals", "live_electrical_installations_work": "live-work",
    "upper_networks": "overhead-networks", "licenses": "licenses", "others": "other", "electrical_high_rise_building": "high-rise",
}
REG = {
    "protection": "earthing-and-shock-protection", "foundation-earthing": "foundation-earthing", "generators": "lv-generators",
    "conductor-loading": "conductor-loading-and-protection", "conductors": "conductors", "cables": "lv-cables", "agricultural": "agricultural-premises",
    "switchboards": "switchboards", "final-circuits": "final-circuits", "medical": "medical-sites", "construction-sites": "construction-sites",
    "ups": "ups-systems", "traffic-signals": "traffic-signals", "live-work": "live-work", "overhead-networks": "lv-overhead-networks",
    "licenses": "licenses", "high-rise": "high-rise-public-installations",
}
Q_HEAD = re.compile(r'^(הבעיה|הבעייה|השאלה|שאלה|הפנייה|הפניה|הנושא|הרקע|רקע|תיאור המקרה)[:.]?$')
A_HEAD = re.compile(r'^(תשובת (ה)?וו?עדה|התשובה|תשובה|החלטת (ה)?וו?עדה|תשובת ועדת הפירושים|פסיקת (ה)?וו?עדה|החלטה)[:.]?$')
PUB = re.compile(r'(חוברת(?:\s*פירושים)?\s*\d+(?:\s*-?\s*[א-ת]+\s*\d{2,4}(?:/\d{2})?)?)')
MONTHS = r'(ינואר|פברואר|מרץ|מרס|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר|אביב|קיץ|סתיו|חורף)'
NUM = re.compile(r'\b(\d{2}-\d{1,3}(?:-\d{1,2})?)\b')
LIST = re.compile(r'^(\d{1,2}[.)]|\(\d{1,2}\)|[א-י][.)]|\([א-י]\)|[•●▪■◦-])\s')

def pdf_name(url):
    """Short hashed file name for a PDF (some IEC file names are too long for the file system)."""
    return hashlib.sha1(url.encode()).hexdigest()[:16] + '.pdf'

def pdf_path(url):
    path = os.path.join(ROOT, 'pdfs', pdf_name(url))
    return path if os.path.exists(path) and os.path.getsize(path) > 0 else None

if len(sys.argv) > 1 and sys.argv[1] == '--list':
    # "<url> <file name>" per line, for downloading (see README.md)
    items = json.load(open(sys.argv[2]))
    for v in items.values():
        for it in v['items']:
            if it['pdf']:
                print(it['pdf'], pdf_name(it['pdf']))
    sys.exit(0)

def norm(s):
    return re.sub(r'[^\w]', '', s)

def parse_title(t):
    t = t.replace('﻿', '').strip()
    num = None; pub = None
    m = re.search(r'\(?\s*(\d{2}-\d{1,3}(?:-\d{1,2})?)\s*\)?\s*$', t)
    if m:
        num = m.group(1); t = t[:m.start()].strip()
    m = re.search(r'\((חוברת[^)]*)\)', t)
    if m:
        pub = re.sub(r'\s+', ' ', m.group(1)).strip(); t = (t[:m.start()] + t[m.end():]).strip()
    if num:
        t = re.sub(r'\s*' + re.escape(num) + r'\s*', ' ', t).strip()
    t = re.sub(r'\s{2,}', ' ', t).strip(' -')
    # the first IEC item repeats its title around the number
    half = len(t) // 2
    if len(t) > 20 and t[:half].strip() == t[half:].strip():
        t = t[:half].strip()
    return t, num, pub

def build_paragraphs(lines):
    body = [l for l in lines if l.get('text')]
    if not body:
        return []
    widths = sorted(l['x1'] - l['x0'] for l in body)
    maxw = widths[int(len(widths) * 0.9)] if widths else 0
    def short(l):
        w = l['x1'] - l['x0']
        return w < maxw * 0.5 or (w < maxw * 0.85 and re.search(r'[.:?!;]["״]?$', l['text']))
    paras, cur, prev = [], [], None
    for l in body:
        t = l['text']
        head = Q_HEAD.match(t) or A_HEAD.match(t)
        new = prev is None or head or LIST.match(t) or prev.get('head') or short(prev)
        if new and cur:
            paras.append(' '.join(cur)); cur = []
        cur.append(t)
        l['head'] = bool(head)
        prev = l
    if cur: paras.append(' '.join(cur))
    return paras

BOILERPLATE = {'פירושים לתקנות החשמל', 'המשך בגב הדף', 'המשך בעמוד הבא', 'כל הזכויות שמורות לחברת החשמל'}

def strip_header_footer(lines, title, num, heading=''):
    published = None
    keep = []
    for l in lines:
        t = l.get('text', '').strip(' .')
        if t and (t in BOILERPLATE or t == heading or re.fullmatch(r'\d{1,3}|\d{2}-\d{1,3}(?:-\d{1,2})?', t)):
            continue
        if t and re.fullmatch(MONTHS + r'\s*\d{4}', t):
            published = published or t
            continue
        keep.append(l)
    lines = keep
    tail = len(lines) - 3
    keep = []
    for n, l in enumerate(lines):
        t = l.get('text', '')
        if t and n >= tail and len(t) < 60 and (re.search(r'מידעון|פאזה אחרת|התקע המצדיע', t) and re.search(r'\d{4}', t) or re.fullmatch(MONTHS + r'\s*\d{4}', t)):
            published = published or t
            continue
        keep.append(l)
    lines = keep
    # header: drop everything up to and including the title line(s)
    nt = norm(re.sub(r'\(.*?\)', '', title))
    def matches(l):
        c = norm(re.sub(r'\(.*?\)', '', l.get('text', '')))
        return c and (c in nt or nt in c) and len(c) >= min(10, len(nt) * 0.5)
    idx = next((i for i, l in enumerate(lines[:6]) if matches(l)), -1)
    while idx >= 0 and idx + 1 < len(lines) and matches(lines[idx + 1]):
        idx += 1
    if idx >= 0:
        lines = lines[idx + 1:]
        # drop a publication line right after the title, e.g. "(חוברת 57 - סתיו 94) (03-12)"
        while lines and lines[0].get('text') and re.fullmatch(r'[\s()\-0-9א-ת]*', lines[0]['text']) and PUB.search(lines[0]['text']):
            published = published or PUB.search(lines[0]['text']).group(1)
            lines = lines[1:]
    else:
        # drop leading category headings: lines bigger than body text
        sizes = sorted(l['size'] for l in lines if l.get('text'))
        if sizes:
            body = sizes[len(sizes) // 2]
            while lines and lines[0].get('text') and lines[0]['size'] > body + 1.5:
                lines = lines[1:]
    # a centered heading (the regulation's name) right under the title
    texts = [l for l in lines if l.get('text')]
    if len(texts) > 4:
        left = min(l['x0'] for l in texts); right = max(l['x1'] for l in texts)
        for _ in range(2):
            l = lines[0] if lines else None
            if l and l.get('text') and l['x0'] > left + 25 and l['x1'] < right - 25 and not re.search(r'[:?]$', l['text']):
                lines = lines[1:]
            else:
                break
    return lines, published

def split_qa(paras):
    qi = next((i for i, p in enumerate(paras) if Q_HEAD.match(p)), None)
    ai = next((i for i, p in enumerate(paras) if A_HEAD.match(p)), None)
    if ai is None:
        return None, None, [p for p in paras if not Q_HEAD.match(p)]
    q = [p for p in paras[:ai] if not Q_HEAD.match(p)]
    a = paras[ai + 1:]
    if not q or not a:
        return None, None, [p for p in paras if not (Q_HEAD.match(p) or A_HEAD.match(p))]
    return q, a, None

def main():
    items = json.load(open(os.path.join(ROOT, 'iec-items.json')))
    out, seen_pdf, seen_id, report = [], set(), set(), []
    for page, v in items.items():
        cat = CAT[page]
        for it in v['items']:
            if not it['pdf'] or it['pdf'] in seen_pdf:
                if not it['pdf']: report.append(('nopdf', page, it['title']))
                continue
            seen_pdf.add(it['pdf'])
            title, num, pub = parse_title(it['title'])
            # one listed title carries its regulation's name in front of it
            prefix = 'התקנת כבלים במתח שאינו עולה על מתח נמוך'
            if title.startswith(prefix + ' '):
                title = title[len(prefix):].strip()
            path = pdf_path(it['pdf'])
            if not path:
                report.append(('nofile', page, title)); continue
            lines = pdftext.lines_of(path)
            ocr = False
            if sum(len(l['text']) for l in lines) < 80:
                ocr = True
            if not num:
                head = ' '.join(l.get('text', '') for l in lines[:8])
                m = NUM.search(head)
                num = m.group(1) if m else None
            raw = lines
            lines, pub2 = strip_header_footer(lines, title, num, (v.get('heading') or '').strip())
            if not ocr and sum(len(l.get('text', '')) for l in lines) < 150 and sum(len(l.get('text', '')) for l in raw) < 300:
                ocr = True  # only a header has text: the body is an image
            paras = [] if ocr else build_paragraphs(lines) or build_paragraphs(raw)
            q, a, body = split_qa(paras) if paras else (None, None, None)
            if not paras and not ocr:
                report.append(('notext', page, title)); continue
            ident = num or 'x-' + re.sub(r'\D', '', os.path.basename(path))[:8]
            base = ident; n = 2
            while ident in seen_id:
                ident = f'{base}-{n}'; n += 1
            seen_id.add(ident)
            e = {'id': ident, 'number': num or '—', 'issuer': 'ועדת הפירושים', 'title': title, 'category': cat,
                 'regulations': [{'slug': REG[cat]}] if cat in REG else []}
            if pub or pub2: e['published'] = pub or pub2
            if q: e['question'] = q; e['answer'] = a
            elif body: e['body'] = body
            if ocr: e['scanned'] = True
            e['sourceUrl'] = it['pdf']
            out.append(e)
    kept = []
    if os.path.exists(OUT):
        kept = [e for e in json.load(open(OUT, encoding='utf8')) if 'iec-hamaagal.co.il' not in e['sourceUrl']]
    with open(OUT, 'w', encoding='utf8') as f:
        json.dump(kept + out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(len(out), 'entries;', sum(1 for e in out if 'question' in e), 'with Q/A;', sum(1 for e in out if e.get('scanned')), 'scanned;', sum(1 for e in out if e['number'] == '—'), 'no number')
    for r in report: print(*r)

if __name__ == '__main__' and OUT:
    main()
