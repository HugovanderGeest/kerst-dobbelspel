"""Server: games do not touch each other, everything survives a restart and the limits work."""
import time
import urllib.error
import urllib.request

from common import Server, check, finish

end = int(time.time() * 1000) + 20 * 60000
# a state file from before there were codes: one game, without a name
old = {'counter': 50, 'timer': {'id': 50, 'round': 2, 'end': end}, 'last': None, 'die': {'round': 2, 'id': 49, 'value': 6, 'path': 1, 'start': 0}}
with Server(state=old, MAX_GAMES=6, MAX_VIEWERS=3) as server:
    state = server.state
    throw = lambda game: server.call('throw', game, {})[0]
    stream = lambda: urllib.request.urlopen(server.url + 'api/stream?game=AAAA')
    check('the old state comes along, the timer keeps running', state()['timer']['end'] == end and state()['die']['value'] == 6)
    check('unknown code', state('KTRB')['known'] is False)
    check('throw in A', throw('AAAA') == 200)
    a = state('AAAA')
    check('B and the old game notice nothing', state('BBBB')['die']['id'] == 0 and state()['die']['id'] == 49 and a['known'] and a['die']['start'] > 0)
    server.call('start', 'AAAA', {'round': 3})
    check('timer only in A', state('AAAA')['timer']['round'] == 3 and state('AAAA')['timer']['end'] is None and state('BBBB')['timer'] is None)
    check('lower case is fine', state('aaaa')['timer'] is not None)
    check('strange codes are refused', [throw(c) for c in ('AB', 'ABCDEFGH', 'A%20B', '../x', '__proto__')] == [400] * 5)
    server.restart()
    check('everything runs on after a restart', state('AAAA')['timer']['round'] == 3 and state()['timer']['end'] == end)
    for i in range(12):
        throw(f'X{i:03}')
    check('full: the oldest game without a timer goes, running games stay', state('AAAA')['timer'] and state()['timer'] and not state('X000')['known'] and state('X011')['known'])
    viewers = [stream() for _ in range(3)]
    try:
        stream()
        status = 200
    except urllib.error.HTTPError as error:
        status = error.code
    check('too many phones: a proper 503', status == 503)
    for v in viewers:
        v.close()
    time.sleep(6)
    stream().close()
    check('the place becomes free again', True)
finish()
