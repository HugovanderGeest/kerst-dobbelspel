// Shared state for kerst.gohugo.nl: every game has a code, with its own timer and die.
import http from 'node:http';
import { randomInt, randomBytes, createHmac, createECDH, createCipheriv, createPrivateKey, generateKeyPairSync, hkdfSync, sign } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import path from 'node:path';

const PORT = +(process.env.PORT || 3411), MINUTE_MS = +(process.env.MINUTE_MS || 60000);
const REVEAL_MS = +(process.env.REVEAL_MS || 5 * MINUTE_MS); // phones get the end time of round 3 this long before it ends. They only show it in the last 2 minutes
const STATE_FILE = process.env.STATE_DIRECTORY ? path.join(process.env.STATE_DIRECTORY, 'state.json') : null, STATIC = process.env.STATIC;
// pick up, roll, and then wait a moment so nobody overwrites a throw right away
const PICK_UP = 320, ROLL_MS = 1900, READ_MS = +(process.env.READ_MS || 2000), PATH_COUNT = 48;
const MAX_GAMES = +(process.env.MAX_GAMES || 5000), MAX_VIEWERS = +(process.env.MAX_VIEWERS || 180), KEEP_MS = 7 * 864e5, PAUSE_MS = 12 * 36e5;
const WARN_MS = 2 * MINUTE_MS; // then the countdown of round 3 appears, with a notification

/* ---- notifications: a locked phone also gets a message when the time is up. Web Push following RFC 8291 and 8292. */
const STATE_DIR = process.env.STATE_DIRECTORY, SITE = 'https://kerst.gohugo.nl', SUBSCRIBER_FILE = STATE_DIR && path.join(STATE_DIR, 'subscribers.json'), KEY_FILE = STATE_DIR && path.join(STATE_DIR, 'key.json');
const MAX_PER_GAME = 40, MAX_SUBSCRIBERS = 3000, b64 = b => Buffer.from(b).toString('base64url'), readJson = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const writeSecret = (f, data) => { if (!f) return true; try { writeFileSync(f + '.new', JSON.stringify(data), { mode: 0o600 }); renameSync(f + '.new', f); return true; } catch (e) { console.error('saving failed', e.message); return false; } };
// only the push services of the browsers: otherwise anybody could make this server call any address
const PUSH_HOSTS = process.env.PUSH_TEST ? /^http:\/\/127\.0\.0\.1:\d+\/[\w/-]+$/ : /^https:\/\/(fcm\.googleapis\.com|jmt17\.google\.com|([\w-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)\/[\w\-.~:/?=&%+]+$/;
let key = KEY_FILE && readJson(KEY_FILE); if (!key) { key = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }); writeSecret(KEY_FILE, key); }
const PRIVATE_KEY = createPrivateKey({ key: key, format: 'jwk' }), PUBLIC_KEY = b64(Buffer.concat([Buffer.from([4]), Buffer.from(key.x, 'base64url'), Buffer.from(key.y, 'base64url')]));
const subscribers = new Map((SUBSCRIBER_FILE && readJson(SUBSCRIBER_FILE)) || []); let subscriptionTimer = null; // endpoint -> { code, p256dh, auth, at }
const saveSubscriptions = () => { if (!subscriptionTimer) subscriptionTimer = setTimeout(() => { subscriptionTimer = null; writeSecret(SUBSCRIBER_FILE, [...subscribers]); }, 200); };
export function encrypt(text, p256dh, auth, salt = randomBytes(16), ec = createECDH('prime256v1')) {
  const theirs = Buffer.from(p256dh, 'base64url'), ours = ec.getPublicKey(null, 'uncompressed'), h = (k, z, i, n) => Buffer.from(hkdfSync('sha256', k, z, i, n));
  const k = h(ec.computeSecret(theirs), Buffer.from(auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, ours]), 32), c = createCipheriv('aes-128-gcm', h(k, salt, 'Content-Encoding: aes128gcm\0', 16), h(k, salt, 'Content-Encoding: nonce\0', 12));
  const size = Buffer.alloc(5); size.writeUInt32BE(4096); size[4] = ours.length; return Buffer.concat([salt, size, ours, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
async function push(address, m, data) {
  const t = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: new URL(address).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: SITE })), jwt = t + '.' + b64(sign('sha256', Buffer.from(t), { key: PRIVATE_KEY, dsaEncoding: 'ieee-p1363' }));
  try {
    const ec = createECDH('prime256v1'); ec.generateKeys();
    const r = await fetch(address, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), body: encrypt(JSON.stringify(data), m.p256dh, m.auth, undefined, ec), headers: { authorization: `vapid t=${jwt}, k=${PUBLIC_KEY}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '300', urgency: 'high', topic: 'timer' } });
    await r.arrayBuffer(); if ([403, 404, 410].includes(r.status)) { subscribers.delete(address); saveSubscriptions(); } else if (!r.ok) console.error('push refused', new URL(address).host, r.status);
  } catch (e) { console.error('push failed', e.name); }
}
const notifyAll = (s, title, text) => { for (const [address, m] of subscribers) if (m.code === s.code) push(address, m, { title, text, url: '/' + (s.code && '?' + s.code) }); };
function enableNotifications(s, { on, endpoint, p256dh, auth, trial }) {
  if (typeof endpoint !== 'string' || endpoint.length > 1200) return 400; if (!on) { if (subscribers.delete(endpoint)) saveSubscriptions(); return 0; }
  if (!PUSH_HOSTS.test(endpoint) || !/^B[\w-]{86}$/.test(p256dh) || !/^[\w-]{22}$/.test(auth)) return 400; if (!s.code) return 400;
  const ik = subscribers.get(endpoint); if (!ik && (subscribers.size >= MAX_SUBSCRIBERS || [...subscribers.values()].filter(m => m.code === s.code).length >= MAX_PER_GAME)) return 429;
  const m = { code: s.code, p256dh, auth, at: Date.now() }; try { const ec = createECDH('prime256v1'); ec.generateKeys(); encrypt('', p256dh, auth, undefined, ec); } catch { return 400; } subscribers.set(endpoint, m); saveSubscriptions();
  if (trial === true && !(ik && Date.now() - ik.at < 5000)) push(endpoint, m, { title: 'Meldingen staan aan', text: 'Je krijgt een bericht als de tijd om is.', trial: true, url: '/?' + s.code }); return 0;
}
const ENDINGS = { 2: ['Ronde 2 is klaar', 'Open nu alles wat nog dicht is. Daarna begint ronde 3.'], 3: ['Stop! Het spel is klaar', 'Alles op jouw plek is van jou.'] };
const MANIFEST = {"id": "/", "name": "Kerst dobbelspel", "short_name": "Dobbelspel", "description": "Timer, dobbelsteen en regels van het dobbelspel met cadeautjes.", "lang": "nl", "start_url": "/", "scope": "/", "display": "standalone", "background_color": "#ffffff", "theme_color": "#ffffff", "icons": [{"src": "/icon-192.png?v=2", "sizes": "192x192", "type": "image/png", "purpose": "any"}, {"src": "/icon-512.png?v=2", "sizes": "512x512", "type": "image/png", "purpose": "any"}, {"src": "/icon-round-512.png?v=2", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]};

/* ---- feedback: only the text and the time. Who sent it is not saved. */
const FEEDBACK_FILE = STATE_DIR && path.join(STATE_DIR, 'feedback.json'), MAX_FEEDBACK = 1000; let feedback = (FEEDBACK_FILE && readJson(FEEDBACK_FILE)) || [], traffic = new Map(), trafficHour = 0;
function addFeedback(text, who) {
  if (typeof text !== 'string') return 400; const t = text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim(); if (t.length < 2 || t.length > 1000) return 400;
  const hour = Math.floor(Date.now() / 36e5); if (hour !== trafficHour) { trafficHour = hour; traffic = new Map(); } const n = traffic.get(who) || 0, total = traffic.get('') || 0; if (n >= 8 || total >= 60 || feedback.length >= MAX_FEEDBACK) return 429;
  traffic.set(who, n + 1); traffic.set('', total + 1); feedback.push({ at: new Date().toISOString(), text: t }); if (writeSecret(FEEDBACK_FILE, feedback)) return 0; feedback.pop(); return 500;
}

/* ---- games. The empty code is the game from before there were codes: pages that are still open use it. */
const games = new Map(); let viewerTotal = 0;
// seated = the game without walking: everybody stays in their chair. A code that ends in ZIT (on the printed cards) starts that way
const emptyState = (code = '') => ({ seated: /..ZIT$/.test(code), counter: 1, timer: null, last: null, die: { round: 1, id: 0, value: 5, path: 0, start: 0 } });
function make(code, state = emptyState(code), at = Date.now()) { const s = { code, state, at, began: at, viewers: new Set(), alarm: null, countTimer: null }; games.set(code, s); setAlarm(s); return s; }
function getGame(code) {
  const s = games.get(code); if (s) return s;
  if (games.size >= MAX_GAMES) { cleanUp(); if (games.size >= MAX_GAMES) { const old = [...games.values()].filter(x => x.code && !x.viewers.size && !isRunning(x)).sort((a, b) => a.at - b.at)[0]; if (!old) return null; remove(old); } }
  return make(code);
}
const remove = s => { clearTimeout(s.alarm); clearTimeout(s.countTimer); games.delete(s.code); };
// while paused there is time left and no end. If they forget the pause, the timer stops quietly after 12 hours
const isRunning = s => !!s.state.timer && s.state.timer.left === undefined;
const cleanUp = () => { for (const s of games.values()) if (s.state.timer && !isRunning(s) && !s.viewers.size && Date.now() - s.at > PAUSE_MS) finish(s, 'stopped'); for (const s of games.values()) if (s.code && !s.viewers.size && !s.state.timer && Date.now() - s.at > (s.state.counter > 1 ? KEEP_MS : 36e5)) remove(s); };

let saveTimer = null;
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null; if (!STATE_FILE) return;
  const result = {}; for (const s of games.values()) if (s.state.counter > 1) result[s.code] = { ...s.state, at: s.at };
  try { writeFileSync(STATE_FILE + '.new', JSON.stringify({ games: result })); renameSync(STATE_FILE + '.new', STATE_FILE); } catch (e) { console.error('saving failed', e.message); }
}
const save = () => { if (!saveTimer) saveTimer = setTimeout(saveNow, 150); };

// the end of round 3 only goes to the phones in the last 5 minutes, so a shaky connection does not matter
const view = s => ({ now: Date.now(), viewers: s.viewers.size, seated: !!s.state.seated, last: s.state.last, die: s.state.die,
  timer: s.state.timer && { id: s.state.timer.id, round: s.state.timer.round, ...(isRunning(s) ? { end: s.state.timer.round === 2 || s.state.timer.end - Date.now() <= REVEAL_MS ? s.state.timer.end : null }
    : { end: null, paused: s.state.timer.round === 2 || s.state.timer.left <= WARN_MS ? s.state.timer.left : true }) } }); // while paused the time of round 3 stays secret too
const send = s => { if (!s.viewers.size) return; const z = view(s); for (const r of s.viewers) r.write(eventLine(z, s, r)); };
/* ---- who is on the same wifi? Those phones share an internet address. Only kept in memory and hashed, never in a file. */
const SALT = randomBytes(32), networks = new Map(), MAX_NEIGHBOURS = 3;
// the web server passes on an address that a visitor sent along. A normal phone sends none, so in that case we would rather not know the address
const networkOf = req => { const ip = String(req.headers['x-forwarded-for'] || '').trim(); return ip && !ip.includes(',') && !req.headers['cf-connecting-ip'] && !req.headers['x-real-ip'] ? createHmac('sha256', SALT).update(ip).digest('base64url') : ''; };
const played = s => +!!(s.state.timer || s.state.last || s.state.die.id);
// the game with the most phones wins, then the one that was already played, then the oldest. That way two games never point at each other
const rank = (a, b) => a.viewers.size - b.viewers.size || played(a) - played(b) || b.began - a.began || (a.code < b.code ? 1 : -1);
function nearbyGame(s, network) {
  const candidates = new Set(); for (const r of (network && networks.get(network)) || []) if (r.game !== s && r.game.code && (!r.pc || played(r.game))) candidates.add(r.game); // a computer that is only open is not playing yet
  if (!candidates.size || candidates.size > MAX_NEIGHBOURS) return null; // this many games on one address is not a living room
  const a = [...candidates].reduce((x, y) => rank(y, x) > 0 ? y : x); return rank(a, s) > 0 ? { code: a.code, phones: a.viewers.size, ask: !played(s) && s.viewers.size === 1 } : null;
}
const eventLine = (z, s, r) => `data: ${JSON.stringify({ ...z, nearby: nearbyGame(s, r.network) })}\n\n`;
const changed = s => { s.at = Date.now(); save(); send(s); };
function setAlarm(s) {
  clearTimeout(s.alarm); if (!isRunning(s)) return;
  const remaining = s.state.timer.end - Date.now(), secret = s.state.timer.round === 3 && remaining > REVEAL_MS;
  const closing = !secret && s.state.timer.round === 3 && !s.state.timer.warned;
  if (closing && remaining <= WARN_MS) { s.state.timer.warned = true; save(); if (remaining > WARN_MS / 2) notifyAll(s, 'Nog 2 minuten', 'Hij komt eraan. Kom kijken en zet je geluid aan.'); return setAlarm(s); }
  s.alarm = setTimeout(() => { if (!isRunning(s)) return; if (Date.now() >= s.state.timer.end) return finish(s, 'done'); send(s); setAlarm(s); }, Math.max(0, secret ? remaining - REVEAL_MS : closing ? remaining - WARN_MS : remaining));
}
function finish(s, how) { const t = s.state.timer; if (how === 'done' && Date.now() - t.end < 5 * MINUTE_MS) notifyAll(s, ...ENDINGS[t.round]); s.state.last = { id: t.id, round: t.round, how, at: Date.now() }; s.state.timer = null; clearTimeout(s.alarm); changed(s); }

const busy = d => Date.now() < (d.freeAt || 0);
const ACTIONS = {
  start(s, { round }) {
    const st = s.state; if (round !== 2 && round !== 3) return 400; if (st.timer) return 409;
    const duration = round === 2 ? 30 * MINUTE_MS : Math.round((900 + randomInt(601)) * MINUTE_MS / 60);
    st.timer = { id: ++st.counter, round, end: Date.now() + duration }; st.die = { ...st.die, round, id: ++st.counter, start: 0, freeAt: 0 }; setAlarm(s);
  },
  // a new number after the pause: then every phone picks up the new end time
  pause(s, { id, on }) {
    const t = s.state.timer; if (typeof on !== 'boolean') return 400; if (!t || t.id !== id || on !== isRunning(s)) return 409;
    if (on) { const left = t.end - Date.now(); if (left <= 0) return 409; t.left = left; delete t.end; } else { t.id = ++s.state.counter; t.end = Date.now() + t.left; delete t.left; } setAlarm(s);
  },
  notify: enableNotifications,
  seated(s, { on }) { const st = s.state; if (typeof on !== 'boolean') return 400; if (on === !!st.seated) return 0; st.seated = on; st.counter++; },
  stop(s, { id }) { if (!s.state.timer || s.state.timer.id !== id) return 409; finish(s, 'stopped'); return 0; },
  round(s, { round }) { const st = s.state; if (![1, 2, 3].includes(round)) return 400; if (busy(st.die)) return 409; st.die = { ...st.die, round, id: ++st.counter, start: 0, freeAt: 0 }; },
  throw(s) {
    const st = s.state; if (busy(st.die)) return 409;
    st.die = { round: st.die.round, id: ++st.counter, value: 1 + randomInt(6), path: (st.die.path + 1 + randomInt(PATH_COUNT - 1)) % PATH_COUNT, start: Date.now() + PICK_UP, freeAt: Date.now() + PICK_UP + ROLL_MS + READ_MS };
  },
};

if (STATE_FILE && existsSync(STATE_FILE)) try {
  const b = JSON.parse(readFileSync(STATE_FILE, 'utf8')), all = b.games || { '': b };
  for (const [code, { at, ...state }] of Object.entries(all)) make(code, state, at || Date.now());
} catch (e) { console.error('state unreadable', e.message); }

const json = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }); res.end(JSON.stringify(data)); };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), pathname = url.pathname, code = (url.searchParams.get('game') || '').toUpperCase();
  if (pathname.startsWith('/api/') && !/^([A-Z0-9]{3,7})?$/.test(code)) return json(res, 400, { error: 'code' });
  if (req.method === 'GET' && pathname === '/api/state') { const s = games.get(code); return json(res, 200, s ? { ...view(s), known: true } : { ...view({ state: emptyState(code), viewers: new Set() }), known: false }); }
  if (req.method === 'GET' && pathname === '/api/key') return json(res, 200, { key: PUBLIC_KEY });
  if (req.method === 'GET' && pathname === '/api/manifest') { res.writeHead(200, { 'content-type': 'application/manifest+json', 'cache-control': 'no-cache' }); return res.end(JSON.stringify({ ...MANIFEST, start_url: code ? '/?app=' + code : '/' })); }
  if (req.method === 'GET' && pathname === '/api/stream') {
    if (viewerTotal >= MAX_VIEWERS) return json(res, 503, { error: 'full' }); const s = getGame(code); if (!s) return json(res, 503, { error: 'full' });
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' });
    s.viewers.add(res); s.at = Date.now(); viewerTotal++; res.game = s; res.pc = url.searchParams.has('pc'); res.network = networkOf(req); if (res.network) networks.set(res.network, (networks.get(res.network) || new Set()).add(res)); res.write('retry: 1500\n' + eventLine(view(s), s, res));
    const recount = () => { clearTimeout(s.countTimer); s.countTimer = setTimeout(send, 300, s); }; recount(); res.on('close', () => { if (s.viewers.delete(res)) viewerTotal--; const n = networks.get(res.network); if (n && n.delete(res) && !n.size) networks.delete(res.network); recount(); }); return;
  }
  const isFeedback = pathname === '/api/feedback', action = isFeedback || pathname.startsWith('/api/') && Object.hasOwn(ACTIONS, pathname.slice(5)) && ACTIONS[pathname.slice(5)];
  if (req.method === 'POST' && action) {
    // only json: another website cannot simply send that on behalf of a visitor
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'json' });
    let t = ''; req.setEncoding('utf8'); req.on('data', d => { t += d; if (t.length > 8000) req.destroy(); });
    req.on('end', () => { let b; try { b = JSON.parse(t || '{}'); } catch { return json(res, 400, { error: 'json' }); }
      if (isFeedback) { const result = addFeedback(b && b.text, String(req.headers['x-forwarded-for'] || 'unknown').split(',').pop().trim()); return json(res, result || 200, result ? { error: result } : { ok: true }); }
      const s = getGame(code); if (!s) return json(res, 503, { error: 'full' });
      const result = action(s, b && typeof b === 'object' ? b : {}); if (result) return json(res, result, { error: result, ...view(s) }); if (result === undefined) changed(s); json(res, 200, view(s)); }); return;
  }
  if (STATIC && req.method === 'GET') {
    let f = path.join(STATIC, pathname.endsWith('/') ? pathname + 'index.html' : pathname); if (existsSync(f) && !path.relative(STATIC, f).startsWith('..')) { res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); return res.end(readFileSync(f)); }
  }
  json(res, 404, { error: 'not found' });
});
setInterval(() => { for (const s of games.values()) send(s); }, 5000).unref(); setInterval(() => { cleanUp(); for (const [a, m] of subscribers) if (Date.now() - m.at > KEEP_MS) { subscribers.delete(a); saveSubscriptions(); } }, 36e5).unref();
server.listen(PORT, '127.0.0.1', () => console.log('listening on', server.address().port));
process.on('SIGTERM', () => { saveNow(); if (subscriptionTimer) writeSecret(SUBSCRIBER_FILE, [...subscribers]); process.exit(0); });
