'use client';
import Link from 'next/link';
import { BADGES, CHALLENGES, progress, type Award } from '@/lib/awards';
import { useStore } from '@/lib/store';

/** A shuttle's skirt seen from above: one feather for each step, filled as you go. */
function Badge({ done, part }: { done: boolean; part: number }) {
  return <svg viewBox="-50 -50 100 100" className="size-20 shrink-0" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <path key={i} d="M-3.5-17-8-43Q0-50 8-43L3.5-17z" transform={`rotate(${i * 22.5})`} fill={i < part * 16 ? '#D6FF3F' : '#2C3A4C'} />)}<circle r="13" fill={done ? '#F2F6F4' : '#5B6D83'} />{done && <path d="m-6 0 4 5 8-9" fill="none" stroke="#0B1017" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}</svg>;
}
export function Awards() {
  const { results } = useStore();
  const item = (a: Award & { tip?: string }) => {
    const p = progress(a, results);
    return <li key={a.id} className="flex items-center gap-4"><Badge done={p.done} part={p.n / a.goal} /><div><h3>{a.name}</h3><p className={p.done ? '' : 'text-mist'}>{a.how}</p>{!p.done && a.tip && <p className="mt-1 text-[.95rem] text-mist">{a.tip}</p>}<p className={`mt-1 text-[.95rem] font-semibold ${p.done ? 'text-lime' : 'text-chalk'}`}>{p.done ? 'Done' : a.goal > 1 ? `${p.n} of ${a.goal}` : 'Not yet'}</p></div></li>;
  };
  return (
    <>
      <ol className="mt-8 grid gap-x-10 gap-y-7 md:grid-cols-2">{CHALLENGES.map(item)}</ol>
      <Link href="/test" className="btn btn-go mt-9">Test my smash</Link>
      <section className="mt-16"><h2 className="text-5xl">Badges</h2><p className="mt-3 max-w-2xl text-mist">Speed badges need your whole range to clear the mark, so they’re only won when we’re sure.</p><ul className="mt-7 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">{BADGES.map(item)}</ul></section>
    </>
  );
}
