'use client';
// All the working state of one smash test. The measuring itself lives in /engine.
import { useCallback, useMemo, useRef, useState } from 'react';
import { Clip } from '@/engine/video.js';
import { snap, follow } from '@/engine/track.js';
import { loudMoments } from '@/engine/audio.js';
import { COURT_POINTS, enoughCourtPoints, solveCamera } from '@/engine/court.js';
import { FEET, HEIGHT_SPREAD, notesFor, estimate, EstimateError, type Camera, type Estimate, type EstimateInput, type Note, type Point } from '@/lib/measure';
import { update } from '@/lib/store';

export interface Mark extends Point { i: number; polarity?: number; auto?: boolean }
const BASE = process.env.NEXT_PUBLIC_BASE || '';
export type Shuttle = 'feather' | 'plastic' | 'unknown';
export type Pick = 'points' | 'from' | 'to' | 'done';

export interface Marks {
  plays: 'real' | 'slow' | null; rate: number | null; shuttle: Shuttle;
  contact: Mark | null; track: Mark[];
  method: 'court' | 'length';
  court: Record<string, Point>; point: string | null; pick: Pick;
  from: Point | null; to: Point | null; feet: 'clear' | 'unsure'; landing: 'seen' | 'guess';
  ends: Point[]; tall: string;
}

// Asked for in this order: the middle of the court is the most likely to be in the picture.
export const ORDER = ['b2', 'b0', 'c2', 'c0', 'n2', 'n0', 't2', 't0', 'b1', 'c1', 'a2', 'a0', 'd2', 'd0', 'a1', 'd1'];
const side = (id: string) => ({ 0: 'far side', 1: 'middle', 2: 'near side' })[id[1]];
const NAMES: Record<string, string> = { a: 'the left back line', b: 'the left service line', n: 'the net post, at the floor', t: 'the net post, at the top', c: 'the right service line', d: 'the right back line' };
export const pointName = (id: string) => (id[0] === 'n' || id[0] === 't' ? `${NAMES[id[0]]}, on the ${side(id)}` : `${NAMES[id[0]]} where it meets the ${id[1] === '1' ? 'centre line' : `${side(id)} line`}`);

const blank = (): Marks => ({ plays: null, rate: null, shuttle: 'unknown', contact: null, track: [], method: 'court', court: {}, point: ORDER[0], pick: 'points', from: null, to: null, feet: 'clear', landing: 'seen', ends: [], tall: '' });

export interface ClipInfo { name: string; W: number; H: number; fps: number; count: number; seconds: number; phone: string | null; captureFps: number | null; brightness: number; times: number[] }
export interface Outcome { r: Estimate; notes: Note[]; fps: number; marks: number; id: string; at: string; truth: number | null }

function brightness(c: HTMLCanvasElement) {
  const s = document.createElement('canvas'); s.width = 32; s.height = 18;
  const g = s.getContext('2d')!; g.drawImage(c, 0, 0, 32, 18);
  const d = g.getImageData(0, 0, 32, 18).data; let t = 0;
  for (let i = 0; i < d.length; i += 4) t += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  return t / (d.length / 4);
}

function solveInWorker(input: EstimateInput): Promise<{ r: Estimate; notes: Note[] }> {
  return new Promise((resolve, reject) => {
    const here = () => { try { const r = estimate(input); resolve({ r, notes: notesFor(r, input) }); } catch (e) { reject(e); } };
    let w: Worker;
    try { w = new Worker(new URL('../../lib/worker.ts', import.meta.url), { type: 'module' }); } catch { return here(); }
    w.onmessage = ({ data }) => { w.terminate(); data.error ? reject(new EstimateError(data.error)) : resolve(data); };
    w.onerror = () => { w.terminate(); here(); };
    w.postMessage(input);
  });
}

export function useSmashTest() {
  const [clip, setClip] = useState<any>(null);
  const [info, setInfo] = useState<ClipInfo | null>(null);
  const [m, setM] = useState<Marks>(blank);
  const [loud, setLoud] = useState<number[]>([]);
  const [busy, setBusy] = useState<'' | 'reading' | 'following' | 'working'>('');
  const [problem, setProblem] = useState('');
  const [out, setOut] = useState<Outcome | null>(null);
  const [truth, setTruth] = useState<number | null>(null);
  const live = useRef<{ clip: any; run: number; m: Marks }>({ clip: null, run: 0, m });

  // Any change to the marks makes the old answer out of date.
  const change = useCallback((c: Partial<Marks> | ((m: Marks) => Partial<Marks>)) => {
    // Kept in a ref as well, so work that starts straight away sees the newest marks.
    const old = live.current.m, next = { ...old, ...(typeof c === 'function' ? c(old) : c) };
    live.current.m = next; setM(next);
    setOut(null); setProblem('');
  }, []);

  const camera = useMemo<Camera | null>(() => {
    const ids = Object.keys(m.court);
    if (!info || ids.length < 4 || !enoughCourtPoints(ids)) return null;
    return solveCamera(ids.map((id) => ({ id, ...m.court[id] })), info.W, info.H, (3 * Math.max(info.W, info.H)) / 1920) as unknown as Camera | null;
  }, [m.court, info]);

  const realFps = !info ? null : m.plays === 'real' ? info.fps : m.plays === 'slow' && m.rate ? m.rate : null;

  const load = useCallback(async (file: File): Promise<any> => {
    const run = ++live.current.run;
    setBusy('reading'); setProblem('');
    try {
      const next: any = await Clip.open(file);
      if (run !== live.current.run) { next.close(); return null; }
      const first = await next.frame(0);
      live.current.clip?.close();
      live.current.clip = next;
      const seconds = next.times[next.count - 1] - next.times[0];
      const tagged = next.captureFps && next.captureFps > next.fps * 1.2;
      setClip(next); setTruth(null); setOut(null); setLoud([]);
      setInfo({ name: file.name, W: next.W, H: next.H, fps: next.fps, count: next.count, seconds, phone: next.phone, captureFps: next.captureFps, brightness: brightness(first), times: next.times });
      const start = { ...blank(), plays: tagged ? 'slow' as const : next.fps > 90 ? 'real' as const : null, rate: tagged ? Math.round(next.captureFps) : null };
      live.current.m = start; setM(start);
      loudMoments(file).then((t: number[]) => { if (run === live.current.run) setLoud(t); });
      return next;
    } catch (e) {
      if (run === live.current.run) setProblem((e as Error).message === 'closed' ? '' : (e as Error).message);
      return null;
    } finally { if (run === live.current.run) setBusy(''); }
  }, []);

  /** Records a tap on the shuttle. Returns the frame to show next, if it should move. */
  const markShuttle = useCallback(async (i: number, u: number, v: number): Promise<number | null> => {
    const c = live.current.clip, run = live.current.run, now = live.current.m;
    if (!c) return null;
    if (!now.contact) { change({ contact: { i, u, v } }); return i + 1; }
    if (i === now.contact.i) { change({ contact: { i, u, v } }); return null; }
    if (i < now.contact.i) return null;
    setBusy('following');
    try {
      const known = now.track.some((t) => t.i === i);
      const hit = await snap(c, i, u, v) as { u: number; v: number; polarity: number } | null;
      if (run !== live.current.run) return null;
      const mark: Mark = hit ? { i, u: hit.u, v: hit.v, polarity: hit.polarity } : { i, u, v };
      let track = [...live.current.m.track.filter((t) => t.i !== i), mark].sort((a, b) => a.i - b.i);
      change({ track });
      if (known || track.length > 2) return null;
      if (track.length === 1) return i + 1;
      const found = await follow(c, track) as Mark[];
      if (run !== live.current.run) return null;
      track = [...track, ...found];
      change({ track });
      return track[track.length - 1].i;
    } finally { if (run === live.current.run) setBusy(''); }
  }, [change]);

  const tall = Number(m.tall), tallOk = tall >= 90 && tall <= 230;
  const ready = {
    speed: !!realFps,
    shuttle: !!m.contact && m.track.length >= 2,
    scale: m.method === 'court' ? !!(camera && m.from && m.to) : m.ends.length === 2 && tallOk,
  };

  const solve = useCallback(async (known: number | null = truth) => {
    const c = live.current.clip, now = live.current.m, run = live.current.run;
    const fps = now.plays === 'real' ? c.fps : now.rate!;
    const k = now.plays === 'real' ? 1 : now.rate! / c.fps;
    const near = c.times.slice(now.contact!.i, now.track[now.track.length - 1].i + 1);
    const dt = (near[near.length - 1] - near[0]) / (near.length - 1) / k;
    const input: EstimateInput = {
      W: c.W, H: c.H, rotation: c.rotation, dt, shuttle: now.shuttle, contact: { u: now.contact!.u, v: now.contact!.v },
      obs: now.track.map((t) => ({ t: (c.times[t.i] - c.times[now.contact!.i]) / k, u: t.u, v: t.v })),
      geometry: now.method === 'court'
        ? { kind: 'court', points: Object.entries(now.court).map(([id, p]) => ({ id, ...p })), from: now.from!, to: now.to!, fromSpread: FEET[now.feet], toSpread: now.landing === 'seen' ? 0.15 : 0.8 }
        : { kind: 'length', a: now.ends[0], b: now.ends[1], metres: Number(now.tall) / 100, ...HEIGHT_SPREAD },
    };
    setBusy('working'); setProblem('');
    try {
      const { r, notes } = await solveInWorker(input);
      if (run !== live.current.run || now !== live.current.m) return;
      setOut({ r, notes, fps, marks: now.track.length, id: crypto.randomUUID(), at: new Date().toISOString(), truth: known });
      if (known) update((s) => ({ ...s, practised: true }));
    } catch (e) {
      if (run === live.current.run) setProblem(e instanceof EstimateError ? e.message : 'Something went wrong while working this out. Check your marks and try again.');
    } finally { if (run === live.current.run) setBusy(''); }
  }, [truth]);

  /** The practice clip comes with taps already made. Following and measuring still run for real. */
  const practise = useCallback(async () => {
    setBusy('reading'); setProblem('');
    try {
      const [v, j] = await Promise.all([fetch(`${BASE}/sample/simulated-smash.mp4`), fetch(`${BASE}/sample/marks.json`)]);
      if (!v.ok || !j.ok) throw new Error();
      const s = await j.json();
      const c = await load(new File([await v.blob()], 'Practice smash', { type: 'video/mp4' }));
      if (!c) return false;
      const run = live.current.run;
      setBusy('following');
      const seeds: Mark[] = [];
      for (const t of s.taps) seeds.push({ i: t.i, ...((await snap(c, t.i, t.u, t.v) as Point | null) ?? { u: t.u, v: t.v }) });
      const track = [...seeds, ...(await follow(c, seeds) as Mark[])];
      if (run !== live.current.run) return false;
      setTruth(s.trueSpeedKmh);
      change({ shuttle: s.shuttle, contact: s.contact, track, court: Object.fromEntries(s.court.map((p: any) => [p.id, { u: p.u, v: p.v }])), point: null, from: s.from, to: s.to, pick: 'done' });
      await solve(s.trueSpeedKmh);
      return true;
    } catch (e) { console.error(e); setBusy(''); setProblem('The practice clip didn’t load. Check your connection and try again.'); return false; }
  }, [load, change, solve]);

  const reset = useCallback(() => { live.current.run++; live.current.clip?.close(); live.current.clip = null; setClip(null); setInfo(null); live.current.m = blank(); setM(live.current.m); setOut(null); setProblem(''); setBusy(''); setTruth(null); }, []);

  return { clip, info, m, change, camera, realFps, loud, busy, problem, setProblem, out, truth, ready, load, markShuttle, solve, practise, reset };
}
export type SmashTest = ReturnType<typeof useSmashTest>;
export const courtPoint = (id: string) => (COURT_POINTS as { id: string; x: number; y: number; z: number }[]).find((p) => p.id === id)!;
