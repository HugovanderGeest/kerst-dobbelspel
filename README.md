<p align="center">
  <img src="docs/logo.svg" width="128" alt="">
</p>

<h1 align="center">Kerst dobbelspel</h1>

<p align="center">
  <b>The Dutch Christmas dice game with presents, on your phone. Everyone at the table sees the same timer and the same die.</b>
</p>

<p align="center">
  <a href="https://kerst.gohugo.nl"><img src="https://img.shields.io/badge/play-kerst.gohugo.nl-00704a?style=flat-square" alt="Play at kerst.gohugo.nl"></a>
  <img src="https://img.shields.io/badge/platform-any%20browser-00704a?style=flat-square" alt="Platform: any browser">
  <img src="https://img.shields.io/badge/built%20with-JavaScript%2C%20Node-00704a?style=flat-square" alt="Built with JavaScript and Node">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-00704a?style=flat-square" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="https://kerst.gohugo.nl"><b>Play it</b></a> ·
  <a href="print/kerst-dobbelspel.pdf">Print it</a> ·
  <a href="#the-game">The game</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="https://github.com/HugovanderGeest/kerst-dobbelspel/issues/new?title=Idea%3A%20">Suggest something</a> ·
  <a href="https://github.com/HugovanderGeest/kerst-dobbelspel/issues/new?title=Problem%3A%20">Report a problem</a>
</p>

<p align="center">
  <a href="https://kerst.gohugo.nl"><img src="docs/phones.png" alt="Four phone screens: the start page with three rounds, the timer of round two, the green die with what you have to do, and the rules"></a>
</p>

I made this for Christmas 2026. It keeps the time, throws the die and knows the rules, so nobody at the table has to. The game itself is in Dutch.

## The game

Everybody brings a few small presents and puts them in the middle. You take turns with the die, and what you throw says what you do.

1. Collect: take presents from the middle until it is empty.
2. Swap: 30 minutes of trading, stealing and opening.
3. Steal: nobody knows when this round ends. What you hold when the alarm goes off is yours.

## What it does

- One person opens the page, the rest scan a QR code. From then on every phone shows the same time and the same throw.
- The die is 3D and says out loud what you have to do.
- When a round is over your phone gets a notification, also when the screen is off, if you allow that.
- There is a version without walking, for people who would rather stay in their chair.
- You can print everything on paper, including cards with an extra action.
- It works in the browser. There is no account and nothing to install, though you can put it on your home screen.

## Run it yourself

You need Node, Python 3 and Chrome.

```bash
pip install playwright
git clone https://github.com/HugovanderGeest/kerst-dobbelspel.git
cd kerst-dobbelspel/web
python build.py
```

That puts the site in `web/out`. Start it with a port and that folder:

```bash
PORT=3000 STATIC=out node server.mjs
```

Then open http://127.0.0.1:3000. Set `STATE_DIRECTORY` to a folder if games have to survive a restart.

## How it works

`print/build.py` makes the printed game. The website takes its tasks and cards from there, so paper and phone always say the same. `web/build.py` puts each page into a single HTML file with the CSS, the JavaScript and the icons in it. The start page is 43 kB when compressed.

`web/server.mjs` is one file and uses no npm packages. It decides the throws and the end times, and sends them to the phones over server-sent events. It also signs and encrypts the push notifications itself. The die is drawn with WebGL 2, without a library.

The code is in English. The texts on the site and on the cards are in Dutch, like the game.

## Tests

The tests start their own server and open the game on several simulated phones at once. All of them together take about three minutes:

```bash
pip install pymupdf pillow numpy opencv-python-headless
cd web
python test/run_all.py
```

You can also run one, like `python test/games.py`. `test/fairness.mjs` checks if the die is fair. In its latest run it threw 22,054 times, and each number came up between 16.3% and 17.2% of the time.

## License

[MIT](LICENSE). Use it, change it and share it, as long as the license stays with it. The font is [Zilla Slab](https://github.com/mozilla/zilla-slab) by Mozilla, under the SIL Open Font License.
