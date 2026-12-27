"""Menu and rules: every line is the same as in the printed pdf, the search works and everything fits."""
import re

import fitz
from common import FAKE_SPEECH, PRINT, SHOTS, Server, check, chrome, finish, flat, open_page

NUMBERS = ['', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes']
FITS = """() => Math.max($('tip').getBoundingClientRect().bottom + scrollY - (innerHeight - $('nav').offsetHeight),
  (document.documentElement.scrollWidth - innerWidth) * 100)"""
printed = ' '.join(flat(sheet.get_text()) for sheet in fitz.open(PRINT / 'kerst-dobbelspel.pdf'))

with Server(MINUTE_MS=60000) as server, chrome(software_gl=True) as browser:
    phone = lambda path='', w=390, h=844: open_page(browser, server.url + path, w, h, game='TEST', script=FAKE_SPEECH, console=True, timeout=6000)
    a = phone()
    check('starts on the timer', a.is_visible('#home') and a.inner_text('#nav [aria-current]') == 'Timer')
    a.click('#nav >> text=Dobbelsteen')
    a.wait_for_selector('#die')
    check('menu: die', a.is_visible('#die') and a.inner_text('#nav [aria-current]') == 'Dobbelsteen')
    a.click('#nav >> text=Uitleg')
    a.wait_for_selector('#rules')
    check('menu: rules', a.is_visible('#rules') and a.is_hidden('#die'))
    a.screenshot(path=SHOTS / 'rules.png')
    check('the current round is open', a.evaluate("[...document.querySelectorAll('details[open] h2')].map(x => x.textContent)") == ['Ronde 1: Verzamelen'])
    lines = a.evaluate('RULES.filter(s => !s.site).flatMap(s => s.lines.flatMap(r => [r.t, r.heading].filter(Boolean)))')
    missing = [x for x in lines if flat(x) not in printed and x != 'Beste actiekaarten in deze ronde' and 'op deze website' not in x and not re.fullmatch(r'[\w ,?]+ en [\w ?]+\.', x)]
    check(f'{len(lines)} texts are the same as in the printed game', not missing, missing)
    check('9 cards with a drawing', a.evaluate("document.querySelectorAll('#allRules .card svg').length") == 9)

    def search(words):
        a.fill('#search', words)
        return a.evaluate("[...document.querySelectorAll('#results h2, #results li')].map(e => e.tagName === 'H2' ? '# ' + e.textContent : e.textContent.trim())")

    tasks = a.evaluate('TASKS')
    for n in range(1, 7):
        for words in (str(n), NUMBERS[n], f'dobbelsteen {n}', f'ik gooi een {n}', f'nummer {n}'):
            found = search(words)
            throws = [x for x in found if re.match(r'Gooi je \d:', x)]
            good = all(any(x.endswith(tasks[r][n - 1]) for x in found) for r in '123') and len(throws) == 3 and all(x[8] == str(n) for x in throws)
            if not good:
                check(f'search for "{words}"', False, found)
    check('searching for every number, in 5 ways', True)
    for words, expected in {
        'ronde 2': 'Zet een timer op 30 minuten', 'ronde 2 4': tasks['2'][3], 'r3 6': tasks['3'][5], 'steel': tasks['3'][5], 'stelen': 'Dubbel stelen', 'ruil': tasks['2'][2],
        'kado': tasks['1'][4], 'schild': 'Schild', 'timer': 'Een spelleider', 'joker': 'Doe wat er bij de 6', 'einde': 'Eigen cadeautje terug', 'kaarten': '2 kaarten in je hand',
        'kring': 'Ga in een kring', 'links': 'naar links', 'kadoojes': tasks['1'][4], 'shild': 'Schild', 'cadeutje': tasks['1'][4], 'opschuive': 'Opschuiven',
        'dobelsteen': 'Geef de dobbelsteen', 'wie begint': 'jongste begint', 'raad het': 'Raad wat er in iemands', 'klok': 'met de klok mee', 'hoeveel kaarten': '2 kaarten',
        'actiekaarten': 'Dubbel stelen', 'hoe lang duurt ronde 1': '45 minuten', 'ronde 3 timer': 'geheime timer', 'wat als ik niks heb': 'maar heb je niks',
        'van plek ruilen': 'Neem je actiekaarten mee', 'powerups': '2 kaarten in je hand',
    }.items():
        found = search(words)
        check(f'search for "{words}"', any(expected in x for x in found), f'{sum(not x.startswith("#") for x in found)} lines')
    found = search('ronde 2')
    check('ronde 2 only gives round 2', [x for x in found if x[0] == '#'] == ['# Ronde 2: Ruilen'] and len(found) == 9, len(found))
    found = search('ronde 2 4')
    check('ronde 2 with a 4 gives 1 line', len(found) == 2, found)
    found = search('steel')
    check('steel only gives lines about stealing', all(re.search('stee?l', x, re.I) for x in found if x[0] != '#'), len(found))
    a.click('text=Alles van Ronde 3: Stelen')
    check('the button opens the whole chapter', a.is_visible('#allRules') and a.evaluate('RULES.find(s => s.round === 3).box.open'))
    check('nonsense gives a proper message', search('xyzq') == [] and a.is_visible('.none'))
    search('<b>steel')
    check('no html from the search field', a.locator('#results b b').count() == 0 and a.evaluate("!$('results').innerHTML.includes('&lt;b>steel')"))
    a.click('#clear')
    check('clearing shows everything again', a.is_visible('#allRules') and a.is_hidden('#results'))
    a.click('#numbers button >> nth=3')
    check('a tap on a small die searches', a.input_value('#search') == '4' and a.get_attribute('#numbers button >> nth=3', 'aria-pressed') == 'true', a.inner_text('#resultCount'))
    a.screenshot(path=SHOTS / 'rules-search.png')
    a.click('#clear')
    a.click('summary >> text=Actiekaarten')
    a.click('summary >> text=Ronde 1')
    a.wait_for_timeout(300)
    a.evaluate("document.querySelectorAll('details')[5].scrollIntoView(); scrollBy(0, -140)")
    a.wait_for_timeout(200)
    y = a.evaluate('scrollY')
    a.click('#nav >> text=Dobbelsteen')
    a.click('#nav >> text=Uitleg')
    a.wait_for_timeout(200)
    check('the rules remember where you were', abs(a.evaluate('scrollY') - y) < 3 and y > 50, y)
    a.go_back()
    check('the back button works', a.is_visible('#die'))
    a.click('#nav >> text=Uitleg')

    # a timer runs while somebody reads the rules
    b = phone()
    b.click('[data-start="2"]')
    a.wait_for_function('running')
    a.wait_for_timeout(400)
    check('the timer starts: the rules stay open, the time is in the menu', a.is_visible('#rules') and re.match(r'Timer (30:00|29:5\d)', a.inner_text('#navTime')), a.inner_text('#navTime'))
    a.click('#nav >> text=Timer')
    a.wait_for_selector('#running')
    check('timer on the screen', a.is_visible('#running'))
    a.click('#nav >> text=Uitleg')
    for w, h in ((320, 568), (360, 560), (360, 640), (375, 553), (390, 844), (1280, 800)):
        p, worst = phone('#dobbelsteen', w, h), 0
        for r in (1, 2, 3):
            for n in range(1, 7):
                p.evaluate(f"die = {{ ...die, round: {r}, value: {n} }}; showThrow(false); $('tip').textContent = 'Tik voor de volgende worp.'")
                worst = max(worst, p.evaluate(FITS))
        check(f'the die fits {w}x{h}', worst <= 0, worst)
        p.evaluate("location.hash = 'uitleg'")
        p.wait_for_selector('#rules')
        p.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
        check(f'the rules are not too wide {w}', p.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)
        p.context.close()
    p = phone('uitleg/')
    check('the address /uitleg works', p.is_visible('#rules'), p.url)
    a.evaluate('finished(1, 2, now())')
    check('Stop! covers the rules too, without a menu', a.is_visible('#done') and a.is_hidden('#nav') and a.is_hidden('#rules'))
finish()
