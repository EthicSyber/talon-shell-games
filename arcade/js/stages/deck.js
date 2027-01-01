// Widow's Hand, the card mode. Talon's abilities are cards; each fight won adds one to the deck, and the deck carries on to the next stage.
import { field, clamp, pick, glow, beam, TAU } from '../engine.js';
import { figure, loop, once } from '../sprites.js';
import { scenery, ground } from '../scenery.js';
import { CARDS, START, EXTRA, HORDE, FIGHTS, describe } from './deck-cards.js';

const SETS = {
  agent: { idle: 'r_idle', hit: 'r_slash', hurt: 'r_hurt', dead: 'r_dead' }, blade: { idle: 'r_ronin', hit: 'r_thrust', hurt: 'r_hurt', dead: 'r_dead' },
  widow: { idle: 'w_idle', hit: 'w_bolt', alt: 'w_kick', hurt: 'w_hurt', dead: 'w_dead' }, ultimate: { idle: 'x_idle', hit: 'x_rush', hurt: 'x_hurt', dead: 'x_dead' },
};
const font = (c, n, w = 700) => { c.font = `${w} ${n}px "Barlow Condensed", sans-serif`; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const read = m => { const [n, k] = m.slice(1).split(',').map(Number); return { kind: m[0], n, k }; };

export default class Deck {
  constructor(g, def) {
    this.g = g; this.def = def; this.t = 0; this.fights = FIGHTS[def.map]; this.queue = []; this.powers = {}; this.phase = 'wait'; this.pose = null; this.lifted = -1; this.trail = []; this.wins = 0;
    const saved = def.n && g.load(`deck-${def.n - 1}`); this.deck = saved ? [...saved] : [...START, ...EXTRA.slice(0, def.n * 3)];
    this.abilities = { e: { name: 'End turn', cooldown: 0.4, use: () => { if (this.phase !== 'you') return false; this.endTurn(); } } }; this.fight();
  }
  status() { return { level: 'Fight', goal: this.phase === 'reward' ? 'Choose a new card' : `Energy ${this.energy} of 3`, extra: `deck of ${this.deck.length}` }; }
  later(t, fn) { this.queue.push({ t, fn }); }
  get alive() { return this.foes.filter(f => f.hp > 0); }
  fight() {
    this.foes = this.fights[Math.min(this.g.level, this.fights.length) - 1].map((id, i) => { const k = HORDE[id]; return { ...k, id, hp: k.hp, max: k.hp, shield: 0, rage: 0, weak: 0, expose: 0, step: i, act: null, t: 0, age: i * 1.7 }; });
    this.pile = shuffle([...this.deck]); this.used = []; this.hand = []; this.powers = { drone: 0, force: 0, plate: 0 }; this.shield = 0; this.target = this.foes[0]; this.place(); this.later(0.7, () => this.newTurn());
  }
  place() {
    const { W, H } = field, tall = field.foot > 0, n = this.foes.length; this.floor = tall ? H * 0.5 : H * 0.54; this.size = tall ? 0.66 : Math.min(0.92, (this.floor - 105) / 265); this.me = { x: tall ? W * 0.18 : W * 0.24, y: this.floor + 20 };
    const from = tall ? W * 0.5 : W * 0.56, to = tall ? W * 0.86 : W * 0.86; this.foes.forEach((f, i) => { f.x = n === 1 ? (tall ? W * 0.7 : W * 0.72) : from + (to - from) * i / (n - 1); f.y = this.floor + (i % 2 ? 6 : 22); }); this.wide = W;
  }
  newTurn() { this.phase = 'you'; this.energy = 3; this.shield = this.powers.plate; for (const f of this.foes) f.plan = read(f.moves[f.step % f.moves.length]); this.draw_(5); this.g.play('tick'); }
  draw_(n) { for (let i = 0; i < n && this.hand.length < 8; i++) { if (!this.pile.length) { this.pile = shuffle(this.used); this.used = []; } if (!this.pile.length) return; this.hand.push({ id: this.pile.pop(), x: field.W * 0.05, y: field.H, a: 0 }); } }
  damage(f, n) { let d = Math.round(n * (f.expose > 0 ? 1.5 : 1)); const stop = Math.min(f.shield, d); f.shield -= stop; d -= stop; f.hp -= d; f.act = 'hurt'; f.t = 0; this.g.play(d ? 'kill' : 'deflect'); const y = f.y - this.tall(f) * 0.6; this.g.fx.say(f.x, y - 30, d ? `−${d}` : 'Blocked', d ? '#fff' : '#9bc4ff', d > 12 ? 40 : 30); this.g.fx.burst(f.x, y, '#8fe4ff', 16, 260); if (d > 12) this.g.fx.jolt(6); if (f.hp <= 0) { f.hp = 0; f.act = 'dead'; this.g.add(120 + f.max * 4, f.x, y - 70); this.g.fx.ring(f.x, y, '#ff5a60', 160); if (this.target === f) this.target = this.alive[0]; } }
  tall(f) { return f.set ? 250 * this.size * (f.big || 1) : f.size * 4.2 * this.size + 40; }
  playCard(i) {
    const h = this.hand[i]; if (this.phase !== 'you' || !h) return; const k = CARDS[h.id]; if (k.cost > this.energy) { this.g.play('bad'); this.g.fx.say(h.x, h.y - 120, 'Not enough energy', '#ff8a80', 26); return; }
    this.energy -= k.cost; this.hand.splice(i, 1); if (!k.power && !k.once) this.used.push(h.id); this.lifted = -1; this.phase = 'act'; this.pose = { name: k.pose[0], t: 0, time: 0.42, hit: !!k.hit }; const to = this.target?.hp > 0 ? this.target : this.alive[0];
    this.g.play(k.hit ? 'laser' : 'good'); const y = this.me.y - 150 * this.size;
    if (k.hit) for (let q = 0; q < (k.times || 1); q++) this.later(0.2 + q * 0.13, () => { const who = k.all ? this.alive : [to.hp > 0 ? to : this.alive[0]].filter(Boolean); for (const f of who) { this.trail.push({ x: f.x, y: f.y - this.tall(f) * 0.55, t: 0, colour: k.colour }); this.damage(f, k.hit + this.powers.force); if (k.expose && f.hp > 0) { f.expose += k.expose; } } });
    this.later(0.25, () => {
      if (k.shield) { this.shield += k.shield; this.g.play('deflect'); this.g.fx.say(this.me.x, y - 40, `+${k.shield} shield`, '#9bc4ff', 28); this.g.fx.ring(this.me.x, y, '#5a9bff', 110); }
      if (k.weak) for (const f of this.alive) { f.weak += k.weak; this.g.fx.ring(f.x, f.y - 90, '#5affe0', 90); } if (k.heal) { this.g.heal(k.heal); this.g.fx.say(this.me.x, y - 40, `+${k.heal} firewall`, '#9dffb8', 28); } if (k.energy) this.energy += k.energy; if (k.draw) this.draw_(k.draw);
      if (k.power) { this.powers[k.power] += k.n; if (k.power === 'plate') this.shield += k.n; this.g.fx.ring(this.me.x, y, '#ff7ae0', 140); this.g.play('level'); }
    });
    this.later(0.3 + (k.times || 1) * 0.13, () => { if (!this.alive.length) this.won(); else this.phase = 'you'; });
  }
  endTurn() {
    this.phase = 'foe'; this.used.push(...this.hand.map(h => h.id)); this.hand = []; this.lifted = -1; let t = 0.25;
    if (this.powers.drone) { this.later(t, () => { const f = pick(this.alive); if (f) { this.trail.push({ x: f.x, y: f.y - this.tall(f) * 0.5, t: 0, colour: '#ff7ae0' }); this.damage(f, this.powers.drone); } if (!this.alive.length) { this.queue = []; this.later(0.4, () => this.won()); } }); t += 0.5; }
    for (const f of this.foes) {
      if (f.hp <= 0) continue; const m = f.plan, hits = m.kind === 'x' ? m.k : m.kind === 'h' || m.kind === 'b' ? 1 : 0;
      this.later(t, () => { if (f.hp <= 0) return; f.shield = 0; f.act = 'hit'; f.t = 0; f.step++; if (m.kind === 's' || m.kind === 'b') { f.shield = m.kind === 'b' ? m.k : m.n; this.g.fx.ring(f.x, f.y - 90, '#9bc4ff', 90); } if (m.kind === 'r') { f.rage += m.n; this.g.fx.say(f.x, f.y - this.tall(f) - 10, `Rage +${m.n}`, '#ff8a80', 28); } });
      for (let q = 0; q < hits; q++) this.later(t + 0.22 + q * 0.18, () => { if (f.hp > 0) this.struck(this.strength(f, m)); }); t += 0.45 + hits * 0.18;
      this.later(t, () => { f.weak = Math.max(0, f.weak - 1); f.expose = Math.max(0, f.expose - 1); });
    }
    this.later(t + 0.15, () => { if (!this.g.over) this.newTurn(); });
  }
  strength(f, m = f.plan) { return Math.max(1, Math.round((m.n + f.rage) * (f.weak > 0 ? 0.65 : 1))); }
  struck(n) { const stop = Math.min(this.shield, n), d = n - stop, y = this.me.y - 150 * this.size; this.shield -= stop; if (stop && !d) { this.g.play('deflect'); this.g.fx.say(this.me.x, y - 40, 'Blocked', '#9bc4ff', 28); this.pose = { name: 't_shield', t: 0, time: 0.4 }; return; } this.pose = { name: 't_dead', t: 0, time: 0.4, cap: 2 }; this.g.hurt(d, this.me.x, y); }
  won() {
    this.wins++; this.queue = []; const last = this.g.level >= this.fights.length; if (last) this.g.save(`deck-${this.def.n}`, this.deck); this.g.heal(last ? 0 : 18); this.phase = 'reward'; const pool = Object.keys(CARDS).filter(k => !['jab', 'guard'].includes(k));
    this.offer = shuffle(pool).slice(0, 3); this.lifted = -1; this.pose = { name: 't_win', t: 0, time: 1, hold: true }; if (last) { this.phase = 'over'; this.g.levelUp('Fight won'); }
  }
  choose(i) { if (i < 3) { this.deck.push(this.offer[i]); this.g.play('good'); } this.offer = null; this.phase = 'wait'; this.pose = null; if (this.g.levelUp('Card added')) this.fight(); }
  /* ---------- Layout and input ---------- */
  slots() {
    const { W, H, foot } = field, tall = foot > 0, n = this.hand.length, w = tall ? 124 : 136, h = tall ? 186 : 196, room = W - (tall ? 20 : 330), gap = Math.min(w + 8, (room - w) / Math.max(1, n - 1)), left = (tall ? W / 2 : W / 2 - 60) - gap * (n - 1) / 2, y = H - foot - h / 2 - (tall ? 26 : 18);
    return this.hand.map((_, i) => ({ x: left + gap * i, y, w, h }));
  }
  offers() { const { W, H, foot } = field, tall = foot > 0, w = Math.min(190, (W - 40) / 3 - 8), h = w * 1.45, y = tall ? H * 0.44 : H * 0.47; return [0, 1, 2].map(i => ({ x: W / 2 + (i - 1) * (w + 14), y, w, h })).concat({ x: W / 2, y: y + h / 2 + 52, w: 200, h: 48 }); }
  over(list, p) { let best = -1; list.forEach((r, i) => { if (Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.y - r.y) < r.h / 2 + 10) best = i; }); return best; }
  update(dt) {
    const p = this.g.ptr; this.t += dt; if (this.wide !== field.W) this.place(); if (this.pose && (this.pose.t += dt) > this.pose.time && !this.pose.hold) this.pose = null; for (const f of this.foes) { f.t += dt; f.age += dt; if (f.act && f.act !== 'dead' && f.t > 0.5) f.act = null; } for (const s of this.trail) s.t += dt * 4; this.trail = this.trail.filter(s => s.t < 1);
    for (const q of this.queue) q.t -= dt; const due = this.queue.filter(q => q.t <= 0).sort((a, b) => a.t - b.t); this.queue = this.queue.filter(q => q.t > 0); for (const q of due) q.fn(); if (this.phase === 'over') return;
    const digit = [1, 2, 3, 4, 5, 6, 7, 8].find(n => p.fresh.has(`Digit${n}`));
    if (this.phase === 'reward') { const at = this.over(this.offers(), p); this.lifted = at; if (p.tapped && at >= 0) this.choose(at); else if (digit && digit < 5) this.choose(digit - 1); return; }
    const S = this.slots(); this.hand.forEach((h, i) => { const up = i === this.lifted; h.x += (S[i].x - h.x) * Math.min(1, dt * 14); h.y += (S[i].y - (up ? 44 : 0) - h.y) * Math.min(1, dt * 14); });
    if (this.phase !== 'you') return; const i = this.over(S.map((s, k) => (k === this.lifted ? { ...s, y: s.y - 30, h: s.h + 30 } : s)), p);
    if (!p.touch) this.lifted = i; if (digit) return this.playCard(digit - 1);
    if (p.tapped) { const f = this.alive.find(f => Math.abs(f.x - p.x) < 70 && p.y < f.y + 20 && p.y > f.y - this.tall(f) - 30); if (i >= 0) { if (!p.touch || this.lifted === i) this.playCard(i); else { this.lifted = i; this.g.play('tick'); } } else if (f) { this.target = f; this.g.play('tick'); } }
  }
  /* ---------- Drawing ---------- */
  card(c, id, x, y, w, h, { lit, dim, cost = true, key } = {}) {
    const k = CARDS[id], s = w / 136; c.save(); c.translate(x - w / 2, y - h / 2); c.beginPath(); c.roundRect(0, 0, w, h, 9 * s); if (lit) { c.save(); c.shadowColor = k.colour; c.shadowBlur = 26; c.fillStyle = '#0a1019'; c.fill(); c.restore(); } c.save(); c.clip();
    const g = c.createRadialGradient(w / 2, h * 0.32, 4, w / 2, h * 0.34, h * 0.62); g.addColorStop(0, k.colour); g.addColorStop(0.55, '#14283a'); g.addColorStop(1, '#0a1019'); c.fillStyle = '#0a1019'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.55; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    figure(c, k.pose[0], k.pose[1], w * 0.46, h * 0.78, 0.6 * s); const v = c.createLinearGradient(0, h * 0.4, 0, h); v.addColorStop(0, 'rgba(7,7,13,0)'); v.addColorStop(0.42, 'rgba(7,7,13,.93)'); c.fillStyle = v; c.fillRect(0, h * 0.4, w, h * 0.6); c.restore();
    c.strokeStyle = lit ? '#fff' : k.colour; c.lineWidth = lit ? 3 : 2; c.beginPath(); c.roundRect(0, 0, w, h, 9 * s); c.stroke(); c.textAlign = 'center'; c.fillStyle = '#fff'; font(c, 22 * s); c.fillText(k.name, w / 2, h * 0.67, w - 12);
    font(c, 16.5 * s, 600); c.fillStyle = '#d5dbef'; let ly = h * 0.67 + 19 * s; for (const line of describe(k, this.powers.force || 0)) for (const part of this.wrap(c, line, w - 14)) { c.fillText(part, w / 2, ly); ly += 16.5 * s; }
    if (cost) { c.fillStyle = '#07070d'; c.strokeStyle = '#ffd76a'; c.lineWidth = 2; c.beginPath(); c.arc(18 * s, 18 * s, 14 * s, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ffd76a'; font(c, 23 * s); c.fillText(k.cost, 18 * s, 26 * s); } if (key && !field.foot) { font(c, 15, 600); c.fillStyle = 'rgba(255,255,255,.6)'; c.textAlign = 'right'; c.fillText(key, w - 8, 18); }
    if (dim) { c.fillStyle = 'rgba(7,7,13,.55)'; c.beginPath(); c.roundRect(0, 0, w, h, 9 * s); c.fill(); } c.restore();
  }
  wrap(c, text, w) { const out = ['']; for (const q of text.split(' ')) { const a = `${out.at(-1)} ${q}`.trim(); if (c.measureText(a).width > w && out.at(-1)) out.push(q); else out[out.length - 1] = a; } return out; }
  plate(c, x, y, w, hp, max, shield, name) { c.fillStyle = 'rgba(7,7,13,.8)'; c.fillRect(x - w / 2 - 3, y - 3, w + 6, 15); c.fillStyle = shield ? '#5a9bff' : '#ff3b46'; c.fillRect(x - w / 2, y, w * hp / max, 9); c.textAlign = 'center'; font(c, 19); c.fillStyle = '#fff'; c.strokeStyle = 'rgba(7,7,13,.9)'; c.lineWidth = 4; const s = `${name ? `${name}  ` : ''}${hp}${shield ? `  +${shield} shield` : ''}`; c.strokeText(s, x, y + 30); c.fillText(s, x, y + 30); }
  foe(c, f) {
    const dead = f.hp <= 0, a = dead ? clamp(1.6 - f.t, 0, 1) : 1, h = this.tall(f), step = f.act === 'hit' ? Math.sin(Math.min(1, f.t / 0.45) * Math.PI) * -70 : f.act === 'hurt' ? Math.sin(f.t * 40) * 6 : 0; if (a <= 0) return;
    if (f === this.target && !dead && this.phase !== 'reward' && this.alive.length > 1) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.globalAlpha = 0.8; c.beginPath(); c.ellipse(f.x, f.y, 62, 15, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    if (f.set) { const S = SETS[f.set], k = this.size * (f.big || 1); let n = S.idle, i = loop(n, f.age, 10); if (dead) { n = S.dead; i = once(n, f.t, 0.9); } else if (f.act === 'hit') { n = S.alt && f.step % 2 ? S.alt : S.hit; i = once(n, f.t, 0.45); } else if (f.act === 'hurt') { n = S.hurt; i = once(n, f.t, 0.5); } else if (f.id === 'ultimate' && f.age < 1.5) { n = 'w_change'; i = once(n, f.age, 1.5); } figure(c, n, i, f.x + step, f.y, k, true, a); }
    else { c.save(); c.globalAlpha = a; const s = f.size * this.size; glow(c, f.x, f.y - 20, s * 3, f.colour, 0.4); const n = `b_${dead ? 'gone' : f.act === 'hit' ? 'rear' : 'side'}${f.look}`, i = dead ? once(n, f.t, 1.2) : f.act === 'hit' ? once(n, f.t, 0.3) : loop(n, f.age, 7); figure(c, n, i, f.x + step, f.y, s / 48, true); if (f.act === 'hurt') { c.globalCompositeOperation = 'lighter'; figure(c, n, i, f.x + step, f.y, s / 48, true); } c.restore(); }
    if (dead) return; this.plate(c, f.x, f.y + 12, Math.min(150, 60 + f.max), f.hp, f.max, f.shield, field.foot ? '' : f.name);
    if (this.phase === 'you' && f.plan) { const m = f.plan, n = this.strength(f), s = m.kind === 'h' ? `Hits ${n}` : m.kind === 'x' ? `Hits ${n} × ${m.k}` : m.kind === 's' ? `Shields ${m.n}` : m.kind === 'b' ? `Hits ${n}, shields` : 'Powers up'; this.tag(c, f.x, f.y - h - 16, s, m.kind === 's' ? '#5a9bff' : m.kind === 'r' ? '#ffb03b' : '#ff3b46'); }
    const st = [f.rage && `Rage ${f.rage}`, f.weak && `Weak ${f.weak}`, f.expose && `Exposed ${f.expose}`].filter(Boolean).join('  '); if (st) { font(c, 17, 600); c.fillStyle = '#ffd9a0'; c.textAlign = 'center'; c.fillText(st, f.x, f.y + 62); }
  }
  tag(c, x, y, s, colour) { font(c, 21); const w = c.measureText(s).width + 20; c.fillStyle = 'rgba(7,7,13,.88)'; c.strokeStyle = colour; c.lineWidth = 2; c.beginPath(); c.roundRect(x - w / 2, y - 22, w, 30, 5); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(s, x, y); }
  draw(c) {
    const { W, H } = field, { me } = this; scenery(c, this.def.scene, this.t * 6, 0, this.t, this.g.accent); ground(c, this.floor, this.g.accent);
    for (const f of [...this.foes].sort((a, b) => a.y - b.y)) this.foe(c, f);
    const p = this.pose; let n = 't_idle', i = loop(n, this.t, 10), dx = 0; if (p) { n = p.name; i = Math.min(p.cap ?? 99, once(n, p.t, p.time)); if (p.hit) dx = Math.sin(Math.min(1, p.t / p.time) * Math.PI) * 60; } if (this.g.over && this.g.health <= 0) { n = 't_dead'; this.fell ??= this.t; i = once(n, this.t - this.fell, 0.7); }
    glow(c, me.x, me.y - 100, 130, '#8fd8ff', 0.25); if (this.shield > 0) { c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#7fb4ff'; c.lineWidth = 3; c.beginPath(); c.ellipse(me.x, me.y - 118 * this.size, 95 * this.size, 145 * this.size, 0, 0, TAU); c.stroke(); c.restore(); } figure(c, n, i, me.x + dx, me.y, this.size);
    for (const s of this.trail) { c.globalAlpha = 1 - s.t; beam(c, me.x + 70 * this.size, me.y - 185 * this.size, s.x, s.y, s.colour, 7 * (1 - s.t) + 1); c.globalAlpha = 1; }
    this.plate(c, me.x, me.y + 12, 130, Math.ceil(this.g.health), 100, this.shield, field.foot ? '' : 'Talon Shell'); const pw = [this.powers.force && `Script +${this.powers.force}`, this.powers.drone && `Drone ${this.powers.drone}`, this.powers.plate && `Shell ${this.powers.plate}`].filter(Boolean).join('  '); if (pw) { font(c, 17, 600); c.fillStyle = '#ffb0ee'; c.textAlign = 'center'; c.fillText(pw, Math.max(me.x, c.measureText(pw).width / 2 + 8), me.y + 62); }
    if (this.phase === 'reward') {
      c.fillStyle = 'rgba(7,7,13,.72)'; c.fillRect(0, 0, W, H); const O = this.offers(); c.textAlign = 'center'; font(c, 44); c.fillStyle = '#fff'; c.fillText('Fight won. Take a card', W / 2, O[0].y - O[0].h / 2 - 34); this.offer.forEach((id, i) => this.card(c, id, O[i].x, O[i].y - (this.lifted === i ? 8 : 0), O[i].w, O[i].h, { lit: this.lifted === i, key: i + 1 }));
      const s = O[3]; c.fillStyle = this.lifted === 3 ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.14)'; c.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h); font(c, 24); c.fillStyle = '#fff'; c.fillText('Skip', s.x, s.y + 8); return;
    }
    const S = this.slots()[0], list = this.hand.map((h, i) => ({ h, i })).sort((a, b) => (a.i === this.lifted) - (b.i === this.lifted));
    if (S) for (const { h, i } of list) this.card(c, h.id, h.x, h.y, S.w, S.h, { lit: i === this.lifted, dim: this.phase === 'you' && CARDS[h.id].cost > this.energy, key: i + 1 });
    if (this.phase === 'you') { const ex = field.foot ? 34 : 66, ey = field.foot ? this.floor + 118 : H - 116, r = field.foot ? 26 : 38; glow(c, ex, ey, r * 2, '#ffd76a', 0.5); c.fillStyle = '#17130a'; c.strokeStyle = '#ffd76a'; c.lineWidth = 3; c.beginPath(); c.arc(ex, ey, r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ffd76a'; c.textAlign = 'center'; font(c, r); c.fillText(`${this.energy}/3`, ex, ey + r * 0.34); font(c, 17, 600); c.fillStyle = '#d5dbef'; if (!field.foot) c.fillText('Energy', ex, ey + r + 20); }
  }
}
