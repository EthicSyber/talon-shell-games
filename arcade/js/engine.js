// Shared maths, input and visual effects. Nothing here knows about a particular stage.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = list => list[Math.floor(Math.random() * list.length)];
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Signed shortest turn from angle b to angle a. */
export const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Glyphs chosen so that no two are easy to confuse at a glance.
export const GLYPHS = [...'アカサネホミムモヨロキハ234578X'];
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The play field. Coordinates are "field units", scaled so a phone and a desktop get a similar amount of room. */
export const field = {
  W: 1280, H: 720, scale: 1,
  foot: 0, // room kept clear at the bottom for the power buttons on narrow screens
  fit(canvas) {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.scale = clamp(Math.sqrt((w * h) / (1280 * 720)), 0.68, 2);
    this.W = w / this.scale; this.H = h / this.scale; this.foot = w <= 760 ? 66 / this.scale : 0;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.getContext('2d').setTransform(this.scale * dpr, 0, 0, this.scale * dpr, 0, 0);
  },
};

const BIND = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], down: ['ArrowDown', 'KeyS'], jump: ['Space', 'ArrowUp', 'KeyW'], fire: ['KeyJ', 'KeyF', 'KeyX', 'Enter'], hack: ['KeyH', 'KeyC'], kick: ['KeyK', 'KeyL'], up: ['ArrowUp', 'KeyW'] };
/** One pointer for mouse, finger and keyboard. Arrow keys or WASD move it, Space holds it down.
    A stage can also ask for named buttons with btn() and tap(). Fingers press them on `pads`, circles the stage sets. */
export class Input {
  constructor(canvas) {
    this.x = 640; this.y = 500; this.down = false; this.tapped = false; this.touch = false; this.lift = 0;
    this.keys = new Set(); this.pads = []; this.fresh = new Set(); this.fingers = new Map();
    const pad = e => { const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / field.scale, y = (e.clientY - r.top) / field.scale; return this.pads.find(p => Math.hypot(p.x - x, p.y - y) < p.r * 1.25)?.id; };
    const at = e => {
      const r = canvas.getBoundingClientRect();
      this.touch = e.pointerType === 'touch';
      this.x = (e.clientX - r.left) / field.scale;
      this.y = (e.clientY - r.top) / field.scale - (this.touch ? this.lift : 0);
    };
    canvas.addEventListener('pointerdown', e => {
      if (e.button) return;
      if (e.pointerType === 'touch') { this.touch = true; const id = pad(e); if (id) { this.fingers.set(e.pointerId, id); this.fresh.add(id); canvas.setPointerCapture(e.pointerId); e.preventDefault(); return; } }
      at(e); this.down = this.tapped = true;
      canvas.setPointerCapture(e.pointerId); e.preventDefault();
    });
    canvas.addEventListener('pointermove', e => { if (!this.fingers.has(e.pointerId)) return at(e); const id = pad(e); if (id && id !== this.fingers.get(e.pointerId)) { this.fingers.set(e.pointerId, id); this.fresh.add(id); } });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (!this.fingers.delete(e.pointerId)) this.down = false; });
  }
  btn(name) { return BIND[name].some(k => this.keys.has(k)) || [...this.fingers.values()].includes(name); }
  tap(name) { return this.fresh.has(name) || BIND[name].some(k => this.fresh.has(k)); }
  key(code, on) {
    if (on) this.fresh.add(code);
    if (on) { if (code === 'Space' && !this.keys.has(code)) this.tapped = true; this.keys.add(code); } else this.keys.delete(code);
  }
  get held() { return this.down || this.keys.has('Space'); }
  move(dt) {
    const k = this.keys, sp = 620 * dt;
    const dx = (k.has('ArrowRight') || k.has('KeyD')) - (k.has('ArrowLeft') || k.has('KeyA'));
    const dy = (k.has('ArrowDown') || k.has('KeyS')) - (k.has('ArrowUp') || k.has('KeyW'));
    this.x = clamp(this.x + dx * sp, 0, field.W); this.y = clamp(this.y + dy * sp, 0, field.H);
  }
  clear() { this.down = this.tapped = false; this.keys.clear(); this.fresh.clear(); this.fingers.clear(); }
}

const glows = {};
/** A soft light, drawn from a cached sprite because canvas shadows are slow. */
export function glow(c, x, y, r, colour, alpha = 1) {
  let s = glows[colour];
  if (!s) {
    s = glows[colour] = document.createElement('canvas'); s.width = s.height = 128;
    const g = s.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.fillStyle = colour; g.fillRect(0, 0, 128, 128);
    grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(0.35, 'rgba(0,0,0,.35)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  }
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= alpha;
  c.drawImage(s, x - r, y - r, r * 2, r * 2); c.restore();
}

/** A light beam: wide faint pass, then a bright core. */
export function beam(c, x1, y1, x2, y2, colour, w = 4) {
  c.save(); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
  for (const [k, a, col] of [[5, 0.14, colour], [2.4, 0.35, colour], [1, 1, '#fff']]) {
    c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w * k;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
  c.restore();
}

const symbol = new Image(); symbol.src = 'images/symbol.webp';
/** Talon Shell's symbol, the widow in the diamond. She is this marker in every stage. */
export function emblem(c, x, y, colour, size = 1, tilt = 0) {
  glow(c, x, y, 66 * size, colour, 0.6);
  if (!symbol.complete || !symbol.naturalWidth) return;
  const r = 38 * size; c.save(); c.translate(x, y); c.rotate(tilt); c.drawImage(symbol, -r, -r, r * 2, r * 2); c.restore();
}

/** Sparks, rings and floating words. */
export class Effects {
  constructor() { this.clear(); }
  clear() { this.bits = []; this.rings = []; this.words = []; this.marks = []; this.shake = 0; this.flash = 0; this.flashColour = '#fff'; }
  burst(x, y, colour, n = 14, speed = 220) {
    if (this.bits.length > 420) return;
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(speed * 0.25, speed);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, fade: rand(1.6, 3.2), size: rand(1.5, 4), colour });
    }
  }
  ring(x, y, colour, to = 90, time = 0.45) { this.rings.push({ x, y, colour, to, time, t: 0 }); }
  say(x, y, text, colour = '#fff', size = 20) { this.words.push({ x: clamp(x, 70, field.W - 70), y, text, colour, size, t: 0 }); }
  /** Her symbol, stamped large and fading out. */
  stamp(x, y, size = 5) { this.marks.push({ x, y, size, t: 0 }); }
  jolt(n) { if (!reduced) this.shake = Math.min(22, this.shake + n); }
  blink(colour, a = 0.35) { this.flashColour = colour; this.flash = reduced ? 0 : a; }
  update(dt) {
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2.4 * dt; b.vy *= 1 - 2.4 * dt; b.life -= b.fade * dt; }
    for (const r of this.rings) r.t += dt / r.time;
    for (const m of this.marks) m.t += dt * 1.25;
    this.marks = this.marks.filter(m => m.t < 1);
    for (const w of this.words) { w.t += dt; w.y -= 42 * dt * (1 - Math.min(1, w.t)); }
    this.bits = this.bits.filter(b => b.life > 0); this.rings = this.rings.filter(r => r.t < 1); this.words = this.words.filter(w => w.t < 1.1);
    this.shake = Math.max(0, this.shake - 46 * dt); this.flash = Math.max(0, this.flash - 1.4 * dt);
  }
  draw(c) {
    for (const m of this.marks) { c.save(); c.globalAlpha = (1 - m.t) * 0.85; emblem(c, m.x, m.y, '#a9e4ff', m.size * (0.7 + 0.5 * (1 - (1 - m.t) ** 3))); c.restore(); }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const b of this.bits) { c.globalAlpha = Math.max(0, b.life); c.fillStyle = b.colour; c.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size); }
    for (const r of this.rings) {
      c.globalAlpha = 1 - r.t; c.strokeStyle = r.colour; c.lineWidth = 7 * (1 - r.t) + 1;
      c.beginPath(); c.arc(r.x, r.y, r.to * (1 - (1 - r.t) ** 3), 0, TAU); c.stroke();
    }
    c.restore(); c.save(); c.textAlign = 'center'; c.lineJoin = 'round';
    for (const w of this.words) {
      c.globalAlpha = clamp((1.1 - w.t) * 2.5, 0, 1); c.font = `700 ${w.size}px "Barlow Condensed", sans-serif`;
      c.strokeStyle = 'rgba(6,6,12,.85)'; c.lineWidth = 5; c.strokeText(w.text, w.x, w.y); c.fillStyle = w.colour; c.fillText(w.text, w.x, w.y);
    }
    c.restore();
  }
}

/** The falling code behind everything. It fades itself, so each frame draws only one glyph per column. */
export class Rain {
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d'); this.t = 0; this.colour = '#9be4ff'; this.dir = 1; this.fit(); }
  fit() {
    const s = this.canvas; s.width = innerWidth; s.height = innerHeight; this.size = innerWidth < 700 ? 15 : 18;
    this.drops = Array.from({ length: Math.ceil(s.width / this.size) }, () => rand(-40, s.height / this.size));
    if (reduced) { this.c.globalAlpha = 0.25; for (let r = 0; r < 34; r++) this.row(rand(-3, 3)); this.c.globalAlpha = 1; }
  }
  row(step) {
    const { c, size } = this; c.font = `${size - 3}px monospace`; c.fillStyle = this.colour;
    this.drops.forEach((d, i) => { c.fillText(pick(GLYPHS), i * size, d * size); this.drops[i] = d + step; });
  }
  update(dt) {
    if (reduced || (this.t += dt) < 0.055) return;
    this.t = 0; const { c, canvas, size } = this, rows = canvas.height / size;
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = 'source-over'; this.row(this.dir);
    this.drops.forEach((d, i) => { if (d > rows + 2) this.drops[i] = rand(-24, 0); if (d < -2 && this.dir < 0) this.drops[i] = rows + rand(20); });
  }
}
