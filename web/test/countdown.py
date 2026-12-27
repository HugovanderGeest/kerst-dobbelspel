"""Pieces of the last 2 minutes of round 3.

python test/countdown.py start|middle|end"""
import base64
import io
import re
import sys
import time
import wave

import numpy as np
from common import FAKE_SPEECH, SHOTS, Server, check, chrome, finish, open_page, saved_game

PART = sys.argv[1]
end = int(time.time() * 1000) + {'start': 135, 'middle': 47, 'end': 24}[PART] * 1000
left = lambda: end / 1000 - time.time()
READ_SOUND = """fetch(scarySource).then(r => r.arrayBuffer()).then(b => { let s = ''; const u = new Uint8Array(b);
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); })"""


def wait_until(seconds):
    a.wait_for_timeout(max(0, (left() - seconds) * 1000) + 80)


def start_part():
    check('the phone knows the end already, but does not show it', a.evaluate('running.end') == end and a.inner_text('#time') == 'Geheim' and 'geheim' in b.inner_text('#bar')
          and not re.search(r'\d:\d\d', a.inner_text('body') + b.inner_text('body')), f'{left():.1f} s left')
    a.wait_for_function('phase === 1', polling=50, timeout=30000)
    check('changes at 2 minutes', abs(left() - 120) < .5, f'{left():.2f} s')
    a.wait_for_timeout(300)
    check('large time 2:00', a.inner_text('#scaryTime') in ('2:00', '1:59'), [a.inner_text('#scaryTime'), b.inner_text('#bar'), b.inner_text('#navTime')])
    check('B can still throw', b.is_visible('#dieButton'))
    a.wait_for_function('scarySource')
    a.wait_for_timeout(900)
    check('the sound is in step', a.evaluate('!audio.paused && Math.abs(audio.currentTime - (120 - secondsLeft())) < .6'), a.evaluate('[audio.currentTime, 120 - secondsLeft()].map(x => +x.toFixed(2))'))
    sound = np.frombuffer(wave.open(io.BytesIO(base64.b64decode(a.evaluate(READ_SOUND)))).readframes(9 ** 9), dtype=np.int16).astype(float)
    loudness = lambda start, stop: int(np.sqrt((sound[int(start * 11025):int(stop * 11025)] ** 2).mean()))
    check('silence, a bang, silence', loudness(88.1, 89.9) == 0 and loudness(90, 90.4) > 9000 and loudness(119.5, 120) == 0, [loudness(i * 10, i * 10 + 10) for i in range(12)])


def middle_part():
    check('joining later: the countdown right away', a.is_visible('#scary'))
    for seconds in (41, 31.6, 16):
        wait_until(seconds)
        a.screenshot(path=SHOTS / f'countdown-{seconds:.0f}s.png')
    b.click('#dieButton')
    b.wait_for_timeout(300)
    check('B still throws', b.evaluate('isRolling()'))


def end_part():
    wait_until(6)
    check('the last 10 seconds on every page', all(p.is_visible('#scary') and p.is_hidden('#nav') for p in (a, b, c)))
    a.wait_for_function("!$('done').hidden", timeout=12000)
    late = -left() * 1000
    a.wait_for_timeout(300)
    check('then Stop!, flashing, the Christmas song', all(p.is_visible('#done') and p.evaluate("audio.src === ALARM && !audio.paused && document.body.classList.contains('blink')") for p in (a, b, c)), f'{late:.0f} ms after zero')
    check('the voice counts down', [x[0] for x in a.evaluate('spokenTexts')][-3:] == ['drie', 'twee', 'een'])
    a.click('#soundOff')
    a.click('[data-start="3"]')
    a.wait_for_function('running')
    a.wait_for_timeout(300)
    check('a new round is secret again', a.is_visible('#running') and a.evaluate('phase === 0 && running.end === null'))


with Server({'TEST': saved_game((3, end), value=4)}) as server, chrome(software_gl=True) as browser:
    def phone(path='', w=390, h=844):
        page = open_page(browser, server.url + path, w, h, mobile=False, game='TEST', script=FAKE_SPEECH, wait='state && die && running', timeout=12000)
        page.mouse.click(*((6, 430) if path else (180, 3)))  # a tap, so the page may make sound
        return page

    a, c, b = phone(), phone('', 360, 560), phone('#dobbelsteen')
    {'start': start_part, 'middle': middle_part, 'end': end_part}[PART]()
    check('nothing outside the screen', all(p.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0 for p in (a, c)))
finish()
