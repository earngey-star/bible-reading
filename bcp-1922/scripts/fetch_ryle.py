"""Download J.C. Ryle's Expository Thoughts on the Gospels from Grace Gems and save his
commentary as data/ryle/<gospel>.json, one list of sections per Gospel.

Run from this app's folder: uv run --with beautifulsoup4 --with html5lib python3 scripts/fetch_ryle.py

Each section is { start: [chapter, verse], end: [chapter, verse], title, paras }, where
paras are Ryle's paragraphs with his key points in **bold**. The Bible text on the site
is a modern translation still under copyright, so it is left out; the app links to the
passage instead.
"""
import json
import re
import time
import urllib.request
from pathlib import Path

from bs4 import BeautifulSoup, NavigableString

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "ryle" / "html"
SITE = "https://www.gracegems.org/Ryle/"
BOOKS = {"Matthew": "m", "Mark": "mark", "Luke": "l", "John": "j"}
CHAPTERS = {"Matthew": 28, "Mark": 16, "Luke": 24, "John": 21}
# Sections whose opening paragraphs on the site are unmarked Bible text.
BIBLE_TEXT_PARAGRAPHS = {("Luke", 6, 6): 1, ("John", 21, 1): 4, ("John", 21, 15): 1}


def download():
    SRC.mkdir(parents=True, exist_ok=True)
    for book, prefix in BOOKS.items():
        for chapter in range(1, CHAPTERS[book] + 1):
            path = SRC / f"{prefix}{chapter:02d}.htm"
            if not path.exists():
                request = urllib.request.Request(SITE + path.name, headers={"User-Agent": "Mozilla/5.0"})
                path.write_bytes(urllib.request.urlopen(request).read())
                time.sleep(0.3)


REF = re.compile(r'(Matthew|Mark|Luke|John)\s+(\d+)\s*:\s*(\d+)(?:\s*[-–—]\s*(?:(\d+)\s*:\s*)?(\d+))?', re.I)
# A section heading starts its paragraph, after "Listen to AUDIO" or Luke's "Section N. Title,".
HEAD = re.compile(r'^(?:listen\s*to\s*audio\s*)?(?:section\s*\d+\.\s*(?P<title>.*?)\s*,?\s*)?(?=(?:Matthew|Mark|Luke|John)\s+\d)', re.I)

def inline(node):
    out = []
    for child in node.descendants:
        if isinstance(child, NavigableString):
            text = str(child)
            bold = any(p.name in ('b', 'strong') for p in child.parents if p is not node and p.name)
            out.append(('b' if bold else 't', text))
    # merge runs, mark bold with **
    s = ''
    for kind, text in out:
        s += f'\x01{text}\x02' if kind == 'b' else text
    s = re.sub(r'\x02(\s*)\x01', r'\1', s)
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'\x01(\s*)', r'\1**', s); s = re.sub(r'(\s*)\x02', r'**\1', s)
    s = s.replace('****', '').strip()
    s = re.sub(r'\*\*([\s.,;:]*)\*\*', r'\1', s)
    return s

def italic(p):
    text = p.get_text(' ', strip=True)
    if not text: return False
    if p.find_parent('i') or p.find_parent('em'): return True
    it = ''.join(t.get_text(' ', strip=True) for t in p.find_all(['i', 'em']))
    return len(it) >= 0.9 * len(text)

def parse(book, prefix):
    sections = []
    files = [SRC / f'{prefix}{chapter:02d}.htm' for chapter in range(1, CHAPTERS[book] + 1)]
    for f in files:
        raw = f.read_bytes().decode('cp1252', errors='replace').replace('MATTHEW 57-68', 'MATTHEW 26:57-68')
        soup = BeautifulSoup(raw, 'html5lib')
        for tag in soup.find_all(['script', 'style']):
            tag.decompose()
        cur = None
        for p in soup.find_all('p'):
            text = re.sub(r'\s+', ' ', p.get_text(' ', strip=True)).replace('\xa0', ' ').strip()
            if not text: continue
            h = HEAD.match(text)
            m = h and REF.match(text, h.end())
            same = m and cur and [int(m.group(2)), int(m.group(3))] == cur['start']
            if same:
                # The heading repeats before Ryle's commentary: what came before it was the Bible text.
                cur['paras'] = []
                continue
            if m and m.group(1).lower() == book.lower() and (p.find('font') or p.find('b') or p.find_parent('b')):
                rest = text[m.end():].strip(' .')
                # Some headings run straight into the Bible text: a title is short and starts with a capital.
                rest = re.sub(r'(?i)listen\s*to\s*audio', '', rest).strip(' .')
                title = h.group('title') or (rest if rest and len(rest) < 60 and not re.match(r'\d', rest) else '')
                ch, v1 = int(m.group(2)), int(m.group(3))
                ch2, v2 = int(m.group(4) or ch), int(m.group(5) or v1)
                chapter = int(f.stem[-2:])
                if ch2 == ch and ch not in (chapter, chapter - 1):  # a mistyped chapter in the heading
                    ch = ch2 = chapter
                cur = {'start': [ch, v1], 'end': [ch2, v2], 'title': title.strip(' ,.-–—'), 'paras': []}
                sections.append(cur); continue
            if cur is None or italic(p): continue
            # Mark's Bible text sits in span.ind and ends with its reference.
            if p.find(class_=['ind', 'JesusWords']) or re.search(r'(Matthew|Mark|Luke|John) \d+:\d+(-\d+)?\s*$', text): continue
            if re.fullmatch(r'(?i)listen\s*to\s*audio', text): continue
            para = inline(p)
            if para: cur['paras'].append(para)
    return sections

download()
for book, prefix in BOOKS.items():
    sections = parse(book, prefix)
    for section in sections:
        section['paras'] = section['paras'][BIBLE_TEXT_PARAGRAPHS.get((book, *section['start']), 0):]
    # Each section follows on from the last, except over verses Ryle takes with their neighbours.
    for a, b in zip(sections, sections[1:]):
        assert b['start'] in ([a['end'][0], a['end'][1] + 1], [a['end'][0] + 1, 1]) or book == 'Mark', (book, a['end'], b['start'])
    assert all(len(s['paras']) >= 5 for s in sections), book
    (ROOT / 'data' / 'ryle' / f'{book.lower()}.json').write_text(json.dumps(sections, ensure_ascii=False, separators=(',', ':')))
    print(book, len(sections), 'sections')
