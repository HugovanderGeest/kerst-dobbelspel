"""The app on your home screen: greeting, steps for each phone, icons, and the manifest with the code of the game."""
import io

from common import SHOTS, Server, check, chrome, finish, open_page
from PIL import Image

IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
NO_PUSH = 'delete window.PushManager;'
AS_APP = "Object.defineProperty(navigator, 'standalone', { value: true });"
INSTALL_PROMPT = """(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.asked = 1; return Promise.resolve(); };
  e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); })()"""

with Server() as server, chrome() as browser:
    def phone(path, agent, script='', w=390, h=664):
        page = open_page(browser, server.url + path, w, h, mobile=True, welcomed=False, script=script, user_agent=agent, timeout=6000)
        page.wait_for_timeout(600)
        return page

    get = browser.new_context().request.get
    manifest = get(server.url + 'api/manifest?game=kkkk').json()
    check('the manifest starts in the right game', manifest['start_url'] == '/?app=KKKK' and {**manifest, 'start_url': '/'} == get(server.url + 'manifest.json').json())
    check('the app opens without the bar of the browser', manifest['display'] == 'standalone' and manifest['id'] == '/')
    for icon in manifest['icons']:
        image = Image.open(io.BytesIO(get(server.url + icon['src'].lstrip('/')).body()))
        check('icon ' + icon['src'], f'{image.width}x{image.height}' == icon['sizes'])

    a = phone('?KKKK', IPHONE, NO_PUSH)
    check('iPhone: the greeting points to the home screen', a.is_visible('#helloApp') and a.inner_text('#helloDo') == 'Zet op mijn beginscherm' and not a.is_visible('#rulesFirst'))
    check('iPhone uses the manifest with the code', a.evaluate("document.querySelector('link[rel=manifest]').href") == server.url + 'api/manifest?game=KKKK')
    a.click('#helloDo')
    a.wait_for_timeout(200)
    check('iPhone: only the iPhone steps', a.is_visible('#ios') and not a.is_visible('#android') and not a.is_visible('#notifyButton') and 'beginscherm staat' in a.inner_text('#notifyText'))
    a.screenshot(path=SHOTS / 'app-iphone.png')
    check('the dialog starts at the top', a.evaluate("$('appDialog').scrollTop") == 0)
    a.click('#appDialog .close')
    a.reload()
    a.wait_for_timeout(700)
    check('the greeting comes only once', not a.is_visible('#hello'))

    b = phone('', ANDROID)
    b.click('#helloDo')
    b.wait_for_timeout(200)
    check('Android: only the Android steps', b.is_visible('#android') and not b.is_visible('#ios') and b.is_visible('#notifyButton'))
    b.screenshot(path=SHOTS / 'app-android.png')
    b.evaluate(INSTALL_PROMPT)
    check('Android: a button that does it right away', b.is_visible('#install') and not b.is_visible('#steps'))
    b.click('#install')
    b.wait_for_function('window.asked === 1')
    b.evaluate("dispatchEvent(new Event('appinstalled'))")
    check('after that: done', 'Gelukt' in b.inner_text('#appIntro'))

    c = phone('?app=KKKK', IPHONE, AS_APP)
    check('the app from the home screen is in the right game', c.evaluate('CODE') == 'KKKK' and c.evaluate('location.search') == '')
    check('the app asks for notifications', c.inner_text('#helloDo') == 'Meldingen aanzetten' and 'meldingen' in c.inner_text('#helloApp'))
    c.click('#hello .close')
    c.wait_for_timeout(150)
    check('the row is then called Meldingen', c.inner_text('#appName') == 'Meldingen')
    c.click('#appButton')
    c.wait_for_timeout(150)
    check('no steps any more in the app', not c.is_visible('#steps'))
    c.click('#appDialog .close')
    c.goto(server.url + '?LLLL')
    c.wait_for_function('state')
    c.goto(server.url + '?app=KKKK')
    c.wait_for_function('state')
    check('chose another game: that stays', c.evaluate('CODE') == 'LLLL')
    for w, h in ((320, 568), (360, 640), (844, 390)):
        p = phone('', IPHONE, NO_PUSH, w, h)
        sizes = p.evaluate("[$('hello').scrollHeight, $('hello').clientHeight, document.documentElement.scrollWidth, innerWidth]")
        check(f'the greeting fits on {w}x{h}', sizes[0] <= sizes[1] + 1 and sizes[2] <= sizes[3], sizes)
finish()
