'use client';
import Link from 'next/link';
import { useState } from 'react';
import { BigSpeed, Confidence, vague } from '@/components/Speed';
import { ShareCard } from '@/components/ShareCard';
import { download } from '@/lib/card';
import { toCsv } from '@/lib/state';
import { compare, measuringNoise, newestFirst, personalBest, sessions, shown, unitLabel } from '@/lib/stats';
import { deleteResult, setUnits, useReady, useStore, wipe } from '@/lib/store';
import type { SmashResult, Units } from '@/lib/types';
import { HistoryChart, day } from './HistoryChart';

export function Progress() {
  const { results, units } = useStore(), ready = useReady(), [all, setAll] = useState(false), [asking, setAsking] = useState(false);
  if (!ready) return <div className="min-h-[60vh]" />;
  const best = personalBest(results), list = newestFirst(results), days = sessions(results);
  if (!best) return (
    <div className="panel mt-8 max-w-2xl"><h2 className="text-3xl">Nothing saved yet</h2><p className="mt-3">Test a smash and save it. Your best, your history and your chart will show up here.</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/test" className="btn btn-go">Test my smash</Link><Link href="/test?practice" className="btn">Try a practice smash</Link></div></div>
  );
  return (
    <>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1.7fr]">
        <div><h2 className="text-3xl">Personal best</h2><BigSpeed r={best} units={units} className="mt-2 text-[clamp(5.5rem,20vw,8rem)]" />
          <p className="mt-2">Likely between {shown(best, units).low} and {shown(best, units).high} {unitLabel(units)}, on {day(best.at, true)}</p>
          <fieldset className="mt-6 max-w-64"><legend className="mb-2 font-medium">Show speeds in</legend><div className="grid grid-cols-2 gap-2">{(['kmh', 'mph'] as Units[]).map((u) => <label key={u} className="choice"><input type="radio" name="units" checked={units === u} onChange={() => setUnits(u)} /><span>{unitLabel(u)}</span></label>)}</div></fieldset></div>
        <div className="panel min-w-0"><HistoryChart results={results} units={units} /></div>
      </div>

      <Sessions days={days} units={units} />

      <section className="mt-14"><h2 className="text-4xl">Every smash</h2>
        <ul className="mt-5 grid gap-3">{(all ? list : list.slice(0, 10)).map((r) => <Row key={r.id} r={r} units={units} best={r.id === best.id} />)}</ul>
        {!all && list.length > 10 && <button type="button" className="btn mt-4" onClick={() => setAll(true)}>Show all {list.length}</button>}
      </section>

      <section className="mt-14 max-w-2xl"><h2 className="text-4xl">Your data</h2>
        <p className="mt-3">These results are only in this browser on this device. Clearing your browsing data removes them, so download a copy if they matter to you.</p>
        <div className="mt-4 flex flex-wrap gap-3"><button type="button" className="btn" onClick={() => download(new Blob(['\ufeff' + toCsv(list)], { type: 'text/csv' }), 'smash-speed.csv')}>Download as a spreadsheet</button>
          {!asking && <button type="button" className="btn-text" onClick={() => setAsking(true)}>Delete everything</button>}</div>
        {asking && <div role="alert" className="panel mt-4"><p className="font-semibold">Delete all {results.length} saved {results.length === 1 ? 'smash' : 'smashes'}? This can’t be undone.</p><div className="mt-4 flex flex-wrap gap-3"><button type="button" className="btn bg-coral! text-night!" onClick={() => { wipe(); setAsking(false); }}>Delete everything</button><button type="button" className="btn" autoFocus onClick={() => setAsking(false)}>Keep them</button></div></div>}
      </section>
    </>
  );
}

function Row({ r, units, best }: { r: SmashResult; units: Units; best: boolean }) {
  const s = shown(r, units), [open, setOpen] = useState(''), u = unitLabel(units);
  const label = `${vague(r) ? `${s.low}–${s.high}` : s.mid} ${u}, ${day(r.at, true)}`;
  return (
    <li className="panel">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="min-w-36"><p className="score text-5xl">{vague(r) ? `${s.low}–${s.high}` : s.mid} <span className="text-xl">{u}</span></p>{best && <p className="mt-1 font-semibold text-lime">Personal best</p>}</div>
        <div className="flex-1 basis-52"><p>{s.low} to {s.high}, {day(r.at, true)}</p><p className="mt-1 text-[.95rem]"><Confidence level={r.confidence} /></p></div>
        <div className="flex gap-4"><button type="button" className="btn-text" aria-expanded={open === 'share'} aria-label={`Share ${label}`} onClick={() => setOpen(open === 'share' ? '' : 'share')}>Share</button><button type="button" className="btn-text" aria-label={`Delete ${label}`} onClick={() => setOpen('delete')}>Delete</button></div>
      </div>
      {open === 'share' && <div className="mt-5"><ShareCard result={r} /></div>}
      {open === 'delete' && <div role="alert" className="mt-4 flex flex-wrap items-center gap-3"><p>Delete this smash?</p><button type="button" className="btn bg-coral! text-night!" onClick={() => deleteResult(r.id)}>Delete</button><button type="button" className="btn" autoFocus onClick={() => setOpen('')}>Keep it</button></div>}
    </li>
  );
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
function Sessions({ days, units }: { days: ReturnType<typeof sessions>; units: Units }) {
  const [a, setA] = useState(''), [b, setB] = useState('');
  const now = days.find((d) => d.day === a) ?? days[0], old = days.find((d) => d.day === b) ?? days.find((d) => d.day !== now.day);
  const as = (d: typeof now) => ({ kmh: d.average, low: d.low, high: d.high });
  const card = (d: typeof now, label: string, set: (v: string) => void) => {
    const s = shown(as(d), units), noise = measuringNoise(d.results);
    return <div className="panel"><label className="font-medium">{label}<select className="field mt-2" value={d.day} onChange={(e) => set(e.target.value)}>{days.map((x) => <option key={x.day} value={x.day}>{day(x.results[0].at, true)}</option>)}</select></label>
      <p className="score mt-5 text-6xl">{s.mid} <span className="text-2xl">{unitLabel(units)}</span></p><p className="text-mist">average of {d.results.length} {d.results.length === 1 ? 'smash' : 'smashes'}, best {shown(d.best, units).mid}</p>
      <p className="mt-3">{d.consistency === null ? 'Save 3 or more in a session to see how steady you are.' : d.consistency <= noise * 1.2 ? `Very steady. Your speeds varied by ${pct(d.consistency)}, which is no more than the measuring error.` : `Your speeds varied by ${pct(d.consistency)}. About ${pct(noise)} of that size could be measuring error.`}</p></div>;
  };
  const v = old && compare(as(now), as(old));
  return (
    <section className="mt-14"><h2 className="text-4xl">Compare sessions</h2>
      {old ? <><p className="mt-3 max-w-2xl text-lg">{v === 'faster' ? `Your ${day(now.results[0].at)} session was clearly faster.` : v === 'slower' ? `Your ${day(old.results[0].at)} session was clearly faster.` : 'These two are too close to call. The gap is within the measuring error.'}</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">{card(now, 'Session', setA)}{card(old, 'Compared with', setB)}</div></>
        : <><p className="mt-3 max-w-2xl text-mist">Test on another day and you can compare the two here.</p><div className="mt-5 max-w-xl">{card(now, 'Session', setA)}</div></>}
    </section>
  );
}
