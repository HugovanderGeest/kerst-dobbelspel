"""Pause and feedback: the same on every phone, the time is right and what is secret stays secret."""
import time

from common import SOUND_WITHOUT_TAP, Server, check, chrome, finish, open_page, saved_game

now = int(time.time() * 1000)
FORGOTTEN = {**saved_game(at=now - 13 * 36e5), 'timer': {'id': 9, 'round': 2, 'left': 500000}}
seconds = lambda t: int(t.split(':')[0]) * 60 + int(t.split(':')[1])
games = {'ENGG': saved_game((3, now + 75000)), 'VIJF': saved_game((3, now + 240000)), 'OUDP': FORGOTTEN}

with Server(games) as server, chrome(SOUND_WITHOUT_TAP) as browser:
    phone = lambda path: open_page(browser, server.url + path, 393, 710)
    timer = lambda game: server.state(game)['timer']
    pause = lambda game, body: server.call('pause', game, body)[0]
    a, b = phone('?PAUS'), phone('dobbelsteen/?PAUS')
    check('no timer: no pause button at the die', b.locator('.pause:visible').count() == 0)
    a.click('[data-start="2"]')
    b.wait_for_selector('#die .pause')
    a.wait_for_timeout(1300)
    b.click('#die .pause')
    a.wait_for_function('running.paused')
    first = a.inner_text('#time')
    a.wait_for_timeout(2300)
    second = a.inner_text('#time')
    check('pause from the die: the time stands still on the other phone', first == second and 29 * 60 + 50 < seconds(first) < 1800, [first, second])
    check('it is clear that it is paused', a.inner_text('#roundNote') == 'De timer staat op pauze.' and a.inner_text('#running .pause') == 'Verder'
          and b.inner_text('#die .pause') == 'Verder' and a.inner_text('#navTime') == 'Pauze' and 'pauze' in b.inner_text('#bar'), b.inner_text('#bar'))
    c = phone('?PAUS')
    check('joining later: paused as well, same time', c.inner_text('#time') == first and c.inner_text('#running .pause') == 'Verder')
    b.click('#dieButton')
    b.wait_for_function('die.start')
    check('you can throw during the pause', True)
    a.wait_for_timeout(5200)
    check('the screen does not fill by itself while paused', not a.evaluate('isFull()'))
    a.click('#fullButton')
    check('the full screen button works, and says Pauze', a.evaluate('isFull()') and a.inner_text('#tableView p:last-child small') == 'Pauze')
    a.mouse.click(190, 350)
    server.restart()
    a.wait_for_function('state.now > Date.now() - 3000 && stream.readyState === 1')
    check('the pause survives a restart', timer('PAUS').get('paused'))
    a.click('#running .pause')
    b.wait_for_function('!running.paused')
    s = server.state('PAUS')
    left = (s['timer']['end'] - s['now']) / 1000
    check('resume: runs on from the same time', abs(left - seconds(first)) < 1.6, [left, first])
    a.wait_for_timeout(1500)
    check('counts down again', seconds(a.inner_text('#time')) < seconds(first) and a.inner_text('#running .pause') == 'Pauze' and a.inner_text('#roundNote').startswith('Gaat de timer'))
    number = timer('PAUS')['id']
    wrong = [pause('PAUS', x) for x in ({'id': number - 1, 'on': True}, {'id': number, 'on': False}, {'id': number}, {'on': 'yes', 'id': number})]
    check('wrong pauses are refused', wrong == [409, 409, 400, 400], wrong)
    pause('PAUS', {'id': number, 'on': True})
    a.wait_for_function('running.paused')
    a.on('dialog', lambda d: d.accept())
    a.click('#stop')
    a.wait_for_function('!running')
    check('stopping during a pause', a.is_visible('#home') and a.is_visible('#stopped'))

    # round 3
    v = phone('?VIJF')
    v.click('#running .pause')
    v.wait_for_function('running.paused')
    check('round 3 with 4 minutes left: the time stays secret', timer('VIJF')['paused'] is True and v.inner_text('#time') == 'Geheim')
    e = phone('?ENGG')
    e.wait_for_function('phase === 1')
    e.wait_for_function('scarySource && audio.src === scarySource && !audio.paused')
    g = phone('dobbelsteen/?ENGG')
    e.click('#scary .pause')
    e.wait_for_function('running.paused')
    e.wait_for_timeout(300)
    left = timer('ENGG')['paused'] / 1000
    check('countdown paused: monster gone, sound off, time on the screen', e.is_visible('#running') and not e.is_visible('#scary') and e.evaluate('audio.src !== scarySource')
          and e.inner_text('#roundNote') == 'Pauze. Hij wacht op jullie.' and abs(seconds(e.inner_text('#time')) - left) <= 1, [left, e.inner_text('#time')])
    e.wait_for_timeout(2000)
    g.click('#die .pause')
    e.wait_for_function('phase === 1 && !audio.paused && audio.src === scarySource')
    e.wait_for_timeout(500)
    check('resume: the countdown goes on where it was, with the sound in step', e.is_visible('#scary')
          and e.evaluate('Math.abs(audio.currentTime - (120 - secondsLeft())) < .7') and abs(e.evaluate('secondsLeft()') - left) < 3, [left, round(e.evaluate('secondsLeft()'), 1)])
    check('a forgotten pause does not get stuck', timer('OUDP')['paused'] == 500000)

    # feedback
    MESSAGE = 'Hé, de knop "Stop" is <b>te klein</b>.\nGroetjes 🎁'
    h = phone('uitleg/?PAUS')
    h.fill('#feedbackField', f'  {MESSAGE}  ')
    h.click('#feedback .primary')
    h.wait_for_function("$('feedbackResult').textContent")
    check('feedback sent, with a thank you', h.inner_text('#feedbackResult') == 'Dank je. Je bericht is verstuurd.' and not h.is_visible('#feedbackField'))
    saved = server.file('feedback.json')
    check('the text arrived whole, nothing else is saved', saved[0]['text'] == MESSAGE and list(saved[0]) == ['at', 'text'], saved)
    post = lambda data, address: h.request.post(server.url + 'api/feedback', data=data, headers={'x-forwarded-for': address}).status
    wrong = [post(x, '9.9.9.9') for x in ({'text': ''}, {'text': 'x' * 1001}, {'text': 7}, {})]
    check('empty, too long and nonsense are refused', wrong == [400] * 4, wrong)
    many = [post({'text': f'test {k}'}, '1.1.1.1, 9.9.9.9') for k in range(10)]
    check('no more than 8 per hour from one address', many == [200] * 8 + [429] * 2, many)
    check('nobody can read the feedback online', all(h.request.get(server.url + x).status == 404 for x in ('api/feedback', 'feedback.json')))
    h = phone('uitleg/?PAUS')
    h.route('**/api/feedback', lambda route: route.abort())
    h.fill('#feedbackField', 'Blijft dit staan?')
    h.click('#feedback .primary')
    h.wait_for_function("$('feedbackResult').textContent")
    check('no connection: the text stays', h.input_value('#feedbackField') == 'Blijft dit staan?' and 'lukt nu niet' in h.inner_text('#feedbackResult'))
finish()
