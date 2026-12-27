// Notifications on the side of the server: encrypted as the standard says, signed, at the right moments and only for the right game.   node test/push.mjs
import http from 'node:http';
import { createECDH, createDecipheriv, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let good = true; const check = (name, passed, extra = '') => { good &&= !!passed; console.log(passed ? 'ok  ' : 'FAIL', name, extra); };
const bytes = s => Buffer.from(s, 'base64url'), sleep = ms => new Promise(r => setTimeout(r, ms));
process.env.PORT = '3641'; const { encrypt } = await import('../server.mjs');

// the example of RFC 8291, appendix A
const example = createECDH('prime256v1'); example.setPrivateKey(bytes('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'));
check('encryption is the same as the example in the standard', encrypt('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', bytes('DGv6ra1nlYgDCS1FRnbzlw'), example).toString('base64url')
  === 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');

// a push service of our own, that opens the messages like a phone would
const phones = {};
function makePhone(name) {
  const keys = createECDH('prime256v1'); keys.generateKeys(); phones[name] = { keys, auth: randomBytes(16), received: [], status: 201 };
  return { endpoint: `http://127.0.0.1:3643/${name}`, p256dh: keys.getPublicKey().toString('base64url'), auth: phones[name].auth.toString('base64url') };
}
let publicKey;
function open(phone, body) {
  const salt = body.subarray(0, 16), end = 21 + body[20], sender = body.subarray(21, end), derive = (k, s, info, n) => Buffer.from(hkdfSync('sha256', k, s, info, n));
  const secret = derive(phone.keys.computeSecret(sender), phone.auth, Buffer.concat([Buffer.from('WebPush: info\0'), phone.keys.getPublicKey(), sender]), 32);
  const c = createDecipheriv('aes-128-gcm', derive(secret, salt, 'Content-Encoding: aes128gcm\0', 16), derive(secret, salt, 'Content-Encoding: nonce\0', 12)); c.setAuthTag(body.subarray(-16));
  return JSON.parse(Buffer.concat([c.update(body.subarray(end, -16)), c.final()]).subarray(0, -1));
}
function isSigned(authorization) {
  const [, head, claims, signature, k] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(authorization), pub = bytes(k), claim = JSON.parse(bytes(claims));
  const key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
  return k === publicKey && verify('sha256', Buffer.from(head + '.' + claims), { key, dsaEncoding: 'ieee-p1363' }, bytes(signature)) && claim.aud === 'http://127.0.0.1:3643' && claim.exp * 1000 < Date.now() + 864e5;
}
http.createServer((req, res) => {
  const parts = []; req.on('data', d => parts.push(d)); req.on('end', () => {
    const phone = phones[req.url.slice(1)]; phone.received.push({ at: Date.now(), ...open(phone, Buffer.concat(parts)), signed: isSigned(req.headers.authorization) }); res.writeHead(phone.status); res.end(); });
}).listen(3643);

const folder = mkdtempSync(path.join(os.tmpdir(), 'push-')), URL_ = 'http://127.0.0.1:3642/api/';
const start = () => new Promise(r => { const s = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: '3642', PUSH_TEST: '1', MINUTE_MS: '400', STATE_DIRECTORY: folder }, stdio: ['ignore', 'pipe', 'inherit'] }); s.stdout.once('data', () => r(s)); });
const post = async (action, body) => { const r = await fetch(URL_ + action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
const get = async what => (await fetch(URL_ + what)).json();
let server = await start(); publicKey = (await get('key')).key;
const A = makePhone('a'), B = makePhone('b'), C = makePhone('c'), { a, b, c } = phones;

check('turning it on works', (await post('notify?game=AAAA', { on: true, ...A, trial: true }))[0] === 200);
await post('notify?game=AAAA', { on: true, ...C }); await post('notify?game=BBBB', { on: true, ...B }); await sleep(300);
check('a trial message only after turning it on yourself', a.received[0]?.title === 'Meldingen staan aan' && !b.received.length && !c.received.length);
check('the message is really signed and encrypted', a.received[0]?.signed);
const wrong = await Promise.all([{ ...A, endpoint: 'http://127.0.0.1.evil.example/x' }, { ...A, endpoint: 'http://localhost:22/' }, { ...A, p256dh: 'B' + 'A'.repeat(86) }, { ...A, auth: 'short' }, { ...A, endpoint: 5 }, {}].map(x => post('notify?game=AAAA', { on: true, ...x })));
check('wrong addresses and keys are refused', wrong.every(r => r[0] === 400));
check('the addresses are not in the public state', !JSON.stringify(await get('state?game=AAAA')).includes('3643'));

a.received = []; await post('start?game=AAAA', { round: 3 }); let end;
for (let i = 0; i < 140 && a.received.length < 2; i++) { end = (await get('state?game=AAAA')).timer?.end || end; await sleep(80); if (i === 20) { server.kill('SIGTERM'); await sleep(150); server = await start(); } }
await sleep(200); const [first, second] = a.received;
check('round 3: a message 2 minutes before the end, also after a restart', first?.title === 'Nog 2 minuten' && Math.abs(end - first.at - 800) < 200, end - first?.at);
check('round 3: a message when the time is up', second?.title === 'Stop! Het spel is klaar' && Math.abs(second.at - end) < 250 && second.url === '/?AAAA');
check('exactly 2 messages, on the other phone too', a.received.length === 2 && c.received.length === 2); check('another game hears nothing', !b.received.length);
a.received = []; c.status = 410; await post('start?game=AAAA', { round: 2 }); await sleep(12500);
check('round 2: one message at the end', a.received.length === 1 && a.received[0].title === 'Ronde 2 is klaar', a.received.map(x => x.title));
a.received = []; const [, state] = await post('start?game=AAAA', { round: 2 }); await post('stop?game=AAAA', { id: state.timer.id }); await sleep(300); check('stopped it yourself: no message', !a.received.length);
await post('notify?game=BBBB', { on: true, ...A }); await post('notify?game=BBBB', { on: false, endpoint: B.endpoint }); await sleep(400);
const saved = JSON.parse(readFileSync(path.join(folder, 'subscribers.json')));
check('moved to another game; addresses that are off or gone are deleted', saved.length === 1 && saved[0][0] === A.endpoint && saved[0][1].code === 'BBBB', saved.length);
check('the key stays after a restart', (await get('key')).key === publicKey);
for (let i = 0; i < 39; i++) await post('notify?game=BBBB', { on: true, ...makePhone('v' + i) });
check('at most 40 phones per game', (await post('notify?game=BBBB', { on: true, ...makePhone('extra') }))[0] === 429);
server.kill(); console.log(good ? 'ALL GOOD' : 'NOT GOOD'); process.exit(good ? 0 : 1);
