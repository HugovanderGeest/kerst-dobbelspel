"""Several phones in one game at the same time. A minute is short here, so round 2 takes a few seconds.

python test/together.py die|timer|end|offline"""
import re
import sys
import time

from common import FAKE_SPEECH, SHOTS, Server, check, chrome, finish, open_page, page_errors

PART = sys.argv[1]
MINUTE = {'offline': 1500, 'timer': 400}.get(PART, 250)
DONE = "!document.getElementById('done').hidden"
FITS = """() => Math.max($('tip').getBoundingClientRect().bottom + scrollY - (innerHeight - $('nav').offsetHeight),
  (document.documentElement.scrollWidth - innerWidth) * 100)"""


def die_part():
    a, b, c = phone('#dobbelsteen'), phone('#dobbelsteen'), phone()
    a.wait_for_timeout(600)
    check('you see how many phones play', '3 telefoons' in c.inner_text('#home'), c.inner_text('.players'))
    a.click('#dieButton')
    b.wait_for_function('isRolling()', timeout=1500)
    check('A throws, the die rolls on B too', True)
    check('C sees that somebody throws', c.inner_text('#home .thrown') == 'Er wordt gegooid')
    b.wait_for_timeout(700)
    x = [p.evaluate('[die.id, die.value, die.path, die.start, Math.round(now() - die.start)]') for p in (a, b)]
    check('same throw, same path', x[0][:4] == x[1][:4], x)
    before = a.evaluate('die.id')
    b.click('#dieButton')
    b.wait_for_timeout(300)
    check('nobody can throw while it rolls', b.evaluate('die.id') == before)
    check('the server refuses that too', server.call('throw', 'TEST', {})[0] == 409)
    for p in (a, b):
        p.wait_for_function("$('task').textContent")
    task = a.inner_text('#task')
    check('same task on both', task == b.inner_text('#task'), task)
    value, tasks = a.evaluate('die.value'), a.evaluate('TASKS')
    check('the task belongs to the throw', task == tasks['1'][value - 1])
    check('only the phone that threw speaks', len(a.evaluate('spokenTexts')) == 1 and not b.evaluate('spokenTexts'), a.evaluate('spokenTexts'))
    check('C sees the result on the start page', tasks['1'][value - 1] in c.inner_text('#home .thrown'), c.inner_text('#home .thrown'))
    d = phone('#dobbelsteen')
    check('joining later: shows the last throw right away, without speaking', d.inner_text('#task') == task and not d.evaluate('spokenTexts'))
    d.click('#readAloud')
    a.wait_for_timeout(2300)
    check('a tip appears when you can throw again', 'volgende worp' in a.inner_text('#tip'))
    b.click('#dieButton')
    a.wait_for_function('isRolling()')
    a.wait_for_function("!isRolling() && $('task').textContent")
    a.wait_for_timeout(200)
    spoken = [len(p.evaluate('spokenTexts')) for p in (a, b, d)]
    check('B throws: B speaks, A does not, D reads everything aloud', spoken == [1, 1, 1], spoken)
    a.click('.choice [data-round="3"]')
    check('the button reacts at once, also right after a throw', a.get_attribute('.choice [data-round="3"]', 'aria-pressed') == 'true' and a.evaluate('die.round') == 1)
    b.wait_for_function('die.round === 3')
    check('choosing a round counts for everybody', b.get_attribute('#die', 'data-round') == '3' and b.inner_text('#task') == 'Tik op de dobbelsteen.')


def timer_part():
    a, b, c = phone('#dobbelsteen'), phone('#dobbelsteen'), phone()
    c.click('[data-start="2"]')
    a.wait_for_function('running', timeout=1500)
    clocks, ends = [p.evaluate('clock()') for p in (a, b, c)], [p.evaluate('running.end') for p in (a, b, c)]
    check('C starts round 2, everybody sees the same time', len(set(ends)) == 1 and c.is_visible('#running') and a.is_visible('#bar'), clocks + [a.inner_text('#bar')])
    check('the die is on round 2 everywhere', a.get_attribute('#die', 'data-round') == '2')
    check('a second start is refused', server.call('start', 'TEST', {'round': 3})[0] == 409)
    e, end = phone(), ends[0]
    check('joining later: shows the running timer', e.is_visible('#running') and e.evaluate('running.end') == end, e.inner_text('#time'))
    time.sleep(.3)  # the server saves a moment after every change
    server.stop()
    a.wait_for_timeout(400)
    server.start()
    a.wait_for_function('stream.readyState === 1')
    check('after a restart the same timer runs on', a.evaluate('running && running.end') == end)
    for p in (a, b, c, e):
        p.wait_for_function(DONE, timeout=max(0, end - time.time() * 1000) + 4000)
    check('alarm on every phone', all('Ronde 2 is klaar' in p.inner_text('#done') for p in (a, b, c, e)), f'{time.time() * 1000 - end:.0f} ms after the end')
    check('the alarm sound repeats', c.evaluate('playedSounds.at(-1)[1] && playedSounds.at(-1)[0] === ALARM'))
    c.click('#soundOff')
    check('sound off is only for that phone', c.is_visible('#home') and a.is_visible('#done'))
    c.click('[data-start="3"]')
    a.wait_for_function('running && running.round === 3')
    check('round 3 starts: the alarm on the other phones stops', a.is_hidden('#done') and e.is_visible('#running') and a.evaluate('!buzzer || audio.src !== ALARM || audio.paused'))
    state = server.state('TEST')
    check('the secret time is nowhere in what phones receive', state['timer']['end'] is None and e.inner_text('#time') == 'Geheim' and not re.search(r'\d:\d\d', e.inner_text('body')), state['timer'])
    c.once('dialog', lambda x: x.dismiss())
    c.click('#stop')
    check('you cannot stop it by accident', c.is_visible('#running'))
    c.once('dialog', lambda x: x.accept())
    c.click('#stop')
    e.wait_for_function('!running', timeout=1500)
    check('stopping counts for everybody, without an alarm', e.is_visible('#home') and e.is_visible('#stopped') and a.is_hidden('#done') and a.is_hidden('#bar'))


def end_part():
    c, e = phone(), phone()
    c.click('[data-start="3"]')
    started = time.time()
    e.wait_for_function(DONE, timeout=MINUTE * 25 + 3000)
    minutes = (time.time() - started) / (MINUTE / 1000)
    check('round 3 ends between 15 and 25 minutes', 14.5 < minutes < 26.5, f'{minutes:.1f} minutes')
    g = phone()
    check('just too late: you see Stop!', g.is_visible('#done'))
    g.click('#soundOff')
    g.reload()
    g.wait_for_function('state')
    check('not again after closing it and a refresh', g.is_visible('#home'))
    check('another website cannot take part', server.call('throw', 'TEST', {}, 'text/plain')[0] == 415)
    wrong = [server.call(*x)[0] for x in (('round', 'TEST', {'round': 9}), ('start', 'TEST', {'round': 1}), ('stop', 'TEST', {'id': 1}), ('constructor', 'TEST', {}))]
    check('nonsense is refused', wrong == [400, 400, 409, 404], wrong)


def offline_part():
    c = phone()
    server.stop()
    c.wait_for_timeout(3300)
    check('a message when the connection is gone', c.is_visible('#message'), c.inner_text('#message'))
    server.start()
    c.wait_for_function("$('message').hidden")
    check('the message goes away by itself', True)
    page_errors[:] = [e for e in page_errors if 'net::ERR' not in e]
    # fits on small screens, with a running timer and the longest task
    server.call('start', 'TEST', {'round': 3})
    for w, h in ((360, 640), (375, 667), (390, 844), (1280, 800)):
        p, worst = phone('#dobbelsteen', w, h), 0
        for r in (1, 2, 3):
            for n in range(1, 7):
                p.evaluate(f"die = {{ ...die, round: {r}, value: {n} }}; showThrow(false); $('tip').textContent = 'Tik voor de volgende worp.'")
                worst = max(worst, p.evaluate(FITS))
        check(f'fits without scrolling {w}x{h}', worst <= 0, worst)
        p.screenshot(path=SHOTS / f'die-{w}.png')
        p.context.close()
    check('works with reduced motion', phone('#dobbelsteen', reduced_motion='reduce').is_visible('#dieButton'))


with Server(MINUTE_MS=MINUTE, READ_MS=2000) as server, chrome(software_gl=True) as browser:
    phone = lambda path='', w=390, h=844, **k: open_page(browser, server.url + path, w, h, mobile=True, game='TEST', script=FAKE_SPEECH, console=True, **k)
    {'die': die_part, 'timer': timer_part, 'end': end_part, 'offline': offline_part}[PART]()
    if PART in ('timer', 'offline'):  # these stop the server on purpose
        page_errors[:] = [e for e in page_errors if 'net::ERR' not in e]
finish()
