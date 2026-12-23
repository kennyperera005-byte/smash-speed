// The picture you mark on: shows one frame, zooms, and turns taps into exact positions.
const el = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Stage {
  constructor(root, { label, onMark, onStep, draw }) {
    Object.assign(this, { root, onMark, onStep, drawMarks: draw });
    this.canvas = el('canvas', 'stage__canvas');
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute('aria-label', `${label} Arrow keys move the crosshair, Shift moves it faster, Enter sets a mark, plus and minus zoom.`);
    this.loupe = el('canvas', 'stage__loupe');
    this.loupe.hidden = true;
    this.loupe.width = this.loupe.height = 288;
    this.zoomBar = el('div', 'stage__zoom');
    for (const [t, l, f] of [['−', 'Zoom out', 1 / 1.6], ['+', 'Zoom in', 1.6]]) {
      const b = el('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', l);
      b.addEventListener('click', () => this.zoomBy(f));
      this.zoomBar.append(b);
    }
    root.append(this.canvas, this.loupe, this.zoomBar);
    this.view = { x: 0.5, y: 0.5, z: 1 };
    this.pointers = new Map();
    this.enabled = true;
    this.events();
    this.resize = new ResizeObserver(() => this.render());
    this.resize.observe(root);
  }

  destroy() { this.resize.disconnect(); this.clip = null; this.root.replaceChildren(); }

  setClip(clip) {
    this.clip = clip;
    this.index = 0; this.image = null; this.cursor = null;
    this.view = { x: 0.5, y: 0.5, z: 1 };
    this.root.style.aspectRatio = `${clip.W} / ${clip.H}`;
    this.root.classList.toggle('stage--tall', clip.H > clip.W);
  }

  async show(i) {
    if (!this.clip) return;
    const clip = this.clip;
    this.index = i = clamp(i, 0, clip.count - 1);
    const ask = this.ask = (this.ask || 0) + 1;
    const c = await clip.frame(i).catch(() => null);
    // Copied, because the clip reuses its canvases.
    if (!c || ask !== this.ask || clip !== this.clip) return;
    this.image ||= el('canvas');
    if (this.image.width !== c.width || this.image.height !== c.height) { this.image.width = c.width; this.image.height = c.height; }
    this.image.getContext('2d').drawImage(c, 0, 0);
    this.render();
  }

  zoomBy(f, at) {
    this.view.z = clamp(this.view.z * f, 1, 8);
    if (at && this.clip) { this.view.x = at.u / this.clip.W; this.view.y = at.v / this.clip.H; }
    this.render();
  }

  focus(at, z) { this.view.z = z; this.zoomBy(1, at); }

  box() {
    const { W, H } = this.clip, { z } = this.view;
    const w = W / z, h = H / z;
    this.view.x = clamp(this.view.x, 0.5 / z, 1 - 0.5 / z);
    this.view.y = clamp(this.view.y, 0.5 / z, 1 - 0.5 / z);
    return { x: this.view.x * W - w / 2, y: this.view.y * H - h / 2, w, h };
  }

  toFrame(e) {
    const r = this.canvas.getBoundingClientRect(), b = this.box();
    return {
      u: clamp(b.x + ((e.clientX - r.left) / r.width) * b.w, 0, this.clip.W),
      v: clamp(b.y + ((e.clientY - r.top) / r.height) * b.h, 0, this.clip.H),
    };
  }

  render() {
    if (!this.clip || !this.image) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(this.root.clientWidth * dpr), h = Math.round(this.root.clientHeight * dpr);
    if (!w || !h) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const g = this.canvas.getContext('2d'), b = this.box(), k = w / b.w;
    g.imageSmoothingEnabled = k < 3;
    g.drawImage(this.image, b.x, b.y, b.w, b.h, 0, 0, w, h);
    const at = (p) => [(p.u - b.x) * k, (p.v - b.y) * k];
    this.drawMarks?.(g, at, dpr, this.index);
    if (this.cursor) {
      const [x, y] = at(this.cursor), s = 14 * dpr;
      g.strokeStyle = '#F5F0EB'; g.lineWidth = 1.5 * dpr;
      g.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + dx * s * 0.35, y + dy * s * 0.35); g.lineTo(x + dx * s, y + dy * s); }
      g.stroke();
      this.drawLoupe();
    }
  }

  drawLoupe() {
    const g = this.loupe.getContext('2d'), S = this.loupe.width, { u, v } = this.cursor;
    const span = Math.max(this.clip.W, this.clip.H) / 32;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#0B1017'; g.fillRect(0, 0, S, S);
    const k = S / span;
    g.drawImage(this.image, S / 2 - u * k, S / 2 - v * k, this.clip.W * k, this.clip.H * k);
    g.strokeStyle = '#0B1017'; g.lineWidth = 5; cross(g, S); g.strokeStyle = '#D6FF3F'; g.lineWidth = 2; cross(g, S);
    const r = this.canvas.getBoundingClientRect(), b = this.box();
    this.loupe.classList.toggle('is-right', (u - b.x) / b.w < 0.5 && r.width > 0);
  }

  setCursor(p) {
    this.cursor = p;
    this.loupe.hidden = !p;
    this.render();
  }

  events() {
    const c = this.canvas, P = this.pointers;
    const pinch = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }; };
    c.addEventListener('pointerdown', (e) => {
      if (!this.image || !this.enabled) return;
      c.setPointerCapture(e.pointerId);
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (P.size === 2) { this.setCursor(null); this.pinching = pinch(); this.moved = true; } else if (P.size === 1) { this.moved = false; this.setCursor(this.toFrame(e)); }
    });
    c.addEventListener('pointermove', (e) => {
      if (!P.has(e.pointerId)) return;
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinching && P.size === 2) {
        const now = pinch(), r = c.getBoundingClientRect();
        this.view.x -= (now.clientX - this.pinching.clientX) / r.width / this.view.z;
        this.view.y -= (now.clientY - this.pinching.clientY) / r.height / this.view.z;
        this.zoomBy(now.d / this.pinching.d);
        this.pinching = now;
      } else if (!this.moved) this.setCursor(this.toFrame(e));
    });
    const up = (e) => {
      if (!P.delete(e.pointerId)) return;
      const p = this.cursor;
      if (P.size === 0) {
        const mark = p && !this.moved && e.type === 'pointerup';
        this.pinching = null;
        this.setCursor(null);
        if (mark) this.onMark(p.u, p.v);
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('keydown', (e) => {
      if (!this.image || !this.enabled) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      const b = this.box();
      if (d) {
        const s = (e.shiftKey ? 20 : 1) * Math.max(1, b.w / 960);
        const p = this.cursor || { u: b.x + b.w / 2, v: b.y + b.h / 2 };
        this.setCursor({ u: clamp(p.u + d[0] * s, 0, this.clip.W), v: clamp(p.v + d[1] * s, 0, this.clip.H) });
      } else if (e.key === 'Enter' && this.cursor) { const p = this.cursor; this.setCursor(null); this.onMark(p.u, p.v); } else if (e.key === '+' || e.key === '=') this.zoomBy(1.6, this.cursor);
      else if (e.key === '-') this.zoomBy(1 / 1.6, this.cursor);
      else if (e.key === ',' || e.key === '.') this.onStep?.(e.key === '.' ? 1 : -1);
      else if (e.key === 'Escape') this.setCursor(null);
      else return;
      e.preventDefault();
    });
    c.addEventListener('blur', () => { if (!P.size) this.setCursor(null); });
  }
}

function cross(g, S) {
  g.beginPath();
  for (const [a, b] of [[0.12, 0.42], [0.58, 0.88]]) { g.moveTo(S * a, S / 2); g.lineTo(S * b, S / 2); g.moveTo(S / 2, S * a); g.lineTo(S / 2, S * b); }
  g.stroke();
}
