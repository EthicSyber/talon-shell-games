// Stage 5. The eye at the centre of it all, in three phases.
import { TAU, field, clamp, rand, pick, turn, dist, glow, beam, emblem, GLYPHS } from '../engine.js';

const SHIELD = 118;
export default class Quantum {
  constructor(g) {
    Object.assign(this, { g, x: field.W / 2, y: field.H - 110, orbs: [], keys: [], safe: 1.5, proxy: 0, time: 0, lift: 62, look: 0, hitT: 0 });
    this.abilities = {
      q: { name: 'EMP', cooldown: 12, use: () => { g.play('emp'); g.fx.ring(this.x, this.y, '#fff', 700, 0.6); g.fx.stamp(this.x, this.y, 4); g.add(this.orbs.length * 10); this.orbs = []; } },
      e: { name: 'Proxy shield', cooldown: 16, use: () => { this.proxy = 3; g.play('level'); } },
    };
    this.start();
  }
  get mid() { return { x: field.W / 2, y: field.H * 0.43 }; }
  get phase() { return (this.g.level - 1) % 3 + 1; }
  get pace() { return 1 + Math.floor((this.g.level - 1) / 3) * 0.25; }
  start() {
    this.hp = 1; this.orbs = []; this.keys = []; this.sweep = rand(TAU); this.warm = 2; this.aim = 2; this.ring = 5; this.spin = this.spin || 0; this.dir = 1; this.flip = 5;
    this.arcs = this.phase === 1 ? [{ a: 0, w: 1.15 }, { a: Math.PI, w: 0.8 }] : this.phase === 3 ? [0, 1, 2].map(i => ({ a: i * TAU / 3, w: 0.66 })) : [];
    if (this.phase === 2) { this.codes = 2; this.code(); }
  }
  code() {
    this.kill = []; while (this.kill.length < 4) { const k = pick(GLYPHS); if (!this.kill.includes(k)) this.kill.push(k); }
    this.found = 0; const R = Math.min(field.W / 2 - 45, 330);
    this.keys = this.kill.map((glyph, i) => ({ glyph, a: i * TAU / 4 + rand(-0.3, 0.3), rx: R * rand(0.72, 1), ry: Math.min(field.H * 0.36, 260) * rand(0.75, 1), i }));
    for (const k of this.keys) this.place(k, 0);
  }
  place(k, dt) { k.a += 0.22 * dt * this.pace; k.x = this.mid.x + Math.cos(k.a) * k.rx; k.y = Math.max(field.foot ? 215 : 155, this.mid.y + 20 + Math.sin(k.a) * k.ry); }
  status() {
    const s = { level: 'Phase', goal: ['Shoot the eye through the gaps', 'Fly through the kill code in order', 'Finish it'][this.phase - 1] };
    return this.phase === 2 ? { ...s, key: this.kill, found: this.found } : s;
  }
  strike(n) { if (this.safe > 0 || this.proxy > 0) return; this.safe = 1.2; this.g.hurt(n, this.x, this.y); }
  shoot(a, v) { const m = this.mid; this.orbs.push({ x: m.x + Math.cos(a) * 62, y: m.y + Math.sin(a) * 62, vx: Math.cos(a) * v * this.pace, vy: Math.sin(a) * v * this.pace }); }
  get beams() { return this.phase === 2 ? [0, Math.PI] : this.phase === 3 ? [0] : []; }
  update(dt) {
    const m = this.mid, { ptr, fx } = this.g, ph = this.phase; this.time += dt; this.safe -= dt; this.proxy -= dt; this.warm -= dt; this.hitT -= dt;
    const dx = ptr.x - this.x, dy = ptr.y - this.y, d = Math.hypot(dx, dy), go = Math.min(d, Math.min(d * 12, 640) * dt); if (d > 0.5) { this.x += dx / d * go; this.y += dy / d * go; }
    this.x = clamp(this.x, 20, field.W - 20); this.y = clamp(this.y, 90, field.H - 30 - field.foot);
    const mine = Math.atan2(this.y - m.y, this.x - m.x), far = dist(this, m); if (far < 95) { this.x = m.x + Math.cos(mine) * 95; this.y = m.y + Math.sin(mine) * 95; }
    this.look += turn(mine, this.look) * Math.min(1, dt * 6);

    if ((this.flip -= dt) <= 0) { this.flip = rand(4, 7); if (ph === 3) this.dir *= -1; }
    this.spin += dt * (ph === 3 ? 1.15 : 0.75) * this.dir * this.pace;
    this.blocked = far > SHIELD && this.arcs.some(o => Math.abs(turn(mine, o.a + this.spin)) < o.w);
    this.firing = ph !== 2 && ptr.held;
    if (this.firing) {
      if (Math.floor(this.time * 10) !== Math.floor((this.time - dt) * 10)) this.g.play(this.blocked ? 'tick' : 'hit');
      if (!this.blocked) { this.hp -= dt / (ph === 3 ? 15 : 12); this.hitT = 0.1; this.g.add(200 * dt); if (Math.random() < 0.4) fx.burst(m.x, m.y, '#ffd0a0', 3, 260); }
    }
    if (ph !== 2 && (this.aim -= dt) <= 0) { this.aim = (ph === 3 ? 1.1 : 1.35) / this.pace; for (const s of ph === 3 ? [-0.22, 0, 0.22] : [0]) this.shoot(mine + s, 235); }
    if ((this.ring -= dt) <= 0) { this.ring = 5.5; const o = rand(TAU), n = ph === 2 ? 8 : 12; for (let i = 0; i < n; i++) this.shoot(o + i * TAU / n, 150); this.g.play('bad'); }
    for (const o of this.orbs) { o.x += o.vx * dt; o.y += o.vy * dt; if (dist(o, this) < 21) { o.dead = true; this.strike(10); } if (o.x < -30 || o.y < -30 || o.x > field.W + 30 || o.y > field.H + 30) o.dead = true; }
    this.orbs = this.orbs.filter(o => !o.dead);
    if (this.beams.length) {
      this.sweep += dt * (ph === 3 ? -0.5 : 0.55) * this.pace * clamp(1 - this.warm, 0.15, 1);
      if (this.warm <= 0) for (const b of this.beams) { const t = turn(mine, b + this.sweep); if (Math.abs(t) < 1.5 && Math.abs(Math.sin(t)) * far < 19) this.strike(14); }
    }
    if (ph === 2) {
      for (const k of this.keys) {
        this.place(k, dt); if (k.got || dist(k, this) > 36) continue;
        if (k.i === this.found) {
          k.got = true; this.found++; this.hp = clamp(this.hp - 1 / 8, 0, 1); this.g.add(250, k.x, k.y - 30); this.g.play('good'); fx.ring(k.x, k.y, '#fff', 80); fx.burst(k.x, k.y, this.g.accent, 18);
          if (this.found === 4) { if (--this.codes) this.code(); else this.hp = 0; break; }
        } else if (!(k.nag > this.time)) { k.nag = this.time + 1; fx.say(k.x, k.y - 34, `${this.kill[this.found]} first`, '#ffb3a8', 22); }
      }
    }
    if (this.hp <= 0 && this.g.health > 0) {
      fx.burst(m.x, m.y, '#ffb45e', 70, 560); fx.ring(m.x, m.y, '#fff', 460, 0.9); fx.jolt(20); fx.blink('#ffd9a0', 0.5); this.g.play('kill'); this.safe = 2; this.g.add(1000);
      if (this.g.levelUp(this.phase === 3 ? 'Eye destroyed' : 'Shell cracked')) { this.g.heal(30); this.start(); }
    }
  }
  draw(c) {
    const m = this.mid, { accent } = this.g, hot = this.phase === 3 ? '#ff3b46' : accent;
    for (const b of this.beams) {
      const a = b + this.sweep, R = field.W + field.H;
      if (this.warm > 0) { c.strokeStyle = '#ff6a6a'; c.globalAlpha = 0.6; c.lineWidth = 2; c.setLineDash([10, 10]); c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + Math.cos(a) * R, m.y + Math.sin(a) * R); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      else beam(c, m.x, m.y, m.x + Math.cos(a) * R, m.y + Math.sin(a) * R, '#ff3b46', 9);
    }
    if (this.firing) {
      const a = Math.atan2(this.y - m.y, this.x - m.x), r = this.blocked ? SHIELD : 40, end = { x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r };
      beam(c, this.x, this.y, end.x, end.y, this.blocked ? '#9aa3b8' : '#8fd8ff', this.blocked ? 2 : 4); glow(c, end.x, end.y, 40, '#ffffff', 0.7);
    }
    // The eye: lashes of light, iris, slit pupil that follows her, and lids that close as it weakens.
    glow(c, m.x, m.y, 200, hot, 0.55); c.save(); c.translate(m.x, m.y);
    for (let i = 0; i < 28; i++) { const a = i * TAU / 28 - this.time * 0.15, r = 72 + (i % 2) * 12 + Math.sin(this.time * 3 + i) * 4; c.strokeStyle = hot; c.globalAlpha = 0.6; c.lineWidth = 3; c.beginPath(); c.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); } c.globalAlpha = 1;
    c.beginPath(); c.arc(0, 0, 58, 0, TAU); c.fillStyle = this.hitT > 0 ? '#5a2a20' : '#170a10'; c.fill(); c.strokeStyle = hot; c.lineWidth = 4; c.stroke(); c.clip();
    c.save(); c.translate(Math.cos(this.look) * 17, Math.sin(this.look) * 17);
    const g = c.createRadialGradient(0, 0, 5, 0, 0, 36); g.addColorStop(0, '#fff3d6'); g.addColorStop(0.35, '#ffb45e'); g.addColorStop(1, hot); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 35, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(60,5,10,.5)'; c.lineWidth = 1.5; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; c.beginPath(); c.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); c.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); c.stroke(); }
    c.fillStyle = '#0b0508'; c.beginPath(); c.ellipse(0, 0, 8, 24, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-9, -12, 4, 0, TAU); c.fill(); c.restore();
    const lid = 20 + (1 - this.hp) * 8; c.fillStyle = '#241019'; c.strokeStyle = hot; c.lineWidth = 3;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-60, s * 60); c.lineTo(-60, s * 14); c.quadraticCurveTo(0, s * (76 - lid * 1.4), 60, s * 14); c.lineTo(60, s * 60); c.closePath(); c.fill(); c.stroke(); } c.restore();
    c.save(); c.lineCap = 'butt'; for (const o of this.arcs) for (const [w, a, k] of [[20, 0.25, '#ffb45e'], [8, 1, '#ffb45e'], [2, 1, '#fff']]) { c.lineWidth = w; c.globalAlpha = a; c.strokeStyle = k; c.beginPath(); c.arc(m.x, m.y, SHIELD, o.a + this.spin - o.w, o.a + this.spin + o.w); c.stroke(); } c.restore();
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const k of this.keys) if (!k.got) {
      const on = k.i === this.found; glow(c, k.x, k.y, on ? 70 : 40, on ? '#ffffff' : accent, on ? 0.6 : 0.35); c.fillStyle = '#120a10'; c.strokeStyle = on ? '#fff' : accent; c.lineWidth = on ? 3 : 1.5; c.beginPath(); c.arc(k.x, k.y, 25, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = on ? '#fff' : accent; c.font = '700 26px "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif'; c.fillText(k.glyph, k.x, k.y + 1);
    } c.restore();
    for (const o of this.orbs) { glow(c, o.x, o.y, 30, '#ff3b46', 0.9); c.fillStyle = '#ffe3d6'; c.beginPath(); c.arc(o.x, o.y, 6, 0, TAU); c.fill(); }
    const w = Math.min(380, field.W - 60); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(m.x - w / 2, field.H - 24 - field.foot, w, 8); c.fillStyle = '#ffb45e'; c.fillRect(m.x - w / 2, field.H - 24 - field.foot, w * Math.max(0, this.hp), 8);
    c.fillStyle = '#fff'; c.font = '600 17px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText('Quantum Entity', m.x, field.H - 32 - field.foot);
    if (this.proxy > 0) { c.strokeStyle = '#8fd8ff'; c.lineWidth = 3; c.beginPath(); c.arc(this.x, this.y, 40, 0, TAU); c.stroke(); }
    if (this.safe <= 0 || Math.floor(this.time * 14) % 2) emblem(c, this.x, this.y, '#8fd8ff', 0.85, clamp((this.g.ptr.x - this.x) / 300, -0.4, 0.4));
  }
}
