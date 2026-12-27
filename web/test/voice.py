"""Does the voice say the right sentence with every throw? The speech is caught, so there is no sound."""
from common import FAKE_SPEECH, Server, check, chrome, finish, open_page

with Server() as server, chrome() as browser:
    page = open_page(browser, server.url + 'dobbelsteen/', mobile=False, script=FAKE_SPEECH)
    for r in (1, 2, 3, 1, 2, 3):
        page.click(f'.choice button:nth-child({r})')
        page.wait_for_timeout(250)
        page.wait_for_function('Date.now() >= freeAt() + 60')
        count = page.evaluate('spokenTexts.length')
        page.click('#dieButton')
        page.wait_for_function(f'spokenTexts.length > {count}')
        page.wait_for_timeout(300)
        said, task = page.evaluate('spokenTexts.at(-1)'), ' '.join(page.inner_text('#task').split())
        check(f'round {r}', said[0].endswith('. ' + task) and said[2] == 'nl_NL', said)
finish()
