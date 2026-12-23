// Rebuilds public/sample/simulated-smash.mp4. Needs Playwright and ffmpeg, which the app itself does not.
// Run from the project folder: node tools/make-sample.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const server = http.createServer((q, s) => {
  const f = path.join(root, path.normalize(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }).end(fs.readFileSync(f));
}).listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/tools/sample.html`;
const browser = await chromium.launch();
const open = async () => { const p = await browser.newPage(); await p.goto(url); await p.waitForFunction('window.ready'); return p; };
const pages = await Promise.all([1, 2, 3, 4].map(open));
const { n, sound, marks } = await pages[0].evaluate(() => ({ n: window.frames, sound: window.hitSound, marks: window.marks }));

// A short crack where the hit is heard, so "jump to a loud sound" has something to find.
const rate = 44100, pcm = Buffer.alloc(Math.ceil((n / 240) * rate) * 2);
for (let i = 0; i < pcm.length / 2; i++) { const t = i / rate - sound; pcm.writeInt16LE(Math.round((Math.random() - 0.5) * (120 + (t > 0 ? 45000 * Math.exp(-t * 90) : 0))), i * 2); }
const wav = path.join(root, 'public', 'sample', '.hit.pcm');
fs.writeFileSync(wav, pcm);

const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '240', '-i', '-', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', wav,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-g', '24', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', path.join(root, 'public', 'sample', 'simulated-smash.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let i = 0; i < n; i += pages.length) {
  const batch = await Promise.all(pages.map((p, k) => (i + k < n ? p.evaluate((j) => window.frame(j), i + k) : null)));
  for (const b of batch) if (b) ff.stdin.write(Buffer.from(b, 'base64'));
}
ff.stdin.end();
const [code] = await once(ff, 'close');
fs.rmSync(wav);
fs.writeFileSync(path.join(root, 'public', 'sample', 'marks.json'), JSON.stringify(marks, null, 1) + '\n');
await browser.close(); server.close();
if (code) process.exit(code);
console.log(`${n} frames`);
