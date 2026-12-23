// The old address of the measuring page. Kept so saved links still work.
import type { Metadata } from 'next';
import Link from 'next/link';
const to = `${process.env.NEXT_PUBLIC_BASE}/test/`;
export const metadata: Metadata = { title: 'Smash Test has moved', robots: { index: false } };
export default function Page() { return <div className="wrap py-16"><meta httpEquiv="refresh" content={`0; url=${to}`} /><h1 className="text-5xl">Smash Test has moved</h1><Link href="/test" className="btn btn-go mt-6">Open Smash Test</Link></div>; }
