// Stage 1. Widows climb down the screen; stop them before they reach the firewall. The waves never end.
import { TAU, field, clamp, lerp, rand, glow, beam, emblem } from '../engine.js';
import { figure, loop } from '../sprites.js';

const KINDS = {
  widow:   { hp: 50,  size: 17, speed: 46, pay: 1, points: 100, colour: '#ff3b46' },
  skitter: { hp: 25,  size: 11, speed: 92, pay: 1, points: 140, colour: '#ff6a4d', look: 'r' },
  brute:   { hp: 220, size: 29, speed: 27, pay: 3, points: 350, colour: '#a564ff', look: 's' },
  brood:   { hp: 110, size: 22, speed: 40, pay: 2, points: 250, colour: '#7fe3ff', look: 'c', young: 3 },  // from wave 6: bursts into skitters
  matriarch: { hp: 900, size: 54, speed: 15, pay: 8, points: 2000, colour: '#ff3b46', look: 'r' },         // every fifth wave: drops skitters as she comes
};

export default class Defense {
  constructor(g) {
    Object.assign(this, { g, bugs: [], shots: [], x: field.W / 2, cool: 0, tokens: 0, damage: 25, hot: 0, rate: 0.2, barrels: 1, overdrive: 0, time: 0 });
    this.abilities = {
      q: { name: 'EMP', cooldown: 15, use: () => this.emp() },
      e: { name: 'Overdrive', cooldown: 8, use: () => this.boost(), note: '1 token' },
    };
    this.start();
  }
  get floor() { return field.H - field.foot - (field.foot ? 34 : 78); }
  start() {
    const n = this.g.level;
    const mix = i => (n >= 3 && i % 7 === 5 ? 'brute' : n >= 6 && i % 5 === 3 ? 'brood' : n >= 2 && i % 3 === 1 ? 'skitter' : n >= 9 && i % 4 === 0 ? 'brute' : 'widow');
    this.queue = Array.from({ length: Math.min(60, 7 + n * 3) }, (_, i) => mix(i));
    if (n % 5 === 0) this.queue.splice(4, 0, 'matriarch');
    this.gap = 1; this.total = this.queue.length; this.stopped = 0;
  }
  status() { return { level: 'Wave', goal: `${this.total - this.stopped} ${this.total - this.stopped === 1 ? 'widow' : 'widows'} left`, extra: `${this.tokens} tokens` }; }
  emp() {
    const { fx } = this.g; this.g.play('emp'); fx.ring(this.x, this.floor, '#a9e4ff', field.W, 0.7); fx.blink('#a9e4ff', 0.25); fx.stamp(field.W / 2, field.H * 0.45, 7);
    for (const b of this.bugs) { this.wound(b, 50); b.stun = 1.6; }
  }
  boost() {
    if (this.tokens < 1) { this.g.fx.say(this.x, this.floor - 60, 'Needs 1 token', '#ffb3a8'); return false; }
    this.tokens--; this.overdrive = 5; this.g.play('level'); this.g.fx.say(this.x, this.floor - 60, 'Double damage', '#a9e4ff', 26);
  }
  spawn(kind, x = rand(50, field.W - 50), y = -30) {
    const k = KINDS[kind], n = this.g.level, hp = k.hp * (1 + n * 0.05) * 1.2 ** Math.max(0, n - 4); // past wave 4 they toughen faster than you do
    this.bugs.push({ kind, ...k, hp, max: hp, lay: 2.5, x, home: x, y, speed: k.speed * (1 + Math.min(n, 20) * 0.085) * rand(0.85, 1.15), phase: rand(TAU), stun: 0, hurt: 0 });
  }
  wound(b, n) {
    b.hp -= n; b.hurt = 0.1;
    if (b.hp > 0) return this.g.play('hit');
    b.dead = true; this.tokens += b.pay; this.stopped++; this.g.add(b.points, b.x, b.y);
    this.g.play('kill'); this.g.fx.burst(b.x, b.y, b.colour, 12 + b.size, 260); this.g.fx.ring(b.x, b.y, b.colour, b.size * 3);
    if (b.young) this.hatch(b, b.young); if (b.kind === 'matriarch') { this.g.fx.jolt(16); this.g.fx.say(b.x, b.y - 40, 'Matriarch down', '#fff', 34); }
  }
  hatch(b, count) { for (let i = 0; i < count; i++) { this.total++; this.spawn('skitter', clamp(b.x + (i - (count - 1) / 2) * 44, 40, field.W - 40), b.y); } }
  update(dt) {
    const { ptr } = this.g; this.time += dt;
    this.x = lerp(this.x, clamp(ptr.x, 30, field.W - 30), 1 - Math.exp(-18 * dt));
    this.overdrive = Math.max(0, this.overdrive - dt); this.cool -= dt;
    if (ptr.held && this.cool <= 0) {
      this.cool = this.rate; this.g.play('laser');
      for (let i = 0; i < this.barrels; i++) this.shots.push({ x: this.x + (i - (this.barrels - 1) / 2) * 20, y: this.floor - 20, power: this.damage * (this.overdrive ? 2 : 1) });
    }
    this.gap -= dt;
    if (this.queue.length && this.gap <= 0 && this.bugs.length < Math.min(26, 5 + this.g.level * 2)) { this.spawn(this.queue.shift()); this.gap = Math.max(0.28, 1.25 - this.g.level * 0.12) * rand(0.7, 1.3); }
    for (const s of this.shots) {
      s.y -= 950 * dt;
      const hit = this.bugs.find(b => !b.dead && Math.abs(b.x - s.x) < b.size + 9 && Math.abs(b.y - s.y) < b.size + 16);
      if (hit) { s.dead = true; this.g.fx.burst(s.x, s.y, '#e9f8ff', 4, 140); this.wound(hit, s.power); }
    }
    for (const b of [...this.bugs]) {
      b.hurt -= dt; if (b.stun > 0) { b.stun -= dt; continue; }
      b.phase += dt * (b.kind === 'skitter' ? 5 : 3); b.y += b.speed * dt * (0.75 + 0.4 * Math.sin(b.phase * 1.3));
      if (b.kind === 'matriarch') { b.x = clamp(b.home + Math.sin(b.phase * 0.17) * field.W * 0.3, 90, field.W - 90); if ((b.lay -= dt) <= 0 && b.y > 60) { b.lay = 2.8; this.hatch(b, 1); } }
      if (b.kind === 'skitter') b.x = clamp(b.home + Math.sin(b.phase * 0.6) * 90, 25, field.W - 25);
      if (b.y > this.floor && !b.dead) { b.dead = true; this.stopped++; this.g.hurt({ brute: 25, matriarch: 60 }[b.kind] || 12, b.x, this.floor); }
    }
    this.bugs = this.bugs.filter(b => !b.dead); this.shots = this.shots.filter(s => !s.dead && s.y > -30);
    if (!this.queue.length && !this.bugs.length && this.g.health > 0) this.waveOver();
  }
  waveOver() {
    this.shots = [];
    if (!this.g.levelUp('Wave clear')) return;
    this.g.shop(() => `${this.tokens} tokens to spend`, [
      { name: 'Hotter bolts', text: 'Each bolt does 10 more damage.', cost: () => 4 + this.hot * 3, ok: () => true, buy: () => { this.damage += 10; this.hot++; } },
      { name: 'Faster trigger', text: 'Fire a quarter faster.', cost: () => 5, ok: () => this.rate > 0.09, buy: () => { this.rate *= 0.75; } },
      { name: 'Extra barrel', text: 'One more bolt, side by side.', cost: () => 6 + this.barrels * 3, ok: () => this.barrels < 4, buy: () => { this.barrels++; } },
      { name: 'Patch the firewall', text: 'Restore 30% of the firewall.', cost: () => 3, ok: () => this.g.health < 100, buy: () => this.g.heal(30) },
    ].map(i => ({ ...i, can: () => i.ok() && this.tokens >= i.cost(), take: () => { this.tokens -= i.cost(); i.buy(); } })), () => this.start());
  }
  draw(c) {
    const { accent, health } = this.g, y = this.floor + (field.foot ? 20 : 14), n = 24, w = field.W / n;
    for (let i = 0; i < n; i++) {
      const lit = (i + 0.5) / n < health / 100; c.fillStyle = lit ? accent : '#ff3b46'; c.globalAlpha = lit ? 0.75 : 0.18;
      c.fillRect(i * w + 2, y, w - 4, 7); c.globalAlpha *= 0.3; c.fillRect(i * w + 2, y + 11, w - 4, 4);
    }
    c.globalAlpha = 1;
    for (const b of this.bugs) spider(c, b);
    for (const s of this.shots) beam(c, s.x, s.y, s.x, s.y + 22, this.overdrive ? '#ffd9a0' : accent, 3);
    emblem(c, this.x, this.floor - 6, this.overdrive ? '#ffb45e' : accent, 1.15, clamp((this.g.ptr.x - this.x) / 400, -0.35, 0.35));
  }
}

/** A black widow seen from above, head down, from CipherCoffee's picture (tools/make-widows.py). look: '' black, s shadow, c cloaked, r Shadow Widow's red. */
export function spider(c, b) {
  const s = b.size, name = `b_top${b.look || ''}`, i = loop(name, b.phase, 7), k = s / 46, dim = b.look === 'c' && !b.loose ? 0.62 + 0.38 * Math.sin(b.phase * 0.9) : 1;
  c.save(); c.strokeStyle = 'rgba(220,230,255,.22)'; c.lineWidth = 1; if (!b.loose) { c.beginPath(); c.moveTo(b.x, 0); c.lineTo(b.x, b.y - s); c.stroke(); }
  glow(c, b.x, b.y, s * 3, b.stun > 0 ? '#a9e4ff' : b.colour, 0.34 * dim); c.translate(b.x, b.y); c.save(); c.rotate(b.turn || 0); figure(c, name, i, 0, s * 0.5, k, false, dim); if (b.hurt > 0 || (b.stun > 0 && !b.loose)) { c.globalCompositeOperation = 'lighter'; figure(c, name, i, 0, s * 0.5, k, false, b.hurt > 0 ? 1 : 0.5); } c.restore();
  if (b.hp < b.max) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(-s, -s * 2.5, s * 2, 3); c.fillStyle = b.colour; c.fillRect(-s, -s * 2.5, s * 2 * Math.max(0, b.hp / b.max), 3); }
  c.restore();
}
