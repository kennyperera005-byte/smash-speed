// Finds sharp, loud sounds in the clip, so you can jump to a hit. Sound is never used to time
// the shuttle: it reaches the phone late, by about 3 ms for every metre.
export async function loudMoments(file, limit = 6) {
  if (file.size > 250e6 || !window.OfflineAudioContext) return [];
  try {
    const ctx = new OfflineAudioContext(1, 1, 22050);
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const x = buf.getChannelData(0), hop = Math.round(buf.sampleRate * 0.005);
    const e = [];
    for (let o = 1; o + hop < x.length; o += hop) {
      let s = 0;
      for (let k = o; k < o + hop; k++) { const d = x[k] - x[k - 1]; s += d * d; }
      e.push(Math.sqrt(s / hop));
    }
    const typical = [...e].sort((a, b) => a - b)[e.length >> 1] + 1e-5;
    const peaks = e.map((v, i) => ({ t: (i * hop) / buf.sampleRate, v }))
      .filter(({ v }, i) => v > typical * 6 && v >= Math.max(...e.slice(Math.max(0, i - 40), i + 40)))
      .sort((a, b) => b.v - a.v).slice(0, limit);
    return peaks.map((p) => p.t).sort((a, b) => a - b);
  } catch { return []; }
}
