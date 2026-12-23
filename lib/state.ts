// The shape of saved data, and a strict reader for it. Saved data can be old, edited or broken,
// so nothing is trusted until it has been checked.
import type { SmashResult, Units } from './types.ts';

export interface State { results: SmashResult[]; units: Units; practised: boolean }
export const emptyState = (): State => ({ results: [], units: 'kmh', practised: false });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

export function cleanResult(r: any): SmashResult | null {
  if (!r || !UUID.test(r.id) || typeof r.at !== 'string' || Number.isNaN(Date.parse(r.at))) return null;
  if (![r.kmh, r.low, r.high].every((v) => num(v, 0, 1000)) || r.kmh <= 0 || r.low > r.kmh || r.kmh > r.high) return null;
  if (!num(r.fps, 1, 5000) || !num(r.marks, 2, 1000)) return null;
  return {
    id: r.id, at: new Date(r.at).toISOString(), kmh: r.kmh, low: r.low, high: r.high, fps: r.fps, marks: Math.round(r.marks),
    confidence: ['good', 'fair', 'low'].includes(r.confidence) ? r.confidence : 'low',
    method: r.method === 'court' ? 'court' : 'length',
    shuttle: ['feather', 'plastic'].includes(r.shuttle) ? r.shuttle : 'unknown',
    netKmh: num(r.netKmh, 0, 1000) ? r.netKmh : null,
  };
}

export function cleanState(s: any): State {
  if (!s || typeof s !== 'object') return emptyState();
  const seen = new Set<string>();
  const results = (Array.isArray(s.results) ? s.results : []).map(cleanResult).filter((r: SmashResult | null): r is SmashResult => !!r && !seen.has(r.id) && !!seen.add(r.id));
  return { results, units: s.units === 'mph' ? 'mph' : 'kmh', practised: s.practised === true };
}

/** A spreadsheet of every result, in km/h so nothing is lost to rounding or units. */
export function toCsv(rs: SmashResult[]) {
  const rows = rs.map((r) => [r.at, r.kmh.toFixed(1), r.low.toFixed(1), r.high.toFixed(1), r.confidence, Math.round(r.fps), r.marks, r.method === 'court' ? 'court lines' : 'known length', r.shuttle, r.netKmh?.toFixed(1) ?? '']);
  return [['Date', 'Speed (km/h)', 'Range low', 'Range high', 'Confidence', 'Frames a second', 'Shuttle marks', 'Scale', 'Shuttle', 'Speed at net'], ...rows].map((r) => r.join(',')).join('\r\n');
}
