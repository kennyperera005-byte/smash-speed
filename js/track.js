// Follows the shuttle from frame to frame.
// Something moving fast is in this frame but in neither neighbour, so comparing three frames
// leaves the shuttle and removes everything that stands still.

export function findMover(prev, cur, next, x, y, reach, polarity = 0) {
  const { w, h, x0, y0, data } = cur;
  if ([prev, next].some((p) => p && (p.w !== w || p.h !== h))) return null;
  const run = (sign) => {
    const D = new Float32Array(w * h);
    let peak = 0, at = -1, sum = 0;
    for (let k = 0; k < D.length; k++) {
      const a = prev ? sign * (data[k] - prev.data[k]) : Infinity;
      const b = next ? sign * (data[k] - next.data[k]) : Infinity;
      const d = D[k] = Math.max(0, Math.min(a, b));
      sum += d;
      const dx = x0 + (k % w) - x, dy = y0 + ((k / w) | 0) - y;
      const s = d * Math.exp(-(dx * dx + dy * dy) / (2 * (reach / 1.8) ** 2));
      if (s > peak) { peak = s; at = k; }
    }
    if (at < 0) return null;
    const top = D[at], floor = sum / D.length;
    if (top < 14 || top < floor * 5) return null;
    // Take in the connected patch around the peak and weigh its centre.
    const cut = top * 0.35, seen = new Uint8Array(D.length), todo = [at];
    seen[at] = 1;
    let m = 0, mx = 0, my = 0, n = 0;
    while (todo.length) {
      const k = todo.pop(), px = k % w, py = (k / w) | 0;
      m += D[k]; mx += D[k] * px; my += D[k] * py; n++;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const qx = px + i, qy = py + j, q = qy * w + qx;
        if (qx >= 0 && qy >= 0 && qx < w && qy < h && !seen[q] && D[q] >= cut) { seen[q] = 1; todo.push(q); }
      }
    }
    if (n < 2) return null;
    return { u: x0 + mx / m + 0.5, v: y0 + my / m + 0.5, strength: top, size: n, polarity: sign };
  };
  if (polarity) return run(polarity);
  const [a, b] = [run(1), run(-1)];
  return !a ? b : !b ? a : a.strength * 1.15 >= b.strength ? a : b;
}

async function look(clip, i, x, y, reach, polarity) {
  const [p, c, n] = [await clip.patch(i - 1, x, y, reach), await clip.patch(i, x, y, reach), await clip.patch(i + 1, x, y, reach)];
  return c && findMover(p, c, n, x, y, reach, polarity);
}

// Moves a tap to the centre of the shuttle if there is a clear one right under it.
export async function snap(clip, i, u, v) {
  const r = Math.max(8, clip.W > clip.H ? clip.W / 100 : clip.H / 100);
  const hit = await look(clip, i, u, v, r, 0);
  return hit && Math.hypot(hit.u - u, hit.v - v) < r * 0.8 ? hit : null;
}

// Carries on from two marked frames until the shuttle is lost, turns, or leaves the picture.
export async function follow(clip, marks, max = 24) {
  const S = Math.max(clip.W, clip.H) / 1920;
  let [a, b] = marks.slice(-2);
  const found = [], polarity = b.polarity || 0;
  while (found.length < max && b.i + 1 < clip.count - 1) {
    const n = b.i - a.i;
    const du = (b.u - a.u) / n, dv = (b.v - a.v) / n, step = Math.hypot(du, dv);
    const i = b.i + 1, x = b.u + du * 0.95, y = b.v + dv * 0.95;
    if (x < 0 || y < 0 || x > clip.W || y > clip.H) break;
    const hit = await look(clip, i, x, y, Math.max(16 * S, step * 0.5), polarity);
    if (!hit) break;
    const nu = hit.u - b.u, nv = hit.v - b.v, go = Math.hypot(nu, nv);
    const turn = Math.acos(Math.min(1, Math.max(-1, (nu * du + nv * dv) / (go * step || 1))));
    // A shuttle in flight never speeds up and bends only gently.
    if (go > step * 1.25 + 4 * S || go < step * 0.6 - 4 * S || (step > 6 * S && turn > 0.35)) break;
    if (Math.min(hit.u, hit.v, clip.W - hit.u, clip.H - hit.v) < 6 * S) break;
    a = b;
    b = { i, u: hit.u, v: hit.v, polarity: polarity || hit.polarity, auto: true };
    found.push(b);
  }
  return found;
}
