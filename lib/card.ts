// Draws a result as a picture to share. It holds the speed and its range, and nothing about the person.
import { shown, unitLabel } from './stats.ts';
import type { SmashResult, Units } from './types.ts';

export interface Design { id: string; name: string; bg: string; ink: string; soft: string; accent: string }
export const DESIGNS: Design[] = [
  { id: 'classic', name: 'Classic', bg: '#0B1017', ink: '#F2F6F4', soft: '#A9B7C6', accent: '#D6FF3F' },
  { id: 'court', name: 'Centre court', bg: '#12382F', ink: '#F2F6F4', soft: '#C9DAD2', accent: '#D6FF3F' },
  { id: 'lime', name: 'Full power', bg: '#D6FF3F', ink: '#0B1017', soft: '#34410A', accent: '#0B1017' },
  { id: 'dusk', name: 'Late session', bg: '#2B2145', ink: '#F5F1FF', soft: '#CDBFEF', accent: '#FFC857' },
];

export function drawCard(c: HTMLCanvasElement, r: SmashResult, units: Units, d: Design) {
  const S = 1080; c.width = c.height = S;
  const g = c.getContext('2d')!, css = getComputedStyle(document.documentElement);
  const score = (px: number) => { g.font = `italic 800 ${px}px ${css.getPropertyValue('--font-barlow') || 'sans-serif'}, sans-serif`; };
  const body = (px: number, w = 500) => { g.font = `${w} ${px}px ${css.getPropertyValue('--font-lexend') || 'sans-serif'}, sans-serif`; };
  g.fillStyle = d.bg; g.fillRect(0, 0, S, S);
  art(g, d);
  const { mid, low, high } = shown(r, units), vague = (r.high - r.low) / 2 / r.kmh > 0.3, u = unitLabel(units);
  g.textBaseline = 'alphabetic'; g.fillStyle = d.ink;
  score(62); g.fillText('Smash Speed', 80, 140);
  g.fillStyle = d.accent;
  const text = vague ? `${low}–${high}` : String(mid);
  let px = 470; score(px); while (g.measureText(text).width > 850) score(px -= 10);
  g.fillText(text, 70, 640);
  g.fillStyle = d.ink; score(96); g.fillText(u, 84, 752);
  body(44, 600); g.fillText(vague ? 'Too uncertain for one number' : `Likely between ${low} and ${high}`, 80, 880);
  body(32); g.fillStyle = d.soft;
  g.fillText(`Estimated from video, ${new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, 80, 936);
  g.fillText('Not a radar measurement', 80, 984);
}

function art(g: CanvasRenderingContext2D, d: Design) {
  g.save();
  g.strokeStyle = d.ink; g.fillStyle = d.accent; g.lineWidth = 6;
  if (d.id === 'classic') for (let i = 0; i < 9; i++) { const t = 1 - Math.exp(-i / 3.2); g.globalAlpha = 1 - i * 0.07; g.beginPath(); g.arc(600 + 420 * t, 215 + 250 * t, 15 - i * 0.7, 0, 7); g.fill(); }
  if (d.id === 'court') { g.globalAlpha = 0.28; g.strokeRect(40, 40, 1000, 1000); for (const [a, b, c, e] of [[110, 40, 110, 1040], [970, 40, 970, 1040], [40, 800, 1040, 800], [540, 800, 540, 1040]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); } }
  if (d.id === 'lime') { g.globalAlpha = 0.1; g.strokeStyle = d.ink; g.lineWidth = 5; g.beginPath(); g.ellipse(840, 330, 290, 370, 0.5, 0, 7); g.clip(); for (let i = -900; i < 1500; i += 44) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 590, 1080); g.moveTo(i + 700, 0); g.lineTo(i - 500, 1080); g.stroke(); } }
  if (d.id === 'dusk') { g.fillStyle = d.accent; g.globalAlpha = 0.16; g.beginPath(); g.moveTo(700, 0); g.lineTo(1080, 0); g.lineTo(1080, 760); g.closePath(); g.fill(); g.globalAlpha = 0.1; g.beginPath(); g.moveTo(420, 0); g.lineTo(1080, 0); g.lineTo(1080, 1080); g.closePath(); g.fill(); }
  g.restore();
}

export const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture wasn’t made. Try again.'))), 'image/png'));
export function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
