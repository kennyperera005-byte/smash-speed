// Typed doorway to the measurement engine, plus plain-language judgements about its output.
// Nothing here changes a measured number.
import { estimate as run, checks as engineChecks, EstimateError } from '../engine/estimate.js';
import { toFloor } from '../engine/court.js';
import type { Level } from './types.ts';

export { EstimateError };
export interface Point { u: number; v: number }
export interface Camera { P: number[][]; position: number[]; rms: number; flipped: boolean }
export interface EstimateInput {
  W: number; H: number; rotation: number; dt: number; shuttle: string; contact: Point;
  obs: (Point & { t: number })[];
  geometry: { kind: 'court'; points: (Point & { id: string })[]; from: Point; to: Point; fromSpread: number; toSpread: number }
    | { kind: 'length'; a: Point; b: Point; metres: number; lengthSpread: number; depthSpread: number; angleSpread: number };
}
export interface CurvePoint { d: number; low: number; mid: number; high: number }
export interface Estimate {
  kmh: number; low: number; high: number; halfWidth: number; average: number; lastFrame: CurvePoint; atNet: number | null;
  dragLength: number; back: number; lead: number; square: number | null; courtError: number | null; markErrors: number[];
  path: [number, number][]; shares: { id: string; share: number }[]; curve: CurvePoint[]; steps: { d: number; kmh: number }[]; runs: number; camera: Camera | null;
}
export interface Note { level: 'warn' | 'note'; text: string }

export const estimate = (input: EstimateInput, options?: object) => run(input, options) as unknown as Estimate;

/** Where a floor tap lands on the court, in metres: x along the court, y across it. */
export const onCourt = (cam: Pick<Camera, 'P'>, p: Point) => toFloor(cam.P, p.u, p.v) as [number, number] | null;

/** How far out the "floor under the hit" tap could be, in metres. */
export const FEET = { clear: 0.3, unsure: 0.8 };

/**
 * Measuring against the player's height: how wrong the height, distance and camera angle could be.
 * Chosen by testing on simulated smashes with cameras up to 30 degrees off side-on.
 */
export const HEIGHT_SPREAD = { lengthSpread: 0.02, depthSpread: 0.08, angleSpread: 6 };

export const notesFor = (r: Estimate, input: EstimateInput) => engineChecks(r, input) as Note[];

/** How far to trust a result. Based on the width of the range and on anything that looked wrong. */
export function confidenceOf(r: Pick<Estimate, 'halfWidth'>, notes: Note[]): Level {
  const warned = notes.some((n) => n.level === 'warn');
  if (r.halfWidth > 0.2 || (warned && r.halfWidth > 0.12)) return 'low';
  if (r.halfWidth > 0.1 || warned) return 'fair';
  return 'good';
}
export const CONFIDENCE: Record<Level, { label: string; means: string }> = {
  good: { label: 'Good', means: 'The range is tight and nothing looked wrong with the marks.' },
  fair: { label: 'Fair', means: 'Useful, but the range is wider or something needs a second look.' },
  low: { label: 'Low', means: 'Treat this as a rough idea. The tips below will help next time.' },
};

export interface Quality { ok: boolean; text: string }
/** First look at a clip, before any marking. `fps` is real frames a second, or null if unknown. */
export function clipQuality(c: { W: number; H: number; seconds: number; brightness: number }, fps: number | null): Quality[] {
  const out: Quality[] = [];
  if (fps === null) out.push({ ok: false, text: 'Tell us how the clip plays, and we’ll check the recording speed.' });
  else if (fps >= 200) out.push({ ok: true, text: `Slow motion, ${Math.round(fps)} frames a second. Ideal.` });
  else if (fps >= 100) out.push({ ok: true, text: `${Math.round(fps)} frames a second. Good. 240 is even better.` });
  else out.push({ ok: false, text: `Only ${Math.round(fps)} frames a second, so the range will be wide. Slow motion at 240 helps most.` });
  const long = Math.max(c.W, c.H);
  out.push(long >= 1280 ? { ok: true, text: 'The picture is sharp enough.' } : { ok: false, text: 'The picture is small, so the shuttle will be hard to mark. Use the original file, not one from a chat app.' });
  if (c.brightness < 40) out.push({ ok: false, text: 'The clip is quite dark. More light makes the shuttle easier to follow.' });
  if (c.seconds > 60) out.push({ ok: false, text: 'This is a long clip. Trim it to one smash to make it quicker to find.' });
  return out;
}
