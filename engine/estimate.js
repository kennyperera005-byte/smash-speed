// Turns marks on video frames into a speed and an honest range.
//
// 1. Scale: every pixel is mapped onto the upright plane the shuttle flew in.
// 2. Fit: a drag-and-gravity flight is fitted to all marked positions at once.
// 3. Rewind: the fitted flight is followed back to the point of contact.
// 4. Range: steps 1-3 are repeated hundreds of times, each time nudging every input by
//    as much as it could plausibly be wrong. The spread of answers is the range.
import { advance, speed, speedBefore, SHUTTLES, KMH } from './physics.js';
import { leastSquares, random, quantile } from './solve.js';
import { solveCamera, toFloor } from './court.js';

export const RUNS = 400;
const SOURCES = ['marks', 'scale', 'angle', 'timing', 'drag', 'contact'];
// Real shuttles wobble and swing round in the first metre, so the smooth model can be off by
// about this much at the racket (compare the measured and fitted speeds in arXiv:2601.01412, fig. 5).
const MODEL_SPREAD = 0.02;
const RAD = Math.PI / 180;

export class EstimateError extends Error {}

const apply = (H, x, z) => {
  const w = H[2][0] * x + H[2][1] * z + H[2][2];
  return [(H[0][0] * x + H[0][1] * z + H[0][2]) / w, (H[1][0] * x + H[1][1] * z + H[1][2]) / w];
};

function invert(H, u, v) {
  const a = H[0][0] - u * H[2][0], b = H[0][1] - u * H[2][1], c = u * H[2][2] - H[0][2];
  const d = H[1][0] - v * H[2][0], e = H[1][1] - v * H[2][1], f = v * H[2][2] - H[1][2];
  const D = a * e - b * d;
  return [(c * e - b * f) / D, (a * f - c * d) / D];
}

// Returns the 3x3 map from metres in the flight plane to pixels.
function plane(input, noise, base) {
  const g = input.geometry;
  if (g.kind === 'length') {
    const px = Math.hypot(g.a.u - g.b.u + noise('scale') * input.tapSigma, g.a.v - g.b.v + noise('scale') * input.tapSigma);
    const scale = (px / g.metres) * Math.exp(noise('scale') * Math.hypot(g.lengthSpread, g.depthSpread));
    // Being off square always shortens what the camera sees, so allow for the typical amount.
    const off = noise.live('angle') ? Math.hypot(noise('angle'), noise('angle')) * g.angleSpread * RAD : g.angleSpread * RAD;
    const s = scale * Math.cos(Math.min(off, 1.2));
    return { H: [[s, 0, input.contact.u], [0, -scale, input.contact.v], [0, 0, 1]] };
  }
  const jitter = (p) => ({ ...p, u: p.u + noise('scale') * input.tapSigma, v: p.v + noise('scale') * input.tapSigma });
  const cam = noise.live('scale') ? solveCamera(g.points.map(jitter), input.W, input.H, input.tapSigma, base.cam) : base.cam;
  if (!cam) return null;
  const A = toFloor(cam.P, g.from.u, g.from.v), B = toFloor(cam.P, g.to.u, g.to.v);
  if (!A || !B) return null;
  for (let i = 0; i < 2; i++) { A[i] += noise('angle') * g.fromSpread; B[i] += noise('angle') * g.toSpread; }
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (len < 1.5) return null;
  const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  const { P } = cam;
  const view = [A[0] - cam.position[0], A[1] - cam.position[1]];
  return {
    H: P.map((r) => [r[0] * d[0] + r[1] * d[1], r[2], r[0] * A[0] + r[1] * A[1] + r[3]]),
    // 1 = camera square to the shot, 0 = camera looking straight along it
    square: Math.abs(view[0] * d[1] - view[1] * d[0]) / Math.hypot(...view),
    net: d[0] ? (6.7 - A[0]) / d[0] : null,
  };
}

// Phone sensors read the picture line by line, so each spot in the frame has a slightly
// different time. Gives 0-1: how far through the read-out this pixel was.
const scanline = ({ W, H, rotation = 0 }, u, v) => ({ 0: v / H, 90: 1 - u / W, 180: 1 - v / H, 270: u / W }[rotation] ?? v / H);

function fitFlight(input, H, obs, prior, sigma) {
  const pts = obs.map((o) => invert(H, o.u, o.v));
  const last = obs.length - 1;
  const span = obs[last].t - obs[0].t;
  const T0 = obs[0].t;
  const L0 = Math.exp(prior.mean);
  const dist = Math.hypot(pts[last][0] - pts[0][0], pts[last][1] - pts[0][1]);
  if (!(span > 0) || !(dist > 0.05) || !Number.isFinite(dist)) return null;
  // With drag alone: time = L / v0 * (exp(d / L) - 1)
  const v0 = Math.min(400, (L0 / span) * (Math.exp(Math.min(dist, 14) / L0) - 1));
  const dir = [(pts[last][0] - pts[0][0]) / dist, (pts[last][1] - pts[0][1]) / dist];
  const start = [pts[0][0], pts[0][1], v0 * dir[0], v0 * dir[1], prior.mean];
  const fit = leastSquares((q) => {
    const L = Math.exp(q[4]);
    if (!(L > 0.5 && L < 50) || Math.hypot(q[2], q[3]) > 2000) return Array(obs.length * 2 + 1).fill(1e6);
    let s = q.slice(0, 4), t = T0;
    const r = [];
    for (const o of obs) {
      s = advance(s, o.t - t, L);
      t = o.t;
      const [u, v] = apply(H, s[0], s[1]);
      r.push((u - o.u) / sigma, (v - o.v) / sigma);
    }
    r.push((q[4] - prior.mean) / prior.spread);
    return r;
  }, start, [1e-5, 1e-5, 1e-3, 1e-3, 1e-5], 20);
  return fit && { state: fit.q.slice(0, 4), L: Math.exp(fit.q[4]), residuals: fit.residuals };
}

function once(input, noise, base, sigma) {
  const pl = plane(input, noise, base);
  if (!pl) return null;
  const readout = noise.live('timing') ? noise.uniform('timing') * input.readoutMax : input.readoutMax / 2;
  const obs = input.obs.map((o) => ({
    t: o.t + readout * scanline(input, o.u, o.v),
    u: o.u + noise('marks') * sigma,
    v: o.v + noise('marks') * sigma,
  }));
  const sh = SHUTTLES[input.shuttle];
  const prior = { mean: Math.log(sh.L) + noise('drag') * sh.spread, spread: sh.spread };
  const fit = fitFlight(input, pl.H, obs, prior, sigma);
  if (!fit) return null;
  const hit = invert(pl.H, input.contact.u, input.contact.v);
  // The shuttle was still drifting towards the racket in the last frame before the hit.
  const blur = 0.05 + 6 * input.dt;
  const back = Math.max(0, Math.hypot(fit.state[0] - hit[0], fit.state[1] - hit[1]) + noise('contact') * blur);
  const first = speed(fit.state);
  const v = speedBefore(first, back, fit.L) * Math.exp(noise('contact') * MODEL_SPREAD);
  if (!Number.isFinite(v) || v > 1000) return null;
  // Time from contact to the first mark: must be under one frame if the marks are right.
  return { v, first, back, lead: (fit.L / v) * (Math.exp(back / fit.L) - 1), ...pl, ...fit, obs };
}

function noiseFor(rng, only) {
  const live = (s) => !!rng && (!only || only === s);
  const n = (s) => (live(s) ? rng.normal() : 0);
  n.live = live;
  n.uniform = (s) => (live(s) ? rng.uniform() : 0.5);
  return n;
}

/*
input = {
  W, H, rotation,                    frame size in pixels, and how the phone was held
  dt,                                real seconds between frames
  obs: [{ t, u, v }],                shuttle after the hit: real seconds and pixels
  contact: { u, v },                 shuttle in the last frame before the hit
  shuttle: 'feather'|'plastic'|'unknown',
  geometry:
    { kind: 'length', a, b, metres, lengthSpread, depthSpread, angleSpread (degrees) }
    { kind: 'court', points: [{ id, u, v }], from, to, fromSpread, toSpread (metres) }
}
*/
export function estimate(raw, { runs = RUNS, seed = 7, budget = true } = {}) {
  const px = Math.max(raw.W, raw.H) / 1920;
  const input = { tapSigma: 3 * px, markSigma: 2.5 * px, readoutMax: Math.min(raw.dt, 0.012), ...raw };
  if (input.obs.length < 2) throw new EstimateError('Mark the shuttle in at least two frames after the hit.');

  const still = noiseFor(null);
  const base = {};
  if (input.geometry.kind === 'court') {
    base.cam = solveCamera(input.geometry.points, input.W, input.H, input.tapSigma);
    if (!base.cam) throw new EstimateError('The court points don’t fit a real court. Check that each tap matches the point on the map.');
  }
  let best = once(input, still, base, input.markSigma);
  if (!best) throw new EstimateError('These marks don’t describe a flight. Check the shuttle marks and the scale.');

  // If the marks scatter more than expected around the fitted flight, trust them less.
  const dof = Math.max(1, input.obs.length * 2 - 4);
  const chi = best.residuals.reduce((s, r) => s + r * r, 0) / dof;
  const sigma = input.markSigma * Math.max(1, Math.sqrt(chi));
  if (sigma > input.markSigma) best = once(input, still, base, sigma) || best;

  const sample = (n, s, only) => {
    const rng = random(s), out = [];
    for (let i = 0; i < n; i++) { const r = once(input, noiseFor(rng, only), base, sigma); if (r) out.push(r); }
    return out;
  };
  const all = sample(runs, seed);
  if (all.length < runs * 0.7) throw new EstimateError('Small changes in the marks give wildly different answers. The camera may be looking along the shot, or the scale points may be too close together.');
  const speeds = all.map((r) => r.v * KMH).sort((a, b) => a - b);
  const [low, mid, high] = [0.05, 0.5, 0.95].map((p) => quantile(speeds, p));

  let shares = null;
  if (budget) {
    const spread = SOURCES.map((s, i) => {
      const v = sample(Math.round(runs / 5), seed + 100 + i, s).map((r) => r.v);
      const m = v.reduce((a, b) => a + b, 0) / v.length;
      return v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length;
    });
    const total = spread.reduce((a, b) => a + b, 0) || 1;
    shares = SOURCES.map((id, i) => ({ id, share: spread[i] / total })).sort((a, b) => b.share - a.share);
  }

  // How speed falls with distance from the racket, for the chart.
  const reach = Math.max(best.back + 1, ...best.obs.map((o) => { const [x, z] = invert(best.H, o.u, o.v); return best.back + Math.hypot(x - best.state[0], z - best.state[1]); }));
  const curve = [];
  for (let i = 0; i <= 40; i++) {
    const d = (reach * i) / 40;
    const at = all.map((r) => r.v * KMH * Math.exp(-d / r.L)).sort((a, b) => a - b);
    curve.push({ d, low: quantile(at, 0.05), mid: quantile(at, 0.5), high: quantile(at, 0.95) });
  }
  const pos = best.obs.map((o) => ({ p: invert(best.H, o.u, o.v), t: o.t }));
  const along = (p) => best.back + Math.hypot(p[0] - best.state[0], p[1] - best.state[1]);
  const steps = pos.slice(1).map((b, i) => {
    const a = pos[i];
    return { d: (along(a.p) + along(b.p)) / 2, kmh: (Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) / (b.t - a.t)) * KMH };
  });
  const misfit = best.residuals.slice(0, -1);
  const span = pos[pos.length - 1];

  return {
    kmh: mid, low, high,
    halfWidth: (high - low) / 2 / mid,
    average: (Math.hypot(span.p[0] - pos[0].p[0], span.p[1] - pos[0].p[1]) / (span.t - pos[0].t)) * KMH,
    lastFrame: curve[curve.length - 1],
    atNet: best.net > best.back && best.net < 13 ? best.v * KMH * Math.exp(-best.net / best.L) : null,
    dragLength: best.L, back: best.back, lead: best.lead,
    square: best.square ?? null, courtError: base.cam?.rms ?? null,
    markErrors: best.obs.map((_, i) => Math.hypot(misfit[2 * i], misfit[2 * i + 1]) * sigma),
    path: flightPath(best, input), shares, curve, steps, runs: all.length, camera: base.cam || null,
  };
}

function flightPath(best, input) {
  const t0 = best.obs[0].t, t1 = best.obs[best.obs.length - 1].t;
  const out = [[input.contact.u, input.contact.v]];
  for (let i = 0; i <= 30; i++) {
    const s = advance(best.state, ((t1 - t0) * i) / 30, best.L);
    out.push(apply(best.H, s[0], s[1]));
  }
  return out;
}

// Things that look wrong with the result, in plain words.
export function checks(result, input) {
  const out = [];
  const frame = input.dt * 1000;
  if (result.lead > input.dt * 1.35) out.push({ level: 'warn', text: `The marks put the hit ${Math.round(result.lead * 1000)} ms before the first shuttle mark, but the frames are only ${frame.toFixed(1)} ms apart. Check that the hit frame and the first mark are neighbours.` });
  if (result.kmh > 565) out.push({ level: 'warn', text: 'This is above the 565 km/h world record, so something is off. The usual cause is the wrong recording speed or a scale that is too long.' });
  else if (result.low > 420) out.push({ level: 'warn', text: 'This is up with the fastest professionals. Double-check the recording speed and the scale before you share it.' });
  if (result.kmh < 60) out.push({ level: 'warn', text: 'This is very slow for a smash. If the clip plays in slow motion, set the real recording speed in step 2.' });
  if (result.square !== null && result.square < 0.35) out.push({ level: 'warn', text: 'The camera is looking almost along the shot, which hides most of the movement. A view from the side works far better.' });
  const px = Math.max(input.W, input.H) / 1920;
  const bad = result.markErrors.map((e, i) => (e > 14 * px ? i + 1 : 0)).filter(Boolean);
  if (bad.length) out.push({ level: 'warn', text: `Shuttle mark ${bad.join(', ')} sits away from the fitted flight. Check ${bad.length > 1 ? 'those marks' : 'that mark'} in step 3.` });
  if (result.courtError > 12 * px) out.push({ level: 'warn', text: 'The court points don’t line up well with a real court. Check the taps in step 4.' });
  if (input.obs.length < 4) out.push({ level: 'note', text: `Only ${input.obs.length} shuttle marks. Four or more give a tighter range.` });
  if (input.dt > 1 / 100) out.push({ level: 'note', text: `At ${Math.round(1 / input.dt)} frames a second the shuttle covers metres between frames. Filming at 240 will narrow the range a lot.` });
  return out;
}
