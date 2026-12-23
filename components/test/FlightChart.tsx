'use client';
import { useState } from 'react';
import type { CurvePoint, Estimate } from '@/lib/measure';
import { inUnits, unitLabel } from '@/lib/stats';
import type { Units } from '@/lib/types';
import { useWidth } from '@/lib/useWidth';

/** Speed against distance from the racket, with the likely range. */
export function FlightChart({ r, units }: { r: Estimate; units: Units }) {
  const [box, W] = useWidth(), [tip, setTip] = useState<CurvePoint | null>(null);
  const small = W < 560, H = small ? 300 : 340, L = 40, R = 10, T = 12, B = 46, u = unitLabel(units);
  const val = (k: number) => inUnits(k, units);
  const xMax = r.curve[r.curve.length - 1].d, yMax = Math.ceil((Math.max(val(r.curve[0].high), ...r.steps.map((s) => val(s.kmh))) + 8) / 50) * 50;
  const x = (d: number) => L + (d / xMax) * (W - L - R), y = (k: number) => H - B - (k / yMax) * (H - T - B);
  const stepY = yMax > 250 ? 100 : 50, stepX = xMax > (small ? 3.5 : 5) ? 2 : xMax > 2 ? 1 : 0.5;
  const ticks = (max: number, s: number) => Array.from({ length: Math.floor(max / s + 1e-6) + 1 }, (_, i) => i * s);
  const band = [...r.curve.map((c) => `${x(c.d)},${y(val(c.high))}`), ...[...r.curve].reverse().map((c) => `${x(c.d)},${y(val(c.low))}`)].join(' ');
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-[.95rem] text-mist">
        <li className="flex items-center gap-2"><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="#F2F6F4" /></svg>Measured between two marks</li>
        <li className="flex items-center gap-2"><svg width="22" height="14" aria-hidden="true"><path d="M0 7h22" stroke="#D6FF3F" strokeWidth="2" /></svg>Fitted flight</li>
        <li className="flex items-center gap-2"><svg width="22" height="14" aria-hidden="true"><path d="M0 0h22v14H0z" fill="#D6FF3F" opacity=".3" /></svg>Likely range</li>
      </ul>
      <div ref={box} className="relative">
        <svg width={W} height={H} role="img" aria-label={`Speed falls from about ${Math.round(val(r.kmh))} ${u} at the racket to about ${Math.round(val(r.lastFrame.mid))} after ${xMax.toFixed(1)} metres. The numbers are in the table below.`} className="block touch-pan-y"
          onPointerMove={(e) => { const px = e.clientX - e.currentTarget.getBoundingClientRect().left; setTip(r.curve.reduce((a, q) => (Math.abs(x(q.d) - px) < Math.abs(x(a.d) - px) ? q : a))); }} onPointerLeave={() => setTip(null)}>
          <g fontSize="14" fill="#A9B7C6">
            {ticks(yMax, stepY).map((k) => <g key={k}><line x1={L} x2={W - R} y1={y(k)} y2={y(k)} stroke="#2C3A4C" /><text x={L - 8} y={y(k) + 5} textAnchor="end">{k}</text></g>)}
            {ticks(xMax, stepX).map((d) => <text key={d} x={x(d)} y={H - B + 21} textAnchor={d ? 'middle' : 'start'}>{d} m</text>)}
            <text x={W - R} y={H - 5} textAnchor="end">Distance from the racket</text>
          </g>
          <polygon points={band} fill="#D6FF3F" opacity=".2" />
          <polyline points={r.curve.map((c) => `${x(c.d)},${y(val(c.mid))}`).join(' ')} fill="none" stroke="#D6FF3F" strokeWidth="2" />
          {r.steps.map((s) => <circle key={s.d} cx={x(s.d)} cy={y(val(s.kmh))} r="4.5" fill="#F2F6F4" stroke="#141C27" strokeWidth="2" />)}
          {tip && <line x1={x(tip.d)} x2={x(tip.d)} y1={T} y2={H - B} stroke="#F2F6F4" />}
        </svg>
        {tip && <p className="pointer-events-none absolute top-0 rounded-xl bg-raised px-3 py-2 text-sm whitespace-nowrap" style={{ left: Math.max(0, Math.min(W - 210, x(tip.d) - 105)) }}>{tip.d.toFixed(1)} m: {Math.round(val(tip.mid))} {u} ({Math.round(val(tip.low))}–{Math.round(val(tip.high))})</p>}
      </div>
      <details className="mt-3"><summary className="link inline-block py-2">See the numbers</summary>
        <table className="mt-2 w-full max-w-lg text-left tabular-nums"><thead><tr className="border-b border-line text-mist">{['From the racket', 'Speed', 'Likely range'].map((t) => <th key={t} scope="col" className="py-2 pr-4 font-medium">{t}</th>)}</tr></thead>
          <tbody>{r.curve.filter((_, i) => i % 5 === 0).map((c) => <tr key={c.d} className="border-b border-line"><td className="py-2 pr-4">{c.d.toFixed(1)} m</td><td className="pr-4">{Math.round(val(c.mid))} {u}</td><td>{Math.round(val(c.low))}–{Math.round(val(c.high))}</td></tr>)}</tbody></table>
      </details>
    </div>
  );
}
