import type { Metadata } from 'next';
import { Progress } from '@/components/progress/Progress';
export const metadata: Metadata = { title: 'My Progress', description: 'Your personal best, every saved smash and how your sessions compare.' };
export default function Page() { return <div className="wrap pt-6 md:pt-10"><h1 className="text-[clamp(3rem,10vw,5rem)]">My Progress</h1><Progress /></div>; }
