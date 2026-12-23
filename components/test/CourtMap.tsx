'use client';
import { COURT, COURT_POINTS } from '@/engine/court.js';
import type { Point } from '@/lib/measure';
import { LINES } from './lines';
import { pointName } from './useSmashTest';

const { length: X, width: Y, net: N } = COURT;

/** The court from above. The edge nearest the camera is at the bottom. */
export function CourtMap({ set, point, onPoint, player, landing }: { set: Record<string, Point>; point: string | null; onPoint?: (id: string) => void; player?: [number, number] | null; landing?: [number, number] | null }) {
  const hold = (p: [number, number]) => [Math.max(-1.2, Math.min(X + 1.2, p[0])), Math.max(-1, Math.min(Y + 1, p[1]))];
  return (
    <svg viewBox="-1.5 -1.3 16.4 9.3" className="w-full rounded-2xl bg-court" role="group" aria-label="Court map">
      {LINES.map((l) => <line key={l.join()} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} stroke="#F2F6F4" strokeWidth=".05" opacity=".75" />)}
      <line x1={N} y1={-0.25} x2={N} y2={Y + 0.25} stroke="#F2F6F4" strokeWidth=".13" />
      <text x={X / 2} y={7.65} textAnchor="middle" fontSize=".56" fill="#F2F6F4">Side nearest your camera</text>
      {player && landing && <line x1={hold(player)[0]} y1={hold(player)[1]} x2={hold(landing)[0]} y2={hold(landing)[1]} stroke="#D6FF3F" strokeWidth=".1" strokeDasharray=".05 .28" strokeLinecap="round" />}
      {(COURT_POINTS as { id: string; x: number; y: number; z: number }[]).map((p) => {
        const y = p.z ? p.y + (p.y ? 0.62 : -0.62) : p.y, on = p.id === point, done = !!set[p.id];
        const dot = <><circle cx={p.x} cy={y} r=".52" fill="transparent" />{on && <circle cx={p.x} cy={y} r=".46" fill="none" stroke="#D6FF3F" strokeWidth=".1" />}<circle cx={p.x} cy={y} r=".22" fill={on ? '#D6FF3F' : done ? '#F2F6F4' : '#12382F'} stroke={on ? '#D6FF3F' : '#F2F6F4'} strokeWidth=".07" /></>;
        return onPoint ? <g key={p.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`Mark ${pointName(p.id)}${done ? ', done' : ''}`} className="cursor-pointer" onClick={() => onPoint(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPoint(p.id); } }}>{dot}</g> : <g key={p.id}>{dot}</g>;
      })}
      {player && <g><circle cx={hold(player)[0]} cy={hold(player)[1]} r=".34" fill="#D6FF3F" /><text x={hold(player)[0]} y={hold(player)[1] - 0.55} textAnchor="middle" fontSize=".6" fontWeight="600" fill="#F2F6F4" stroke="#12382F" strokeWidth=".2" paintOrder="stroke">Player</text></g>}
      {landing && <g><circle cx={hold(landing)[0]} cy={hold(landing)[1]} r=".2" fill="#D6FF3F" /><text x={hold(landing)[0]} y={hold(landing)[1] - 0.45} textAnchor="middle" fontSize=".6" fontWeight="600" fill="#F2F6F4" stroke="#12382F" strokeWidth=".2" paintOrder="stroke">Landed</text></g>}
    </svg>
  );
}
