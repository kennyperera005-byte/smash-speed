// Works out where the camera stood, from court markings tapped in one frame.
// Metres: x runs along the court, y across it, z up. Sizes from the BWF Laws of Badminton.
import { leastSquares, solveLinear } from './solve.js';

export const COURT = { length: 13.4, width: 6.1, net: 6.7, service: 1.98, post: 1.55 };
const { length: CL, width: CW, net: NX, service: SV, post: PH } = COURT;

export const COURT_POINTS = [
  ['a0', 'Back corner', 0, 0], ['a1', 'Back line, centre', 0, CW / 2], ['a2', 'Back corner', 0, CW],
  ['b0', 'Short service line, side', NX - SV, 0], ['b1', 'Short service line, centre', NX - SV, CW / 2], ['b2', 'Short service line, side', NX - SV, CW],
  ['n0', 'Net post, foot', NX, 0], ['n2', 'Net post, foot', NX, CW],
  ['t0', 'Net post, top', NX, 0, PH], ['t2', 'Net post, top', NX, CW, PH],
  ['c0', 'Short service line, side', NX + SV, 0], ['c1', 'Short service line, centre', NX + SV, CW / 2], ['c2', 'Short service line, side', NX + SV, CW],
  ['d0', 'Back corner', CL, 0], ['d1', 'Back line, centre', CL, CW / 2], ['d2', 'Back corner', CL, CW],
].map(([id, label, x, y, z = 0]) => ({ id, label, x, y, z }));

const byId = Object.fromEntries(COURT_POINTS.map((p) => [p.id, p]));

function rotation([a, b, c]) {
  const th = Math.hypot(a, b, c);
  if (th < 1e-12) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const [x, y, z] = [a / th, b / th, c / th];
  const s = Math.sin(th), k = 1 - Math.cos(th), co = Math.cos(th);
  return [
    [co + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, co + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, co + z * z * k],
  ];
}

function rotationVector(R) {
  const c = Math.min(1, Math.max(-1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2));
  const th = Math.acos(c);
  if (th < 1e-8) return [0, 0, 0];
  if (Math.PI - th < 1e-4) {
    const d = [0, 1, 2].map((i) => Math.sqrt(Math.max(0, (R[i][i] + 1) / 2)));
    const i = d.indexOf(Math.max(...d));
    return [0, 1, 2].map((j) => (j === i ? d[i] : (R[i][j] + R[j][i]) / (4 * d[i])) * th);
  }
  const f = th / (2 * Math.sin(th));
  return [(R[2][1] - R[1][2]) * f, (R[0][2] - R[2][0]) * f, (R[1][0] - R[0][1]) * f];
}

// q = [log focal length in frame widths, rotation x3, translation x3]
export function camera(q, W, H) {
  const f = Math.exp(q[0]) * Math.max(W, H);
  const R = rotation([q[1], q[2], q[3]]);
  const t = [q[4], q[5], q[6]];
  const P = [0, 1, 2].map((r) => {
    const row = [R[r][0], R[r][1], R[r][2], t[r]];
    const last = [R[2][0], R[2][1], R[2][2], t[2]];
    if (r === 2) return last;
    const c = r === 0 ? W / 2 : H / 2;
    return row.map((v, i) => f * v + c * last[i]);
  });
  const position = [0, 1, 2].map((i) => -(R[0][i] * t[0] + R[1][i] * t[1] + R[2][i] * t[2]));
  return { P, position, q };
}

export function project(P, [x, y, z]) {
  const w = P[2][0] * x + P[2][1] * y + P[2][2] * z + P[2][3];
  return [
    (P[0][0] * x + P[0][1] * y + P[0][2] * z + P[0][3]) / w,
    (P[1][0] * x + P[1][1] * y + P[1][2] * z + P[1][3]) / w,
    w,
  ];
}

export function toFloor(P, u, v) {
  const A = [
    [P[0][0] - u * P[2][0], P[0][1] - u * P[2][1]],
    [P[1][0] - v * P[2][0], P[1][1] - v * P[2][1]],
  ];
  return solveLinear(A, [u * P[2][3] - P[0][3], v * P[2][3] - P[1][3]]);
}

function floorHomography(pts, W, H) {
  const S = Math.max(W, H);
  const A = [], b = [];
  for (const { X, u, v } of pts) {
    const x = X[0] / 10, y = X[1] / 10, a = (u - W / 2) / S, c = (v - H / 2) / S;
    A.push([x, y, 1, 0, 0, 0, -a * x, -a * y]); b.push(a);
    A.push([0, 0, 0, x, y, 1, -c * x, -c * y]); b.push(c);
  }
  const N = A[0].map((_, i) => A[0].map((__, j) => A.reduce((s, r) => s + r[i] * r[j], 0) + (i === j ? 1e-12 : 0)));
  const h = solveLinear(N, A[0].map((_, i) => A.reduce((s, r, k) => s + r[i] * b[k], 0)));
  return h && [[h[0] / 10, h[1] / 10, h[2]], [h[3] / 10, h[4] / 10, h[5]], [h[6] / 10, h[7] / 10, 1]];
}

const norm = (a) => Math.hypot(...a);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function poseFrom(Hm, f, sign) {
  const col = (j) => [Hm[0][j] / f, Hm[1][j] / f, Hm[2][j]].map((v) => v * sign);
  const [h1, h2, h3] = [col(0), col(1), col(2)];
  const s = 2 / (norm(h1) + norm(h2));
  const r1 = h1.map((v) => v / norm(h1));
  const dot = r1.reduce((a, v, i) => a + v * h2[i], 0);
  let r2 = h2.map((v, i) => v - dot * r1[i]);
  r2 = r2.map((v) => v / norm(r2));
  const r3 = cross(r1, r2);
  const R = [0, 1, 2].map((i) => [r1[i], r2[i], r3[i]]);
  return [Math.log(f), ...rotationVector(R), ...h3.map((v) => v * s)];
}

const STEPS = [1e-5, 1e-6, 1e-6, 1e-6, 1e-5, 1e-5, 1e-5];
// Phone video usually has a focal length near 0.75-1 frame widths. This is only a gentle nudge;
// zoomed-in clips still solve because the court markings outweigh it.
const FOCAL = { mean: Math.log(0.85), spread: 0.4 };

function refine(pts, q, W, H, sigma, iterations) {
  return leastSquares((p) => {
    const { P } = camera(p, W, H);
    const r = [];
    for (const { X, u, v } of pts) {
      const [a, b, w] = project(P, X);
      r.push(w > 0 ? (a - u) / sigma : 1e3, w > 0 ? (b - v) / sigma : 1e3);
    }
    r.push((p[0] - FOCAL.mean) / FOCAL.spread);
    return r;
  }, q, STEPS, iterations);
}

// taps: [{ id, u, v }]. Returns the camera, or null when the taps can't describe a real court.
// `from` is an earlier solution to start from.
export function solveCamera(taps, W, H, sigma = 3, from = null) {
  const world = (flip) => taps.map(({ id, u, v }) => {
    const { x, y, z } = byId[id];
    return { X: [x, flip ? CW - y : y, z], u, v };
  });
  if (from) {
    const fit = refine(world(from.flipped), from.q, W, H, sigma, 8);
    return fit && { ...camera(fit.q, W, H), flipped: from.flipped };
  }
  let best = null;
  // The court map can be read from either side, so try it both ways round.
  // Only one of them puts the camera above the floor.
  for (const flipped of [false, true]) {
    const pts = world(flipped);
    const floor = pts.filter((p) => p.X[2] === 0);
    if (floor.length < 4) return null;
    const Hm = floorHomography(floor, W, H);
    if (!Hm) continue;
    for (const f of [0.6, 0.85, 1.2, 1.9, 3]) {
      for (const sign of [1, -1]) {
        const q = poseFrom(Hm, f, sign);
        if (!q.every(Number.isFinite)) continue;
        const fit = refine(pts, q, W, H, sigma, 40);
        if (!fit) continue;
        const cam = camera(fit.q, W, H);
        if (cam.position[2] < 0.05 || pts.some((p) => project(cam.P, p.X)[2] <= 0)) continue;
        if (!best || fit.cost < best.cost) {
          const err = pts.map((p) => { const [a, b] = project(cam.P, p.X); return Math.hypot(a - p.u, b - p.v); });
          best = { ...cam, flipped, cost: fit.cost, errors: err, rms: Math.sqrt(err.reduce((s, e) => s + e * e, 0) / err.length) };
        }
      }
    }
  }
  return best;
}

// Needs four floor points that pin down a flat surface: no three in one straight line.
export function enoughCourtPoints(ids) {
  const p = ids.map((i) => byId[i]).filter((q) => q && q.z === 0);
  const area = (a, b, c) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y));
  for (let a = 0; a < p.length; a++) for (let b = a + 1; b < p.length; b++)
    for (let c = b + 1; c < p.length; c++) for (let d = c + 1; d < p.length; d++) {
      const q = [p[a], p[b], p[c], p[d]];
      if ([[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]].every(([i, j, k]) => area(q[i], q[j], q[k]) > 1)) return true;
    }
  return false;
}
