'use client';
import Link from 'next/link';
import { CHALLENGES, progress } from '@/lib/awards';
import { personalBest, shown, unitLabel } from '@/lib/stats';
import { useStore } from '@/lib/store';
import { BigSpeed } from './Speed';

/** For people who already have results: their best, and what to try next. */
export function YourGame() {
  const { results, units } = useStore(), best = personalBest(results);
  if (!best) return null;
  const next = CHALLENGES.find((c) => !progress(c, results).done), b = shown(best, units);
  return (
    <section className="wrap mt-10" aria-label="Your game">
      <div className="panel grid gap-6 md:grid-cols-2">
        <div><h2 className="text-3xl">Your best</h2><BigSpeed r={best} units={units} className="mt-2 text-7xl" /><p className="mt-2 text-mist">Likely between {b.low} and {b.high} {unitLabel(units)}</p><Link href="/progress" className="link mt-2 inline-block py-1">See My Progress</Link></div>
        {next && <div><h2 className="text-3xl">Next challenge</h2><p className="mt-3 text-xl font-semibold">{next.name}</p><p className="mt-1">{next.how}.</p><p className="mt-1 text-mist">{next.tip}</p><Link href="/challenges" className="link mt-2 inline-block py-1">All challenges</Link></div>}
      </div>
    </section>
  );
}
