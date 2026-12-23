'use client';
import { useEffect, useRef, useState } from 'react';
import { DESIGNS, download, drawCard, toBlob } from '@/lib/card';
import { useStore } from '@/lib/store';
import type { SmashResult } from '@/lib/types';

/** Pick a design, then share or save the picture. */
export function ShareCard({ result }: { result: SmashResult }) {
  const { units } = useStore();
  const canvas = useRef<HTMLCanvasElement>(null), blob = useRef<Blob | null>(null);
  const [id, setId] = useState('classic'), [say, setSay] = useState(''), [canShare, setCanShare] = useState(false);
  const design = DESIGNS.find((d) => d.id === id)!;

  useEffect(() => {
    let live = true;
    blob.current = null;
    document.fonts.ready.then(async () => {
      if (!live || !canvas.current) return;
      drawCard(canvas.current, result, units, design);
      // Made ahead of time: phones only allow sharing straight after a tap.
      const b = await toBlob(canvas.current).catch(() => null);
      if (!live || !b) return;
      blob.current = b;
      setCanShare(!!navigator.canShare?.({ files: [new File([b], 'smash-speed.png', { type: 'image/png' })] }));
    });
    return () => { live = false; };
  }, [result, design, units]);

  const share = async () => {
    if (!blob.current) return;
    try { await navigator.share({ files: [new File([blob.current], 'smash-speed.png', { type: 'image/png' })] }); } catch (e) { if ((e as Error).name !== 'AbortError') setSay('Sharing didn’t open. Save the picture instead.'); }
  };
  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,17rem)_1fr]">
      <canvas ref={canvas} role="img" aria-label={`Preview of the ${design.name} result card`} className="aspect-square w-full max-w-xs rounded-2xl" />
      <div className="grid content-start gap-4">
        <fieldset><legend className="mb-2 font-medium">Card design</legend>
          <div className="grid grid-cols-2 gap-2">{DESIGNS.map((d) => <label key={d.id} className="choice"><input type="radio" name={`card-${result.id}`} checked={id === d.id} onChange={() => setId(d.id)} /><span>{d.name}</span></label>)}</div>
        </fieldset>
        <div className="flex flex-wrap gap-3">
            {canShare && <button type="button" className="btn btn-go" onClick={share}>Share</button>}
            <button type="button" className={`btn ${canShare ? '' : 'btn-go'}`} onClick={() => { if (blob.current) { download(blob.current, 'smash-speed.png'); setSay('Picture saved.'); } }}>Save picture</button>
          </div>
        <p role="status" className="text-mist">{say}</p>
      </div>
    </div>
  );
}
