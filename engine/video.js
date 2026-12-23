// Opens a clip and hands out single frames by number.
import { readMp4 } from './mp4.js';

const LONG_SIDE = 1920;
const KEEP = 10;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const once = (el, name, ms) => new Promise((resolve, reject) => {
  const done = (fn) => (e) => { clearTimeout(timer); el.removeEventListener(name, ok); el.removeEventListener('error', bad); fn(e); };
  const ok = done(resolve), bad = done(() => reject(new Error('video')));
  const timer = setTimeout(done(() => reject(new Error('timeout'))), ms);
  el.addEventListener(name, ok); el.addEventListener('error', bad);
});

export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

export class Clip {
  static async open(file) {
    const clip = new Clip();
    clip.file = file;
    clip.url = URL.createObjectURL(file);
    const v = clip.video = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('playsinline', '');
    const ready = once(v, 'loadeddata', 30000);
    v.src = clip.url;
    v.load();
    try { await ready; } catch {
      clip.close();
      throw new Error('This browser can’t play that video. Try Safari on an iPhone or Mac, or save the clip as MP4 (H.264).');
    }
    if (!v.videoWidth) { clip.close(); throw new Error('That file has no picture in it. Choose a video.'); }
    const k = Math.min(1, LONG_SIDE / Math.max(v.videoWidth, v.videoHeight));
    clip.W = Math.round(v.videoWidth * k);
    clip.H = Math.round(v.videoHeight * k);
    clip.cache = new Map();
    clip.queue = Promise.resolve();
    const info = await readMp4(file);
    // Playback can hint at frame times, but browsers skip frames, and a wrong rate means a wrong speed.
    if (!info) { clip.close(); throw new Error('The exact frame times in this file can’t be read, so any speed would be a guess. Use the original MP4 or MOV from your phone.'); }
    clip.rotation = info.rotation;
    clip.phone = info.phone ?? null;
    clip.captureFps = info.captureFps > 0 ? info.captureFps : null;
    clip.times = info.times;
    await clip.align();
    clip.fps = 1 / median(clip.times.slice(1, 2000).map((t, i) => t - clip.times[i]));
    return clip;
  }

  get count() { return this.times.length; }

  // Check the index against the player and correct a constant shift if there is one.
  async align() {
    if (!this.video.requestVideoFrameCallback || this.count < 12) return;
    const i = Math.min(8, this.count - 2);
    const shown = await this.seek(i);
    if (shown === null) return;
    const near = this.times.reduce((b, t) => (Math.abs(t - shown) < Math.abs(b - shown) ? t : b), Infinity);
    const shift = shown - near;
    if (Math.abs(shift) > 1e-4) this.times = this.times.map((t) => t + shift);
  }

  async seek(i) {
    const v = this.video, t = this.times;
    const target = i + 1 < t.length ? (t[i] + t[i + 1]) / 2 : t[i] + 1e-4;
    if (Math.abs(v.currentTime - target) < 1e-6) return null;
    let shown = null;
    const frame = v.requestVideoFrameCallback
      ? new Promise((r) => v.requestVideoFrameCallback((_, m) => { shown = m.mediaTime; r(); }))
      : wait(30);
    const seeked = once(v, 'seeked', 8000);
    v.currentTime = Math.max(0, target);
    await seeked;
    // The new picture can land just after "seeked"; if it is the same picture, no callback comes.
    await Promise.race([frame, wait(150)]);
    return shown;
  }

  // Returns a canvas holding frame i.
  frame(i) {
    const job = this.queue.then(async () => {
      if (this.closed) throw new Error('closed');
      const hit = this.cache.get(i);
      if (hit) { this.cache.delete(i); this.cache.set(i, hit); return hit; }
      await this.seek(i);
      let c;
      if (this.cache.size >= KEEP) { const [k, old] = this.cache.entries().next().value; this.cache.delete(k); c = old; } else { c = document.createElement('canvas'); c.width = this.W; c.height = this.H; }
      c.getContext('2d', { willReadFrequently: true }).drawImage(this.video, 0, 0, this.W, this.H);
      this.cache.set(i, c);
      return c;
    });
    this.queue = job.catch(() => {});
    return job;
  }

  // Brightness values around a point, for the tracker.
  async patch(i, x, y, r) {
    if (i < 0 || i >= this.count) return null;
    const c = await this.frame(i);
    const x0 = Math.max(0, Math.floor(x - r)), y0 = Math.max(0, Math.floor(y - r));
    const w = Math.min(this.W, Math.ceil(x + r)) - x0, h = Math.min(this.H, Math.ceil(y + r)) - y0;
    if (w < 3 || h < 3) return null;
    const px = c.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, w, h).data;
    const data = new Float32Array(w * h);
    for (let k = 0; k < data.length; k++) data[k] = 0.3 * px[4 * k] + 0.59 * px[4 * k + 1] + 0.11 * px[4 * k + 2];
    return { x0, y0, w, h, data };
  }

  close() {
    this.closed = true;
    this.video?.removeAttribute('src');
    this.video?.load();
    URL.revokeObjectURL(this.url);
    this.cache?.clear();
  }
}
