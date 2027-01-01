// Draws a match: arena, fighters, effects and the bars. The picture is 1280 by 720 at any size.
import { WORLD, Z } from './sim.js';
import { ATLAS } from './atlas.js';
import { sheet, picture } from './assets.js';
import { paint as skin, SKIN_GLOW } from './skins.js';

const W = 1280, H = 720, FLOOR = WORLD.floor, TAU = Math.PI * 2;
const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
const rnd = (a, b) => a + Math.random() * (b - a);
const HP_COL = ['#4fd8ff', '#ff5a60'];

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false });
    this.lay = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 760; return c; });
    this.tint = document.createElement('canvas'); this.tint.width = 900; this.tint.height = 760;
    this.calm = false; this.reset();
  }
  reset() { this.parts = []; this.rings = []; this.ghosts = []; this.words = []; this.booms = []; this.beams = []; this.cam = null; this.shake = 0; this.flash = 0; this.dim = 0; this.sup = null; this.sign = null; this.last = [null, null]; this.shown = [100, 100]; this.combo = [null, null]; this.t = 0; this.big = null; }

  resize(w, h) {
    const s = Math.min(w / W, h / H), dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(s * dpr, 1.6);
    this.cv.style.width = `${W * s}px`; this.cv.style.height = `${H * s}px`;
    const cw = Math.max(320, Math.round(W * k)); if (this.cv.width !== cw) { this.cv.width = cw; this.cv.height = Math.round(H * k); }
    this.k = this.cv.width / W;
  }

  arena(id) { if (!this.shade) { // a haze behind the fighters keeps dark suits readable
      const q = this.g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(7,7,16,.5)'); q.addColorStop(0.72, 'rgba(10,10,22,.34)'); q.addColorStop(0.8, 'rgba(7,7,16,.05)'); q.addColorStop(1, 'rgba(7,7,16,.25)'); this.shade = q;
    }
    if (this.arenaId !== id) { this.arenaId = id; this.back = paintArena(id); } }

  // ---- what happened this tick

  events(list, m) {
    for (const e of list) {
      if (e.type === 'hit') {
        const c = this.glow(m.f[e.by]); this.spark(e.x, e.y, c, e.heavy ? 26 : 12, e.heavy ? 640 : 420); this.ring(e.x, e.y, c, e.heavy ? 130 : 70);
        this.shake = Math.max(this.shake, e.heavy ? 13 : 5); if (e.heavy) this.flash = Math.max(this.flash, 0.16);
        if (e.counter) this.word('COUNTER', e.x, e.y - 90, '#ffd166');
        this.combo[e.by] = { n: e.combo, d: m.f[e.by].comboDmg, t: 90 };
        if (e.move.sup) { this.shake = 26; this.flash = 0.5; this.sign = { x: m.f[e.i].x, kind: e.move.sign, t: 0, c }; this.big = { text: e.move.text, t: 100, c }; }
        else if (e.move.text) this.word(e.move.text, m.f[e.i].x, FLOOR - 420, c, 90);
      } else if (e.type === 'block') { this.spark(e.x, e.y, '#dfe9ff', 6, 260); this.shake = Math.max(this.shake, 2); }
      else if (e.type === 'perfect') { this.word('PERFECT BLOCK', m.f[e.i].x, FLOOR - 410, '#ffffff'); this.ring(e.x, e.y, '#ffffff', 150); }
      else if (e.type === 'crush') { this.word('SHELL BROKEN', m.f[e.i].x, FLOOR - 410, '#ffd166', 80); this.spark(e.x, e.y, '#cfe8ff', 34, 620); this.shake = 14; }
      else if (e.type === 'boom') {
        const amber = e.kind === 'charge', c = amber ? '#ffb45e' : '#7fe3ff'; this.booms.push({ x: e.x, y: e.y, c, amber, t: 0, turn: rnd(0, 6) });
        this.ring(e.x, e.y, c, amber ? 250 : 220); this.ring(e.x, e.y, '#ffffff', 140); this.spark(e.x, e.y, c, 34, 760); this.spark(e.x, e.y, '#ffffff', 12, 480); this.shake = Math.max(this.shake, 12); this.flash = Math.max(this.flash, 0.14);
      }
      else if (e.type === 'stick') this.ring(e.x, e.y, '#ffb45e', 60);
      else if (e.type === 'beep') this.ring(e.x, e.y, '#ffb45e', 46);
      else if (e.type === 'clash') { this.spark(e.x, e.y, '#ffffff', 16, 420); this.ring(e.x, e.y, '#ffffff', 90); }
      else if (e.type === 'port') this.ring(e.x, FLOOR - 200, this.glow(m.f[e.i]), 170);
      else if (e.type === 'jump' || e.type === 'land' || e.type === 'thud') this.dust(m.f[e.i].x, e.type === 'thud' ? 9 : 5);
      else if (e.type === 'slam') { this.dust(m.f[e.i].x, 16); this.ring(m.f[e.i].x, FLOOR - 20, this.glow(m.f[e.i]), 190); this.shake = Math.max(this.shake, 9); }
      else if (e.type === 'move') { if (e.move.burst) this.pend = { i: e.i, at: e.move.start }; }
      else if (e.type === 'super') { this.dim = 1; this.sup = { i: e.i, text: e.move.text, name: m.f[e.i].c.name, t: 0 }; }
      else if (e.type === 'form') { this.ring(m.f[e.i].x, FLOOR - 180, this.glow(m.f[e.i]), 220); this.spark(m.f[e.i].x, FLOOR - 180, this.glow(m.f[e.i]), 26, 460); }
      else if (e.type === 'escape') { this.word('BREAKOUT', m.f[e.i].x, FLOOR - 410, '#ffffff'); this.ring(m.f[e.i].x, FLOOR - 200, '#ffffff', 260); }
      else if (e.type === 'pickup') this.word({ hp: 'HEALTH', armor: 'SHELL RESTORED', power: 'WEAPON POWER', meter: 'HACK CHARGE' }[e.kind], m.f[e.i].x, FLOOR - 390, '#fff1b8');
      else if (e.type === 'fight') this.big = { text: 'EXECUTE', t: 48, c: '#ff5a60' };
      else if (e.type === 'ko') { this.flash = 0.6; this.shake = 18; this.big = { text: e.ko ? (e.text || 'DOUBLE KO') : 'TIME', t: 130, c: '#ff5a60', sub: e.perfect ? 'Flawless' : '' }; }
    }
  }
  spark(x, y, c, n, v) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(0.25, 1) * v; this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, t: 0, life: rnd(0.2, 0.5), c }); } }
  dust(x, n) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; this.parts.push({ x: x + s * rnd(10, 50), y: FLOOR - 4, vx: s * rnd(120, 420), vy: -rnd(20, 130), t: 0, life: rnd(0.15, 0.35), c: 'rgba(190,200,220,.5)' }); } }
  ring(x, y, c, r) { this.rings.push({ x, y, c, r, t: 0 }); }
  word(text, x, y, c, life = 55) { this.words.push({ text, x, y, c, t: 0, life }); }

  /** One simulation tick of effects. */
  tick(m) {
    this.t++; const dt = 1 / 60;
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 9; }
    this.parts = this.parts.filter((p) => p.t < p.life);
    for (const r of this.rings) r.t += dt * 3.2; this.rings = this.rings.filter((r) => r.t < 1);
    for (const b of this.booms) b.t++; this.booms = this.booms.filter((b) => b.t < 30);
    for (const w of this.words) w.t++; this.words = this.words.filter((w) => w.t < w.life);
    for (const g of this.ghosts) g.t++; this.ghosts = this.ghosts.filter((g) => g.t < 14);
    this.shake *= 0.86; this.flash *= 0.84; if (this.big && --this.big.t <= 0) this.big = null; if (this.sign && ++this.sign.t > 80) this.sign = null;
    if (this.sup) { this.sup.t++; if (this.sup.t > 46) this.sup = null; } else this.dim *= 0.86;
    if (this.pend && m.f[this.pend.i].st >= this.pend.at) { const f = m.f[this.pend.i]; if (f.move?.burst) { this.ring(f.x, FLOOR - 190, this.glow(f), 310); this.ring(f.x, FLOOR - 190, '#ffffff', 220); this.spark(f.x, FLOOR - 190, this.glow(f), 22, 700); this.shake = Math.max(this.shake, 7); } this.pend = null; }
    m.f.forEach((f, i) => { this.shown[i] += (f.hp - this.shown[i]) * (f.hp > this.shown[i] ? 0.3 : 0.045); if (this.combo[i] && --this.combo[i].t <= 0) this.combo[i] = null; });
    if (!this.calm && this.t % 4 === 0) for (const f of m.f) if (f.F.drain || f.state === 'dash' || (f.move?.step > 300 && f.st < 20)) this.ghosts.push({ i: f.i, fr: this.last[f.i], x: f.x, y: f.y, dir: f.dir, t: 0 });
    // Camera: follow the middle, lean in when they are close.
    const [a, b] = m.f, high = Math.max(a.y, b.y), d = Math.abs(a.x - b.x), z = Math.max(1, Math.min(1.2, 1230 / (d + 640), 1.2 - high / 500)) - Math.max(0, high - 90) / 1650, vw = W / z;
    // Step back and look up when someone is in the air.
    const want = { x: Math.max(vw / 2, Math.min(WORLD.w - vw / 2, (a.x + b.x) / 2)), z };
    if (!this.cam) this.cam = { ...want }; this.cam.x += (want.x - this.cam.x) * 0.13; this.cam.z += (want.z - this.cam.z) * (high > 20 ? 0.12 : 0.06); this.cam.y = (this.cam.y || 0) + (Math.min(54, high * 0.3) - (this.cam.y || 0)) * 0.2;
    const half = W / this.cam.z / 2; this.cam.x = Math.max(half, Math.min(WORLD.w - half, this.cam.x));
  }

  // ---- drawing

  glow(f) { return SKIN_GLOW[this.look?.[f.i]?.skin] || f.F.glow; }

  draw(m, look) {
    this.look = look;
    const g = this.g, c = this.cam || { x: WORLD.w / 2, z: 1 }, s = this.calm ? 0 : this.shake;
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.save(); g.translate(0, c.y || 0);
    this.scenery(c);
    g.save();
    g.translate(W / 2 + rnd(-s, s) * 0.6, FLOOR + rnd(-s, s) * 0.5); g.scale(c.z, c.z); g.translate(-c.x, -FLOOR);
    if (this.dim > 0.02) { g.fillStyle = `rgba(3,2,8,${this.dim * 0.78})`; g.fillRect(c.x - W, -400, W * 2, H + 800); }
    for (const f of m.f) this.shadow(f);
    for (const d of m.drops) this.drop(d);
    for (const h of this.ghosts) if (h.fr && !look[h.i].skin) { g.globalAlpha = 0.22 * (1 - h.t / 14); this.sprite(h.fr, h.x, h.dir, null, h.y); g.globalAlpha = 1; }
    const order = m.f[0].state === 'move' ? [1, 0] : [0, 1];
    for (const i of order) this.fighter(m, m.f[i], look[i]);
    for (const p of m.shots) p.kind === 'grenade' || p.kind === 'charge' ? this.thrown(p) : this.shot(p);
    for (const b of this.booms) this.boom(b);
    for (const f of m.f) this.beam(m, f);
    this.fx();
    g.restore(); g.restore();
    if (this.flash > 0.02) { g.fillStyle = `rgba(255,255,255,${Math.min(this.calm ? 0.12 : 0.5, this.flash)})`; g.fillRect(0, 0, W, H); }
    this.hud(m, look);
    this.banner(m);
  }

  scenery(c) {
    const g = this.g; if (this.back?.need && picture(this.back.need)) this.back = paintArena(this.arenaId); const b = this.back; g.fillStyle = '#07070d'; g.fillRect(0, 0, W, H); if (!b) return;
    const z = c.z;
    b.layers.forEach((l) => { const w = l.cv.width * l.s, off = (c.x - WORLD.w / 2) * l.p; g.save(); g.translate(W / 2, FLOOR); g.scale(1 + (z - 1) * l.p, 1 + (z - 1) * l.p); g.drawImage(l.cv, -w / 2 - off, -FLOOR - 60, w, l.cv.height * l.s); g.restore(); });
    b.live?.(g, this.t, c, this.calm);
    g.fillStyle = this.shade; g.fillRect(0, 0, W, H);
  }

  sprite([k, i], x, dir, target, y = 0) {
    const S = sheet(k), r = ATLAS[k].r[i]; if (!S || !r) return false;
    const g = target || this.g, q = S.q;
    g.save(); g.translate(x, target ? 700 : FLOOR - y); g.scale(dir * Z, Z); g.drawImage(S.pic, r[0] * q, r[1] * q, r[2] * q, r[3] * q, r[4], r[5], r[2], r[3]); g.restore();
    return S;
  }

  fighter(m, f, look) {
    let fr = m.frame(f); if (!sheet(fr[0])) { this.missed = (this.missed || 0) + 1; fr = this.last[f.i] || fr; } this.last[f.i] = fr;
    const S = sheet(fr[0]); if (!S) return;
    const g = this.g, jitter = f.state === 'hit' && m.freeze > 0 ? rnd(-5, 5) : 0;
    const paint = look.skin || look.clone || (S.line && look.suit && look.suit !== '#35c8ff');
    if (f.inv > 0 && f.state === 'idle' && this.t % 6 < 3) g.globalAlpha = 0.6;
    if (!paint) this.sprite(fr, f.x + jitter, f.dir, null, f.y);
    else {
      const c = this.lay[f.i], h = c.getContext('2d'), r = ATLAS[fr[0]].r[fr[1]], q = S.q;
      h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, c.width, c.height);
      this.sprite(fr, 450, 1, h);
      const place = (ctx, img) => { const q = S.q / 2; /* masks are kept at half size */ ctx.save(); ctx.translate(450, 700); ctx.scale(Z, Z); ctx.drawImage(img, r[0] * q, r[1] * q, r[2] * q, r[3] * q, r[4], r[5], r[2], r[3]); ctx.restore(); };
      if (S.line && look.suit) {
        const t = this.tint, u = t.getContext('2d'); u.globalCompositeOperation = 'source-over'; u.clearRect(0, 0, t.width, t.height); place(u, S.line);
        u.globalCompositeOperation = 'source-in'; u.fillStyle = look.suit; u.fillRect(0, 0, t.width, t.height);
        h.globalCompositeOperation = 'color'; h.drawImage(t, 0, 0); h.globalCompositeOperation = 'overlay'; h.globalAlpha = 0.6; h.drawImage(t, 0, 0); h.globalAlpha = 1;
      }
      if (look.clone) {
        h.globalCompositeOperation = 'color'; h.globalAlpha = 0.62; h.fillStyle = look.clone; h.fillRect(0, 0, c.width, c.height); h.globalAlpha = 1;
        h.globalCompositeOperation = 'destination-in'; this.spriteIn(h, S, r, q);
      }
      h.globalCompositeOperation = 'source-over';
      const done = look.skin ? skin(c, look.skin, [450, 700], Z, this.calm ? 0 : this.t / 9) : c;
      g.save(); g.translate(f.x + jitter, FLOOR - f.y); g.scale(f.dir, 1); g.drawImage(done, -450, -700); g.restore();
    }
    g.globalAlpha = 1;
    // Forms without a guard picture of their own get a drawn shield.
    const low = f.low && (f.state === 'guard' || (f.state === 'idle' && f.guarding && m.threat(m.f[1 - f.i], f)));
    if (low ? !f.F.anims.cguard : f.state === 'guard' || (f.state === 'idle' && f.anim === 'guard')) if (low || !(f.char === 'talon' && f.form === 'jacket') && f.form !== 'widow' && !f.F.ownGuard) this.shield(f, low);
    if (f.state === 'move' && f.move.hand) this.inHand(f, fr);
    if (f.sealed > 0) { g.font = `700 26px ${COND}`; g.textAlign = 'center'; g.fillStyle = '#ff5a60'; g.fillText('SPECIALS LOCKED', f.x, FLOOR - 400); }
    if (f.boost > 0) { g.strokeStyle = 'rgba(255,209,102,.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(f.x, FLOOR + 4, 90, 16, 0, 0, TAU * (f.boost / 8)); g.stroke(); }
  }
  spriteIn(h, S, r, q) { h.save(); h.translate(450, 700); h.scale(Z, Z); h.drawImage(S.pic, r[0] * q, r[1] * q, r[2] * q, r[3] * q, r[4], r[5], r[2], r[3]); h.restore(); }

  shield(f, low) {
    const g = this.g, x = f.x + f.dir * (low ? 112 : 96), y = FLOOR - (low ? 140 : 200), p = 0.7 + Math.sin(this.t * 0.3) * 0.15;
    g.save(); g.translate(x, y); g.scale(f.dir * 0.42, low ? 0.84 : 1); g.globalCompositeOperation = 'lighter'; g.globalAlpha = p;
    g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.sin((i / 6) * TAU) * 150, Math.cos((i / 6) * TAU) * 150); g.closePath();
    g.fillStyle = this.glow(f) + '26'; g.fill(); g.strokeStyle = this.glow(f); g.lineWidth = 6; g.stroke(); g.scale(0.7, 0.7); g.lineWidth = 3; g.stroke(); g.restore();
  }

  shadow(f) { const g = this.g, r = f.state === 'kd' || f.state === 'ko' ? 150 : 100; g.save(); g.translate(f.x, FLOOR + 3); g.globalAlpha = 1 - Math.min(0.6, f.y / 430); g.scale(1 - Math.min(0.35, f.y / 700), 0.14); const q = g.createRadialGradient(0, 0, 5, 0, 0, r); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }

  drop(d) {
    const g = this.g, fall = Math.min(1, d.t / 30), y = -60 + fall * (FLOOR - 10) + (fall === 1 ? Math.sin(d.t * 0.08) * 7 : 0), c = { hp: '#7dff9b', armor: '#8fe3ff', power: '#ffd166', meter: '#ff5a60' }[d.kind];
    if (d.t > 420 && d.t % 10 < 4) return;
    g.save(); g.translate(d.x, y); g.save(); g.rotate(Math.PI / 4); g.fillStyle = 'rgba(7,7,13,.88)'; g.strokeStyle = c; g.lineWidth = 4; g.shadowColor = c; g.shadowBlur = 18; g.beginPath(); g.rect(-23, -23, 46, 46); g.fill(); g.stroke(); g.restore();
    g.fillStyle = c; g.beginPath();
    if (d.kind === 'hp') { g.rect(-4, -14, 8, 28); g.rect(-14, -4, 28, 8); }
    else if (d.kind === 'armor') { g.moveTo(0, -15); g.lineTo(13, -9); g.lineTo(10, 7); g.lineTo(0, 16); g.lineTo(-10, 7); g.lineTo(-13, -9); }
    else if (d.kind === 'power') { g.moveTo(5, -17); g.lineTo(-10, 3); g.lineTo(-1, 3); g.lineTo(-5, 17); g.lineTo(10, -3); g.lineTo(1, -3); }
    else { g.moveTo(-11, -14); g.lineTo(11, -14); g.lineTo(-11, 14); g.lineTo(11, 14); }
    g.fill(); g.restore();
  }

  /** Talon's grenade (an ice-blue core in a dark hex shell) and detonator (a flat charge with an amber light). */
  thrown(p) {
    const g = this.g, hex = (r) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos((i / 6) * TAU) * r, Math.sin((i / 6) * TAU) * r); g.closePath(); };
    const light = (r, c, a) => { const q = g.createRadialGradient(0, 0, 1, 0, 0, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.globalAlpha = 1; };
    g.save(); const c = p.kind === 'charge' ? '#ffb45e' : '#7fe3ff';
    if (!p.stuck) { // a trail of code along the way it came
      g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c;
      for (let i = 1; i < 14; i++) { const t = i * 1.7 / 60; if (i * 1.7 > p.t) break; g.globalAlpha = 0.85 * (1 - i / 14); g.font = `700 ${25 - i}px ${COND}`; g.fillText((i * 5 + (p.t >> 2)) % 3 ? '1' : '0', p.x - p.v * p.dir * t, p.y - p.vy * t + p.g * t * t / 2 + Math.sin(i * 2.3 + p.t * 0.3) * 6); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    g.translate(p.x, p.y); g.scale(p.dir, 1);
    if (p.kind === 'grenade') {
      g.globalCompositeOperation = 'lighter'; light(74, c, 0.55); g.globalCompositeOperation = 'source-over'; g.rotate(p.t * 0.27);
      hex(25); g.fillStyle = '#0a1420'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#2f6f96'; g.stroke();
      g.fillStyle = '#16283a'; g.fillRect(-7, -35, 14, 11); g.strokeStyle = '#7fe3ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-3, -34); g.quadraticCurveTo(22, -36, 27, -14); g.stroke();
      g.lineWidth = 2; g.strokeStyle = 'rgba(127,227,255,.8)'; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 15, Math.sin(a) * 15); g.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); g.stroke(); }
      const q = g.createRadialGradient(0, 0, 1, 0, 0, 15); q.addColorStop(0, '#fff'); q.addColorStop(0.55, c); q.addColorStop(1, '#1f86c0'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.fill();
    } else {
      const gap = p.stuck ? Math.max(4, Math.ceil(p.fuse / 7)) : 8, on = p.t % (gap * 2) < gap;
      if (!p.stuck) g.rotate(p.t * 0.33); else if (p.on == null) g.rotate(-Math.PI / 2);
      g.fillStyle = '#0c0d14'; g.strokeStyle = '#5b4a3a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-11, -25, 22, 50, 7); g.fill(); g.stroke();
      g.fillStyle = '#23242f'; g.fillRect(-7, -19, 14, 10); g.fillRect(-7, 9, 14, 10); g.strokeStyle = '#ffb45e'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -25); g.lineTo(0, -37); g.stroke();
      g.fillStyle = on ? '#fff1d8' : '#7a4a1c'; g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fill();
      if (on) { g.globalCompositeOperation = 'lighter'; light(60, c, 0.9); }
    }
    g.restore();
  }
  /** The grenade before it leaves the hand that is drawn back. */
  inHand(f, [, i]) {
    const [a, b] = f.move.hand; if (i < a || i > b) return;
    const g = this.g, x = f.x - f.dir * 44, y = FLOOR - 176, p = { kind: 'grenade', stuck: true, x, y, dir: f.dir, t: 0 }; g.save(); g.translate(x, y); g.scale(0.7, 0.7); g.translate(-x, -y); this.thrown(p); g.restore();
  }
  boom(b) {
    const g = this.g, k = b.t / 30, e = 1 - (1 - k) ** 3, R = 60 + e * 175; g.save(); g.translate(b.x, b.y); g.globalCompositeOperation = 'lighter';
    const q = g.createRadialGradient(0, 0, 2, 0, 0, R); q.addColorStop(0, '#fff'); q.addColorStop(0.3, b.c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = (1 - k) ** 2; g.fillStyle = q; g.fillRect(-R, -R, R * 2, R * 2);
    g.globalAlpha = 1 - k; g.strokeStyle = b.c; g.lineJoin = 'round';
    if (b.amber) { // a web snapping open
      g.rotate(b.turn); g.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.stroke(); }
      for (const f of [0.4, 0.7, 1]) { g.lineWidth = 2 + f * 3; g.beginPath(); for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU, h = a - TAU / 16; if (i) g.quadraticCurveTo(Math.cos(h) * R * f * 0.8, Math.sin(h) * R * f * 0.8, Math.cos(a) * R * f, Math.sin(a) * R * f); else g.moveTo(R * f, 0); } g.stroke(); }
    } else { // code thrown outwards
      g.fillStyle = '#dff8ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 26; i++) { const a = b.turn + i * 2.4, r = R * (0.45 + ((i * 37) % 60) / 100); g.font = `700 ${20 + (i % 3) * 7}px ${COND}`; g.fillText(i % 2 ? '1' : '0', Math.cos(a) * r, Math.sin(a) * r); }
      g.lineWidth = 9 * (1 - k) + 1; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(Math.cos((i / 6) * TAU) * R, Math.sin((i / 6) * TAU) * R); g.stroke();
    }
    g.restore();
  }

  shot(p) {
    const g = this.g; g.save(); g.translate(p.x, p.y); g.scale(p.dir, 1); g.globalCompositeOperation = 'lighter'; const c = this.look?.[p.i]?.skin ? SKIN_GLOW[this.look[p.i].skin] : p.glow;
    if (p.kind === 'binary') { // Talon's pistol: a bolt of code
      const z = p.big ? 1.9 : 1, back = Math.min(150 * z, 14 + p.t * 22), q = g.createLinearGradient(-back, 0, 24 * z, 0); q.addColorStop(0, 'rgba(79,216,255,0)'); q.addColorStop(0.75, 'rgba(79,216,255,.45)'); q.addColorStop(1, '#eaffff');
      g.fillStyle = q; g.beginPath(); g.moveTo(-back, 0); g.lineTo(0, -11 * z); g.lineTo(26 * z, 0); g.lineTo(0, 11 * z); g.fill(); g.scale(p.dir, 1); g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < (p.big ? 22 : 10); i++) { const row = p.big ? (i % 3) - 1 : 0, col = p.big ? Math.floor(i / 3) : i; if (col * (p.big ? 25 : 15) > back) continue; g.globalAlpha = Math.max(0.12, 1 - col / (p.big ? 8 : 10)); g.fillStyle = col < 2 ? '#fff' : '#7fe9ff'; g.font = `700 ${(p.big ? 30 : 25) - col}px ${COND}`; g.fillText((i * 7 + col + (p.t >> 1)) % 3 ? '1' : '0', -p.dir * col * (p.big ? 25 : 15), row * 24 + (p.big ? 0 : Math.sin(p.t * 0.6 + i) * 2)); }
    }
    else if (p.kind === 'katana' || p.kind === 'dagger') { const im = picture(`images/${p.kind}.webp`); g.globalCompositeOperation = 'source-over'; if (im) g.drawImage(im, -im.width * 0.7, -im.height / 2); g.globalCompositeOperation = 'lighter'; const q = g.createLinearGradient(-260, 0, 40, 0); q.addColorStop(0, 'rgba(255,40,50,0)'); q.addColorStop(1, 'rgba(255,40,50,.4)'); g.fillStyle = q; g.fillRect(-260, -5, 260, 10); }
    else if (p.kind === 'wave') { for (let i = 0; i < 3; i++) { g.strokeStyle = i ? c : '#fff'; g.lineWidth = [5, 14, 30][i]; g.globalAlpha = [1, 0.6, 0.22][i]; g.beginPath(); g.ellipse(-60, 0, 80, 170, 0, -1.15, 1.15); g.stroke(); } }
    else if (p.kind === 'ring') { for (const [w, a, col] of [[4, 1, '#fff'], [12, 0.6, c], [26, 0.2, c]]) { g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.ellipse(0, 0, 24, 62, 0, 0, TAU); g.stroke(); } }
    else { const R = p.kind === 'blast' ? 46 : 36, q = g.createRadialGradient(0, 0, 3, 0, 0, R); q.addColorStop(0, '#fff'); q.addColorStop(0.35, c); q.addColorStop(1, 'rgba(0,0,0,0)'); const tail = g.createLinearGradient(-170, 0, 0, 0); tail.addColorStop(0, 'rgba(0,0,0,0)'); tail.addColorStop(1, c); g.globalAlpha = 0.6; g.fillStyle = tail; g.beginPath(); g.moveTo(-170, 0); g.lineTo(0, -R * 0.55); g.lineTo(0, R * 0.55); g.fill(); g.globalAlpha = 1; g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); }
    g.restore();
  }

  beam(m, f) {
    const mv = f.move; if (f.state !== 'move' || !mv?.beam) return;
    const a = mv.wins[0][0], b = mv.wins.at(-1)[1]; if (f.st < a || f.st >= b + 5) return;
    const life = Math.max(0, 1 - Math.max(0, f.st - b) / 5), x = f.x + mv.beam.x * f.dir, foe = m.f[1 - f.i], hitting = foe.state === 'hit' || foe.state === 'guard' || foe.state === 'kd';
    const end = hitting && (foe.x - f.x) * f.dir > 0 ? foe.x - f.dir * 10 : x + f.dir * 1500, y = FLOOR - mv.beam.y;
    // Where the picture already shows the start of the beam, only the rest is drawn.
    if ((end - x) * f.dir > 12) this.ray(x, y, end, mv.beam.w, this.glow(f), life, y, mv.beam.on);
    if (this.t % 2 && hitting) this.spark(end, y, this.glow(f), 2, 380);
  }
  ray(x, y, x2, w, c, life, y2 = y, on = false) {
    const g = this.g, wob = 1 + Math.sin(this.t * 1.3) * 0.12; g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (const [k, a, col] of [[2.6, 0.18, c], [1.3, 0.55, c], [0.45, 1, '#fff']]) { g.globalAlpha = a * life; g.strokeStyle = col; g.lineWidth = w * k * wob * life; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
    if (on) { g.restore(); return; }
    g.globalAlpha = life; const q = g.createRadialGradient(x, y, 2, x, y, w * 2); q.addColorStop(0, '#fff'); q.addColorStop(0.3, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - w * 2, y - w * 2, w * 4, w * 4); g.restore();
  }

  fx() {
    const g = this.g; g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (const r of this.rings) { const e = 1 - (1 - r.t) ** 3; g.globalAlpha = 1 - r.t; g.strokeStyle = r.c; g.lineWidth = 12 * (1 - r.t) + 1; g.beginPath(); g.ellipse(r.x, r.y, r.r * e, r.r * e * 0.92, 0, 0, TAU); g.stroke(); }
    for (const p of this.parts) { g.globalAlpha = 1 - p.t / p.life; g.strokeStyle = p.c; g.lineWidth = 4; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); }
    g.restore();
    if (this.sign) this.drawSign(this.sign);
    g.textAlign = 'center'; for (const w of this.words) { const a = Math.min(1, w.t / 5, (w.life - w.t) / 12); g.globalAlpha = a; g.font = `700 34px ${COND}`; g.lineWidth = 7; g.strokeStyle = 'rgba(5,4,10,.85)'; g.lineJoin = 'round'; g.strokeText(w.text, w.x, w.y - w.t * 0.5); g.fillStyle = w.c; g.fillText(w.text, w.x, w.y - w.t * 0.5); } g.globalAlpha = 1;
  }
  drawSign(s) {
    const g = this.g, a = Math.min(1, s.t / 6, (80 - s.t) / 20), z = 1.5 - Math.min(1, s.t / 10) * 0.5; g.save(); g.translate(s.x, FLOOR - 215); g.scale(z, z); g.globalAlpha = a;
    if (s.kind === 'spider') { const p = picture('images/symbol.webp'); if (p) { g.globalCompositeOperation = 'screen'; g.beginPath(); g.moveTo(0, -205); g.lineTo(165, 0); g.lineTo(0, 205); g.lineTo(-165, 0); g.clip(); g.drawImage(p, -200, -200, 400, 400); } }
    else { const p = picture('images/hourglass.webp'); g.globalCompositeOperation = 'screen'; if (p) g.drawImage(p, -230, -230, 460, 460); else hourglass(g, 170, '#ff2a3c'); }
    g.restore();
  }

  // ---- bars and banners

  hud(m, look) {
    const g = this.g, bw = 500; g.textBaseline = 'alphabetic';
    const top = g.createLinearGradient(0, 0, 0, 130); top.addColorStop(0, 'rgba(5,4,10,.82)'); top.addColorStop(1, 'rgba(5,4,10,0)'); g.fillStyle = top; g.fillRect(0, 0, W, 130);
    m.f.forEach((f, i) => {
      g.save(); if (i) { g.translate(W, 0); g.scale(-1, 1); }
      const x = 40, slant = (y, w, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - h * 0.6, y + h); g.lineTo(x - h * 0.6 + h * 0.6, y + h); g.fill(); };
      // Bars empty toward the middle of the screen's edge: full at the timer, draining outward.
      const draw = (y, h, v, col, bg) => { g.fillStyle = bg; bar(g, x, y, bw, h); if (v > 0) { g.fillStyle = col; bar(g, x + bw * (1 - v), y, bw * v, h); } };
      g.fillStyle = 'rgba(255,255,255,.14)'; bar(g, x, 34, bw, 26);
      const s = this.shown[i] / f.max, v = f.hp / f.max; g.fillStyle = '#fff'; if (s > v) bar(g, x + bw * (1 - s), 34, bw * s, 26);
      const col = v < 0.25 ? (this.t % 20 < 10 ? '#ffd166' : '#ff8a3c') : look[i].bar || HP_COL[i]; g.fillStyle = col; if (v > 0) bar(g, x + bw * (1 - v), 34, bw * v, 26);
      const av = f.armor / f.F.armor; g.fillStyle = 'rgba(255,255,255,.12)'; bar(g, x, 64, bw, 8); g.fillStyle = '#dfe9ff'; if (av > 0) bar(g, x + bw * (1 - av), 64, bw * av, 8);
      // Hack meter, at the bottom.
      const mw = 330, my = 688, mv = f.meter / 100; g.fillStyle = 'rgba(5,4,10,.7)'; g.fillRect(x - 6, my - 6, mw + 12, 24); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, my, mw, 12);
      g.fillStyle = f.F.drain ? this.glow(f) : mv >= 1 ? (this.t % 16 < 8 ? '#fff' : '#ffd166') : '#ff5a60'; g.fillRect(x, my, mw * mv, 12); g.fillStyle = '#07070d'; g.fillRect(x + mw / 2 - 1, my, 3, 12);
      g.restore();
      const al = i ? 'right' : 'left', tx = i ? W - 40 : 40; g.textAlign = al; g.fillStyle = '#fff'; g.font = `700 30px ${COND}`; g.fillText(look[i].name, tx, 102);
      const nw = g.measureText(look[i].name).width; g.font = `600 21px ${COND}`; g.fillStyle = '#c3c9dc'; g.fillText(f.F.name, tx + (i ? -nw - 12 : nw + 12), 101);
      const tip = f.F.drain ? `${f.F.name} active` : f.meter >= 100 ? 'Ultimate ready' : f.meter >= 50 && f.char === 'talon' ? 'Zero suit ready' : 'Hack'; g.font = `600 20px ${COND}`; g.fillStyle = '#fff'; g.fillText(tip, tx, 674);
      const need = m.opts.rounds; if (!m.opts.training) for (let n = 0; n < need; n++) { const px = i ? W / 2 + 74 + n * 26 : W / 2 - 74 - n * 26; g.save(); g.translate(px, 90); g.rotate(Math.PI / 4); g.fillStyle = m.wins[i] > n ? '#ffd166' : '#1a1a28'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.fillRect(-8, -8, 16, 16); g.strokeRect(-8, -8, 16, 16); g.restore(); }
      const c = this.combo[i]; if (c && c.n > 1) { const p = Math.min(1, c.t / 14); g.globalAlpha = p; g.font = `700 32px ${COND}`; const hw = g.measureText('hits').width; g.font = `700 74px ${COND}`; const nw2 = g.measureText(c.n).width, x0 = i ? tx - nw2 - hw - 10 : tx; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(c.n, x0, 220); g.font = `700 32px ${COND}`; g.fillStyle = '#ffd166'; g.fillText('hits', x0 + nw2 + 10, 220); g.textAlign = al; g.font = `600 24px ${COND}`; g.fillStyle = '#e6e9f5'; g.fillText(`${Math.round(c.d)} damage`, tx, 250); g.globalAlpha = 1; }
    });
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `700 58px ${COND}`;
    const s = Math.ceil(m.time / 60); if (m.opts.training) { g.font = `700 28px ${COND}`; g.fillText('Training', W / 2, 62); } else { if (s <= 10 && m.phase === 'fight') g.fillStyle = '#ff5a60'; g.fillText(m.opts.time ? Math.max(0, s) : '∞', W / 2, 72); }
  }

  banner(m) {
    const g = this.g; g.textAlign = 'center';
    if (this.sup) {
      const t = this.sup.t, a = Math.min(1, t / 6, (46 - t) / 8), sl = (1 - Math.min(1, t / 9)) ** 2 * 500 * (this.sup.i ? 1 : -1); g.globalAlpha = Math.max(0, a); g.fillStyle = 'rgba(5,4,10,.8)'; g.fillRect(0, 290, W, 130); g.fillStyle = '#ff5a60'; g.fillRect(0, 290, W, 4); g.fillRect(0, 416, W, 4);
      g.fillStyle = '#fff'; g.font = `700 92px ${COND}`; g.fillText(this.sup.text, W / 2 + sl, 385); g.globalAlpha = 1; return;
    }
    let b = this.big; if (m.phase === 'intro') b = m.pt > 14 ? { text: m.opts.training ? 'TRAINING' : `ROUND ${m.round}`, t: Math.min(60, 100 - m.pt), c: '#fff', age: m.pt - 14 } : null;
    if (!b) return; const age = b.age ?? (b.a = (b.a || 0) + 1), z = 1 + Math.max(0, 1 - age / 9) * 0.8, a = Math.min(1, age / 5, b.t / 12);
    g.save(); g.globalAlpha = Math.max(0, a); g.translate(W / 2, 330); g.scale(z, z); g.font = `700 ${Math.min(150, 1900 / b.text.length)}px ${COND}`; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(5,4,10,.8)'; g.strokeText(b.text, 0, 0); g.fillStyle = b.c; g.fillText(b.text, 0, 0); if (b.sub) { g.font = `700 46px ${COND}`; g.strokeText(b.sub, 0, 58); g.fillStyle = '#ffd166'; g.fillText(b.sub, 0, 58); } g.restore();
  }
}

function bar(g, x, y, w, h) { const k = h * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + k, y + h); g.lineTo(x + k, y + h); g.fill(); }
function hourglass(g, r, c) {
  for (const [w, col, a] of [[22, c, 0.35], [9, c, 1], [3, '#fff', 1]]) { g.lineWidth = w; g.strokeStyle = col; g.globalAlpha *= 1; g.save(); g.globalAlpha *= a; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.8, 0); g.lineTo(0, r); g.lineTo(-r * 0.8, 0); g.closePath(); g.stroke(); g.restore(); }
  g.fillStyle = c; const s = r * 0.34; g.beginPath(); g.moveTo(-s, -s * 1.3); g.lineTo(s, -s * 1.3); g.lineTo(s * 0.12, 0); g.lineTo(s, s * 1.3); g.lineTo(-s, s * 1.3); g.lineTo(-s * 0.12, 0); g.fill();
}

// ---- arenas, painted once

export const ARENAS = [
  { id: 'vault', name: 'Server vault' }, { id: 'roof', name: 'Uplink roof' }, { id: 'den', name: "Widow's den" }, { id: 'bridge', name: 'Broken bridge' },
];
function layer(w, h, p, paint) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); let s = 7; const r = (a = 1, b) => { s = (s * 16807) % 2147483647; const v = s / 2147483647; return b === undefined ? v * a : a + v * (b - a); }; paint(g, r, w, h); return { cv, p, s: 1 }; }

function floor(g, w, y, h, near, far, line) {
  const q = g.createLinearGradient(0, y, 0, h); q.addColorStop(0, far); q.addColorStop(1, near); g.fillStyle = q; g.fillRect(0, y, w, h - y);
  g.strokeStyle = line; g.lineWidth = 2; for (let i = -30; i <= 30; i++) { g.beginPath(); g.moveTo(w / 2 + i * 70, y); g.lineTo(w / 2 + i * 260, h); g.stroke(); }
  for (let i = 0, yy = y; yy < h; i++) { yy = y + i * i * 5 + i * 6; g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); }
}
function paintArena(id) {
  const FY = FLOOR + 60 - 74; // where wall meets floor on a layer
  if (id === 'bridge') { // the side of the bridge comes from the bridge scene video, mirrored so that the girders repeat
    const src = 'images/girders.webp', p = picture(src);
    return {
      need: p ? null : src,
      layers: [
        layer(2424, 900, 0.5, (g, r, w) => {
          g.fillStyle = '#101c29'; g.fillRect(0, 0, w, FY); if (!p) return;
          for (let i = 0; i < 3; i++) { g.save(); g.translate(i * 808 + (i % 2 ? 0 : 808), 0); g.scale(i % 2 ? 1 : -1, 1); g.filter = 'brightness(1.75) saturate(1.1)'; g.drawImage(p, 0, 0, 808, FY); g.restore(); }
          g.globalCompositeOperation = 'lighter'; for (const [x, R] of [[330, 420], [2080, 480], [1230, 240]]) { const q = g.createRadialGradient(x, FY - 10, 10, x, FY - 10, R); q.addColorStop(0, 'rgba(255,132,40,.6)'); q.addColorStop(0.4, 'rgba(220,70,20,.24)'); q.addColorStop(1, 'rgba(160,30,10,0)'); g.fillStyle = q; g.fillRect(x - R, FY - R, R * 2, R); }
        }),
        layer(3200, 900, 1, (g, r, w, h) => {
          const q = g.createLinearGradient(0, FY, 0, h); q.addColorStop(0, '#1b2430'); q.addColorStop(1, '#090d14'); g.fillStyle = q; g.fillRect(0, FY, w, h - FY); g.fillStyle = '#0a0e15'; g.fillRect(0, FY - 16, w, 20); g.fillStyle = '#33404f'; g.fillRect(0, FY - 16, w, 3);
          for (let i = 0; i < 60; i++) { g.fillStyle = i % 4 ? `rgba(150,190,230,${r(0.02, 0.07)})` : `rgba(255,140,60,${r(0.05, 0.13)})`; g.beginPath(); g.ellipse(r(w), r(FY + 14, h), r(50, 210), r(3, 11), 0, 0, TAU); g.fill(); }
          g.fillStyle = 'rgba(226,232,240,.34)'; for (let x = 0; x < w; x += 260) { g.beginPath(); g.moveTo(x, FY + 96); g.lineTo(x + 130, FY + 96); g.lineTo(x + 122, FY + 106); g.lineTo(x - 10, FY + 106); g.fill(); }
          g.fillStyle = '#070a10'; for (let i = 0; i < 46; i++) { const x = r(w), y = FY + r(-4, 26), a = r(8, 34); g.beginPath(); g.moveTo(x, y); g.lineTo(x + a * 0.4, y - a * 0.7); g.lineTo(x + a, y - a * 0.3); g.lineTo(x + a * 1.3, y); g.fill(); }
        }),
      ],
      live(g, t, c, calm) {
        const beat = calm ? 0.8 : 0.7 + Math.sin(t * 0.13) * 0.12 + Math.sin(t * 0.31) * 0.08; g.save(); g.globalCompositeOperation = 'lighter';
        for (const x of [330, 2080]) { const X = W / 2 + x - 1212 - (c.x - WORLD.w / 2) * 0.5, q = g.createRadialGradient(X, FLOOR - 60, 5, X, FLOOR - 60, 210); q.addColorStop(0, `rgba(255,170,70,${0.5 * beat})`); q.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = q; g.fillRect(X - 210, FLOOR - 270, 420, 230); }
        if (!calm) { g.fillStyle = 'rgba(255,160,70,.75)'; for (let i = 0; i < 26; i++) { const x = ((i * 211 - c.x * 0.7 + t * 0.7 + Math.sin(t * 0.03 + i) * 20) % 1340 + 1340) % 1340 - 30, y = 680 - ((i * 83 + t * (0.8 + (i % 5) * 0.25)) % 660); g.fillRect(x, y, 3, 3); } }
        g.restore(); if (calm) return;
        g.strokeStyle = 'rgba(190,215,255,.2)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 110; i++) { const x = ((i * 197 - t * 4 - c.x) % 1400 + 1400) % 1400 - 60, y = (i * 131 + t * 24) % 780 - 40; g.moveTo(x, y); g.lineTo(x - 7, y + 30); } g.stroke();
      },
    };
  }
  if (id === 'roof') return {
    layers: [
      layer(1700, 860, 0.12, (g, r, w, h) => {
        const q = g.createLinearGradient(0, 0, 0, FY); q.addColorStop(0, '#0a0b1e'); q.addColorStop(0.6, '#25163f'); q.addColorStop(1, '#a83a5a'); g.fillStyle = q; g.fillRect(0, 0, w, h);
        const m = g.createRadialGradient(1180, 210, 20, 1180, 210, 260); m.addColorStop(0, '#ffe9e2'); m.addColorStop(0.28, '#ffd7cc'); m.addColorStop(0.3, 'rgba(255,150,140,.28)'); m.addColorStop(1, 'rgba(255,120,120,0)'); g.fillStyle = m; g.fillRect(900, 0, 560, 480);
        for (let x = -20; x < w;) { const bw = r(50, 120), bh = r(150, 380); g.fillStyle = '#191530'; g.fillRect(x, FY - bh, bw, bh); g.fillStyle = 'rgba(255,190,170,.35)'; for (let yy = FY - bh + 14; yy < FY; yy += 15) for (let xx = x + 8; xx < x + bw - 10; xx += 13) if (r() < 0.3) g.fillRect(xx, yy, 5, 7); x += bw + r(0, 14); }
      }),
      layer(2100, 860, 0.45, (g, r, w) => {
        for (let x = -20; x < w;) { const bw = r(120, 230), bh = r(120, 330); g.fillStyle = '#0c0b1b'; g.fillRect(x, FY - bh, bw, bh); g.fillStyle = '#05050e'; g.fillRect(x + bw * 0.4, FY - bh - 40, 8, 40); const hue = r() < 0.5; for (let yy = FY - bh + 20; yy < FY - 10; yy += 26) for (let xx = x + 14; xx < x + bw - 20; xx += 24) { const v = r(); if (v < 0.4) { g.fillStyle = v < 0.05 ? '#ff5a60' : hue ? 'rgba(120,216,255,.6)' : 'rgba(255,205,150,.55)'; g.fillRect(xx, yy, 11, 14); } } x += bw + r(20, 90); }
        g.save(); g.shadowColor = '#ff5a60'; g.shadowBlur = 26; g.fillStyle = '#ff5a60'; g.font = `700 74px ${COND}`; g.fillText('DED-HACK', 560, 300); g.shadowColor = '#4fd8ff'; g.fillStyle = '#4fd8ff'; g.font = `700 46px ${COND}`; g.fillText('CIPHER', 1420, 350); g.restore();
      }),
      layer(3200, 900, 1, (g, r, w, h) => { g.fillStyle = '#0a0a16'; g.fillRect(0, FY - 46, w, 46); g.fillStyle = '#ff5a60'; g.fillRect(0, FY - 46, w, 3); floor(g, w, FY, h, '#0b0b18', '#1b1730', 'rgba(255,110,130,.16)'); for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(255,120,150,${r(0.03, 0.09)})`; g.beginPath(); g.ellipse(r(w), r(FY + 20, h), r(60, 190), r(5, 13), 0, 0, TAU); g.fill(); } }),
    ],
    live(g, t, c, calm) { if (calm) return; g.strokeStyle = 'rgba(190,215,255,.22)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 90; i++) { const x = ((i * 197 + t * 3 - c.x) % 1400 + 1400) % 1400 - 60, y = (i * 131 + t * 22) % 780 - 40; g.moveTo(x, y); g.lineTo(x - 5, y + 30); } g.stroke(); },
  };
  if (id === 'den') return {
    layers: [
      layer(1800, 860, 0.2, (g, r, w, h) => {
        g.fillStyle = '#0a0308'; g.fillRect(0, 0, w, h); const q = g.createRadialGradient(w / 2, 280, 20, w / 2, 280, 760); q.addColorStop(0, '#7a0f1f'); q.addColorStop(0.45, '#2c0812'); q.addColorStop(1, 'rgba(8,3,8,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(255,120,120,.35)'; g.lineWidth = 2; const cx = w / 2, cy = 280, N = 16; for (let i = 0; i < N; i++) { const a = (i / N) * TAU; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 1100, cy + Math.sin(a) * 1100); g.stroke(); }
        for (let k = 1; k < 9; k++) { const R = 60 + k * k * 9; g.beginPath(); for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; if (!i) g.moveTo(x, y); else { const b = a - TAU / N / 2; g.quadraticCurveTo(cx + Math.cos(b) * R * 0.86, cy + Math.sin(b) * R * 0.86, x, y); } } g.stroke(); }
        g.save(); g.translate(cx, cy); g.shadowColor = '#ff2a3c'; g.shadowBlur = 50; hourglass(g, 150, '#ff2a3c'); g.restore();
      }),
      layer(2300, 860, 0.5, (g, r, w) => { for (let i = 0; i < 9; i++) { const x = 90 + i * 270; if (Math.abs(x - w / 2) < 200) continue; const q = g.createLinearGradient(x, 0, x + 90, 0); q.addColorStop(0, '#12060c'); q.addColorStop(0.5, '#331019'); q.addColorStop(1, '#0a0408'); g.fillStyle = q; g.fillRect(x, 0, 90, FY); g.fillStyle = '#ff3a48'; for (let y = 90; y < FY - 40; y += 120) g.fillRect(x + 38, y, 14, 46); } g.lineWidth = 9; for (let i = 0; i < 16; i++) { const x = r(w), y = r(40, 220); g.strokeStyle = i % 3 ? '#14080e' : '#4a101c'; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 20, y, x + 170, y + 60, x + 210, 0); g.stroke(); } }),
      layer(3200, 900, 1, (g, r, w, h) => { floor(g, w, FY, h, '#0b0408', '#3a0d17', 'rgba(255,80,90,.22)'); }),
    ],
    live(g, t, c, calm) { if (calm) return; g.fillStyle = 'rgba(255,110,110,.55)'; for (let i = 0; i < 30; i++) { const x = ((i * 173 - c.x * 0.6 + Math.sin(t * 0.02 + i) * 24) % 1340 + 1340) % 1340 - 30, y = 700 - ((i * 97 + t * (0.6 + (i % 5) * 0.2)) % 720); g.fillRect(x, y, 3, 3); } },
  };
  return {
    layers: [
      layer(1700, 860, 0.15, (g, r, w, h) => {
        const q = g.createLinearGradient(0, 0, 0, FY); q.addColorStop(0, '#050a14'); q.addColorStop(1, '#0d3550'); g.fillStyle = q; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) { const x = i * 68; g.fillStyle = i % 2 ? '#081826' : '#0a1f30'; g.fillRect(x, 70, 62, FY - 70); for (let y = 86; y < FY - 12; y += 13) for (let n = 0; n < 6; n++) if (r() < 0.42) { const v = r(); g.fillStyle = v < 0.08 ? '#ff5a60' : v < 0.25 ? '#c7f4ff' : 'rgba(79,216,255,.55)'; g.fillRect(x + 8 + n * 8, y, 5, 3); } }
        g.fillStyle = 'rgba(79,216,255,.14)'; g.fillRect(0, 64, w, 5);
      }),
      layer(2300, 860, 0.5, (g, r, w) => {
        for (const x of [40, 360, 1560, 1880]) { const q = g.createLinearGradient(x, 0, x + 250, 0); q.addColorStop(0, '#04080f'); q.addColorStop(0.5, '#0d1a28'); q.addColorStop(1, '#03060c'); g.fillStyle = q; g.fillRect(x, 30, 250, FY - 30); g.strokeStyle = '#1c3a52'; g.lineWidth = 3; g.strokeRect(x + 14, 48, 222, FY - 62); for (let y = 66; y < FY - 40; y += 34) { g.fillStyle = '#0a121d'; g.fillRect(x + 24, y, 202, 26); g.fillStyle = r() < 0.15 ? '#ff5a60' : '#4fd8ff'; g.fillRect(x + 32, y + 10, r(10, 90), 5); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + 206, y + 9, 8, 8); } }
        g.save(); g.translate(w / 2, 285); g.shadowColor = '#4fd8ff'; g.shadowBlur = 40; g.strokeStyle = '#8fe3ff'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -215); g.lineTo(172, 0); g.lineTo(0, 215); g.lineTo(-172, 0); g.closePath(); g.fillStyle = 'rgba(16,50,74,.85)'; g.fill(); g.stroke(); g.restore();
      }),
      layer(3200, 900, 1, (g, r, w, h) => { floor(g, w, FY, h, '#050a12', '#12374f', 'rgba(79,216,255,.24)'); }),
    ],
    live(g, t, c) { const p = picture('images/symbol.webp'); if (!p) return; const z = 1 + (c.z - 1) * 0.5; g.save(); g.translate(W / 2 - (c.x - WORLD.w / 2) * 0.5 * z, FLOOR + (285 - 60 - FLOOR) * z); g.scale(z, z); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.72 + Math.sin(t * 0.05) * 0.12; g.beginPath(); g.moveTo(0, -205); g.lineTo(164, 0); g.lineTo(0, 205); g.lineTo(-164, 0); g.clip(); g.drawImage(p, -205, -205, 410, 410); g.restore(); },
  };
}
