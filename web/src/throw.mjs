/* A real throw: a cube with round corners that bounces on the table and tips over.
   Only + - * / and square roots, so every phone calculates exactly the same path. */
const H = .5, R = .13, G = 27, DT = 1 / 240, I = 1 / 6;
const CORNERS = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CORNERS.push([x * (H - R), y * (H - R), z * (H - R)]);
const rotate = ([x, y, z, w], [a, b, c]) => { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
export function simulate(seed) {
  let s = Math.imul(seed + 1, 2654435761) >>> 0; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const side = seed % 2 ? 1 : -1; let p = [-side * 6, 1.5 + r(), (r() - .5) * 2.5], v = [side * (7 + 3 * r()), 1.5 + 2 * r(), (r() - .5) * 3], w = [(r() - .5) * 12, (r() - .5) * 9, -side * (9 + 8 * r())];
  let q = [r() - .5, r() - .5, r() - .5, r() - .5]; const renormalize = () => { const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); q = q.map(x => x / l); }; renormalize();
  const frames = [[...p, ...q]], taps = []; let stillSteps = 0, step = 0, last = -1;
  for (; step < 960 && stillSteps < 14; step++) {
    v[1] -= G * DT; const c = [];
    for (const h of CORNERS) { const a = rotate(q, h); a[1] -= R; if (p[1] + a[1] < .002) c.push({ a, n: 0, t: [0, 0], depth: p[1] + a[1], v0: v[1] + w[2] * a[0] - w[0] * a[2] }); }
    for (let k = 0; k < 8; k++) for (const o of c) {
      const [x, y, z] = o.a, target = o.v0 < -1.1 ? -.42 * o.v0 : 0;
      let j = (target - (v[1] + w[2] * x - w[0] * z)) / (1 + (x * x + z * z) / I); const old = o.n; o.n = Math.max(0, old + j); j = o.n - old;
      v[1] += j; w[0] -= z * j / I; w[2] += x * j / I;
      const g = .38 * o.n, push = (axis, sn, mass, apply) => { const before = o.t[axis], next = Math.max(-g, Math.min(g, before - sn / mass)); o.t[axis] = next; apply(next - before); };
      push(0, v[0] + w[1] * z - w[2] * y, 1 + (y * y + z * z) / I, d => { v[0] += d; w[1] += z * d / I; w[2] -= y * d / I; });
      push(1, v[2] + w[0] * y - w[1] * x, 1 + (x * x + y * y) / I, d => { v[2] += d; w[0] += y * d / I; w[1] -= x * d / I; });
    }
    const hit = Math.min(0, ...c.map(o => o.v0)); if (hit < -1.3 && step - last > 9) { taps.push([step * DT, Math.min(1, -hit / 9)]); last = step; }
    if (c.length) { const d = Math.min(...c.map(o => o.depth)); if (d < 0) p[1] -= d * .5; w = w.map(x => x * (1 - 1.2 * DT)); }
    p = p.map((x, i) => x + v[i] * DT);
    const [x, y, z, u] = q, [a, b, d] = w, f = DT / 2; q = [x + f * (a * u + b * z - d * y), y + f * (b * u + d * x - a * z), z + f * (d * u + a * y - b * x), u - f * (a * x + b * y + d * z)]; renormalize();
    const e = v[0] * v[0] + v[1] * v[1] + v[2] * v[2], ew = w[0] * w[0] + w[1] * w[1] + w[2] * w[2]; stillSteps = c.length > 2 && e < .02 && ew < .05 ? stillSteps + 1 : 0;
    if (step % 4 === 3) frames.push([...p, ...q]);
  }
  frames.push([...p, ...q]);
  // which side of the cube is on top?
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => rotate(q, a)[1]), i = axes.map(Math.abs).indexOf(Math.max(...axes.map(Math.abs))), top = [0, 0, 0]; top[i] = Math.sign(axes[i]);
  // move the path so that it ends in the middle
  const [ex, , ez] = p; for (const b of frames) { b[0] -= ex; b[2] -= ez; }
  return { frames, taps, top, flatness: Math.abs(axes[i]), duration: (frames.length - 1) / 60, settled: stillSteps >= 14, side, height: p[1] };
}
