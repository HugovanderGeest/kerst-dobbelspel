"""The stop button never hides behind the menu, and the last 2 minutes fill the screen on every size."""
import time

from common import SHOTS, SOUND_WITHOUT_TAP, Server, check, chrome, finish, open_page, saved_game

now = int(time.time() * 1000)
timers = {'LANG': (3, now + 20 * 60000), 'TWEE': (2, now + 20 * 60000), 'ZEVEN': (3, now + 110000), 'VEER': (3, now + 80000), 'TIEN': (3, now + 48000)}
with Server({code: saved_game(timer) for code, timer in timers.items()}) as server:
    for sound in (False, True):
        with chrome(*([SOUND_WITHOUT_TAP] if sound else [])) as browser:
            phone = lambda code, w, h: open_page(browser, f'{server.url}?{code}', w, h, wait='state && die && running')
            if sound:
                pages = [phone(code, w, h) for w, h in ((390, 664), (360, 560), (844, 390)) for code in ('ZEVEN', 'VEER', 'TIEN')]
                pages[-1].wait_for_timeout(5600)
                for i, p in enumerate(pages):
                    check('full screen without the menu', p.evaluate('isFull()') and not p.is_visible('#nav'))
                    p.screenshot(path=SHOTS / f'countdown-{i}.png')
            for w, h in ((320, 568), (360, 560), (390, 664), (844, 390), (1280, 800)):
                for code in ('LANG', 'TWEE'):
                    p = phone(code, w, h)
                    p.wait_for_timeout(350)
                    stop, nav, overflow, top = p.evaluate("[$('stop').getBoundingClientRect().bottom, $('nav').getBoundingClientRect().top, document.documentElement.scrollWidth - innerWidth, $('roundName').getBoundingClientRect().top].map(Math.round)")
                    check(f'stop button is free {w}x{h} {code} sound={sound}', stop <= nav - 4 and overflow <= 0 and top >= 0, [stop, nav, overflow, top])
                    p.context.close()
finish()
