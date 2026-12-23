// The court on the guide page. A real drag calculation, drawn to scale in perspective:
// each dot is where one video frame would catch the shuttle.
import { advance, aim, speed, SHUTTLES } from './physics.js';
import { project, COURT } from './court.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (text != null) n.textContent = text; return n; };
const { length: X, width: Y, net: N, service: S } = COURT, L = SHUTTLES.feather.L;
const HIT = [1.6, 2.85], LAND = 12.6, LANE = 3.05;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.querySelector('#court'), slider = document.querySelector('#kmh');

const small = () => root.clientWidth < 620;
let W, H, cam, layer, run = 0;

// A camera at `eye` looking at `target`. f is the focal length in frame widths.
function view(eye, target, f) {
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const z = unit(target.map((v, i) => v - eye[i])), x = unit(cross(z, [0, 0, 1])), y = cross(z, x);
  const row = (r) => [...r, -(r[0] * eye[0] + r[1] * eye[1] + r[2] * eye[2])];
  const [a, b, c] = [x, y, z].map(row);
  return [a.map((v, i) => f * W * v + (W / 2) * c[i]), b.map((v, i) => f * W * v + (H / 2) * c[i]), c];
}
const at = (x, y, z) => project(cam, [x, y, z]);

function drawCourt() {
  [W, H] = small() ? [600, 390] : [1200, 430];
  cam = small() ? view([4.4, -13.2, 6.2], [6.55, 2.6, 1.0], 0.99) : view([3.9, -12.6, 5.2], [6.5, 2.6, 1.15], 0.96);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'A badminton court from the side. Dots mark the shuttle’s position in each video frame: far apart at the racket, bunched together by the time it lands.' });
  const poly = (pts, a) => svg.append(el('polygon', { points: pts.map((p) => at(...p).slice(0, 2).map((v) => v.toFixed(1)).join()).join(' '), ...a }));
  const line = (p, q, w, a = {}) => { const [b, c] = [at(...p), at(...q)]; svg.append(el('line', { x1: b[0], y1: b[1], x2: c[0], y2: c[1], stroke: '#F5F0EB', 'stroke-width': w, ...a })); };
  poly([[-0.7, -0.7, 0], [X + 0.7, -0.7, 0], [X + 0.7, Y + 0.9, 0], [-0.7, Y + 0.9, 0]], { fill: '#173D31' });
  const w = small() ? 1.4 : 2, dim = { opacity: 0.75 };
  for (const y of [0, 0.46, 5.64, Y]) line([0, y, 0], [X, y, 0], w, dim);
  for (const x of [0, 0.76, N - S, N + S, X - 0.76, X]) line([x, 0, 0], [x, Y, 0], w, dim);
  line([0, Y / 2, 0], [N - S, Y / 2, 0], w, dim); line([N + S, Y / 2, 0], [X, Y / 2, 0], w, dim);
  poly([[N, 0, 0.79], [N, 0, 1.55], [N, Y, 1.55], [N, Y, 0.79]], { fill: '#F5F0EB', opacity: 0.16 });
  line([N, 0, 1.55], [N, Y, 1.55], w * 1.6);
  for (const y of [0, Y]) line([N, y, 0], [N, y, 1.55], w * 1.6);
  layer = el('g'); svg.append(layer);
  root.replaceChildren(svg);
}

function drawShot(animate) {
  const mine = ++run;
  const kmh = Number(slider.value), fps = Number(document.querySelector('input[name="fps"]:checked').value);
  const v = kmh / 3.6, a = aim(v, HIT[1], LAND - HIT[0], L);
  let s = [HIT[0], HIT[1], v * Math.cos(a), v * Math.sin(a)], t = 0, net = null;
  const path = [s], dots = [], dt = 1 / 960;
  while (s[1] > 0 && t < 4) {
    if (Math.round(t * 960) % (960 / fps) === 0) dots.push({ t, p: at(s[0], LANE, s[1]) });
    if (!net && s[0] >= N) net = { s, t };
    s = advance(s, dt, L); t += dt; path.push(s);
  }
  const px = (q) => at(q[0], LANE, Math.max(0, q[1]));
  const big = small() ? 25 : 27, sub = small() ? 17 : 16;
  layer.replaceChildren(el('polyline', { points: path.map((q) => px(q).slice(0, 2).map((n) => n.toFixed(1)).join()).join(' '), fill: 'none', stroke: '#F07832', 'stroke-width': 1.5, opacity: 0.55 }));
  const marks = dots.map((d) => { const c = el('circle', { cx: d.p[0].toFixed(1), cy: d.p[1].toFixed(1), r: small() ? 3.4 : 4.4, fill: '#F5F0EB' }); layer.append(c); return c; });
  const label = (q, text, note, dx, dy, anchor) => { const p = px(q); const g = el('g', { 'text-anchor': anchor }); g.append(el('text', { x: p[0] + dx, y: p[1] + dy, 'font-size': big }, `${Math.round(text)} km/h`), el('text', { x: p[0] + dx, y: p[1] + dy + sub * 1.25, 'font-size': sub, class: 'sub' }, note)); layer.append(g); return g; };
  const labels = [
    [label([...path[0]], kmh, 'at the racket', small() ? -20 : 0, small() ? -48 : -42, small() ? 'start' : 'middle'), 0],
    [label(net.s, speed(net.s) * 3.6, 'over the net', 14, small() ? -40 : -36, 'start'), net.t],
    [label(s, speed(s) * 3.6, 'as it lands', 0, small() ? 30 : 34, 'middle'), t],
  ];
  const gap = v / fps, far = L * Math.log(1 + (v * (1 / fps)) / L);
  document.querySelector('#kmh-out').textContent = `${kmh} km/h`;
  document.querySelector('#gap').textContent = `Each dot is one video frame. At ${fps} frames a second, this smash travels ${far < 1 ? `${Math.round(far * 100)} cm` : `${far.toFixed(1)} metres`} before the second frame${gap > 1.2 ? ', and it has slowed a lot by then.' : '. It loses half its speed about every 3 metres.'}`;
  if (!animate || still.matches) return;
  // Plays the flight once, slowed down.
  const slow = 1.5 / t, start = performance.now();
  for (const c of marks) c.setAttribute('visibility', 'hidden');
  for (const [g] of labels) g.setAttribute('visibility', 'hidden');
  const tick = (now) => {
    if (mine !== run) return;
    const at = (now - start) / 1000 / slow;
    dots.forEach((d, i) => { if (d.t <= at) marks[i].setAttribute('visibility', 'visible'); });
    for (const [g, when] of labels) if (when <= at) g.setAttribute('visibility', 'visible');
    if (at < t + 0.02) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

let shape;
function fit() { if (shape === small()) return; const first = shape === undefined; shape = small(); drawCourt(); drawShot(first); }
fit();
new ResizeObserver(() => requestAnimationFrame(fit)).observe(root);
slider.addEventListener('input', () => drawShot(false));
for (const r of document.querySelectorAll('input[name="fps"]')) r.addEventListener('change', () => drawShot(true));

/* The plan of where to stand */
const plan = document.querySelector('#plan'), k = 44, ox = 105, oy = 26;
const P = (x, y) => [ox + x * k, oy + y * k];
const seg = (x1, y1, x2, y2, a = {}) => { const [p, q] = [P(x1, y1), P(x2, y2)]; plan.append(el('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: '#F5F0EB', 'stroke-width': 1.5, opacity: 0.6, ...a })); };
const say = (x, y, text, anchor = 'start') => plan.append(el('text', { x: P(x, y)[0], y: P(x, y)[1], 'text-anchor': anchor }, text));
const eye = [5.2, 8.35];
plan.append(el('polygon', { points: [P(...eye), P(0.2, 0), P(11.6, 0)].map((p) => p.join()).join(' '), fill: '#F5F0EB', opacity: 0.1 }));
for (const y of [0, 0.46, 5.64, Y]) seg(0, y, X, y);
for (const x of [0, 0.76, N - S, N + S, X - 0.76, X]) seg(x, 0, x, Y);
seg(0, Y / 2, N - S, Y / 2); seg(N + S, Y / 2, X, Y / 2);
seg(N, -0.2, N, Y + 0.2, { 'stroke-width': 4, opacity: 1 });
seg(1.6, 2.4, 10.4, 3.7, { stroke: '#F07832', 'stroke-width': 3, opacity: 1, 'stroke-dasharray': '1 9', 'stroke-linecap': 'round' });
const [hx, hy] = P(1.6, 2.4), [cx, cy] = P(...eye), [lx, ly] = P(10.4, 3.7);
plan.append(el('circle', { cx: hx, cy: hy, r: 9, fill: '#F07832' }), el('circle', { cx: lx, cy: ly, r: 5, fill: '#F07832' }), el('rect', { x: cx - 13, y: cy - 7, width: 26, height: 14, rx: 3, fill: '#F5F0EB' }));
say(1.6, 1.75, 'Smasher', 'middle'); say(10.4, 4.55, 'Shuttle lands', 'middle'); say(eye[0] + 0.55, eye[1] + 0.2, 'Your phone'); say(N + 0.2, -0.2, 'Net');
