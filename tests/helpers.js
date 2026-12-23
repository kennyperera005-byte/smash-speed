import { advance, aim, SHUTTLES } from '../engine/physics.js';
import { camera, project, solveCamera, toFloor, COURT_POINTS } from '../engine/court.js';
import { random } from '../engine/solve.js';

// A camera standing at `eye`, looking at `target`. f is focal length in frame widths.
export function lookAt(eye, target, f, W, H) {
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const z = unit(sub(target, eye)), x = unit(cross(z, [0, 0, 1])), y = cross(z, x);
  const R = [x, y, z];
  const S = Math.max(W, H) * f;
  const t = R.map((r) => -r.reduce((s, v, i) => s + v * eye[i], 0));
  const rows = R.map((r, i) => [...r, t[i]]);
  const P = [0, 1, 2].map((r) => (r === 2 ? rows[2] : rows[r].map((v, i) => S * v + (r ? H / 2 : W / 2) * rows[2][i])));
  return { P, position: eye };
}

// A made-up smash filmed by a made-up phone, with every input wrong by a realistic amount.
export function fakeSmash(seed, { fps = 240, mode = 'court', kmh, frames = 14 } = {}) {
  const r = random(seed), W = 1920, H = 1080, dt = 1 / fps;
  const u = (a, b) => a + (b - a) * r.uniform();
  const v0 = (kmh ?? u(130, 400)) / 3.6;
  const type = r.uniform() < 0.5 ? 'feather' : 'plastic';
  const L = SHUTTLES[type].L * Math.exp(r.normal() * SHUTTLES[type].spread);
  const hit = [u(1, 4), u(1, 5), u(2.3, 2.9)];
  const land = [u(9, 12.5), u(0.5, 5.6)];
  const range = Math.hypot(land[0] - hit[0], land[1] - hit[1]);
  const d = [(land[0] - hit[0]) / range, (land[1] - hit[1]) / range];
  const side = r.uniform() < 0.5 ? -1 : 1;
  const cam = mode === 'court'
    ? lookAt([u(1, 9), side < 0 ? u(-9, -5) : u(11, 15), u(1.2, 4)], [u(4.5, 6.5), 3, 1], u(0.62, 0.8), W, H)
    // Side-on: square to the shot give or take a few degrees.
    : (() => {
        const off = r.normal() * 6 * Math.PI / 180, D = u(6, 10);
        const n = [-d[1] * side, d[0] * side];
        const c = Math.cos(off), s = Math.sin(off), k = [n[0] * c - n[1] * s, n[0] * s + n[1] * c];
        const mid = [hit[0] + 2 * d[0], hit[1] + 2 * d[1]];
        return lookAt([mid[0] + k[0] * D, mid[1] + k[1] * D, 1.4], [...mid, 1.7], 0.8, W, H);
      })();
  const a = aim(v0, hit[2], range, L);
  const at = (t) => {
    const s = advance([0, hit[2], v0 * Math.cos(a), v0 * Math.sin(a)], t, L, 0.001);
    return project(cam.P, [hit[0] + s[0] * d[0], hit[1] + s[0] * d[1], s[1]]);
  };
  const readout = r.uniform() * Math.min(dt, 0.012);
  const tap = (p, s) => ({ u: p[0] + r.normal() * s, v: p[1] + r.normal() * s });
  const delay = r.uniform() * dt;
  const obs = [];
  for (let i = 0; i < frames; i++) {
    let t = delay + i * dt, p = at(t);
    const seen = () => p[0] > 5 && p[0] < W - 5 && p[1] > 5 && p[1] < H - 5;
    for (let k = 0; k < 4 && seen(); k++) p = at(t + readout * p[1] / H);
    if (!seen()) break;
    obs.push({ t: i * dt, ...tap(p, 2.5) });
  }
  const drift = [hit[0], hit[1], hit[2] + 6 * (dt - delay) * 0.7];
  const contact = tap(project(cam.P, drift), 3);
  let geometry;
  if (mode === 'court') {
    const seen = COURT_POINTS.map((p) => ({ id: p.id, p: project(cam.P, [p.x, p.y, p.z]) }))
      .filter(({ p }) => p[2] > 0.5 && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H);
    const flat = (x, y, s) => project(cam.P, [x + r.normal() * s, y + r.normal() * s, 0]);
    const [f, g] = [flat(hit[0], hit[1], 0.3), flat(land[0], land[1], 0.15)];
    geometry = { kind: 'court', points: seen.map(({ id, p }) => ({ id, ...tap(p, 3) })), from: { u: f[0], v: f[1] }, to: { u: g[0], v: g[1] }, fromSpread: 0.3, toSpread: 0.15 };
  } else {
    const k = 1 + r.normal() * 0.04;
    const c = [cam.position[0] + (hit[0] - cam.position[0]) * k, cam.position[1] + (hit[1] - cam.position[1]) * k];
    geometry = { kind: 'length', a: tap(project(cam.P, [...c, 0]), 3), b: tap(project(cam.P, [...c, 1.8]), 3), metres: 1.8 * (1 + r.normal() * 0.01), lengthSpread: 0.01, depthSpread: 0.04, angleSpread: 6 };
  }
  return { truth: v0 * 3.6, L, input: { W, H, rotation: 0, dt, obs, contact, shuttle: type, geometry } };
}

/** Swaps court lines for the player's height, as someone would tap it: a step from the hit, a little out, 4 px off. */
export function byHeight(input, seed) {
  const cam = solveCamera(input.geometry.points, input.W, input.H, 3), at = cam && toFloor(cam.P, input.geometry.from.u, input.geometry.from.v);
  if (!at) return false;
  const w = (k) => Math.sin(seed * k * 7.13), tap = (z, k) => { const p = project(cam.P, [at[0] + 0.4 * w(1), at[1] + 0.4 * w(2), z]); return { u: p[0] + 4 * w(k), v: p[1] + 4 * w(k + 1) }; };
  input.geometry = { kind: 'length', a: tap(0, 3), b: tap(1.7 * (1 + 0.012 * w(9)), 5), metres: 1.7, lengthSpread: 0.02, depthSpread: 0.08, angleSpread: 6 };
  return true;
}
