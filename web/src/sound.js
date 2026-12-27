/* Sound: a plain audio element, because an iPhone plays that in silent mode too.
   During a round it plays a file you cannot hear. That keeps the page awake. */
function wavHeader(n, hz) {
  const b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (p, t) => [...t].forEach((c, i) => b.setUint8(p + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, hz, true); b.setUint32(28, hz * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true); return b;
}
const wavUrl = b => URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
function wav(seconds, wave, hz = 22050) {
  const n = Math.round(hz * seconds), b = wavHeader(n, hz); for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, wave(i / hz, i), true); return wavUrl(b);
}
/* make long sounds in small pieces, so the page does not freeze */
function wavGently(seconds, wave, hz, done) {
  const n = Math.round(hz * seconds), b = wavHeader(n, hz); let i = 0;
  (function chunk() { const end = Math.min(n, i + 12000); for (; i < end; i++) b.setInt16(44 + i * 2, wave(i / hz, i), true); if (i < n) setTimeout(chunk, 4); else done(wavUrl(b)); })();
}
const SILENCE = wav(2, (t, i) => i % 2);
/* Four loud beeps and then the chorus of Jingle Bells (1857, public domain). High notes, because phones are loudest there. */
const BEAT = .25, SONG = (() => {
  const HZ = { C: 1046.5, D: 1174.7, E: 1318.5, F: 1396.9, G: 1568 }, opening = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 ';
  let t = 1; return (opening + 'E1 D1 D1 E1 D2 G2 ' + opening + 'G1 G1 F1 D1 C4').split(' ').map(n => { const duration = n.slice(1) * BEAT, note = { start: t, end: t + duration, hz: HZ[n[0]] }; t += duration; return note; });
})();
let songIndex = 0, ALARM = null; const alarmReady = new Promise(done => setTimeout(wavGently, 900, SONG.at(-1).end + .5, (t, i) => {
  if (!i) songIndex = 0;
  if (t < 1) { const k = Math.floor(t / .2), since = t % .2; return k > 3 || since > .16 ? 0 : 30000 * Math.min(1, since / .008, (.16 - since) / .02) * Math.tanh(2.5 * Math.sin(2 * Math.PI * (k % 2 ? 1175 : 880) * t)); }
  while (songIndex < SONG.length - 1 && t >= SONG[songIndex].end) songIndex++;
  const n = SONG[songIndex], since = t - n.start, untilEnd = n.end - .02 - t, f = 2 * Math.PI * n.hz * since, sinceBeat = (t - 1) % BEAT; if (t >= n.end) return 0;
  const tone = Math.tanh(2.2 * (Math.sin(f) + .35 * Math.sin(2 * f) + .3 * Math.sin(f / 2))) * Math.max(0, Math.min(1, since / .006, untilEnd / .03)) * (.72 + .28 * Math.exp(-since * 5));
  return 27500 * tone + 4500 * (Math.random() * 2 - 1) * Math.exp(-sinceBeat * 28); // plus little bells on every beat
}, 22050, u => { ALARM = u; done(); }));
const playAlarm = (loop = true) => ALARM ? play(ALARM, loop) : alarmReady.then(() => play(ALARM, loop));
const audio = new Audio(); audio.loop = true;
const play = (source, loop = true) => { audio.loop = loop; audio.src = source; return audio.play(); };

const vibrate = p => { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(p); };
// 0 = the normal game, 1 = without walking. Everything comes from the printed game
const GAMES = /*GAMES*/; let TASKS = GAMES[0].tasks;
const NUMBER_WORDS = ['', 'Een', 'Twee', 'Drie', 'Vier', 'Vijf', 'Zes'], PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
