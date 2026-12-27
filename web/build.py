"""Builds the site in out/: three app pages and three articles, plus the sitemap, the pictures and the pdfs.

Every page is one HTML file with the CSS, the JavaScript and the icons in it. All tasks, cards and
drawings come from the printed game, so paper and phone always say the same."""
import html
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
SRC, OUT, PRINT = HERE / 'src', HERE / 'out', HERE.parent / 'print'
sys.path.insert(0, str(SRC))
import texts  # noqa: E402

SITE = 'https://kerst.gohugo.nl'
UPDATED = '2026-12-25'
NAME = 'Kerst dobbelspel'
PORT = '3599'
LINKS = [('', NAME), ('sinterklaas', 'Sinterklaas dobbelspel'), ('cadeau-dobbelspel', 'Cadeau dobbelspel'),
         ('zonder-lopen', 'Dobbelspel zonder lopen'), ('dobbelsteen', 'Online dobbelsteen'), ('uitleg', 'Alle regels')]
BUTTONS = ('<div class="rounds"><a class="round r1" href="/"><span><b>Start het spel</b>Met een timer voor elke ronde</span></a>'
           '<a class="round r3" href="/dobbelsteen/"><span><b>Gooi de dobbelsteen</b>Hij zegt wat je moet doen</span></a></div>')

# what the printed game knows: the tasks per round, the action cards and their drawings
READ_PRINT = """({
  faces: ROUNDS.map(r => r.faces),
  cards: Object.keys(TYPES).filter(k => DECK.includes(k)).map(k => ({ name: TYPES[k].name, text: TYPES[k].text, art: k })),
  art: ICONS,
})"""


def source(name):
    return (SRC / name).read_text(encoding='utf-8')


def to_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def write(path, text):
    file = OUT / path
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(text, encoding='utf-8', newline='\n')


def url(path):
    return f'{SITE}/{path}/' if path else SITE + '/'


def read_printed_game():
    """Returns the normal game, the game without walking, and the drawings of the cards."""
    subprocess.run([sys.executable, 'build.py'], cwd=PRINT, check=True, stdout=subprocess.DEVNULL)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page()
        printed = []
        for query in ('', '?seated'):
            page.goto((PRINT / 'print.html').as_uri() + query, wait_until='domcontentloaded')
            printed.append(page.evaluate(READ_PRINT))
        browser.close()

    games = []
    for one in printed:
        # split on <b>, so every second piece is bold
        bold = {str(r): [re.split(r'</?b>', re.sub(r'</?i>', '', face)) for face in faces] for r, faces in enumerate(one['faces'], 1)}
        tasks = {r: [''.join(pieces) for pieces in faces] for r, faces in bold.items()}
        assert len(one['cards']) == 9 and all(len(faces) == 6 for faces in bold.values())
        assert not re.search('<|&', json.dumps([tasks, one['cards']]))
        games.append({'tasks': tasks, 'bold': bold, 'cards': one['cards']})

    used = {card['art'] for one in printed for card in one['cards']}
    art = {k: re.sub(r'(\d\.\d*?[1-9])0+(?=\D)|(\d)\.0+(?=\D)', r'\1\2', v).replace('<svg ', '<svg aria-hidden="true" ')
           for k, v in printed[1]['art'].items() if k in used}
    return games, art


def script(games, art, pages):
    titles = {'timer': pages['']['title'], 'die': pages['dobbelsteen']['title'], 'rules': pages['uitleg']['title']}
    sound = source('sound.js').replace('/*GAMES*/', to_json(games))
    code = source('page.js')
    for mark, text in {
        'SOUND': sound + source('throw.mjs').replace('export function', 'function') + source('die.js'),
        'RULES': source('rules.js').replace('/*ART*/', to_json(art)),
        'COUNTDOWN': source('countdown.js'),
        'FULLSCREEN': source('fullscreen.js'),
        'GROUP': source('group.js'),
        'APP': source('app.js'),
        'TITLES': to_json(titles),
    }.items():
        code = code.replace(f'/*{mark}*/', text)
    assert '</script' not in code and not re.search(r'/\*[A-Z]+\*/', code)
    return code


def structured_data(path, page, home):
    """What search engines read about the page, see schema.org."""
    here, site = url(path), {'@id': SITE + '/#site'}
    graph = [
        {'@type': 'WebSite', **site, 'url': SITE + '/', 'name': NAME, 'alternateName': ['Cadeau dobbelspel', 'Kado dobbelspel'], 'inLanguage': 'nl'},
        {'@type': 'WebPage', '@id': here, 'url': here, 'name': page['title'], 'description': page['description'], 'inLanguage': 'nl',
         'isPartOf': site, 'dateModified': UPDATED},
    ]
    if path in ('', 'dobbelsteen'):
        graph.append({'@type': 'WebApplication', 'name': NAME, 'url': SITE + '/', 'applicationCategory': 'GameApplication', 'operatingSystem': 'Alle',
                      'inLanguage': 'nl', 'isAccessibleForFree': True, 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'EUR'},
                      'description': home['description'], 'image': SITE + '/og.png'})
    if path:
        graph.append({'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': NAME, 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': page['crumb'], 'item': here}]})
    if page.get('questions'):
        graph.append({'@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in page['questions']]})
    return to_json({'@context': 'https://schema.org', '@graph': graph})


def head(path, page, home):
    title, description = html.escape(page['title']), html.escape(page['description'])
    return f'''<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url(path)}">
<meta name="theme-color" content="#ffffff" id="themeColor">
<link rel="icon" href="/favicon.ico?v=2" sizes="48x48"><link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2"><link rel="manifest" href="/manifest.json">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Dobbelspel"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="preload" href="/zilla-slab-700.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/zilla-slab-500.woff2" as="font" type="font/woff2" crossorigin>
<meta property="og:type" content="website"><meta property="og:locale" content="nl_NL"><meta property="og:site_name" content="{NAME}"><meta property="og:url" content="{url(path)}"><meta property="og:title" content="{title}"><meta property="og:description" content="{description}"><meta property="og:image" content="{SITE}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Dobbelspel met cadeautjes: timer, dobbelsteen en regels"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{structured_data(path, page, home)}</script>'''


def footer(path):
    links = ''.join(f'<li><a href="/{k + "/" if k else ""}">{name}</a></li>' for k, name in LINKS if k != path)
    return '<footer class="footer">' + (f'<ul>{links}</ul>' if path else '') + '<p>Gemaakt door <a href="https://gohugo.nl/">gohugo.nl</a></p></footer>'


def article_page(path, page, text):
    """A page to read: the same style and menu, without the script."""
    style = text[:text.index('</style>')]
    menu = re.search(r'<nav id="nav".*?</nav>', text, re.S)[0].replace('id="navTime"', '')
    body = page['article'].replace('BUTTONS', page.get('buttons', BUTTONS))
    return (f'{style}</style>\n</head>\n<body>\n<main class="article" style="display:block;min-height:0"><h1>{page["h1"]}</h1>'
            f'{body}{footer(path)}</main>\n{menu}\n</body>\n</html>\n')


def app_page(path, page, text, code):
    article = f'<section id="article" class="article" data-page="{page["page"]}">{page["article"]}{footer(path)}</section>' if page['article'] else ''
    text = text.replace('<!--FOOTER-->', footer('uitleg')).replace('<!--ARTICLE-->', article).replace('/*SCRIPT*/', code)
    if page['start'] != 'home':
        text = text.replace('<main id="home">', '<main id="home" hidden>')
        text, count = re.subn(rf'(<main id="{page["start"]}"[^>]*?) hidden>', r'\1>', text)
        assert count == 1
    return text


def write_rules():
    """Puts the rules in the page itself, so search engines can read them without running the script."""
    env = {**os.environ, 'PORT': PORT, 'STATIC': 'out'}
    server = subprocess.Popen(['node', 'server.mjs'], cwd=HERE, env=env, stdout=subprocess.PIPE, text=True)
    server.stdout.readline()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
            page = browser.new_page()
            page.goto(f'http://127.0.0.1:{PORT}/uitleg/')
            page.wait_for_function('state && die')
            rules = page.evaluate("(() => { buildRules(); return $('allRules').innerHTML; })()")
            browser.close()
    finally:
        server.kill()
    text = (OUT / 'uitleg/index.html').read_text(encoding='utf-8')
    empty = '<div id="allRules"></div>'
    assert text.count(empty) == 1 and len(rules) > 9000
    write('uitleg/index.html', text.replace(empty, empty[:-6] + rules.replace(' open=""', '') + '</div>'))


def main():
    games, art = read_printed_game()
    pages = texts.pages(games[0]['bold'], games[1]['bold'])
    code = script(games, art, pages)
    base = source('base.html').replace('/*STYLE*/', source('style.css').strip('\n'))

    shutil.rmtree(OUT, ignore_errors=True)
    for path, page in pages.items():
        text = base.replace('<!--HEAD-->', head(path, page, pages['']))
        text = article_page(path, page, text) if page.get('standalone') else app_page(path, page, text, code)
        write(f'{path}/index.html' if path else 'index.html', text)

    for file in [*(SRC / 'static').iterdir(), SRC / 'sw.js', SRC / '.htaccess', *PRINT.glob('*.pdf')]:
        shutil.copyfile(file, OUT / file.name)
    write('robots.txt', f'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {SITE}/sitemap.xml\n')
    addresses = [url(path) for path in pages] + [f'{SITE}/{name}.pdf' for name in ('kerst-dobbelspel', 'kerst-dobbelspel-zonder-lopen')]
    write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
          + ''.join(f'<url><loc>{address}</loc><lastmod>{UPDATED}</lastmod></url>\n' for address in addresses) + '</urlset>\n')
    # the server sends the same manifest, with the code of the game in it
    manifest = re.search(r'const MANIFEST = (\{.*\});', (HERE / 'server.mjs').read_text(encoding='utf-8')).group(1)
    write('manifest.json', json.dumps(json.loads(manifest), ensure_ascii=False))
    write_rules()

    for file in sorted(OUT.rglob('*')):
        if file.is_file():
            print(f'{file.stat().st_size:>8}', file.relative_to(OUT).as_posix())


if __name__ == '__main__':
    main()
