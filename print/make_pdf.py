"""Turns print.html into four pdfs and checks them: does everything fit, and are there no words from older rules?"""
import json
import pathlib
import re

import fitz
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
PAGE = (HERE / 'print.html').as_uri()
OUT = HERE / 'out'
VERSIONS = [
    ('', 'own-game.pdf'),
    ('&public=1', 'kerst-dobbelspel.pdf'),
    ('&seated=1', 'own-game-seated.pdf'),
    ('&seated=1&public=1', 'kerst-dobbelspel-zonder-lopen.pdf'),
]

# measures every box in the page; `out` lists what sticks out, in millimeters
MEASURE = """async () => {
  await document.fonts.ready;
  const mm = x => +(x / 3.7795).toFixed(1), out = [], box = e => e.getBoundingClientRect();
  const inside = (outer, kids, name) => document.querySelectorAll(outer).forEach((o, i) => {
    const b = box(o);
    o.querySelectorAll(kids).forEach(k => {
      const r = box(k);
      if (r.bottom > b.bottom + .5 || r.right > b.right + .5 || r.left < b.left - .5 || r.top < b.top - .5) out.push([name, i, k.textContent.slice(0, 40), mm(r.bottom - b.bottom)]);
    });
  });
  inside('.page', 'p,li,h1,h2,h3,.txt,.text,.when,.cap,.note,.cover-foot', 'page');
  inside('.guide', 'li,h2,.warning,svg', 'guide');
  inside('.card .body', 'h3,.text,.when', 'card');
  inside('.rc .in', '.rt,.row span,.txt', 'rule card');
  inside('.round', 'p,.meta,.name', 'round');
  document.querySelectorAll('.card h3, .rc .rt span, .rc .rt small, .round .name, .hero h1').forEach(e => {
    const g = document.createRange(); g.selectNodeContents(e); const r = box(g);
    const edge = e.matches('.rt span') ? box(e.nextElementSibling).left - 6 : e.matches('.hero h1') ? box(document.querySelector('.art')).left : box(e.closest('.body,.in,.round > div')).right;
    if (r.right > edge + .5) out.push(['heading too wide', e.textContent, mm(r.right - edge)]);
  });
  document.querySelectorAll('.rc.b').forEach((c, i) => {
    const s = box(c.querySelector('.site')), g = document.createRange(); g.selectNodeContents([...c.querySelectorAll('.txt')].pop());
    for (const r of g.getClientRects()) if (r.right > s.left - 4 && r.bottom > s.top + 1 && r.left < s.right && r.top < s.bottom) out.push(['text over the qr code', i, mm(r.bottom - s.top)]);
  });
  return { font: [...document.fonts].some(f => f.family.includes('Zilla Slab') && f.status === 'loaded'), out,
    ruleCards: document.querySelectorAll('.rc .in').length, cards: document.querySelectorAll('.card:not(.back)').length, pages: document.querySelectorAll('.page').length };
}"""

# in the game without walking nobody may change seats
WALKING = re.compile(r'van plek|schuif|opschuiven|blijven liggen|nieuwe plek|sta op', re.I)
OLD_WORDS = re.compile(
    r'pakje|cadeaus?\b(?!tje)|linkerbuur|gooi nog|nog een keer|nogmaals|alle dobbelstenen|spiekkaart|bevroren|rijmpje|twee anderen|'
    r'stoelendans|\bduel\b|draagt|kleur(?!en)|kleurenwissel|ogen dicht|\bgroen\b|dobbelstenen|tweede dobbelsteen|aanwijst|aangewezen|'
    r'aanwijzen|nog niet is geweest|slaat de volgende', re.I)

OUT.mkdir(exist_ok=True)
good = True
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page()
    for query, name in VERSIONS:
        page.goto(f'{PAGE}?v=1{query}', wait_until='networkidle')
        found = page.evaluate(MEASURE)
        page.pdf(path=str(OUT / name), prefer_css_page_size=True, print_background=True)
        print(name, json.dumps(found, ensure_ascii=False))
        good &= found['font'] and not found['out']
    browser.close()

for query, name in VERSIONS:
    pdf = fitz.open(OUT / name)
    text = re.sub(r'\s+', ' ', '\n'.join(sheet.get_text() for sheet in pdf))
    wrong = OLD_WORDS.findall(text) + (WALKING.findall(text) if 'seated' in query else [])
    print(name, len(pdf), 'pages, words that should not be there:', wrong)
    good &= not wrong
    for i, sheet in enumerate(pdf, 1):
        sheet.get_pixmap(dpi=110).save(str(OUT / f'{name[:-4]}-{i}.png'))

# the two for the website: smaller, and with a proper title
for name, title in (('kerst-dobbelspel.pdf', 'Kerst dobbelspel: spelregels en actiekaarten'),
                    ('kerst-dobbelspel-zonder-lopen.pdf', 'Kerst dobbelspel zonder lopen: spelregels en actiekaarten')):
    pdf = fitz.open(OUT / name)
    keywords = 'kerst dobbelspel, sinterklaas dobbelspel, cadeau dobbelspel' + (', zonder lopen, ouderen' if 'zonder' in name else '')
    pdf.set_metadata({**pdf.metadata, 'title': title, 'author': 'gohugo.nl', 'subject': 'Dobbelspel met cadeautjes om te printen', 'keywords': keywords})
    pdf.save(HERE / name, garbage=4, deflate=True, deflate_fonts=True)
    print(name, (HERE / name).stat().st_size)
print('ALL GOOD' if good else 'NOT GOOD')
raise SystemExit(not good)
