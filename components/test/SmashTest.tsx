'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Player, Shuttle } from '@/components/Player';
import { StandPlan } from '@/components/StandPlan';
import { COURT, enoughCourtPoints, project } from '@/engine/court.js';
import { clipQuality, onCourt, type Point } from '@/lib/measure';
import { useReady } from '@/lib/store';
import { CourtMap } from './CourtMap';
import { Frames, ring, type Draw } from './Frames';
import { LINES } from './lines';
import { Result } from './Result';
import { ORDER, pointName, useSmashTest, type SmashTest as Test } from './useSmashTest';

const STEPS = ['Clip', 'Check', 'Shuttle', 'Court', 'Speed'];
const TITLES = ['Choose your smash', 'Check your clip', 'Mark the shuttle', 'Set the court', 'Your smash speed'];
const LIME = '#D6FF3F', CHALK = '#F2F6F4';

export function SmashTest() {
  const t = useSmashTest(), [step, setStep] = useState(0), [index, setIndex] = useState(0), [skipped, setSkipped] = useState<string[]>([]);
  const head = useRef<HTMLHeadingElement>(null), first = useRef(true), ready = useReady();
  const go = (n: number) => {
    if (n === 2) setIndex(t.m.contact?.i ?? 0);
    if (n === 3) setIndex(t.m.contact?.i ?? 0);
    setStep(n);
  };
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo({ top: 0 }); head.current?.focus({ preventScroll: true });
  }, [step]);

  const start = async (file: File) => { if (await t.load(file)) { setSkipped([]); setIndex(0); setStep(1); } };
  const practise = async () => { if (await t.practise()) { setSkipped([]); setStep(4); } };
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || !new URLSearchParams(location.search).has('practice')) return;
    auto.current = true; history.replaceState(null, '', location.pathname); practise();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const open = [true, !!t.clip, !!t.clip && t.ready.speed, !!t.clip && t.ready.speed && t.ready.shuttle, !!t.clip && t.ready.speed && t.ready.shuttle && t.ready.scale];
  const measure = () => { setStep(4); if (!t.out) t.solve(); };
  const again = () => { t.reset(); setStep(0); };

  return (
    <div className="wrap pt-5 pb-10 md:pt-8">
      <ol className="mx-auto mb-7 grid max-w-3xl grid-cols-5 gap-1.5" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s}><button type="button" disabled={!open[i] || !!t.busy} aria-current={i === step ? 'step' : undefined} onClick={() => (i === 4 ? measure() : go(i))} className="group flex min-h-11 w-full flex-col justify-end gap-1.5 text-left text-sm font-medium disabled:cursor-default">
            <span className={i === step ? 'text-chalk' : 'text-mist'}>{s}</span><span className={`h-1.5 rounded-full ${i === step ? 'bg-lime' : i < step ? 'bg-lime/45' : 'bg-raised'}`} />
          </button></li>
        ))}
      </ol>
      <h1 ref={head} tabIndex={-1} className="text-[clamp(2.75rem,9vw,4.5rem)] outline-none"><span className="sr-only">Step {step + 1} of 5. </span>{TITLES[step]}</h1>
      <div className="mt-6">
        {step === 0 && <Choose t={t} start={start} practise={practise} ready={ready} />}
        {step === 1 && t.info && <Check t={t} next={() => go(2)} back={again} />}
        {step === 2 && t.clip && <MarkShuttle t={t} index={index} setIndex={setIndex} next={() => go(3)} back={() => go(1)} />}
        {step === 3 && t.clip && <SetCourt t={t} index={index} setIndex={setIndex} skipped={skipped} setSkipped={setSkipped} next={measure} back={() => go(2)} />}
        {step === 4 && (t.out ? <Result out={t.out} m={t.m} onFix={() => go(2)} onNew={again} />
          : t.problem ? <div><Problem text={t.problem} /><div className="mt-6 flex flex-wrap gap-3"><button type="button" className="btn btn-go" onClick={() => go(2)}>Check the shuttle marks</button><button type="button" className="btn" onClick={() => go(3)}>Check the court</button></div></div>
            : <Working text="Working out your speed" note="We rework your smash 400 times to see how sure we can be." />)}
      </div>
    </div>
  );
}

const Problem = ({ text }: { text: string }) => text ? <p role="alert" className="mt-5 max-w-2xl rounded-2xl bg-coral/15 p-5"><strong className="block text-coral">That didn’t work</strong>{text}</p> : null;

function Working({ text, note }: { text: string; note?: string }) {
  return <div role="status" className="panel grid justify-items-center gap-2 py-12 text-center"><svg viewBox="-80 -30 160 60" className="h-24" aria-hidden="true"><g className="spin-shuttle"><Shuttle x={0} y={0} s={1.5} /></g></svg><p className="text-xl font-semibold">{text}</p>{note && <p className="max-w-sm text-mist">{note}</p>}</div>;
}
const Foot = ({ back, next, label, off, why }: { back: () => void; next: () => void; label: string; off: boolean; why?: string }) => (
  <div className="mt-8 border-t border-line pt-5"><div className="flex gap-3"><button type="button" className="btn" onClick={back}>Back</button><button type="button" className="btn btn-go flex-1 sm:flex-none" disabled={off} onClick={next}>{label}</button></div>{off && why && <p className="mt-3 text-mist">{why}</p>}</div>
);
function Options<T extends string | number>({ legend, name, value, set, options, hint }: { legend: string; name: string; value: T | null; set: (v: T) => void; options: [T, string][]; hint?: string }) {
  return <fieldset><legend className="mb-2 font-semibold">{legend}</legend><div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>{options.map(([v, l]) => <label key={v} className="choice"><input type="radio" name={name} checked={value === v} onChange={() => set(v)} /><span>{l}</span></label>)}</div>{hint && <p className="mt-2 text-mist">{hint}</p>}</fieldset>;
}
const Say = ({ children }: { children: React.ReactNode }) => <p role="status" className="mb-4 rounded-2xl bg-chalk px-5 py-4 text-lg leading-snug font-semibold text-night">{children}</p>;

/* 1 */
function Choose({ t, start, practise, ready }: { t: Test; start: (f: File) => void; practise: () => void; ready: boolean }) {
  const [over, setOver] = useState(false);
  const pick = (f?: File) => { if (f && ready && !t.busy) start(f); };
  if (t.busy) return <Working text={t.busy === 'reading' ? 'Reading your clip' : t.busy === 'following' ? 'Following the shuttle' : 'Working out the speed'} note="It stays on this device." />;
  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr]">
      <div>
          <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }} className={`grid justify-items-center gap-4 rounded-3xl border-2 border-dashed px-5 py-10 text-center ${over ? 'border-lime bg-lime/10' : 'border-[#5B6D83] bg-panel'}`}>
            <svg viewBox="-90 -290 240 300" className="h-44" aria-hidden="true"><Player /><Shuttle x={78} y={-262} r={18} s={1.3} /></svg>
            <label className={`btn btn-go relative w-full max-w-xs text-lg focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-chalk ${ready ? '' : 'opacity-50'}`}>Choose a video
              <input id="file" type="file" accept="video/*,.mov,.mp4,.m4v" disabled={!ready} className="absolute inset-0 size-full cursor-pointer opacity-0" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
            <p className="text-mist">One smash, straight from your phone. The video is never uploaded.</p>
          </div>
        <Problem text={t.problem} />
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1"><p>No clip yet?</p><button type="button" id="practice" className="btn-text" disabled={!ready} onClick={practise}>Try the practice smash</button></div>
        <noscript><p>This page needs JavaScript to read your video.</p></noscript>
      </div>
      <div>
        <h2 className="text-3xl">A good clip looks like this</h2>
        <div className="mt-4"><StandPlan /></div>
        <ul className="mt-5 grid gap-3">
          {[['Slow motion', '240 frames a second if your phone has it.'], ['From the side', 'Stand beside the court, not behind the player.'], ['Lines in view', 'Show the player, the net and some court lines.'], ['Phone kept still', 'Rest it on a bag or a bench.']].map(([a, b]) => <li key={a}><strong className="font-semibold">{a}.</strong> <span className="text-mist">{b}</span></li>)}
        </ul>
        <Link href="/guide" className="link mt-4 inline-block py-1">Full filming guide</Link>
      </div>
    </div>
  );
}

/* 2 */
function Check({ t, next, back }: { t: Test; next: () => void; back: () => void }) {
  const info = t.info!, { m, change } = t, thumb = useRef<HTMLCanvasElement>(null);
  const tagged = !!info.captureFps && info.captureFps > info.fps * 1.2;
  useEffect(() => {
    let live = true;
    t.clip.frame(Math.floor(info.count / 2)).then((c: HTMLCanvasElement) => { const to = thumb.current; if (!live || !to) return; to.width = 640; to.height = Math.round((640 * c.height) / c.width); to.getContext('2d')!.drawImage(c, 0, 0, to.width, to.height); }).catch(() => {});
    return () => { live = false; };
  }, [t.clip, info]);
  const rates = [...new Set([60, 120, 240, 480, 960, ...(tagged ? [Math.round(info.captureFps!)] : [])])].sort((a, b) => a - b);
  const looks = clipQuality(info, t.realFps);
  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <canvas ref={thumb} role="img" aria-label="A picture from the middle of your clip" className={`rounded-2xl bg-black ${info.H > info.W ? 'mx-auto max-h-96 w-auto' : 'w-full'}`} />
          <p className="mt-3 text-mist"><span className="break-all text-chalk">{info.name}</span>, {info.seconds.toFixed(1)} seconds{info.phone ? `, filmed on ${info.phone}` : ''}</p>
          <ul className="mt-4 grid gap-2.5" aria-label="Clip check">{looks.map((q) => <li key={q.text} className="flex gap-3"><svg viewBox="0 0 24 24" className={`mt-0.5 size-6 shrink-0 ${q.ok ? 'text-lime' : 'text-amber'}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={q.ok ? 'Good' : 'Could be better'}><path d={q.ok ? 'm5 13 4 4L19 7' : 'M12 4v9M12 18.5v.5'} /></svg>{q.text}</li>)}</ul>
        </div>
        <div className="panel grid content-start gap-7">
          <Options legend="When you watch the clip, how do the players move?" name="plays" value={m.plays} set={(plays) => change({ plays })} options={[['real', 'Normal speed'], ['slow', 'In slow motion']]}
            hint={tagged ? `Your phone noted that it recorded at ${Math.round(info.captureFps!)} frames a second and saved the clip slowed down.` : info.fps > 90 ? `The file holds ${Math.round(info.fps)} real frames for every second, so it hasn’t been slowed down.` : 'The file can’t tell us this. It matters a lot: a wrong answer here can make the speed several times too high or low.'} />
          {m.plays === 'slow' && <Options legend="What was the slow motion set to, in frames a second?" name="rate" value={m.rate} set={(rate) => change({ rate })} options={rates.map((r) => [r, String(r)])} hint={m.rate && m.rate < info.fps * 1.2 ? 'That’s no higher than the clip’s own speed, so it wouldn’t look slowed down. Check your camera settings.' : 'Look in your camera settings if you’re not sure. Most phones use 120 or 240.'} />}
          <Options legend="Which shuttle?" name="shuttle" value={m.shuttle} set={(shuttle) => change({ shuttle })} options={[['feather', 'Feather'], ['plastic', 'Plastic'], ['unknown', 'Not sure']]} hint="They slow down a little differently." />
        </div>
      </div>
      <Foot back={back} next={next} label="Next: mark the shuttle" off={!t.ready.speed} why="Choose how the clip plays first." />
    </div>
  );
}

/* 3 */
function HitGuide({ on }: { on: number }) {
  const frames = [['The hit', 'Last frame touching', { x: 48, y: -258, r: 20 }], ['One frame on', 'It has just left', { x: 104, y: -238, r: 22 }], ['One more', 'Further away', { x: 154, y: -216, r: 24 }]] as const;
  return <ol className="grid grid-cols-3 gap-2">{frames.map(([a, b, s], i) => <li key={a} className={`rounded-2xl p-2 text-center sm:p-3 ${i === on ? 'bg-raised ring-3 ring-lime' : 'bg-panel'}`}><svg viewBox="-70 -285 250 290" className="mx-auto h-24 sm:h-32" aria-hidden="true"><Player pose={i ? 'after' : 'hit'} shirt="#7CCBFF" /><Shuttle {...s} s={1.5} /></svg><strong className="mt-1 block text-[.95rem] leading-tight font-semibold">{a}</strong><span className="text-sm leading-tight text-mist">{b}</span></li>)}</ol>;
}

function MarkShuttle({ t, index, setIndex, next, back }: { t: Test; index: number; setIndex: (i: number) => void; next: () => void; back: () => void }) {
  const { m, change, clip } = t, n = m.track.length, here = m.track.find((x) => x.i === index), atHit = m.contact?.i === index;
  const nearest = (s: number) => clip.times.reduce((b: number, x: number, i: number) => (Math.abs(x - s) < Math.abs(clip.times[b] - s) ? i : b), 0);
  const draw: Draw = (g, at, dpr, i) => {
    const path = t.out?.r.path;
    if (path) { g.beginPath(); path.forEach((p, k) => { const q = at({ u: p[0], v: p[1] }); k ? g.lineTo(...q) : g.moveTo(...q); }); g.strokeStyle = LIME; g.lineWidth = 1.5 * dpr; g.stroke(); }
    for (const x of m.track) if (x.i !== i) { g.beginPath(); g.arc(...at(x), 2.5 * dpr, 0, 7); g.fillStyle = CHALK; g.fill(); }
    if (m.contact) ring(g, at(m.contact), m.contact.i === i ? 13 : 6, CHALK, dpr);
    const now = m.track.find((x) => x.i === i);
    if (now) ring(g, at(now), 13, LIME, dpr);
  };
  const say = t.busy === 'following' ? 'Following the shuttle…' : !m.contact ? 'Find the last frame where the racket and shuttle touch, then tap the shuttle.'
    : n === 0 ? 'Now tap the shuttle in this frame. If you can’t see it, go on a frame.' : n === 1 ? 'Tap it once more in this frame.' : `${n} frames marked. Step through them and tap again to fix any that missed the shuttle.`;
  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div><Say>{say}</Say>
          <Frames clip={clip} index={index} onIndex={setIndex} disabled={!!t.busy} label="Your clip. Tap the shuttle to mark it." draw={draw} onMark={async (u, v, i) => { const to = await t.markShuttle(i, u, v); if (to !== null) setIndex(Math.min(clip.count - 1, to)); }} /></div>
        <div className="grid content-start gap-5">
          {!m.contact && t.loud.length > 0 && <div><p className="mb-2 font-semibold">Loud sounds, maybe the hit</p><div className="flex flex-wrap gap-2">{t.loud.map((s) => <button key={s} type="button" className="chip" onClick={() => setIndex(nearest(s))}>{s.toFixed(2)} s</button>)}</div></div>}
          {n < 2 ? <HitGuide on={!m.contact ? 0 : n + 1} /> : null}
          {m.contact && <div><p className="mb-2 font-semibold">Your marks</p><div className="flex flex-wrap gap-2"><button type="button" className="chip" aria-current={atHit} aria-label="Frame of the hit" onClick={() => setIndex(m.contact!.i)}>Hit</button>{m.track.map((x, k) => <button key={x.i} type="button" className="chip" aria-current={x.i === index} aria-label={`Shuttle mark ${k + 1}`} onClick={() => setIndex(x.i)}>{k + 1}</button>)}</div>
            <div className="mt-3 flex flex-wrap gap-x-5">
              {here && <button type="button" className="btn-text" onClick={() => change({ track: m.track.filter((x) => x.i !== index) })}>Remove this mark</button>}
              {here && m.track.some((x) => x.i > index) && <button type="button" className="btn-text" onClick={() => change({ track: m.track.filter((x) => x.i <= index) })}>Remove all after this</button>}
              <button type="button" className="btn-text" disabled={!!t.busy} onClick={() => { setIndex(m.contact!.i); change({ contact: null, track: [] }); }}>Start marking again</button></div></div>}
          {n >= 2 && <p className="text-mist">A mark that’s slightly off is better removed than guessed. Three or more good ones make the answer tighter.</p>}
        </div>
      </div>
      <Foot back={back} next={next} label="Next: set the court" off={!t.ready.shuttle || !!t.busy} why={!m.contact ? 'Mark the hit first.' : 'Mark the shuttle in two frames after the hit.'} />
    </div>
  );
}

/* 4 */
function SetCourt({ t, index, setIndex, skipped, setSkipped, next, back }: { t: Test; index: number; setIndex: (i: number) => void; skipped: string[]; setSkipped: (s: string[]) => void; next: () => void; back: () => void }) {
  const { m, change, camera, clip } = t, ids = Object.keys(m.court), court = m.method === 'court';
  const after = (set: Record<string, Point>, skip: string[], from: string | null) => { const k = from ? ORDER.indexOf(from) : -1; return [...ORDER.slice(k + 1), ...ORDER.slice(0, k + 1)].find((id) => !set[id] && !skip.includes(id)) ?? null; };
  const player = camera && m.from ? onCourt(camera, m.from) : null, landing = camera && m.to ? onCourt(camera, m.to) : null;
  const off = (p: [number, number] | null) => !!p && (p[0] < -2 || p[0] > COURT.length + 2 || p[1] < -2 || p[1] > COURT.width + 2);
  const badFit = court && ids.length >= 4 && enoughCourtPoints(ids) && !camera;

  const mark = (u: number, v: number) => {
    const p = { u, v };
    if (!court) { change((o) => { if (o.ends.length < 2) return { ends: [...o.ends, p] }; const d = o.ends.map((e) => Math.hypot(e.u - u, e.v - v)); return { ends: d[0] < d[1] ? [p, o.ends[1]] : [o.ends[0], p] }; }); return; }
    if (m.pick === 'points') { if (!m.point) return; const set = { ...m.court, [m.point]: p }; change({ court: set, point: after(set, skipped, m.point) }); } else if (m.pick === 'from') { change({ from: p, pick: m.to ? 'done' : 'to' }); if (!m.to) setIndex(m.track[m.track.length - 1].i); } else if (m.pick === 'to') change({ to: p, pick: 'done' });
  };
  const draw: Draw = (g, at, dpr) => {
    const line = (a: [number, number], b: [number, number], c: string, w: number) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = c; g.lineWidth = w * dpr; g.stroke(); };
    if (!court) { const p = m.ends.map(at); if (p.length === 2) line(p[0], p[1], LIME, 2); p.forEach((q) => ring(g, q, 7, LIME, dpr)); return; }
    if (camera) {
      const seg = (a: [number, number, number], b: [number, number, number]) => { const p = project(camera.P, a) as number[], q = project(camera.P, b) as number[]; if (p[2] > 0.2 && q[2] > 0.2) line(at({ u: p[0], v: p[1] }), at({ u: q[0], v: q[1] }), LIME, 1.5); };
      for (const [a, b, c, d] of LINES) seg([a, b, 0], [c, d, 0]);
      for (const y of [0, COURT.width]) seg([COURT.net, y, 0], [COURT.net, y, COURT.post]);
      seg([COURT.net, 0, COURT.post], [COURT.net, COURT.width, COURT.post]);
    }
    for (const p of Object.values(m.court)) ring(g, at(p), 6, CHALK, dpr);
    if (m.from && m.to) line(at(m.from), at(m.to), CHALK, 1.5);
    for (const [p, text] of [[m.from, 'Player'], [m.to, 'Landed']] as const) if (p) {
      const [x, y] = at(p); ring(g, [x, y], 6, LIME, dpr, true);
      g.font = `600 ${15 * dpr}px ${getComputedStyle(document.body).fontFamily}`; g.lineWidth = 4 * dpr; g.strokeStyle = '#0B1017'; g.strokeText(text, x + 11 * dpr, y + 5 * dpr); g.fillStyle = CHALK; g.fillText(text, x + 11 * dpr, y + 5 * dpr);
    }
  };
  const say = !court ? ['Tap the soles of the player’s shoes.', 'Now tap the top of their head.', 'Both ends marked. Tap near an end to move it.'][m.ends.length]
    : m.pick === 'from' ? 'Tap the floor straight below where the racket met the shuttle.'
      : m.pick === 'to' ? 'Go to the frame where the shuttle lands and tap that spot.'
        : m.pick === 'done' ? 'All set. Check the map matches what happened.'
          : badFit ? 'These points don’t fit a real court. Check each one, or clear them and start again.'
            : camera && ids.length >= 6 ? 'Do the bright lines sit on the real ones?'
              : m.point ? `Tap ${pointName(m.point)}.` : 'Choose a dot on the map, then tap it in your picture.';
  const clear = () => { setSkipped([]); change({ court: {}, from: null, to: null, ends: [], pick: 'points', point: ORDER[0] }); };

  return (
    <div>
      <div className="mb-6 max-w-xl"><Options legend="What can you see in the clip?" name="how" value={m.method} set={(method) => change({ method })} options={[['court', 'Court lines'], ['length', 'Only the player']]} hint={court ? 'Court lines are best. They show us where the phone was.' : undefined} /></div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div><Say>{say}</Say><Frames clip={clip} index={index} onIndex={setIndex} label="Your clip. Tap to mark the court." draw={draw} onMark={mark} /></div>
        <div className="grid content-start gap-5">
          {court ? <>
            {m.pick === 'points' && <>
              <CourtMap set={m.court} point={m.point} onPoint={(id) => change({ point: id, pick: 'points' })} />
              {m.point && <button type="button" className="btn" onClick={() => { const s = [...skipped, m.point!]; setSkipped(s); change({ point: after(m.court, s, m.point) }); }}>I can’t see this one</button>}
              {!m.point && ids.length < 4 && <p>There aren’t enough lines in view for this. Choose “Only the player” above.</p>}
              <p className="text-mist">{ids.length} marked. You need at least 4, and 6 or more is better. Tap the outside edge of the lines.</p>
              {camera && <button type="button" className="btn btn-go" onClick={() => { setIndex(m.contact!.i); change({ pick: m.from ? (m.to ? 'done' : 'to') : 'from' }); }}>Yes, the lines match</button>}
            </>}
            {m.pick !== 'points' && <>
              {m.pick === 'from' && <p className="text-mist">If the player jumped, tap below the racket, not where they took off.</p>}
              {m.pick === 'to' && <p className="text-mist">If you can’t see it land, tap the floor where it was heading.</p>}
              {m.pick === 'done' && camera && <CourtMap set={{}} point={null} player={player} landing={landing} />}
              {(off(player) || off(landing)) && <p className="rounded-2xl bg-coral/15 p-4">One of these spots is well outside the court. Check it’s where you meant.</p>}
              {m.from && <Options legend="How sure are you of the spot under the hit?" name="feet" value={m.feet} set={(feet) => change({ feet })} options={[['clear', 'Pretty sure'], ['unsure', 'It’s a guess']]} />}
              {m.to && <Options legend="And the landing spot?" name="sure" value={m.landing} set={(landing) => change({ landing })} options={[['seen', 'I saw it land'], ['guess', 'It’s a guess']]} hint="A guess is fine. The range gets wider to allow for it." />}
              <div className="flex flex-wrap gap-x-5"><button type="button" className="btn-text" onClick={() => { setIndex(m.contact!.i); change({ pick: 'from' }); }}>Move the player spot</button>{m.to && <button type="button" className="btn-text" onClick={() => change({ pick: 'to' })}>Move the landing spot</button>}<button type="button" className="btn-text" onClick={() => change({ pick: 'points' })}>Back to court points</button></div>
            </>}
          </> : <>
            <label className="font-semibold">How tall is the player, in centimetres?<input className="field mt-2 font-normal" type="number" inputMode="numeric" min="90" max="230" placeholder="For example, 165" value={m.tall} onChange={(e) => change({ tall: e.target.value })} /></label>
            <p className="text-mist">Find a frame where they stand up straight, close to where they hit the shuttle. Tap the soles of their shoes, then the top of their head. Their height should include the shoes.</p>
            <p className="text-mist">The phone must be roughly side-on. This is less exact than court lines, so the range will be wider. The height isn’t saved.</p>
          </>}
          {(ids.length > 0 || m.ends.length > 0) && <button type="button" className="btn-text justify-self-start" onClick={clear}>Clear and start again</button>}
        </div>
      </div>
      <Foot back={back} next={next} label="Work out my speed" off={!t.ready.scale || !!t.busy} why={!court ? 'Mark the player from shoes to head, and enter their height.' : !camera ? 'Mark at least 4 court points.' : 'Mark the floor under the hit and where it landed.'} />
    </div>
  );
}
