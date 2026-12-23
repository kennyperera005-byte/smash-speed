'use client';
import { useEffect, useRef, useState } from 'react';

/** The width of an element, so charts are drawn at their real size and text stays readable. */
export function useWidth(first = 340) {
  const ref = useRef<HTMLDivElement>(null), [w, set] = useState(first);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => set(Math.max(260, Math.round(e.contentRect.width))));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}
