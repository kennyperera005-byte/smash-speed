import type { Metadata } from 'next';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Privacy', description: 'Your video and your results stay on your device.' };
const P = [
  ['Your video', 'It’s opened and measured inside your browser. It’s never uploaded, and it’s forgotten when you close or reload the page.'],
  ['Your results', 'If you save a smash, the numbers are kept in this browser: speed, range, date and how it was measured. The video, its file name and your location are never saved. You can delete one result or all of them in My Progress.'],
  ['About you', 'There are no accounts. We don’t ask for a name, an age or an email, and there’s no advertising or tracking.'],
  ['Sharing', 'Nothing is shared unless you choose to. A result card shows the speed, its range and the date. It doesn’t show who you are.'],
  ['The website', 'Like any website, the company that hosts these pages can see the internet address of devices that visit.'],
  ['For parents', 'There’s no chat, no public ranking and nothing to buy. Please ask everyone in a video before filming them.'],
];
export default function Page() {
  return <div className="wrap pt-6 md:pt-10"><h1 className="text-[clamp(3rem,10vw,5rem)]">Privacy</h1><p className="mt-3 max-w-xl text-lg">Your video and your results stay on your device.</p><dl className="mt-8 grid max-w-2xl gap-6">{P.map(([a, b]) => <div key={a}><dt className="text-xl font-semibold">{a}</dt><dd className="mt-1 text-mist">{b}</dd></div>)}</dl><Link href="/progress" className="link mt-8 inline-block py-1">Manage my results</Link></div>;
}
