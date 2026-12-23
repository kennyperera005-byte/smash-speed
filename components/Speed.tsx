import { shown, unitLabel } from '@/lib/stats';
import type { Level, SmashResult, Units } from '@/lib/types';

type Reading = Pick<SmashResult, 'kmh' | 'low' | 'high'>;
export const vague = (r: Reading) => (r.high - r.low) / 2 / r.kmh > 0.3;

/** The number, or the range when one number would claim too much. */
export function BigSpeed({ r, units, className = 'text-[clamp(6.5rem,30vw,13rem)]' }: { r: Reading; units: Units; className?: string }) {
  const { mid, low, high } = shown(r, units);
  return <p className={`score flex flex-wrap items-baseline gap-x-3 text-lime ${className}`}><span className={vague(r) ? 'text-[.62em]' : ''}>{vague(r) ? `${low}–${high}` : mid}</span><span className="text-[max(1.5rem,.24em)] text-chalk">{unitLabel(units)}</span></p>;
}

/** Where the true speed most likely sits. */
export function RangeBar({ r, units }: { r: Reading; units: Units }) {
  const { low, high } = shown(r, units), top = Math.max(400, r.high * 1.15), at = (v: number) => `${(v / top) * 100}%`;
  return (
    <div>
      <p className="text-xl font-semibold">{vague(r) ? 'Too uncertain for a single number' : `Most likely between ${low} and ${high} ${unitLabel(units)}`}</p>
      <div className="relative mt-4 h-4 rounded-full bg-raised" aria-hidden="true">
        <span className="draw absolute inset-y-0 rounded-full bg-lime/45" style={{ left: at(r.low), width: at(r.high - r.low) }} />
        {!vague(r) && <span className="absolute -inset-y-1.5 w-1.5 -translate-x-1/2 rounded-full bg-chalk" style={{ left: at(r.kmh) }} />}
      </div>
    </div>
  );
}

const BARS: Record<Level, number> = { low: 1, fair: 2, good: 3 };
export function Confidence({ level }: { level: Level }) {
  const colour = { low: 'bg-coral', fair: 'bg-amber', good: 'bg-lime' }[level];
  return <span className="inline-flex items-center gap-2.5 font-semibold"><span className="flex items-end gap-1" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={`w-1.5 rounded-full ${n <= BARS[level] ? colour : 'bg-line'}`} style={{ height: 5 + n * 5 }} />)}</span>{{ low: 'Low', fair: 'Fair', good: 'Good' }[level]} confidence</span>;
}
