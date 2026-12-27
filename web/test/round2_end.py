"""Round 2 ends with: open everything that is still wrapped. A real timer of the server that runs out, on four sizes."""
import time

from common import SHOTS, Server, check, chrome, finish, open_page, saved_game

LAYOUT = """(() => { const g = document.createRange(); g.selectNodeContents($('doneText')); const q = g.getBoundingClientRect(),
  buttons = [...document.querySelectorAll('#done button')].filter(k => k.offsetParent).map(k => k.getBoundingClientRect());
  return [q.left >= 0, q.right <= innerWidth, q.top >= 0, buttons.every(k => k.top >= q.bottom || k.bottom <= q.top), buttons.every(k => k.bottom <= innerHeight + 1)]; })()"""
with Server({'WWLK': saved_game((2, int(time.time() * 1000) + 20000), round=2, value=5)}) as server, chrome() as browser:
    pages = [(w, open_page(browser, server.url + '?WWLK', w, h, wait='!!running')) for w, h in ((320, 568), (390, 844), (844, 390), (1280, 720))]
    note = pages[1][1].inner_text('#roundNote')
    check('during round 2', note == 'Gaat de timer af? Open alles wat nog dicht is.', note)
    for w, p in pages:
        p.wait_for_function("!document.getElementById('done').hidden", timeout=30000)
        layout = p.evaluate(LAYOUT)
        check(f'end of round 2, {w} wide', p.inner_text('#doneText') == 'Ronde 2 is klaar. Open nu alles wat nog dicht is.' and all(layout), layout)
        p.screenshot(path=SHOTS / f'round2-end-{w}.png')
finish()
