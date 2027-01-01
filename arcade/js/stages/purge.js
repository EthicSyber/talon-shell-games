// Stream Purge, the puzzle. Turn the pieces so Talon's signal reaches every relay, while the Red Widow's infection creeps through the board.
import { field, clamp, rand, pick, glow, TAU } from '../engine.js';
import { figure, loop } from '../sprites.js';
import { scenery } from '../scenery.js';
// Sides are bits: 1 up, 2 right, 4 down, 8 left.
const DIRS = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]], back = b => (b > 2 ? b >> 2 : b << 2), spin = b => ((b << 1) | (b >> 3)) & 15;
const SIZES = [[5, 4, 3], [6, 5, 4], [7, 5, 5], [8, 6, 6]]; // long side, short side, relays
export default class Purge {
  constructor(g, def) {
    Object.assign(this, { g, def, t: 0, calm: 0, moves: 0 });
    this.abilities = { q: { name: 'Quarantine', cooldown: 24, use: () => { this.calm = 8; g.play('emp'); g.fx.blink('#9beaff', 0.25); } }, e: { name: 'Auto-route', cooldown: 20, use: () => { const wrong = this.cells.filter(o => o.links !== o.answer && !o.bad); if (!wrong.length) return false; for (let i = 0; i < 3 && wrong.length; i++) { const o = wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0]; while (o.links !== o.answer) { o.links = spin(o.links); o.turn += 1; } const [x, y] = this.at(o); g.fx.ring(x, y, '#fff', 50); } g.play('level'); this.flow(); } } }; this.start();
  }
  start() {
    const [long, short, relays] = SIZES[Math.min(3, this.def.map)], tall = field.H > field.W * 1.05, n = this.g.level; this.tall = tall; this.cols = tall ? short : long; this.rows = tall ? long : short; this.solved = 0;
    const N = this.cols * this.rows; this.cells = Array.from({ length: N }, (_, i) => ({ i, x: i % this.cols, y: Math.floor(i / this.cols), links: 0, turn: 0, shown: 0, bad: 0 })); const cell = (x, y) => (x < 0 || y < 0 || x >= this.cols || y >= this.rows ? null : this.cells[y * this.cols + x]); this.cell = cell;
    // a random tree over every cell, so there is always a way to join everything
    this.source = tall ? cell(Math.floor(this.cols / 2), this.rows - 1) : cell(0, Math.floor(this.rows / 2)); const reached = [this.source]; this.source.seen = true;
    while (reached.length < N) { const o = Math.random() < 0.6 ? reached.at(-1 - Math.floor(rand(Math.min(4, reached.length)))) : pick(reached), ways = DIRS.map(([b, x, y]) => [b, cell(o.x + x, o.y + y)]).filter(([, q]) => q && !q.seen); if (!ways.length) continue; const [b, q] = pick(ways); o.links |= b; q.links |= back(b); q.seen = true; reached.push(q); }
    const far = this.cells.filter(o => o !== this.source).sort((a, b) => (Math.hypot(b.x - this.source.x, b.y - this.source.y) + (b.links & (b.links - 1) ? 0 : 3)) - (Math.hypot(a.x - this.source.x, a.y - this.source.y) + (a.links & (a.links - 1) ? 0 : 3))); for (let i = 0, got = 0; got < relays + Math.floor((n - 1) / 2) && i < far.length; i++) if (!far.slice(0, i).some(q => q.relay && Math.abs(q.x - far[i].x) + Math.abs(q.y - far[i].y) < 2)) { far[i].relay = true; got++; }
    this.relays.forEach((o, i) => { o.no = i + 1; }); this.intro = 4.5;
    for (const o of this.cells) { o.answer = o.links; const k = Math.floor(rand(4)); for (let i = 0; i < k; i++) o.links = spin(o.links); }
    if (this.def.map > 0) for (const o of this.cells.filter(o => !o.relay && o !== this.source)) if (Math.random() < 0.1) { o.fixed = true; o.links = o.answer; }
    const corners = [cell(this.cols - 1, 0), tall ? cell(0, 0) : cell(this.cols - 1, this.rows - 1)]; this.nests = this.def.map > 1 ? corners : [corners[0]]; this.creep = this.rest = [7, 6, 5.2, 4.2][Math.min(3, this.def.map)] * Math.max(0.6, 1.08 - n * 0.08); this.wait = this.creep * 2.4; this.flow();
  }
  layout() { const { W, H, foot } = field, top = foot ? 236 : 158, low = foot + (foot ? 34 : 70), s = Math.min((W - (this.tall ? 24 : 420)) / this.cols, (H - top - low) / this.rows, 118); return { s, x: (W - s * this.cols) / 2, y: top + (H - top - low - s * this.rows) / 2 }; }
  at(o) { const l = this.layout(); return [l.x + (o.x + 0.5) * l.s, l.y + (o.y + 0.5) * l.s]; }
  get relays() { return this.cells.filter(o => o.relay); }
  status() { const r = this.relays; return { level: 'Grid', goal: `Light every relay: ${r.filter(o => o.on).length} of ${r.length}`, extra: this.calm > 0 ? `quarantine ${Math.ceil(this.calm)}` : '' }; }
  meter() { return { label: 'Clean', value: 1 - this.cells.filter(o => o.bad >= 1).length / this.cells.length / 0.5 }; }
  grade() { return this.meter().value; }
  /** Follow the signal out from the source. */
  flow() {
    for (const o of this.cells) o.on = false; const todo = this.source.bad >= 1 ? [] : [this.source]; this.source.on = todo.length > 0; let k = 0;
    while (todo.length) { const o = todo.shift(); o.order = k++; for (const [b, x, y] of DIRS) { const q = o.links & b && this.cell(o.x + x, o.y + y); if (q && !q.on && q.bad < 1 && q.links & back(b)) { q.on = true; todo.push(q); } } }
  }
  infect(o) { o.bad = 1; o.scrub = 0; const [x, y] = this.at(o); this.g.play('bad'); this.g.fx.burst(x, y, '#ff3b46', 16, 200); this.flow(); }
  update(dt) {
    const p = this.g.ptr; this.t += dt; this.calm -= dt; this.intro -= dt; for (const o of this.cells) o.shown += (o.turn - o.shown) * Math.min(1, dt * 16); if (this.solved) { if ((this.solved -= dt) <= 0) { this.solved = 0; const left = Math.round(this.meter().value * 600), n = this.g.level, more = this.def.goal - n; this.g.add(300 + left); if (this.g.levelUp('Grid clean')) { this.start(); this.g.tell('Grid clean', more > 0 ? `Every relay is lit. ${more} more ${more === 1 ? 'grid finishes' : 'grids finish'} this stage.` : 'Every relay is lit. Keep going for as long as you can.', `Grid ${n} done`, 'Next grid', true); } } return; }
    if ((field.H > field.W * 1.05) !== this.tall) return this.start();
    if (this.calm <= 0 && (this.wait -= dt) <= 0) { this.wait = this.creep; const nest = this.nests.find(o => o.bad < 1 && !this.cells.some(q => q.bad >= 1 && Math.abs(q.x - o.x) + Math.abs(q.y - o.y) < 3)); const edge = this.cells.filter(o => o.bad < 1 && DIRS.some(([, x, y]) => this.cell(o.x + x, o.y + y)?.bad >= 1)); this.next = nest || pick(edge); if (this.next) this.infect(this.next); }
    if (this.source.bad >= 1 || this.meter().value <= 0) return this.g.lose();
    if (!p.tapped) return; const l = this.layout(), o = this.cell(Math.floor((p.x - l.x) / l.s), Math.floor((p.y - l.y) / l.s)); if (o) this.press(o);
  }
  press(o) {
    const [x, y] = this.at(o); if (o.bad >= 1) { o.scrub++; this.g.play('hit'); this.g.fx.burst(x, y, '#ff8a80', 8, 160); if (o.scrub >= 2) { o.bad = 0; this.g.play('good'); this.g.add(25, x, y); this.g.fx.ring(x, y, '#9beaff', 60); this.flow(); this.check(); } return; }
    if (o.fixed) { this.g.play('bad'); o.nope = this.t; return; } const was = this.relays.filter(q => q.on).length; o.links = spin(o.links); o.turn++; this.moves++; this.g.play('tick'); this.flow(); const now = this.relays.filter(q => q.on).length; if (now > was) { this.g.play('good'); for (const q of this.relays) if (q.on) { const [a, b] = this.at(q); this.g.fx.ring(a, b, '#8fffd0', 60); } } this.check();
  }
  check() { if (this.relays.every(o => o.on)) { this.solved = 1.9; this.g.fx.say(field.W / 2, field.H * 0.3, 'All relays lit', '#8fffd0', 54); this.g.play('level'); this.g.fx.blink('#8fffd0', 0.2); for (const o of this.cells) if (o.on) { const [x, y] = this.at(o); this.g.fx.burst(x, y, '#8fffd0', 5, 160); } } }
  draw(c) {
    const { W, H } = field, l = this.layout(), { s } = l, ac = this.g.accent, p = this.g.ptr, hover = p.touch ? null : this.cell(Math.floor((p.x - l.x) / s), Math.floor((p.y - l.y) / s)); scenery(c, 'server', this.t * 4, 0, this.t, ac); c.fillStyle = 'rgba(7,7,13,.4)'; c.fillRect(0, 0, W, H);
    if (!this.tall) { const k = Math.min(0.95, (W - s * this.cols) / 2 / 230); figure(c, 't_laptop', loop('t_laptop', this.t, 7), l.x / 2, H * 0.72, k); const angry = this.cells.filter(o => o.bad >= 1).length / this.cells.length > 0.25; figure(c, angry ? 'x_idle' : 'w_idle', loop(angry ? 'x_idle' : 'w_idle', this.t, 9), W - l.x / 2, H * 0.72, k * (angry ? 0.85 : 1), true); }
    c.lineCap = 'round';
    for (const o of this.cells) {
      const [x, y] = this.at(o), r = s / 2 - 3, bad = o.bad >= 1, col = bad ? '#ff3b46' : o.on ? '#8fffd0' : '#5d6c86'; c.fillStyle = bad ? '#2a0a12' : o === hover ? '#222c40' : '#111827'; c.beginPath(); c.roundRect(x - r, y - r, r * 2, r * 2, 6); c.fill(); if (o.fixed) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.stroke(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + a * (r - 9) - 2, y + b * (r - 9) - 2, 5, 5); } }
      c.save(); c.translate(x, y); if (this.t - o.nope < 0.3) c.translate(Math.sin(this.t * 60) * 4, 0); if (o.on && !bad) glow(c, 0, 0, s * 0.6, '#8fffd0', 0.35); c.rotate((o.shown - o.turn) * Math.PI / 2);
      for (const [w, k] of [[s * 0.2, 0.28], [s * 0.09, 1]]) { c.globalAlpha = k; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [b, a, d] of DIRS) if (o.links & b) { c.moveTo(0, 0); c.lineTo(a * (r - 1), d * (r - 1)); } c.stroke(); } c.globalAlpha = 1; c.restore();
      if (o.on && !bad && o.order !== undefined) { const f = (this.t * 1.6 - o.order * 0.12) % 1, g = f < 0 ? f + 1 : f; c.fillStyle = '#fff'; for (const [b, a, d] of DIRS) if (o.links & b) c.fillRect(x + a * r * g - 2, y + d * r * g - 2, 4, 4); }
      if (o === this.source) { glow(c, x, y, s * 0.8, ac, 0.8); this.diamond(c, x, y, s * 0.3, ac, '#e9fbff'); }
      if (o.relay) { glow(c, x, y, s * 0.6, o.on ? '#8fffd0' : '#ffd76a', 0.7); c.fillStyle = o.on ? '#8fffd0' : '#1a1608'; c.strokeStyle = o.on ? '#fff' : '#ffd76a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, s * 0.23, 0, TAU); c.fill(); c.stroke(); this.mark(c, o, x, y, s * 0.23); }
      if (bad) { glow(c, x, y, s * 0.7, '#ff3b46', 0.45 + 0.15 * Math.sin(this.t * 5 + o.i)); c.fillStyle = '#ff5a60'; const h = s * 0.17; c.beginPath(); c.moveTo(x - h, y - h * 1.3); c.lineTo(x + h, y - h * 1.3); c.lineTo(x - h, y + h * 1.3); c.lineTo(x + h, y + h * 1.3); c.closePath(); c.fill(); if (o.scrub) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(x - r + 4, y - r + 4, r * 2 - 8, r * 2 - 8); } }
    }
    this.goals(c, l);
    if (this.calm > 0) { c.strokeStyle = '#9beaff'; c.lineWidth = 4; c.globalAlpha = 0.6; c.strokeRect(l.x - 5, l.y - 5, s * this.cols + 10, s * this.rows + 10); c.globalAlpha = 1; }
  }
  /** A relay's number, or a tick once it is lit. */
  mark(c, o, x, y, r) { if (o.on) { c.strokeStyle = '#07301f'; c.lineWidth = r * 0.26; c.beginPath(); c.moveTo(x - r * 0.45, y); c.lineTo(x - r * 0.1, y + r * 0.38); c.lineTo(x + r * 0.5, y - r * 0.38); c.stroke(); } else { c.fillStyle = '#ffd76a'; c.textAlign = 'center'; c.font = `700 ${r * 1.4}px "Barlow Condensed", sans-serif`; c.fillText(o.no, x, y + r * 0.5); } }
  /** The goal, always on screen: one light per relay, and which grid of the stage this is. */
  goals(c, l) {
    const { W } = field, r = this.relays, gap = 40, y = l.y - 36, left = W / 2 - gap * (r.length - 1) / 2, done = r.filter(o => o.on).length; c.textAlign = 'center'; c.font = '700 25px "Barlow Condensed", sans-serif'; c.fillStyle = done === r.length ? '#8fffd0' : '#fff'; c.fillText(done === r.length ? 'All relays lit. Grid clean' : `Light all ${r.length} relays to finish this grid`, W / 2, y - 26, W - 20);
    r.forEach((o, i) => { const x = left + gap * i; if (o.on) glow(c, x, y, 34, '#8fffd0', 0.7); c.fillStyle = o.on ? '#8fffd0' : '#1a1608'; c.strokeStyle = o.on ? '#fff' : '#ffd76a'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 14, 0, TAU); c.fill(); c.stroke(); this.mark(c, o, x, y, 14); });
    if (this.intro > 0 && this.g.level === 1) { const [sx, sy] = this.at(this.source); c.globalAlpha = Math.min(1, this.intro); c.strokeStyle = '#ffd76a'; c.lineWidth = 3; c.setLineDash([9, 9]); c.lineDashOffset = -this.t * 40; for (const o of r) if (!o.on) { const [x, y2] = this.at(o); c.beginPath(); c.moveTo(sx, sy); c.lineTo(x, y2); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1; }
  }
  diamond(c, x, y, r, line, fill) { c.fillStyle = fill; c.strokeStyle = line; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - r * 1.25); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r, y); c.closePath(); c.fill(); c.stroke(); }
}
