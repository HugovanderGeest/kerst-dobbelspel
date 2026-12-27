"""Shared by the tests: starts the server on a free port with its own state folder and opens phones in Chrome.

Run a test from the web folder after `python build.py`, for example: python test/games.py
Or run them all: python test/run_all.py
Chrome stays muted and the live site is never touched."""
import json
import os
import pathlib
import re
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from contextlib import contextmanager

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parents[1]
PRINT = WEB.parent / 'print'
SHOTS = WEB / 'test/shots'
SHOTS.mkdir(exist_ok=True)
SOUND_WITHOUT_TAP = '--autoplay-policy=no-user-gesture-required'
failures, page_errors = [], []


def check(name, passed, extra=''):
    print('ok  ' if passed else 'FAIL', name, extra, flush=True)
    if not passed:
        failures.append(name)


def finish():
    check('no errors in the browser', not page_errors, page_errors[:3])
    print(f'NOT GOOD: {failures}' if failures else 'ALL GOOD')
    raise SystemExit(bool(failures))


def saved_game(timer=None, at=None, **die):
    """One game the way the server saves it. The timer is (round, end time)."""
    timer = {'id': 9, 'round': timer[0], 'end': timer[1]} if timer else None
    game = {'counter': 9, 'timer': timer, 'last': None, 'die': {'round': 3, 'id': 8, 'value': 2, 'path': 3, 'start': 1, **die}}
    return {**game, 'at': at} if at else game


class Server:
    def __init__(self, games=None, state=None, **env):
        self.folder = pathlib.Path(tempfile.mkdtemp(prefix='dice-game-'))
        if games or state:
            (self.folder / 'state.json').write_text(json.dumps(state or {'games': games}))
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0))
            port = s.getsockname()[1]
        self.url = f'http://127.0.0.1:{port}/'
        self.env = {**os.environ, 'PORT': str(port), 'STATIC': 'out', 'STATE_DIRECTORY': str(self.folder), **{k: str(v) for k, v in env.items()}}
        self.start()

    def start(self):
        self.process = subprocess.Popen(['node', 'server.mjs'], cwd=WEB, env=self.env, stdout=subprocess.PIPE, text=True)
        self.process.stdout.readline()

    def stop(self):
        self.process.kill()
        self.process.wait()

    def restart(self):
        time.sleep(.3)  # the server saves a moment after every change
        self.stop()
        self.start()

    def __enter__(self):
        return self

    def __exit__(self, *error):
        self.stop()

    def call(self, path, game='', body=None, content_type='application/json'):
        """Returns the status and the answer. With a body it is a POST."""
        data = None if body is None else json.dumps(body).encode()
        request = urllib.request.Request(f'{self.url}api/{path}?game={game}', data=data, headers={'content-type': content_type})
        try:
            with urllib.request.urlopen(request) as answer:
                return answer.status, json.load(answer)
        except urllib.error.HTTPError as error:
            return error.code, json.loads(error.read())

    def state(self, game=''):
        return self.call('state', game)[1]

    def file(self, name):
        return json.loads((self.folder / name).read_text(encoding='utf-8'))


@contextmanager
def chrome(*args, software_gl=False):
    gl = ('--use-angle=swiftshader', '--enable-unsafe-swiftshader') if software_gl else ()
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio', *gl, *args])
        try:
            yield browser
        finally:
            browser.close()


# catches what the page would say and play, so the tests can check it
FAKE_SPEECH = """(() => {
  window.spokenTexts = []; window.playedSounds = [];
  Object.defineProperty(window, 'speechSynthesis', { value: {
    speak(u) { if (u.text.trim()) spokenTexts.push([u.text, u.lang, u.voice && u.voice.lang]); }, cancel() {}, addEventListener() {},
    getVoices: () => [{ lang: 'en-US' }, { lang: 'nl-BE' }, { lang: 'nl_NL' }] } });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { playedSounds.push([this.src, this.loop]); return play.call(this); };
})();"""


def open_page(browser, url, width=390, height=844, *, mobile=None, game=None, stored=None, welcomed=True, on_computer=False,
              ip=None, script='', console=False, context=None, wait='state && die && loaded', timeout=9000, **options):
    """Opens a page and waits until it knows the state of the game. `stored` is what this browser remembers from before."""
    mobile = width < 900 if mobile is None else mobile
    context = context or browser.new_context(viewport={'width': width, 'height': height}, is_mobile=mobile, has_touch=mobile, locale='nl-NL',
                                             extra_http_headers={'x-forwarded-for': ip} if ip else {}, **options)
    page = context.new_page()
    page.set_default_timeout(timeout)
    page.on('pageerror', lambda e: page_errors.append(str(e)))
    if console:
        page.on('console', lambda m: page_errors.append(m.text) if m.type == 'error' else None)
    stored = {**({'welcome': '2'} if welcomed else {}), **({'game': game, 'playedAt': int(time.time() * 1000)} if game else {}), **(stored or {})}
    page.add_init_script(f"""if (!sessionStorage.seeded) {{ sessionStorage.seeded = 1; {'' if on_computer else "sessionStorage.setItem('kerst-pc', '1');"}
      for (const [k, v] of Object.entries({json.dumps(stored)})) localStorage.setItem('kerst-' + k, v); }}""")
    if script:
        page.add_init_script(script)
    page.goto(url)
    page.wait_for_function(wait)
    return page


def flat(text):
    return re.sub(r'[\s\xa0]+', ' ', text)
