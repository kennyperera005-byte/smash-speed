import type { SmashResult, Units } from './types.ts';

export const dayKey = (d: Date | string) => {
  const t = new Date(d);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

export const inUnits = (kmh: number, units: Units) => (units === 'mph' ? kmh * 0.621371 : kmh);
export const unitLabel = (u: Units) => (u === 'mph' ? 'mph' : 'km/h');

/** Rounds to what the range can support: to 5 when it is wide, to 1 when it is tight. */
export function tidy(kmh: number, low: number, high: number, units: Units = 'kmh') {
  const step = inUnits((high - low) / 2, units) > 8 ? 5 : 1;
  return Math.round(inUnits(kmh, units) / step) * step;
}
export const shown = (r: Pick<SmashResult, 'kmh' | 'low' | 'high'>, units: Units) => ({
  mid: tidy(r.kmh, r.low, r.high, units), low: tidy(r.low, r.low, r.high, units), high: tidy(r.high, r.low, r.high, units),
});

export const personalBest = (rs: SmashResult[]) => rs.reduce<SmashResult | null>((b, r) => (!b || r.kmh > b.kmh ? r : b), null);

const spread = (r: { low: number; high: number }) => (r.high - r.low) / 2 / 1.645;

/** Is `a` really faster than `b`, or is the gap within what the measurements could be wrong by? */
export function compare(a: Pick<SmashResult, 'kmh' | 'low' | 'high'>, b: Pick<SmashResult, 'kmh' | 'low' | 'high'>): 'faster' | 'slower' | 'too-close' {
  const gap = (a.kmh - b.kmh) / (Math.hypot(spread(a), spread(b)) || 1);
  return gap > 1.645 ? 'faster' : gap < -1.645 ? 'slower' : 'too-close';
}

export const newestFirst = (rs: SmashResult[]) => [...rs].sort((a, b) => b.at.localeCompare(a.at));

export const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

export interface Session { day: string; results: SmashResult[]; average: number; low: number; high: number; best: SmashResult; consistency: number | null }

/** How much speeds vary, as a share of the average. Needs three smashes to mean anything. */
export function consistency(rs: SmashResult[]) {
  if (rs.length < 3) return null;
  const m = mean(rs.map((r) => r.kmh));
  return Math.sqrt(rs.reduce((s, r) => s + (r.kmh - m) ** 2, 0) / (rs.length - 1)) / m;
}

/** Typical measuring error across these smashes. Variation smaller than this can't be told from noise. */
export const measuringNoise = (rs: SmashResult[]) => mean(rs.map((r) => spread(r) / r.kmh));

/** Results from the same day form a session. */
export function sessions(rs: SmashResult[]): Session[] {
  const by = new Map<string, SmashResult[]>();
  for (const r of rs) by.set(dayKey(r.at), [...(by.get(dayKey(r.at)) || []), r]);
  return [...by].sort((a, b) => b[0].localeCompare(a[0])).map(([day, list]) => {
    const average = mean(list.map((r) => r.kmh));
    // The camera setup is shared within a session, so errors don't fully average out.
    // Keep the typical single-smash range instead of claiming a tighter one.
    const half = mean(list.map((r) => (r.high - r.low) / 2));
    return { day, results: list, average, low: average - half, high: average + half, best: personalBest(list)!, consistency: consistency(list) };
  });
}
