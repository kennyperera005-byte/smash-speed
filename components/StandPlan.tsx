import { COURT } from '@/engine/court.js';
import { LINES } from './test/lines';

const { width: Y, net: N } = COURT, k = 44;
const P = (x: number, y: number) => [105 + x * k, 30 + y * k] as const;

/** Where to stand, seen from above. */
export function StandPlan() {
  const seg = ([a, b, c, d]: number[], p = {}) => { const [m, n] = [P(a, b), P(c, d)]; return <line key={[a, b, c, d].join()} x1={m[0]} y1={m[1]} x2={n[0]} y2={n[1]} stroke="#F2F6F4" strokeWidth="1.5" opacity=".6" {...p} />; };
  const say = (x: number, y: number, t: string, anchor: 'start' | 'middle' = 'middle') => <text x={P(x, y)[0]} y={P(x, y)[1]} textAnchor={anchor} fontSize="23" fontWeight="600" fill="#F2F6F4">{t}</text>;
  const eye = P(5.2, 8.35);
  return (
    <svg viewBox="0 0 800 440" className="h-auto w-full rounded-2xl bg-court" role="img" aria-label="A court seen from above. The phone is beside the court, level with the space between the smasher and the net, looking across the shot.">
      <polygon points={[eye, P(0.2, 0), P(11.6, 0)].map((p) => p.join()).join(' ')} fill="#F2F6F4" opacity=".1" />
      {LINES.map((l) => seg(l))}
      {seg([N, -0.2, N, Y + 0.2], { strokeWidth: 4, opacity: 1 })}
      {seg([1.6, 2.4, 10.4, 3.7], { stroke: '#D6FF3F', strokeWidth: 4, opacity: 1, strokeDasharray: '1 10', strokeLinecap: 'round' })}
      <circle cx={P(1.6, 2.4)[0]} cy={P(1.6, 2.4)[1]} r="10" fill="#D6FF3F" /><circle cx={P(10.4, 3.7)[0]} cy={P(10.4, 3.7)[1]} r="6" fill="#D6FF3F" />
      <rect x={eye[0] - 15} y={eye[1] - 8} width="30" height="16" rx="4" fill="#F2F6F4" />
      {say(1.75, 1.75, 'Smasher')}{say(10.4, 4.6, 'Lands')}{say(5.75, 8.55, 'Your phone', 'start')}{say(N + 0.2, -0.2, 'Net', 'start')}
    </svg>
  );
}
