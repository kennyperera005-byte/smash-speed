import type { Metadata } from 'next';
import { Awards } from '@/components/Awards';
export const metadata: Metadata = { title: 'Challenges', description: 'Beginner challenges and badges for your badminton smash.' };
export default function Page() { return <div className="wrap pt-6 md:pt-10"><h1 className="text-[clamp(3rem,10vw,5rem)]">Challenges</h1><p className="mt-3 max-w-xl text-lg">Six things to try, starting with your very first test. Do them in any order.</p><Awards /></div>; }
