// Badges and beginner challenges. Speed badges need the LOW end of the range to clear the mark,
// so a blurry clip can't win one by luck.
import type { SmashResult } from './types.ts';
import { compare, consistency, dayKey, personalBest, sessions } from './stats.ts';

export interface Award { id: string; name: string; how: string; goal: number; count: (rs: SmashResult[]) => number }

const days = (rs: SmashResult[]) => new Set(rs.map((r) => dayKey(r.at))).size;
const speed = (kmh: number) => (rs: SmashResult[]) => (rs.some((r) => r.low >= kmh) ? 1 : 0);

export const BADGES: Award[] = [
  { id: 'first', name: 'First flight', how: 'Save your first smash', goal: 1, count: (rs) => rs.length },
  { id: 'five', name: 'Getting going', how: 'Save 5 smashes', goal: 5, count: (rs) => rs.length },
  { id: 'days3', name: 'Regular', how: 'Test on 3 different days', goal: 3, count: days },
  { id: 's100', name: 'Over 100', how: 'Your whole range is above 100 km/h', goal: 1, count: speed(100) },
  { id: 's150', name: 'Over 150', how: 'Your whole range is above 150 km/h', goal: 1, count: speed(150) },
  { id: 's200', name: 'Over 200', how: 'Your whole range is above 200 km/h', goal: 1, count: speed(200) },
  { id: 's250', name: 'Over 250', how: 'Your whole range is above 250 km/h', goal: 1, count: speed(250) },
  { id: 's300', name: 'Over 300', how: 'Your whole range is above 300 km/h', goal: 1, count: speed(300) },
  { id: 'fifty', name: 'Half century', how: 'Save 50 smashes', goal: 50, count: (rs) => rs.length },
  { id: 'days15', name: 'Part of the furniture', how: 'Test on 15 different days', goal: 15, count: days },
  { id: 'steady', name: 'Metronome', how: '5 smashes in one session that vary by under 6%', goal: 1, count: (rs) => (sessions(rs).some((s) => s.results.length >= 5 && (consistency(s.results) ?? 1) < 0.06) ? 1 : 0) },
];

export const CHALLENGES: (Award & { tip: string })[] = [
  { id: 'c-test', name: 'Measure your first smash', how: 'Test a clip of your own and save it', tip: 'Any smash counts. Speed doesn’t matter yet.', goal: 1, count: (rs) => rs.length },
  { id: 'c-slow', name: 'Go slow to see fast', how: 'Save a smash filmed at 200 frames a second or more', tip: 'Look for Slo-mo or Slow motion in your camera app.', goal: 1, count: (rs) => rs.filter((r) => r.fps >= 200).length },
  { id: 'c-court', name: 'Line it up', how: 'Save a smash measured with court lines', tip: 'Film from the side so the net and lines are in the picture.', goal: 1, count: (rs) => rs.filter((r) => r.method === 'court').length },
  { id: 'c-good', name: 'Clear picture', how: 'Save a result with good confidence', tip: 'Keep the phone still, use slow motion and show the court lines.', goal: 1, count: (rs) => rs.filter((r) => r.confidence === 'good').length },
  { id: 'c-three', name: 'Three of a kind', how: 'Save 3 smashes on the same day', tip: 'Rest between smashes. Fresh arms are faster.', goal: 3, count: (rs) => Math.max(0, ...sessions(rs).map((s) => s.results.length)) },
  { id: 'c-beat', name: 'Beat yourself', how: 'Save a smash that is clearly faster than your first', tip: 'Clearly means the gap is bigger than the measuring error.', goal: 1, count: (rs) => {
    const first = [...rs].sort((a, b) => a.at.localeCompare(b.at))[0], best = personalBest(rs);
    return first && best && compare(best, first) === 'faster' ? 1 : 0;
  } },
];

export const progress = (a: Award, rs: SmashResult[]) => { const n = Math.min(a.goal, a.count(rs)); return { n, done: n >= a.goal }; };

/** What saving `next` unlocks that wasn't unlocked before. */
export function newlyEarned(before: SmashResult[], after: SmashResult[]) {
  return [...BADGES, ...CHALLENGES].filter((a) => !progress(a, before).done && progress(a, after).done);
}
