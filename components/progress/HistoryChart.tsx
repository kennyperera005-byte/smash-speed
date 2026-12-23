'use client';
import { useState } from 'react';
import { inUnits, personalBest, shown, unitLabel } from '@/lib/stats';
import type { SmashResult, Units } from '@/lib/types';
import { useWidth } from '@/lib/useWidth';

export const day = (at: string, long = false) => new Date(at).toLocaleDateString('en-GB', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short' });

/** One dot a smash, oldest on the left. The bar through each dot is its likely range. */
export function HistoryChart({ results, units }: { results: SmashResult[]; units: Units }) {
  const [box, W] = useWidth(), [on, setOn] = useState<number | null>(null);
  const rs = [...results].sort((a, b) => a.at.localeCompare(b.at)).slice(-40), best = personalBest(results), u = unitLabel(units);
  const H = 280, L = 42, R = 14, T = 30, B = 34, v = (k: number) => inUnits(k, units);
  const top = Math.ceil((v(Math.max(...rs.map((r) => r.high))) + 5) / 50) * 50, bottom = Math.max(0, Math.floor((v(Math.min(...rs.map((r) => r.low))) - 5) / 50) * 50);
  const gap = (W - L - R) / rs.length, x = (i: number) => L + gap * (i + 0.5), y = (k: number) => H - B - ((k - bottom) / (top - bottom)) * (H - T - B);
  const step = top - bottom > 250 ? 100 : 50, ticks = Array.from({ length: Math.floor((top - bottom) / step) + 1 }, (_, i) => bottom + i * step);
  const tip = on === null ? null : rs[on], s = tip && shown(tip, units);
  return (
    <div>
      <p className="mb-2 text-[.95rem] text-mist">Each dot is a smash, and the bar through it is the likely range. {results.length > rs.length ? `Your latest ${rs.length} are shown.` : ''}</p>
      <div ref={box} className="relative">
        <svg width={W} height={H} className="block touch-pan-y" role="img" aria-label={`Your last ${rs.length} smashes in ${u}. The full list is below.`} onPointerLeave={() => setOn(null)}
          onPointerMove={(e) => setOn(Math.max(0, Math.min(rs.length - 1, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / gap))))}>
          {ticks.map((k) => <g key={k}><line x1={L} x2={W - R} y1={y(k)} y2={y(k)} stroke="#2C3A4C" /><text x={L - 8} y={y(k) + 5} textAnchor="end" fontSize="14" fill="#A9B7C6">{k}</text></g>)}
          {rs.map((r, i) => { const top1 = r.id === best?.id; return <g key={r.id} opacity={on === null || on === i ? 1 : 0.5}><line x1={x(i)} x2={x(i)} y1={y(v(r.high))} y2={y(v(r.low))} stroke={top1 ? '#D6FF3F' : '#7A8CA3'} strokeWidth={Math.min(8, gap * 0.4)} strokeLinecap="round" opacity=".55" /><circle cx={x(i)} cy={y(v(r.kmh))} r={Math.min(6, Math.max(4, gap * 0.35))} fill={top1 ? '#D6FF3F' : '#F2F6F4'} stroke="#141C27" strokeWidth="2" />{top1 && <text x={Math.max(L + 18, Math.min(W - 20, x(i)))} y={y(v(r.high)) - 12} textAnchor="middle" fontSize="14" fontWeight="600" fill="#F2F6F4">Best</text>}</g>; })}
          <text x={L} y={H - 8} fontSize="14" fill="#A9B7C6">{day(rs[0].at)}</text>{rs.length > 1 && <text x={W - R} y={H - 8} textAnchor="end" fontSize="14" fill="#A9B7C6">{day(rs[rs.length - 1].at)}</text>}
        </svg>
        {tip && s && <p className="pointer-events-none absolute top-0 rounded-xl bg-raised px-3 py-2 text-sm whitespace-nowrap" style={{ left: Math.max(0, Math.min(W - 215, x(on!) - 105)) }}>{day(tip.at)}: {s.mid} {u} ({s.low}–{s.high})</p>}
      </div>
    </div>
  );
}
