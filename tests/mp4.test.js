import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readMp4 } from '../engine/mp4.js';

const sample = fs.readFileSync(new URL('../public/sample/simulated-smash.mp4', import.meta.url));
const box = (type, ...parts) => { const b = Buffer.concat(parts), h = Buffer.alloc(8); h.writeUInt32BE(b.length + 8); typeof type === 'number' ? h.writeUInt32BE(type, 4) : h.write(type, 4, 'latin1'); return Buffer.concat([h, b]); };
const u32 = (...n) => { const b = Buffer.alloc(4 * n.length); n.forEach((v, i) => b.writeUInt32BE(v, i * 4)); return b; };

// Adds a box to the end of "moov".
function withBox(extra) {
  let o = 0;
  while (sample.toString('latin1', o + 4, o + 8) !== 'moov') o += sample.readUInt32BE(o);
  const size = sample.readUInt32BE(o);
  const moov = Buffer.from(sample.subarray(o, o + size));
  moov.writeUInt32BE(size + extra.length);
  return new Blob([sample.subarray(0, o), moov, extra, sample.subarray(o + size)]);
}

test('reads every frame time', async () => {
  const r = await readMp4(new Blob([sample]));
  assert.equal(r.times.length, 131);
  assert.equal(r.rotation, 0);
  assert.equal(r.captureFps, undefined);
  r.times.forEach((t, i) => assert.ok(Math.abs(t - i / 240) < 1e-4));
});

test('reads the recording rate the way Android writes it', async () => {
  // Same layout as writeMoovLevelMetaBox in Android's MPEG4Writer.cpp.
  const key = 'com.android.capture.fps', rate = Buffer.alloc(4);
  rate.writeFloatBE(240);
  const meta = box('meta', box('hdlr', u32(0, 0), Buffer.from('mdta'), Buffer.alloc(13)),
    box('keys', u32(0, 1), box('mdta', Buffer.from(key))), box('ilst', box(1, box('data', u32(23, 0), rate))));
  assert.equal((await readMp4(withBox(meta))).captureFps, 240);
});

test('says no to files it can’t index', async () => {
  assert.equal(await readMp4(new Blob(['not a video'])), null);
  assert.equal(await readMp4(new Blob([])), null);
  assert.equal(await readMp4(new Blob([sample.subarray(0, 900)])), null);
});
