/* ---- the last 2 minutes of round 3. The phone gets the end time well before that and counts down by itself,
   so it is still right when the connection drops. Until then it only says Geheim. */
const SCARY_TIME = 120; let phase = 0, scarySource = null, makingScary = false, scarySecond = -1; // phase 1 = last 2 minutes, 2 = last 10 seconds (then on every page)
const secondsLeft = () => (running.end - now()) / 1000, isScary = () => !!running && !running.paused && running.round === 3 && !!running.end && secondsLeft() <= SCARY_TIME, scaryClock = s => s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : String(s);
const SCARY_LINES = [[110, 'De laatste twee minuten.'], [98, 'Hoor je dat?'], [86, 'Er kijkt iemand mee.'], [74, 'Nu kijken er meer.'], [62, 'Hij heeft hoorns.'], [48, 'Hij komt dichterbij.'], [33, 'Hij komt voor jouw cadeautjes.'], [30, ''], [20, 'Hij ruikt jou.'], [10, 'Niet omkijken.'], [-9, '']];
const BLACKOUT = [32, 31]; // everything goes dark for a moment
/* sound: a music box with a sad Jingle Bells, a heart that beats faster and faster, a ticking clock and violins out of tune */
function makeScary(done) {
  const HZ = 11025, beats = []; for (let t = .5; t < SCARY_TIME - .6;) { beats.push(t); t += 1.2 - .82 * Math.pow(t / SCARY_TIME, 1.5); }
  const M = { 1046.5: 1046.5, 1174.7: 1174.7, 1318.5: 1244.5, 1396.9: 1396.9, 1568: 1568 }, playThrough = (start, tempo, pitch) => SONG.map(n => ({ start: start + (n.start - 1) / BEAT * tempo, hz: M[n.hz] * pitch })), musicBox = [...playThrough(2, .8, 1), ...playThrough(58, .74, .944)];
  let s = 0, d = 0, f1 = 0, f2 = 0, f3 = 0; const silentFrom = SCARY_TIME - BLACKOUT[0], silentUntil = SCARY_TIME - BLACKOUT[1] + 1;
  wavGently(SCARY_TIME, t => {
    while (s < beats.length - 1 && t >= beats[s + 1]) s++; while (d < musicBox.length - 1 && t >= musicBox[d + 1].start) d++;
    if (t > SCARY_TIME - .55 || (t > silentFrom && t < silentUntil)) return 0; // completely silent
    const p = t / SCARY_TIME; let u = 0;
    const thump = x => x < 0 || x > .3 ? 0 : Math.tanh(4 * Math.sin(2 * Math.PI * (75 * x + 5 * (1 - Math.exp(-x * 22))))) * Math.exp(-x * 15), h = t - beats[s]; u += (.42 + .3 * p) * (thump(h) + .7 * thump(h - .19));
    const n = t - musicBox[d].start; if (n >= 0 && n < 2.2) { const w = musicBox[d].hz * (1 + (.003 + .006 * p) * Math.sin(5 * t)) * 2 * Math.PI * n; u += .3 * Math.exp(-n * 2.6) * Math.min(1, n / .004) * (Math.sin(w) + .4 * Math.sin(2.76 * w) * Math.exp(-n * 9)); }
    const k = t % 1; if (k < .05) u += (.16 + .3 * p) * Math.sin(2 * Math.PI * (Math.floor(t) % 2 ? 1700 : 2100) * k) * Math.exp(-k * 90);
    if (t > 55) { const q = (t - 55) / 65, hz = 330 * Math.pow(2, 1.5 * q * q); f1 += hz / HZ; f2 += hz * 1.062 / HZ; f3 += hz * 1.59 / HZ; const z = x => 2 * (x % 1) - 1; u += .34 * q * q * (.6 + .4 * Math.sin(2 * Math.PI * (6 + 5 * q) * t)) * (z(f1) + z(f2) + z(f3)) / 1.6; }
    const b = t - silentUntil; if (b >= 0 && b < 1.6) u += 1.5 * Math.exp(-b * 3) * (Math.random() * 2 - 1 + Math.sin(2 * Math.PI * (180 * b - 40 * b * b))); // the bang after the silence
    return 30500 * Math.tanh(2.6 * u);
  }, HZ, done);
}
const prepareScary = () => { if (!makingScary) { makingScary = true; makeScary(u => { scarySource = u; }); } return scarySource; };
function playScary() { const p = play(scarySource, false); audio.currentTime = Math.max(0, SCARY_TIME - secondsLeft()); return p; }
const EYE_SPOTS = [[13, 16, 1], [86, 12, .8], [9, 45, .7], [90, 40, 1.1], [14, 76, 1.2], [84, 73, .9], [50, 6, .7], [32, 87, .8], [68, 88, 1]];
$('scaryEyes').innerHTML = EYE_SPOTS.map(([x, y, s], i) => `<svg viewBox="0 0 60 24" style="left:${x}%;top:${y}%;width:${s * 58}px;animation-delay:-${i * 1.3}s" aria-hidden="true"><path d="M2 4 26 14Q12 24 2 4ZM58 4 34 14Q48 24 58 4Z"/></svg>`).join('');
/* every tick: number, monster, eyes, text, voice */
function showScary() {
  const r = secondsLeft(), sec = Math.max(0, Math.ceil(r)), next = r <= 10 ? 2 : 1;
  if (phase !== next) { if (!phase) { clearInterval(ticker); ticker = setInterval(refresh, 100); } phase = next; showHome(); }
  const source = prepareScary(); if (source && r > .3) { if (audio.src !== source) playScary().catch(() => {}); else if (!audio.paused && !audio.seeking && Math.abs(audio.currentTime - (SCARY_TIME - r)) > .5) audio.currentTime = Math.max(0, SCARY_TIME - r); }
  $('scaryTip').hidden = !audio.paused || r < 1; if (sec === scarySecond) return; scarySecond = sec; const between = (a, b) => sec <= a && sec > b;
  const p = 1 - sec / SCARY_TIME, t = scaryClock(sec); $('scaryTime').textContent = t; $('scaryTime').classList.toggle('long', sec >= 60); $('scary').classList.toggle('final', sec <= 10); $('scary').classList.toggle('dark', sec <= BLACKOUT[0] && sec >= BLACKOUT[1]); document.title = 'Nog ' + t;
  $('monster').style.transform = `translate(-50%, -50%) scale(${(.26 + 2.14 * Math.pow(p, 2.2) + (sec < BLACKOUT[1] ? .12 : 0)).toFixed(3)})`; $('monster').classList.toggle('grins', sec <= 48);
  [...$('scaryEyes').children].forEach((e, i) => e.classList.toggle('show', sec <= 107 - i * 9)); $('spider').classList.toggle('show', between(94, 58) || between(29, 13)); $('bat').classList.toggle('show', between(82, 74) || between(54, 46) || between(20, 10));
  all('.claw').forEach(e => e.classList.toggle('show', sec <= 24)); const z = SCARY_LINES.find(([v]) => sec > v)[1]; if ($('scaryLine').textContent !== z) $('scaryLine').textContent = z;
  if (sec && !$('scary').classList.contains('dark')) vibrate(sec <= 10 ? [90, 60, 140] : [40, 110, 40]);
  if (sec <= 10 && sec && speech && !speech.speaking) { const voice = pickVoice(); if (voice) { const u = new SpeechSynthesisUtterance(['', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien'][sec]); u.lang = 'nl-NL'; u.voice = voice; u.pitch = .1; u.rate = .9; u.onend = u.onerror = () => { if (isScary() && scarySource && audio.paused && secondsLeft() > .8) playScary().catch(() => {}); }; speech.speak(u); } }
}
const stopScary = () => { phase = 0; scarySecond = -1; };
