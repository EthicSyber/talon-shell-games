// The fight itself: a fixed 60 steps a second, no drawing, no clock, no Math.random.
// step(inputs) moves the match on by one tick and returns what happened, for the screen and speakers.
import { FIGHTERS } from './moves.js';
import { ATLAS } from './atlas.js';

export const WORLD = { w: 1900, view: 1280, floor: 640, edge: 110 };
export const Z = 1.18; // picture pixels to world pixels
const BODY = 48, GAP = 168, DT = 1 / 60;
const SQUAT = 6, LATE = 2, V0 = 1400, G = 3820; // a jump: a short squat, then about 44 ticks in the air, 256 high at the top
const PICKUPS = ['hp', 'armor', 'power', 'meter'];

const BLAST = 175; // how far a grenade or a detonator reaches, either side
function reachOf(move, tick) {
  if (move.all || move.beam) return 9999;
  if (move.burst || move.fix) return move.reach;
  const i = Math.min(move.seq.length - 1, Math.max(0, Math.floor((tick - (move.delay || 0)) * move.rate)));
  const [s, f] = move.seq[i], fr = ATLAS[s].front;
  const three = [fr[f - 1] ?? fr[f], fr[f], fr[f + 1] ?? fr[f]].sort((a, b) => a - b);
  return Math.min(three[1] * Z, move.reach || 999);
}

/** How tall a fighter stands right now, for anything that flies at a height. */
const tall = (f) => (f.y > 0 ? 330 : f.low ? 240 : 380);
/** Is the opponent at a height this move touches? */
function level(m, f, foe) {
  if (m.all) return true;
  if (m.air) return f.y < foe.y + tall(foe) - 20 && f.y + 250 > foe.y;
  if (m.beam) return m.beam.y > foe.y + 20 && m.beam.y < foe.y + tall(foe);
  return foe.y < (m.up ? 330 : m.burst || m.slam != null ? 230 : m.lo ? 40 : 130);
}

/** A move's best reach, for the CPU and the move list. */
export function moveRange(move) {
  if (move.range) return move.range;
  if (move.all || move.beam || move.shot) return (move.range = 9999);
  let r = 0;
  for (const [a, b] of move.wins) for (let t = a; t < b; t++) r = Math.max(r, reachOf(move, t));
  return (move.range = r + BODY + (move.step || 0) * 0.35);
}

export class Match {
  constructor(opts) {
    this.opts = { rounds: 2, time: 60, pickups: true, training: false, ...opts };
    this.seed = (opts.seed || 1) >>> 0;
    this.wins = [0, 0];
    this.round = 0;
    this.stats = [0, 1].map(() => ({ hits: 0, best: 0, dmg: 0, perfect: 0 }));
    this.carry = [0, 0];
    this.begin();
  }

  rand() { // mulberry32
    let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  begin() {
    this.round++;
    this.tick = 0; this.phase = 'intro'; this.pt = 0; this.freeze = 0; this.slow = 0;
    this.time = this.opts.time * 60;
    this.shots = []; this.drops = []; this.nextDrop = 60 * 14; this.events = [];
    this.f = [0, 1].map((i) => {
      const p = this.opts.players[i], c = FIGHTERS[p.char], form = c.start, F = c.forms[form];
      return {
        i, c, char: p.char, form, F, x: i ? 1190 : 710, y: 0, vy: 0, low: false, upT: 0, landT: 0, flat: false, dir: i ? -1 : 1, vx: 0,
        hp: 100, max: 100, armor: F.armor, armorIdle: 0, meter: Math.max(this.carry[i], p.meter || 0), boost: 0, atk: p.attack || 1,
        state: 'intro', st: 0, anim: 'intro', at: 0, move: null, landed: null, wantChain: null, buffer: null, back: 0,
        stun: 0, combo: 0, comboDmg: 0, scale: 1, burstUsed: false, tap: {}, hist: [], held: {}, inv: 0, sealed: 0,
      };
    });
  }

  other(f) { return this.f[1 - f.i]; }
  emit(type, data) { this.events.push({ type, ...data }); }

  step(inputs) {
    this.events = [];
    this.tick++; this.pt++;
    const ins = this.f.map((f, i) => this.read(f, inputs[i] || {}));
    if (this.freeze > 0) { this.freeze--; return this.events; }
    if (this.phase === 'intro') {
      for (const f of this.f) f.at++;
      if (this.pt >= 100) { this.phase = 'fight'; this.pt = 0; for (const f of this.f) this.free(f); this.emit('fight'); }
      return this.events;
    }
    for (const f of this.f) this.act(f, ins[f.i]);
    this.place();
    // Both sides are checked before either lands, so equal attacks trade.
    for (const go of this.f.map((f) => this.strike(f))) go?.();
    this.fly();
    if (this.phase === 'fight') { this.upkeep(); this.judge(); } else if (this.phase === 'ko') this.after();
    return this.events;
  }

  // ---- input

  read(f, inp) {
    const h = f.held, press = {};
    for (const k of ['p', 'k', 'l', 'h', 'u', 'o', 'left', 'right', 'up', 'down']) { press[k] = !!inp[k] && !h[k]; h[k] = !!inp[k]; }
    const fwd = f.dir > 0 ? 'right' : 'left', back = f.dir > 0 ? 'left' : 'right';
    const d = h.down ? (h[fwd] ? '3' : h[back] ? '1' : '2') : h.up ? '8' : h[fwd] ? '6' : h[back] ? '4' : '5';
    if (f.hist.at(-1)?.d !== d) { f.hist.push({ d, t: this.tick }); if (f.hist.length > 8) f.hist.shift(); }
    if (press[back]) f.back = inp.slow ? -99 : this.tick;
    const out = { up: h.up, down: h.down, fwd: h[fwd] && !h[back], back: h[back] && !h[fwd], dash: 0, cmd: null, move: inp.move || null };
    for (const [k, s] of [[fwd, 1], [back, -1]]) if (press[k]) { if (this.tick - (f.tap[s] ?? -99) < 15) out.dash = s; f.tap[s] = this.tick; }
    for (const [k, b] of [['o', 'O'], ['u', 'U'], ['h', 'H'], ['l', 'L'], ['k', 'K'], ['p', 'P']]) if (press[k]) { out.cmd = this.command(f, d, b); break; }
    if (out.move) out.cmd = out.move;
    if (out.cmd) f.buffer = { id: out.cmd, btn: out.move ? null : 'OUHLKP'.split('').find((b) => press[b.toLowerCase()]), t: this.tick };
    else if (f.buffer && this.tick - f.buffer.t > (f.state === 'move' && f.st <= f.move.link + 1 ? 34 : 12)) f.buffer = null;
    return out;
  }

  command(f, d, b) {
    if (f.state === 'jump' && f.st > SQUAT + LATE) return 'PKL'.includes(b) ? f.F.cmd.air : null;
    const cmd = f.F.cmd, h = f.hist.filter((x) => this.tick - x.t < 24).map((x) => x.d).join('');
    if (/2.?6$/.test(h) && cmd['236' + b]) return cmd['236' + b];
    const dir = d === '3' ? ['3', '2', '6'] : d === '1' ? ['2', '4'] : [d];
    for (const x of dir) if (cmd[x + b]) return cmd[x + b];
    return cmd[b];
  }

  // ---- one fighter

  free(f) { f.up = false; f.state = 'idle'; f.st = 0; f.move = null; f.stun = 0; this.pose(f, 'idle'); }
  pose(f, name) { if (f.anim !== name) { f.anim = name; f.at = 0; } }

  can(f, m) {
    if (!m) return false;
    if ((m.cost || 0) > f.meter + 0.001) return false;
    if (f.sealed > 0 && m.sp) return false;
    if (m.to && this.opts.ready && !this.opts.ready(f.char, m.to)) return false;
    return true;
  }

  begins(f, id) {
    const m = f.F.moves[id], live = m?.shot?.kind === 'charge' && this.shots.find((s) => s.i === f.i && s.kind === 'charge' && !s.dead);
    if (live) { f.buffer = null; if (live.stuck) live.fuse = Math.min(live.fuse, 3); return false; } // a second press sets it off
    if (!this.can(f, m)) { if (m) this.emit('deny', { i: f.i }); f.buffer = null; return false; }
    const foe = this.other(f);
    f.meter = m.keep ?? f.meter - (m.cost || 0);
    if (!m.air) { if (f.state !== 'move') f.dir = foe.x >= f.x ? 1 : -1; f.low = f.up = false; f.vx = 0; }
    f.state = 'move'; f.st = 0; f.move = m; f.landed = new Set(); f.wantChain = null; f.buffer = null; f.touched = 0; f.anim = 'move'; f.at = 0; f.crushed = false;
    this.emit('move', { i: f.i, move: m });
    if (m.sup) { this.freeze = 42; this.emit('super', { i: f.i, move: m }); }
    return true;
  }

  act(f, inp) {
    const foe = this.other(f);
    f.st++; f.at++;
    if (f.inv > 0) f.inv--;
    if (f.sealed > 0) f.sealed--;
    if (f.upT > 0) f.upT--;
    if (f.landT > 0) f.landT--;
    if (this.phase !== 'fight') inp = { dash: 0 };
    if (f.state === 'idle') {
      f.dir = foe.x >= f.x ? 1 : -1;
      if (this.phase === 'fight' && f.buffer && !f.F.moves[f.buffer.id]?.air && this.begins(f, f.buffer.id)) return;
      if (inp.up && !f.landT) { f.state = 'jump'; f.st = 0; f.low = false; f.vx = 0; f.way = 0; this.pose(f, 'squat'); return; }
      if (inp.dash) { f.state = 'dash'; f.st = 0; f.dashDir = inp.dash * f.dir; f.low = false; this.pose(f, f.dashDir !== f.dir && f.F.anims.hop ? 'hop' : 'dash'); this.emit('dash', { i: f.i }); return; }
      const risk = inp.back && this.threat(foe, f), was = f.low;
      f.low = !!inp.down; if (was && !f.low) f.upT = 9;
      f.vx = risk || f.low ? 0 : inp.fwd ? f.F.speed * f.dir : inp.back ? -f.F.speed * 0.78 * f.dir : 0;
      f.guarding = !!inp.back;
      this.pose(f, f.low ? (risk && f.F.anims.cguard ? 'cguard' : 'crouch') : risk ? 'guard' : f.vx ? 'walk' : f.landT ? 'land' : f.upT && f.F.anims.rise ? 'rise' : 'idle');
      f.walkDir = Math.sign(f.vx * f.dir);
    } else if (f.state === 'dash') {
      f.vx = f.dashDir * 760 * Math.max(0.25, 1 - f.st / 20);
      if (f.dashDir !== f.dir && f.st < 9) f.inv = Math.max(f.inv, 1);
      if (f.st > 5 && f.buffer && f.dashDir === f.dir && this.begins(f, f.buffer.id)) return;
      if (f.st >= 16) this.free(f);
    } else if (f.state === 'jump') this.jump(f, inp);
    else if (f.state === 'fall') {
      f.y += f.vy * DT; f.vy -= G * DT;
      if (f.y <= -70 && f.vy < 0) { f.y = f.vy = 0; f.state = 'kd'; f.st = 0; f.anim = ''; this.pose(f, f.F.anims.akd ? 'akd' : 'kd'); f.vx *= 0.5; this.emit('thud', { i: f.i }); }
    } else if (f.state === 'move') this.doMove(f, foe);
    else if (f.state === 'land') { if (f.st >= f.stun) { f.state = 'idle'; f.st = 0; } }
    else if (f.state === 'guard' || f.state === 'hit') {
      f.vx *= 0.86;
      if (f.state === 'guard') { f.guarding = !!inp.back; if (f.st > 2) f.low = !!inp.down; this.poseGuard(f); }
      // A burst breaks out of a combo once a round, for a steep price.
      const b = f.buffer && f.F.moves[f.buffer.id];
      if (f.state === 'hit' && b?.burst && !f.burstUsed && f.meter >= 50 && this.phase === 'fight') {
        f.burstUsed = true; f.meter -= 50 - (b.cost || 0); f.inv = 30; foe.combo = 0; foe.comboDmg = 0; foe.scale = 1; this.emit('escape', { i: f.i }); this.begins(f, f.buffer?.id); return;
      }
      if (f.st >= f.stun) this.recover(f);
    } else if (f.state === 'kd') {
      f.vx *= 0.93; f.inv = 2;
      const a = f.F.anims[f.anim];
      if (f.at * a.rate >= a.seq.length) { this.recover(f); f.inv = 14; }
    } else f.vx *= 0.9;
    if (f.y > 0 && (f.state === 'ko' || f.state === 'win')) { f.vy -= G * DT; f.y = Math.max(0, f.y + f.vy * DT); }
    else if (f.y !== 0 && !this.aloft(f)) f.y = Math.abs(f.y) < 4 ? 0 : f.y * 0.5;
    f.x += f.vx * DT;
  }

  aloft(f) { return f.state === 'jump' || f.state === 'fall' || f.state === 'ko' || (f.state === 'move' && f.move?.air && f.up); }

  poseGuard(f) { this.pose(f, f.low ? (f.F.anims.cguard ? 'cguard' : 'crouch') : 'guard'); }

  /** Up: a short squat, then the air. Toward or away steers it until the feet leave the floor. */
  jump(f, inp) {
    const ground = f.st <= SQUAT + LATE;
    if (f.buffer && this.phase === 'fight') {
      const m = f.F.moves[f.buffer.id];
      if (m && !!m.air !== ground && this.begins(f, f.buffer.id)) return; // pressing a button right after up still gives the up move
    }
    if (f.st <= SQUAT) { f.way = inp.fwd ? 1 : inp.back ? -1 : f.way || 0; return; }
    if (f.st === SQUAT + 1) { f.vy = V0; f.up = true; f.vx = f.way * f.dir * (f.way > 0 ? 470 : 400); this.pose(f, 'air'); this.emit('jump', { i: f.i }); }
    if (this.rise(f)) this.touch(f, 3);
  }
  /** One tick of flight. True when the feet are back on the floor. */
  rise(f) { f.y += f.vy * DT; f.vy -= G * DT; if (f.y > 0 || f.vy > 0) return false; f.y = f.vy = 0; f.up = false; return true; }
  touch(f, stiff) { const foe = this.other(f); f.state = 'guard'; f.st = 0; f.stun = stiff; f.move = null; f.vx = 0; f.low = false; f.guarding = false; f.landT = 14; f.dir = foe.x >= f.x ? 1 : -1; f.anim = ''; this.pose(f, 'land'); f.state = 'land'; this.emit('land', { i: f.i }); }

  recover(f) { const foe = this.other(f); foe.combo = 0; foe.comboDmg = 0; foe.scale = 1; this.free(f); f.dir = foe.x >= f.x ? 1 : -1; }

  doMove(f, foe) {
    const m = f.move;
    if (m.air && f.up) { // the attack stays out until the feet touch the floor
      f.st = Math.min(f.st, m.landAt >= 0 ? m.landAt - 1 : m.wins.at(-1)[1] - 1); if (m.dive && f.vy < 0) f.vy -= m.dive * DT;
      if (!this.rise(f)) return;
      if (m.landAt < 0) { this.touch(f, 9); return; }
      f.st = m.landAt; f.vx = 0; this.emit('slam', { i: f.i });
    }
    const t = f.st, fast = 1;
    if (m.invAt && t >= m.invAt[0] && t <= m.invAt[1]) f.inv = Math.max(f.inv, 1);
    f.vx = m.step && t <= m.stepTicks && Math.abs(foe.x - f.x) > GAP + 6 ? m.step * f.dir * fast : 0;
    if (t === m.portAt) {
      const side = m.front ? -f.dir : f.dir, spot = foe.x + side * 190;
      f.x = Math.max(WORLD.edge, Math.min(WORLD.w - WORLD.edge, spot));
      if (Math.abs(f.x - foe.x) < GAP) f.x = foe.x - side * 190;
      f.dir = foe.x >= f.x ? 1 : -1;
      this.emit('port', { i: f.i, x: f.x });
    }
    if (t === m.healAt) { f.armor = Math.min(f.F.armor, f.armor + m.heal.armor); f.meter = Math.min(100, f.meter + m.heal.meter); this.emit('heal', { i: f.i }); }
    if (m.shots.includes(t)) {
      const s = m.shot, room = (foe.x - f.x) * f.dir, out = room > 0 ? Math.min(s.x, Math.max(40, room - 40)) : s.x; // never past a close opponent
      this.shots.push({ id: this.tick * 2 + f.i, i: f.i, x: f.x + out * f.dir, y: WORLD.floor - s.y, dir: f.dir, v: s.v, d: s.d, kind: s.kind, big: s.big, m, glow: f.F.glow, t: 0, ...(s.lob ? this.lob(f, foe, s, out) : {}) });
      this.emit('shot', { i: f.i, kind: s.kind });
    }
    if (f.buffer) this.link(f, m, t);
    if (f.move === m && t >= m.len) {
      if (m.to) this.enter(f, m.to);
      this.free(f);
    }
  }

  /** A thrown thing: speed and arc that bring it down where the opponent is standing now. */
  lob(f, foe, s, out) {
    const gap = Math.max(60, Math.min(1000, Math.abs(foe.x - f.x) - out)), T = s.lob + gap / 2600, drop = s.y - s.aim;
    return { v: gap / T, g: s.g, vy: -(s.g * T / 2 - drop / T), fuse: s.fuse || 0 };
  }

  /** Strings run on their own buttons; anything that touched can also be cancelled into a special. */
  link(f, m, t) {
    const b = f.buffer;
    const next = m.chain && b.btn && !/^(4|2|8)/.test(this.dirOf(f)) ? m.chain[b.btn] : m.chain && Object.values(m.chain).includes(b.id) ? b.id : null;
    if (next && t >= m.link && this.begins(f, next)) return;
    const n = f.F.moves[b.id];
    if (f.buffer && n && f.touched && t >= m.link && !m.sp && !m.sup && (n.sp || n.sup || n.to)) this.begins(f, b.id);
  }

  dirOf(f) { return f.hist.at(-1)?.d || '5'; }

  enter(f, form) {
    const F = f.c.forms[form], share = f.armor / f.F.armor;
    f.form = form; f.F = F; f.armor = F.armor * Math.max(share, F.drain ? 0.5 : 0);
    this.emit('form', { i: f.i, form, up: !!F.drain });
  }

  threat(a, f) {
    if (a.state === 'move' && a.move.wins.length && (a.move.air || a.move.all || a.move.burst || !(f.y > 130)) && a.st < a.move.wins.at(-1)[1] && Math.abs(a.x - f.x) < Math.min(1300, moveRange(a.move) + 130)) return true;
    return this.shots.some((s) => s.i !== f.i && s.stuck ? s.fuse < 34 && Math.abs(s.x - f.x) < BLAST : s.i !== f.i && Math.abs(s.x - f.x) < 420 && Math.sign(f.x - s.x) === s.dir);
  }

  place() {
    const [a, b] = this.f, lo = WORLD.edge, hi = WORLD.w - WORLD.edge;
    const clamp = (f) => { f.x = Math.max(lo, Math.min(hi, f.x)); };
    clamp(a); clamp(b);
    // Fighters stay within one screen of each other, and never share a spot.
    const far = WORLD.view - 200, d = b.x - a.x, ad = Math.abs(d);
    if (ad > far) { const cut = (ad - far) / 2, s = Math.sign(d); a.x += cut * s; b.x -= cut * s; }
    const ghost = (f) => f.inv > 0 && f.state === 'move' && f.move.port != null;
    if (ad < GAP && !ghost(a) && !ghost(b) && Math.abs(a.y - b.y) < 190) {
      const s = d ? Math.sign(d) : (a.dir || 1), push = Math.min(14, (GAP - ad) / 2);
      a.x -= push * s; b.x += push * s;
      if (a.x < lo) { b.x += lo - a.x; a.x = lo; } if (b.x < lo) { a.x += lo - b.x; b.x = lo; }
      if (a.x > hi) { b.x -= a.x - hi; a.x = hi; } if (b.x > hi) { a.x -= b.x - hi; b.x = hi; }
    }
  }

  // ---- hitting

  strike(f) {
    if (f.state !== 'move' || this.phase !== 'fight') return null;
    const m = f.move, foe = this.other(f);
    let go = null;
    m.wins.forEach(([a, b], n) => {
      if (go || f.st < a || f.st >= b || f.landed.has(n)) return;
      const dx = (foe.x - f.x) * f.dir, ad = Math.abs(dx);
      if (dx < -20 && !m.both && !m.all) return;
      if (ad - BODY > reachOf(m, f.st) + (m.burst ? 20 : 0)) return;
      if (!level(m, f, foe) || (this.immune(foe) && !m.all)) return;
      f.landed.add(n);
      go = () => this.land(f, foe, m, m.d, n === m.wins.length - 1, foe.x - f.dir * 20, WORLD.floor - (m.beam?.y || (m.air ? Math.max(foe.y, Math.min(f.y, foe.y + tall(foe) - 120)) + 90 : foe.y + (m.lo ? 70 : foe.low ? 170 : 235))));
    });
    return go;
  }

  immune(f) { return f.inv > 0 || f.state === 'kd' || f.state === 'ko' || f.state === 'fall'; }

  land(f, foe, m, d, last, x, y) {
    const facing = Math.sign(f.x - foe.x) || 1, away = foe.dir === facing;
    // Low attacks must be blocked crouching, attacks from the air standing.
    const right = m.all || m.shots.length > 0 || (m.lo ? foe.low : m.air && f.move === m ? !foe.low : true);
    const canGuard = right && foe.y <= 0 && (foe.state === 'idle' && foe.guarding || foe.state === 'guard' && foe.guarding) && (away || m.all);
    const own = f.move === m, remain = own ? m.len - f.st : 14;
    const hold = own && m.chain && m.shots.length ? m.hold + 12 - f.st : own && !last ? (m.wins.find((w) => w[0] > f.st)?.[0] ?? f.st) - f.st + 4 : own && m.hold ? m.hold - f.st : 0;
    const power = f.F.power * f.atk * (f.boost > 0 ? 1.3 : 1);
    if (f.touched !== undefined) f.touched++;
    if (canGuard) {
      if (this.tick - foe.back <= 9 && !m.all) { // tapped back at the last moment
        this.stats[foe.i].perfect++;
        foe.meter = Math.min(100, foe.meter + 10); foe.state = 'guard'; foe.st = 0; foe.stun = 5; this.poseGuard(foe);
        this.freeze = 8; f.vx = 0; this.emit('perfect', { i: foe.i, x, y }); return;
      }
      const chip = d * power * (m.gb ? 1.5 : m.sp || m.sup ? 0.9 : 0.6) * (m.all ? 1 : 1.35);
      foe.armor -= chip; foe.armorIdle = 0; foe.meter = Math.min(100, foe.meter + 3); f.meter = Math.min(100, f.meter + (m.cost ? 0 : 2.5));
      if (m.all) this.hurt(foe, d * 0.4, f);
      if (foe.armor <= 0) {
        foe.armor = 0; foe.state = 'hit'; foe.st = 0; foe.stun = 46; foe.anim = ''; this.pose(foe, 'hit'); foe.vx = -facing * 220;
        this.freeze = 14; this.emit('crush', { i: foe.i, x, y });
      } else {
        foe.state = 'guard'; foe.st = 0; foe.stun = Math.max(9, Math.min(28, remain - 7)); this.poseGuard(foe); foe.vx = -facing * 300;
        this.freeze = 4; this.emit('block', { i: foe.i, x, y });
      }
      return;
    }
    const counter = foe.state === 'move' && foe.st <= foe.move.start && !foe.move.sup;
    f.combo++; if (f.combo === 1) f.scale = 1;
    let dmg = d * power * (m.sup ? Math.max(0.7, f.scale) : f.scale) * (counter ? 1.25 : 1) * (foe.state === 'kd' ? 0.4 : 1);
    f.scale = Math.max(0.35, f.scale * 0.88);
    const soak = Math.min(foe.armor, dmg * 0.35); foe.armor -= soak; dmg -= soak; foe.armorIdle = 0;
    this.hurt(foe, dmg, f);
    f.comboDmg += dmg; this.stats[f.i].hits++; this.stats[f.i].best = Math.max(this.stats[f.i].best, f.combo);
    if (!m.cost && !m.sup) f.meter = Math.min(100, f.meter + 2.5 + d * 0.55);
    foe.meter = Math.min(100, foe.meter + d * 0.5);
    if (m.steal) { const s = Math.min(foe.meter, m.steal); foe.meter -= s; f.meter = Math.min(100, f.meter + s); foe.sealed = 240; }
    const high = foe.y > 20, low = foe.low;
    const heavy = d >= 9 || (m.kd && last);
    this.freeze = m.sup ? 16 : heavy ? 10 : 6;
    foe.move = null; foe.dir = facing; foe.state = 'hit'; foe.st = 0; foe.stun = 30;
    foe.flat = high || (m.kd && last); foe.up = false;
    if (foe.hp > 0) {
      if (high) { foe.state = 'fall'; foe.anim = ''; this.pose(foe, 'afall'); foe.vy = 420; foe.low = false; foe.vx = -facing * (m.kd ? 380 : 240); }
      else if ((m.kd && last) || f.combo >= 14) { foe.state = 'kd'; foe.st = 0; foe.anim = ''; this.pose(foe, 'kd'); foe.vx = -facing * (m.burst ? 620 : 430); }
      else { foe.state = 'hit'; foe.st = 0; foe.stun = Math.max(14, Math.min(56, Math.max((last ? remain : 21) + (counter ? 8 : 3), hold))); foe.anim = ''; this.pose(foe, low && foe.F.anims.chit ? 'chit' : 'hit'); foe.vx = -facing * (last ? 230 : 120); }
    }
    this.emit('hit', { i: foe.i, by: f.i, x, y, d: dmg, heavy, counter, combo: f.combo, move: m });
  }

  hurt(f, d, by) {
    f.hp = Math.max(0, f.hp - d); if (by) this.stats[by.i].dmg += d;
    if (this.opts.training && f.hp < 1) f.hp = 1;
  }

  fly() {
    for (const s of this.shots) {
      s.t++;
      if (s.stuck) { if (s.on != null) { const o = this.f[s.on]; s.x = o.x + s.off; s.y = WORLD.floor - (o.state === 'kd' ? 60 : 235) - o.y; } continue; }
      s.x += s.v * s.dir * DT; if (s.g) { s.y += s.vy * DT + s.g * DT * DT / 2; s.vy += s.g * DT; }
    }
    for (const s of this.shots) for (const o of this.shots) if (s.i < o.i && !s.dead && !o.dead && !s.stuck && !o.stuck && Math.abs(s.x - o.x) < 50 && Math.abs(s.y - o.y) < 130) { s.dead = o.dead = true; this.emit('clash', { x: s.x, y: s.y }); }
    for (const s of this.shots) {
      const foe = this.f[1 - s.i], near = !s.dead && !s.stuck && this.phase === 'fight' && Math.abs(s.x - foe.x) < BODY + 14 && WORLD.floor - s.y > foe.y - 10 && WORLD.floor - s.y < foe.y + tall(foe) + 5 && !this.immune(foe), down = s.g && s.y >= WORLD.floor - 20;
      if (s.kind === 'grenade') { if (!s.dead && (near || down)) this.blast(s, foe); }
      else if (s.kind === 'charge') {
        if (s.stuck) { if (--s.fuse <= 0) this.blast(s, foe); else if (s.fuse < 60 ? s.fuse % 12 === 0 : s.fuse % 24 === 0) this.emit('beep', { x: s.x, y: s.y }); }
        else if (!s.dead && (near || down)) { s.stuck = true; if (near) { s.on = foe.i; s.off = -s.dir * 34; } else s.y = WORLD.floor - 14; this.emit('stick', { x: s.x, y: s.y }); }
      } else if (near) { s.dead = true; this.land(this.f[s.i], foe, s.m, s.d, s.m.shots.length === 1 && !!s.m.kd, s.x, s.y); }
      if (s.x < -80 || s.x > WORLD.w + 80) s.dead = true;
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }

  blast(s, foe) {
    s.dead = true; this.emit('boom', { i: s.i, x: s.x, y: s.y, kind: s.kind });
    if (this.phase === 'fight' && Math.abs(s.x - foe.x) < BLAST && foe.y < WORLD.floor - s.y + 190 && !this.immune(foe)) this.land(this.f[s.i], foe, s.m, s.d, true, foe.x, s.y);
  }

  // ---- the round

  upkeep() {
    for (const f of this.f) {
      f.armorIdle += DT;
      if (f.armorIdle > 3) f.armor = Math.min(f.F.armor, f.armor + f.F.regen * DT);
      if (f.boost > 0) f.boost -= DT;
      if (f.F.drain && !(f.state === 'move' && f.move.sup)) {
        if (!this.opts.training) f.meter -= f.F.drain * DT;
        if (f.meter <= 0) { f.meter = 0; if (f.state === 'idle') { const back = Object.values(f.F.moves).find((m) => m.to === f.F.back && !m.sup); if (!this.begins(f, back.id)) this.enter(f, f.F.back); } }
      }
      if (this.opts.training) { f.meter = 100; if (f.state === 'idle' && this.other(f).state !== 'move') { f.hp = Math.min(f.max, f.hp + 60 * DT); f.armor = Math.min(f.F.armor, f.armor + 40 * DT); } }
    }
    if (this.opts.pickups && --this.nextDrop <= 0) {
      this.nextDrop = 60 * (15 + Math.floor(this.rand() * 6));
      const mid = (this.f[0].x + this.f[1].x) / 2;
      this.drops.push({ kind: PICKUPS[Math.floor(this.rand() * 4)], x: Math.max(160, Math.min(WORLD.w - 160, mid + (this.rand() - 0.5) * 700)), t: 0 });
      this.emit('drop', {});
    }
    for (const d of this.drops) {
      if (++d.t > 60 * 9) d.dead = true;
      if (d.t > 30) for (const f of this.f) if (!d.dead && Math.abs(f.x - d.x) < 55 && f.state !== 'kd' && f.y < 120) {
        d.dead = true;
        if (d.kind === 'hp') f.hp = Math.min(f.max, f.hp + 20); else if (d.kind === 'armor') f.armor = f.F.armor; else if (d.kind === 'power') f.boost = 8; else f.meter = Math.min(100, f.meter + 40);
        this.emit('pickup', { i: f.i, kind: d.kind });
      }
    }
    this.drops = this.drops.filter((d) => !d.dead);
    if (!this.opts.training && this.opts.time) this.time--;
  }

  judge() {
    const [a, b] = this.f;
    let win = null;
    if (a.hp <= 0 || b.hp <= 0) win = a.hp <= 0 && b.hp <= 0 ? 2 : a.hp <= 0 ? 1 : 0;
    else if (this.opts.time && this.time <= 0) win = Math.abs(a.hp - b.hp) < 0.5 ? 2 : a.hp > b.hp ? 0 : 1;
    if (win === null) return;
    const byKo = a.hp <= 0 || b.hp <= 0;
    this.phase = 'ko'; this.pt = 0; this.winner = win; this.freeze = byKo ? 26 : 0; this.shots = [];
    for (const f of this.f) if (f.hp <= 0) { f.state = 'ko'; f.st = 0; f.anim = ''; this.pose(f, f.flat && f.F.anims.ko2 ? 'ko2' : 'ko'); f.move = null; f.vx = -f.dir * 260; }
    if (win < 2) this.wins[win]++; else { this.wins[0]++; this.wins[1]++; }
    const perfect = win < 2 && this.f[win].hp >= 100;
    this.emit('ko', { winner: win, ko: byKo, perfect, text: byKo && win < 2 ? this.f[1 - win].c.ko : null });
  }

  after() {
    if (this.pt === 80 && this.winner < 2) { const w = this.f[this.winner]; w.state = 'win'; w.move = null; w.vx = 0; const n = ['win', 'win2', 'win3'].filter((k) => w.F.anims[k]); this.pose(w, n[this.tick % n.length]); }
    if (this.pt < 230) return;
    const need = this.opts.rounds, [a, b] = this.wins;
    if ((a >= need || b >= need) && a !== b) { this.phase = 'over'; this.result = a > b ? 0 : 1; this.emit('over', { winner: this.result }); }
    else if (a >= need && b >= need) { this.wins = [need - 1, need - 1]; this.next(); }
    else this.next();
  }

  next() { this.carry = this.f.map((f) => Math.min(50, f.F.drain ? 0 : f.meter)); this.begin(); this.emit('round', { round: this.round }); }

  /** The picture to show for a fighter: [sheet, frame]. */
  frame(f) {
    if (f.state === 'move' && f.move) { const m = f.move; return m.seq[Math.max(0, Math.min(m.seq.length - 1, Math.floor((f.st - (m.delay || 0)) * m.rate)))]; }
    const a = f.F.anims[f.anim] || f.F.anims.idle;
    if (f.state === 'jump' && f.anim === 'air') return a.seq[Math.min(a.seq.length - 1, Math.max(0, Math.floor((1 - f.vy / V0) / 2 * a.seq.length)))];
    let i = Math.floor(f.at * a.rate);
    if (a.loop) { if (i >= a.seq.length) i = a.from + (i - a.from) % (a.seq.length - a.from); if (f.anim === 'walk' && f.walkDir < 0) i = a.seq.length - 1 - i; }
    return a.seq[Math.min(a.seq.length - 1, i)];
  }
}
