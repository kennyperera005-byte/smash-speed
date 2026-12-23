// Draws the answer: the speed, its range, the chart and what the range is made of.
import { RUNS } from './estimate.js';

const h = (tag, a = {}, ...kids) => { const n = document.createElement(tag); for (const k in a) k === 'text' ? (n.textContent = a[k]) : n.setAttribute(k, a[k]); n.append(...kids); return n; };
const NS = 'http://www.w3.org/2000/svg';
const v = (tag, a = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (text != null) n.textContent = text; return n; };

// Never show more detail than the range supports.
export const tidy = (kmh, half) => { const s = half > 8 ? 5 : 1; return Math.round(kmh / s) * s; };

const WHY = {
  marks: ['Shuttle marks', 'How exactly each mark sits on the shuttle. More frames help.'],
  scale: ['The scale', 'How exactly pixels turn into metres. More court points, or a longer known length, help.'],
  angle: ['Direction of the shot', 'Movement towards or away from the camera is hard to see. A side-on view and a clear landing spot help.'],
  timing: ['Picture read-out', 'Phones scan each picture line by line, so parts of it are a few milliseconds apart.'],
  drag: ['Air drag', 'Every shuttle slows a little differently, and the app has to work back to the racket.'],
  contact: ['The hit itself', 'The hit happens between two frames. A higher frame rate helps.'],
};

export function showResult(root, r, notes, { truth, frames, fps }) {
  const half = (r.high - r.low) / 2;
  const [mid, low, high] = [r.kmh, r.low, r.high].map((x) => tidy(x, half));
  const vague = r.halfWidth > 0.3;
  const big = vague
    ? h('p', { class: 'result__big is-range' }, `${low}–${high}`, h('small', { text: 'km/h' }))
    : h('p', { class: 'result__big' }, String(mid), h('small', { text: 'km/h' }));
  root.replaceChildren(big,
    h('p', { class: 'result__range', text: vague ? 'Too uncertain for a single number' : `Most likely between ${low} and ${high} km/h` }),
    h('p', { class: 'result__note', text: `An estimate from ${frames} shuttle marks at ${Math.round(fps)} frames a second. The app reworked the answer ${r.runs} times, nudging every input by as much as it could be wrong, and 9 in 10 answers fell in this range.` }));

  if (truth) root.append(h('p', { class: 'truth', text: `This clip is computer-drawn, so the true speed is known: ${truth} km/h. ${r.low <= truth && truth <= r.high ? 'It falls inside the range above.' : 'It falls outside the range above.'}` }));
  for (const n of notes) root.append(h('p', { class: n.level === 'warn' ? 'problem' : 'result__note', text: n.text }));

  const stat = (dt, dd) => h('div', {}, h('dt', { text: dt }), h('dd', { text: dd }));
  const stats = h('dl', { class: 'stats' },
    stat('Average across the marked frames, with no drag correction', `${tidy(r.average, half)} km/h`),
    stat(`Speed ${r.lastFrame.d.toFixed(1)} m after the hit, at the last mark`, `${tidy(r.lastFrame.mid, half)} km/h`));
  if (r.atNet) stats.append(stat('Speed as it crossed the net', `about ${tidy(r.atNet, half)} km/h`));
  root.append(stats, h('h3', { text: 'How the shuttle slowed down' }), chart(r), table(r));

  const list = h('ul', { class: 'share-of' });
  for (const { id, share } of r.shares) {
    const bar = h('i', { 'aria-hidden': 'true' });
    bar.style.width = `${Math.max(1, share * 100)}%`;
    list.append(h('li', {}, h('div', {}, h('strong', { text: WHY[id][0] }), h('span', { text: WHY[id][1] })), bar, h('b', { text: share < 0.01 ? '<1%' : `${Math.round(share * 100)}%` })));
  }
  root.append(h('h3', { text: 'What makes the range this wide' }), list);
  const save = h('button', { class: 'btn', type: 'button', text: 'Save the result as a picture' });
  save.addEventListener('click', () => card({ mid, low, high, vague, frames, fps, truth }));
  root.append(h('h3', { text: 'Keep it' }), save);
}

function chart(r) {
  // Drawn at close to its real size, so the text stays readable on a phone.
  const narrow = matchMedia('(max-width: 620px)').matches;
  const W = narrow ? 360 : 760, H = narrow ? 330 : 340, L = narrow ? 34 : 48, R = narrow ? 8 : 16, T = 16, B = 48;
  const xMax = r.curve.at(-1).d, yMax = Math.ceil((Math.max(r.curve[0].high, ...r.steps.map((s) => s.kmh)) + 10) / 50) * 50;
  const x = (d) => L + (d / xMax) * (W - L - R), y = (k) => H - B - (k / yMax) * (H - T - B);
  const s = v('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Speed falls from about ${Math.round(r.kmh)} km/h at the racket to about ${Math.round(r.lastFrame.mid)} km/h after ${xMax.toFixed(1)} metres. The numbers are in the table below.` });
  const stepY = yMax > 250 ? 100 : 50;
  for (let k = 0; k <= yMax; k += stepY) s.append(v('line', { x1: L, x2: W - R, y1: y(k), y2: y(k), stroke: '#30241D' }), v('text', { x: L - 10, y: y(k) + 4, 'text-anchor': 'end' }, k));
  const stepX = xMax > (narrow ? 3.5 : 5) ? 2 : xMax > 2 ? 1 : 0.5;
  for (let d = 0; d <= xMax + 1e-6; d += stepX) s.append(v('text', { x: x(d), y: H - B + 22, 'text-anchor': d ? 'middle' : 'start' }, `${d} m`));
  s.append(v('text', { x: W - R, y: H - 4, 'text-anchor': 'end' }, 'Distance from the racket'));
  const up = r.curve.map((c) => `${x(c.d)},${y(c.high)}`), down = [...r.curve].reverse().map((c) => `${x(c.d)},${y(c.low)}`);
  s.append(v('polygon', { points: [...up, ...down].join(' '), fill: '#F07832', opacity: 0.2 }));
  s.append(v('polyline', { points: r.curve.map((c) => `${x(c.d)},${y(c.mid)}`).join(' '), fill: 'none', stroke: '#F07832', 'stroke-width': 2 }));
  for (const p of r.steps) s.append(v('circle', { cx: x(p.d), cy: y(p.kmh), r: 4.5, fill: '#F5F0EB', stroke: '#0B0A09', 'stroke-width': 2 }));
  // Key, in the empty top-right corner: speed only ever falls.
  const kx = W - (narrow ? 212 : 268);
  s.append(v('circle', { cx: kx + 11, cy: T + 10, r: 4.5, fill: '#F5F0EB' }), v('text', { x: kx + 32, y: T + 14, class: 'strong' }, 'Measured between two marks'),
    v('line', { x1: kx, x2: kx + 22, y1: T + 34, y2: T + 34, stroke: '#F07832', 'stroke-width': 2 }), v('text', { x: kx + 32, y: T + 38, class: 'strong' }, 'Fitted flight'),
    v('rect', { x: kx, y: T + 51, width: 22, height: 14, fill: '#F07832', opacity: 0.3 }), v('text', { x: kx + 32, y: T + 62, class: 'strong' }, 'Likely range'));
  const hair = v('line', { y1: T, y2: H - B, stroke: '#F5F0EB', 'stroke-width': 1, visibility: 'hidden' });
  s.append(hair);
  const tip = h('div', { class: 'tip' }); tip.hidden = true;
  const box = h('div', { class: 'chart' }, s, tip);
  s.addEventListener('pointermove', (e) => {
    const b = s.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * W;
    const c = r.curve.reduce((a, q) => (Math.abs(x(q.d) - px) < Math.abs(x(a.d) - px) ? q : a));
    hair.setAttribute('x1', x(c.d)); hair.setAttribute('x2', x(c.d)); hair.setAttribute('visibility', 'visible');
    tip.textContent = `${c.d.toFixed(1)} m: ${Math.round(c.mid)} km/h (${Math.round(c.low)}–${Math.round(c.high)})`;
    tip.hidden = false;
    const at = (x(c.d) / W) * b.width;
    tip.style.left = `${Math.max(0, Math.min(b.width - tip.offsetWidth, at - tip.offsetWidth / 2))}px`;
  });
  s.addEventListener('pointerleave', () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); });
  return box;
}

function table(r) {
  const body = h('tbody');
  for (const c of r.curve.filter((_, i) => i % 5 === 0)) body.append(h('tr', {}, h('td', { text: `${c.d.toFixed(1)} m` }), h('td', { text: `${Math.round(c.mid)} km/h` }), h('td', { text: `${Math.round(c.low)}–${Math.round(c.high)} km/h` })));
  return h('details', {}, h('summary', { text: 'See the numbers' }), h('div', { class: 'scroll' }, h('table', { class: 'table' }, h('thead', {}, h('tr', {}, ...['From the racket', 'Speed', 'Likely range'].map((t) => h('th', { scope: 'col', text: t })))), body)));
}

async function card({ mid, low, high, vague, frames, fps, truth }) {
  await document.fonts.ready;
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
  const g = c.getContext('2d'), F = (w, s) => { g.font = `${w} ${s}px "Bricolage Grotesque", sans-serif`; };
  g.fillStyle = '#0F2A22'; g.fillRect(0, 0, 1080, 1080);
  g.strokeStyle = 'rgba(245,240,235,.22)'; g.lineWidth = 6;
  g.strokeRect(60, 60, 960, 960);
  g.beginPath(); g.moveTo(60, 760); g.lineTo(1020, 760); g.stroke();
  g.fillStyle = '#F5F0EB';
  F(600, 52); g.fillText('My smash speed', 110, 170);
  F(700, vague ? 190 : 380); g.fillText(vague ? `${low}–${high}` : String(mid), 96, 520);
  F(600, 64); g.fillText('km/h', 110, 620);
  F(600, 50); g.fillText(vague ? 'Too uncertain for a single number' : `Likely between ${low} and ${high}`, 110, 850);
  F(500, 34); g.fillStyle = '#C9D2CB';
  g.fillText(truth ? `Simulated clip, true speed ${truth} km/h` : `Estimate from video: ${frames} marks at ${Math.round(fps)} fps`, 110, 910);
  g.fillText('Smash Speed by Ryan Perera', 110, 965);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const a = h('a', { href: URL.createObjectURL(blob), download: 'smash-speed.png' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
