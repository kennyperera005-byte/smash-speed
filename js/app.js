import { Clip } from './video.js';
import { Stage } from './stage.js';
import { snap, follow } from './track.js';
import { loudMoments } from './audio.js';
import { estimate, checks, EstimateError } from './estimate.js';
import { COURT, COURT_POINTS, solveCamera, project, enoughCourtPoints } from './court.js';
import { showResult } from './result.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const picked = (name) => $(`input[name="${name}"]:checked`)?.value;
const show = (n, on) => { n.hidden = !on; };
const ORANGE = '#F07832', INK = '#F5F0EB', DARK = '#0B0A09';

let clip = null;
let s = fresh();
function fresh() {
  return { contact: null, track: new Map(), court: new Map(), length: [], from: null, to: null, pick: 'points', point: null, camera: null, truth: null, busy: false, session: {} };
}

/* ---------- 1. Clip ---------- */

const file = $('#file'), drop = $('#drop');
file.addEventListener('change', () => { if (file.files[0]) load(file.files[0]); file.value = ''; });
for (const t of ['dragover', 'dragleave', 'drop']) drop.addEventListener(t, (e) => {
  e.preventDefault();
  drop.classList.toggle('is-over', t === 'dragover');
  if (t === 'drop' && e.dataTransfer.files[0]) load(e.dataTransfer.files[0]);
});
$('#sample').addEventListener('click', async () => {
  $('#facts').textContent = 'Loading the simulated smash…';
  try {
    const [v, m] = await Promise.all([fetch('../sample/simulated-smash.mp4'), fetch('../sample/marks.json')]);
    if (!v.ok || !m.ok) throw 0;
    const marks = await m.json();
    if (await load(new File([await v.blob()], 'Simulated smash', { type: 'video/mp4' }))) await fillSample(marks);
  } catch (e) { fail(e?.message || 'The simulated clip didn’t load. Check your connection and try again.'); }
});

function fail(text) { $('#facts').textContent = ''; $('#clip-problem').textContent = text; show($('#clip-problem'), true); }

let loads = 0;
async function load(f) {
  const mine = ++loads;
  show($('#clip-problem'), false);
  $('#facts').textContent = 'Reading the frames…';
  let next;
  try { next = await Clip.open(f); } catch (e) { if (mine === loads) fail(e.message); return false; }
  if (mine !== loads) { next.close(); return false; }
  clip?.close();
  clip = next;
  s = fresh();
  const facts = $('#facts');
  facts.replaceChildren(Object.assign(document.createElement('strong'), { textContent: f.name }),
    ` ${clip.video.videoWidth} × ${clip.video.videoHeight}, ${fmt(clip.fps)} frames a second, ${clip.count} frames${clip.phone ? `, filmed on ${clip.phone}` : ''}.`);
  for (const n of $$('.step')) n.classList.remove('is-locked');
  for (const n of $$('.step__wait:not(#todo)')) show(n, false);
  for (const n of $$('.step__body')) show(n, true);
  guessRate();
  for (const st of [markStage, scaleStage]) st.setClip(clip);
  for (const r of $$('.transport input')) { r.max = clip.count - 1; r.value = 0; }
  show($('#loud'), false);
  $$('input[name="sure"]')[0].checked = true;
  refresh();
  await Promise.all([goTo('mark', 0), goTo('scale', 0)]);
  const session = s.session;
  loudMoments(f).then((times) => { if (session === s.session) loudChips(times); });
  return true;
}
const fmt = (n) => (n > 20 ? Math.round(n) : n.toFixed(1));

function loudChips(times) {
  const box = $('#loud');
  box.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Jump to a loud sound' }));
  for (const t of times) {
    const i = nearest(t), b = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: `${t.toFixed(2)} s` });
    b.addEventListener('click', () => goTo('mark', i));
    box.append(b);
  }
  show(box, times.length > 0);
}
const nearest = (t) => { let b = 0; clip.times.forEach((x, i) => { if (Math.abs(x - t) < Math.abs(clip.times[b] - t)) b = i; }); return b; };

/* ---------- 2. Recording speed ---------- */

function guessRate() {
  const tagged = clip.captureFps && clip.captureFps > clip.fps * 1.2;
  for (const r of $$('input[name="plays"]')) r.checked = tagged ? r.value === 'slow' : clip.fps > 90 ? r.value === 'real' : false;
  const rate = $('#rate');
  rate.querySelector('[data-tag]')?.remove();
  rate.value = '';
  if (tagged) {
    const v = String(Math.round(clip.captureFps));
    if (![...rate.options].some((o) => o.value === v)) { const o = new Option(v, v); o.dataset.tag = ''; rate.add(o); }
    rate.value = v;
  }
  $('#rate-hint').textContent = tagged
    ? `The phone noted that it recorded at ${Math.round(clip.captureFps)} frames a second and saved the clip slowed down.`
    : clip.fps > 90
      ? `The file holds ${fmt(clip.fps)} real frames for every second, so it hasn’t been slowed down.`
      : `The file shows ${fmt(clip.fps)} frames a second, but it can’t say whether it was slowed down. Pick “In slow motion” if the players move slowly when you watch it.`;
}

// How many times slower than life the clip plays. Null until we know.
function slowdown() {
  if (!clip) return null;
  if (picked('plays') === 'real') return 1;
  const rate = Number($('#rate').value);
  if (picked('plays') === 'slow' && rate) return rate / clip.fps;
  return null;
}
for (const n of $$('#speed input, #speed select')) n.addEventListener('change', refresh);

/* ---------- Frames ---------- */

const stages = {};
const markStage = stages.mark = new Stage($('#mark-stage'), { label: 'Clip frame. Tap the shuttle to mark it.', onMark: markShuttle, onStep: (d) => goTo('mark', stages.mark.index + d), draw: drawTrack });
const scaleStage = stages.scale = new Stage($('#scale-stage'), { label: 'Clip frame. Tap to set the scale.', onMark: markScale, onStep: (d) => goTo('scale', stages.scale.index + d), draw: drawScale });

async function goTo(which, i) {
  if (!clip) return;
  i = Math.min(clip.count - 1, Math.max(0, i));
  const t = $(`.transport[data-for="${which}"]`);
  t.querySelector('input').value = i;
  $(`[data-no="${which}"]`).textContent = `Frame ${i + 1} of ${clip.count}, ${clip.times[i].toFixed(3)} s`;
  stages[which].index = i;
  if (which === 'mark') markPanel();
  await stages[which].show(i);
}
for (const t of $$('.transport')) {
  const which = t.dataset.for;
  t.querySelector('input').addEventListener('input', (e) => goTo(which, Number(e.target.value)));
  for (const b of t.querySelectorAll('button')) b.addEventListener('click', () => goTo(which, stages[which].index + Number(b.dataset.step)));
}

/* ---------- 3. Shuttle ---------- */

async function markShuttle(u, v) {
  if (s.busy) return;
  const i = markStage.index, session = s.session;
  if (!s.contact) {
    s.contact = { i, u, v };
    refresh();
    return goTo('mark', i + 1);
  }
  if (i === s.contact.i) { s.contact = { i, u, v }; return refresh(); }
  if (i < s.contact.i) return refresh();
  s.busy = true;
  try {
    const known = s.track.has(i);
    const hit = await snap(clip, i, u, v);
    if (session !== s.session) return;
    s.track.set(i, hit ? { u: hit.u, v: hit.v, polarity: hit.polarity } : { u, v });
    refresh();
    if (known) return;
    if (s.track.size === 1) return void await goTo('mark', i + 1);
    if (s.track.size === 2) await trackOn();
  } finally { if (session === s.session) { s.busy = false; markPanel(); } }
}

async function trackOn() {
  const session = s.session;
  $('#mark-say').textContent = 'Following the shuttle…';
  const seeds = sorted().slice(0, 2);
  const found = await follow(clip, seeds);
  if (session !== s.session) return;
  for (const f of found) s.track.set(f.i, f);
  s.tracked = found.length;
  refresh();
  await goTo('mark', sorted().at(-1).i);
}
const sorted = () => [...s.track].map(([i, m]) => ({ i, ...m })).sort((a, b) => a.i - b.i);

function markPanel() {
  const i = markStage.index, n = s.track.size;
  $('#mark-say').textContent = !s.contact ? 'Go to the last frame before the shuttle leaves the racket. Tap the shuttle there.'
    : n === 0 ? 'Now tap the shuttle in this frame, just after the hit. If you can’t see it, go on a frame.'
      : n === 1 ? 'Tap it once more in this frame.'
        : `${n} frames marked. Step through them and tap again to correct any that are off the shuttle.`;
  const box = $('#marks');
  box.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Marks' }));
  const chip = (label, at, name) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: label });
    b.setAttribute('aria-label', name);
    if (at === i) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => goTo('mark', at));
    box.append(b);
  };
  if (s.contact) chip('Hit', s.contact.i, 'Frame of the hit');
  sorted().forEach((m, k) => chip(k + 1, m.i, `Shuttle mark ${k + 1}`));
  show(box, !!s.contact);
  show($('#unmark'), s.track.has(i) || s.contact?.i === i);
  show($('#after'), sorted().some((m) => m.i > i) && s.track.has(i));
  show($('#again'), !!s.contact);
}
$('#unmark').addEventListener('click', () => { const i = markStage.index; if (s.contact?.i === i) { s.contact = null; s.track.clear(); } else s.track.delete(i); refresh(); });
$('#after').addEventListener('click', () => { const i = markStage.index; for (const m of sorted()) if (m.i > i) s.track.delete(m.i); refresh(); });
$('#again').addEventListener('click', () => { const i = s.contact.i; s.session = {}; s.busy = false; s.contact = null; s.track.clear(); refresh(); goTo('mark', i); });

function ring(g, [x, y], r, colour, dpr, fill) {
  g.beginPath(); g.arc(x, y, r * dpr, 0, 7);
  if (fill) { g.fillStyle = colour; g.fill(); }
  g.lineWidth = 4 * dpr; g.strokeStyle = DARK; g.stroke();
  g.lineWidth = 2 * dpr; g.strokeStyle = colour; g.stroke();
}
function drawTrack(g, at, dpr, i) {
  if (s.path) {
    g.beginPath();
    s.path.forEach((p, k) => { const [x, y] = at({ u: p[0], v: p[1] }); k ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = ORANGE; g.lineWidth = 1.5 * dpr; g.stroke();
  }
  for (const m of sorted()) if (m.i !== i) { const [x, y] = at(m); g.beginPath(); g.arc(x, y, 2.5 * dpr, 0, 7); g.fillStyle = INK; g.fill(); }
  if (s.contact) ring(g, at(s.contact), s.contact.i === i ? 13 : 6, INK, dpr);
  const now = s.track.get(i);
  if (now) ring(g, at(now), 13, ORANGE, dpr);
}

/* ---------- 4. Scale ---------- */

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, a, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); n.append(...kids); return n; };
const { length: CL, width: CW, net: NX, service: SV } = COURT;
const LINES = [[0, 0, CL, 0], [0, CW, CL, CW], [0, 0.46, CL, 0.46], [0, 5.64, CL, 5.64], [0, 0, 0, CW], [CL, 0, CL, CW], [0.76, 0, 0.76, CW], [CL - 0.76, 0, CL - 0.76, CW], [NX - SV, 0, NX - SV, CW], [NX + SV, 0, NX + SV, CW], [0, CW / 2, NX - SV, CW / 2], [NX + SV, CW / 2, CL, CW / 2]];

const map = $('#court-map');
for (const [x1, y1, x2, y2] of LINES) map.append(svg('line', { x1, y1, x2, y2, stroke: INK, 'stroke-width': 0.045, opacity: 0.8 }));
map.append(svg('line', { x1: NX, y1: 0, x2: NX, y2: CW, stroke: INK, 'stroke-width': 0.1, 'stroke-dasharray': '0.12 0.1' }));
const dots = COURT_POINTS.map((p) => {
  // The tops of the net posts are drawn just outside the court, beside the feet.
  const y = p.z ? p.y + (p.y ? 0.62 : -0.62) : p.y;
  const g = svg('g', { class: 'dot', role: 'radio', tabindex: -1, 'aria-checked': 'false', transform: `translate(${p.x} ${y})` }, svg('title', {}, p.label), svg('circle', { r: 0.42 }), p.z ? svg('circle', { r: 0.17, 'stroke-width': 0.06 }) : svg('circle', { r: 0.2, 'stroke-width': 0.06 }));
  g.lastChild.style.strokeWidth = '.07';
  g.addEventListener('click', () => choosePoint(p.id));
  g.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); const k = (COURT_POINTS.indexOf(p) + d + COURT_POINTS.length) % COURT_POINTS.length; choosePoint(COURT_POINTS[k].id); dots[k].g.focus(); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choosePoint(p.id); scaleStage.canvas.focus(); }
  });
  map.append(g);
  return { p, g };
});
function choosePoint(id) { s.point = id; s.pick = 'points'; refresh(); }

for (const n of $$('#scale input, #scale select')) if (n.type !== 'range') n.addEventListener('change', refresh);
$('#ref').addEventListener('change', () => { s.length = []; show($('#own'), $('#ref').value === 'own'); refresh(); });
$('#own-m').addEventListener('input', refresh);
for (const b of $$('[data-pick]')) b.addEventListener('click', () => { s.pick = b.dataset.pick; s.point = null; refresh(); });
$('#scale-again').addEventListener('click', () => { Object.assign(s, { court: new Map(), length: [], from: null, to: null, pick: 'points', point: null }); refresh(); });

function markScale(u, v) {
  if (picked('how') === 'length') {
    if (s.length.length === 2) {
      const d = s.length.map((p) => Math.hypot(p.u - u, p.v - v));
      s.length[d[0] < d[1] ? 0 : 1] = { u, v };
    } else s.length.push({ u, v });
  } else if (s.pick === 'from') { s.from = { u, v }; if (!s.to) s.pick = 'to'; } else if (s.pick === 'to') { s.to = { u, v }; s.pick = 'done'; } else if (s.point) { s.court.set(s.point, { u, v }); s.point = null; }
  refresh();
}

function scalePanel() {
  const court = picked('how') === 'court', n = s.court.size, tall = scaleStage;
  show($('#court-tools'), court); show($('#length-tools'), !court);
  const ready = court && !!s.camera;
  show($('#court-ends'), ready);
  show($('#sure-field'), ready && !!s.to);
  show($('#scale-again'), court ? n > 0 : s.length.length > 0);
  for (const b of $$('[data-pick]')) b.setAttribute('aria-pressed', String(s.pick === b.dataset.pick));
  const name = (id) => COURT_POINTS.find((p) => p.id === id).label.toLowerCase();
  let say;
  if (!court) say = s.length.length === 0 ? 'Tap one end of it in the picture.' : s.length.length === 1 ? 'Now tap the other end.' : 'Both ends marked. Tap near an end to move it.';
  else if (s.point) say = `Tap the ${name(s.point)} in the picture.`;
  else if (s.pick === 'from') say = 'Tap the floor straight below where the racket met the shuttle.';
  else if (s.pick === 'to') say = 'Go to the frame where the shuttle lands and tap that spot. If you can’t see it land, tap the floor where it was heading.';
  else if (n && !s.camera) say = enoughCourtPoints([...s.court.keys()]) ? 'Those points don’t fit a real court. Check each one, or clear them and start again.' : `${n} marked. ${n < 4 ? 'Choose the next dot on the map.' : 'Add a point that isn’t on the same line as the others.'}`;
  else if (s.camera && s.pick === 'points') say = 'The court is drawn over your picture. If it lines up, mark the floor under the hit. If not, choose a dot again to fix it.';
  else if (s.camera) say = 'Scale set. The drawn court should sit on the real lines.';
  else say = 'Choose a dot on the map to start.';
  $('#scale-say').textContent = say;
  for (const { p, g } of dots) {
    g.classList.toggle('is-set', s.court.has(p.id));
    g.setAttribute('aria-checked', String(s.point === p.id));
    g.setAttribute('aria-label', `${p.label}, ${p.x < NX ? 'left' : p.x > NX ? 'right' : 'middle'} ${p.y === 0 ? 'top' : p.y === CW ? 'bottom' : 'centre'} of the map${s.court.has(p.id) ? ', marked' : ''}`);
    g.setAttribute('tabindex', p.id === (s.point || 'a0') ? 0 : -1);
  }
  tall.render();
}

function drawScale(g, at, dpr) {
  const line = (a, b, c, w) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = c; g.lineWidth = w * dpr; g.stroke(); };
  if (picked('how') === 'length') {
    const p = s.length.map(at);
    if (p.length === 2) line(...p, ORANGE, 2);
    p.forEach((q) => ring(g, q, 7, ORANGE, dpr));
    return;
  }
  if (s.camera) {
    const { P } = s.camera;
    const seg = (a, b, w) => { const p = project(P, a), q = project(P, b); if (p[2] > 0.2 && q[2] > 0.2) line(at({ u: p[0], v: p[1] }), at({ u: q[0], v: q[1] }), ORANGE, w); };
    for (const [x1, y1, x2, y2] of LINES) seg([x1, y1, 0], [x2, y2, 0], 1.5);
    for (const y of [0, CW]) seg([NX, y, 0], [NX, y, COURT.post], 1.5);
    seg([NX, 0, COURT.post], [NX, CW, COURT.post], 1.5);
  }
  for (const p of s.court.values()) ring(g, at(p), 6, INK, dpr);
  if (s.from && s.to) line(at(s.from), at(s.to), INK, 1.5);
  for (const [p, t] of [[s.from, 'Hit'], [s.to, 'Landed']]) if (p) {
    const [x, y] = at(p);
    ring(g, [x, y], 6, ORANGE, dpr, true);
    g.font = `600 ${14 * dpr}px "Bricolage Grotesque", sans-serif`;
    g.lineWidth = 4 * dpr; g.strokeStyle = DARK; g.strokeText(t, x + 11 * dpr, y + 5 * dpr);
    g.fillStyle = INK; g.fillText(t, x + 11 * dpr, y + 5 * dpr);
  }
}

/* ---------- 5. Result ---------- */

function refresh() {
  if (!clip) return;
  s.camera = s.court.size >= 4 && enoughCourtPoints([...s.court.keys()])
    ? solveCamera([...s.court].map(([id, p]) => ({ id, ...p })), clip.W, clip.H, (3 * Math.max(clip.W, clip.H)) / 1920) : null;
  if (s.camera && s.pick === 'points' && !s.point && s.court.size >= 6 && !s.from) s.pick = 'from';
  show($('#slow-row'), picked('plays') === 'slow');
  s.path = null;
  show($('#out'), false); show($('#result-problem'), false);
  const left = missing();
  $('#todo').textContent = left.length ? `Still to do: ${left.join(', ')}.` : 'Everything is marked.';
  $('#go').disabled = left.length > 0;
  markPanel(); scalePanel(); markStage.render();
}

function lengthRef() {
  const v = $('#ref').value;
  if (v !== 'own') return v.split(',').map(Number);
  const m = Number($('#own-m').value);
  return m >= 0.2 && m <= 20 ? [m, 0.01] : null;
}

function missing() {
  const out = [];
  if (!slowdown()) out.push('the recording speed (step 2)');
  if (!s.contact) out.push('the hit (step 3)');
  if (s.track.size < 2) out.push('two shuttle marks after the hit (step 3)');
  if (picked('how') === 'court') {
    if (!s.camera) out.push('the court points (step 4)');
    else { if (!s.from) out.push('the floor under the hit (step 4)'); if (!s.to) out.push('where it landed (step 4)'); }
  } else if (s.length.length < 2 || !lengthRef()) out.push('the known length (step 4)');
  return out;
}

function input() {
  const k = slowdown(), marks = sorted();
  const near = clip.times.slice(s.contact.i, marks.at(-1).i + 1);
  const dt = near.slice(1).reduce((a, t, i) => a + t - near[i], 0) / (near.length - 1) / k;
  let geometry;
  if (picked('how') === 'court') geometry = { kind: 'court', points: [...s.court].map(([id, p]) => ({ id, ...p })), from: s.from, to: s.to, fromSpread: 0.3, toSpread: Number(picked('sure')) };
  else {
    const [metres, lengthSpread] = lengthRef();
    geometry = { kind: 'length', a: s.length[0], b: s.length[1], metres, lengthSpread, depthSpread: Number(picked('depth')), angleSpread: Number(picked('angle')) };
  }
  return { W: clip.W, H: clip.H, rotation: clip.rotation, dt, shuttle: picked('shuttle'), contact: { u: s.contact.u, v: s.contact.v }, geometry, obs: marks.map((m) => ({ t: (clip.times[m.i] - clip.times[s.contact.i]) / k, u: m.u, v: m.v })) };
}

$('#go').addEventListener('click', work);
async function work() {
  const go = $('#go'), session = s.session;
  go.disabled = true; go.textContent = 'Working it out…';
  show($('#result-problem'), false);
  await new Promise((r) => setTimeout(r, 40));
  try {
    if (session !== s.session || missing().length) return;
    const data = input(), r = estimate(data);
    s.path = r.path;
    markStage.render();
    showResult($('#out'), r, checks(r, data), { truth: s.truth, frames: data.obs.length, fps: 1 / data.dt });
    show($('#out'), true);
    $('#out').focus({ preventScroll: true });
    $('#result').scrollIntoView();
  } catch (e) {
    if (!(e instanceof EstimateError)) console.error(e);
    $('#result-problem').textContent = e instanceof EstimateError ? e.message : 'Something went wrong while working this out. Check your marks and try again.';
    show($('#result-problem'), true);
  } finally { go.textContent = 'Work out the speed'; go.disabled = missing().length > 0; }
}

// The simulated clip comes with hand-style marks. Tracking and the estimate still run for real.
async function fillSample(m) {
  const session = s.session;
  s.truth = m.trueSpeedKmh;
  $(`input[name="shuttle"][value="${m.shuttle}"]`).checked = true;
  $('input[name="how"][value="court"]').checked = true;
  s.contact = m.contact;
  for (const t of m.taps) { const hit = await snap(clip, t.i, t.u, t.v); s.track.set(t.i, hit || t); }
  await trackOn();
  if (session !== s.session) return;
  for (const p of m.court) s.court.set(p.id, { u: p.u, v: p.v });
  s.from = m.from; s.to = m.to; s.pick = 'done';
  refresh();
  await work();
}

// Everything is wired up, so the page can be used. Taps before this would be lost.
file.disabled = false;
$('#sample').disabled = false;
