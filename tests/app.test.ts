import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, consistency, personalBest, sessions, shown } from '../lib/stats.ts';
import { BADGES, CHALLENGES, newlyEarned, progress } from '../lib/awards.ts';
import { cleanState, emptyState, toCsv } from '../lib/state.ts';
import { clipQuality, confidenceOf, estimate, FEET } from '../lib/measure.ts';
import type { SmashResult } from '../lib/types.ts';
// @ts-ignore plain JavaScript helper
import { fakeSmash } from './helpers.js';

let n = 0;
const r = (kmh: number, o: Partial<SmashResult> = {}): SmashResult => ({ id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, at: '2026-12-20T10:00:00.000Z', kmh, low: kmh * 0.92, high: kmh * 1.08, confidence: 'good', fps: 240, marks: 12, method: 'court', shuttle: 'feather', netKmh: null, ...o });

test('small gaps are called too close, big ones aren’t', () => {
  assert.equal(compare(r(205), r(200)), 'too-close');
  assert.equal(compare(r(260), r(200)), 'faster');
  assert.equal(compare(r(200), r(260)), 'slower');
});

test('speed badges need the whole range above the line', () => {
  const b = BADGES.find((x) => x.id === 's200')!;
  assert.equal(progress(b, [r(210)]).done, false); // low end is 193
  assert.equal(progress(b, [r(220)]).done, true);
});

test('“beat yourself” ignores gaps inside the error range', () => {
  const c = CHALLENGES.find((x) => x.id === 'c-beat')!;
  assert.equal(progress(c, [r(200), r(208, { at: '2026-12-21T10:00:00.000Z' })]).done, false);
  assert.equal(progress(c, [r(200), r(270, { at: '2026-12-21T10:00:00.000Z' })]).done, true);
});

test('saving announces only what is newly earned', () => {
  const first = r(330), ids = (a: SmashResult[], b: SmashResult[]) => newlyEarned(a, b).map((x) => x.id);
  assert.ok(ids([], [first]).includes('s300'));
  assert.ok(!ids([first], [first, r(330)]).includes('s300'));
});

test('the spreadsheet has a row for each result', () => {
  const rows = toCsv([r(200), r(210)]).split('\r\n');
  assert.equal(rows.length, 3);
  assert.ok(rows.every((x) => x.split(',').length === 10));
});

test('sessions and consistency', () => {
  assert.equal(consistency([r(200), r(210)]), null);
  assert.ok(Math.abs(consistency([r(190), r(200), r(210)])! - 0.05) < 1e-9);
  assert.equal(sessions([r(200), r(210), r(220, { at: '2026-12-18T10:00:00.000Z' })]).length, 2);
});

test('numbers are never shown finer than the range supports', () => {
  assert.deepEqual(shown({ kmh: 303.4, low: 284, high: 326 }, 'kmh'), { mid: 305, low: 285, high: 325 });
  assert.deepEqual(shown({ kmh: 101.4, low: 98, high: 104 }, 'kmh'), { mid: 101, low: 98, high: 104 });
});

test('broken or tampered saved data is cleaned, not trusted', () => {
  assert.deepEqual(cleanState('nonsense'), emptyState());
  const good = r(200);
  const s = cleanState({ results: [good, good, { ...good, id: 'x' }, { ...r(100), kmh: 9e9 }, null], units: 'furlongs' });
  assert.equal(s.results.length, 1);
  assert.equal(s.units, 'kmh');
});

test('saying “not sure” about the floor spot covers a bad tap that “sure” would miss', () => {
  let sure = 0, unsure = 0, total = 0;
  for (let s = 1; s <= 80; s++) {
    const { truth, input } = fakeSmash(s * 13);
    if (input.geometry.points.length < 6 || input.obs.length < 2) continue;
    const inside = (fromSpread: number) => {
      const g = input.geometry, r = estimate({ ...input, geometry: { ...g, from: { u: g.from.u, v: g.from.v + 45 }, fromSpread } }, { runs: 100, budget: false });
      return r.low <= truth && truth <= r.high ? 1 : 0;
    };
    total++; sure += inside(FEET.clear); unsure += inside(FEET.unsure);
  }
  console.log(`  floor tap 45 px out: range holds the truth ${sure}/${total} if sure, ${unsure}/${total} if not sure`);
  assert.ok(unsure > sure);
});

test('confidence follows the range and the warnings', () => {
  assert.equal(confidenceOf({ halfWidth: 0.08 }, []), 'good');
  assert.equal(confidenceOf({ halfWidth: 0.08 }, [{ level: 'warn', text: '' }]), 'fair');
  assert.equal(confidenceOf({ halfWidth: 0.25 }, []), 'low');
});

test('clip quality flags slow frame rates and small pictures', () => {
  const q = clipQuality({ W: 640, H: 360, seconds: 90, brightness: 20 }, 30);
  assert.equal(q.filter((x) => !x.ok).length, 4);
  assert.ok(clipQuality({ W: 1920, H: 1080, seconds: 3, brightness: 90 }, 240).every((x) => x.ok));
});
