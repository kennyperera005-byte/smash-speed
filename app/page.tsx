import Link from 'next/link';
import { FlightCourt } from '@/components/FlightCourt';
import { YourGame } from '@/components/YourGame';
import { Player, Shuttle } from '@/components/Player';

const STEPS = [
  ['Film a smash', 'Slow motion, from the side of the court, phone kept still.', <g key="a"><rect x="-62" y="-190" width="104" height="180" rx="16" fill="#0B1017" stroke="#F2F6F4" strokeWidth="6" /><rect x="-50" y="-172" width="80" height="128" rx="6" fill="#12382F" /><g transform="translate(-14 -48) scale(.4)"><Player /></g><circle cx="-10" cy="-27" r="9" fill="#D6FF3F" /></g>],
  ['Tap the shuttle', 'Mark the hit and two frames after it. We follow it from there.', <g key="b"><Shuttle x={-40} y={-130} r={25} s={3.2} /><circle cx="-34" cy="-128" r="62" fill="none" stroke="#D6FF3F" strokeWidth="6" />{[0, 1, 2].map((i) => <circle key={i} cx={52 + i * 23} cy={-92 + i * 13} r="7" fill="#F2F6F4" />)}</g>],
  ['See your speed', 'You get a speed and an honest range, then save it and beat it.', <g key="c">{[52, 84, 72, 118, 150].map((h, i) => <rect key={i} x={-90 + i * 40} y={-20 - h} width="26" height={h} rx="7" fill={i === 4 ? '#D6FF3F' : '#5B6D83'} />)}</g>],
] as const;

export default function Home() {
  return (
    <>
      <section className="wrap pt-6 md:pt-10">
        <div className="grid items-end gap-x-12 gap-y-5 md:grid-cols-[1.35fr_1fr]">
          <h1 className="text-[clamp(3.6rem,12vw,7rem)]">Discover your power. Track your progress.</h1>
          <div className="md:pb-3">
            <p className="max-w-md text-lg">Film your badminton smash on a phone and find out how fast it is. Free, with no sign-up.</p>
            <div className="mt-5 flex flex-wrap gap-3"><Link href="/test" className="btn btn-go text-lg">Test my smash</Link><Link href="/test?practice" className="btn">Try a practice smash</Link></div>
          </div>
        </div>
      </section>
      <YourGame />
      <section className="wrap mt-4 md:mt-10" aria-label="How a smash slows down"><FlightCourt /></section>
      <section className="wrap mt-20">
        <h2 className="text-5xl md:text-6xl">Three steps to your speed</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map(([t, d, art]) => <li key={t} className="grid grid-cols-[7rem_1fr] items-center gap-5 md:block"><svg viewBox="-110 -200 230 200" className="h-28 w-full md:mb-5 md:h-44 md:w-auto" aria-hidden="true">{art}</svg><div><h3 className="text-xl">{t}</h3><p className="mt-1 text-mist">{d}</p></div></li>)}
        </ol>
      </section>
      <section className="mt-20 bg-court py-14">
        <div className="wrap grid gap-8 md:grid-cols-2">
          <div><h2 className="text-5xl">Your video stays with you</h2><p className="mt-4 max-w-lg text-lg">Everything happens on your phone or computer. The video is never uploaded, and your saved speeds live in this browser.</p><Link href="/privacy" className="link mt-3 inline-block py-1">How privacy works</Link></div>
          <div><h2 className="text-5xl">We show our doubts</h2><p className="mt-4 max-w-lg text-lg">Every speed comes with the range it probably sits in. It’s been tested on simulated smashes and still needs checking against a real radar gun.</p><Link href="/guide#method" className="link mt-3 inline-block py-1">How it works</Link></div>
        </div>
      </section>
    </>
  );
}
