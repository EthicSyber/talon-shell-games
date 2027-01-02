// Widow's Hand, the card mode. Talon's abilities are cards; each fight won adds one to the deck, and the deck carries on to the next stage.
import { field, clamp, pick, glow, beam, TAU } from '../engine.js';
import { figure, frames, loop, once } from '../sprites.js';
import { scenery, ground } from '../scenery.js';
import { CARDS, START, EXTRA, OFFERS, HORDE, FIGHTS, describe } from './deck-cards.js';

/** Each foe's pictures. Per kind of move: the sheet, and how the foe gets to Talon (run, leap or stay). Two entries take turns. */
const SETS = {
  agent: { idle: 'r_idle', run: 'r_run', hurt: 'r_hurt', dead: ['r_dead', 9], down: 'r_dead', h: [['r_slash', 'run'], ['q_slide', 'slide']], x: [['r_slash', 'run']], b: [['q_slide', 'slide']], s: [['q_duck', 'stay']], i: [['r_throw', 'stay']] },
  blade: { idle: 'r_ronin', run: 'q_brun', hurt: 'q_bhit', dead: ['q_bdown', 3], down: 'q_bdown', h: [['q_bcut', 'leap'], ['r_thrust', 'run']], x: [['r_thrust', 'run']], b: [['q_bslide', 'slide']], s: [['q_bblock', 'stay']], r: [['q_bduck', 'stay']], e: [['q_bblock', 'stay']] },
  rat: { idle: 'm_idle', run: 'm_run', hurt: 'm_hurt', dead: ['m_down', 3], down: 'm_down', h: [['m_leap', 'leap']], x: [['m_strike', 'run']], b: [['m_strike', 'run']], s: [['m_block', 'stay']], i: [['m_block', 'stay']], e: [['m_block', 'stay']] },
  widow: { idle: 'w_idle', run: 'w_run', hurt: 'w_hurt', dead: ['w_gone', 9], down: 'w_down', h: [['w_dive', 'leap'], ['w_low', 'run']], x: [['w_kick', 'run']], b: [['w_low', 'run']], s: [['w_block', 'stay']], i: [['w_bolt', 'stay']], r: [['w_block', 'stay']] },
  ultimate: { idle: 'x_idle', run: 'x_run', hurt: 'x_hurt', dead: ['w_gone', 9], down: 'x_down', h: [['x_dive', 'leap']], x: [['x_rush', 'run']], b: [['x_low', 'run']], s: [['x_block', 'stay']], i: [['x_back', 'stay']], r: [['x_coil', 'stay']], e: [['x_block', 'stay']] },
};
/** How many frames at the start of a leap are in the air. */
const AIR = { q_bcut: 3, m_leap: 6, w_dive: 6, x_dive: 6, t_air: 5 }, GO = 0.3, ACT = 0.9;
/** Where someone is during a move, 0 at home and 1 beside the other: there in GO seconds, back at the end. */
const trip = (t, time) => t < GO ? 1 - (1 - t / GO) ** 2 : t < time - 0.22 ? 1 : Math.max(0, (time - t) / 0.22);
/** The picture for a move: [sheet, frame, height off the ground]. */
function moving(sheet, how, run, t, time) {
  const n = frames(sheet), air = AIR[sheet]; if (how === 'leap' && t < GO) return [sheet, Math.floor(t / GO * air), 4 * 95 * (t / GO) * (1 - t / GO)];
  if (how === 'run' && t < GO * 0.8 && run) return [run, loop(run, t, 22), 0]; const from = how === 'leap' ? air : 0, t0 = how === 'leap' ? GO : how === 'run' ? GO * 0.8 : 0; return [sheet, Math.min(n - 1, from + Math.floor((t - t0) / Math.max(0.1, time - t0 - 0.12) * (n - from))), 0];
}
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
    this.foes = this.fights[Math.min(this.g.level, this.fights.length) - 1].map((id, i) => this.make(id, i)); this.turn = this.dodge = this.soft = 0; this.lobs = [];
    this.pile = shuffle([...this.deck]); this.used = []; this.hand = []; this.powers = { drone: 0, force: 0, plate: 0 }; this.shield = 0; this.target = this.foes[0]; this.place(); this.later(0.7, () => this.newTurn());
  }
  make(id, i) { const k = HORDE[id]; return { ...k, id, hp: k.hp, max: k.hp, shield: 0, rage: 0, weak: 0, expose: 0, step: i, act: null, t: 0, age: i * 1.7 }; }
  place() {
    const { W, H } = field, tall = field.foot > 0, n = this.foes.length; this.floor = tall ? H * 0.5 : H * 0.54; this.size = tall ? 0.66 : Math.min(0.92, (this.floor - 105) / 265); this.me = { x: tall ? W * 0.18 : W * 0.24, y: this.floor + 20 };
    const from = tall ? W * 0.5 : W * 0.56, to = tall ? W * 0.86 : W * 0.86; this.foes.forEach((f, i) => { f.x = n === 1 ? (tall ? W * 0.7 : W * 0.72) : from + (to - from) * i / (n - 1); f.y = this.floor + (i % 2 ? 6 : 22); }); this.wide = W;
  }
  newTurn() {
    this.turn++; if (this.turn >= 9) { for (const f of this.alive) f.rage++; if (this.turn === 9) this.g.fx.say(field.W / 2, field.H * 0.26, 'The horde is enraged', '#ff8a80', 40); }
    this.phase = 'you'; this.energy = 3; this.shield = this.powers.plate; for (const f of this.foes) f.plan = read(f.moves[f.step % f.moves.length]); this.draw_(5); this.g.play('tick'); }
  draw_(n) { for (let i = 0; i < n && this.hand.length < 8; i++) { if (!this.pile.length) { this.pile = shuffle(this.used); this.used = []; } if (!this.pile.length) return; this.hand.push({ id: this.pile.pop(), x: field.W * 0.05, y: field.H, a: 0 }); } }
  damage(f, n, pierce) { let d = Math.round(n * (f.expose > 0 ? 1.5 : 1)); const stop = pierce ? 0 : Math.min(f.shield, d); f.shield -= stop; d -= stop; f.hp -= d; if (f.act !== 'down') { f.act = d >= 20 ? 'down' : 'hurt'; f.t = 0; } this.g.play(d ? 'kill' : 'deflect'); const y = f.y - this.tall(f) * 0.6; this.g.fx.say(f.x, y - 30, d ? `−${d}` : 'Blocked', d ? '#fff' : '#9bc4ff', d > 12 ? 40 : 30); this.g.fx.burst(f.x, y, '#8fe4ff', 16, 260); if (d > 12) this.g.fx.jolt(6); if (f.hp <= 0) { f.hp = 0; f.act = 'dead'; this.g.add(120 + f.max * 4, f.x, y - 70); this.g.fx.ring(f.x, y, '#ff5a60', 160); if (this.target === f) this.target = this.alive[0]; } }
  tall(f) { return f.set ? 250 * this.size * (f.big || 1) : f.size * 4.2 * this.size + 40; }
  playCard(i) {
    const h = this.hand[i]; if (this.phase !== 'you' || !h) return; const k = CARDS[h.id]; if (k.cost > this.energy) { this.g.play('bad'); this.g.fx.say(h.x, h.y - 120, 'Not enough energy', '#ff8a80', 26); return; }
    this.energy -= k.cost; this.hand.splice(i, 1); if (!k.power && !k.once) this.used.push(h.id); const near = k.go === 'run' || k.go === 'air', at = near ? GO + 0.08 : k.lob ? 0.62 : 0.2, last = at + (k.times || 1) * 0.13; this.lifted = -1; this.phase = 'act'; const to = this.target?.hp > 0 ? this.target : this.alive[0]; this.pose = k.junk ? null : { name: k.pose[0], t: 0, time: near ? last + 0.34 : k.lob ? 0.5 : 0.42, go: near ? k.go : '', to };
    this.g.play(near ? 'tick' : k.hit ? 'laser' : 'good'); if (k.lob) this.lobs.push({ t: -0.18, d: 0.44, x: to.x }); const y = this.me.y - 150 * this.size;
    if (k.hit) for (let q = 0; q < (k.times || 1); q++) this.later(at + q * 0.13, () => { if (near) this.g.play('laser'); if (k.lob) { this.g.fx.jolt(9); this.g.fx.ring(to.x, to.y - 40, '#5affe0', 200, 0.5); } const who = k.all ? this.alive : [to.hp > 0 ? to : this.alive[0]].filter(Boolean); for (const f of who) { if (!near && !k.lob) this.trail.push({ x: f.x, y: f.y - this.tall(f) * 0.55, t: 0, colour: k.colour }); this.damage(f, k.hit + this.powers.force, k.pierce); if (f.hp <= 0) continue; if (k.expose) f.expose += k.expose; if (k.weak && !k.all) f.weak += k.weak; if (k.stun) { f.plan = { kind: 'z' }; f.act = 'down'; f.t = 0; this.g.fx.say(f.x, f.y - this.tall(f) - 10, 'Knocked down', '#ffd76a', 30); } } });
    this.later(0.25, () => {
      if (k.shield) { this.shield += k.shield; this.g.play('deflect'); this.g.fx.say(this.me.x, y - 40, `+${k.shield} shield`, '#9bc4ff', 28); this.g.fx.ring(this.me.x, y, '#5a9bff', 110); }
      if (k.dodge) { this.dodge += k.dodge; this.g.fx.say(this.me.x, y - 40, 'Ready to dodge', '#9bc4ff', 28); } if (k.junk) { this.g.play('deflect'); this.g.fx.say(this.me.x, y - 40, 'Purged', '#9dffb8', 28); }
      if (k.weak && k.all) for (const f of this.alive) { f.weak += k.weak; this.g.fx.ring(f.x, f.y - 90, '#5affe0', 90); } if (k.heal) { this.g.heal(k.heal); this.g.fx.say(this.me.x, y - 40, `+${k.heal} firewall`, '#9dffb8', 28); } if (k.energy) this.energy += k.energy; if (k.draw) this.draw_(k.draw);
      if (k.power) { this.powers[k.power] += k.n; if (k.power === 'plate') this.shield += k.n; this.g.fx.ring(this.me.x, y, '#ff7ae0', 140); this.g.play('level'); }
    });
    this.later(near || k.lob ? last + 0.26 : 0.3 + (k.times || 1) * 0.13, () => { if (!this.alive.length) this.won(); else this.phase = 'you'; });
  }
  endTurn() {
    this.phase = 'foe'; const bad = this.hand.filter(h => h.id === 'virus').length * 2; if (bad) { this.g.hurt(bad, this.me.x, this.me.y - 150 * this.size); if (this.g.over) return; } this.used.push(...this.hand.map(h => h.id)); this.hand = []; this.lifted = -1; let t = 0.25;
    if (this.powers.drone) { this.later(t, () => { const f = pick(this.alive); if (f) { this.trail.push({ x: f.x, y: f.y - this.tall(f) * 0.5, t: 0, colour: '#ff7ae0' }); this.damage(f, this.powers.drone); } if (!this.alive.length) { this.queue = []; this.later(0.4, () => this.won()); } }); t += 0.5; }
    for (const f of [...this.foes]) {
      if (f.hp <= 0) continue; const m = f.plan, hits = m.kind === 'x' ? m.k : m.kind === 'h' || m.kind === 'b' ? 1 : 0;
      this.later(t, () => { if (f.hp <= 0) return; f.shield = 0; f.step++; if (m.kind === 'z') { f.act = null; return; } f.act = 'hit'; f.doing = m; f.time = ACT + Math.max(0, hits - 1) * 0.16; f.t = 0;
        const top = f.y - this.tall(f) - 10; if (m.kind === 'i') this.later(0.3, () => { for (let q = 0; q < m.n; q++) this.used.splice(Math.floor(Math.random() * (this.used.length + 1)), 0, 'virus'); this.trail.push({ from: f, x: this.me.x, y: this.me.y - 120 * this.size, t: 0, colour: '#ff3b46' }); this.g.play('bad'); this.g.fx.say(this.me.x, this.me.y - 230 * this.size, `${m.n} Virus added`, '#ff8a80', 28); });
        if (m.kind === 'e') { this.soft = m.n + 1; this.g.play('emp'); this.g.fx.ring(this.me.x, this.me.y - 100, '#ffb03b', 130); this.g.fx.say(this.me.x, this.me.y - 230 * this.size, 'Exposed', '#ffb03b', 30); }
        if (m.kind === 'c') { this.g.play('emp'); this.g.fx.say(f.x, top, 'Calls a crawler', '#ff8a80', 28); if (this.alive.length < 3) { this.foes = this.foes.filter(o => o.hp > 0); this.foes.push(this.make('crawler', this.foes.length)); this.place(); } } if (m.kind === 's' || m.kind === 'b') { f.shield = m.kind === 'b' ? m.k : m.n; this.g.fx.ring(f.x, f.y - 90, '#9bc4ff', 90); } if (m.kind === 'r') { f.rage += m.n; this.g.fx.say(f.x, f.y - this.tall(f) - 10, `Rage +${m.n}`, '#ff8a80', 28); } });
      for (let q = 0; q < hits; q++) this.later(t + GO + 0.08 + q * 0.16, () => { if (f.hp > 0) this.struck(this.strength(f, m), f); }); t += m.kind === 'z' ? 0.2 : hits ? ACT + (hits - 1) * 0.16 : 0.7;
      this.later(t, () => { f.weak = Math.max(0, f.weak - 1); f.expose = Math.max(0, f.expose - 1); });
    }
    this.later(t + 0.1, () => { this.soft = Math.max(0, this.soft - 1); this.dodge = 0; if (!this.g.over) this.newTurn(); });
  }
  strength(f, m = f.plan) { return Math.max(1, Math.round((m.n + f.rage) * (f.weak > 0 ? 0.65 : 1)) || 0); }
  struck(n, f) {
    if (this.dodge > 0) { this.dodge--; this.pose = { name: 't_hop', t: 0, time: 0.4, back: true }; this.g.play('tick'); this.g.fx.say(this.me.x, this.me.y - 190 * this.size, 'Dodged', '#9bc4ff', 30); return; } if (this.soft > 0) n = Math.round(n * 1.5); if (f && !f.set && f.look === 's') this.trail.push({ from: f, x: this.me.x, y: this.me.y - 120 * this.size, t: 0, colour: f.colour });
    const stop = Math.min(this.shield, n), d = n - stop, y = this.me.y - 150 * this.size; this.shield -= stop; if (stop && !d) { this.g.play('deflect'); this.g.fx.say(this.me.x, y - 40, 'Blocked', '#9bc4ff', 28); this.pose = { name: 't_block', t: 0.12, time: 0.5 }; return; } this.pose = d >= 15 ? { name: 't_down', t: 0, time: 1 } : { name: 't_dead', t: 0, time: 0.4, cap: 2 }; this.g.hurt(d, this.me.x, y); }
  won() {
    this.wins++; this.queue = []; const last = this.g.level >= this.fights.length; if (last) this.g.save(`deck-${this.def.n}`, this.deck); this.g.heal(last ? 0 : 12); this.phase = 'reward';
    this.offer = shuffle([...OFFERS]).slice(0, 3); this.lifted = -1; this.pose = { name: 't_win', t: 0, time: 1, hold: true }; if (last) { this.phase = 'over'; this.later(1.2, () => this.g.levelUp('Fight won')); }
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
    const p = this.g.ptr; this.t += dt; if (this.wide !== field.W) this.place(); if (this.pose && (this.pose.t += dt) > this.pose.time && !this.pose.hold) this.pose = null; for (const f of this.foes) { f.t += dt; f.age += dt; if (f.act && f.act !== 'dead' && f.t > (f.act === 'hit' ? f.time : f.act === 'down' ? (f.plan?.kind === 'z' ? 99 : 1.1) : 0.5)) f.act = null; } for (const o of this.lobs) o.t += dt; this.lobs = this.lobs.filter(o => o.t < o.d); for (const s of this.trail) s.t += dt * 4; this.trail = this.trail.filter(s => s.t < 1);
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
    figure(c, k.pose[0], k.pose[1], w * 0.46, h * (k.pose[2] || 0.78), 0.6 * s); const v = c.createLinearGradient(0, h * 0.4, 0, h); v.addColorStop(0, 'rgba(7,7,13,0)'); v.addColorStop(0.42, 'rgba(7,7,13,.93)'); c.fillStyle = v; c.fillRect(0, h * 0.4, w, h * 0.6); c.restore();
    c.strokeStyle = lit ? '#fff' : k.colour; c.lineWidth = lit ? 3 : 2; c.beginPath(); c.roundRect(0, 0, w, h, 9 * s); c.stroke(); c.textAlign = 'center'; c.fillStyle = '#fff'; font(c, 22 * s); c.fillText(k.name, w / 2, h * 0.67, w - 12);
    font(c, 16.5 * s, 600); c.fillStyle = '#d5dbef'; let ly = h * 0.67 + 19 * s; for (const line of describe(k, this.powers.force || 0)) for (const part of this.wrap(c, line, w - 14)) { c.fillText(part, w / 2, ly); ly += 16.5 * s; }
    if (cost) { c.fillStyle = '#07070d'; c.strokeStyle = '#ffd76a'; c.lineWidth = 2; c.beginPath(); c.arc(18 * s, 18 * s, 14 * s, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ffd76a'; font(c, 23 * s); c.fillText(k.cost, 18 * s, 26 * s); } if (key && !field.foot) { font(c, 15, 600); c.fillStyle = 'rgba(255,255,255,.6)'; c.textAlign = 'right'; c.fillText(key, w - 8, 18); }
    if (dim) { c.fillStyle = 'rgba(7,7,13,.55)'; c.beginPath(); c.roundRect(0, 0, w, h, 9 * s); c.fill(); } c.restore();
  }
  wrap(c, text, w) { const out = ['']; for (const q of text.split(' ')) { const a = `${out.at(-1)} ${q}`.trim(); if (c.measureText(a).width > w && out.at(-1)) out.push(q); else out[out.length - 1] = a; } return out; }
  plate(c, x, y, w, hp, max, shield, name) { c.fillStyle = 'rgba(7,7,13,.8)'; c.fillRect(x - w / 2 - 3, y - 3, w + 6, 15); c.fillStyle = shield ? '#5a9bff' : '#ff3b46'; c.fillRect(x - w / 2, y, w * hp / max, 9); c.textAlign = 'center'; font(c, 19); c.fillStyle = '#fff'; c.strokeStyle = 'rgba(7,7,13,.9)'; c.lineWidth = 4; const s = `${name ? `${name}  ` : ''}${hp}${shield ? `  +${shield} shield` : ''}`; c.strokeText(s, x, y + 30); c.fillText(s, x, y + 30); }
  foe(c, f) {
    const dead = f.hp <= 0, k = this.size * (f.big || 1), a = dead ? clamp(1.9 - f.t, 0, 1) : 1, h = this.tall(f), S = SETS[f.set], m = f.doing, way = f.act === 'hit' && S ? (S[m.kind] || S.s)[f.step % (S[m.kind] || S.s).length] : null; if (a <= 0) return;
    let x = f.x, lift = 0; const goes = f.act === 'hit' && (way ? way[1] !== 'stay' : 'hxb'.includes(m.kind) && f.look !== 's'); if (goes) x += (this.me.x + (S ? 120 : 90) * this.size - f.x) * trip(f.t, f.time); else if (f.act === 'hurt') x += Math.sin(f.t * 40) * 6;
    if (f === this.target && !dead && this.phase !== 'reward' && this.alive.length > 1) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.globalAlpha = 0.8; c.beginPath(); c.ellipse(f.x, f.y, 62, 15, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    if (S) {
      let n = S.idle, i = loop(n, f.age, 10); if (dead) { n = S.dead[0]; i = Math.min(S.dead[1], once(n, f.t, S.dead[1] < 9 ? 1.4 : 0.9)); }
      else if (way) [n, i, lift] = moving(way[0], way[1], S.run, f.t, goes ? f.time : 0.7); else if (f.act === 'down') { n = S.down; const N = frames(n) - 1; i = f.plan?.kind === 'z' ? Math.min(once(n, f.t, 1.2), S.dead[1] < 9 ? 4 : Math.floor(N / 2)) : n === S.dead[0] ? N * Math.sin(f.t / 1.1 * Math.PI) : once(n, f.t, 1.1); if (n === 'r_dead' && f.plan?.kind === 'z') i = once(n, f.t, 0.6); }
      else if (f.act === 'hurt') { n = S.hurt; i = once(n, f.t, 0.5); } else if (f.id === 'ultimate' && f.age < 1.5) { n = 'w_change'; i = once(n, f.age, 1.5); } if (lift || goes) glow(c, x, f.y - 60, 90, '#ff3b46', 0.3); figure(c, n, i, x, f.y - lift * k, n === 'w_gone' && f.id === 'ultimate' ? k * 0.88 : k, true, a);
    } else { c.save(); c.globalAlpha = a; const s = f.size * this.size; glow(c, x, f.y - 20, s * 3, f.colour, 0.4); const n = `b_${dead ? 'gone' : f.act === 'hit' ? 'rear' : 'side'}${f.look}`, i = dead ? once(n, f.t, 1.2) : f.act === 'hit' ? once(n, f.t, 0.3) : loop(n, f.age, 7); if (goes && f.t < GO) lift = 4 * 70 * (f.t / GO) * (1 - f.t / GO); figure(c, n, i, x, f.y - lift, s / 48, true); if (f.act === 'hurt') { c.globalCompositeOperation = 'lighter'; figure(c, n, i, x, f.y, s / 48, true); } c.restore(); }
    if (dead) return; this.plate(c, f.x, f.y + 12, Math.min(150, 60 + f.max), f.hp, f.max, f.shield, field.foot ? '' : f.name);
    if (this.phase === 'you' && f.plan) { const m = f.plan, n = this.strength(f), s = m.kind === 'h' ? `Hits ${n}` : m.kind === 'x' ? `Hits ${n} × ${m.k}` : m.kind === 's' ? `Shields ${m.n}` : m.kind === 'b' ? `Hits ${n}, shields ${m.k}` : { i: `Infects, ${m.n} Virus`, c: 'Calls a crawler', e: 'Exposes you', z: 'Down', r: 'Powers up' }[m.kind]; this.tag(c, f.x, f.y - h - 16, s, { s: '#5a9bff', r: '#ffb03b', e: '#ffb03b', z: '#8a93a8', i: '#a564ff', c: '#a564ff' }[m.kind] || '#ff3b46'); }
    const st = [f.rage && `Rage ${f.rage}`, f.weak && `Weak ${f.weak}`, f.expose && `Exposed ${f.expose}`].filter(Boolean).join('  '); if (st) { font(c, 17, 600); c.fillStyle = '#ffd9a0'; c.textAlign = 'center'; c.fillText(st, f.x, f.y + 62); }
  }
  tag(c, x, y, s, colour) { font(c, 21); const w = c.measureText(s).width + 20; c.fillStyle = 'rgba(7,7,13,.88)'; c.strokeStyle = colour; c.lineWidth = 2; c.beginPath(); c.roundRect(x - w / 2, y - 22, w, 30, 5); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(s, x, y); }
  draw(c) {
    const { W, H } = field, { me } = this; scenery(c, this.def.scene, this.t * 6, 0, this.t, this.g.accent); ground(c, this.floor, this.g.accent);
    for (const f of [...this.foes].sort((a, b) => a.y - b.y)) this.foe(c, f);
    const p = this.pose; let n = 't_idle', i = loop(n, this.t, 10), dx = 0; let up = 0; if (p) { n = p.name; i = Math.min(p.cap ?? 99, once(n, p.t, p.time)); if (p.go) { [n, i, up] = moving(n, p.go === 'air' ? 'leap' : 'run', 't_run', p.t, p.time); dx = (p.to.x - 125 * this.size * (p.to.big || 1) - me.x) * trip(p.t, p.time); } else if (p.back) dx = -50 * Math.sin(Math.min(1, p.t / p.time) * Math.PI); } if (this.g.over && this.g.health <= 0) { n = 't_dead'; this.fell ??= performance.now(); i = once(n, (performance.now() - this.fell) / 1000, 0.7); }
    glow(c, me.x, me.y - 100, 130, '#8fd8ff', 0.25); if (this.shield > 0) { c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#7fb4ff'; c.lineWidth = 3; c.beginPath(); c.ellipse(me.x, me.y - 118 * this.size, 95 * this.size, 145 * this.size, 0, 0, TAU); c.stroke(); c.restore(); } figure(c, n, i, me.x + dx, me.y - up * this.size, this.size);
    for (const o of this.lobs) if (o.t > 0) { const u = o.t / o.d, x = me.x + 70 * this.size + (o.x - me.x - 70 * this.size) * u, y = me.y - 190 * this.size * (1 - u) - 4 * 130 * this.size * u * (1 - u) - 20; glow(c, x, y, 34, '#5affe0', 0.9); c.fillStyle = '#eafffb'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); }
    for (const s of this.trail) { c.globalAlpha = 1 - s.t; beam(c, s.from ? s.from.x - 30 : me.x + 70 * this.size, s.from ? s.from.y - this.tall(s.from) * 0.6 : me.y - 185 * this.size, s.x, s.y, s.colour, 7 * (1 - s.t) + 1); c.globalAlpha = 1; }
    this.plate(c, me.x, me.y + 12, 130, Math.ceil(this.g.health), 100, this.shield, field.foot ? '' : 'Talon Shell'); const pw = [this.powers.force && `Script +${this.powers.force}`, this.powers.drone && `Drone ${this.powers.drone}`, this.powers.plate && `Shell ${this.powers.plate}`, this.dodge && 'Dodging', this.soft && 'Exposed'].filter(Boolean).join('  '); if (pw) { font(c, 17, 600); c.fillStyle = '#ffb0ee'; c.textAlign = 'center'; c.fillText(pw, Math.max(me.x, c.measureText(pw).width / 2 + 8), me.y + 62); }
    if (this.phase === 'reward') {
      c.fillStyle = 'rgba(7,7,13,.72)'; c.fillRect(0, 0, W, H); const O = this.offers(); c.textAlign = 'center'; font(c, 44); c.fillStyle = '#fff'; c.fillText('Fight won. Take a card', W / 2, O[0].y - O[0].h / 2 - 34); this.offer.forEach((id, i) => this.card(c, id, O[i].x, O[i].y - (this.lifted === i ? 8 : 0), O[i].w, O[i].h, { lit: this.lifted === i, key: i + 1 }));
      const s = O[3]; c.fillStyle = this.lifted === 3 ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.14)'; c.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h); font(c, 24); c.fillStyle = '#fff'; c.fillText('Skip', s.x, s.y + 8); return;
    }
    const S = this.slots()[0], list = this.hand.map((h, i) => ({ h, i })).sort((a, b) => (a.i === this.lifted) - (b.i === this.lifted));
    if (S) for (const { h, i } of list) this.card(c, h.id, h.x, h.y, S.w, S.h, { lit: i === this.lifted, dim: this.phase === 'you' && CARDS[h.id].cost > this.energy, key: i + 1 });
    if (this.phase === 'you') { const ex = field.foot ? 34 : 66, ey = field.foot ? this.floor + 118 : H - 116, r = field.foot ? 26 : 38; glow(c, ex, ey, r * 2, '#ffd76a', 0.5); c.fillStyle = '#17130a'; c.strokeStyle = '#ffd76a'; c.lineWidth = 3; c.beginPath(); c.arc(ex, ey, r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ffd76a'; c.textAlign = 'center'; font(c, r); c.fillText(`${this.energy}/3`, ex, ey + r * 0.34); font(c, 17, 600); c.fillStyle = '#d5dbef'; if (!field.foot) c.fillText('Energy', ex, ey + r + 20); }
  }
}
