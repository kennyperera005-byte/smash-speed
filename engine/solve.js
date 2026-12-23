// Small numeric helpers: linear solve, least squares, random numbers.

export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x.every(Number.isFinite) ? x : null;
}

const sumSq = (r) => r.reduce((s, v) => s + v * v, 0);

// Levenberg-Marquardt. `residuals(q)` returns an array; `steps` sets the numeric derivative size.
export function leastSquares(residuals, q0, steps, iterations = 25) {
  let q = q0.slice();
  let r = residuals(q);
  let cost = sumSq(r);
  if (!Number.isFinite(cost)) return null;
  let lambda = 1e-3;
  const n = q.length;
  for (let it = 0; it < iterations; it++) {
    const J = q.map((_, j) => {
      const p = q.slice();
      p[j] += steps[j];
      const d = residuals(p);
      return d.map((v, i) => (v - r[i]) / steps[j]);
    });
    const JTJ = J.map((a) => J.map((b) => a.reduce((s, v, i) => s + v * b[i], 0)));
    const g = J.map((a) => -a.reduce((s, v, i) => s + v * r[i], 0));
    let improved = false;
    for (let t = 0; t < 8; t++) {
      const A = JTJ.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) + 1e-12 : v)));
      const d = solveLinear(A, g);
      if (d) {
        const next = q.map((v, i) => v + d[i]);
        const rn = residuals(next);
        const cn = sumSq(rn);
        if (cn < cost) {
          const gain = (cost - cn) / (cost + 1e-12);
          q = next; r = rn; cost = cn;
          lambda = Math.max(lambda / 5, 1e-9);
          improved = gain > 1e-7;
          break;
        }
      }
      lambda *= 6;
    }
    if (!improved) break;
  }
  return n && q.every(Number.isFinite) ? { q, cost, residuals: r } : null;
}

// Seeded random numbers, so the same marks always give the same answer.
export function random(seed = 1) {
  let a = seed >>> 0;
  const uniform = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
  return { uniform, normal };
}

export function quantile(sorted, p) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (i - lo);
}
