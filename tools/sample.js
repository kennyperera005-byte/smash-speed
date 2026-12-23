// Draws the simulated smash, one frame at a time. The physics is the same drag law the app
// fits, so this clip checks the video reading, tracking and geometry. It is not proof of real-world accuracy.
import { advance, aim } from '../engine/physics.js';
import { project, COURT_POINTS, COURT } from '../engine/court.js';
import { random } from '../engine/solve.js';
import { lookAt } from '../tests/helpers.js';

const W = 1920, H = 1080, FPS = 240, KMH = 300, L = 4.5;
const cam = lookAt([5.6, -7.6, 2.3], [5.9, 3, 0.95], 0.72, W, H);
const hit = [2.3, 2.6, 2.62], land = [10.6, 4.1], T = 40.37 / FPS;
const range = Math.hypot(land[0] - hit[0], land[1] - hit[1]), d = [(land[0] - hit[0]) / range, (land[1] - hit[1]) / range];
const v0 = KMH / 3.6, a = aim(v0, hit[2], range, L);
const start = [0, hit[2], v0 * Math.cos(a), v0 * Math.sin(a)];
let end = 0; while (advance(start, end, L, 0.001)[1] > 0.03) end += 0.0005;

// Before the hit the shuttle drifts down onto the racket; after landing it lies still.
function shuttle(t) {
  if (t < T) { const u = T - t; return { p: [hit[0] + 1.5 * u, hit[1], hit[2] + 6 * u], dir: [-0.2, 0, -1] }; }
  const s = advance(start, Math.min(t - T, end), L, 0.001), n = Math.hypot(s[2], s[3]);
  return { p: [hit[0] + s[0] * d[0], hit[1] + s[0] * d[1], s[1]], dir: [s[2] / n * d[0], s[2] / n * d[1], s[3] / n] };
}

const c = document.querySelector('#c'), g = c.getContext('2d', { willReadFrequently: true });
const P = (x, y, z) => project(cam.P, [x, y, z]);
const line = (A, B, m, col) => {
  const p = P(...A), q = P(...B);
  const f = 0.72 * W;
  g.strokeStyle = col; g.lineWidth = Math.max(1, (m * f) / ((p[2] + q[2]) / 2));
  g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
};
const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => { const q = P(...p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); };

function scene(t) {
  g.lineCap = 'round';
  g.fillStyle = '#26302f'; g.fillRect(0, 0, W, H);
  poly([[-9, 11, 0], [23, 11, 0], [23, -6, 0], [-9, -6, 0]], '#4a4038');
  for (let x = -8; x < 22; x += 2) poly([[x, 11, 0], [x + 0.06, 11, 0], [x + 0.06, 11, 6], [x, 11, 6]], '#1f2827');
  poly([[-1.6, 8, 0], [15, 8, 0], [15, -1.6, 0], [-1.6, -1.6, 0]], '#1d5a45');
  const { length: X, width: Y, net: N, service: S } = COURT, w = '#e8ebe4';
  for (const y of [0, 0.46, 5.64, Y]) line([0, y, 0], [X, y, 0], 0.04, w);
  for (const x of [0, 0.76, N - S, N + S, X - 0.76, X]) line([x, 0, 0], [x, Y, 0], 0.04, w);
  line([0, Y / 2, 0], [N - S, Y / 2, 0], 0.04, w); line([N + S, Y / 2, 0], [X, Y / 2, 0], 0.04, w);
  player(t);
  for (let y = 0; y <= Y; y += 0.1) line([N, y, 0.79], [N, y, 1.52], 0.004, 'rgba(20,20,20,.55)');
  for (let z = 0.79; z < 1.5; z += 0.1) line([N, 0, z], [N, Y, z], 0.004, 'rgba(20,20,20,.55)');
  line([N, 0, 1.53], [N, Y, 1.53], 0.06, '#e8ebe4');
  for (const y of [0, Y]) line([N, y, 0], [N, y, 1.55], 0.05, '#a9b0ad');
}

function player(t) {
  const x = 1.95, y = 2.6, skin = '#9b6a4a', shirt = '#a33d2c', dark = '#20242c';
  line([x - 0.3, y - 0.1, 0.06], [x - 0.1, y - 0.05, 0.5], 0.13, skin); line([x - 0.1, y - 0.05, 0.5], [x, y, 0.95], 0.17, dark);
  line([x + 0.35, y + 0.1, 0.06], [x + 0.25, y + 0.05, 0.5], 0.13, skin); line([x + 0.25, y + 0.05, 0.5], [x, y, 0.95], 0.17, dark);
  line([x, y, 0.98], [x + 0.05, y, 1.45], 0.34, shirt); line([x + 0.08, y, 1.72], [x + 0.08, y, 1.76], 0.2, skin);
  line([x + 0.05, y + 0.15, 1.48], [x + 0.45, y + 0.2, 1.6], 0.09, skin);
  // The racket swings through the shuttle at time T, then follows through.
  const w = Math.max(-1.4, Math.min(1.7, (t - T) * 46)), sh = [x + 0.03, y - 0.1, 1.5];
  const e = 0.35 + w * 0.35, hand = [sh[0] + 0.55 * Math.sin(e), sh[1] + 0.05, sh[2] + 0.5 * Math.cos(e)];
  const ang = Math.atan2(hit[0] - 0.03 - (sh[0] + 0.55 * Math.sin(0.35)), hit[2] - (sh[2] + 0.5 * Math.cos(0.35))) + w;
  const at = (k) => [hand[0] + k * Math.sin(ang), hand[1], hand[2] + k * Math.cos(ang)];
  line(sh, hand, 0.09, skin); line(hand, at(0.43), 0.016, '#14161a');
  const [o, q] = [P(...at(0.56)), P(...at(0.69))], r = Math.hypot(o[0] - q[0], o[1] - q[1]);
  g.strokeStyle = '#14161a'; g.lineWidth = 3; g.beginPath(); g.ellipse(o[0], o[1], r, r * 0.78, Math.atan2(q[1] - o[1], q[0] - o[0]), 0, 7); g.stroke();
  g.fillStyle = 'rgba(230,235,230,.10)'; g.fill();
}

function drawShuttle(t) {
  const { p, dir } = shuttle(t);
  const tip = P(p[0] + dir[0] * 0.03, p[1] + dir[1] * 0.03, p[2] + dir[2] * 0.03), tail = P(p[0] - dir[0] * 0.045, p[1] - dir[1] * 0.045, p[2] - dir[2] * 0.045);
  const s = (0.72 * W) / tip[2], n = Math.hypot(tail[1] - tip[1], tail[0] - tip[0]) || 1, nx = -(tail[1] - tip[1]) / n, ny = (tail[0] - tip[0]) / n;
  g.fillStyle = '#fbfbf6'; g.beginPath();
  g.moveTo(tip[0] + nx * s * 0.012, tip[1] + ny * s * 0.012); g.lineTo(tail[0] + nx * s * 0.032, tail[1] + ny * s * 0.032);
  g.lineTo(tail[0] - nx * s * 0.032, tail[1] - ny * s * 0.032); g.lineTo(tip[0] - nx * s * 0.012, tip[1] - ny * s * 0.012); g.fill();
  g.beginPath(); g.arc(tip[0], tip[1], s * 0.013, 0, 7); g.fill();
}

// Frame i, as seen through a 1/1000 s shutter with some sensor noise.
window.frame = (i) => {
  const t = i / FPS, N = 6, sum = new Float32Array(W * H * 3);
  scene(t);
  const still = g.getImageData(0, 0, W, H);
  const at = P(...shuttle(t).p), R = 90, x0 = Math.max(0, Math.round(at[0] - R)), y0 = Math.max(0, Math.round(at[1] - R));
  const w = Math.min(W - x0, 2 * R), h = Math.min(H - y0, 2 * R), part = new Float32Array(w * h * 4);
  for (let k = 0; k < N; k++) {
    g.putImageData(still, 0, 0);
    drawShuttle(t + ((k + 0.5) / N - 0.5) * 0.001);
    const q = g.getImageData(x0, y0, w, h).data;
    for (let j = 0; j < part.length; j++) part[j] += q[j] / N;
  }
  const mix = g.createImageData(w, h); mix.data.set(part);
  g.putImageData(still, 0, 0); g.putImageData(mix, x0, y0);
  g.fillStyle = 'rgba(11,10,9,.75)'; g.fillRect(0, 0, 560, 74);
  g.fillStyle = '#f5f0eb'; g.font = '600 32px sans-serif'; g.fillText('Simulated clip, not real footage', 28, 49);
  const img = g.getImageData(0, 0, W, H), r = random(i + 1);
  for (let j = 0; j < img.data.length; j += 4) { const e = (r.uniform() + r.uniform() - 1) * 9; img.data[j] += e; img.data[j + 1] += e; img.data[j + 2] += e; }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/jpeg', 0.95).split(',')[1];
};
window.frames = Math.ceil((T + end) * FPS) + 14;
window.hitSound = T + 8 / 343;

// Marks a careful person might make: right spot, a few pixels off.
const r = random(11), tap = (p, s = 2.5) => ({ u: Math.round(p[0] + r.normal() * s), v: Math.round(p[1] + r.normal() * s) });
const k = Math.floor(T * FPS);
window.marks = {
  note: 'Marks for the simulated clip, each a few pixels off on purpose.',
  trueSpeedKmh: KMH, shuttle: 'feather',
  contact: { i: k, ...tap(P(...shuttle(k / FPS).p)) },
  taps: [1, 2].map((n) => ({ i: k + n, ...tap(P(...shuttle((k + n) / FPS).p)) })),
  court: COURT_POINTS.map((q) => ({ q, p: P(q.x, q.y, q.z) })).filter(({ p }) => p[2] > 0 && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H).map(({ q, p }) => ({ id: q.id, ...tap(p) })),
  from: tap(P(hit[0] - 0.15, hit[1] + 0.1, 0)), to: tap(P(land[0], land[1], 0)),
};
window.ready = true;
