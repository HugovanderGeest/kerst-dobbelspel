// Finds the 48 nicest throws for the die and checks that these are the ones in die.js.   node test/paths.mjs
import { readFileSync } from 'node:fs';
import { simulate } from '../src/throw.mjs';

const good = [], reasons = {}, durations = [];
function reject(seed) {
  const s = simulate(seed), frames = s.frames, a = frames.at(-34), b = frames.at(-1);
  if (!s.settled) return 'does not come to rest';
  if (s.flatness < .9995) return 'not flat';
  if (Math.abs(s.height - .5) > .012) return 'wrong height';
  if (s.duration < 1.45 || s.duration > 2.25) return 'too short or too long';
  if (Math.abs(frames[0][0]) < 3.6) return 'starts inside the picture';
  if (frames.some(f => Math.abs(f[2]) > 1.5)) return 'too far to the side';
  if (s.taps.length < 4) return 'too few bounces';
  // it still has to tip over in the last half second
  const angle = 2 * Math.acos(Math.min(1, Math.abs(a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6]))) * 57.3;
  if (angle < 35) return 'boring end';
  durations.push(s.duration); return '';
}
for (let seed = 0; seed < 20000 && good.length < 48; seed++) { const why = reject(seed); if (why) reasons[why] = (reasons[why] || 0) + 1; else good.push(seed); }
const used = JSON.parse(/const SEEDS = (\[.*?\]);/.exec(readFileSync(new URL('../src/die.js', import.meta.url), 'utf8'))[1]);
const same = JSON.stringify(good) === JSON.stringify(used);
console.log(good.length, 'throws of', Math.min(...durations).toFixed(2), 'to', Math.max(...durations).toFixed(2), 'seconds. Rejected:', reasons);
console.log(same ? 'ok   the same throws as in die.js\nALL GOOD' : 'FAIL not the throws in die.js\nNOT GOOD'); process.exit(same ? 0 : 1);
