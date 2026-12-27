"""The game without walking.

python test/seated.py state|text|layout"""
import re
import sys
import time

import fitz
from common import FAKE_SPEECH, PRINT, SHOTS, WEB, Server, check, chrome, finish, flat, open_page, saved_game

PART = sys.argv[1]
WALKING = re.compile(r'van plek|schui|blijven liggen|andere plek|nieuwe plek', re.I)
SWITCH, RULES_SWITCH = '#home [role=switch]', '#seatedRow [role=switch]'
OPEN_CHAPTERS = "[...document.querySelectorAll('details[open] h2')].map(x => x.textContent)"


def state_part():
    seated = lambda game: server.state(game)['seated']
    check('an old saved game without the choice: normal', seated('OUDE') is False and server.state('OUDE')['die']['round'] == 2)
    check('unknown game: normal', seated('ABCD') is False)
    check('printed cards: STERZIT is on right away', seated('STERZIT') is True and seated('STER') is False)
    check('nonsense is refused', [server.call('seated', 'RARE', x)[0] for x in ({}, {'on': 1}, {'on': 'yes'})] == [400] * 3)
    a, b, c = phone(), phone(), phone(game='ANDR')
    check('starts as the normal game', a.get_attribute(SWITCH, 'aria-checked') == 'false' and not a.evaluate('seated'))
    a.click(SWITCH)
    b.wait_for_function('seated')
    c.wait_for_timeout(300)
    check('on for everybody in the game', a.evaluate('seated') and b.get_attribute(SWITCH, 'aria-checked') == 'true' and not c.evaluate('seated'))
    check('a message on both phones', all(p.is_visible('#message') and p.inner_text('#message') == 'Zonder lopen staat aan. Iedereen blijft zitten.' for p in (a, b)), b.inner_text('#message'))
    check('the print button gives the other pdf', a.get_attribute('#pdf', 'href') == '/kerst-dobbelspel-zonder-lopen.pdf' and 'zonder lopen' in a.inner_text('#pdf') and c.get_attribute('#pdf', 'href') == '/kerst-dobbelspel.pdf')
    a.wait_for_timeout(3600)
    check('the message goes away by itself', a.is_hidden('#message'))
    d = phone('?zit', game='NIEU')
    d.wait_for_function('seated')
    check('/?zit turns it on in your own game', d.evaluate('CODE') == 'NIEU' and d.url == server.url and seated('NIEU'))
    d.click('#nav >> text=Dobbelsteen')
    d.reload()
    d.wait_for_function('state && die')
    check('stays on after a refresh', d.evaluate('seated'))
    d.click('#nav >> text=Timer')
    d.click(SWITCH)
    d.wait_for_function('!seated')
    d.reload()
    d.wait_for_function('state && die')
    d.wait_for_timeout(300)
    check('turned off stays off after a refresh', not d.evaluate('seated'))
    phone('?ZIT', game='HOOF').wait_for_function('seated')
    check('capitals are fine', True)
    k = phone('?STERZIT')
    check('printed card: without walking right away', k.evaluate('CODE') == 'STERZIT' and k.evaluate('seated'))
    w = phone('?zit', game=None, welcomed=False)
    w.wait_for_selector('#hello[open]')
    code = w.evaluate('CODE')
    check('new visitor: the greeting explains it, with a code of your own', w.is_visible('#helloJoin') and w.inner_text('#helloJoin') == 'Jullie spelen zonder lopen. Iedereen blijft zitten.'
          and re.fullmatch('[A-Z]{4}', code) and code != 'ZIT', w.inner_text('#helloJoin'))


def text_part():
    printed = ' '.join(flat(sheet.get_text()) for sheet in fitz.open(PRINT / 'kerst-dobbelspel-zonder-lopen.pdf'))
    a = phone('uitleg/')
    rules_text = lambda: a.evaluate("$('allRules').textContent")
    check('first the normal rules', 'Van plek ruilen' in a.inner_text('#allRules'))
    a.click('summary >> text=Ronde 1')
    a.click('summary >> text=Actiekaarten')
    a.click(RULES_SWITCH)
    a.wait_for_function('seated')
    check('what was open stays open', a.evaluate(OPEN_CHAPTERS) == ['Ronde 1: Verzamelen', 'Actiekaarten'], a.evaluate(OPEN_CHAPTERS))
    lines = a.evaluate('RULES.filter(s => !s.site).flatMap(s => s.lines.flatMap(r => [r.t, r.heading].filter(Boolean)))')
    known = ('Past er niemand? Of passen er meer mensen? Kies zelf.', 'Beste actiekaarten in deze ronde')
    missing = [x for x in lines if flat(x) not in printed and x not in known and 'op deze website' not in x and not re.fullmatch(r'[\w ,?]+ en [\w ?]+\.', x)]
    check(f'{len(lines)} texts are the same as in the printed game', not missing, missing)
    check('the headings too', all(t in printed or t == 'Actiekaarten' for t in a.evaluate('RULES.filter(s => !s.site && !s.round).map(s => s.title)')))
    check('nobody has to change seats', not WALKING.search(rules_text()) and not WALKING.search(printed), WALKING.findall(rules_text()))
    check('9 cards, Doorgeven instead of Opschuiven', a.evaluate("document.querySelectorAll('#allRules .card svg').length") == 9 and 'Doorgeven' in rules_text() and 'Opschuiven' not in rules_text())
    check('the pdf has the same tasks', all(flat(t) in printed for tasks in a.evaluate('Object.values(TASKS)') for t in tasks))
    check('it mentions a bag or box', 'Een tas of doos per persoon' in rules_text())

    def search(words):
        a.fill('#search', words)
        return a.evaluate("[...document.querySelectorAll('#results h2, #results li')].map(e => e.tagName === 'H2' ? '# ' + e.textContent : e.textContent.trim())")

    for words, expected in {'3': 'Ruil al je cadeautjes', 'ronde 3 5': 'door naar rechts', 'doorgeven': 'Doorgeven', 'blijf zitten': 'via de anderen door', 'zonder lopen': 'Zet Zonder lopen aan',
                            'rolstoel': 'Zet Zonder lopen aan', 'tas': 'Een tas of doos', 'bril': 'zoals een bril', 'ver weg': 'via de anderen'}.items():
        found = search(words)
        check(f'search for "{words}"', any(expected in x for x in found), found[:4])
    check('the switch is gone while searching', a.is_hidden('#seatedRow'))
    a.click('#clear')
    check('and then back again', a.is_visible('#seatedRow'))
    a.click(RULES_SWITCH)
    a.wait_for_function('!seated')
    check('off: the normal rules are back', 'Van plek ruilen' in a.inner_text('#allRules') and 'Opschuiven' in rules_text() and 'Een tas of doos' not in rules_text())
    check('the normal game: searching finds the switch', any('Zet Zonder lopen aan' in x for x in search('rolstoel')))
    b = phone('dobbelsteen/', game='LEES')
    listed = lambda: b.evaluate("[...document.querySelectorAll('#article .throws li > span:last-child')].map(e => e.textContent)")
    tasks = lambda n: [t for tasks in b.evaluate(f'Object.values(GAMES[{n}].tasks)') for t in tasks]
    check('the list below the die: normal', listed() == tasks(0))
    b.evaluate('chooseSeated(true)')
    b.wait_for_function('seated')
    check('the list below the die changes too', listed() == tasks(1))
    different = [(i // 6 + 1, i % 6 + 1) for i, (x, y) in enumerate(zip(tasks(0), tasks(1))) if x != y]
    check('only the throws with walking are different', different == [(1, 3), (3, 3), (3, 5)], different)
    article = (WEB / 'out/zonder-lopen/index.html').read_text(encoding='utf-8')
    check('the article names all three', all(tasks(1)[(r - 1) * 6 + n - 1] in article for r, n in different))


def layout_part():
    no_overflow = 'document.documentElement.scrollWidth - innerWidth'
    for w, h in ((320, 568), (360, 640), (390, 844), (844, 390), (1280, 800)):
        p, worst = phone('', w, h, game=f'T{w}'), 0
        p.click(SWITCH)
        p.wait_for_function('seated')
        p.evaluate("showMessage('')")
        r = p.evaluate("""(() => { const box = e => e.getBoundingClientRect(), k = document.querySelector('#home [role=switch]'), t = box(k.querySelector('b')), s = box(k.querySelector('.toggle')), v = box(k), b = box(document.querySelector('#togetherButton b'));
          return [document.documentElement.scrollWidth - innerWidth, Math.abs(t.left - b.left) < 1, s.right <= v.right + .5, s.width >= 55]; })()""")
        check(f'start page {w}x{h}', r[0] <= 0 and all(r[1:]), r)
        p.screenshot(path=SHOTS / f'seated-home-{w}.png')
        p.click('#nav >> text=Uitleg')
        p.wait_for_timeout(200)
        check(f'rules {w}', p.evaluate(no_overflow) <= 0)
        p.screenshot(path=SHOTS / f'seated-rules-{w}.png')
        p.click('#nav >> text=Dobbelsteen')
        for r in (1, 2, 3):
            for n in range(1, 7):
                p.evaluate(f'die = {{ ...die, round: {r}, value: {n} }}; showThrow(false)')
                worst = max(worst, p.evaluate("Math.max(document.querySelector('#die .below').getBoundingClientRect().bottom + scrollY - (innerHeight - $('nav').offsetHeight), (document.documentElement.scrollWidth - innerWidth) * 100)"))
        check(f'the die fits with the new tasks {w}x{h}', worst <= 0, worst)
        p.screenshot(path=SHOTS / f'seated-die-{w}.png')
        p.context.close()
        article = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 900).new_page()
        article.goto(server.url + 'zonder-lopen/')
        article.evaluate('document.fonts.ready')
        check(f'article {w}', article.evaluate(no_overflow) <= 0)
        article.context.close()


old_game = {k: v for k, v in saved_game(at=int(time.time() * 1000), round=2).items() if k != 'seated'}
with Server({'OUDE': old_game}, READ_MS=50) as server, chrome(software_gl=True) as browser:
    phone = lambda path='', w=390, h=844, game='TEST', **k: open_page(browser, server.url + path, w, h, game=game, script=FAKE_SPEECH, console=True, timeout=6000, **k)
    {'state': state_part, 'text': text_part, 'layout': layout_part}[PART]()
finish()
