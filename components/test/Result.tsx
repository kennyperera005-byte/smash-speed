'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ShareCard } from '@/components/ShareCard';
import { BigSpeed, Confidence, RangeBar } from '@/components/Speed';
import { newlyEarned, type Award } from '@/lib/awards';
import { CONFIDENCE, confidenceOf } from '@/lib/measure';
import { compare, inUnits, personalBest, shown, tidy, unitLabel } from '@/lib/stats';
import { read, saveResult, storageFailed, useStore } from '@/lib/store';
import type { SmashResult } from '@/lib/types';
import { FlightChart } from './FlightChart';
import type { Marks, Outcome } from './useSmashTest';

const WHY: Record<string, [string, string]> = {
  marks: ['Shuttle marks', 'How exactly each mark sits on the shuttle. More frames help.'],
  scale: ['The scale', 'How exactly the picture turns into metres. More court points help.'],
  angle: ['Direction of the shot', 'Movement towards or away from the camera is hard to see. A side-on view and a clear landing spot help.'],
  timing: ['Picture read-out', 'Phones scan each picture line by line, so parts of it are a few milliseconds apart.'],
  drag: ['Air drag', 'Every shuttle slows a little differently, and we have to work back to the racket.'],
  contact: ['The hit itself', 'The hit happens between two frames. Slower slow motion helps.'],
};

export function Result({ out, m, onFix, onNew }: { out: Outcome; m: Marks; onFix: () => void; onNew: () => void }) {
  const { units, results } = useStore(), { r, notes } = out;
  const level = confidenceOf(r, notes);
  const result = useMemo<SmashResult>(() => ({ id: out.id, at: out.at, kmh: r.kmh, low: r.low, high: r.high, confidence: level, fps: out.fps, marks: out.marks, method: m.method, shuttle: m.shuttle, netKmh: r.atNet }), [out, r, level, m.method, m.shuttle]);
  const saved = results.some((x) => x.id === out.id);
  const [news, setNews] = useState<{ line: string; won: Award[] } | null>(null);
  const [sharing, setSharing] = useState(false);
  useEffect(() => { setNews(null); setSharing(false); }, [out.id]);

  const save = () => {
    const before = read().results, best = personalBest(before);
    saveResult(result);
    const verdict = best && compare(result, best);
    const b = best && shown(best, units);
    const line = storageFailed() ? 'This browser wouldn’t keep it, perhaps because of private browsing. Save the picture instead.'
      : !best ? 'Saved. That’s your first one, so it’s the mark to beat.'
      : verdict === 'faster' ? `New personal best, and clearly faster than your old ${b!.mid}.`
        : result.kmh > best.kmh ? `Your highest reading so far. It’s too close to your old ${b!.mid} to be sure it was faster.`
          : verdict === 'too-close' ? `Saved. That’s level with your best of ${b!.mid}, within the measuring error.` : `Saved. Your best is still ${b!.mid} ${unitLabel(units)}.`;
    setNews({ line, won: storageFailed() ? [] : newlyEarned(before, read().results) });
  };
  const t = (k: number) => tidy(k, r.low, r.high, units), u = unitLabel(units);
  // Clearing 200 clears 150 and 100 too, so only the highest is announced.
  const speeds = (news?.won ?? []).filter((a) => /^s\d/.test(a.id)), won = (news?.won ?? []).filter((a) => !speeds.includes(a) || a === speeds[speeds.length - 1]);
  const warns = notes.filter((n) => n.level === 'warn'), tips = notes.filter((n) => n.level !== 'warn');

  return (
    <div>
      <div className="rise">
        <BigSpeed r={r} units={units} />
        <div className="mt-3 max-w-2xl"><RangeBar r={r} units={units} /></div>
        <p className="mt-6"><Confidence level={level} /></p>
        <p className="mt-1 max-w-xl text-mist">{CONFIDENCE[level].means}</p>
      </div>
      {out.truth !== null && <p className="panel mt-6 max-w-2xl">This practice clip is computer-drawn, so its true speed is known: <strong>{Math.round(inUnits(out.truth, units))} {u}</strong>. {r.low <= out.truth && out.truth <= r.high ? 'It falls inside the range above.' : 'It falls outside the range above.'}</p>}
      {warns.map((n) => <p key={n.text} className="mt-5 max-w-2xl rounded-2xl bg-coral/15 p-5"><strong className="block text-coral">Check this</strong>{n.text}</p>)}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {out.truth !== null ? <button type="button" className="btn btn-go" onClick={onNew}>Test your own smash</button>
          : <button type="button" className="btn btn-go" onClick={save} disabled={saved}>{saved ? 'Saved' : 'Save to My Progress'}</button>}
        {out.truth === null && <button type="button" className="btn" aria-expanded={sharing} onClick={() => setSharing(!sharing)}>Share it</button>}
        <button type="button" className="btn" onClick={onFix}>Change my marks</button>
        {out.truth === null && <button type="button" className="btn-text" onClick={onNew}>Test another smash</button>}
      </div>
      <div role="status">
        {news && <div className="panel rise mt-5 max-w-2xl"><p className="text-lg font-semibold">{news.line}</p>
          {won.length > 0 && <><p className="mt-4">You earned</p><ul className="mt-2 flex flex-wrap gap-2">{won.map((a) => <li key={a.id} className="rounded-xl bg-lime px-3 py-1.5 font-semibold text-night">{a.name}</li>)}</ul></>}
          <Link href="/progress" className="link mt-3 inline-block py-1">See My Progress</Link></div>}
      </div>
      {sharing && <div className="panel mt-5 max-w-3xl"><ShareCard result={result} /></div>}

      <section className="mt-14"><h2 className="text-4xl">How sure is this?</h2>
        <p className="mt-3 max-w-2xl">We worked the answer out {r.runs} times, nudging every mark, distance and timing by as much as it could be wrong. 9 in 10 answers landed in the range you see. It uses {out.marks} shuttle marks at {Math.round(out.fps)} frames a second.</p>
        <p className="mt-3 max-w-2xl text-mist">This is an estimate. The method has been tested on simulated smashes, but it still needs checking against a real radar gun. <Link href="/guide#limits" className="link">What it can’t promise</Link></p>
        {tips.map((n) => <p key={n.text} className="mt-3 max-w-2xl">{n.text}</p>)}
      </section>

      <section className="mt-14"><h2 className="text-4xl">How it slowed down</h2>
        <dl className="mt-5 mb-7 grid max-w-3xl gap-5 sm:grid-cols-3">
          {([[`${r.lastFrame.d.toFixed(1)} m after the hit`, t(r.lastFrame.mid)], ...(r.atNet ? [['Crossing the net, about', t(r.atNet)]] : []), ['Average over your marks', t(r.average)]] as [string, number][]).map(([k, n]) => <div key={k} className="flex flex-col-reverse justify-end"><dt className="text-mist">{k}</dt><dd className="score text-4xl">{n} <span className="text-xl">{u}</span></dd></div>)}
        </dl>
        <div className="panel"><FlightChart r={r} units={units} /></div>
      </section>

      <section className="mt-14"><h2 className="text-4xl">What makes the range this wide</h2>
        <ul className="mt-5 grid max-w-3xl gap-5">{r.shares.map(({ id, share }) => <li key={id}><div className="flex justify-between gap-4"><strong className="font-semibold">{WHY[id][0]}</strong><span className="tabular-nums">{share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`}</span></div><div className="my-2 h-2 rounded-full bg-raised" aria-hidden="true"><i className="block h-full rounded-full bg-chalk" style={{ width: `${Math.max(1, share * 100)}%` }} /></div><p className="text-mist">{WHY[id][1]}</p></li>)}</ul>
      </section>
    </div>
  );
}
