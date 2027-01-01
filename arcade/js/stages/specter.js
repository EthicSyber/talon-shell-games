// Stage 2. A key is hidden in the falling code; catch its glyphs in order before the trace lands.
import { field, rand, pick, clamp, glow, emblem, GLYPHS } from '../engine.js';

export default class Specter {
  constructor(g) {
    Object.assign(this, { g, cell: 46, cols: [], scan: 0, freeze: 0, streak: 0, misses: 0, wrong: null });
    this.abilities = {
      q: { name: 'Scan', cooldown: 14, use: () => { this.scan = 3; g.play('emp'); } },
      e: { name: 'Freeze', cooldown: 18, use: () => { this.freeze = 3.5; g.play('level'); g.fx.blink('#cfe9ff', 0.2); } },
    };
    this.start();
  }
  start() {
    const n = this.g.level; this.key = [];
    while (this.key.length < Math.min(7, 2 + n)) { const k = pick(GLYPHS); if (k !== this.key.at(-1)) this.key.push(k); }
    this.found = 0; this.limit = this.time = Math.max(16, 34 - n * 1.5); this.build();
  }
  build() {
    const n = Math.max(5, Math.floor((field.W - 20) / (this.cell * 1.5))); this.w = field.W;
    this.gapX = field.W / n; const rows = Math.ceil(field.H / this.cell) + 2;
    this.cols = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * this.gapX, speed: rand(42, 78) * (1 + this.g.level * 0.09), cells: Array.from({ length: rows }, (_, r) => ({ y: r * this.cell - this.cell + rand(20), glyph: this.next() })) }));
    this.ensure();
  }
  get want() { return this.key[this.found]; }
  next() { return Math.random() < 0.05 ? this.want : pick(GLYPHS); }
  /** The glyph you need is always somewhere you can reach. */
  ensure() {
    const top = 130, low = field.H * 0.55;
    if (this.cols.some(k => k.cells.some(o => o.glyph === this.want && o.y > top - 40 && o.y < field.H * 0.75))) return;
    const near = pick(this.cols).cells.filter(o => o.y > top - 60 && o.y < low); if (near.length) pick(near).glyph = this.want;
  }
  status() { return { level: 'Key', goal: 'Catch the glyphs in order', key: this.key, found: this.found }; }
  meter() { return { label: 'Trace', value: this.time / this.limit }; }
  grade() { return clamp(1 - this.misses * 0.06, 0, 1); }
  over() {
    const p = this.g.ptr; let best = null, d = 36;
    for (const k of this.cols) if (Math.abs(k.x - p.x) < this.gapX / 2) for (const o of k.cells) { const e = Math.abs(o.y - p.y); if (e < d) { d = e; best = { col: k, cell: o }; } }
    return best;
  }
  update(dt) {
    if (this.w !== field.W) this.build();
    this.scan -= dt; this.freeze -= dt; if (this.freeze <= 0) this.time -= dt;
    if (this.wrong && (this.wrong.t -= dt) <= 0) this.wrong = null;
    const p = this.g.ptr, hover = !p.touch && this.cols.find(k => Math.abs(k.x - p.x) < this.gapX / 2);
    for (const k of this.cols) {
      if (this.freeze > 0) break;
      const v = k.speed * (k === hover ? 0.3 : 1), span = k.cells.length * this.cell;
      for (const o of k.cells) { o.y += v * dt; if (o.y > field.H + this.cell) { o.y -= span; o.glyph = this.next(); } }
    }
    this.ensure();
    if (p.tapped) this.tap();
    if (this.time <= 0) return this.g.lose();
    if (this.time < 6 && Math.floor(this.time * 2) !== Math.floor((this.time + dt) * 2)) this.g.play('tick');
  }
  tap() {
    const hit = this.over(); if (!hit) return;
    const { x } = hit.col, { y, glyph } = hit.cell, { fx } = this.g;
    if (glyph !== this.want) {
      this.misses++; this.streak = 0; this.time -= 2.5; this.wrong = { cell: hit.cell, t: 0.35 };
      this.g.play('bad'); fx.say(x, y - 30, '−2.5 s', '#ff8a80', 24); fx.jolt(4); return;
    }
    this.streak++; this.found++; this.g.add(100 * Math.min(8, this.streak), x, y - 26); this.g.play('good');
    fx.burst(x, y, this.g.accent, 22, 260); fx.ring(x, y, '#fff', 70); hit.cell.glyph = pick(GLYPHS);
    if (this.found === this.key.length) { this.found = this.key.length - 1; this.g.add(Math.round(this.time) * 25); if (this.g.levelUp('Key broken')) this.start(); }
  }
  draw(c) {
    const { accent, ptr } = this.g, sel = ptr.touch ? null : this.over()?.cell;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const k of this.cols) {
      if (!ptr.touch && Math.abs(k.x - ptr.x) < this.gapX / 2) { c.fillStyle = accent; c.globalAlpha = 0.09; c.fillRect(k.x - this.gapX / 2 + 3, 0, this.gapX - 6, field.H); c.globalAlpha = 1; }
      for (const o of k.cells) {
        const scanned = this.scan > 0 && o.glyph === this.want, bad = this.wrong?.cell === o;
        if (scanned) glow(c, k.x, o.y, 46, '#ffffff', 0.7);
        c.font = `700 ${o === sel ? 36 : 29}px "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif`;
        c.fillStyle = bad ? '#ff4a50' : o === sel || scanned ? '#fff' : accent; c.globalAlpha = o === sel || scanned || bad ? 1 : 0.72; c.fillText(o.glyph, k.x, o.y);
        if (o === sel) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(k.x - 23, o.y - 24, 46, 46); }
      }
    }
    c.globalAlpha = 1; c.textBaseline = 'alphabetic';
    if (this.freeze > 0) { c.fillStyle = '#cfe9ff'; c.globalAlpha = 0.07; c.fillRect(0, 0, field.W, field.H); c.globalAlpha = 1; }
    if (!ptr.touch) emblem(c, ptr.x, ptr.y + 44, accent, 0.6);
  }
}
