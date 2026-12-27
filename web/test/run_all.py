"""Runs all tests, a few at a time, and shows what failed. Takes about 3 minutes. First run `python build.py`."""
import os
import pathlib
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).resolve().parent
TESTS = ['countdown.py start', 'countdown.py middle', 'countdown.py end', 'together.py die', 'together.py timer', 'together.py end', 'together.py offline',
         'wifi.py strangers', 'wifi.py same', 'wifi.py stale', 'join.py', 'pause.py', 'fullscreen.py', 'computer.py', 'round2_end.py', 'games.py', 'seated.py state',
         'seated.py text', 'seated.py layout', 'app.py', 'voice.py', 'rules.py', 'alignment.py', 'buttons.py', 'die_top.py', 'push.mjs', 'paths.mjs']
ALONE = ['fairness.mjs']  # this one keeps the server very busy


def run(test):
    name, *part = test.split()
    started = time.time()
    done = subprocess.run(['node' if name.endswith('.mjs') else sys.executable, str(HERE / name), *part], cwd=HERE.parent, capture_output=True, text=True, encoding='utf-8',
                          env={**os.environ, 'PYTHONIOENCODING': 'utf-8'})
    lines = done.stdout.splitlines()
    print(f'{"ok  " if done.returncode == 0 else "FAIL"} {test}: {sum(x.startswith("ok") for x in lines)} checks, {time.time() - started:.0f} s', flush=True)
    if done.returncode:
        print('\n'.join('     ' + x[:300] for x in lines + done.stderr.splitlines()[-4:] if not x.startswith('ok')), flush=True)
    return done.returncode == 0


wanted = sys.argv[1:]
pick = lambda tests: [t for t in tests if not wanted or any(w in t for w in wanted)]
with ThreadPoolExecutor(4) as pool:
    good = all(list(pool.map(run, pick(TESTS))))
good = all([run(t) for t in pick(ALONE)]) and good
print('ALL GOOD' if good else 'NOT GOOD')
raise SystemExit(not good)
