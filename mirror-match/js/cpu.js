// The computer player. It sees the same match a person does, late by its reaction time,
// and presses moves from the same lists. Levels run 1 to 6.
import { moveRange } from './sim.js';

const LEVELS = [
  null,
  { react: 30, block: 0.18, press: 0.35, chain: 0.25, special: 0.12, punish: 0.2, rest: [34, 60], form: 0.3 },
  { react: 24, block: 0.34, press: 0.5, chain: 0.45, special: 0.22, punish: 0.35, rest: [24, 46], form: 0.5 },
  { react: 19, block: 0.5, press: 0.62, chain: 0.65, special: 0.3, punish: 0.55, rest: [16, 36], form: 0.75 },
  { react: 15, block: 0.64, press: 0.72, chain: 0.8, special: 0.36, punish: 0.72, rest: [10, 26], form: 0.9 },
  { react: 12, block: 0.74, press: 0.8, chain: 0.9, special: 0.42, punish: 0.85, rest: [6, 18], form: 1 },
  { react: 9, block: 0.84, press: 0.88, chain: 0.97, special: 0.46, punish: 0.95, rest: [3, 12], form: 1 },
];

export class Cpu {
  constructor(side, level = 2, seed = 7) { this.side = side; this.set(level); this.seed = seed * 977 + side; this.wait = 20; this.walk = 0; this.walkT = 0; this.guard = 0; this.seen = null; }
  set(level) { this.level = Math.max(1, Math.min(6, level)); this.k = LEVELS[this.level]; }
  rand() { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; }
  chance(p) { return this.rand() < p; }
  between([a, b]) { return a + this.rand() * (b - a); }

  think(m) {
    const me = m.f[this.side], foe = m.f[1 - this.side], k = this.k, out = {};
    if (m.phase !== 'fight' || m.freeze > 0) return out;
    const dist = Math.abs(foe.x - me.x), fwd = foe.x > me.x ? 'right' : 'left', back = foe.x > me.x ? 'left' : 'right';
    const can = (id) => id && m.can(me, me.F.moves[id]);
    const cmd = me.F.cmd;
    if (this.wait > 0) this.wait--;

    // In the air: one attack, timed to land on the way down.
    if (me.state === 'jump') {
      if (me.st > 8 && me.vy < 380 && dist < moveRange(me.F.moves[cmd.air]) + 90 && me.y < (this.level > 3 ? 235 : 300) && this.chance(0.12 + this.level * 0.05)) out.move = cmd.air;
      else if (me.st <= 7 && this.hop) out[this.hop] = true;
      return out;
    }

    // Notice each new attack once, and decide whether to block it.
    const danger = m.threat(foe, me), key = foe.move ? foe.move.id + (m.tick - foe.st) : m.shots.find((s) => s.i !== this.side)?.id;
    if (danger && key !== this.seen) { this.seen = key; this.guard = this.chance(k.block) ? 1 : 0; this.sharp = this.chance((this.level - 2) * 0.06); this.reads = this.chance(0.42 + this.level * 0.09); this.over = this.guard ? 0 : this.chance(0.05 + this.level * 0.05) ? 1 : 0; this.guardAt = m.tick + k.react * (0.6 + this.rand() * 0.6); }
    if (danger && this.guard && m.tick >= this.guardAt) { out[back] = true; out.slow = !this.sharp; out.down = this.stoop(foe); return out; }
    // Not blocking: get over a shot or a sweep, or under something that flies high.
    if (danger && this.over && m.tick >= this.guardAt - k.react * 0.3 && me.state === 'idle') {
      const s = m.shots.find((x) => x.i !== this.side && !x.g), h = s ? 640 - s.y : foe.move?.beam?.y;
      this.over = 0; if (h > 250) { this.duck = 26; } else if (s || foe.move?.lo) { this.leap(out, dist > 260 ? fwd : null); return out; }
    }
    if (this.duck > 0) { this.duck--; out.down = true; return out; }
    if (me.state === 'guard') { if (danger || this.chance(k.block)) out[back] = true; out.down = this.stoop(foe); return out; }

    if (me.state === 'hit') { const b = cmd['2H']; if (me.meter >= 50 && !me.burstUsed && foe.combo >= 3 && this.chance(0.015 * this.level)) out.move = b; return out; }

    // Carry a string on.
    if (me.state === 'move') {
      const mv = me.move;
      if (me.st === mv.link && !me.buffer) {
        const landed = foe.state === 'hit' || foe.state === 'guard';
        if (landed && me.meter >= 100 && can(cmd.O) && !mv.sp && this.chance(k.special)) out.move = cmd.O;
        else if (mv.chain && this.chance(landed ? k.chain : k.chain * 0.35)) out.move = this.pick(Object.values(mv.chain));
        else if (landed && !mv.sp && this.chance(k.special * 0.6)) { const s = Object.values(me.F.moves).filter((x) => x.sp && !x.port && !x.burst && can(x.id) && moveRange(x) >= dist); if (s.length) out.move = this.pick(s).id; }
      }
      return out;
    }
    if (me.state !== 'idle') return out;

    // Someone dropping in from above meets a rising attack.
    if (foe.state === 'jump' && foe.vy < 250 && dist < 290 && foe.y < 300 && this.seenJump !== m.tick - foe.st) {
      this.seenJump = m.tick - foe.st;
      if (this.chance(k.punish * 0.8)) { const list = Object.values(me.F.moves).filter((x) => x.up && !x.air && x.start < 16 && can(x.id)); if (list.length) { out.move = this.pick(list).id; this.wait = this.between(k.rest); return out; } }
    }

    // Take the opening when the other fighter is stuck finishing a move.
    if (foe.state === 'move' && foe.st > foe.move.stepTicks && foe.move.len - foe.st > 14 && this.seenOpen !== key) {
      this.seenOpen = key;
      if (this.chance(k.punish)) { const id = this.strikeFor(m, me, dist, foe.move.len - foe.st); if (id) { out.move = id; this.wait = this.between(k.rest); return out; } }
    }

    if (this.wait <= 0) {
      this.wait = this.between(k.rest);
      const r = this.rand();
      if (me.meter >= 100 && can(cmd.O) && !(me.F.drain && me.meter > 55 && me.F.moves[cmd.O].cost < 60 && foe.hp > 45) && this.chance(0.35 + k.special)) { out.move = cmd.O; return out; }
      if (me.F.drain && can(cmd.O) && (me.meter < 58 || foe.hp < 34) && this.chance(k.special)) { out.move = cmd.O; return out; }
      if (!me.F.drain && can(cmd.U) && this.chance(this.wantForm(me, dist) * k.form)) { out.move = cmd.U; return out; }
      if (dist > 230 && dist < 560 && foe.state !== 'kd' && foe.state !== 'fall' && this.chance(0.05 + this.level * 0.018)) { this.leap(out, fwd); return out; }
      if (foe.state === 'kd' || foe.state === 'fall') { this.go(dist > 300 ? fwd : back, 12); }
      else if (r < k.press) {
        const id = this.strikeFor(m, me, dist, 99);
        if (id) { out.move = id; return out; }
        this.go(fwd, 26);
      } else if (this.chance(k.special)) {
        const list = Object.values(me.F.moves).filter((x) => x.sp && can(x.id) && !x.steal && (x.burst ? dist < 260 : x.port != null ? dist > 330 : moveRange(x) >= dist && dist > 260));
        if (list.length) { out.move = this.pick(list).id; return out; }
      } else this.go(this.chance(dist > 420 ? 0.85 : 0.45) ? fwd : back, 18 + this.rand() * 24);
    }
    if (this.walkT > 0) {
      this.walkT--;
      if (!(this.walk === fwd && dist < 190)) out[this.walk] = true;
    } else if (dist > 520) out[fwd] = true;
    return out;
  }

  wantForm(me, dist) {
    const to = me.F.moves[me.F.cmd.U]?.to;
    if (to === 'zero') return dist > 240 ? 0.5 : 0.2;
    if (me.form === 'unarmed') return dist > 260 ? 0.55 : 0.12;
    if (me.form === 'ronin') return dist > 320 ? 0.2 : 0.03;
    return 0.02;
  }

  strikeFor(m, me, dist, room) {
    const heavy = m.f[1 - this.side].guarding;
    const list = Object.values(me.F.moves).filter((x) => x.wins.length && !x.air && !x.sup && !x.burst && x.port == null && !x.steal && x.start < room && m.can(me, x) && dist <= moveRange(x) * 0.96 && (!x.sp || this.chance(this.k.special)));
    if (!list.length) return null;
    // Quick moves up close, and guard breakers against someone who only blocks.
    const w = list.map((x) => (24 / (x.start + 6)) * (x.gb && heavy ? 3 : 1) * (x.lo ? (heavy && !m.f[1 - this.side].low ? 2.2 : 0.8) : 1) * (x.beam && dist < 250 ? 0.3 : 1));
    let r = this.rand() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i].id;
    return list[0].id;
  }

  /** Crouch to block? Low attacks need it, attacks from the air forbid it. A weaker computer gets it wrong more often. */
  stoop(foe) { const lo = !!foe.move?.lo; return this.reads ? lo : foe.move?.air ? true : false; }
  leap(out, way) { out.up = true; this.hop = way; if (way) out[way] = true; }

  go(way, t) { this.walk = way; this.walkT = t; }
  pick(a) { return a[Math.floor(this.rand() * a.length) % a.length]; }
}
