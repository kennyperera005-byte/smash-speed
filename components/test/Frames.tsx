'use client';
import { useEffect, useRef, useState } from 'react';
import { Stage } from '@/lib/stage.js';

export type Draw = (g: CanvasRenderingContext2D, at: (p: { u: number; v: number }) => [number, number], dpr: number, index: number) => void;
interface Props { clip: any; label: string; index: number; onIndex: (i: number) => void; onMark: (u: number, v: number, i: number) => void; draw: Draw; disabled?: boolean }

/** One frame of the clip that you can step through, zoom and tap. */
export function Frames({ clip, label, index, onIndex, onMark, draw, disabled }: Props) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<any>(null);
  const last = useRef({ onIndex, onMark, draw });
  last.current = { onIndex, onMark, draw };
  const max = clip.count - 1;
  const go = (i: number) => last.current.onIndex(Math.min(max, Math.max(0, i)));

  useEffect(() => {
    const s: any = new Stage(root.current!, {
      label,
      onMark: (u: number, v: number) => last.current.onMark(u, v, s.index),
      onStep: (d: number) => go(s.index + d),
      draw: (...a: Parameters<Draw>) => last.current.draw(...a),
    });
    s.setClip(clip);
    stage.current = s;
    return () => { s.destroy(); stage.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip]);
  useEffect(() => { stage.current?.show(index); }, [index, clip]);
  useEffect(() => { if (stage.current) { stage.current.enabled = !disabled; stage.current.render(); } });

  // Hold a button to keep stepping.
  const hold = useRef<{ t?: ReturnType<typeof setTimeout>; i: number; held?: boolean }>({ i: 0 });
  const [, tick] = useState(0);
  const stop = () => { clearTimeout(hold.current.t); hold.current.t = undefined; tick((n) => n + 1); };
  const start = (d: number) => { hold.current.i = index; hold.current.held = false; const step = (wait: number) => { hold.current.t = setTimeout(() => { hold.current.held = true; hold.current.i = Math.min(max, Math.max(0, hold.current.i + d)); go(hold.current.i); step(110); }, wait); }; step(450); };
  useEffect(() => () => clearTimeout(hold.current.t), []);
  const button = (d: number, text: string) => <button type="button" className="btn px-4!" onClick={() => { if (hold.current.held) hold.current.held = false; else go(index + d); }} onPointerDown={() => start(d)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}>{text}</button>;

  return (
    <div>
      <div ref={root} className="stage" />
      <div className="mt-3 grid grid-cols-2 items-center gap-x-3 gap-y-1 sm:grid-cols-[auto_1fr_auto]">
        <input type="range" className="col-span-2 sm:order-2 sm:col-span-1" min={0} max={max} value={index} onChange={(e) => go(Number(e.target.value))} aria-label="Move through the clip" aria-valuetext={`Frame ${index + 1} of ${max + 1}`} />
        <div className="grid sm:order-1">{button(-1, 'Back a frame')}</div>
        <div className="grid sm:order-3">{button(1, 'Next frame')}</div>
      </div>
      <p className="mt-2 text-sm text-mist tabular-nums">Frame {index + 1} of {max + 1}. Press and drag on the picture to aim with the magnifier.</p>
    </div>
  );
}

export function ring(g: CanvasRenderingContext2D, [x, y]: [number, number], r: number, colour: string, dpr: number, fill = false) {
  g.beginPath(); g.arc(x, y, r * dpr, 0, 7);
  if (fill) { g.fillStyle = colour; g.fill(); }
  g.lineWidth = 4.5 * dpr; g.strokeStyle = '#0B1017'; g.stroke();
  g.lineWidth = 2.5 * dpr; g.strokeStyle = colour; g.stroke();
}
