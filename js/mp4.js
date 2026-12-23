// Reads the exact time of every frame from an MP4 or MOV file, plus the few tags that say
// how it was filmed. Only the index is read, never the whole video. Location tags are ignored.

const text = (v, o, n) => String.fromCharCode(...new Uint8Array(v.buffer, v.byteOffset + o, n));

function* boxes(v, start, end) {
  let o = start;
  while (o + 8 <= end) {
    let size = v.getUint32(o), head = 8;
    const type = text(v, o + 4, 4);
    if (size === 1 && o + 16 <= end) { size = Number(v.getBigUint64(o + 8)); head = 16; }
    if (size === 0) size = end - o;
    if (size < head || o + size > end) return;
    yield { type, start: o + head, end: o + size, raw: o + 4 };
    o += size;
  }
}

function find(v, box, path) {
  let at = box;
  for (const type of path) {
    let hit = null;
    for (const b of boxes(v, at.start, at.end)) if (b.type === type) { hit = b; break; }
    if (!hit) return null;
    at = hit;
  }
  return at;
}

async function readMoov(file) {
  let o = 0;
  for (let i = 0; i < 200 && o + 8 <= file.size; i++) {
    const h = new DataView(await file.slice(o, o + 16).arrayBuffer());
    let size = h.getUint32(0);
    const type = text(h, 4, 4);
    if (i === 0 && !['ftyp', 'wide', 'free', 'skip', 'mdat', 'moov'].includes(type)) return null;
    if (size === 1 && h.byteLength >= 16) size = Number(h.getBigUint64(8));
    if (size === 0) size = file.size - o;
    if (size < 8) return null;
    if (type === 'moov') return size < 64e6 ? new DataView(await file.slice(o, o + size).arrayBuffer()) : null;
    o += size;
  }
  return null;
}

function frameTimes(v, trak, movieScale) {
  const mdhd = find(v, trak, ['mdia', 'mdhd']);
  const stbl = find(v, trak, ['mdia', 'minf', 'stbl']);
  const stts = stbl && find(v, stbl, ['stts']);
  if (!mdhd || !stts) return null;
  const scale = v.getUint32(mdhd.start + (v.getUint8(mdhd.start) === 1 ? 20 : 12));
  const times = [];
  let t = 0;
  for (let i = 0, n = v.getUint32(stts.start + 4); i < n; i++) {
    const count = v.getUint32(stts.start + 8 + i * 8), delta = v.getUint32(stts.start + 12 + i * 8);
    if (times.length + count > 2e6) return null;
    for (let k = 0; k < count; k++) { times.push(t); t += delta; }
  }
  const ctts = find(v, stbl, ['ctts']);
  if (ctts) {
    let j = 0;
    for (let i = 0, n = v.getUint32(ctts.start + 4); i < n; i++) {
      const count = v.getUint32(ctts.start + 8 + i * 8), shift = v.getInt32(ctts.start + 12 + i * 8);
      for (let k = 0; k < count && j < times.length; k++) times[j++] += shift;
    }
  }
  // The edit list says which moment of the track is time zero in the player.
  let offset = 0;
  const elst = find(v, trak, ['edts', 'elst']);
  if (elst) {
    const long = v.getUint8(elst.start) === 1, step = long ? 20 : 12;
    let empty = 0;
    for (let i = 0, n = v.getUint32(elst.start + 4); i < n; i++) {
      const o = elst.start + 8 + i * step;
      const length = long ? Number(v.getBigUint64(o)) : v.getUint32(o);
      const media = long ? Number(v.getBigInt64(o + 8)) : v.getInt32(o + 4);
      if (media === -1) { empty += length / movieScale; continue; }
      offset = empty - media / scale;
      break;
    }
  }
  return times.map((x) => x / scale + offset).filter((x) => x > -1e-6).sort((a, b) => a - b);
}

function tags(v, moov) {
  const out = {};
  // Phones put this at the top level; some editing tools tuck it inside "udta".
  const meta = find(v, moov, ['meta']) || find(v, moov, ['udta', 'meta']);
  if (!meta) return out;
  // QuickTime writes this box bare; MP4 puts four extra bytes first.
  const inner = text(v, meta.start + 4, 4) === 'hdlr' ? meta : { start: meta.start + 4, end: meta.end };
  const keys = find(v, inner, ['keys']), ilst = find(v, inner, ['ilst']);
  if (!keys || !ilst) return out;
  const names = [];
  let o = keys.start + 8;
  for (let i = 0, n = v.getUint32(keys.start + 4); i < n && o + 8 <= keys.end; i++) {
    const size = v.getUint32(o);
    if (size < 8) break;
    names.push(text(v, o + 8, size - 8));
    o += size;
  }
  for (const item of boxes(v, ilst.start, ilst.end)) {
    const name = names[v.getUint32(item.raw) - 1];
    const data = find(v, item, ['data']);
    if (!name || !data) continue;
    const kind = v.getUint32(data.start), at = data.start + 8, len = data.end - at;
    if (name === 'com.android.capture.fps') out.captureFps = kind === 23 && len === 4 ? v.getFloat32(at) : Number(text(v, at, len));
    if (name === 'com.apple.quicktime.model' || name === 'com.android.model') out.phone = text(v, at, Math.min(len, 60)).replace(/\0/g, '');
  }
  return out;
}

export async function readMp4(file) {
  try {
    const v = await readMoov(file);
    if (!v) return null;
    const moov = [...boxes(v, 0, v.byteLength)][0];
    const mvhd = find(v, moov, ['mvhd']);
    const movieScale = v.getUint32(mvhd.start + (v.getUint8(mvhd.start) === 1 ? 20 : 12));
    for (const trak of boxes(v, moov.start, moov.end)) {
      if (trak.type !== 'trak') continue;
      const hdlr = find(v, trak, ['mdia', 'hdlr']);
      if (!hdlr || text(v, hdlr.start + 8, 4) !== 'vide') continue;
      const times = frameTimes(v, trak, movieScale);
      if (!times || times.length < 2) return null; // fragmented files keep their index elsewhere
      const tkhd = find(v, trak, ['tkhd']);
      const m = tkhd.start + (v.getUint8(tkhd.start) === 1 ? 52 : 40);
      const a = v.getInt32(m) / 65536, b = v.getInt32(m + 4) / 65536;
      const rotation = (Math.round((Math.atan2(b, a) * 180) / Math.PI / 90) * 90 + 360) % 360;
      return { times, rotation, ...tags(v, moov) };
    }
  } catch { /* not a file we can index */ }
  return null;
}
