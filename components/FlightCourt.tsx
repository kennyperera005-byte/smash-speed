'use client';
// A real drag calculation, drawn to scale in perspective. Each dot is where one video frame
// would catch the shuttle.
import { useMemo, useState } from 'react';
import { advance, aim, speed, SHUTTLES } from '@/engine/physics.js';
import { project, COURT } from '@/engine/court.js';
import { Player } from './Player';

type V3 = [number, number, number];
const { length: X, width: Y, net: N, service: S } = COURT, L = SHUTTLES.feather.L;
const HIT = [1.6, 2.85], LAND = 12.6, LANE = 3.05;

function view(eye: V3, target: V3, f: number, W: number, H: number) {
  const unit = (a: number[]) => a.map((v) => v / Math.hypot(...a));
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const z = unit(target.map((v, i) => v - eye[i])), x = unit(cross(z, [0, 0, 1])), y = cross(z, x);
  const [a, b, c] = [x, y, z].map((r) => [...r, -(r[0] * eye[0] + r[1] * eye[1] + r[2] * eye[2])]);
  return [a.map((v, i) => f * W * v + (W / 2) * c[i]), b.map((v, i) => f * W * v + (H / 2) * c[i]), c];
}

function Scene({ kmh, fps, small }: { kmh: number; fps: number; small: boolean }) {
  const [W, H] = small ? [600, 440] : [1200, 470];
  const { cam, path, dots, net, end, t } = useMemo(() => {
    const cam = small ? view([4.4, -13.2, 6], [6.55, 2.6, 1.25], 0.99, W, H) : view([3.9, -12.6, 5], [6.5, 2.6, 1.4], 0.96, W, H);
    const v = kmh / 3.6, a = aim(v, HIT[1], LAND - HIT[0], L);
    let s = [HIT[0], HIT[1], v * Math.cos(a), v * Math.sin(a)], t = 0, net = s, crossed = false;
    const path = [s], dots: { t: number; s: number[] }[] = [];
    for (let k = 0; s[1] > 0 && k < 3840; k++) {
      if (k % (960 / fps) === 0) dots.push({ t, s });
      if (!crossed && s[0] >= N) { net = s; crossed = true; }
      s = advance(s, 1 / 960, L); t += 1 / 960; path.push(s);
    }
    return { cam, path, dots, net, end: s, t };
  }, [kmh, fps, small, W, H]);
  const at = (x: number, y: number, z: number) => project(cam, [x, y, z]) as number[];
  const px = (s: number[]) => at(s[0], LANE, Math.max(0, s[1]));
  const f = (n: number) => n.toFixed(1);
  const pts = (ps: number[][]) => ps.map((p) => `${f(p[0])},${f(p[1])}`).join(' ');
  const line = (a: V3, b: V3, w = small ? 1.5 : 2, o = 0.6) => { const [p, q] = [at(...a), at(...b)]; return <line key={[...a, ...b].join()} x1={f(p[0])} y1={f(p[1])} x2={f(q[0])} y2={f(q[1])} stroke="#F2F6F4" strokeWidth={w} opacity={o} />; };
  const slow = 1.4 / t;
  const label = (s: number[], text: number, note: string, dx: number, dy: number, anchor: 'start' | 'middle', when: number) => {
    const p = px(s), big = small ? 40 : 46;
    return <g key={note} className="dot-in" style={{ animationDelay: `${when * slow}s` }} textAnchor={anchor} stroke="#0E2A25" strokeWidth="6" strokeLinejoin="round" paintOrder="stroke"><text x={f(p[0] + dx)} y={f(p[1] + dy)} fontSize={big} fill="#F2F6F4" className="score">{Math.round(text)}</text><text x={f(p[0] + dx)} y={f(p[1] + dy + (small ? 21 : 20))} fontSize={small ? 18 : 16} fill="#C7D3DC">{note}</text></g>;
  };
  const foot = at(1.18, LANE, 0), top = at(1.18, LANE, 1), scale = (foot[1] - top[1]) / 100;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={`A ${kmh} km/h smash drawn to scale. The shuttle slows to about ${Math.round(speed(net) * 3.6)} km/h at the net and ${Math.round(speed(end) * 3.6)} as it lands.`}>
      <polygon points={pts([[-0.7, -0.7], [X + 0.7, -0.7], [X + 0.7, Y + 0.9], [-0.7, Y + 0.9]].map(([x, y]) => at(x, y, 0)))} fill="#12382F" />
      {[0, 0.46, 5.64, Y].map((y) => line([0, y, 0], [X, y, 0]))}
      {[0, 0.76, N - S, N + S, X - 0.76, X].map((x) => line([x, 0, 0], [x, Y, 0]))}
      {line([0, Y / 2, 0], [N - S, Y / 2, 0])}{line([N + S, Y / 2, 0], [X, Y / 2, 0])}
      <polygon points={pts([at(N, 0, 0.79), at(N, 0, 1.55), at(N, Y, 1.55), at(N, Y, 0.79)])} fill="#F2F6F4" opacity=".15" />
      {line([N, 0, 1.55], [N, Y, 1.55], 3, 1)}{line([N, 0, 0], [N, 0, 1.55], 3, 1)}{line([N, Y, 0], [N, Y, 1.55], 3, 1)}
      <g transform={`translate(${f(foot[0])} ${f(foot[1])}) scale(${scale.toFixed(3)})`}><Player /></g>
      <polyline points={pts(path.filter((_, i) => i % 6 === 0).map(px))} fill="none" stroke="#D6FF3F" strokeWidth="1.500" opacity=".5" />
      <g key={`${kmh}-${fps}`}>
        {dots.map((d) => { const p = px(d.s); return <circle key={d.t} className="dot-in" style={{ animationDelay: `${(d.t * slow).toFixed(3)}s` }} cx={f(p[0])} cy={f(p[1])} r={small ? 3.6 : 4.6} fill="#D6FF3F" />; })}
        {label(path[0], kmh, 'km/h at the racket', small ? -8 : 20, small ? -34 : -36, 'start', 0)}
        {label(net, speed(net) * 3.6, 'over the net', 16, small ? -38 : -34, 'start', net === path[0] ? 0 : t * 0.35)}
        {label(end, speed(end) * 3.6, 'as it lands', small ? -14 : 0, small ? 42 : 48, 'middle', t)}
      </g>
    </svg>
  );
}

export function FlightCourt({ rates = false }: { rates?: boolean }) {
  const [kmh, setKmh] = useState(250), [fps, setFps] = useState(240);
  const v = kmh / 3.6, first = L * Math.log(1 + v / fps / L);
  return (
    <div>
      <div className="sm:hidden"><Scene kmh={kmh} fps={fps} small /></div>
      <div className="hidden sm:block"><Scene kmh={kmh} fps={fps} small={false} /></div>
      <div className={`mt-4 grid items-center gap-x-10 gap-y-3 ${rates ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
        <label className="font-medium">Smash at {kmh} km/h<input type="range" min={80} max={500} step={10} value={kmh} onChange={(e) => setKmh(Number(e.target.value))} aria-valuetext={`${kmh} km/h`} /></label>
        {rates && <fieldset><legend className="mb-2 font-medium">Camera, frames a second</legend><div className="grid grid-cols-4 gap-2">{[30, 60, 120, 240].map((n) => <label key={n} className="choice"><input type="radio" name="fps" checked={fps === n} onChange={() => setFps(n)} /><span>{n}</span></label>)}</div></fieldset>}
        <p className="text-mist">{rates ? `Each dot is one video frame. At ${fps} a second, this shuttle travels ${first < 1 ? `${Math.round(first * 100)} cm` : `${first.toFixed(1)} metres`} before the second one.` : 'Slide to change the smash. A shuttle loses half its speed about every 3 metres, so the first moments matter most.'}</p>
      </div>
    </div>
  );
}
