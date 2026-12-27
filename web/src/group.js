/* ---- every game has a code: the same code means the same timer and die. Without a code you get a game of your own */
// ?zit is not a code: it turns on the game without walking
const SITE = 'https://kerst.gohugo.nl/', seatedLink = /^\?zit$/i.test(location.search), sharedCode = !seatedLink && /^\?(?:spel=)?([a-z0-9]{3,7})$/i.exec(location.search); if (seatedLink) history.replaceState(null, '', location.pathname);
const newCode = () => [...crypto.getRandomValues(new Uint32Array(4))].map(n => 'BCDFGHJKLMNPRSTVWXZ'[n % 19]).join('');
// the app on your home screen starts with ?app=CODE: that code only counts when there is no game yet
const appCode = /^\?app=([a-z0-9]{3,7})$/i.exec(location.search); if (appCode) history.replaceState(null, '', location.pathname);
// a game that was quiet for 12 hours lets you go. Otherwise you are still stuck to the timer of yesterday
const STALE = 12 * 36e5; let playedAt = +remember('playedAt') || 0; const expired = () => Date.now() - playedAt > STALE, touchGame = () => { if (Date.now() - playedAt > MINUTE) remember('playedAt', playedAt = Date.now()); };
const lastGame = remember('game'), CODE = sharedCode ? sharedCode[1].toUpperCase() : lastGame && !expired() ? lastGame : !lastGame && appCode ? appCode[1].toUpperCase() : newCode();
if (sharedCode || CODE !== lastGame) remember('playedAt', playedAt = Date.now()); remember('game', CODE); let chosenGame = remember('chosen'); const chooseGame = () => remember('chosen', chosenGame = CODE); if (sharedCode) chooseGame();
// the code does not have to stay in the address bar: an old tab would bring you back into that game later
if (sharedCode && remember('game') === CODE) history.replaceState(null, '', location.pathname + location.hash);
const api = path => `/api/${path}?game=${CODE}`;
/* small QR code of exactly one kind: version 2, level L, up to 32 characters */
function qr(text) {
  const N = 25, m = Array.from({ length: N }, () => Array(N).fill(null)), setBit = (r, k, v) => { if (r >= 0 && k >= 0 && r < N && k < N) m[r][k] = +v; };
  for (const [R, K] of [[0, 0], [0, 18], [18, 0]]) for (let r = -1; r < 8; r++) for (let k = -1; k < 8; k++) setBit(R + r, K + k, r >= 0 && r < 7 && k >= 0 && k < 7 && (r % 6 === 0 || k % 6 === 0 || (r > 1 && r < 5 && k > 1 && k < 5)));
  for (let r = 0; r < 5; r++) for (let k = 0; k < 5; k++) setBit(16 + r, 16 + k, r % 4 === 0 || k % 4 === 0 || (r === 2 && k === 2)); for (let i = 8; i < 17; i++) { setBit(6, i, i % 2 === 0); setBit(i, 6, i % 2 === 0); }
  const f = [...'111011111000100'].map(Number); [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]].forEach(([r, k], i) => setBit(r, k, f[i])); f.forEach((v, i) => i < 7 ? setBit(24 - i, 8, v) : setBit(8, 10 + i, v)); setBit(17, 8, 1);
  const by = [...new TextEncoder().encode(text)], bits = '0100' + by.length.toString(2).padStart(8, '0') + by.map(b => b.toString(2).padStart(8, '0')).join('') + '0000', d = bits.slice(0, bits.length - bits.length % 8).match(/.{8}/g).map(b => parseInt(b, 2)); for (let i = 0; d.length < 34; i++) d.push(i % 2 ? 17 : 236);
  const E = [1]; for (let i = 1; i < 255; i++) E[i] = E[i - 1] * 2 ^ (E[i - 1] > 127 ? 285 : 0); const L = []; E.forEach((v, i) => { L[v] = i; }); const multiply = (a, b) => a && b ? E[(L[a] + L[b]) % 255] : 0;
  let g = [1]; for (let i = 0; i < 10; i++) { const h = [...g, 0]; g.forEach((v, j) => { h[j + 1] ^= multiply(v, E[i]); }); g = h; } const remainder = [...d, ...Array(10).fill(0)]; for (let i = 0; i < 34; i++) { const c = remainder[i]; if (c) g.forEach((v, j) => { remainder[i + j] ^= multiply(v, c); }); }
  const allBits = [...d, ...remainder.slice(34)].map(b => b.toString(2).padStart(8, '0')).join(''); let i = 0, upward = true;
  for (let k = 24; k > 0; k -= 2) { if (k === 6) k--; for (let s = 0; s < N; s++) { const r = upward ? N - 1 - s : s; for (const c of [k, k - 1]) if (m[r][c] === null) m[r][c] = (+(allBits[i++] || 0)) ^ ((r + c) % 2 === 0 ? 1 : 0); } upward = !upward; }
  return `<svg viewBox="0 0 33 33" shape-rendering="crispEdges" role="img" aria-label="QR-code naar dit spel"><path fill="#fff" d="M0 0h33v33H0z"/><path fill="#000" d="${m.map((row, r) => row.map((v, k) => v ? `M${k + 4} ${r + 4}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
}
const closeDialogs = () => all('dialog[open]').forEach(d => d.close()), openDialog = id => { const d = $(id); if (!d.showModal) return; d.showModal(); d.scrollTop = 0; };
/* is somebody on the same wifi playing already? Then ask to join. No code needed */
let neighbour = null, loaded = false; const joinNeighbour = () => { if (neighbour) location.href = PATHS[currentPage()] + '?' + neighbour.code; };
const neighbourText = () => neighbour.phones > 1 ? `Op jouw wifi spelen al ${neighbour.phones} telefoons samen.` : 'Op jouw wifi speelt al iemand.';
function showNeighbour() { $('wifi').hidden = !neighbour; $('share').className = neighbour ? 'secondary' : 'primary'; if (neighbour) $('wifiText').textContent = neighbourText(); }
function askToJoin() {
  if (!loaded || !neighbour || !neighbour.ask || chosenGame === CODE || phase || running || document.hidden || !$('done').hidden || document.querySelector('dialog[open]')) return false;
  $('neighbourText').textContent = neighbourText() + ' Als je meedoet, zie je dezelfde timer en dobbelsteen.'; openDialog('neighbour'); return true;
}
function openTogether() { showNeighbour(); $('qr').innerHTML = qr(SITE + '?' + CODE); $('code').textContent = CODE; $('joinError').textContent = ''; openDialog('together'); }
$('togetherButton').onclick = openTogether; all('dialog').forEach(d => { d.onclick = e => { const v = d.getBoundingClientRect(); if (e.target === d && (e.clientX < v.left || e.clientX > v.right || e.clientY < v.top || e.clientY > v.bottom)) d.close(); }; }); all('.close').forEach(b => b.onclick = closeDialogs);
$('share').onclick = async () => { const url = SITE + '?' + CODE; try { if (navigator.share) await navigator.share({ title: 'Kerst dobbelspel', text: 'Speel mee met het kerst dobbelspel.', url }); else { await navigator.clipboard.writeText(url); $('share').textContent = 'Link gekopieerd'; } } catch {} };
$('joinForm').onsubmit = async e => {
  e.preventDefault(); const c = $('codeField').value.trim().toUpperCase(); if (!/^[A-Z0-9]{3,7}$/.test(c)) { $('joinError').textContent = 'Typ de code van 4 letters.'; return; }
  try { const s = await (await fetch('/api/state?game=' + c, { cache: 'no-store' })).json(); if (s.known) location.href = '/?' + c; else $('joinError').textContent = 'Dit spel bestaat niet. Kijk de code na.'; } catch { $('joinError').textContent = 'Geen verbinding. Probeer het nog eens.'; }
};
$('neighbourJoin').onclick = $('wifiJoin').onclick = joinNeighbour; $('neighbour').addEventListener('close', () => { chooseGame(); greet(); }); $('hello').addEventListener('close', () => setTimeout(askToJoin));
$('newGame').onclick = () => { const c = newCode(); remember('game', c); location.href = '/?' + c; };
