/* Draws a die with round corners in WebGL2, without a library. */
const SEEDS = [45,108,268,284,289,302,325,337,353,454,494,508,517,546,552,578,592,680,690,803,923,941,964,1025,1068,1090,1136,1142,1182,1366,1408,1488,1499,1508,1557,1707,1731,1752,1775,1776,1791,1819,1854,1892,1926,1966,1988,2038];
const rollPaths = {}, rollPath = i => rollPaths[i] || (rollPaths[i] = trimStart(simulate(SEEDS[i % SEEDS.length])));
// skip the part where the die is still flying outside the picture
function trimStart(s) { let n = 0; while (Math.abs(s.frames[n + 1][0]) > 3.1) n++; const t = n / 60; return { ...s, frames: s.frames.slice(n), duration: s.duration - t, taps: s.taps.map(([a, k]) => [a - t, k]).filter(([a]) => a > 0) }; }
const PICK_UP = 320, SETTLE = 450;
// opposite sides add up to seven
const AXES = [0, [0, 0, 1], [1, 0, 0], [0, 1, 0], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const multiply = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z];
const normalize = q => { const l = Math.hypot(...q); return q.map(x => x / l); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
function slerp(a, b, k) {
  let d = a.reduce((s, x, i) => s + x * b[i], 0); if (d < 0) { b = b.map(x => -x); d = -d; } if (d > .9995) return normalize(a.map((x, i) => mix(x, b[i], k)));
  const h = Math.acos(d), s = Math.sin(h), p = Math.sin((1 - k) * h) / s, q = Math.sin(k * h) / s; return a.map((x, i) => p * x + q * b[i]);
}
// rotation from one axis to another
function shortestTurn(a, b) {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d > .5) return [0, 0, 0, 1]; if (d < -.5) return a[0] ? [0, 1, 0, 0] : [1, 0, 0, 0];
  return normalize([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1]);
}
// turn the resting die to a fixed angle, so the top is easy to read
function settle(q) {
  let best = [0, 9]; for (const a of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const v = rotate(q, a); if (Math.abs(v[1]) < best[1]) best = [Math.atan2(-v[2], v[0]), Math.abs(v[1])]; }
  const quarter = Math.PI / 2; let d = (.38 - best[0]) % quarter; if (d > quarter / 2) d -= quarter; if (d < -quarter / 2) d += quarter; return multiply([0, Math.sin(d / 2), 0, Math.cos(d / 2)], q);
}
function createDie(canvas) {
  let gl, u, count, color = [.12, .29, .23], current = null;
  const VS = `#version 300 es
  in vec3 p; in vec3 n; uniform mat4 vp; uniform vec4 q; uniform vec3 position, light; uniform float shadow; out vec3 lp; out vec3 wn;
  vec3 turn(vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  void main() { vec3 w = turn(p) + position; if (shadow > .5) { w.xz -= light.xz / light.y * w.y; w.y = 0.; } lp = p; wn = turn(n); gl_Position = vp * vec4(w, 1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec3 lp; in vec3 wn; uniform vec3 color, light; uniform float shadow; out vec4 result;
  void main() {
    if (shadow > .5) { result = vec4(.9, .9, .885, 1.); return; }
    vec3 a = abs(lp); vec2 k; int v; const float g = .25;
    if (a.z > a.x && a.z > a.y) { k = lp.xy; v = lp.z > 0. ? 1 : 6; } else if (a.x > a.y) { k = lp.yz; v = lp.x > 0. ? 2 : 5; } else { k = lp.zx; v = lp.y > 0. ? 3 : 4; }
    float d = 9.;
    if (v == 1 || v == 3 || v == 5) d = min(d, length(k));
    if (v > 1) d = min(d, min(length(k - vec2(-g, g)), length(k - vec2(g, -g))));
    if (v > 3) d = min(d, min(length(k - g), length(k + g)));
    if (v == 6) d = min(d, min(length(k - vec2(-g, 0.)), length(k - vec2(g, 0.))));
    vec3 edge = fwidth(lp); float f = max(min(fwidth(d), length(edge)), .001) * .8, pip = 1. - smoothstep(.092 - f, .092 + f, d), l = dot(normalize(wn), normalize(light)) * .5 + .5;
    result = vec4(mix(color * mix(.5, 1.16, l), vec3(mix(.72, 1.02, l)), pip), 1.);
  }`;
  function setUp() {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: true }); if (!gl) return false;
    const program = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
    gl.bindAttribLocation(program, 0, 'p'); gl.bindAttribLocation(program, 1, 'n'); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false; gl.useProgram(program);
    u = {}; for (const n of ['vp', 'q', 'position', 'light', 'shadow', 'color']) u[n] = gl.getUniformLocation(program, n);
    const e = H - R, grid = [], points = [], indices = []; for (let i = 6; i >= 0; i--) grid.push(-e - R * Math.tan(i / 6 * Math.PI / 4)); for (let i = 0; i <= 6; i++) grid.push(e + R * Math.tan(i / 6 * Math.PI / 4));
    const m = grid.length;
    for (let axis = 0; axis < 3; axis++) for (const t of [-1, 1]) {
      const b = points.length / 6;
      for (const y of grid) for (const x of grid) { const p = [0, 0, 0]; p[axis] = t * H; p[(axis + 1) % 3] = x; p[(axis + 2) % 3] = y; const c = p.map(z => clamp(z, -e, e)), l = Math.hypot(...p.map((z, i) => z - c[i])), n = p.map((z, i) => (z - c[i]) / l); points.push(...c.map((z, i) => z + n[i] * R), ...n); }
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = b + j * m + i; indices.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
    }
    count = indices.length; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); return true;
  }
  if (!setUp()) return null;
  // zoom 0 = the whole table, 1 = close to the die
  function draw(position, q, zoom) {
    if (gl.isContextLost()) return; const b = canvas.width, h = canvas.height; if (!b || !h) return;
    const el = mix(.72, 1.15, zoom), t = Math.tan(.25), aspect = b / h, tableWidth = mix(4.3, 2.3, zoom), tableHeight = mix(3.3, 1.85, zoom), distance = Math.max(tableWidth / (2 * t * aspect), tableHeight / (2 * t)), target = mix(.8, .42, zoom);
    const s = Math.sin(el), c = Math.cos(el), eye = [0, target + distance * s, distance * c], f = 1 / t, near = distance * .2, far = distance * 3 + 20;
    // view matrix: right (1,0,0), up (0,c,-s), back (0,s,c)
    const ty = -(eye[1] * c - eye[2] * s), tz = -(eye[1] * s + eye[2] * c), z1 = (far + near) / (near - far), z2 = 2 * far * near / (near - far);
    const vp = [f / aspect, 0, 0, 0, 0, f * c, z1 * s, -s, 0, -f * s, z1 * c, -c, 0, f * ty, z1 * tz + z2, -tz];
    gl.viewport(0, 0, b, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform4fv(u.q, q); gl.uniform3fv(u.position, position); gl.uniform3f(u.light, -.45, 1, .3); gl.uniform3fv(u.color, color);
    gl.depthMask(false); gl.uniform1f(u.shadow, 1); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.uniform1f(u.shadow, 0); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }
  return {
    setColor(hex) { color = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); },
    place(value, nr) { const sim = rollPath(nr), r = shortestTurn(AXES[value], sim.top), endPose = multiply(sim.frames.at(-1).slice(3), r); current = { sim, r, end: endPose, rest: settle(endPose), previous: current ? current.rest : null }; if (!current.previous) current.previous = current.rest; },
    // s = milliseconds since the throw started; returns whether something still moves
    frame(s, still) {
      const { sim, r, end: endPose, rest, previous: old } = current, duration = sim.duration * 1000, B = sim.frames; if (still || s >= duration + SETTLE) { draw([0, .5, 0], rest, 1); return false; }
      const zoomIn = smooth(clamp((s - duration + 380) / (380 + SETTLE)));
      if (s < 0) { const k = smooth(clamp(1 + s / PICK_UP)), p = B[0]; draw([p[0] * k, mix(.5, p[1], k) + 2.4 * k * (1 - k), p[2] * k], slerp(old, multiply(p.slice(3), r), k), 1 - k); }
      else if (s < duration) { const f = s * .06, i = Math.min(Math.floor(f), B.length - 2), k = f - i, a = B[i], b = B[i + 1]; draw([0, 1, 2].map(j => mix(a[j], b[j], k)), multiply(slerp(a.slice(3), b.slice(3), k), r), zoomIn); }
      else { const k = smooth(clamp((s - duration) / SETTLE)); draw([0, .5 + .9 * k * (1 - k), 0], slerp(endPose, rest, k), zoomIn); }
      return true;
    },
    restore: () => setUp(),
  };
}
