import type { Metadata } from 'next';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Privacy and terms', description: 'Your video and results stay on your device. Speeds are estimates. Smash Speed is a free hobby tool.' };

const PRIVACY: [string, React.ReactNode][] = [
  ['Your video', 'It’s opened and measured inside your browser. It’s never uploaded, and it’s forgotten when you close or reload the page.'],
  ['Your results', <>If you save a smash, the numbers are kept in this browser: speed, range, date and how it was measured. They aren’t sent to us. You can delete one result or all of them in <Link href="/progress" className="link">My Progress</Link>.</>],
  ['About you', 'There are no accounts, cookies, adverts or tracking. We don’t ask for your name, age or email. If you enter a player’s height, it’s used for that one measurement and not saved.'],
  ['Sharing', 'Nothing is shared unless you choose to. A result card shows the speed, its range and the date, not who you are.'],
  ['The website', `${process.env.NEXT_PUBLIC_HOST} hosts these pages. Like any web host, it can see the internet address of devices that visit. The pages load nothing from other companies.`],
  ['Children and other people', 'There’s no chat, no public ranking and nothing to buy. Ask people before you film them, and ask a parent or guardian before filming a child.'],
];
const SPEEDS: [string, React.ReactNode][] = [
  ['Every speed is an estimate', 'It’s worked out from video and from the points you mark. The range shows where the true speed most likely sits, but it can still be wrong.'],
  ['Not checked against a radar gun', <>So far it’s been tested on simulated smashes only. Please don’t use it for official results, records or selection. <Link href="/guide#limits" className="link">What it can’t promise</Link></>],
];
const USE: [string, React.ReactNode][] = [
  ['A free hobby tool', 'Smash Speed comes as it is, with no guarantees. You use it at your own risk.'],
  ['Stay safe', 'Warm up, stay within your limits, and put your phone where nobody can trip on it or hit it.'],
  ['The code', <>It’s open source under the MIT licence. <a href="https://github.com/kennyperera005-byte/smash-speed" className="link">See the code</a></>],
];
function Part({ id, title, items }: { id: string; title: string; items: [string, React.ReactNode][] }) {
  return <section id={id} className="mt-14"><h2 className="text-4xl md:text-5xl">{title}</h2><dl className="mt-6 grid gap-x-12 gap-y-6 md:grid-cols-2">{items.map(([a, b]) => <div key={a}><dt className="text-xl font-semibold">{a}</dt><dd className="mt-1 text-mist">{b}</dd></div>)}</dl></section>;
}
export default function Page() {
  return (
    <div className="wrap pt-6 md:pt-10">
      <h1 className="text-[clamp(3rem,10vw,5rem)]">Privacy and terms</h1>
      <p className="mt-3 max-w-xl text-lg">The short version: your video and results stay on your device, speeds are estimates, and it’s a free tool with no guarantees.</p>
      <Part id="privacy" title="Privacy" items={PRIVACY} />
      <Part id="speeds" title="About the speeds" items={SPEEDS} />
      <Part id="terms" title="Using Smash Speed" items={USE} />
      <p className="mt-12 text-mist">Last updated 23 December 2026. If the app starts to work differently, this page will change too.</p>
    </div>
  );
}
