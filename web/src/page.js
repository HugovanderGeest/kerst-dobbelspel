/* ---- shared state: the server decides, every phone draws */
const $ = id => document.getElementById(id), all = q => document.querySelectorAll(q), MINUTE = 60000;
const ROUNDS = {
  2: { name: 'Ronde 2: Ruilen', note: 'Gaat de timer af? Open alles wat nog dicht is.', ending: 'Ronde 2 is klaar. Open nu alles wat nog dicht is.' },
  3: { name: 'Ronde 3: Stelen', note: 'Niemand weet hoe lang. De laatste 2\u00a0minuten zie je.', ending: 'Het spel is klaar. Alles op jouw plek is van jou.' },
};
const COLORS = { 1: '#00704A', 2: '#1F4FB5', 3: '#D8281E' };
const TITLES = /*TITLES*/;
/*SOUND*/
let state = null, running = null, die = null, ticker = 0, buzzer = 0, alarmOff = 0, screenLock = null, myThrow = 0, throwing = false;
/* every phone clock is a bit off. The largest of the last samples had the least delay. */
let samples = [], clockOffset = 0; const now = () => Date.now() + clockOffset;
/* every part has its own address. The old addresses with a hash still work. */
const PATHS = { timer: '/', die: '/dobbelsteen/', rules: '/uitleg/' }, HASHES = { '#timer': 'timer', '#dobbelsteen': 'die', '#uitleg': 'rules' };
const currentPage = () => location.pathname.startsWith('/dobbelsteen') ? 'die' : location.pathname.startsWith('/uitleg') ? 'rules' : 'timer';
const fromHash = () => { const p = HASHES[location.hash]; if (p) history.replaceState(null, '', PATHS[p] + location.search); };
const go = p => { if (p !== currentPage()) history.pushState(null, '', PATHS[p] + location.search); route(); }, setTitle = () => { document.title = TITLES[currentPage()]; };

/* ---- connection */
let stream = null, lastMessage = 0, offlineTimer = 0, pollTimer = 0, pollCount = 0;
// too busy for an open connection? Then ask for the state every few seconds
function startPolling() { if (!pollTimer) pollTimer = setInterval(() => { fetchState(); if (++pollCount % 10 === 0) { clearInterval(pollTimer); pollTimer = 0; connect(); } }, 2500); }
function connect() {
  if (stream) stream.close(); lastMessage = Date.now(); stream = new EventSource(api('stream') + (onComputer ? '&pc=1' : ''));
  stream.onmessage = e => receive(JSON.parse(e.data)); stream.onerror = () => { if (!offlineTimer) offlineTimer = setTimeout(() => showMessage('Geen verbinding. Ik probeer het opnieuw.'), 2500); if (stream.readyState === 2) startPolling(); };
  stream.onopen = () => { clearInterval(pollTimer); pollTimer = 0; };
}
const fetchState = () => fetch(api('state'), { cache: 'no-store' }).then(r => r.json()).then(receive).catch(() => {});
async function send(action, body = {}) {
  try { const r = await fetch(api(action), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const s = await r.json(); if (!s.now) showMessage('Het lukt nu niet. Probeer het zo nog eens.', 4000); return { ok: r.ok, s }; }
  catch { showMessage('Geen verbinding. Probeer het nog eens.', 3000); return { ok: false }; }
}
let messageTimer = 0; function showMessage(t, brief) { clearTimeout(messageTimer); $('message').textContent = t; $('message').hidden = !t; if (brief) messageTimer = setTimeout(() => showMessage(''), brief); }
// the phone was locked, or the connection went quiet
setInterval(() => { if (!document.hidden && Date.now() - lastMessage > 12500) { connect(); fetchState(); } }, 1500); // the server sends something every 5 seconds
const wakeUp = () => { if (document.hidden) return; if (expired() && !running) return location.reload(); samples = []; connect(); fetchState(); if (running || !$('die').hidden) keepAwake(); refresh(); };
document.addEventListener('visibilitychange', wakeUp); addEventListener('online', wakeUp); addEventListener('pageshow', e => { if (e.persisted) wakeUp(); });

function receive(s) {
  if (!s || !s.now || !s.die) return; lastMessage = Date.now(); clearTimeout(offlineTimer); offlineTimer = 0; if ($('message').textContent.startsWith('Geen verbinding. Ik')) showMessage('');
  samples = [...samples, s.now - Date.now()].slice(-6); clockOffset = Math.max(...samples);
  if (state && s.now < state.now) return; const previous = state; state = s;
  if (!!s.seated !== seated) { setSeated(!!s.seated); if (previous) showMessage(seated ? 'Zonder lopen staat aan. Iedereen blijft zitten.' : 'Zonder lopen staat uit.', 3500); }
  if (!previous && sharedCode && s.viewers > 1 && remember('welcome') === '2') showMessage('Gelukt. Je doet mee.', 3500);
  if (wantsSeated) { wantsSeated = false; if (!seated) chooseSeated(true); }
  const l = s.last;
  if (s.timer) { if (!running || running.id !== s.timer.id || !running.paused !== !s.timer.paused) timerStarts(s.timer); else if (s.timer.end && !running.end) { running = s.timer; prepareScary(); refresh(); } }
  else if (running) { if (l && l.id === running.id && l.how === 'stopped') timerStopped(); else finished(l ? l.id : running.id, running.round, l ? l.at : now()); }
  else if (!previous && l && l.how === 'done' && now() - l.at < 30000 && remember('seen') !== CODE + l.id) finished(l.id, l.round, l.at);
  if (s.timer || (die && die.id !== s.die.id)) touchGame(); if (!die || die.id !== s.die.id) newThrow(s.die);
  if (s.nearby !== undefined && !$('neighbour').open) { neighbour = s.nearby; if ($('together').open) showNeighbour(); askToJoin(); }
  const n = s.viewers + (pollTimer ? 1 : 0), m = n > 1 ? `Nu op ${n} telefoons` : `Nu alleen op deze ${onComputer ? 'computer' : 'telefoon'}`; all('.players').forEach(e => { if (e.textContent !== m) e.textContent = m; });
}
/* the game without walking: whoever turns it on, turns it on for every phone in the game */
let seated = false, wantsSeated = false;
const chooseSeated = async on => receive((await send('seated', { on })).s);
function setSeated(on) {
  seated = on; ({ tasks: TASKS, bold: BOLD, cards: CARDS } = GAMES[+on]); all('[role="switch"]').forEach(k => k.setAttribute('aria-checked', on));
  $('pdf').href = on ? '/kerst-dobbelspel-zonder-lopen.pdf' : '/kerst-dobbelspel.pdf'; $('pdfNote').textContent = on ? 'Kaarten en regels zonder lopen' : 'Alle kaarten en regels in een pdf';
  for (const r of [1, 2, 3]) all(`#article .k${r} li > span:last-child`).forEach((e, i) => e.replaceChildren(...boldParts(r, i + 1)));
  makeRules(); if (die && die.start && !isRolling()) showThrow(false);
}
function remember(k, v) { try { if (v === undefined) return localStorage.getItem('kerst-' + k); localStorage.setItem('kerst-' + k, v); } catch { return null; } }

/*FULLSCREEN*/
/* ---- timer */
async function keepAwake() { try { if (!screenLock || screenLock.released) screenLock = await navigator.wakeLock.request('screen'); } catch {} }
function show(id, round) { for (const m of ['home', 'running', 'scary', 'done', 'die', 'rules']) $(m).hidden = m !== id; if (id === 'scary' || id === 'done') closeDialogs(); const article = $('article'); if (article) article.hidden = article.dataset.page !== { home: 'timer', die: 'die' }[id]; const wasFull = bodyClasses.contains('full'); document.body.className = id === 'scary' ? 'scary' : round ? 'r' + round : ''; $('nav').hidden = id === 'done' || phase === 2; all('#nav a').forEach(a => { if (a.dataset.page === currentPage()) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); if (id === 'die') { resize(); animate(); } if (id === 'rules') openRules(); updateFull(id, wasFull); }
const showHome = () => { const p = currentPage(); if (phase === 2 || (phase && p === 'timer')) show('scary'); else if (p !== 'timer') show(p); else if (running) show('running', running.round); else show('home'); };
const msLeft = () => running.paused || running.end - now(); // while paused the server sends how much time is left
const clock = () => { const s = Math.max(0, Math.ceil(msLeft() / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function refresh() {
  if (!running) return; if (isScary()) showScary();
  if (running.end) {
    const t = clock(); if (running.round === 2 && $('time').textContent !== t) { $('time').textContent = t; document.title = t + ' ronde 2'; updateTable(); }
    // no connection at the end: the timer goes off anyway
    if (now() - running.end > 2500 && Date.now() - lastMessage > 2500) return finished(running.id, running.round, running.end);
  }
  updateBar();
}
function timerStarts(t) {
  if (phase === 2) hush(); running = t; stopScary(); silenceAlarm(); if (t.round === 3) setTimeout(prepareScary, 2500); $('stopped').hidden = true; const r = ROUNDS[t.round], secret = t.round === 3 && !(t.paused > 1);
  $('roundName').textContent = r.name; $('roundNote').textContent = !t.paused ? r.note : t.paused > 1 && t.round === 3 ? 'Pauze. Hij wacht op jullie.' : 'De timer staat op pauze.'; all('.pause').forEach(k => { k.classList.toggle('resume', !!t.paused); k.lastElementChild.textContent = t.paused ? 'Verder' : 'Pauze'; }); $('time').textContent = secret ? 'Geheim' : clock(); $('time').classList.toggle('word', secret); $('tableView').classList.toggle('word', secret); all('#tableView small').forEach(k => { k.textContent = t.paused ? 'Pauze' : r.name; }); updateTable(); document.title = t.paused ? 'Pauze' : r.name;
  showHome();
  play(SILENCE).then(() => { $('soundButton').hidden = true; }).catch(e => { if (e.name === 'NotAllowedError') $('soundButton').hidden = false; });
  keepAwake(); clearInterval(ticker); if (!t.paused) ticker = setInterval(refresh, 250); refresh();
}
const silenceAlarm = () => { document.body.classList.remove('blink'); clearInterval(buzzer); clearTimeout(alarmOff); vibrate(0); audio.pause(); };
function finished(id, round, at) {
  clearInterval(ticker); running = null; stopScary(); remember('seen', CODE + id); hush(); $('doneText').textContent = ROUNDS[round].ending; document.title = 'Stop!'; show('done', round); updateBar();
  if (now() - at > MINUTE) return silenceAlarm(); // the phone was asleep: do not start the siren afterwards
  document.body.classList.add('blink'); playAlarm().catch(() => {}); const t = () => vibrate([400, 150, 400]); t(); clearInterval(buzzer); buzzer = setInterval(t, 1400); clearTimeout(alarmOff); alarmOff = setTimeout(silenceAlarm, MINUTE);
}
function timerStopped() { clearInterval(ticker); running = null; stopScary(); hush(); silenceAlarm(); $('stopped').hidden = false; setTitle(); updateBar(); if ($('done').hidden) showHome(); }
all('[data-start]').forEach(b => b.onclick = async () => { if (matchMedia('(pointer: coarse)').matches) enterFullscreen(); const { s } = await send('start', { round: +b.dataset.start }); receive(s); if (!running) leaveFullscreen(); });
$('soundTest').onclick = () => { if (audio.src === ALARM && !audio.paused) return audio.pause(); playAlarm(false).then(() => { $('soundTestText').textContent = 'Stop het geluid'; }).catch(() => {}); };
audio.onpause = audio.onended = () => { $('soundTestText').textContent = 'Test het geluid'; };
$('soundButton').onclick = () => play(SILENCE).then(() => { $('soundButton').hidden = true; }).catch(() => {});
$('stop').onclick = async () => { const id = running && running.id; if (id && confirm('De timer stopt dan voor iedereen. Stoppen?')) receive((await send('stop', { id })).s); };
let pausing = false; all('.pause').forEach(k => { k.onclick = async () => { if (!running || pausing) return; pausing = true; const { s } = await send('pause', { id: running.id, on: !running.paused }); pausing = false; receive(s); }; });
$('soundOff').onclick = () => { silenceAlarm(); if (currentPage() !== 'timer') history.replaceState(null, '', PATHS.timer + location.search); setTitle(); show('home'); };
$('startRound1').onclick = () => { chooseRound(1); go('die'); };

/* ---- die: the sentences are the same as on the printed sheet */
const speech = window.speechSynthesis, reducedMotion = matchMedia('(prefers-reduced-motion: reduce)'), canvas = $('dieButton').querySelector('canvas');
let dieView = null, frameRequest = 0, doneTimer = 0, tipTimer = 0, readAll = remember('readAloud') === 'on', audioContext = null, unlocked = false, spoken = false;
try { dieView = createDie(canvas); } catch (e) { console.warn(e); }
if (!dieView) { canvas.remove(); $('dieButton').classList.add('flat'); }
else { canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { dieView.restore(); animate(); }); new ResizeObserver(() => { resize(); animate(); }).observe(canvas); }
function resize() { if (!dieView) return; const k = Math.min(2, devicePixelRatio || 1), b = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (b && h && (canvas.width !== b || canvas.height !== h)) { canvas.width = b; canvas.height = h; } }
const flatDie = n => { $('dieButton').innerHTML = '<svg viewBox="0 0 100 100" fill="#fff" aria-hidden="true">' + PIPS[n].map(i => `<circle cx="${26 + i % 3 * 24}" cy="${26 + Math.floor(i / 3) * 24}" r="9"/>`).join('') + '</svg>'; };
function animate() { if (dieView && die && !frameRequest && !$('die').hidden) frameRequest = requestAnimationFrame(() => { frameRequest = 0; if (dieView.frame(die.start ? Date.now() - die.startsAt : Infinity, reducedMotion.matches)) animate(); }); }
const duration = d => rollPath(d.path).duration * 1000 + 150, isRolling = () => die && die.start && Date.now() < die.startsAt + duration(die);
const freeAt = () => die.freeAt ? die.freeAt - clockOffset : 0; // the server refuses a new throw until then

function newThrow(d) {
  const wasWatching = !!die; die = { ...d, startsAt: d.start - clockOffset }; clearTimeout(doneTimer); clearTimeout(tipTimer); $('die').dataset.round = d.round; all('.choice button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.round === d.round));
  if (dieView) { dieView.setColor(COLORS[d.round]); dieView.place(d.value, d.path); }
  $('again').hidden = true; $('tip').textContent = '';
  if (!d.start) { hush(); $('task').textContent = 'Tik op de dobbelsteen.'; showThrown(''); if (!dieView) flatDie(d.value); animate(); return; }
  const remaining = die.startsAt + duration(d) - Date.now(); if (remaining <= 0) showThrow(false);
  else { if (wasWatching) hush(); $('task').textContent = ''; showThrown('Er wordt gegooid'); if (!dieView) { if (!$('dieButton').firstChild) flatDie(5); $('dieButton').classList.add('rolling'); } doneTimer = setTimeout(showThrow, remaining, true); if (d.id === myThrow || readAll) playTaps(); }
  animate(); if (!$('rules').hidden) openRules();
}
function showThrow(fresh) {
  const z = TASKS[die.round][die.value - 1]; $('task').replaceChildren(...boldParts(die.round, die.value)); showThrown(`Gegooid: ${NUMBER_WORDS[die.value].toLowerCase()}. ${z}`); $('dieButton').setAttribute('aria-label', 'Gooi de dobbelsteen. Nu ligt er ' + NUMBER_WORDS[die.value].toLowerCase());
  if (!dieView) { $('dieButton').classList.remove('rolling'); flatDie(die.value); } pickVoice(); $('again').hidden = !speech || !$('noVoice').hidden;
  tipTimer = setTimeout(() => { $('tip').textContent = 'Tik voor de volgende worp.'; }, Math.max(0, freeAt() - Date.now()));
  if (fresh && (die.id === myThrow || readAll) && $('done').hidden && phase < 2) speakThrow();
}
const showThrown = t => all('.thrown').forEach(e => { e.textContent = t; e.hidden = !t; });
async function throwDie() {
  if (throwing || !die || Date.now() < freeAt()) return; throwing = true; hush();
  const { ok, s } = await send('throw'); throwing = false; if (!s) return;
  const alreadySeen = die.id === s.die.id; if (ok) myThrow = s.die.id; receive(s); if (ok && alreadySeen && !readAll && isRolling()) playTaps();
}
/* the taps on the table: only on the phone that threw */
function playTaps() {
  const b = rollPath(die.path); if (reducedMotion.matches) return; const delay = die.startsAt - Date.now();
  let lastTap = 0; const p = [Math.max(0, delay)]; for (const [t, k] of b.taps) { const m = Math.round(8 + 18 * k), w = Math.round(t * 1000 - lastTap); if (w < 30) continue; if (p.length > 1) p.push(w); else p[0] += w; p.push(m); lastTap = t * 1000 + m; } vibrate([0, ...p]);
  if (!audioContext || audioContext.state !== 'running') return;
  for (const [t, k] of b.taps) {
    const at = audioContext.currentTime + delay / 1000 + t; if (at < audioContext.currentTime) continue;
    const noise = audioContext.createBufferSource(), buf = audioContext.createBuffer(1, 1800, audioContext.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 260); noise.buffer = buf;
    const f = audioContext.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + 700 * k; f.Q.value = 1.4; const g = audioContext.createGain(); g.gain.value = .25 + .9 * k; noise.connect(f).connect(g).connect(audioContext.destination); noise.start(at);
  }
}
const hush = () => { if (speech) speech.cancel(); };
function pickVoice() { const v = speech ? speech.getVoices() : [], dutch = v.filter(x => /^nl/i.test(x.lang)); $('noVoice').hidden = !!speech && (!v.length || !!dutch.length); return dutch.find(x => /nl.NL/i.test(x.lang)) || dutch[0]; }
if (speech && speech.addEventListener) speech.addEventListener('voiceschanged', pickVoice);
function speakThrow() {
  const voice = pickVoice(); if (!speech || !$('noVoice').hidden) return;
  hush(); const u = new SpeechSynthesisUtterance(NUMBER_WORDS[die.value] + '. ' + TASKS[die.round][die.value - 1]); u.lang = 'nl-NL'; if (voice) u.voice = voice; u.rate = .95;
  // on an iPhone, speaking can stop the silent file of the timer: start it again afterwards
  u.onend = u.onerror = () => { if (running && !isScary() && audio.paused && audio.src) audio.play().catch(() => {}); };
  speech.speak(u);
}
/* a phone may only make sound after a tap: use the first tap for that, wherever it is */
document.addEventListener('click', () => {
  if (speech && !spoken) { spoken = true; speech.speak(new SpeechSynthesisUtterance(' ')); }
  if (!audioContext && window.AudioContext) audioContext = new AudioContext(); if (audioContext && audioContext.state !== 'running') audioContext.resume().catch(() => {});
  if ((!unlocked || running) && audio.paused) (isScary() && scarySource ? playScary() : play(SILENCE)).then(() => { unlocked = true; $('soundButton').hidden = true; if (!running && audio.src === SILENCE) audio.pause(); }).catch(() => {});
}, true);
function updateBar() { $('die').querySelector('.pause').hidden = !running; const n = !running ? 'Timer' : running.paused ? 'Pauze' : running.round === 2 ? 'Timer ' + clock() : isScary() ? 'Nog ' + clock() : 'Timer loopt'; if ($('navTime').textContent !== n) $('navTime').textContent = n; $('bar').hidden = !running; if (!running) return; const t = running.paused ? `Ronde ${running.round} staat op pauze` : running.round === 2 ? 'Ronde 2: nog ' + clock() : isScary() ? 'Hij komt! Nog ' + clock() : 'Ronde 3: geheime tijd loopt'; if ($('barTime').textContent !== t) $('barTime').textContent = t; }
const updateReadButton = () => { $('readAloud').setAttribute('aria-pressed', readAll); };
$('readAloud').onclick = () => { readAll = !readAll; remember('readAloud', readAll ? 'on' : 'off'); updateReadButton(); };
const showRound = r => all('.choice button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.round === r));
// the round cannot change right after a throw: color the button now and switch as soon as possible
let roundTimer = 0; async function chooseRound(r) {
  clearTimeout(roundTimer); if (!die || !r) return; showRound(r); if (r === die.round) return; const wait = freeAt() - Date.now(); if (wait > 0) { roundTimer = setTimeout(chooseRound, wait + 60, r); return; }
  const { s } = await send('round', { round: r }); receive(s); showRound(die.round);
}
all('.choice button').forEach(b => b.onclick = () => chooseRound(+b.dataset.round));
$('dieButton').onclick = throwDie; $('again').onclick = speakThrow; $('bar').onclick = () => go('timer'); all('#nav a, a[data-page]').forEach(a => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); go(a.dataset.page); }));
let lastPage = '', savedScroll = 0;
function route() {
  if (!$('done').hidden) return; const p = currentPage(); if (lastPage === 'rules' && p !== lastPage) savedScroll = lastY; if (p !== 'die') hush(); else { pickVoice(); keepAwake(); }
  if (!running) setTitle(); updateBar(); showHome(); if (p !== lastPage) scrollTo(0, p === 'rules' ? savedScroll : 0); lastPage = p; if (loaded) suggestPhone();
}
// remember where you were in the rules
let lastY = 0; addEventListener('scroll', () => { if (!$('rules').hidden) lastY = scrollY; }, { passive: true });
addEventListener('hashchange', () => { fromHash(); route(); }); addEventListener('popstate', route);
/*GROUP*/
/*APP*/
/*RULES*/
/*COUNTDOWN*/
all('[role="switch"]').forEach(k => { k.onclick = () => chooseSeated(!seated); }); wantsSeated = seatedLink; fromHash(); updateReadButton(); route(); connect(); const welcome = n => { if (!state && n) return setTimeout(welcome, 200, n - 1); loaded = true; suggestPhone() || askToJoin() || greet(); }; setTimeout(welcome, 350, 10);
