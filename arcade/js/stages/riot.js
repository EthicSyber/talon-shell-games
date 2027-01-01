// Stage 4. Swing the shield around the memory core and bat the overflow away.
import { TAU, field, clamp, rand, pick, turn, dist, glow } from '../engine.js';

const RING = 116, PODS = { Repair: '#8fd8ff', Aegis: '#c79bff', Chronos: '#7dffc4' };
export default class Riot {
  constructor(g) {
    Object.assign(this, { g, a: -TAU / 4, packets: [], pods: [], aegis: 0, slow: 0, streak: 0, time: 0, podIn: 8 });
    this.abilities = { q: { name: 'Shockwave', cooldown: 16, use: () => this.wave() } };
    this.start();
  }
  get mid() { return { x: field.W / 2, y: field.H * 0.52 }; }
  get half() { return this.aegis > 0 ? 1.35 : 0.62; }
  start() { const n = this.g.level; this.left = this.total = 14 + n * 6; this.gap = 1.2; this.lane = rand(TAU); this.run = 0; }
  status() { return { level: 'Surge', goal: `${this.left + this.packets.filter(p => !p.back).length} packets to go`, extra: this.streak > 2 ? `Streak ${this.streak}` : '' }; }
  /** The point just outside the screen in direction a. */
  edge(a) { const m = this.mid, r = Math.min((field.W / 2 + 30) / Math.max(0.001, Math.abs(Math.cos(a))), (field.H * 0.5 + 40) / Math.max(0.001, Math.abs(Math.sin(a)))); return { x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r }; }
  send() {
    const n = this.g.level;
    if (this.run-- <= 0) { this.run = Math.random() < 0.5 ? 4 : 0; this.lane += rand(0.9, 2.2) * pick([-1, 1]); this.bend = rand(-0.3, 0.3); } else this.lane += this.bend;
    const heavy = n > 1 && this.left % 8 === 3, p = this.edge(this.lane), m = this.mid, d = dist(p, m), v = (heavy ? 95 : 150) + n * 17;
    // Everyone travels for a similar time, so wide screens are not easier than tall ones.
    const speed = v * clamp(d / 420, 0.85, 1.5);
    this.packets.push({ ...p, vx: (m.x - p.x) / d * speed, vy: (m.y - p.y) / d * speed, hits: heavy ? 2 : 1, heavy, wait: 0 });
    this.left--; this.gap = this.run > 0 ? 0.3 : Math.max(0.5, 1.15 - n * 0.09);
  }
  wave() {
    const m = this.mid; this.g.play('emp'); this.g.fx.ring(m.x, m.y, '#fff', 420, 0.6); this.g.fx.jolt(8);
    for (const p of this.packets) if (!p.back && dist(p, m) < 420) this.bounce(p, Math.atan2(p.y - m.y, p.x - m.x));
  }
  bounce(p, a) {
    p.back = true; p.vx = Math.cos(a) * 620; p.vy = Math.sin(a) * 620; this.streak++;
    this.g.add(50 + Math.min(this.streak, 20) * 5); this.g.play('deflect'); this.g.fx.burst(p.x, p.y, '#a9e4ff', 10, 260);
    if (this.streak % 10 === 0) this.g.fx.say(p.x, p.y - 20, `Streak ${this.streak}`, '#fff', 28);
  }
  update(dt) {
    const m = this.mid, { ptr, fx } = this.g; this.time += dt; this.aegis -= dt; this.slow -= dt;
    if (Math.hypot(ptr.x - m.x, ptr.y - m.y) > 12) this.a += turn(Math.atan2(ptr.y - m.y, ptr.x - m.x), this.a) * (1 - Math.exp(-20 * dt));
    if (this.left > 0 && (this.gap -= dt) <= 0) this.send();
    if ((this.podIn -= dt) <= 0) { this.podIn = rand(9, 13); const a = rand(TAU), p = this.edge(a); this.pods.push({ ...p, kind: pick(Object.keys(PODS)), a }); }
    const k = this.slow > 0 ? 0.4 : 1;
    for (const p of this.packets) {
      const s = p.back ? 1 : k; p.wait -= dt; p.x += p.vx * s * dt; p.y += p.vy * s * dt; const d = dist(p, m), a = Math.atan2(p.y - m.y, p.x - m.x);
      if (p.back) {
        const o = this.packets.find(q => !q.back && !q.dead && dist(q, p) < 34);
        if (o) { o.dead = p.dead = true; this.g.add(200, o.x, o.y); this.g.play('kill'); fx.burst(o.x, o.y, '#ff7a86', 22); fx.ring(o.x, o.y, '#fff', 60); }
        if (d > Math.hypot(field.W, field.H)) p.dead = true;
      } else if (p.wait <= 0 && d < RING + 14 && d > RING - 26 && Math.abs(turn(a, this.a)) < this.half + 0.1) {
        if (--p.hits > 0) { p.vx *= -1; p.vy *= -1; p.wait = 0.45; p.turnIn = 0.45; this.g.play('deflect'); fx.burst(p.x, p.y, '#fff', 8); } else this.bounce(p, this.a + turn(a, this.a) * 1.6);
      } else if (d < 44) { p.dead = true; this.streak = 0; this.g.hurt(p.heavy ? 18 : 10, p.x, p.y); }
      if (p.turnIn && (p.turnIn -= dt) <= 0) { p.turnIn = 0; const v = Math.hypot(p.vx, p.vy); p.vx = (m.x - p.x) / d * v; p.vy = (m.y - p.y) / d * v; }
    }
    for (const o of this.pods) {
      const d = dist(o, m); o.x += (m.x - o.x) / d * 85 * dt; o.y += (m.y - o.y) / d * 85 * dt;
      if (d < RING + 14 && Math.abs(turn(o.a, this.a)) < this.half + 0.1) {
        o.dead = true; this.g.play('level'); fx.ring(o.x, o.y, PODS[o.kind], 100); fx.say(m.x, m.y - RING - 34, { Repair: 'Repaired 25%', Aegis: 'Aegis: wide shield', Chronos: 'Chronos: slowed' }[o.kind], PODS[o.kind], 26);
        if (o.kind === 'Repair') this.g.heal(25); else if (o.kind === 'Aegis') this.aegis = 7; else this.slow = 6;
      } else if (d < 60) o.dead = true;
    }
    this.packets = this.packets.filter(p => !p.dead); this.pods = this.pods.filter(o => !o.dead);
    if (this.g.health > 0 && !this.left && !this.packets.some(p => !p.back) && this.g.levelUp('Surge held')) this.start();
  }
  draw(c) {
    const m = this.mid, { accent, health } = this.g; glow(c, m.x, m.y, 130, accent, 0.5);
    for (let i = 0; i < 12; i++) { const lit = i < Math.ceil(health / 100 * 12); c.strokeStyle = lit ? accent : '#4a3038'; c.lineWidth = 9; c.beginPath(); c.arc(m.x, m.y, 40, -TAU / 4 + i * TAU / 12 + 0.06, -TAU / 4 + (i + 1) * TAU / 12 - 0.06); c.stroke(); }
    c.save(); c.translate(m.x, m.y); c.rotate(this.time * 0.5); c.fillStyle = '#160b12'; c.strokeStyle = '#fff'; c.lineWidth = 2; for (const s of [24, 13]) { c.beginPath(); c.roundRect(-s, -s, s * 2, s * 2, 4); c.fill(); c.stroke(); } c.restore();
    const col = this.aegis > 0 ? PODS.Aegis : accent; c.save(); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
    for (const [w, a, k] of [[30, 0.16, col], [15, 0.4, col], [4, 1, '#fff']]) { c.lineWidth = w; c.globalAlpha = a; c.strokeStyle = k; c.beginPath(); c.arc(m.x, m.y, RING, this.a - this.half, this.a + this.half); c.stroke(); }
    c.restore(); c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const p of this.packets) {
      const k = p.back ? '#8fd8ff' : p.heavy ? '#ffb45e' : '#ff5a68', w = p.heavy ? 36 : 28, h = p.heavy ? 15 : 12; glow(c, p.x, p.y, w * 1.6, k, 0.55);
      c.fillStyle = '#140a10'; c.strokeStyle = k; c.lineWidth = p.heavy && p.hits > 1 ? 4 : 2; c.beginPath(); c.roundRect(p.x - w, p.y - h, w * 2, h * 2, 5); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = `600 ${p.heavy ? 19 : 16}px "Barlow Condensed", sans-serif`; c.fillText(p.heavy ? 'OVERFLOW' : '0xERR', p.x, p.y + 1);
    }
    for (const o of this.pods) {
      const k = PODS[o.kind]; glow(c, o.x, o.y, 60, k, 0.7); c.fillStyle = k; c.beginPath(); c.arc(o.x, o.y, 21 + Math.sin(this.time * 6) * 2, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.font = '600 18px "Barlow Condensed", sans-serif'; c.fillText(o.kind, o.x, o.y + 36);
      c.strokeStyle = '#0b0c16'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); // plus, arc or clock hands
      if (o.kind === 'Repair') { c.moveTo(o.x - 9, o.y); c.lineTo(o.x + 9, o.y); c.moveTo(o.x, o.y - 9); c.lineTo(o.x, o.y + 9); } else if (o.kind === 'Aegis') c.arc(o.x, o.y + 4, 11, Math.PI * 1.1, Math.PI * 1.9); else { c.moveTo(o.x, o.y - 10); c.lineTo(o.x, o.y); c.lineTo(o.x + 7, o.y + 4); } c.stroke();
    }
    c.restore();
  }
}
