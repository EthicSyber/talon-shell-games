// Stage 3. Stay in range and hold the link to capture each node, while tracer drones hunt you.
import { TAU, field, clamp, lerp, rand, dist, glow, beam, emblem, pick } from '../engine.js';

const REACH = 200;
export default class Overdrive {
  constructor(g) {
    Object.assign(this, { g, x: field.W / 2, y: field.H - 130, safe: 1.5, boost: 0, decoy: null, time: 0, lift: 62 });
    this.abilities = {
      q: { name: 'Decoy', cooldown: 11, use: () => { this.decoy = { x: this.x, y: this.y, t: 4 }; g.play('good'); g.fx.ring(this.x, this.y, '#fff', 120); } },
      e: { name: 'Overclock', cooldown: 15, use: () => { this.boost = 4; g.play('level'); g.fx.say(this.x, this.y - 40, 'Links ×2.5', g.accent, 24); } },
    };
    this.start();
  }
  start() {
    const n = this.g.level, count = Math.min(7, 2 + n); this.nodes = []; this.w = field.W; this.h = field.H;
    const box = { l: 80, r: field.W - 80, t: 150, b: field.H - 130 - field.foot / 2 };
    for (let tries = 0; this.nodes.length < count && tries < 3000; tries++) {
      const p = { x: rand(box.l, box.r), y: rand(box.t, box.b) }, room = Math.max(90, 210 - tries * 0.1);
      if (this.nodes.every(o => dist(o, p) > room)) this.nodes.push({ ...p, got: 0, bad: 0, done: false, spin: rand(TAU) });
    }
    this.drones = Array.from({ length: Math.min(5, Math.ceil(n * 0.8)) }, (_, i) => ({ x: i % 2 ? field.W + 30 : -30, y: 120 + i * 70, vx: 0, vy: 0, speed: 112 + n * 13 - i * 9 }));
    this.infect = 9; this.safe = 1.5;
  }
  status() { return { level: 'Sector', goal: `${this.nodes.filter(n => n.done).length} of ${this.nodes.length} nodes captured` }; }
  update(dt) {
    if (this.w !== field.W || this.h !== field.H) { for (const n of this.nodes) { n.x *= field.W / this.w; n.y *= field.H / this.h; } this.w = field.W; this.h = field.H; }
    const { ptr, fx } = this.g; this.time += dt; this.safe -= dt; this.boost -= dt;
    const dx = ptr.x - this.x, dy = ptr.y - this.y, d = Math.hypot(dx, dy), go = Math.min(d, Math.min(d * 11, 540) * dt); // fast, but never a teleport
    if (d > 0.5) { this.x += dx / d * go; this.y += dy / d * go; }
    this.x = clamp(this.x, 20, field.W - 20); this.y = clamp(this.y, 90, field.H - 30 - field.foot);
    if (this.decoy && (this.decoy.t -= dt) <= 0) { fx.burst(this.decoy.x, this.decoy.y, '#fff', 14); this.decoy = null; }

    const open = this.nodes.filter(n => !n.done && dist(n, this) < REACH).sort((a, b) => dist(a, this) - dist(b, this));
    this.link = ptr.held && this.safe < 1.2 ? (open.includes(this.link) ? this.link : open[0]) : null;
    if (this.link) {
      const n = this.link, rate = (this.boost > 0 ? 2.5 : 1) * dt / 2.6;
      if (n.bad > 0) { n.bad = Math.max(0, n.bad - rate * 1.6); if (!n.bad) { fx.say(n.x, n.y - 44, 'Trojan purged', '#fff'); this.g.play('good'); this.g.add(100); } }
      else if ((n.got += rate) >= 1) { n.done = true; this.link = null; this.g.add(300, n.x, n.y - 44); this.g.play('good'); fx.ring(n.x, n.y, this.g.accent, 130); fx.burst(n.x, n.y, this.g.accent, 26); }
      if (Math.floor(this.time * 9) !== Math.floor((this.time - dt) * 9)) this.g.play('hit');
    }
    if (this.g.level > 1 && (this.infect -= dt) <= 0) {
      this.infect = Math.max(4, 10 - this.g.level); const n = pick(this.nodes.filter(o => !o.done && !o.bad));
      if (n) { n.bad = 1; n.got *= 0.5; fx.say(n.x, n.y - 44, 'Trojan', '#ff6a6a', 24); fx.ring(n.x, n.y, '#ff3b46', 80); this.g.play('bad'); }
    }
    if (this.nodes.some(n => n.bad > 0)) this.g.drain(0.7 * dt);
    const prey = this.decoy || this;
    for (const o of this.drones) {
      const a = Math.atan2(prey.y - o.y, prey.x - o.x); let ax = Math.cos(a) * o.speed, ay = Math.sin(a) * o.speed;
      for (const p of this.drones) if (p !== o) { const q = dist(p, o); if (q < 70) { ax += (o.x - p.x) / (q + 1) * 90; ay += (o.y - p.y) / (q + 1) * 90; } }
      o.vx = lerp(o.vx, ax, 1 - Math.exp(-2.6 * dt)); o.vy = lerp(o.vy, ay, 1 - Math.exp(-2.6 * dt)); o.x += o.vx * dt; o.y += o.vy * dt;
      if (this.safe <= 0 && dist(o, this) < 27) { this.safe = 1.3; this.g.hurt(15, this.x, this.y); o.vx *= -2.5; o.vy *= -2.5; }
    }
    if (this.g.health > 0 && this.nodes.every(n => n.done) && this.g.levelUp('Sector captured')) this.start();
  }
  draw(c) {
    const { accent } = this.g, me = { x: this.x, y: this.y };
    c.strokeStyle = accent; c.globalAlpha = 0.16; c.lineWidth = 1.5; c.setLineDash([4, 10]); c.beginPath(); c.arc(me.x, me.y, REACH, 0, TAU); c.stroke(); c.setLineDash([]);
    c.beginPath(); this.nodes.forEach((n, i) => { const m = this.nodes[(i + 1) % this.nodes.length]; c.moveTo(n.x, n.y); c.lineTo(m.x, m.y); }); c.stroke(); c.globalAlpha = 1;
    if (this.link) beam(c, me.x, me.y, this.link.x, this.link.y, this.link.bad ? '#ff3b46' : accent, 2.5 + Math.sin(this.time * 40));
    for (const n of this.nodes) {
      const col = n.done ? '#7dffc4' : n.bad ? '#ff3b46' : accent, r = 27; glow(c, n.x, n.y, 74, col, n === this.link ? 0.9 : 0.4);
      hex(c, n.x, n.y, r, this.time * 0.4 + n.spin); c.fillStyle = '#0b0c16'; c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke();
      hex(c, n.x, n.y, 12, -this.time * 0.6); c.fillStyle = col; c.globalAlpha = n.done ? 1 : 0.55; c.fill(); c.globalAlpha = 1;
      const f = n.bad || n.got; if (!n.done && f) { c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(n.x, n.y, 40, -TAU / 4, -TAU / 4 + TAU * f); c.stroke(); }
    }
    if (this.decoy) { c.globalAlpha = 0.6; emblem(c, this.decoy.x, this.decoy.y, '#ffffff', 0.9, Math.sin(this.time * 12) * 0.2); c.globalAlpha = 1; }
    for (const o of this.drones) {
      glow(c, o.x, o.y, 52, '#ff3b46', 0.6); c.save(); c.translate(o.x, o.y); c.rotate(Math.atan2(o.vy, o.vx));
      c.fillStyle = '#150b12'; c.strokeStyle = '#ff5a60'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(20, 0); c.lineTo(-12, 14); c.lineTo(-5, 0); c.lineTo(-12, -14); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(4, 0, 3, 0, TAU); c.fill(); c.restore();
    }
    if (this.safe <= 0 || Math.floor(this.time * 14) % 2) emblem(c, me.x, me.y, accent, 0.9, clamp((this.g.ptr.x - me.x) / 300, -0.4, 0.4));
  }
}
function hex(c, x, y, r, a) { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(a + i * TAU / 6) * r, y + Math.sin(a + i * TAU / 6) * r); c.closePath(); }
