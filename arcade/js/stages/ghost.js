// Ghost Network, the exploring mode. Talon runs, jumps and shoots through one large map per area. New abilities open the way back into
// places she could see but not reach. The ghosts are Shadow RAT's, gone cold.
import { field, clamp, rand, dist, glow, beam, TAU } from '../engine.js';
import { figure, loop, once, need } from '../sprites.js';
import { ATLAS } from '../atlas.js';
import { scenery } from '../scenery.js';
import { spider } from './defense.js';
import { MAPS, TILE as T } from './ghost-maps.js';

/** What the camera sees, in map units. The map is drawn a little larger than the other modes. */
const view = { get z() { return field.foot ? 1.12 : 1.28; }, get W() { return field.W / this.z; }, get H() { return field.H / this.z; } };
export const SKILLS = {
  dash: { name: 'Phase Dash', keys: 'Press E, or tap Phase Dash, to dash. It passes through violet walls and through attacks.' },
  double: { name: 'Double Jump', keys: 'Jump again in the air to reach higher ledges.' },
  wall: { name: 'Wall Grip', keys: 'Push against a wall in the air to hold on to it, then jump to climb. She pulls herself up over ledges.' },
  cloak: { name: 'Cloak', keys: 'Press R, or tap Cloak, to turn unseen for 5 seconds. Ghosts, RATs and cameras lose you, and bosses strike where they last saw you. Attacking ends it, but that hit does double damage. Then it has to charge up again.' },
  grenade: { name: 'Binary Grenade', keys: 'Press G, or tap Grenade, to throw one in an arc. It bounces, then bursts, and it gets past a ronin\'s blade.' },
  deton: { name: 'Detonator', keys: 'Press T, or tap Detonator, to throw a charge that sticks where it lands. Press again when something walks past it.' },
  slam: { name: 'Ground Slam', keys: 'Press S or the down arrow in the air to slam the ground. It hurts everything close by and breaks cracked floors.' },
  remote: { name: 'Remote Hack', keys: 'Spider drones now hack too. Press Q near a floating node to open what it locks, even through a wall.' },
  overload: { name: 'Overload Shot', keys: 'Your shots now hit twice as hard and break orange armour.' },
};
const SIGNS = {
  hack: ['Locked. Hold H at the terminal to hack it', 'Locked. Hold the hack button at the terminal'], node: ['Send spider drones, Q, to hack the floating node', 'Tap Spider drones to hack the floating node'], pair: ['Take both seals to open the red door'], widow: ['When she raises her shield, hack a terminal to break it'],
  move: ['A and D or the arrows to move', 'Use the arrows on the left to move'], jump: ['Space to jump, hold it to jump higher', 'Hold the jump button to jump higher'], fire: ['J, F or a click to fire', 'Hold the fire button to shoot'],
  slide: ['Hold S while running to slide under it', 'Run and hold the down button to slide under it'], crawl: ['Hold S and move to crawl through', 'Hold down and move to crawl through'], ladder: ['Hold W to climb, Space to let go', 'Hold the jump button to climb'], kick: ['K to kick. A kick also sends shots back', 'Tap the kick button. A kick also sends shots back'],
  climb: ['Hold toward the wall and keep jumping'], crack: ['Cracked floor. Jump, then press S', 'Cracked floor. Jump, then tap the down button'],
  duck: ['Hold S or the down arrow to crouch, and shoot low', 'Hold the down button to crouch, and shoot low'], gate: ['A phase wall. Something above may get you through.'], dash: ['E to dash through the violet wall', 'Tap Phase Dash to pass the violet wall'], leap: ['Jump, then dash in the air'], double: ['Too high for one jump'], armour: ['Armoured. You need a stronger shot.'], seals: ['Take the three seals to open the red door'],
};

const SUIT = ['z_idle', 'z_run', 'z_jump', 'z_fall', 'z_flip', 'z_land', 'z_aim', 'z_runaim', 'z_duck', 'z_duckaim', 'z_hack', 'z_hurt', 'z_out', 'z_throw', 'z_slide', 'z_creep', 'z_crawl', 'z_wall', 'z_ledge', 'z_ladder', 'z_kick', 'z_airkick', 'z_drop', 'z_slam', 'z_aimup', 'z_grenade', 'z_deton', 'z_trigger', 'z_cloak', 'h_slide', 'h_creep', 'h_duck', 'h_flip', 'h_idle', 'h_run', 'h_jump', 'h_fall', 'h_dash'];

/* ---------- Movement. Kept apart from the rest so that the tests can plan routes with it ---------- */
export const newBody = (x, y) => ({ x, y, vx: 0, vy: 0, w: 32, h: 84, ground: false, face: 1, air: 0, coyote: 0, buffer: 0, dash: 0, wait: 0 });
const at = (map, x, y) => (y < 0 || x < 0 || x >= map.w ? 1 : y >= map.h ? 1 : map.t[y][x]);
const hard = (v, dash, slam) => v === 1 || (v === 9 && !slam) || v === 4 || v === 6 || v === 7 || (v === 3 && !dash);
export function touching(map, b, test) {
  for (let y = Math.floor((b.y - b.h) / T); y <= Math.floor((b.y - 0.01) / T); y++) for (let x = Math.floor((b.x - b.w / 2) / T); x <= Math.floor((b.x + b.w / 2 - 0.01) / T); x++) if (test(at(map, x, y))) return { x, y };
  return null;
}
/** One step. `i` is { left, right, up, down, jump, tapJump, tapDown, dash }. */
export function walk(map, b, i, dt, skills) {
  const TALL = 84, LOW = 44, room = () => !touching(map, { ...b, h: TALL }, v => hard(v)), here = (x, y) => at(map, Math.floor(x / T), Math.floor(y / T)), rung = y => here(b.x, y) === 8;
  if (b.ledge) { // pulling herself up over an edge
    const l = b.ledge; l.t += dt / 0.34; const k = Math.min(1, l.t); b.y = l.y + (l.ty - l.y) * Math.min(1, k * 1.4); b.x = l.x + (l.tx - l.x) * Math.max(0, k * 1.8 - 0.8); b.vx = b.vy = 0; if (k >= 1) { b.x = l.tx; b.y = l.ty; b.ledge = null; b.ground = true; b.air = 0; } return;
  }
  // ladders
  if (!b.climb && b.dash <= 0 && ((i.up && rung(b.y - 24)) || (i.down && b.ground && rung(b.y + 6) && !rung(b.y - 6)))) { b.climb = true; b.slam = false; if (!i.up) b.y += 8; b.low = false; b.h = TALL; }
  if (b.climb) {
    b.x += clamp((Math.floor(b.x / T) + 0.5) * T - b.x, -200 * dt, 200 * dt); b.vx = 0; b.vy = ((i.down ? 1 : 0) - (i.up ? 1 : 0)) * 215; b.ground = false; b.air = 0; b.y += b.vy * dt; b.buffer = 0;
    if (i.tapJump && !i.up) { b.climb = false; b.vy = -420; } else if ((i.left || i.right) && !i.up && !i.down) b.climb = false;
    else if (!rung(b.y - 2)) { if (b.vy < 0) { b.y = Math.ceil((b.y - 2) / T) * T; b.climb = false; b.ground = true; b.vy = 0; } else if (hard(here(b.x, b.y))) { b.y = Math.floor(b.y / T) * T; b.climb = false; b.ground = true; b.vy = 0; } else if (!rung(b.y - 24)) b.climb = false; }
    return;
  }
  // crouching, sliding and crawling
  if (b.ground && i.down && !b.low && b.dash <= 0 && hard(here(b.x, b.y + 4))) { b.low = true; if (Math.abs(b.vx) > 220 && (i.left || i.right)) { b.slide = 0.42; b.slid = true; } }
  b.slide = b.ground ? Math.max(0, (b.slide || 0) - dt) : 0; if (b.low && !b.slide && (!i.down || !b.ground) && room()) b.low = false; b.h = b.low ? LOW : TALL; b.prone = b.low && !room(); if (b.prone) i = { ...i, tapJump: false };
  if (b.low && i.tapJump) { b.low = false; b.slide = 0; b.h = TALL; }
  const dir = (i.right ? 1 : 0) - (i.left ? 1 : 0); if (dir && b.dash <= 0) b.face = dir;
  b.wait = Math.max(0, b.wait - dt); b.coyote = b.ground ? 0.1 : b.coyote - dt; b.buffer = i.tapJump ? 0.13 : b.buffer - dt;
  if (i.dash && skills.includes('dash') && b.wait <= 0) { b.dash = 0.23; b.wait = 0.55; b.dashed = true; }
  if (b.slam) { b.vx = 0; b.wind -= dt; b.vy = b.wind > 0 ? 0 : 1000; }
  else if (b.dash > 0) { b.dash -= dt; b.vx = b.face * 880; b.vy = 0; if (b.dash <= 0) { if (touching(map, b, v => v === 3)) b.dash = 0.02; else b.vx = b.face * 300; } }
  else {
    b.lock = Math.max(0, (b.lock || 0) - dt); const want = b.slide ? b.face * 540 : dir * (b.low ? 125 : 300), k = b.lock ? 0 : b.slide ? 9999 : (b.ground ? 3200 : 2100) * dt; b.vx += clamp(want - b.vx, -k, k); b.vy = Math.min(900, b.vy + 2200 * dt);
    b.cling = 0; if (skills.includes('wall') && !b.ground && dir) {
      const sx = b.x + dir * (b.w / 2 + 5), lx = b.x + dir * (b.w / 2 + 20), side = y => hard(here(sx, y)), head = b.y - b.h, ty = Math.round((head + 4) / T);
      if (Math.abs(head + 4 - ty * T) < 20 && at(map, Math.floor(lx / T), ty) === 1 && ![-1, -2].some(n => { const v = at(map, Math.floor(lx / T), ty + n); return hard(v) || v === 5; }) && !hard(here(b.x, ty * T - 20)) && !hard(here(b.x, ty * T - 68))) { b.ledge = { t: 0, x: b.x, y: b.y, tx: (Math.floor(lx / T) + 0.5) * T, ty: ty * T }; b.vx = b.vy = 0; b.low = false; return; }
      if (!b.lock && b.vy > -160 && side(b.y - 14) && side(b.y - 64)) { b.cling = dir; b.vy = Math.min(b.vy, 120); b.air = 0; if (b.buffer > 0) { b.vy = -790; b.vx = -dir * 240; b.lock = 0.1; b.buffer = 0; b.cling = 0; b.leapt = true; b.off = 0.3; } }
    }
    if (skills.includes('slam') && i.tapDown && !b.ground && !b.cling) { b.slam = true; b.wind = 0.13; b.flip = 0; }
    if (b.buffer > 0 && (b.coyote > 0 || (skills.includes('double') && b.air < 1))) { if (b.coyote <= 0) { b.air++; b.flip = 0.4; } b.vy = b.coyote > 0 ? -840 : -760; b.coyote = b.buffer = 0; b.ground = false; b.leapt = true; }
    if (!i.jump && b.vy < -260 && !b.off) b.vy += 5200 * dt;
  }
  b.off = Math.max(0, (b.off || 0) - dt); const ph = b.dash > 0, drop = b.slam; b.x += b.vx * dt;
  if (touching(map, b, v => hard(v, ph, drop))) { const s = Math.sign(b.vx); b.x = s > 0 ? Math.floor((b.x + b.w / 2) / T) * T - b.w / 2 - 0.02 : Math.ceil((b.x - b.w / 2) / T) * T + b.w / 2; b.vx = 0; if (b.dash > 0.02) b.dash = 0.02; }
  const was = b.y; b.y += b.vy * dt; const landed = b.ground; b.ground = false;
  if (touching(map, b, v => hard(v, ph, drop))) {
    if (b.vy >= 0) { b.y = Math.floor((b.y - 0.01) / T) * T; b.ground = true; } else b.y = Math.ceil((b.y - b.h) / T) * T + b.h;
    b.vy = 0;
  } else if (b.vy >= 0 && !(i.down && landed)) {
    const row = Math.floor(b.y / T), top = row * T; if (was <= top + 0.5 && b.y >= top) for (let x = Math.floor((b.x - b.w / 2) / T); x <= Math.floor((b.x + b.w / 2 - 0.01) / T); x++) if (at(map, x, row) === 2 || (at(map, x, row) === 8 && at(map, x, row - 1) !== 8)) { b.y = top; b.vy = 0; b.ground = true; break; }
  } else if (i.down && landed) b.y = was + 6;
  if (b.ground) { b.air = 0; if (b.slam) { b.slam = false; b.slammed = true; } } b.flip = Math.max(0, (b.flip || 0) - dt);
}

/* ---------- The foes ---------- */
const FOES = {
  crawler: { hp: 20, w: 40, h: 30, points: 60 }, weaver: { hp: 30, w: 46, h: 50, points: 110 }, floater: { hp: 30, w: 40, h: 70, points: 120 }, ghost: { hp: 45, w: 44, h: 90, points: 150 }, ronin: { hp: 80, w: 48, h: 90, points: 300 }, rat: { hp: 60, w: 44, h: 90, points: 200 }, blade: { hp: 90, w: 48, h: 90, points: 350 },
  guardian: { hp: 300, w: 60, h: 118, points: 1500, name: 'Ghost Ronin', big: 1.3 }, sentry: { hp: 40, w: 40, h: 40, points: 180 }, widow: { hp: 1050, w: 62, h: 118, points: 8000, name: 'Red Widow', big: 1.25 },
  boss: { hp: 760, w: 90, h: 165, points: 4000, name: 'The Widow Ghost', big: 1.8 },
};
/** The areas in order. Each one is harder than the one before. */
const AREAS = ['bridge', 'server', 'vault', 'core', 'grid', 'spire', 'throne', 'vents', 'climb', 'heart'];
/** Which black widows live in each area: '' black, s shadow, c cloaked, r Shadow Widow's red. */
const BROOD = { vault: 's', core: 'c', grid: 'c', spire: 's', throne: 'r', vents: 's', climb: 's', heart: 'r' }, WEB = { '': '#7fd8e8', s: '#9a5bff', c: '#7fe3ff', r: '#ff3b46' };
class Foe {
  constructor(s, kind, x, y) { Object.assign(this, { s, kind, ...FOES[kind], x, y, home: x, homeY: y, look: kind === 'crawler' || kind === 'weaver' ? s.brood : undefined, face: x > s.b.x ? -1 : 1, state: 'walk', t: 0, age: rand(9), hurt: 0, shown: 1, dir: -1, nimble: rand(1.5) }); this.max = this.hp; this.tall = this.h; }
  get box() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
  /** True when this foe can stand at x without walking off its ledge. */
  footing(x) { const m = this.s.map, tx = Math.floor(x / T), ty = Math.floor((this.y - 1) / T); return !hard(at(m, tx, ty)) && !hard(at(m, tx, ty - 1)) && [1, 2, 4, 9].includes(at(m, tx, ty + 1)); }
  go(v, dt) { const x = this.x + v * dt; if (this.footing(x + Math.sign(v) * this.w / 2)) { this.x = x; return true; } return false; }
  set(state) { this.state = state; this.t = 0; this.struck = false; }
  strike(reach, damage) { const b = this.s.b, dx = (b.x - this.x) * this.face; if (!this.struck && dx > -30 && dx < reach && Math.abs(b.y - this.y) < 90 * (this.big || 1)) { this.struck = true; this.s.hit(damage, this.x); } }
  update(dt) {
    const b = this.s.prey, lost = this.s.cloak > 0 && !this.big, dx = lost ? 9999 * (this.face || 1) : b.x - this.x, dy = lost ? 0 : b.y - this.y, near =   // nobody small can find her while she is cloaked; the big ones go for where they last saw her
      Math.abs(dx) < 440 && Math.abs(dy) < 110; this.t += dt; this.age += dt; this.hurt -= dt;
    if (this.look === 'c') this.seen = (this.seen ?? 0.2) + ((Math.hypot(dx, dy) < 230 || this.hurt > 0 ? 1 : 0.2) - (this.seen ?? 0.2)) * Math.min(1, dt * 5);   // a cloaked widow only shimmers until Talon is close
    this.nimble -= dt; this.guard -= dt; if (this.move(dt)) return; if (this.h !== this.tall) this.h = this.tall;
    this[this.kind](dt, dx, dy, near);
  }
  /** She crawls back and forth. With Talon close on the same ledge she charges up, glowing, and then pounces. */
  /** Jumps, slides, ducks and falls are the same for everyone who has them. True while one of them is under way. */
  move(dt) {
    const { arc } = this, S = this.s;
    if (arc) {
      const k = Math.min(1, this.t / arc.d); this.x = arc.x0 + (arc.x1 - arc.x0) * k; this.y = arc.y0 + (arc.y1 - arc.y0) * k - 4 * arc.up * k * (1 - k); if (arc.then === 'dive' && k > 0.55) this.strike(110, 15); if (k < 1) return true;
      this.arc = null; this.y = this.homeY = arc.y1; this.set(arc.then); return true;
    }
    if (this.state === 'duck') { this.h = 50; if (this.t > 0.6) this.set('walk'); return true; }
    if (this.state === 'slide') { this.h = 50; if (this.t > 0.14 && this.t < 0.62) { if (!this.go(this.face * 430, dt)) this.t = 0.62; this.strike(74, 11); } if (this.t > 1) this.set('walk'); return true; }
    if (this.state === 'down') { if (this.t > this.lie) this.set(this.big ? 'aim' : 'walk'); return true; }
    if (this.state === 'land') { if (this.t > 0.28) this.set(this.big ? 'aim' : 'walk'); return true; }
    if (this.state === 'cut') { if (this.t < 0.16) this.strike(128, 15); if (this.t > 0.85) this.set(this.big ? 'aim' : 'walk'); return true; }
    return false;
  }
  stand(x, y) { const was = this.y; this.y = y; const ok = this.footing(x) && this.footing(x - this.w / 2) && this.footing(x + this.w / 2); this.y = was; return ok; }
  /** Jump to a spot if he can stand there and nothing is in the way. */
  hop(x, y, then, up = Math.max(70, this.y - y + 60), d = 0.62) {
    if (!this.stand(x, y)) return false; const m = this.s.map; for (let k = 0.1; k < 0.95; k += 0.1) { const px = this.x + (x - this.x) * k, py = this.y + (y - this.y) * k - 4 * up * k * (1 - k); for (const h of [4, 60, 100]) if (hard(at(m, Math.floor(px / T), Math.floor((py - h) / T)))) return false; }
    this.face = Math.sign(x - this.x) || this.face; this.set('hop'); this.arc = { x0: this.x, y0: this.y, x1: x, y1: y, up, d, then }; this.s.g.play('tick'); return true;
  }
  /** Follow Talon to another ledge, or over a gap. */
  follow(dx, dy) {
    if (this.nimble > 0 || Math.abs(dx) > (this.big ? 620 : 420) || Math.abs(dy) > 250) return false; const p = this.s.prey, side = Math.sign(dx) || 1; if (!this.s.b.ground) return false;
    for (const off of [70, 110, 40, -60]) if (this.hop(p.x - side * off, p.y, 'land')) { this.nimble = 2.2; return true; } this.nimble = 0.5; return false;
  }
  /** Knocked out of a jump: she drops where she is, and lies there. */
  drop() { const { arc, x, y: y0 } = this; let to = null; for (let y = Math.ceil(y0 / T) * T; to === null && y < y0 + 9 * T; y += T) if (this.stand(x, y)) to = y; this.lie = 1.7; this.set('hop'); this.arc = { x0: x, y0, x1: to === null ? arc.x1 : x, y1: to ?? arc.y1, up: 0, d: 0.34, then: 'down', hit: true }; }
  /** Some of Talon's shots he sees coming, and ducks. A low shot or a kick still gets him. */
  dodge() {
    if (this.nimble > 0) return false; const s = this.s.bolts.find(s => !s.foe && !s.low && !s.passed?.has(this) && (this.x - s.x) * s.vx > 0 && Math.abs(this.x - s.x) < 190 && s.y > this.y - 100 && s.y < this.y - 56); if (!s) return false;
    (s.passed ??= new Set()).add(this); if (Math.random() > 0.4) return false; this.nimble = 2.6; this.set('duck'); return true;
  }
  crawler(dt, dx, dy) {
    this.rest = (this.rest ?? 0.6) - dt;
    if (this.state === 'rear') { if (this.t > 0.55) this.set('pounce'); return; }
    if (this.state === 'pounce') { if (!this.go(this.dir * 330, dt) || this.t > 0.6) { this.rest = 2.4; this.set('walk'); } return; }
    if (Math.abs(dx) < 230 && Math.abs(dy) < 40 && this.rest <= 0 && this.hurt <= 0) { this.dir = this.face = Math.sign(dx) || 1; return this.set('rear'); }
    if (!this.go(this.dir * 80, dt)) this.dir *= -1; this.face = this.dir;
  }
  /** A widow on the back wall. She climbs up and down, and hurries when Talon is right below or above her. */
  weaver(dt, dx) {
    if (!this.span) { const m = this.s.map, tx = Math.floor(this.x / T), ty = Math.floor((this.y - 1) / T); let a = ty, b = ty; while (ty - a < 4 && !hard(at(m, tx, a - 1))) a--; while (b - ty < 4 && !hard(at(m, tx, b + 1)) && at(m, tx, b + 1) !== 5) b++; this.span = [a * T + 56, (b + 1) * T - 4]; this.turn = 0; }
    const v = Math.abs(dx) < 70 ? 150 : 62; this.y += this.dir * v * dt; if (this.y < this.span[0]) this.dir = 1; if (this.y > this.span[1]) this.dir = -1; this.y = Math.max(Math.min(this.y, this.span[1]), Math.min(...this.span)); this.turn += ((this.dir > 0 ? 0 : Math.PI) - this.turn) * Math.min(1, dt * 7);
  }
  floater(dt, dx, dy) {
    const d = Math.hypot(dx, dy - 10), wake = d < 460 || this.awake; if (d < 460) this.awake = true; if (d > 800) this.awake = false; const v = this.hurt > 0 ? -60 : 84;
    if (wake && d > 6) { this.x += dx / d * v * dt; this.y += (dy + 6) / d * v * dt; this.face = Math.sign(dx) || 1; } this.y += Math.sin(this.age * 3) * 14 * dt;
  }
  ghost(dt, dx, dy, near) {
    if (this.state === 'slash') { if (this.t > 0.5 && this.t < 0.68) this.strike(118, 12); if (this.t > 1.15) this.set('walk'); return; }
    if (this.hurt > 0) return;
    if (this.dodge()) return; if (Math.abs(dy) >= 70 && this.follow(dx, dy)) return;
    if (near && Math.abs(dy) < 70) { this.face = Math.sign(dx) || 1; if (Math.abs(dx) < 96) { this.set('slash'); return; } this.fast = this.go(this.face * 165, dt); if (!this.fast && this.follow(dx, dy)) return; }
    else { this.fast = false; if (!this.go(this.dir * 60, dt)) this.dir *= -1; this.face = this.dir; }
  }
  /** A living Shadow RAT. He runs you down, and throws from further off. */
  rat(dt, dx, dy, near) {
    this.rest = (this.rest || 0) - dt; const S = this.s;
    if (this.state === 'slash') { if (this.t > 0.42 && this.t < 0.6) this.strike(118, 13); if (this.t > 0.95) this.set('walk'); return; }
    if (this.state === 'toss') { if (!this.struck && this.t > 0.38) { this.struck = true; S.g.play('laser'); S.bolts.push({ x: this.x + this.face * 44, y: this.y - 72, vx: this.face * 400, vy: 0, foe: true, life: 1.6, dmg: 9, red: true }); } if (this.t > 0.8) { this.rest = 2; this.set('walk'); } return; }
    if (this.hurt > 0) return; this.sneak = false; if (this.dodge()) return; if (Math.abs(dy) >= 70 && this.follow(dx, dy)) return;
    if (near && Math.abs(dy) < 70) { this.face = Math.sign(dx) || 1; if (Math.abs(dx) < 92) return this.set('slash'); if (Math.abs(dx) > 220 && this.rest <= 0) return this.set('toss'); if (Math.abs(dx) > 140 && Math.abs(dx) < 230 && this.nimble <= 0) { this.nimble = 3; return this.set('slide'); } this.fast = this.go(this.face * 205, dt); if (!this.fast && this.follow(dx, dy)) return; this.keen = 4; }
    else { this.fast = false; this.keen = (this.keen || 0) - dt; this.sneak = S.cloak > 0 && this.keen > 0; if (!this.go(this.dir * (this.sneak ? 44 : 66), dt)) this.dir *= -1; this.face = this.dir; }   // he goes low to search when she vanishes
  }
  /** A living ronin. His blade turns shots away while he walks in, and he is open after he strikes. */
  blade(dt, dx, dy, near) {
    if (this.state === 'thrust') { if (this.t < 0.24) { this.go(this.face * 660, dt); this.strike(122, 16); } if (this.t > 1.25) this.set('walk'); return; }
    if (this.state === 'aim') { if (this.t > 0.5) this.set('thrust'); return; }
    this.fast = false; if (near && Math.abs(dy) < 60 && this.nimble <= 0 && Math.abs(dx) > 180 && Math.abs(dx) < 340 && this.hop(this.s.prey.x - Math.sign(dx) * 78, this.y, 'cut', 92, 0.6)) { this.nimble = 3.4; return; }
    if (near && Math.abs(dy) < 60 && this.nimble <= 0 && Math.abs(dx) > 130 && Math.abs(dx) < 240) { this.nimble = 3; this.face = Math.sign(dx) || 1; return this.set('slide'); } if (this.state === 'walk' && Math.abs(dy) >= 70 && this.follow(dx, dy)) return;
    if (near) { this.face = Math.sign(dx) || 1; if (Math.abs(dx) > 250) this.fast = this.go(this.face * 200, dt); else if (Math.abs(dx) > 170) this.go(this.face * 105, dt); else if (this.t > 0.5) this.set('aim'); } else { if (!this.go(this.dir * 50, dt)) this.dir *= -1; this.face = this.dir; }
  }
  /** Fades out, comes back beside you, and thrusts. */
  ronin(dt, dx, dy, near) {
    if (this.state === 'walk') { this.face = Math.sign(dx) || 1; if (near && this.t > 0.5) this.set('fade'); return; }
    if (this.state === 'fade') { this.shown = Math.max(0, 1 - this.t * 3); if (this.t > 0.7) { const side = Math.sign(dx) || 1, to = [b => b + side * 190, b => b - side * 190].map(f => f(this.s.prey.x)).find(x => this.footing(x) && Math.abs(this.s.prey.y - this.y) < 60); if (to) this.x = to; this.face = Math.sign(this.s.prey.x - this.x) || 1; this.set('aim'); } return; }
    if (this.state === 'aim') { this.shown = Math.min(1, this.t * 5); if (this.t > 0.6) this.set('thrust'); return; }
    if (this.state === 'thrust') { if (this.t < 0.26) { this.go(this.face * 640, dt); this.strike(120, 16); } if (this.t > 1) this.set('walk'); }
  }
  guardian(dt, dx, dy) {
    const S = this.s; if (!this.awake) { if (!this.roused && (Math.abs(dx) > 520 || Math.abs(dy) > 330)) { this.face = Math.sign(dx) || 1; return; } this.awake = true; S.g.play('emp'); S.g.fx.say(field.W / 2, field.H * 0.3, this.name, '#e2b8ff', 46); this.set('aim'); }
    const rage = this.hp < this.max / 2; this.shown = 1;
    if (this.state === 'aim') { const up = dy < -90; if (this.t < 0.45) this.face = Math.sign(dx) || 1; if (Math.abs(dx) > 190) this.go(this.face * (rage ? 210 : 160), dt); if (this.t > (rage ? 0.65 : 0.9) && this.turn % 4 === 1 && Math.abs(dx) > 150 && Math.abs(dx) < 520 && this.hop(S.prey.x - Math.sign(dx) * 90, this.y, 'cut', 110, 0.62)) this.turn++; else if (this.t > (rage ? 0.65 : 0.9)) this.set(up || Math.abs(dx) > 480 || this.turn % 3 === 2 ? 'wave' : 'thrust'), this.turn++; }
    else if (this.state === 'thrust') { if (this.t < 0.42) { this.go(this.face * 720, dt); this.strike(150, 16); } if (this.t > 1.2) this.set(rage && Math.random() < 0.5 ? 'fade' : 'aim'); }
    else if (this.state === 'wave') { if (!this.struck && this.t > 0.35) { this.struck = true; S.g.play('laser'); const up = dy < -90; for (const v of rage ? [20, 62] : [20]) { const x = this.x + this.face * 60, y = this.y - v - (up ? 50 : 0), ax = S.prey.x - x, ay = S.prey.y - 40 - y, m = Math.hypot(ax, ay) || 1; S.bolts.push({ x, y, vx: up ? ax / m * 430 : this.face * 430, vy: up ? ay / m * 430 : 0, foe: true, life: 2, dmg: 14 }); } } if (this.t > 1.1) this.set('aim'); }
    else if (this.state === 'fade') { this.shown = Math.max(0, 1 - this.t * 3); if (this.t > 0.6) { const to = S.prey.x + (Math.sign(dx) || 1) * 230; if (this.footing(to)) this.x = to; this.set('aim'); } }
  }
  boss(dt, dx, dy) {
    const S = this.s; if (!this.awake) { if (!this.roused && (Math.abs(dx) > 620 || Math.abs(dy) > 330)) return; this.awake = true; S.g.play('emp'); S.g.fx.say(field.W / 2, field.H * 0.3, this.name, '#e2b8ff', 50); this.set('aim'); }
    const rage = this.hp < this.max * 0.55; this.lift = Math.max(0, (this.lift || 0) - dt * 260);
    if (this.state === 'aim') { this.face = Math.sign(dx) || 1; this.fast = Math.abs(dx) > 400 && this.go(this.face * 260, dt); this.pace = !this.fast && Math.abs(dx) > 190 && this.go(this.face * 95, dt); if (this.t > (rage ? 0.7 : 1)) this.set(['rush', 'wave', 'crouch', 'rain'][this.turn++ % 4]); }
    else if (this.state === 'crouch') { if (this.t > 0.42) { const side = Math.sign(dx) || 1; if (![0, 60, -60, 130, 200].some(o => this.hop(S.prey.x - side * o, this.y, 'slam', 190, 0.8))) this.set('rush'); } }
    else if (this.state === 'slam') { if (!this.struck) { this.struck = true; S.g.play('kill'); S.g.fx.jolt(13); S.g.fx.ring(...S.screen(this.x, this.y), '#c98bff', 190, 0.4); const b = S.b; if (Math.abs(b.x - this.x) < 165 && b.y > this.y - 40 && b.y < this.y + 20) S.hit(16, this.x); } if (this.t > 0.7) this.set('aim'); }
    else if (this.state === 'rush') { if (this.t > 0.4 && this.t < 1.35) { if (!this.go(this.face * 620, dt)) this.t = 1.35; this.strike(110, 18); } if (this.t > 1.8) this.set('aim'); }
    else if (this.state === 'wave') { const n = Math.floor((this.t - 0.4) / 0.35); if (n >= 0 && n < (rage ? 4 : 3) && n !== this.shot) { this.shot = n; S.g.play('laser'); S.bolts.push({ x: this.x + this.face * 80, y: this.y - (n % 2 ? 96 : 22), vx: this.face * 460, vy: 0, foe: true, life: 3, dmg: 13, red: this.look === 's' }); } if (this.t > 2.2) { this.shot = -1; this.set('aim'); } }
    else if (this.state === 'rain') { this.lift = Math.min(90, this.t * 260); const n = Math.floor(this.t / 0.22); if (n !== this.shot && this.t < 1.8) { this.shot = n; S.bolts.push({ x: S.prey.x + rand(-230, 230), y: this.y - 370, vx: 0, vy: 360, foe: true, life: 1.4, dmg: 11, red: this.look === 's' }); } if (rage && !this.called && this.t > 1) { this.called = true; for (const k of [-1, 1]) S.foes.push(Object.assign(new Foe(S, 'floater', this.x + k * 200, this.y - 190), { awake: true })); } if (this.t > 2.3) { this.shot = -1; this.set('aim'); } }
  }
  /** A camera on the ceiling. It aims, then fires. */
  sentry(dt, dx, dy) { const d = Math.hypot(dx, dy), S = this.s; if (d > 560) { this.t = 0; return; } if (this.t > 1.9) { this.t = 0; const oy = this.y - 18, ty = S.prey.y - 46 - oy, m = Math.hypot(dx, ty) || 1; S.g.play('laser'); S.bolts.push({ x: this.x, y: oy, vx: dx / m * 330, vy: ty / m * 330, foe: true, life: 2.2, dmg: 9, red: true }); } }
  /** The Red Widow. She fights by hand, changes form at half health, and hides behind a shield that only hacking brings down. */
  widow(dt, dx, dy) {
    const S = this.s, big = (s, colour = '#ff8a80') => S.g.fx.say(field.W / 2, field.H * 0.3, s, colour, 48); if (!this.awake) { this.face = Math.sign(dx) || 1; if (!this.roused && (Math.abs(dx) > 640 || Math.abs(dy) > 330)) return; this.awake = true; S.g.play('emp'); big(this.name); this.set('aim'); }
    if (!this.form2 && this.hp < this.max / 2) { this.form2 = true; this.w = 74; this.big = 1.45; this.h = 136; this.set('change'); S.bolts = S.bolts.filter(b => !b.foe); S.g.play('emp'); S.g.fx.jolt(12); }
    if (this.state === 'change') { if (this.t > 1.8) { this.name += ', unbound'; this.set('aim'); big('Unbound'); } return; }
    this.raised ||= new Set(); if (S.items.some(o => o.arena)) for (const at of [0.8, 0.38, 0.16]) if (this.hp / this.max < at && !this.raised.has(at)) { this.raised.add(at); this.shield = true; S.g.play('deflect'); big('Shield up. Hack a terminal', '#9beaff'); }
    const two = this.form2, slow = this.shield ? 1.7 : 1, far = Math.abs(dx), side = Math.sign(dx) || 1, free = !this.shield, more = free && 'w_jump' in ATLAS;
    if (this.state === 'aim') {
      this.face = side; if (more && Math.abs(dy) >= 70 && this.follow(dx, dy)) return; if (far > 150 && free) this.go(side * (two ? 190 : 150), dt);
      if (more && this.nimble <= 0 && S.bolts.some(s => !s.foe && (this.x - s.x) * s.vx > 0 && Math.abs(this.x - s.x) < 200 && s.y > this.y - 130 && s.y < this.y)) { this.nimble = 4.5; if (Math.random() < 0.55) return this.set('block'); }
      if (this.t > (two ? 0.75 : 0.9) * slow) {
        if (far < 150 && Math.abs(dy) < 80) { const n = more ? this.turn++ % 3 : 0; if (n === 2 && [170, 120].some(d => this.hop(this.x - side * d, this.y, Math.random() < 0.6 ? 'coil' : 'aim', 34, 0.36))) { this.face = side; this.arc.back = true; return; } this.set(n === 1 ? 'low' : 'kick'); }
        else { const n = (two ? ['rush', 'dive', 'bolt', 'rain', 'dive', 'rush', 'call'] : ['bolt', 'dive', 'lunge', 'bolt'])[this.turn++ % (two ? 7 : 4)]; this.set(n !== 'dive' ? n : more && far < 620 ? 'coil' : 'bolt'); }
      }
    } else if (this.state === 'coil') { this.face = side; if (this.t > 0.36) { const ys = S.b.ground ? [S.prey.y, this.y] : [this.y]; if (!ys.some(y => Math.abs(y - this.y) < 250 && [70, 20, 130, -60].some(o => this.hop(S.prey.x - side * o, y, 'dive', Math.max(150, this.y - y + 90), 0.62 + far / 2400)))) this.set(two ? 'rush' : 'lunge'); } }
    else if (this.state === 'dive') { if (two && !this.rang) { this.rang = true; S.g.fx.jolt(9); S.g.play('kill'); S.g.fx.ring(...S.screen(this.x, this.y), '#ff5a60', 150, 0.35); if (S.b.ground && Math.abs(S.b.x - this.x) < 135 && Math.abs(S.b.y - this.y) < 30) S.hit(14, this.x); } if (this.t > (two ? 0.85 : 0.75)) { this.rang = false; this.set('aim'); } }
    else if (this.state === 'low') { if (this.t > 0.34 && this.t < 0.52 && S.b.y > this.y - 34) this.strike(two ? 205 : 150, two ? 14 : 11); if (this.t > 0.95) this.set('aim'); }
    else if (this.state === 'block') { this.face = side; if (this.t > 0.85) this.set(far < 170 && Math.abs(dy) < 60 ? 'low' : 'aim'); }
    else if (this.state === 'kick') { if (this.t > 0.38 && this.t < 0.56) this.strike(two ? 190 : 165, two ? 16 : 13); if (this.t > 1) this.set('aim'); }
    else if (this.state === 'lunge' || this.state === 'rush') { if (this.t > 0.45 && this.t < (two ? 1.05 : 0.8)) { this.go(this.face * (two ? 700 : 600), dt); this.strike(two ? 130 : 110, two ? 17 : 13); } if (this.t > 1.6) this.set('aim'); }
    else if (this.state === 'bolt') { const n = Math.floor((this.t - 0.4) / 0.4); if (n >= 0 && n < (two ? 3 : 2) && n !== this.shot) { this.shot = n; S.g.play('laser'); S.bolts.push({ x: this.x + this.face * 70, y: this.y - (n % 2 ? 104 : 24), vx: this.face * 480, vy: 0, foe: true, life: 2.6, dmg: 13, red: true }); } if (this.t > 1.9) { this.shot = -1; this.set('aim'); } }
    else if (this.state === 'rain') { const n = Math.floor(this.t / 0.24); if (n !== this.shot && this.t < 1.7) { this.shot = n; S.bolts.push({ x: S.prey.x + rand(-250, 250), y: this.y - 400, vx: 0, vy: 380, foe: true, life: 1.3, dmg: 11, red: true }); } if (this.t > 2.3) { this.shot = -1; this.set('aim'); } }
    else if (this.state === 'call') { if (!this.struck && this.t > 0.6) { this.struck = true; if (S.foes.filter(f => f.kind === 'crawler').length < 4) for (const k of [-1, 1]) S.foes.push(Object.assign(new Foe(S, 'crawler', this.x + k * 120, this.y), { dir: k, look: { k: 's', p: 'c' }[this.look] ?? 'r' })); S.g.play('emp'); } if (this.t > 1.4) this.set('aim'); }
  }
  /** Her newer moves. Undefined when she is in none of them. */
  moves(form) {
    const { state, t, arc } = this, pick = (n, time, from = 0, to = 1) => { const s = this.look ? `${this.look}_${form[0]}${n}` : form + n, m = ATLAS[s]?.length; return m ? [s, Math.min(m - 1, Math.floor((from + (to - from) * Math.min(0.999, t / time)) * m))] : undefined; };
    if (arc) return arc.hit ? pick('down', arc.d, 0, 0.3) : arc.back ? pick('back', arc.d) : arc.then === 'dive' && t > arc.d * 0.5 ? pick('dive', arc.d * 0.5, (t - arc.d * 0.5) / arc.d, (t - arc.d * 0.5) / arc.d) : pick('jump', arc.d);
    if (state === 'coil') return pick('coil', 0.3); if (state === 'dive') return pick('dive', 0.8, 0.5, 1); if (state === 'land') return pick('land', 0.28); if (state === 'low') return pick('low', 0.95); if (state === 'block') return pick('block', 0.3); if (state === 'down') return pick('down', this.lie, 0.3, 1);
  }
  drawWidow(c) {
    const { state, t, age, form2 } = this, k = 0.4 * this.big, left = this.face < 0; let n = form2 ? 'x_idle' : 'w_idle', i = loop(n, age, 10);
    if (state === 'change') { n = 'w_change'; i = once(n, t, 1.8); } else if (state === 'kick') { n = form2 ? 'x_rush' : 'w_kick'; i = once(n, t, 0.75); } else if (state === 'rush' || state === 'lunge') { n = form2 ? 'x_rush' : 'w_kick'; i = t < 0.45 ? 0 : form2 ? loop(n, t, 14) : 2; } else if (state === 'bolt') { n = form2 ? 'x_rush' : 'w_bolt'; i = form2 ? 1 : t < 0.35 ? 0 : 1 + Math.floor(t * 10) % 3; } else if (this.hurt > 0.12 && !this.shield && state === 'aim') { n = form2 ? 'x_hurt' : 'w_hurt'; i = 1; }
    const move = this.moves(form2 ? 'x_' : 'w_'); if (move) [n, i] = move; if (this.look && !move) n = `${this.look}_${n[0]}${n.slice(2)}`; glow(c, this.x, this.y - 70, 170, this.look === 'p' ? '#5af0e0' : this.look ? '#8a3bff' : '#ff3b46', 0.35); if ((state === 'rush' || state === 'lunge' || state === 'kick') && t < 0.45) glow(c, this.x + this.face * 40, this.y - 100, 90, '#ff8a80', 0.7); figure(c, n, i, this.x, this.y + 2, k, left);
    if (this.shield) { const r = 92, y = this.y - 70; c.save(); c.strokeStyle = c.fillStyle = '#9beaff'; c.lineWidth = 4; c.globalAlpha = 0.6 + 0.3 * Math.sin(age * 8); c.beginPath(); c.moveTo(this.x, y - r * 1.2); c.lineTo(this.x + r, y); c.lineTo(this.x, y + r * 0.85); c.lineTo(this.x - r, y); c.closePath(); c.stroke(); c.globalAlpha = 0.12; c.fill(); c.restore(); }
  }
  draw(c) {
    if (this.kind === 'widow') return this.drawWidow(c);
    if (this.kind === 'sentry') { const a = Math.atan2(this.s.b.y - 46 - (this.y - 18), this.s.b.x - this.x); c.save(); c.translate(this.x, this.y - 18); glow(c, 0, 0, 40 + (this.t > 1.3 ? 26 : 0), '#ff3b46', 0.6); c.fillStyle = '#1c2230'; c.fillRect(-5, -34, 10, 26); c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill(); c.strokeStyle = this.hurt > 0 ? '#fff' : '#ff5a60'; c.lineWidth = 3; c.stroke(); c.rotate(a); c.fillStyle = '#39435a'; c.fillRect(6, -6, 22, 12); c.fillStyle = '#ff5a60'; c.beginPath(); c.arc(4, 0, 6, 0, TAU); c.fill(); c.restore(); return; }
    const k = 0.4 * (this.big || 1), left = this.face < 0, { state, t, age } = this, a = 0.9 * this.shown; if (a <= 0) return;
    if (this.kind === 'weaver') { c.save(); c.globalAlpha = this.seen ?? 1; spider(c, { x: this.x, y: this.y - 25, size: 15, turn: this.turn, look: this.look, phase: age * (Math.abs(this.x - this.s.prey.x) < 70 ? 5 : 2.6), hurt: this.hurt, stun: 0, colour: WEB[this.look], hp: this.hp, max: this.max, loose: true }); c.restore(); return; }
    if (this.kind === 'crawler') { const rear = state === 'rear', n = `b_${rear ? 'rear' : 'side'}${this.look}`, i = rear ? once(n, t, 0.5) : loop(n, age, state === 'pounce' ? 60 : 26), s = state === 'walk' ? this.seen ?? 1 : 1; glow(c, this.x, this.y - 20, rear ? 54 + t * 60 : 54, rear ? '#ff3b46' : WEB[this.look], (rear ? 0.6 : 0.35) * s); figure(c, n, i, this.x, this.y + 2, 0.43, left, s); this.white(c, n, i, this.y + 2, 0.43, left); return; }
    let name = 'g_idle', i = loop('g_idle', age, 9), y = this.y;
    if (this.kind === 'floater') { y += 8; if (this.awake) [name, i] = ['g_run', loop('g_run', age, 10)]; figure(c, name, i, this.x, y, 0.34, left, 0.72); this.white(c, name, i, y, 0.34, left); return; }
    if (this.kind === 'ghost') { if (state === 'slash') [name, i] = ['g_slash', t < 0.45 ? 1 : t < 0.52 ? 2 : t < 0.7 ? 5 : 4]; else if (this.fast) [name, i] = ['g_run', loop('g_run', age, 14)]; }
    if (this.kind === 'ronin' || this.kind === 'guardian') { [name, i] = ['g_ronin', loop('g_ronin', age, 10)]; if (state === 'thrust') [name, i] = ['g_thrust', once('g_thrust', t, 0.3)]; if (state === 'wave') [name, i] = ['g_slash', t < 0.3 ? 1 : 5]; if (state === 'walk') [name, i] = ['g_idle', loop('g_idle', age, 9)]; }
    if (this.kind === 'boss') { y -= this.lift || 0; [name, i] = state === 'rush' && t > 0.35 && t < 1.4 ? ['g_rush', loop('g_rush', t, 14)] : state === 'wave' || state === 'rain' ? ['g_wave', loop('g_wave', t, 8)] : ['g_boss', loop('g_boss', age, 8)]; }
    if (this.look) name = this.look + name.slice(1);
    const go = this.pose(name[0]); if (go) { [name, i] = go; const kk = this.kind === 'rat' || this.kind === 'blade' ? 0.4 : k, lift = name.endsWith('wjump') ? 0 : 2; glow(c, this.x, y - 50, this.h * 1.1, name[0] === 'y' ? '#5af0e0' : '#ff3b46', 0.25 * a); figure(c, name, i, this.x, y + lift, kk, left, name[0] === 'y' ? a : Math.min(1, this.shown)); this.white(c, name, i, y + lift, kk, left); return; }
    if (this.kind === 'rat' || this.kind === 'blade') {
      [name, i] = this.hurt > 0.08 ? ['r_hurt', 1] : state === 'slash' ? ['r_slash', t < 0.38 ? 1 : t < 0.44 ? 2 : t < 0.62 ? 5 : 4] : state === 'toss' ? ['r_throw', t < 0.38 ? 0 : 1] : this.kind === 'blade' ? state === 'thrust' ? ['r_thrust', once('r_thrust', t, 0.3)] : ['r_ronin', loop('r_ronin', age, 10)] : this.fast ? ['r_run', loop('r_run', age, 22)] : ['r_idle', loop('r_idle', age, 9)];
      glow(c, this.x, y - 50, 90, '#ff3b46', 0.24); if (state === 'aim' || (state === 'slash' && t < 0.42)) glow(c, this.x + this.face * 40, y - 68, 54, '#ff8a80', 0.75); figure(c, name, i, this.x, y + 2, k, left); this.white(c, name, i, y + 2, k, left); return;
    }
    glow(c, this.x, y - this.h / 2, this.h * 1.1, this.look === 's' ? '#ff3b46' : name === 'g_boss' || this.kind === 'boss' ? '#b06bff' : '#5af0e0', 0.26 * a); if (state === 'aim' || (state === 'slash' && t < 0.5)) glow(c, this.x + this.face * 40, y - this.h * 0.75, 60, '#e2a8ff', 0.7);
    figure(c, name, i, this.x, y, k, left, a); this.white(c, name, i, y, k, left);
  }
  /** Which frame of the newer movement to show, or nothing when the older poses still cover it. Names: none unarmed, b with the blade, w Widow Rat. */
  pose(ink) {
    const { state, t, age, kind } = this, set = kind === 'boss' ? 'w' : kind === 'blade' || kind === 'ronin' || kind === 'guardian' ? 'b' : 'rat ghost'.includes(kind) ? '' : null; if (set === null) return; ink = kind === 'rat' || kind === 'blade' ? 'q' : ink === 's' ? 'u' : 'y';
    const pick = (n, f) => { const s = `${ink}_${set}${n}`; return s in ATLAS ? [s, f(s)] : undefined; }, hold = time => s => once(s, t, time), run = fps => s => loop(s, age, fps);
    if (this.arc) return pick(this.arc.then === 'cut' ? 'cut' : 'jump', s => this.arc.then === 'cut' ? Math.min(ATLAS[s].length - 1, Math.floor(t / this.arc.d * 3)) : once(s, t, this.arc.d));
    if (state === 'cut') return pick('cut', s => Math.min(ATLAS[s].length - 1, 3 + Math.floor(t / 0.85 * (ATLAS[s].length - 3)))); if (state === 'duck' || state === 'crouch') return pick('duck', hold(0.2)); if (state === 'slide') return pick('slide', hold(1)); if (state === 'land' || state === 'slam') return pick('land', hold(0.4)) || pick('duck', hold(0.2)); if (state === 'down') return pick('down', hold(this.lie));
    if (set && this.hurt > 0.08 && ['walk', 'aim'].includes(state)) return pick('hit', () => 0); if (this.guard > 0) return pick('block', () => 0);
    if (kind === 'blade' && state === 'aim') return pick('duck', () => 0); if (this.sneak) return pick('creep', run(9)); if (this.fast && state !== 'rush' && set) return pick('run', run(set ? 20 : 22)); if (set === 'b' && (state === 'walk' || (state === 'aim' && kind === 'guardian')) && kind !== 'ronin') return pick('walk', run(9)); if (this.pace && state === 'aim') return pick('walk', run(12));
  }
  white(c, name, i, y, k, left) { if (this.hurt > 0.12) { c.save(); c.globalCompositeOperation = 'lighter'; figure(c, name, i, this.x, y, k, left, 0.9); c.restore(); } }
}
Foe.prototype.turn = 0;

export default class Ghost {
  constructor(g, def) {
    need(SUIT); this.g = g; this.map = MAPS[def.map](); this.brood = BROOD[def.map] || ''; this.low = this.aired = this.landed = this.thrown = this.cloak = this.ambush = this.act = 0; this.full = 1; this.lost = []; this.bombs = []; this.blasts = []; this.husks = []; this.skills = [...this.map.skills]; this.t = 0; this.lives = 3; this.shards = 0; this.seals = 0; this.bolts = []; this.drones = []; this.foes = []; this.items = []; this.gun = this.safe = 0; this.cam = { x: 0, y: 0 }; this.dust = [];
    const spot = o => ({ ...o, x: (o.x + 0.5) * T, y: (o.y + 1) * T }), start = spot(this.map.things.find(o => o.kind === 'start')); this.b = newBody(start.x, start.y); this.home = { x: start.x, y: start.y }; this.firm = { ...this.home };
    const k = Math.max(0, AREAS.indexOf(def.map)); this.pace = 1 + 0.03 * k; this.bite = 1 + 0.05 * k;   // each area is a little quicker, hits harder, holds out longer and is more crowded than the last
    for (const o of this.map.things) { if (FOES[o.kind]) this.foes.push(new Foe(this, o.kind, (o.x + 0.5) * T, (o.y + 1) * T)), o.name && Object.assign(this.foes.at(-1), { name: o.name, hp: o.hp, max: o.hp, look: o.look }); else if (o.kind !== 'start') this.items.push(spot(o)); }
    let n = 0; const every = k < 2 ? 0 : k < 5 ? 4 : k < 9 ? 3 : 2; for (const f of [...this.foes]) { f.hp = f.max = Math.round(f.max * (1 + (f.big ? 0.03 : 0.08) * k)); if (every && ['crawler', 'floater', 'ghost', 'rat', 'blade', 'ronin'].includes(f.kind) && ++n % every === 0) { const x = [90, -90, 56, -56].map(d => f.x + d).find(x => f.kind === 'floater' || f.footing(x)); if (x) { const m = new Foe(this, f.kind, x, f.y); m.hp = m.max = f.max; m.dir = -f.dir; this.foes.push(m); } } }
    this.sealCount = this.items.filter(o => o.kind === 'seal').length; this.total = this.items.filter(o => o.kind === 'shard').length;
    this.seen = new Uint8Array(Math.ceil(this.map.w / 6) * Math.ceil(this.map.h / 6)); this.chart = document.createElement('canvas'); this.chart.width = this.map.w * 2; this.chart.height = this.map.h * 2; this.abilities = this.powers(); this.look(1); this.explore();
  }
  powers() {
    const p = { q: { name: 'Spider drones', cooldown: 11, use: () => this.launch() } };
    if (this.skills.includes('dash')) p.e = { name: 'Phase Dash', cooldown: 0.55, use: () => { this.wantDash = true; } }; const s = this, free = () => !s.hacking && !s.b.climb && !s.b.ledge && !s.b.prone && !s.b.slam && s.sting <= 0;
    if (this.skills.includes('cloak')) p.r = { name: 'Cloak', cooldown: 0.3, get charge() { return s.cloak > 0 ? Math.min(0.99, s.cloak / 5) : s.full; }, use: () => { s.cloak = 5; s.full = 0; s.veil = 0.35; s.spot = { x: s.b.x, y: s.b.y }; s.g.play('emp'); s.g.fx.ring(...s.screen(s.b.x, s.b.y - 45), '#7fe3ff', 90, 0.5); } };
    if (this.skills.includes('grenade')) p.g = { name: 'Grenade', cooldown: 4, use: () => free() && s.toss('grenade') };
    if (this.skills.includes('deton')) p.t = { get name() { return s.charge ? 'Detonate' : 'Detonator'; }, cooldown: 0.4, get charge() { return s.charge ? 1 : s.rig ?? 1; }, use: () => s.charge ? s.charge.stuck && s.detonate() : free() && s.toss('deton') };
    return p;
  }
  /** Where her enemies think she is. */
  get prey() { return this.cloak > 0 ? this.spot : this.b; }
  get charge() { return this.bombs.find(o => o.kind === 'deton'); }
  /** Anything that gives her away ends the cloak, and makes the next hit count double. */
  reveal() { if (this.cloak <= 0) return; this.cloak = 0; this.ambush = 1; this.g.fx.ring(...this.screen(this.b.x, this.b.y - 45), '#7fe3ff', 70, 0.3); }
  toss(kind) {
    const b = this.b; this.reveal(); this.act = 0.34; this.acting = `z_${kind}`; this.g.play('tick'); this.bombs.push({ kind, x: b.x + b.face * 26, y: b.y - (this.low ? 50 : 92), vx: b.face * (kind === 'grenade' ? 420 : 560) + b.vx * 0.4, vy: kind === 'grenade' ? -250 : -230, t: 0 }); if (kind === 'deton') { this.rig = 0; this.g.refresh(); }
  }
  detonate() { const o = this.charge; if (!o) return false; this.reveal(); o.gone = true; this.bombs = this.bombs.filter(q => q !== o); this.act = 0.3; this.acting = 'z_trigger'; this.g.refresh(); this.burst(o.x, o.y, 165, 100, '#ffb45e'); }
  burst(x, y, r, n, colour) {
    const { g } = this, [sx, sy] = this.screen(x, y); g.play('kill'); g.fx.jolt(11); g.fx.ring(sx, sy, colour, r * view.z, 0.4); g.fx.burst(sx, sy, colour, 30, 420); this.blasts.push({ x, y, r, colour, t: 0, turn: rand(6) });
    for (const s of this.bolts) if (s.foe && Math.hypot(s.x - x, s.y - y) < r) s.life = 0;
    for (const f of [...this.foes]) if (!f.dead && Math.hypot(f.x - x, f.y - f.h / 2 - y) < r + f.w / 2) { this.wound(f, n, x, true); if (this.done) return; }
  }
  bombing(dt) {
    for (const o of this.bombs) {
      o.t += dt; if (o.stuck) { if (o.on && !o.on.dead) { o.x = o.on.x + o.dx; o.y = o.on.y + o.dy; } else if (o.on) { o.on = null; o.stuck = false; o.vx = 0; } continue; }
      o.vy += 1500 * dt; const stop = (x, y) => { const v = at(this.map, Math.floor(x / T), Math.floor(y / T)); return hard(v) || v === 5 || (v === 2 && o.vy > 0 && y % T < 16); }, grenade = o.kind === 'grenade';
      if (stop(o.x + o.vx * dt, o.y)) { if (grenade) o.vx *= -0.5; else { o.stuck = true; continue; } } else o.x += o.vx * dt;
      if (stop(o.x, o.y + o.vy * dt)) { if (grenade) { if (Math.abs(o.vy) > 120) this.g.play('tick'); o.vy *= -0.42; o.vx *= 0.6; } else { o.stuck = true; continue; } } else o.y += o.vy * dt;
      const f = this.foes.find(f => !f.dead && f.shown > 0.4 && Math.abs(f.x - o.x) < f.w / 2 + 8 && o.y > f.y - f.h - 6 && o.y < f.y + 4);
      if (grenade && (f || o.t > 1.1)) { o.gone = true; this.burst(o.x, o.y, 130, 60, '#7fe3ff'); if (this.done) return; } else if (f && !grenade) Object.assign(o, { stuck: true, on: f, dx: o.x - f.x, dy: o.y - f.y });
    }
    this.bombs = this.bombs.filter(o => !o.gone); for (const o of this.husks) o.t += dt; this.husks = this.husks.filter(o => o.t < 0.95); for (const o of this.blasts) o.t += dt * 2.4; this.blasts = this.blasts.filter(o => o.t < 1);
  }
  get boss() { return this.foes.find(f => (['guardian', 'boss', 'widow'].includes(f.kind)) && f.awake); }
  get guard() { return this.foes.find(f => ['guardian', 'boss', 'widow'].includes(f.kind)); }
  status() {
    const w = this.items.some(o => o.kind === 'skill') ? 'Find the lost ability' : this.sealCount && this.seals < this.sealCount ? `Seals ${this.seals} of ${this.sealCount}` : this.guard?.shield ? 'Hack a terminal to break her shield' : this.guard ? `Defeat ${this.guard.name}` : 'Reach the exit';
    return { level: `${this.lives} ${this.lives === 1 ? 'life' : 'lives'}`, goal: w, extra: `shards ${this.shards} of ${this.total}` };
  }
  grade() { return clamp(0.4 + 0.2 * this.shards + 0.1 * (this.lives - 3), 0, 1); }
  /** Called when the firewall is gone. A spare life takes her back to the last station. */
  down() { this.cloak = 0; this.bombs = []; this.g.refresh(); this.lost.push({ x: this.b.x, y: this.b.ground ? this.b.y : this.firm.y, face: this.b.face, t: 0 }); this.lives--; if (this.lives <= 0) return false; this.g.heal(100); Object.assign(this.b, newBody(this.home.x, this.home.y)); this.safe = 2; this.bolts = []; this.g.play('lose'); this.g.fx.say(field.W / 2, field.H * 0.4, `Back to the station. ${this.lives} left`, '#fff', 34); for (const f of this.foes) if (['guardian', 'boss', 'widow'].includes(f.kind)) { f.awake = f.roused = false; if (f.kind !== 'widow') f.hp = Math.min(f.max, f.hp + f.max * 0.25); f.x = f.home; f.set('walk'); } this.look(1); return true; }
  hit(n, from) { const b = this.b; if (this.safe > 0 || b.dash > 0) return; this.cloak = 0; this.safe = 1.1; this.sting = 0.3; b.vx = Math.sign(b.x - from || 1) * 330; b.vy = -300; this.g.hurt(Math.round(n * this.bite), ...this.screen(b.x, b.y - 50)); }
  screen(x, y) { return [(x - this.cam.x) * view.z, (y - this.cam.y) * view.z]; }
  /** The terminal she can use from where she stands. In the last fight they wake only while the shield is up. */
  get terminal() { const b = this.b; return b.ground && this.items.find(o => o.kind === 'terminal' && !o.node && !o.used && (!o.arena || this.guard?.shield) && Math.abs(o.x - b.x) < 60 && Math.abs(o.y - b.y) < 20); }
  open(o) {
    const [x, y] = this.screen(o.x, o.y - 50), { g } = this; g.play('level'); g.fx.ring(x, y, '#8fffd0', 170, 0.6); g.add(150, x, y - 30); this.hacked = 0; if (o.arena) { const f = this.guard; f.shield = false; f.set('aim'); f.t = -1.6; g.fx.say(field.W / 2, field.H * 0.3, 'Shield down', '#8fffd0', 44); g.fx.jolt(10); return; }
    o.used = true; for (const [a, b, w, h, v] of o.changes) { for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) this.map.t[j][i] = v; g.fx.burst(...this.screen((a + w / 2) * T, (b + h / 2) * T), '#8fffd0', 26, 300); } this.redraw = true; g.fx.say(field.W / 2, field.H * 0.3, o.changes[0][4] ? 'Bridge online' : 'Door open', '#8fffd0', 40);
  }
  launch() { const nodes = this.skills.includes('remote') ? this.items.filter(o => o.node && !o.used && dist(o, this.b) < 760) : []; if (nodes.length) { this.thrown = 0.4; this.g.play('emp'); this.drones.push({ x: this.b.x, y: this.b.y - 70, vx: 0, vy: -300, node: nodes[0], t: 0 }); } const near = this.foes.filter(f => dist(f, this.b) < 700).sort((a, b) => dist(a, this.b) - dist(b, this.b)); if (!near.length) return nodes.length > 0; this.thrown = 0.4; this.g.play('emp'); for (let i = 0; i < 4; i++) this.drones.push({ x: this.b.x, y: this.b.y - 70, vx: rand(-260, 260), vy: rand(-360, -160), to: near[i % near.length], t: 0 }); }
  wound(f, n, from, blast) {
    if (f.kind === 'blade' && !blast && !['thrust', 'down', 'hop', 'cut'].includes(f.state) && (from - f.x) * f.face > 0 && !this.ambush) { f.awake = true; f.guard = 0.25; this.g.play('deflect'); this.g.fx.burst(...this.screen(f.x + f.face * 30, f.y - 70), '#ffb4ae', 5, 190); return; }
    if (f.kind === 'widow' && f.state === 'block' && !blast && n < 30 && (from - f.x) * f.face > 0 && !this.ambush) { this.g.play('deflect'); this.g.fx.burst(...this.screen(f.x + f.face * 34, f.y - 80), '#ff8a80', 6, 200); return; }   // a kick or a blast goes through her block
    if (this.ambush > 0 && !f.shield && f.shown >= 0.4) { this.ambush = 0; n *= 2; this.g.fx.say(...this.screen(f.x, f.y - f.h - 14), 'Ambush', '#9beaff', 26); }
    if (f.shown < 0.4 || f.state === 'change') return; if (f.shield) { this.g.play('deflect'); this.g.fx.burst(...this.screen(from, f.y - 72), '#9beaff', 4, 140); return; } f.hp -= n; f.hurt = 0.2; if (f.big) f.roused = true; else f.awake = true; const [x, y] = this.screen(f.x, f.y - f.h * 0.6); this.g.fx.burst(x, y, '#9dfff0', 6, 180); this.g.play('hit');
    if (f.kind === 'widow' && f.hp > 0 && f.awake) { if (f.arc && !f.arc.hit && !f.arc.back && n >= 28) { f.drop(); this.g.fx.say(...this.screen(f.x, f.y - f.h - 14), 'Knocked down', '#ffd76a', 28); return; } if (f.state === 'block') f.set('aim'); }
    if (f.hp > 0) { if (f.kind === 'blade' && n >= 30 && !f.arc && f.state !== 'down') { f.lie = 1.5; f.set('down'); } else if (f.kind === 'boss' && !f.fell && !f.arc && f.hp < f.max * 0.55) { f.fell = true; f.lie = 2; f.lift = 0; f.set('down'); } return; }
    f.dead = true; if (f.kind === 'widow') { const n = f.look ? `${f.look}_wgone` : 'w_gone'; if (n in ATLAS) this.husks.push({ name: n, x: f.x, y: f.y, left: f.face < 0, t: 0, from: performance.now(), k: 0.5 }); }   // beaten, she is herself again, and falls on her back
    if (f.kind === 'crawler') this.husks.push({ name: `b_gone${f.look}`, x: f.x, y: f.y, left: f.face < 0, t: 0 }); this.g.play('kill'); this.g.add(f.points, x, y - 30); this.g.fx.burst(x, y, '#c79bff', 34, 330); this.g.fx.ring(x, y, '#9dfff0', f.big ? 260 : 90);
    if (!f.big && Math.random() < 0.3) this.items.push({ kind: 'health', x: f.x, y: f.kind === 'floater' ? this.b.y : f.homeY });
    if (f.big) { this.g.fx.jolt(18); this.bolts = []; if (f.kind !== 'guardian') { this.done = true; this.g.levelUp('Area clear'); } else this.g.fx.say(field.W / 2, field.H * 0.3, 'The exit is open', '#fff', 40); }
  }
  explore() {
    const w = Math.ceil(this.map.w / 6), cx = Math.floor(this.b.x / T / 6), cy = Math.floor((this.b.y - 40) / T / 6); let fresh = false;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const x = cx + i, y = cy + j, k = y * w + x; if (x >= 0 && x < w && y >= 0 && k < this.seen.length && !this.seen[k]) { this.seen[k] = 1; fresh = true; } }
    if (!fresh && !this.redraw) return; this.redraw = false; const c = this.chart.getContext('2d'); c.clearRect(0, 0, 999, 999);
    const col = { 0: 'rgba(120,200,230,.35)', 2: 'rgba(200,240,255,.75)', 3: '#b06bff', 4: '#ff9a4a', 5: '#ff3b46', 6: '#ff3b46', 7: '#ffd76a', 8: '#6fa8c0', 9: '#8a7a5c' };
    for (let y = 0; y < this.map.h; y++) for (let x = 0; x < this.map.w; x++) if (this.seen[Math.floor(y / 6) * w + Math.floor(x / 6)] && col[this.map.t[y][x]]) { c.fillStyle = col[this.map.t[y][x]]; c.fillRect(x * 2, y * 2, 2, 2); }
  }
  look(k) {
    const { W, H } = view, b = this.b, mw = this.map.w * T, mh = this.map.h * T, x = b.x + b.face * Math.min(110, W * 0.1) - W / 2, y = b.y - 60 - H * (field.foot ? 0.5 : 0.56);
    this.cam.x += ((mw < W ? (mw - W) / 2 : clamp(x, 0, mw - W)) - this.cam.x) * k; this.cam.y += (clamp(y, -90, Math.max(-90, mh - H + (field.foot ? 200 : 0))) - this.cam.y) * k;
  }
  read() { const p = this.g.ptr, d = this.wantDash; this.wantDash = false; return { left: p.btn('left'), right: p.btn('right'), down: p.btn('down'), tapDown: p.tap('down'), up: p.btn('up') || [...p.fingers.values()].includes('jump'), kick: p.tap('kick'), jump: p.btn('jump'), tapJump: p.tap('jump'), dash: d, hack: p.btn('hack'), fire: p.btn('fire') || (p.down && !p.touch) }; }
  update(dt) {
    const { g, map, b } = this, inp = this.input ? this.input(this) : this.read(); this.t += dt; this.gun -= dt; this.safe -= dt; this.sting = (this.sting || 0) - dt; this.pads();
    b.dashed = b.leapt = b.slid = b.slammed = false; if (this.sting > 0.12) b.climb = b.ledge = b.slam = null; walk(map, b, this.sting > 0.12 ? { jump: true } : this.hacking ? {} : inp, dt, this.skills); if (b.dashed) g.play('emp'); if (b.leapt) g.play('deflect'); if (b.slid) g.play('tick'); if (b.slam && touching(map, { ...b, y: b.y + 20 }, v => v === 9)) { const c = touching(map, { ...b, y: b.y + 20 }, v => v === 9); this.smash(c.x, c.y, 9); } if (b.slammed) this.quake(); this.strike(dt, inp); if (b.ground && !touching(map, { ...b, y: b.y + 4, h: 4, w: 100 }, v => v === 5)) this.firm = { x: b.x, y: b.y };
    if (touching(map, b, v => v === 5)) { this.safe = 0; const lives = this.lives; this.hit(10, b.x); if (this.lives === lives && !g.over) Object.assign(b, newBody(this.firm.x, this.firm.y)); if (this.g.health <= 0) return; }
    this.low = b.low && b.dash <= 0 ? this.low + dt : 0; if (b.ground) { if (this.aired > 0.25) this.landed = 0.16; this.aired = 0; } else this.aired += dt; this.landed -= dt; this.stomp = (this.stomp || 0) - dt; this.thrown -= dt; for (const o of this.lost) o.t += dt; this.lost = this.lost.filter(o => o.t < 1.5);
    if (this.cloak > 0) { this.cloak = Math.max(0, this.cloak - dt); if (!this.cloak) g.play('tick'); } else this.full = Math.min(1, this.full + dt / 10); this.ambush = Math.max(0, this.ambush - dt); this.act -= dt; this.veil = (this.veil || 0) - dt; if (!this.charge && this.rig !== undefined) { const was = this.rig; this.rig = Math.min(1, was + dt / 6); } this.bombing(dt); if (this.done) return;
    const desk = this.terminal; this.hacking = !!(desk && inp.hack && this.sting <= 0); if (this.hacking) { b.vx = 0; const was = this.hacked || 0; this.hacked = was + dt / 1.1; if (Math.floor(was * 6) !== Math.floor(this.hacked * 6)) g.play('tick'); if (this.hacked >= 1) this.open(desk); } else this.hacked = 0;
    if (!this.hacking && inp.fire && this.gun <= 0 && b.dash <= 0 && !b.climb && !b.ledge && !b.slam && !b.prone && !b.slide && !(this.kick > 0)) { this.reveal(); this.gun = 0.2; this.shot = 0.28; g.play('laser'); const up = this.above(), bug = !up && !this.low && this.below(), ax = up ? up.x - b.x - b.face * 30 : bug ? Math.max(30, Math.abs(bug.x - b.x) - 40) * b.face : b.face, ay = up ? up.y - up.h / 2 - b.y + 108 : bug ? 60 : 0, m = Math.hypot(ax, ay); this.high = !!up; this.bolts.push({ x: b.x + b.face * (up ? 30 : 40), y: b.y - (this.low ? 47 : up ? 108 : 80), low: this.low > 0, vx: ax / m * 900, vy: ay / m * 900, life: 0.75, dmg: this.skills.includes('overload') ? 24 : 12 }); } this.shot = (this.shot || 0) - dt;
    for (const s of this.bolts) {
      const v0 = s.foe ? dt * this.pace : dt; s.x += s.vx * v0; s.y += s.vy * v0; s.life -= v0; const tx = Math.floor(s.x / T), ty = Math.floor(s.y / T), v = at(map, tx, ty);
      if (hard(v)) { if (!(s.foe && s.vy && !s.vx)) { s.life = 0; g.fx.burst(...this.screen(s.x, s.y), s.foe ? '#d49bff' : '#9beaff', 5, 150); } if (v === 4 && !s.foe && this.skills.includes('overload')) this.smash(tx, ty); continue; }
      if (s.foe) { if (Math.abs(s.x - b.x) < 26 && s.y > b.y - (this.low ? 56 : 86) && s.y < b.y + 4 && this.safe <= 0 && b.dash <= 0) { s.life = 0; this.hit(s.dmg, s.x); if (this.g.health <= 0) return; } }
      else for (const f of this.foes) { const o = f.box; if (!f.dead && s.life > 0 && f.shown > 0.4 && s.x > o.x - 10 && s.x < o.x + o.w + 10 && s.y > o.y - (s.low ? 20 : 6) && s.y < o.y + o.h) { s.life = 0; this.wound(f, s.dmg, s.x); } }
      if (this.done) return;
    }
    for (const d of this.drones) { d.t += dt; if (d.node) { const dx = d.node.x - d.x, dy = d.node.y - 26 - d.y, m = Math.hypot(dx, dy) || 1; d.x += dx / m * 520 * dt; d.y += dy / m * 520 * dt; if (m < 24) { d.gone = true; if (!d.node.used) this.open(d.node); } continue; } if (d.to.dead) d.to = this.foes.find(f => !f.dead && dist(f, d) < 700) || d.to; const dx = d.to.x - d.x, dy = d.to.y - d.to.h / 2 - d.y, m = Math.hypot(dx, dy) || 1; d.vx += (dx / m * 640 - d.vx) * 5 * dt; d.vy += (dy / m * 640 - d.vy) * 5 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.to.dead || d.t > 3) d.gone = true; else if (m < 40) { d.gone = true; this.wound(d.to, 22, d.x); if (this.done) return; } }
    for (const f of this.foes) { f.update(dt * this.pace); if ((f.kind === 'crawler' || f.kind === 'floater' || f.kind === 'weaver') && Math.abs(f.x - b.x) < 34 && f.y > b.y - 90 && f.y - f.h < b.y) this.hit(9, f.x); if (this.g.health <= 0) return; }
    for (const o of this.items) { if (Math.abs(o.x - b.x) > 44 || Math.abs(o.y - b.y) > 70) continue; if (this.take(o)) o.gone = true; if (this.done) return; }
    this.foes = this.foes.filter(f => !f.dead); this.bolts = this.bolts.filter(s => s.life > 0); this.drones = this.drones.filter(d => !d.gone); this.items = this.items.filter(o => !o.gone);
    if (b.dash > 0) this.dust.push({ x: b.x, y: b.y, face: b.face, t: 0 }); for (const d of this.dust) d.t += dt * 4; this.dust = this.dust.filter(d => d.t < 1);
    this.look(Math.min(1, dt * 7)); this.explore();
  }
  /** Someone up above and in front, for her to aim up at when she stands still and nobody nearer is in the way. */
  above() { const b = this.b, seen = f => !f.dead && f.shown > 0.4 && (f.x - b.x) * b.face > -10; if (!b.ground || this.low || Math.abs(b.vx) > 40 || this.foes.some(f => seen(f) && Math.abs(f.x - b.x) < 500 && f.y > b.y - 84 && f.y - f.h < b.y - 60)) return null; return this.foes.filter(f => seen(f) && Math.abs(f.x - b.x) < 330 && f.y - f.h / 2 < b.y - 130 && f.y > b.y - 480).sort((p, q) => dist(p, b) - dist(q, b))[0] || null; }
  /** Her kick. It lands once on each foe, and turns shots around. */
  /** A black widow on the floor ahead, when she is the nearest foe that way: shots angle down to her. */
  below() { const b = this.b, f = this.foes.filter(f => !f.dead && f.shown > 0.4 && (f.x - b.x) * b.face > 0 && Math.abs(f.x - b.x) < 460 && f.y > b.y - 90 && f.y - f.h < b.y).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0]; return f?.kind === 'crawler' && Math.abs(f.y - b.y) < 20 && f; }
  strike(dt, inp) {
    const b = this.b; this.kick = Math.max(0, (this.kick || 0) - dt); if (inp.kick && !this.kick && !this.hacking && !b.climb && !b.ledge && !b.cling && !b.slam && !b.low && b.dash <= 0 && this.sting <= 0) { this.reveal(); this.kick = 0.36; this.kicked = new Set(); this.g.play('deflect'); }
    if (!this.kick) return; if (b.ground) b.vx *= Math.max(0, 1 - 12 * dt); if (this.kick > 0.3 || this.kick < 0.08) return;
    for (const f of this.foes) if (!f.dead && !this.kicked.has(f) && (f.x - b.x) * b.face > -20 && Math.abs(f.x - b.x) < 96 + f.w / 2 && f.y > b.y - 130 && f.y - f.h < b.y + 6) { this.kicked.add(f); this.g.fx.jolt(5); if (!f.big && f.go) f.x += f.footing(f.x + b.face * 40) ? b.face * 40 : 0; this.wound(f, 32, b.x); if (this.done) return; }
    for (const s of this.bolts) if (s.foe && Math.abs(s.x - b.x) < 100 && (s.x - b.x) * b.face > -10 && s.y > b.y - 130 && s.y < b.y) { Object.assign(s, { foe: false, vx: b.face * 820, vy: 0, dmg: 30, life: 0.8, low: true }); this.g.play('deflect'); this.g.fx.burst(...this.screen(s.x, s.y), '#9beaff', 8, 200); }
  }
  /** What a ground slam does to everyone standing close by. */
  quake() { const b = this.b, { g } = this; this.reveal(); this.stomp = 0.42; g.play('kill'); g.fx.jolt(12); g.fx.ring(...this.screen(b.x, b.y - 8), '#7fe3ff', 190, 0.45); for (const f of [...this.foes]) if (!f.dead && Math.abs(f.x - b.x) < 170 + f.w / 2 && Math.abs(f.y - b.y) < 70) { this.wound(f, 45, b.x); if (this.done) return; } }
  smash(x, y, kind = 4) { const cells = [[x, y]]; while (cells.length) { const [i, j] = cells.pop(); if (at(this.map, i, j) !== kind) continue; this.map.t[j][i] = 0; this.g.fx.burst(...this.screen((i + 0.5) * T, (j + 0.5) * T), '#ffb06a', 12, 260); cells.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } this.redraw = true; this.g.play('kill'); this.g.fx.jolt(6); this.g.add(50); }
  take(o) {
    const { g } = this, [x, y] = this.screen(o.x, o.y - 60);
    if (o.kind === 'shard') { this.shards++; g.play('good'); g.add(400, x, y); g.fx.burst(x, y, '#ffe39b', 24, 260); return true; }
    if (o.kind === 'health') { if (g.health >= 100) return false; g.heal(20); g.play('good'); g.fx.say(x, y, '+20 firewall', '#9dffb8', 22); return true; }
    if (o.kind === 'station') { if (this.boss && this.t < (o.rest || 0)) return false; if (g.health < 100) o.rest = this.t + 12; if (this.home.x !== o.x || this.home.y !== o.y || g.health < 100) { if (this.home.x !== o.x || this.home.y !== o.y || g.health < 60) { g.play('level'); g.fx.say(x, y - 20, 'Saved', '#9beaff', 26); } this.home = { x: o.x, y: o.y }; g.heal(100); } return false; }
    if (o.kind === 'seal') { this.seals++; g.play('level'); g.add(600, x, y); g.fx.ring(x, y, '#ff5a60', 160); if (this.seals === this.sealCount) { for (const row of this.map.t) row.forEach((v, i) => { if (v === 6) row[i] = 0; }); this.redraw = true; g.fx.say(field.W / 2, field.H * 0.3, 'The red door is open', '#fff', 40); } return true; }
    if (o.kind === 'skill') { const s = SKILLS[o.skill]; this.skills.push(o.skill); this.abilities = this.powers(); g.refresh(); g.play('win'); g.add(1000); g.fx.ring(x, y, '#9beaff', 300, 0.8); g.fx.blink('#9beaff', 0.3); g.tell(s.name, s.keys); return true; }
    if (o.kind === 'exit' && !this.guard && this.b.ground) { this.done = true; g.levelUp('Area clear'); } return false;
  }
  pads() {
    const p = this.g.ptr, { W, H, foot } = field; if (!p.touch && !matchMedia('(hover: none)').matches) { p.pads = []; return; }
    const y = H - foot - 70, r = Math.min(46, W * 0.085); p.pads = [{ id: 'left', x: r + 16, y, r }, { id: 'right', x: r * 3 + 30, y, r }, { id: 'down', x: r * 2 + 23, y: y - r * 2.05, r: r * 0.72 }, { id: 'fire', x: W - r * 3 - 30, y, r }, { id: 'jump', x: W - r - 16, y: y - 26, r }, { id: 'kick', x: W - r - 16, y: y - 26 - r * 2.1, r: r * 0.8 }]; if (this.terminal) p.pads.push({ id: 'hack', x: W - r * 2 - 23, y: y - r * 2.6, r: r * 1.05 });
  }
  /* ---------- Drawing ---------- */
  tiles(c) {
    const { map, cam } = this, { W, H } = view, ac = this.g.accent, x0 = Math.max(0, Math.floor(cam.x / T)), x1 = Math.min(map.w - 1, Math.floor((cam.x + W) / T)), y0 = Math.max(0, Math.floor(cam.y / T)), y1 = Math.min(map.h - 1, Math.floor((cam.y + H) / T));
    c.fillStyle = '#0c1019'; if (cam.y < 0) c.fillRect(cam.x, cam.y, W, -cam.y + 1); const end = map.h * T; if (cam.y + H > end) c.fillRect(cam.x, end - 1, W, cam.y + H - end + 1); if (cam.x < 0) { c.fillRect(cam.x, cam.y, -cam.x + 1, H); c.fillRect(map.w * T - 1, cam.y, -cam.x + 1, H); }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = map.t[y][x], X = x * T, Y = y * T; if (!v) continue;
      if (v === 1) { c.fillStyle = '#0c1019'; c.fillRect(X, Y, T + 0.6, T + 0.6); if ((x * 7 + y * 13) % 11 === 0) { c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(X + 8, Y + 8, T - 16, T - 16); } }
      if (v === 2) { c.fillStyle = '#1b2433'; c.fillRect(X, Y, T + 0.6, 13); c.fillStyle = ac; c.globalAlpha = 0.85; c.fillRect(X, Y, T + 0.6, 3); c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(X + 6, Y + 6, 16, 3); }
      if (v === 3) { glow(c, X + T / 2, Y + T / 2, 60, '#b06bff', 0.6); c.fillStyle = '#b06bff'; for (let k = 0; k < 5; k++) { c.globalAlpha = 0.35 + 0.35 * Math.sin(this.t * 5 + k * 1.3 + y); c.fillRect(X + 5 + k * 9, Y, 4, T + 1); } c.globalAlpha = 1; }
      if (v === 4) { c.fillStyle = '#3a2413'; c.fillRect(X, Y, T, T); c.strokeStyle = '#ff9a4a'; c.lineWidth = 3; c.strokeRect(X + 3, Y + 3, T - 6, T - 6); c.beginPath(); c.moveTo(X + 3, Y + 3); c.lineTo(X + T - 3, Y + T - 3); c.stroke(); }
      if (v === 5) { c.fillStyle = '#2a0a12'; c.fillRect(X, Y + 14, T + 0.6, T - 14); glow(c, X + T / 2, Y + 24, 46, '#ff3b46', 0.5); c.fillStyle = '#ff5a60'; c.beginPath(); for (let k = 0; k < 3; k++) { const h = 20 + 7 * Math.sin(this.t * 6 + x * 2 + k * 2); c.moveTo(X + k * 16, Y + 34); c.lineTo(X + k * 16 + 8, Y + 34 - h); c.lineTo(X + k * 16 + 16, Y + 34); } c.fill(); }
      if (v === 8) { c.fillStyle = '#4b6f86'; c.fillRect(X + 9, Y, 4, T + 1); c.fillRect(X + T - 13, Y, 4, T + 1); c.fillStyle = '#8fc6dc'; for (let k = 0; k < 3; k++) c.fillRect(X + 9, Y + 5 + k * 16, T - 18, 3); }
      if (v === 9) { c.fillStyle = '#1a1712'; c.fillRect(X, Y, T + 0.6, T + 0.6); c.strokeStyle = '#d9b46a'; c.globalAlpha = 0.75; c.lineWidth = 2; c.beginPath(); const s = (x * 5 + y * 3) % 4 * 4; c.moveTo(X + 4 + s, Y); c.lineTo(X + 18, Y + 14 + s); c.lineTo(X + 10 + s, Y + 30); c.lineTo(X + 26, Y + T); c.moveTo(X + 18, Y + 14 + s); c.lineTo(X + 40, Y + 22); c.lineTo(X + T, Y + 16 + s); c.stroke(); c.globalAlpha = 1; }
      if (v === 7) { c.fillStyle = '#10231f'; c.fillRect(X, Y, T, T); glow(c, X + T / 2, Y + T / 2, 44, '#ffd76a', 0.4); c.strokeStyle = '#ffd76a'; c.lineWidth = 2; c.strokeRect(X + 4, Y + 2, T - 8, T - 4); c.fillStyle = '#ffd76a'; c.fillRect(X + T / 2 - 7, Y + T / 2 - 3, 14, 12); c.beginPath(); c.arc(X + T / 2, Y + T / 2 - 4, 6, Math.PI, TAU); c.stroke(); }
      if (v === 6) { c.fillStyle = '#3a0c14'; c.fillRect(X, Y, T, T); glow(c, X + T / 2, Y + T / 2, 50, '#ff3b46', 0.45); c.strokeStyle = '#ff5a60'; c.lineWidth = 2; c.strokeRect(X + 5, Y + 5, T - 10, T - 10); }
      if (v === 1) { // bright edges wherever rock meets air
        c.fillStyle = ac; const open = (i, j) => { const q = at(map, i, j); return q !== 1; };
        if (open(x, y - 1) && y) { c.globalAlpha = 0.9; c.fillRect(X, Y, T + 0.6, 4); c.globalAlpha = 0.12; c.fillRect(X, Y + 4, T + 0.6, 12); } c.globalAlpha = 0.28; if (open(x, y + 1) && y < map.h - 1) c.fillRect(X, Y + T - 2, T + 0.6, 2); if (open(x - 1, y) && x) c.fillRect(X, Y, 2, T + 0.6); if (open(x + 1, y) && x < map.w - 1) c.fillRect(X + T - 2, Y, 2, T + 0.6); c.globalAlpha = 1;
      }
    }
  }
  item(c, o) {
    const y = o.y - 34 + Math.sin(this.t * 3 + o.x) * 5, gem = (r, colour, fill) => { glow(c, o.x, y, r * 3, colour, 0.7); c.fillStyle = fill; c.strokeStyle = colour; c.lineWidth = 3; c.beginPath(); c.moveTo(o.x, y - r * 1.3); c.lineTo(o.x + r, y); c.lineTo(o.x, y + r * 1.3); c.lineTo(o.x - r, y); c.closePath(); c.fill(); c.stroke(); };
    if (o.kind === 'shard') gem(12, '#ffd76a', '#fff3c9'); if (o.kind === 'seal') gem(20, '#ff5a60', '#3a0c14'); if (o.kind === 'health') { glow(c, o.x, y + 12, 40, '#6bff9d', 0.6); c.fillStyle = '#9dffb8'; c.fillRect(o.x - 4, y, 8, 24); c.fillRect(o.x - 12, y + 8, 24, 8); }
    if (o.kind === 'skill') { gem(26 + 3 * Math.sin(this.t * 4), '#9beaff', '#123247'); c.fillStyle = '#fff'; c.font = '700 26px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText({ dash: 'E', double: '2', remote: 'Q', overload: '!', wall: 'W', slam: 'S', cloak: 'R', grenade: 'G', deton: 'T' }[o.skill], o.x, y + 9); }
    if (o.kind === 'station') { const on = this.home.x === o.x && this.home.y === o.y; c.fillStyle = '#17202f'; c.fillRect(o.x - 26, o.y - 12, 52, 12); c.fillRect(o.x - 18, o.y - 66, 36, 54); glow(c, o.x, o.y - 46, on ? 90 : 44, '#8fd8ff', 0.6); c.fillStyle = on ? '#d9f5ff' : '#4b87a6'; c.fillRect(o.x - 12, o.y - 60, 24, 26); c.fillStyle = '#0b0810'; c.fillRect(o.x - 7, o.y - 54, on ? 14 : 6, 3); c.fillRect(o.x - 7, o.y - 47, on ? 10 : 9, 3); }
    if (o.kind === 'terminal') {
      const on = o.arena ? !!this.guard?.shield : !o.used, k = o.used ? '#8fffd0' : on ? '#ffd76a' : '#56627a'; if (o.node) { glow(c, o.x, o.y - 26, on ? 80 : 40, k, 0.7); c.save(); c.translate(o.x, o.y - 26); c.rotate(this.t); c.strokeStyle = k; c.lineWidth = 3; c.strokeRect(-12, -12, 24, 24); c.rotate(-this.t * 2); c.strokeRect(-7, -7, 14, 14); c.restore(); }
      else { c.fillStyle = '#17202f'; c.fillRect(o.x - 20, o.y - 40, 40, 40); c.fillRect(o.x - 27, o.y - 74, 54, 36); glow(c, o.x, o.y - 56, on ? 80 : 40, k, 0.6); c.strokeStyle = k; c.lineWidth = 2.5; c.strokeRect(o.x - 23, o.y - 70, 46, 28); c.fillStyle = k; c.font = '700 17px monospace'; c.textAlign = 'center'; c.fillText(o.used ? 'OK' : on ? (Math.floor(this.t * 5) % 2 ? '10' : '01') : '--', o.x, o.y - 50); }
      if (this.terminal === o) { const w = 90, p = this.hacked || 0, txt = p ? `Hacking ${Math.floor(p * 100)}%` : this.g.ptr.pads.length ? 'Hold hack' : 'Hold H to hack'; c.font = '700 20px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(7,7,13,.88)'; c.fillRect(o.x - 74, o.y - 146, 148, 44); c.fillStyle = '#fff'; c.fillText(txt, o.x, o.y - 125); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(o.x - w / 2, o.y - 114, w, 6); c.fillStyle = '#8fffd0'; c.fillRect(o.x - w / 2, o.y - 114, w * p, 6); }
    }
    if (o.kind === 'exit') { const open = !this.guard, k = open ? '#8fffd0' : '#ff5a60'; glow(c, o.x, o.y - 60, 130, k, open ? 0.7 : 0.3); c.fillStyle = '#0a1016'; c.strokeStyle = k; c.lineWidth = 5; c.beginPath(); c.moveTo(o.x, o.y - 128); c.lineTo(o.x + 46, o.y - 64); c.lineTo(o.x, o.y); c.lineTo(o.x - 46, o.y - 64); c.closePath(); c.fill(); c.stroke(); if (open) { c.globalAlpha = 0.4 + 0.2 * Math.sin(this.t * 6); c.fillStyle = k; c.fill(); c.globalAlpha = 1; } }
    if (o === this.hint) { const s = SIGNS[o.text], txt = (this.g.ptr.pads.length && s[1]) || s[0]; c.font = '600 21px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; const w = c.measureText(txt).width + 24, X = clamp(o.x, this.cam.x + w / 2 + 6, this.cam.x + view.W - w / 2 - 6); c.fillStyle = 'rgba(7,7,13,.85)'; c.fillRect(X - w / 2, o.y - 172, w, 34); c.fillStyle = '#fff'; c.fillText(txt, X, o.y - 148); }
  }
  /** Which frame of the zero suit to show. In a dash, or while she is cloaked, she is the hologram. */
  pose() {
    const { b, t } = this, run = Math.abs(b.vx) > 40, shot = this.shot > 0; if (b.dash > 0) return ['h_dash', loop('h_dash', t, 15)]; if (b.ledge) return ['z_ledge', b.ledge.t * 9]; if (b.climb) return ['z_ladder', Math.floor(Math.abs(b.y) / 13) % 10]; if (b.slam) return ['z_drop', once('z_drop', 0.13 - b.wind, 0.13)]; if (b.prone && !(b.slide > 0)) return ['z_crawl', Math.floor(Math.abs(b.x) / 9) % 12]; if (this.sting > 0) return ['z_hurt', once('z_hurt', 0.3 - this.sting, 0.3)]; if (this.hacking) return ['z_hack', loop('z_hack', t, 9)];
    if (this.kick > 0) return b.ground ? ['z_kick', once('z_kick', 0.36 - this.kick, 0.36)] : ['z_airkick', once('z_airkick', 0.36 - this.kick, 0.2)]; if (b.slide > 0) return ['z_slide', once('z_slide', 0.42 - b.slide, 0.16)]; if (this.stomp > 0 && b.ground && !run) return ['z_slam', once('z_slam', 0.42 - this.stomp, 0.42)]; if (this.act > 0.25 && this.acting === 'z_grenade' && !run && !this.low) return ['z_deton', 0]; if (this.act > 0 && !run && !this.low) return [this.acting, once(this.acting, 0.34 - this.act, 0.3)]; if (this.veil > 0 && b.ground && !run && !this.low) return ['z_cloak', once('z_cloak', 0.35 - this.veil, 0.35)]; if (b.cling) return ['z_wall', loop('z_wall', t, 6)];
    if (!b.ground) return shot ? ['z_runaim', 1] : b.flip > 0 ? ['z_flip', once('z_flip', 0.4 - b.flip, 0.4)] : b.vy < 0 ? ['z_jump', clamp((b.vy + 840) / 210, 0, 3)] : ['z_fall', clamp(b.vy / 200, 0, 3)];
    if (this.low && run) return ['z_creep', Math.floor(Math.abs(b.x) / 11) % 12]; if (this.low) return shot ? ['z_duckaim', 0] : ['z_duck', once('z_duck', this.low, 0.16)]; if (run) return shot ? ['z_runaim', loop('z_runaim', t, 24)] : ['z_run', loop('z_run', t, 24)];
    if (shot) return [this.high ? 'z_aimup' : 'z_aim', 0]; if (this.thrown > 0) return ['z_throw', once('z_throw', 0.4 - this.thrown, 0.4)]; if (this.landed > 0) return ['z_land', 1 + once('z_land', 0.16 - this.landed, 0.16) % 3]; return ['z_idle', loop('z_idle', t, 8)];
  }
  /** The grenade is an ice-blue core in a dark hex shell. The charge is a flat block with an amber light that blinks faster once it has stuck. */
  bomb(c, o) {
    const big = o.kind === 'grenade', k = big ? '#7fe3ff' : '#ffb45e', lit = big || Math.floor(o.t * (o.stuck ? 8 : 3)) % 2; glow(c, o.x, o.y, big ? 42 : lit ? 46 : 18, k, 0.9); if (!o.stuck) { c.fillStyle = k; c.font = '700 12px monospace'; c.textAlign = 'center'; for (let n = 1; n < 5; n++) { c.globalAlpha = 0.8 - n * 0.16; c.fillText((Math.floor(o.t * 20) + n) % 2 ? '1' : '0', o.x - o.vx * 0.022 * n, o.y - o.vy * 0.022 * n + 4); } c.globalAlpha = 1; }
    c.save(); c.translate(o.x, o.y); c.rotate(o.stuck ? 0 : o.t * 11); c.fillStyle = '#0d1420'; c.strokeStyle = k; c.lineWidth = 2; c.beginPath(); if (big) for (let n = 0; n < 6; n++) c.lineTo(Math.cos(n * TAU / 6) * 9, Math.sin(n * TAU / 6) * 9); else c.rect(-11, -6, 22, 12); c.closePath(); c.fill(); c.stroke(); c.fillStyle = lit ? '#fff' : k; c.beginPath(); c.arc(0, 0, big ? 4 : 3, 0, TAU); c.fill(); c.restore();
  }
  blast(c, o) {
    const e = 1 - (1 - o.t) ** 3, r = o.r * (0.25 + 0.75 * e), a = 1 - o.t; glow(c, o.x, o.y, r * 1.2, o.colour, a); c.save(); c.translate(o.x, o.y); c.globalAlpha = a; c.strokeStyle = o.colour; c.lineWidth = 7 * a + 1; for (const [q, w] of [[r, o.turn + o.t], [r * 0.6, -o.turn - o.t * 2]]) { c.beginPath(); for (let n = 0; n < 6; n++) c.lineTo(Math.cos(w + n * TAU / 6) * q, Math.sin(w + n * TAU / 6) * q); c.closePath(); c.stroke(); } c.fillStyle = '#fff'; c.font = '700 17px monospace'; c.textAlign = 'center'; for (let n = 0; n < 14; n++) c.fillText(n % 2 ? '1' : '0', Math.cos(n * 2.4 + o.turn) * r * (0.45 + n % 5 * 0.12), Math.sin(n * 2.4 + o.turn) * r * (0.45 + n % 5 * 0.12)); c.restore();
  }
  draw(c) {
    const { b, cam, t } = this, { W, H } = field; scenery(c, this.map.scene, cam.x, cam.y, t, this.g.accent);
    c.save(); c.scale(view.z, view.z); c.translate(-cam.x, -cam.y); this.tiles(c); this.hint = this.terminal ? null : this.items.filter(o => o.kind === 'sign' && Math.abs(o.x - b.x) < 200 && Math.abs(o.y - b.y) < 120).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0]; for (const o of this.items) this.item(c, o);
    for (const d of this.dust) figure(c, 'h_dash', 1, d.x, d.y, 0.4, d.face < 0, 0.4 * (1 - d.t));
    for (const f of this.foes) if (!(f.dead && f.kind === 'widow' && this.husks.length) && Math.abs(f.x - cam.x - view.W / 2) < view.W / 2 + 200) f.draw(c);
    for (const o of this.lost) figure(c, 'z_out', once('z_out', o.t, 1.5), o.x, o.y + 2, 0.4, o.face < 0);
    let [name, i] = this.pose(); const hid = this.cloak > 0, holo = hid && name[0] === 'z' && name !== 'z_cloak' && `h_${name.slice(2)}` in ATLAS; if (holo) { i = name.endsWith('run') || name.endsWith('idle') ? loop(`h_${name.slice(2)}`, t, name.endsWith('run') ? 24 : 8) : i; name = `h_${name.slice(2)}`; }
    glow(c, b.x, b.y - 50, 110, '#8fd8ff', hid ? 0.18 : 0.5); if (b.dash > 0 || hid || !(this.safe > 0 && Math.floor(t * 14) % 2)) figure(c, name, i, b.x, b.y + 2, 0.4, b.face < 0, hid ? (name[0] === 'h' ? 0.5 : name === 'z_cloak' ? 1 : 0.3) + 0.12 * Math.sin(t * 9) : 1);
    for (const o of this.bombs) this.bomb(c, o); for (const o of this.blasts) this.blast(c, o); for (const o of this.husks) figure(c, o.name, once(o.name, o.from ? (performance.now() - o.from) / 1000 : o.t, 0.8), o.x, o.y + 2, o.k || 0.43, o.left, o.from ? 1 : Math.min(1, (0.95 - o.t) * 2.6));
    for (const s of this.bolts) { const hot = this.skills.includes('overload'); if (s.foe) { const k = s.red ? '#ff4a50' : '#c06bff'; glow(c, s.x, s.y, 44, k, 0.9); beam(c, s.x - s.vx * 0.03, s.y - s.vy * 0.05, s.x, s.y, k, 6); } else { beam(c, s.x - s.vx * 0.045, s.y - s.vy * 0.045, s.x, s.y, hot ? '#ffb45e' : '#4fd8ff', hot ? 5 : 3.5); c.fillStyle = '#e9fbff'; c.font = '700 13px monospace'; c.fillText(Math.floor(s.life * 30) % 2 ? '1' : '0', s.x - s.vx * 0.058, s.y - s.vy * 0.058 + 4); } }
    for (const d of this.drones) spider(c, { x: d.x, y: d.y, size: 10, look: 'c', turn: Math.atan2(-(d.vx || 0), Math.abs(d.vx || 0) + 60), phase: t * 5, stun: 1, hurt: 0, colour: '#7fe3ff', hp: 1, max: 1, loose: true }); c.restore();
    // the map so far, and the health of whatever guards the way out
    const mw = this.chart.width, s = Math.min(1, W * 0.3 / mw), mx = W - mw * s - 14, my = field.foot ? 158 : 88; c.fillStyle = 'rgba(7,7,13,.6)'; c.fillRect(mx - 5, my - 5, mw * s + 10, this.chart.height * s + 10); c.drawImage(this.chart, mx, my, mw * s, this.chart.height * s); c.fillStyle = '#fff'; c.fillRect(mx + b.x / T * 2 * s - 2.5, my + (b.y - 40) / T * 2 * s - 2.5, 5, 5);
    const f = this.boss; if (f) { const w = Math.min(520, W - 60), x = (W - w) / 2, y = field.foot ? my + this.chart.height * s + 44 : 122; c.font = '700 22px "Barlow Condensed", sans-serif'; c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(f.name, x, y - 8); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, w, 9); c.fillStyle = f.kind === 'widow' ? f.shield ? '#9beaff' : '#ff3b46' : '#c06bff'; c.fillRect(x, y, w * Math.max(0, f.hp / f.max), 9); }
    drawPads(c, this.g.ptr, this.g.accent);
  }
}
function drawPads(c, p, colour) {
  const held = new Set(p.fingers.values());
  for (const o of p.pads) {
    c.save(); c.globalAlpha = held.has(o.id) ? 0.85 : 0.5; c.fillStyle = 'rgba(10,12,22,.8)'; c.strokeStyle = held.has(o.id) ? '#fff' : colour; c.lineWidth = 3; c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill(); c.stroke(); c.translate(o.x, o.y); c.fillStyle = '#fff';
    if (o.id === 'fire') { c.beginPath(); c.arc(0, 0, o.r * 0.24, 0, TAU); c.fill(); c.beginPath(); c.arc(0, 0, o.r * 0.46, 0, TAU); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    else if (o.id === 'hack' || o.id === 'kick') { c.font = `700 ${o.r * 0.56}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.fillText(o.id === 'kick' ? 'Kick' : 'Hack', 0, o.r * 0.2); }
    else { c.rotate({ left: Math.PI, right: 0, down: Math.PI / 2, jump: -Math.PI / 2 }[o.id]); const r = o.r * 0.42; c.beginPath(); c.moveTo(r, 0); c.lineTo(-r * 0.6, -r); c.lineTo(-r * 0.6, r); c.closePath(); c.fill(); } c.restore();
  }
}
