// Shadow Swarm, the brawl. Talon holds the middle; strike left or right as each fighter comes into reach. A swing at nothing leaves her open.
import { field, clamp, rand, pick, glow, beam, TAU } from '../engine.js';
import { figure, loop, once } from '../sprites.js';
import { scenery, ground } from '../scenery.js';
import { spider } from './defense.js';

const KINDS = {
  runner: { hp: 1, speed: 215, dmg: 8, points: 60, wind: 0.42 }, fighter: { hp: 2, speed: 160, dmg: 11, points: 130, wind: 0.5 }, thrower: { hp: 1, speed: 130, dmg: 10, points: 150, wind: 0.6, keeps: 0.8 },
  leaper: { hp: 3, speed: 175, dmg: 13, points: 220, wind: 0.5, swaps: true }, lord: { hp: 16, speed: 190, dmg: 16, points: 3000, wind: 0.62, swaps: true, boss: true },
};
/** Powers she can pick between waves. Taking one again makes it stronger. */
const POWERS = {
  gun: { name: 'Binary Pistol', text: 'Fires by itself at the farthest shadow. More picks fire faster.', max: 4 }, drone: { name: 'Spider Drones', text: 'Drones strike two shadows every few seconds.', max: 4 }, arc: { name: 'Chain Lightning', text: 'Every strike jumps to one more shadow.', max: 3 },
  force: { name: 'Heavy Hands', text: 'Your strikes do 1 more damage.', max: 2 }, reach: { name: 'Longer Reach', text: 'Strike shadows from farther away.', max: 2 }, leech: { name: 'Leech Code', text: 'Each shadow you destroy mends you a little.', max: 3 },
  wave: { name: 'Bigger Wave', text: 'Data Wave hits harder and comes back sooner.', max: 3 }, guard: { name: 'Thorn Shield', text: 'Spider Shield lasts longer and wounds whoever hits it.', max: 3 }, clock: { name: 'Fast Clock', text: 'Overclock charges faster and lasts longer.', max: 3 },
};
const MOVES = ['t_jab', 't_kick', 't_side', 't_spin', 't_high', 't_force'];
export default class Swarm {
  constructor(g, def) {
    Object.assign(this, { g, def, t: 0, foes: [], shots: [], combo: 0, best: 0, face: 1, slip: 0, act: null, shield: 0, lean: 0, missed: 0, arcs: [], charge: 0, slow: 0, gunWait: 1, droneWait: 3, up: Object.fromEntries(Object.keys(POWERS).map(k => [k, 0])) }); const up = this.up;
    this.abilities = { q: { name: 'Data Wave', get cooldown() { return 17 - up.wave * 3; }, use: () => { this.act = { name: 't_finish', t: 0, time: 0.6 }; g.play('emp'); g.fx.blink('#7dffe8', 0.3); g.fx.ring(this.x, this.floor - 90, '#7dffe8', 620, 0.7); for (const f of [...this.foes]) this.land(f, (f.boss ? 2 : 3) + up.wave); this.shots = this.shots.filter(s => s.back); } }, e: { name: 'Spider Shield', cooldown: 13, use: () => { this.shield = 2.6 + up.guard; g.play('deflect'); } }, r: { name: 'Overclock', cooldown: 1, use: () => { this.slow = 5 + up.clock; this.charge = 0; g.play('level'); g.fx.blink('#ffd76a', 0.25); g.fx.say(field.W / 2, field.H * 0.3, 'Overclock', '#ffd76a', 48); } } }; Object.defineProperty(this.abilities.r, 'charge', { get: () => this.charge }); this.start();
  }
  get x() { return field.W / 2; }
  get floor() { return field.foot ? field.H * 0.66 : field.H * 0.8; }
  get reach() { return Math.min(205, field.W * 0.34) + this.up.reach * 32; }
  start() {
    const n = this.g.level, d = Math.min(3, this.def.map), endless = this.def.endless, mix = [['runner', 'runner', 'fighter'], ['runner', 'fighter', 'fighter', 'thrower'], ['runner', 'fighter', 'thrower', 'leaper'], ['runner', 'fighter', 'fighter', 'thrower', 'leaper', 'leaper']][endless ? Math.min(3, Math.floor(n / 2)) : d];
    // every wave is bigger, faster and more crowded than the one before
    this.tier = endless ? n * 0.75 : [0, 1.1, 2, 2.3][d] + n * 0.9 - 0.2; this.left = Array.from({ length: Math.round(12 + this.tier * 6) }, (_, i) => (i < 3 ? 'runner' : pick(mix))); if (this.def.boss && n % this.def.goal === 0) { this.left.length = 16; this.left.push('lord'); } if (endless && n % 5 === 0) this.left.push('lord');
    this.total = this.left.length; this.next = 1; this.pace = Math.max(0.2, 0.92 - this.tier * 0.085); this.crowd = Math.min(16, 5 + Math.round(this.tier * 1.3));
  }
  /** Between waves she takes a power. */
  offer() {
    const list = Object.keys(POWERS).filter(k => this.up[k] < POWERS[k].max).sort(() => Math.random() - 0.5).slice(0, 4); this.shots = []; if (!list.length) return this.start();
    this.g.choose(`Wave ${this.g.level - 1} clear`, 'Take a power', list.map(k => ({ name: this.up[k] ? `${POWERS[k].name} ${this.up[k] + 1}` : POWERS[k].name, text: POWERS[k].text, take: () => { this.up[k]++; } })), () => this.start());
  }
  status() { return { level: 'Wave', goal: `${this.left.length + this.foes.length} left`, extra: this.combo > 2 ? `chain ${this.combo}` : '' }; }
  grade() { return clamp(this.g.health / 100 * 0.7 + Math.min(1, this.best / 40) * 0.3, 0, 1); }
  spawn() { const kind = this.left.shift(), side = kind === 'lord' ? 1 : this.foes.filter(f => f.side > 0).length > this.crowd * 0.62 ? -1 : this.foes.filter(f => f.side < 0).length > this.crowd * 0.62 ? 1 : pick([-1, 1]), k = KINDS[kind], far = Math.max(field.W / 2 + 90, 420); this.foes.push({ ...k, kind, side, d: far, max: k.hp, state: 'come', t: 0, age: rand(5), rush: 1 + Math.min(0.9, this.tier * 0.075), wind: k.wind * Math.max(0.55, 1 - this.tier * 0.045), dmg: Math.round(k.dmg * (1 + this.tier * 0.03 + Math.max(0, this.tier - 8) * 0.13)), hp: k.hp + (k.boss ? Math.round(this.tier * 1.5) : Math.floor(this.def.endless ? this.tier / 4 + Math.max(0, this.tier - 7) ** 1.5 / 5 : this.tier / 5.5)) }); this.foes.at(-1).max = this.foes.at(-1).hp; if (kind === 'lord') { this.g.play('emp'); this.g.fx.say(field.W / 2, field.H * 0.3, 'Widow Rat', '#ff8a80', 50); } }
  strike(side) {
    if (this.slip > 0) return; this.face = side; const r = this.reach, shot = this.shots.find(s => !s.back && s.side === side && s.d < r + 30), foe = this.foes.filter(f => f.side === side && f.d < r && f.state !== 'out' && f.state !== 'leap').sort((a, b) => a.d - b.d)[0], dist = foe ? foe.d : shot ? shot.d : 90;
    this.act = { name: this.lastMove = pick(MOVES.filter(m => m !== this.lastMove)), t: 0, time: 0.3 }; this.lean = side * Math.max(0, dist - 90);
    if (shot && (!foe || shot.d < foe.d + 40)) { shot.back = true; this.g.play('deflect'); this.g.fx.burst(this.x + side * shot.d, this.floor - 110, '#fff', 14, 260); this.chain(); return; }
    if (!foe) { this.slip = 0.42; this.combo = 0; this.missed++; this.g.play('bad'); this.g.fx.say(this.x, this.floor - 230, 'Missed', '#ff8a80', 26); return; }
    this.chain(); const n = 1 + this.up.force + (this.slow > 0 ? 1 : 0); this.land(foe, n); if (this.up.arc) { const more = this.foes.filter(f => f !== foe && f.state !== 'out' && f.state !== 'leap' && f.d < 360).sort((a, b) => a.d - b.d).slice(0, this.up.arc); for (const f of more) { this.arcs.push({ a: foe.side * foe.d, b: f.side * f.d, t: 0 }); this.land(f, 1); } }
  }
  chain() { this.combo++; if (this.slow <= 0) this.charge = Math.min(1, this.charge + 0.035 + this.up.clock * 0.01); this.best = Math.max(this.best, this.combo); if (this.combo % 10 === 0) { this.g.heal(4); this.g.play('good'); this.g.fx.say(this.x, this.floor - 260, `Chain ${this.combo}. +4 firewall`, '#9dffb8', 32); } }
  land(f, n) {
    const x = this.x + f.side * f.d, y = this.floor - 105; f.hp -= n; this.g.play('hit'); this.g.fx.burst(x, y, '#8fe4ff', 16, 330); this.g.fx.ring(x, y, '#fff', 60, 0.25); this.g.fx.jolt(3);
    if (f.hp <= 0) { if (this.up.leech) this.g.heal(this.up.leech * 0.5); f.state = 'out'; f.t = 0; f.v = 520; this.g.play('kill'); this.g.add(f.points * (1 + Math.min(4, Math.floor(this.combo / 10))), x, y - 60); if (f.boss) { this.g.fx.jolt(20); this.g.fx.blink('#fff', 0.4); } return; }
    f.t = 0; if (f.swaps && (f.max - f.hp) % (f.boss ? 2 : 1) === 0) { f.state = 'leap'; f.from = f.side * f.d; f.side *= -1; f.to = this.reach + 60; } else { f.state = 'back'; f.v = 420; }
  }
  hurt(f, n) { if (this.shield > 0) { this.g.play('deflect'); this.g.fx.ring(this.x + f.side * 60, this.floor - 100, '#8fd8ff', 90); if (this.up.guard && f.state) this.land(f, this.up.guard); return false; } this.combo = 0; this.g.hurt(n, this.x, this.floor - 110); this.act = { name: 't_dead', t: 0, time: 0.35, cap: 2 }; return true; }
  update(dt) {
    const p = this.g.ptr, up = this.up; this.slow -= dt; const own = dt; if (this.slow > 0) dt *= 0.42; this.t += dt; this.slip -= own; this.shield -= own; this.lean *= 1 - Math.min(1, own * 9); if (this.act && (this.act.t += own) > this.act.time) this.act = null;
    const l = p.fresh.has('ArrowLeft') || p.fresh.has('KeyA'), r = p.fresh.has('ArrowRight') || p.fresh.has('KeyD'), click = p.tapped && !p.fresh.has('Space'); if (l || r || click) this.strike(l ? -1 : r ? 1 : p.x < field.W / 2 ? -1 : 1);
    if (this.left.length && (this.next -= dt) <= 0 && this.foes.length < this.crowd) { this.spawn(); this.next = rand(0.5, 1.3) * this.pace; } if (!this.foes.length && this.left.length) this.next = Math.min(this.next, 0.25);
    for (const a of this.arcs) a.t += own * 5; this.arcs = this.arcs.filter(a => a.t < 1); const live = this.foes.filter(f => f.state !== 'out' && f.state !== 'leap' && f.d < field.W / 2 + 20);
    if (up.gun && live.length && (this.gunWait -= own) <= 0) { this.gunWait = 2.6 / (1 + up.gun * 0.6); const f = live.reduce((a, b) => (b.d > a.d ? b : a)); this.arcs.push({ a: 0, b: f.side * f.d, t: 0, gun: true }); this.g.play('laser'); this.land(f, 1); }
    if (up.drone && live.length && (this.droneWait -= own) <= 0) { this.droneWait = 6.5 - up.drone; for (const f of live.sort((a, b) => a.d - b.d).slice(0, 1 + up.drone)) { this.arcs.push({ a: 0, b: f.side * f.d, t: 0, drone: true }); this.land(f, 1); } }
    for (const f of this.foes) {
      f.t += dt; f.age += dt; const stop = f.keeps ? this.reach + 70 : f.boss ? 118 : 96;
      if (f.state === 'come') { f.d -= f.speed * f.rush * dt; const ahead = this.foes.find(o => o !== f && o.side === f.side && o.state !== 'out' && o.d < f.d && o.d > f.d - 44); const second = ahead && !f.keeps && !f.boss && f.kind !== 'runner' && f.d < stop + 62; if (second) { f.state = 'wind'; f.t = -0.12; continue; } if (ahead && f.d > stop + 20) f.d = Math.min(f.d + f.speed * f.rush * dt, Math.max(f.d, ahead.d + 44)); if (f.d <= stop) { f.d = stop; f.state = 'wind'; f.t = 0; } }
      else if (f.state === 'wind' && f.t > f.wind) { f.state = 'swing'; f.t = 0; if (f.keeps) { this.g.play('laser'); this.shots.push({ side: f.side, d: f.d - 30, v: 330, dmg: f.dmg, from: f }); } else this.hurt(f, f.dmg); if (this.g.over) return; }
      else if (f.state === 'swing' && f.t > (f.keeps ? 1.5 : 0.75)) { f.state = 'wind'; f.t = 0; }
      else if (f.state === 'back') { f.d += f.v * dt; f.v *= 1 - 5 * dt; if (f.t > 0.42) { f.state = 'come'; f.t = 0; } }
      else if (f.state === 'leap') { const k = Math.min(1, f.t / 0.55), at = f.from + (f.side * f.to - f.from) * k; f.d = Math.abs(at); f.air = Math.sin(k * Math.PI) * 170; f.at = at; if (k >= 1) { f.state = 'come'; f.t = 0; f.air = 0; f.at = undefined; } }
      else if (f.state === 'out') { f.d += f.v * dt; f.v *= 1 - 3 * dt; }
    }
    for (const s of this.shots) { s.d += (s.back ? 760 : -s.v) * dt; if (s.back) { const f = this.foes.find(f => f.side === s.side && f.state !== 'out' && f.state !== 'leap' && Math.abs(f.d - s.d) < 40); if (f) { s.gone = true; this.land(f, 2); } if (s.d > field.W) s.gone = true; } else if (s.d < 40) { s.gone = true; this.hurt(s, s.dmg); if (this.g.over) return; } }
    this.shots = this.shots.filter(s => !s.gone); this.foes = this.foes.filter(f => !(f.state === 'out' && f.t > 0.9));
    if (!this.left.length && !this.foes.length) { this.g.heal(12); if (this.g.levelUp('Wave clear')) this.offer(); }
  }
  draw(c) {
    const { floor: y, x, reach } = this, { W } = field, S = field.foot ? 0.68 : 0.82; scenery(c, this.def.scene, this.lean * 0.3, 0, this.t, this.g.accent); glow(c, x, y - 130, W * 0.62, '#6c7fc4', 0.34); glow(c, x - W * 0.36, y - 60, 330, this.g.accent, 0.3); glow(c, x + W * 0.36, y - 60, 330, this.g.accent, 0.3); ground(c, y - 6, this.g.accent, this.lean * 0.2); if (this.slow > 0) { c.fillStyle = 'rgba(255,215,106,.07)'; c.fillRect(0, 0, W, field.H); }
    for (const s of [-1, 1]) { const hot = this.foes.some(f => f.side === s && f.d < reach && f.state !== 'out' && f.state !== 'leap') || this.shots.some(o => !o.back && o.side === s && o.d < reach + 30); c.save(); c.globalAlpha = hot ? 0.75 : 0.2; c.fillStyle = hot ? '#fff' : this.g.accent; c.beginPath(); c.ellipse(x + s * reach * 0.55, y + 16, reach * 0.42, 9, 0, 0, TAU); c.fill(); c.restore(); }
    for (const f of [...this.foes].sort((a, b) => b.d - a.d)) {
      const left = f.at === undefined ? f.side > 0 : f.to * f.side < f.from, fx = f.at !== undefined ? x + f.at : x + f.side * f.d, fy = y - (f.air || 0); let n = 's_run', i = loop('s_run', f.age, 20), k = S, a = 1; const L = f.boss;
      if (L) { n = 's_boss'; i = loop(n, f.age, 9); k *= 1.18; if (f.state === 'come' || f.state === 'leap') { n = 's_rush'; i = loop(n, f.age, 12); } if (f.state === 'swing') { n = 's_wave'; i = once(n, f.t, 0.6); } }
      else if (f.state === 'wind') { n = f.keeps ? 's_throw' : f.hp > 1 || f.kind !== 'runner' ? 's_ronin' : 's_slash'; i = n === 's_slash' ? 1 : 0; } else if (f.state === 'swing') { n = f.keeps ? 's_throw' : f.kind === 'runner' ? 's_slash' : 's_thrust'; i = f.keeps ? 1 : f.t > 0.4 ? 0 : n === 's_slash' ? 5 : 1; } else if (f.state === 'back') { n = 's_hurt'; i = 1; }
      if (f.state === 'out') { a = clamp((0.9 - f.t) * 2.5, 0, 1); if (!L) { n = 's_dead'; i = once(n, f.t, 0.4); } } if (f.state === 'wind') { glow(c, fx - f.side * 20, fy - 150 * k, 70, '#ff3b46', 0.3 + f.t / f.wind * 0.6); if (!f.keeps) { c.fillStyle = '#ff8a80'; c.font = '700 40px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText('!', fx, fy - 262 * k); } }
      figure(c, n, i, fx, fy, k, left, a); if (f.max > 1 && f.state !== 'out') { const w = L ? 150 : 14 * f.max; c.fillStyle = 'rgba(7,7,13,.7)'; c.fillRect(fx - w / 2 - 2, fy + 10, w + 4, 9); c.fillStyle = f.kind === 'leaper' || L ? '#ffb03b' : '#ff3b46'; c.fillRect(fx - w / 2, fy + 12, w * f.hp / f.max, 5); }
    }
    for (const s of this.shots) { const sx = x + s.side * s.d, sy = y - 112 * S / 0.82, dir = (s.back ? 1 : -1) * s.side; glow(c, sx, sy, 50, s.back ? '#4fd8ff' : '#ff3b46', 0.9); beam(c, sx - dir * 34, sy, sx, sy, s.back ? '#4fd8ff' : '#ff3b46', 5); }
    for (const a of this.arcs) { c.globalAlpha = 1 - a.t; const ay = y - (a.gun ? 150 : 110) * S / 0.82; if (a.drone) spider(c, { x: x + a.b, y: ay, size: 13, look: 'c', phase: this.t * 5, stun: 1, hurt: 0, colour: '#7fe3ff', hp: 1, max: 1, loose: true }); else beam(c, x + a.a + (a.gun ? this.face * 50 : 0), ay, x + a.b, ay, a.gun ? '#4fd8ff' : '#b9a4ff', a.gun ? 4 : 6); c.globalAlpha = 1; }
    let n = 't_idle', i = loop(n, this.t, 10); if (this.shield > 0) { n = 't_shield'; i = loop(n, this.t, 10); } if (this.act) { n = this.act.name; i = Math.min(this.act.cap ?? 99, once(n, this.act.t, this.act.time)); if (MOVES.includes(n)) i = Math.max(1, i); } if (this.g.over && this.g.health <= 0) { n = 't_dead'; this.fell ??= this.t; i = once(n, this.t - this.fell, 0.7); }
    glow(c, x + this.lean, y - 90, 130, this.shield > 0 ? '#5fc8ff' : '#8fd8ff', this.shield > 0 ? 0.6 : 0.25); if (this.shield > 0 && !this.act) figure(c, n, i, x, y, S, this.face > 0, 0.45); figure(c, n, i, x + this.lean, y, S, this.face < 0, this.slip > 0 ? 0.7 : 1);
    const got = Object.keys(this.up).filter(k => this.up[k]); if (got.length) { c.font = '600 17px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#cfd8f5'; const s = got.map(k => `${POWERS[k].name}${this.up[k] > 1 ? ` ${this.up[k]}` : ''}`), half = field.foot && s.length > 3 ? Math.ceil(s.length / 2) : s.length; c.fillText(s.slice(0, half).join('   '), W / 2, y + 46, W - 20); if (half < s.length) c.fillText(s.slice(half).join('   '), W / 2, y + 68, W - 20); }
    if (this.t < 7 && this.g.level === 1) { const txt = this.g.ptr.touch || field.foot ? 'Tap the side a fighter comes from' : 'Left and right arrows, or click that side'; c.font = '600 25px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(7,7,13,.75)'; const w = c.measureText(txt).width + 26; c.fillRect(W / 2 - w / 2, y + 40, w, 38); c.fillStyle = '#fff'; c.fillText(txt, W / 2, y + 67); }
  }
}
