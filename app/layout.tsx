import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Lexend } from 'next/font/google';
import './globals.css';
import { Nav } from '@/components/Nav';
import Link from 'next/link';

// Lexend was designed to be easy to read. Barlow Condensed gives the numbers a scoreboard look.
const lexend = Lexend({ subsets: ['latin'], variable: '--font-lexend' });
const barlow = Barlow_Condensed({ subsets: ['latin'], weight: ['800'], style: ['italic'], variable: '--font-barlow' });

export const metadata: Metadata = {
  title: { default: 'Smash Speed: discover your power, track your progress', template: '%s | Smash Speed' },
  description: 'Measure a badminton smash from your phone video, see how sure the answer is, and track your progress. Your video never leaves your device.',
  icons: `${process.env.NEXT_PUBLIC_BASE}/favicon.svg`,
};
export const viewport: Viewport = { themeColor: '#0B1017', viewportFit: 'cover' };

// The browser may only talk to this site, so a video could not be sent anywhere even by mistake.
const dev = process.env.NODE_ENV === 'development';
const csp = `default-src 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'${dev ? ' ws:' : ''}; object-src 'none'; base-uri 'self'; form-action 'none'`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${lexend.variable} ${barlow.variable}`}>
      <head><meta httpEquiv="Content-Security-Policy" content={csp} /></head>
      <body>
        <a href="#main" className="btn btn-go absolute -top-24 left-4 z-50 focus:top-4">Skip to content</a>
          <Nav />
          <main id="main" tabIndex={-1} className="outline-none">{children}</main>
          <footer className="wrap mt-20 pb-32 text-[.95rem] text-mist md:pb-10"><div className="flex flex-wrap justify-between gap-x-10 gap-y-4 border-t border-line pt-6">
            <p className="max-w-xl">Speeds are estimates from video. They have been tested on simulated smashes, not yet against a radar gun.</p>
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {[['/guide', 'How to film'], ['/guide#method', 'How it works'], ['/privacy', 'Privacy and terms']].map(([h, t]) => <li key={h}><Link className="inline-block py-1.5 underline-offset-4 hover:text-chalk hover:underline" href={h}>{t}</Link></li>)}
              <li><a className="inline-block py-1.5 underline-offset-4 hover:text-chalk hover:underline" href="https://ryanperera.blog">By Ryan Perera</a></li>
            </ul>
          </div></footer>
      </body>
    </html>
  );
}
