// Is the die fair? Throws the same way as the button does, in 1200 games at once, for 42 seconds.   node test/fairness.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 3650, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', GAMES = 1200;
const server = spawn('node', ['server.mjs'], { env: { ...process.env, PORT, READ_MS: '0', STATE_DIRECTORY: mkdtempSync(join(tmpdir(), 'fairness-')) } });
await new Promise(r => server.stdout.once('data', r));
const until = Date.now() + 42000, sleep = ms => new Promise(r => setTimeout(r, ms)), errors = {};
const code = i => LETTERS[i % 24] + LETTERS[Math.floor(i / 24) % 24] + LETTERS[Math.floor(i / 576) % 24] + 'Q', rows = Array.from({ length: GAMES }, () => []);
async function play(i) {
  while (Date.now() < until) {
    const r = await fetch(`http://127.0.0.1:${PORT}/api/throw?game=${code(i)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => null);
    if (!r || r.status !== 200) { const why = r?.status ?? 'no answer'; errors[why] = (errors[why] || 0) + 1; await sleep(400); continue; }
    const { die } = await r.json(); rows[i].push(die.value); await sleep(Math.max(30, die.freeAt - Date.now() + 15));
  }
}
await Promise.all(rows.map((_, i) => play(i))); server.kill();

const count = Array(6).fill(0), after = Array.from({ length: 6 }, () => Array(6).fill(0)), sum = a => a.reduce((t, x) => t + x, 0);
for (const row of rows) row.forEach((v, i) => { count[v - 1]++; if (i) after[row[i - 1] - 1][v - 1]++; });
const n = sum(count), pairs = sum(after.flat()), chi2 = (a, expected) => sum(a.map(x => (x - expected) ** 2 / expected));
const spread = chi2(count, n / 6), order = chi2(after.flat(), pairs / 36), same = 100 * sum(after.map((row, i) => row[i])) / pairs;
console.log(n, 'throws, errors:', errors); count.forEach((x, i) => console.log(i + 1, x, (100 * x / n).toFixed(1) + '%'));
// a fair die is above these limits about once in 5000 times
const good = n > 5000 && spread < 24.5 && order < 72;
console.log(`chi2 of the numbers ${spread.toFixed(1)}, usually below 11.1\nchi2 of two in a row ${order.toFixed(1)}, usually below 50\nsame as the throw before ${same.toFixed(1)}%, should be 16.7%`);
console.log(good ? 'ok   the die is fair\nALL GOOD' : 'FAIL the die is not fair\nNOT GOOD'); process.exit(good ? 0 : 1);
