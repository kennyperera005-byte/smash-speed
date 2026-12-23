// How often does the range contain the true speed? Made-up smashes, so the truth is known.
// Run everything: node tests/coverage.mjs
// Run one setup:  node tests/coverage.mjs 200 court 240
import { estimate } from '../js/estimate.js';
import { fakeSmash } from './helpers.js';

const N = Number(process.argv[2] || 200);
const modes = process.argv[3] ? [process.argv[3]] : ['court', 'length'];
const rates = process.argv[4] ? [Number(process.argv[4])] : [240, 120, 60, 30];
for (const mode of modes) for (const fps of rates) {
  let inside = 0, n = 0, failed = 0;
  const err = [], half = [], bias = [];
  for (let s = 1; s <= N; s++) {
    const { truth, input } = fakeSmash(s * 31 + fps, { fps, mode, frames: Math.round(fps * 0.06) + 2 });
    if (input.obs.length < 2 || (mode === 'court' && input.geometry.points.length < 5)) { failed++; continue; }
    let r;
    try { r = estimate(input, { runs: 200, budget: false }); } catch { failed++; continue; }
    n++;
    if (r.low <= truth && truth <= r.high) inside++;
    err.push(Math.abs(r.kmh / truth - 1)); half.push(r.halfWidth); bias.push(r.kmh / truth - 1);
  }
  const med = (a) => (a.sort((x, y) => x - y)[a.length >> 1] * 100).toFixed(1);
  console.log(`${mode.padEnd(6)} ${String(fps).padStart(3)} fps  n=${n} refused=${failed}  truth in range ${(100 * inside / n).toFixed(0)}%  typical error ${med(err)}%  bias ${med(bias)}%  half-range ${med(half)}%`);
}
