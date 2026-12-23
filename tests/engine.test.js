import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, aim, speed, speedBefore } from '../engine/physics.js';
import { solveCamera, project, enoughCourtPoints, COURT_POINTS } from '../engine/court.js';
import { estimate, checks, EstimateError } from '../engine/estimate.js';
import { findMover } from '../engine/track.js';
import { fakeSmash, lookAt } from './helpers.js';

test('a falling shuttle settles at sqrt(g L)', () => {
  const s = advance([0, 100, 0, 0], 8, 4.45);
  assert.ok(Math.abs(speed(s) - Math.sqrt(9.81 * 4.45)) < 0.01);
});

test('speed halves about every 3.1 m of fast flight at L = 4.45 m', () => {
  let s = [0, 0, 100, 0], t = 0;
  while (s[0] < 4.45 * Math.log(2)) { s = advance(s, 1e-4, 4.45); t += 1e-4; }
  assert.ok(Math.abs(speed(s) - 50) < 0.5);
  assert.ok(Math.abs(speedBefore(speed(s), s[0], 4.45) - 100) < 1);
});

test('aim lands the shot where asked', () => {
  const a = aim(80, 2.7, 9, 4.45);
  let s = [0, 2.7, 80 * Math.cos(a), 80 * Math.sin(a)];
  while (s[1] > 0) s = advance(s, 0.001, 4.45);
  assert.ok(Math.abs(s[0] - 9) < 0.1);
});

const seen = (cam, W, H) => COURT_POINTS.map((p) => { const [u, v, w] = project(cam.P, [p.x, p.y, p.z]); return { id: p.id, u, v, w }; })
  .filter((p) => p.w > 0 && p.u > 0 && p.u < W && p.v > 0 && p.v < H);

test('the camera is found from court taps, even when the map is read back to front', () => {
  const cam = lookAt([5, -8, 2.5], [5.5, 3, 1], 0.75, 1920, 1080);
  const taps = seen(cam, 1920, 1080);
  assert.ok(taps.length >= 6);
  for (const mirror of [false, true]) {
    const swap = { 0: '2', 1: '1', 2: '0' };
    const t = taps.map((p) => (mirror ? { ...p, id: p.id[0] + swap[p.id[1]] } : p));
    const got = solveCamera(t, 1920, 1080);
    assert.ok(got.rms < 1, `rms ${got.rms}`);
    assert.equal(got.flipped, mirror);
    [5, -8, 2.5].forEach((v, i) => assert.ok(Math.abs(got.position[i] - v) < 0.2, `${got.position}`));
  }
});

test('points in one line are not enough', () => {
  assert.equal(enoughCourtPoints(['a0', 'a1', 'a2', 'b0']), false);
  assert.equal(enoughCourtPoints(['a0', 'a2', 'b0', 'b2']), true);
});

test('the range holds the true speed about as often as it claims', () => {
  for (const mode of ['court', 'length']) {
    let inside = 0;
    for (let s = 1; s <= 60; s++) {
      const { truth, input } = fakeSmash(s * 7, { mode });
      const r = estimate(input, { runs: 150, budget: false });
      if (r.low <= truth && truth <= r.high) inside++;
    }
    assert.ok(inside >= 49, `${mode}: ${inside}/60`);
  }
});

test('the same marks always give the same answer', () => {
  const { input } = fakeSmash(5);
  assert.equal(estimate(input).kmh, estimate(input).kmh);
});

test('fewer frames a second gives a wider range', () => {
  const at = (fps) => { let s = 0; for (let k = 1; k <= 12; k++) s += estimate(fakeSmash(k, { fps, frames: fps / 15, mode: 'length' }).input, { runs: 150, budget: false }).halfWidth; return s; };
  assert.ok(at(30) > at(240) * 1.2);
});

test('playing 8x slow without saying so is called out', () => {
  const { input } = fakeSmash(3, { kmh: 300 });
  const slow = { ...input, dt: input.dt * 8, obs: input.obs.map((o) => ({ ...o, t: o.t * 8 })) };
  const r = estimate(slow, { budget: false });
  assert.ok(checks(r, slow).some((c) => /slow/.test(c.text)));
});

test('one mark is refused, not guessed', () => {
  const { input } = fakeSmash(3);
  assert.throws(() => estimate({ ...input, obs: input.obs.slice(0, 1) }), EstimateError);
});

test('the tracker finds a small moving blob and ignores a still one', () => {
  const frame = (x) => {
    const w = 80, h = 60, data = new Float32Array(w * h).fill(60);
    const blob = (cx, cy) => { for (let y = -3; y <= 3; y++) for (let k = -3; k <= 3; k++) data[(cy + y) * w + cx + k] = 220; };
    blob(60, 15); blob(x, 40);
    return { x0: 100, y0: 200, w, h, data };
  };
  const hit = findMover(frame(15), frame(35), frame(55), 137, 238, 30);
  assert.ok(Math.abs(hit.u - 135.5) < 0.1 && Math.abs(hit.v - 240.5) < 0.1);
});
