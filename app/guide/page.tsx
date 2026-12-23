import type { Metadata } from 'next';
import Link from 'next/link';
import { FlightCourt } from '@/components/FlightCourt';
import { StandPlan } from '@/components/StandPlan';
export const metadata: Metadata = { title: 'How to film and how it works', description: 'How to film a badminton smash so its speed can be measured, how the measuring works, and what it can’t promise.' };

const FILM = [
  ['Switch to slow motion', 'Use 240 frames a second if your phone has it, or 120. On an iPhone, choose Slo-mo in the Camera app, and check the rate under Record Slo-mo in the Camera settings. On Android, look for Slow motion, and avoid “super slow” modes that invent extra frames.'],
  ['Stand to the side of the court', 'Film across the shot, not from behind it. Movement towards or away from a camera barely shows.'],
  ['Fit in the player and the court lines', 'Show the player, the net and at least four places where court lines meet. They tell the app where you stood. Seeing the shuttle land helps too.'],
  ['Keep the phone still', 'Rest it on a bag, a bench or a tripod. Don’t pan or zoom while filming.'],
  ['Use the original file', 'Choose the clip straight from your phone. Messaging apps throw frames away.'],
];
const METHOD: [string, React.ReactNode][] = [
  ['It finds your camera', 'Court sizes are fixed by the Laws of Badminton. From the lines you tap, the app works out where the phone stood and how far away the shuttle was.'],
  ['It fits a real flight', <>One curve, with gravity and air drag, is fitted through every mark at once. The drag comes from a <a className="link" href="https://arxiv.org/abs/2601.01412">2026 study</a> that filmed elite smashes at up to 3,000 frames a second.</>],
  ['It rewinds to the racket', 'Smash speeds are quoted as the shuttle leaves the strings, so the app follows the fitted flight back to that point.'],
  ['It questions itself 400 times', 'It reworks the answer again and again, nudging every tap, distance and timing by as much as it could be wrong. The spread of those answers is your range.'],
];
const TESTS = [['Court lines, 240 frames a second', '94%', '2.8%', '±8%'], ['Court lines, 120', '93%', '3.3%', '±9%'], ['Court lines, 60', '95%', '4.0%', '±11%'], ['Court lines, 30', '98%', '4.5%', '±14%'], ['Player’s height, 240', '84%', '8.6%', '±17%'], ['Player’s height, 120', '83%', '8.6%', '±17%'], ['Player’s height, 60', '83%', '10.0%', '±19%'], ['Player’s height, 30', '89%', '9.1%', '±23%']];
const Defs = ({ items }: { items: [string, React.ReactNode][] }) => <dl className="grid gap-x-12 gap-y-7 md:grid-cols-2">{items.map(([a, b]) => <div key={a}><dt className="text-xl font-semibold">{a}</dt><dd className="mt-1 text-mist">{b}</dd></div>)}</dl>;

export default function Page() {
  return (
    <div className="wrap pt-6 md:pt-10">
      <h1 className="text-[clamp(3rem,10vw,5rem)]">How to film your smash</h1>
      <p className="mt-3 max-w-xl text-lg">The clip decides how sure your answer can be. These five things matter, in this order.</p>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.1fr]">
        <ol className="grid content-start gap-6">{FILM.map(([a, b], i) => <li key={a} className="grid grid-cols-[2.5rem_1fr]"><span className="score text-4xl text-lime" aria-hidden="true">{i + 1}</span><div><h2 className="font-body! text-xl! leading-tight! font-semibold! not-italic!">{a}</h2><p className="mt-1 text-mist">{b}</p></div></li>)}</ol>
        <figure className="lg:sticky lg:top-24 lg:self-start"><StandPlan /><figcaption className="mt-3 text-mist">Seen from above. Stand a few metres back from the sideline, between the player and the net, with the phone at chest height or higher.</figcaption></figure>
      </div>
      <Link href="/test" className="btn btn-go mt-10">Test my smash</Link>

      <section id="method" className="mt-20"><h2 className="text-5xl md:text-6xl">How it works out the speed</h2>
        <p className="mt-4 mb-8 max-w-2xl text-lg">Distance divided by time always reads low, because the shuttle is already braking hard. So the app does more than that.</p>
        <Defs items={METHOD} /><div className="mt-12"><FlightCourt rates /></div>
      </section>

      <section id="limits" className="mt-20"><h2 className="text-5xl md:text-6xl">What it can’t promise</h2>
        <p className="mt-4 max-w-2xl text-lg">A phone video can give a good estimate. It can’t replace a radar gun or a lab, and <strong>it hasn’t been checked against one yet.</strong></p>
        <p className="mt-4 max-w-2xl text-mist">So far it’s been tested on simulated smashes, where the true speed is known. This table covers 300 of them for each setup, with taps and distances made wrong on purpose. The range aims to hold the true speed 90% of the time. Court lines manage that. Using the player’s height falls a little short, so use court lines if you can. Real clips bring blur, bad light and slips that a simulation doesn’t, so expect to do a little worse.</p>
        <div className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label="Results on simulated smashes"><table className="w-full min-w-[36rem] text-left tabular-nums"><thead><tr className="border-b border-line text-mist">{['Simulated smashes', 'True speed was in the range', 'Typical error', 'Typical range'].map((t) => <th key={t} scope="col" className="py-3 pr-4 font-medium">{t}</th>)}</tr></thead><tbody>{TESTS.map(([a, ...n]) => <tr key={a} className="border-b border-line"><th scope="row" className="py-3 pr-4 font-medium">{a}</th>{n.map((x, i) => <td key={i} className="pr-4">{x}</td>)}</tr>)}</tbody></table></div>
        <div className="mt-10"><Defs items={[
          ['It depends on your marks', 'A wrong recording speed or a wrong height gives a wrong answer, and the range can’t know that. The app warns you when something looks off.'],
          ['The spot under the hit matters most', 'If you mark the floor about a metre from where the player really was, the speed can be out by around 17%. If you’re not sure, say so and the range gets wider. It still won’t cover every mistake.'],
          ['It isn’t the same as a record', <>The fastest smash on record is <a className="link" href="https://www.guinnessworldrecords.com/world-records/92507-fastest-badminton-hit-male">565 km/h</a>, by Satwiksairaj Rankireddy in 2023. That was measured in a dedicated test, not from a phone.</>],
        ]} /></div>
      </section>
    </div>
  );
}
