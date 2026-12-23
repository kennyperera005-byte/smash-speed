import type { Metadata } from 'next';
import { SmashTest } from '@/components/test/SmashTest';

export const metadata: Metadata = { title: 'Smash Test', description: 'Measure a badminton smash from your phone video in five short steps. No sign-up, and the video stays on your device.' };
export default function Page() { return <SmashTest />; }
