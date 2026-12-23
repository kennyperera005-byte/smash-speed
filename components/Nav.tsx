'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const I = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const TABS = [
  ['/', 'Home', 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z'],
  ['/progress', 'My Progress', 'M4 19V5M4 19h16M8 15l4-5 3 3 5-7'],
  ['/test', 'Smash Test', 'M9 11.5 13 3l8 8-8.5 4M9 11.5l3.5 3.5M11 7.5l5.5 5.5M9 11.5l-3.2 1.7a3.3 3.3 0 1 0 5 5l1.7-3.2'],
  ['/challenges', 'Challenges', 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 14v4M8 20h8'],
  ['/guide', 'How to film', 'M4 8a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM15 11l5-3v8l-5-3'],
] as const;

export function Nav() {
  const path = usePathname();
  const on = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));
  return (
    <>
      <header className="sticky top-0 z-30 bg-night/95 no-print">
        <div className="wrap flex min-h-16 items-center justify-between gap-6">
          <Link href="/" className="score py-3 text-[1.7rem]">Smash Speed</Link>
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {TABS.map(([h, t]) => <li key={h} className={h === '/test' ? 'order-last ml-3' : ''}><Link href={h} aria-current={on(h) ? 'page' : undefined} className={h === '/test' ? 'btn btn-go min-h-11! py-2!' : `block rounded-xl px-4 py-2.5 font-medium ${on(h) ? 'bg-raised text-chalk' : 'text-mist hover:text-chalk'}`}>{t}</Link></li>)}
            </ul>
          </nav>
        </div>
      </header>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden no-print">
        <ul className="grid grid-cols-5">
          {TABS.map(([h, t, d]) => {
            const go = h === '/test';
            return <li key={h}><Link href={h} aria-current={on(h) ? 'page' : undefined} className={`flex h-[4.4rem] flex-col items-center justify-center gap-1 text-[.72rem] font-medium leading-tight ${on(h) ? 'text-lime' : 'text-mist'}`}><span className={go ? '-mt-7 grid size-14 place-items-center rounded-2xl bg-lime text-night shadow-[0_0_0_5px_var(--color-panel)]' : ''}><I d={d} /></span>{t}</Link></li>;
          })}
        </ul>
      </nav>
    </>
  );
}
