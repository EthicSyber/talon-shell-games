// Screens, the game loop and the heads-up display. Each stage has its own file in stages/.
import { field, Input, Effects, Rain, clamp, reduced } from './engine.js';
import { MODES, STAGES } from './stages/index.js';
import { ATLAS } from './atlas.js';
import { figure, loop, need } from './sprites.js';
import * as sound from './audio.js';
import * as save from './save.js';

const $ = id => document.getElementById(id);
const canvas = $('game'), c = canvas.getContext('2d'), rain = new Rain($('rain')), ptr = new Input(canvas), fx = new Effects();
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
let op = null, screen = 'modes', mode = null, stage = null, def = null, run = null, shopDone = null;

/* ---------- Screens ---------- */
const layers = ['modes', 'select', 'panel', 'menu'];
function show(name) {
  screen = name; for (const l of layers) $(l).hidden = l !== name;
  $('hud').hidden = $('powers').hidden = name !== 'play'; document.body.dataset.screen = name;
  sound.duck(name === 'panel' || name === 'menu');
  if (name === 'panel') { const on = !!stage && !!run && !run.over; $('panel-menu').hidden = !on; for (const n of $('panel-nav').querySelectorAll('.link')) n.hidden = on; }
}
function theme(s) {
  document.documentElement.style.setProperty('--accent', s ? s.accent : '#ff5a60');
  $('backdrop').style.backgroundImage = `url("images/${s ? s.art || s.id : 'banner'}.webp")`;
  rain.colour = s ? s.accent : '#8fd8ff'; rain.dir = 1;
}
/** Her symbol, turning. People who ask for less motion get the still picture. */
function mark() {
  const n = el(reduced ? 'img' : 'video', 'mark'); if (reduced) { n.src = 'images/symbol.webp'; n.alt = ''; return n; }
  n.src = 'images/symbol.mp4'; n.muted = n.loop = n.playsInline = true; n.setAttribute('aria-hidden', 'true'); n.play().catch(() => {}); return n;
}
function panel({ kicker, title, text, body = [], actions, won }) {
  const box = $('panel-body'); box.replaceChildren(); $('panel').scrollTop = 0; if (won) box.append(mark());
  if (kicker) box.append(el('p', 'kicker', kicker));
  const h = el('h2', '', title); h.id = 'panel-title'; box.append(h); if (text) box.append(el('p', 'lead', text)); box.append(...body);
  const row = el('div', 'actions');
  actions.forEach(([label, go], i) => { const b = el('button', i ? 'haunt btn quiet' : 'haunt btn', label); b.type = 'button'; b.addEventListener('click', go); row.append(b); });
  if (actions.length) box.append(row); show('panel'); row.firstChild?.focus({ preventScroll: true });
}
const list = items => { const ul = el('ul', 'how'); ul.append(...items.map(t => el('li', '', t))); return ul; };
function sheet(rows) { const dl = el('dl', 'sheet'); for (const [k, v] of rows) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.append(d); } return dl; }

function isOpen(i) { const s = STAGES[i]; return s.place === 0 || op.openAll || op.cleared.includes(s.id) || op.cleared.includes(STAGES[i - 1].id); }
/** A card in Mirror Match's style: a figure or scene under light, the name across the foot. */
function card({ id, kind, name, state, accent, open = true, art, focus, figure: figures }, go) {
  const b = el('button', `card${open ? '' : ' locked'}`), box = el('span', 'card-text'); b.type = 'button'; b.id = id; b.style.setProperty('--accent', accent);
  if (art) { const img = el('img'); img.src = `images/${art}.webp`; img.alt = ''; img.draggable = false; img.style.objectPosition = focus; b.append(img); } else { const n = el('canvas'); n.figures = figures; b.append(n); }
  box.append(el('span', 'card-mode', kind), el('span', 'card-name', name), el('span', 'card-state', state)); b.append(box); b.disabled = !open; b.addEventListener('click', () => { sound.play('good'); go(); }); return b;
}
/** Moves the figures on the cards. */
function pose(now) {
  for (const n of document.querySelectorAll('#deck canvas, #sets canvas')) {
    const d = Math.min(devicePixelRatio || 1, 2), w = n.clientWidth, h = n.clientHeight; if (!w) continue; if (n.width !== Math.round(w * d) || n.height !== Math.round(h * d)) { n.width = Math.round(w * d); n.height = Math.round(h * d); } const k = n.getContext('2d'); k.setTransform(d, 0, 0, d, 0, 0); k.clearRect(0, 0, w, h);
    const wide = w > h * 1.3, size = wide ? h / 215 : Math.min(h * 0.72 / 250, w / 190), y = wide ? h * 1.16 : h * 0.8, still = reduced || n.parentNode.disabled;
    for (const [name, frame, at = 0.47, big = 1] of n.figures) { const run = name.endsWith('_run'); figure(k, name, frame === undefined || run ? (still ? 2 : loop(name, now / 1000, run ? 13 : 9)) : frame, wide ? w * (0.5 + at * 0.6) : w * at, y, size * big); }
  }
}
/** The front of the arcade: one card per mode. */
function modes(fresh) {
  mode = stage = run = def = null; ptr.clear(); fx.clear(); theme(null); sound.playSong('menu');
  $('sets').replaceChildren(...MODES.map(m => { const n = m.stages.filter(s => op.cleared.includes(s.id)).length; return card({ id: `mode-${m.id}`, kind: m.kind, name: m.name, state: n ? `${n} of ${m.stages.length} stages cleared` : m.text, accent: m.accent, art: m.art, focus: m.focus, figure: m.figure }, () => { mode = m; select(true); }); }));
  show('modes'); if (fresh) $('sets').firstChild.focus({ preventScroll: true });
}
function select(fresh) {
  stage = run = def = null; ptr.clear(); fx.clear(); theme(null); sound.playSong('menu'); mode ||= MODES[0]; $('mode-title').textContent = mode.name; const deck = $('deck'); deck.style.setProperty('--n', mode.stages.length > 5 ? Math.ceil(mode.stages.length / 2) : mode.stages.length); deck.classList.toggle('two', mode.stages.length > 5); need(mode.stages.flatMap(s => s.figure.map(f => f[0])));
  deck.replaceChildren(...mode.stages.map(s => {
    const i = STAGES.indexOf(s), open = isOpen(i), done = op.cleared.includes(s.id), was = STAGES[i - 1];
    const state = !open ? was.endless ? `Pass wave ${was.goal} of ${was.name} to open` : `Clear ${was.name} to open` : op.best[s.id] ? s.endless ? `Best wave ${op.level[s.id] || 1}, score ${op.best[s.id].toLocaleString()}` : `${done ? 'Cleared. ' : ''}Best ${op.best[s.id].toLocaleString()}` : 'Ready';
    return card({ id: `stage-${s.id}`, kind: s.mode, name: s.name, state, accent: s.accent, open, figure: s.figure }, () => brief(i));
  }));
  $('open-all').checked = op.openAll; show('select');
  const at = mode.stages.find(s => isOpen(STAGES.indexOf(s)) && !op.cleared.includes(s.id)) || mode.stages[0]; if (fresh) $(`stage-${at.id}`).focus({ preventScroll: true });
}
/** Newer moves that only some stages use, so the others need not load them. */
const LATER = /^([wx]_(run|jump|coil|land|dive|low|block|back|down|gone)|t_(air|low|upper|grenade|hop|block|down))$/;
function brief(i) {
  const s = STAGES[i]; def = s; mode = s.set; stage = null; theme(s); sound.playSong(s.song || s.id); if (s.need) need(Object.keys(ATLAS).filter(n => s.need.includes(n[0]) && (!LATER.test(n) || s.id.startsWith(/^[wx]/.test(n) ? 'ghost' : 'deck') || s.id === 'deck-widow')));
  const actions = [['Start', () => begin(i, false)]];
  if (op.cleared.includes(s.id) && !s.endless && s.goal > 1 && s.loops !== false) actions.push(['Endless run', () => begin(i, true)]);
  actions.push(['Back', () => select(true)]);
  panel({ kicker: s.mode, title: s.name, text: s.brief, body: [list(s.how)], actions });
}

/* ---------- A run ---------- */
function begin(i, endless) {
  def = STAGES[i]; mode = def.set; field.fit(canvas); fx.clear(); ptr.clear(); ptr.pads = []; theme(def); sound.playSong(def.song || def.id);
  ptr.x = field.W / 2; ptr.y = field.H * 0.8;
  run = { i, endless: endless || !!def.endless, opened: 0, health: 100, score: 0, level: 1, over: false, cool: { q: 0, e: 0, r: 0, g: 0, t: 0 }, outro: 0, first: op.best[def.id] || 0 };
  Object.assign(g, { accent: def.accent }); stage = new def.Play(g, def); ptr.lift = stage.lift || 0; g.refresh();
  $('best').textContent = (op.best[def.id] || 0).toLocaleString(); hudCache = {};
  show('play'); hud(); canvas.focus({ preventScroll: true }); banner(def.goal > 1 ? `${def.unit} 1` : def.name);
}
function banner(text) { fx.say(field.W / 2, field.H * 0.3, text, '#fff', 46); }

// What a stage may ask of the game.
const g = {
  ptr, fx, accent: '#fff', play: sound.play,
  get level() { return run.level; }, get health() { return run.health; }, get over() { return run.over; },
  /** Read the stage's powers again, after it gains one. */
  refresh() { hudCache = {}; $('powers').classList.toggle('many', Object.keys((stage || {}).abilities || {}).length > 3); for (const k of SLOTS) { const a = (stage || {}).abilities?.[k]; $(`power-${k}`).hidden = !a; if (a) { $(`name-${k}`).textContent = a.name; $(`note-${k}`).textContent = a.note || ''; } } },
  /** Stop to explain something new. */
  tell(title, body, kicker = 'New ability', go = 'Carry on', won = false) { ptr.clear(); panel({ kicker, title, text: body, won, actions: [[go, resume]] }); },
  /** Offer a few upgrades. `items` are { name, text, take() }. */
  choose(kicker, title, items, done) {
    ptr.clear(); const grid = el('div', 'shop'); shopDone = () => {}; const pickOne = it => { shopDone = null; it.take(); sound.play('level'); ptr.clear(); show('play'); canvas.focus({ preventScroll: true }); done(); };
    for (const it of items) { const b = el('button', 'haunt offer'); b.type = 'button'; b.append(el('strong', '', it.name), el('span', '', it.text)); b.addEventListener('click', () => pickOne(it)); grid.append(b); }
    panel({ kicker, title, body: [grid], actions: [] }); grid.firstChild.focus({ preventScroll: true });
  },
  save(key, value) { save.keep(op, key, value); }, load(key) { return op.kept?.[key]; },
  add(n, x, y) { run.score += n; if (x !== undefined) fx.say(x, y, `+${Math.round(n)}`, '#fff', 20); },
  heal(n) { run.health = clamp(run.health + n, 0, 100); },
  drain(n) { if (run.over) return; run.health -= n; if (run.health <= 0) g.lose(); },
  hurt(n, x, y) {
    if (run.over) return; run.health -= n; sound.play('hurt'); fx.jolt(12); fx.blink('#ff2038', 0.3); fx.burst(x, y, '#ff5a60', 26, 320); fx.say(x, y - 30, `−${n}`, '#ff8a80', 26);
    if (run.health <= 0 && !stage.down?.()) g.lose();
  },
  lose() { if (run.over) return; run.health = Math.max(0, run.health); end(false); },
  /** Returns true if the stage should set up its next level. */
  levelUp(text) {
    if (run.over) return false; g.add(500 * run.level);
    if (!run.endless && run.level >= def.goal) { end(true); return false; }
    // An endless stage counts as cleared once its goal is passed, and simply carries on.
    if (def.endless) {
      if (run.level === def.goal && !op.cleared.includes(def.id)) { save.clear(op, def.id); run.opened = run.level; sound.play('win'); fx.stamp(field.W / 2, field.H * 0.5, 7); }
      save.record(op, def.id, Math.round(run.score), run.level + 1);
    }
    run.level++; sound.play('level'); banner(`${text}. ${def.unit} ${run.level}`); return true;
  },
  shop(purse, items, done) {
    shopDone = () => { shopDone = null; ptr.clear(); show('play'); done(); };
    const grid = el('div', 'shop'), money = el('p', 'purse'), buttons = items.map(it => {
      const b = el('button', 'haunt offer'); b.type = 'button'; const price = el('span', 'price'); b.append(el('strong', '', it.name), el('span', '', it.text), price);
      b.refresh = () => { const max = !it.ok(); price.textContent = max ? 'Full' : `${it.cost()} tokens`; b.disabled = !it.can(); };
      b.addEventListener('click', () => { if (!it.can()) return; it.take(); sound.play('good'); refresh(); hud(); }); grid.append(b); return b;
    });
    const refresh = () => { money.textContent = purse(); buttons.forEach(b => b.refresh()); }; refresh();
    const fresh = run.opened === run.level - 1, nextUp = STAGES[run.i + 1], actions = [[`Start wave ${run.level}`, () => shopDone()]];
    if (fresh) actions.push([`Go to ${nextUp.name}`, () => { shopDone = null; brief(run.i + 1); }]);
    panel({ kicker: `Wave ${run.level - 1} clear`, title: 'Armory', text: fresh ? `${nextUp.name} is open. Your run can carry on, or you can go there now.` : '', body: [money, grid], actions });
  },
};
function end(won) {
  run.over = true; run.won = won; run.outro = 1.3; sound.play(won ? 'win' : 'lose'); ptr.clear();
  if (won) { fx.blink('#fff', 0.4); fx.stamp(field.W / 2, field.H * 0.5, 7); banner('Stage clear'); } else { fx.jolt(20); banner(def.lost); }
}
function rank() { const v = stage.grade ? stage.grade() : run.health / 100; return v >= 0.85 ? 'S' : v >= 0.6 ? 'A' : v >= 0.3 ? 'B' : 'C'; }
function result() {
  const { won, i } = run, s = def, score = Math.round(run.score), old = run.first, best = save.record(op, s.id, score, run.level) || score > old, again = () => begin(i, run.endless);
  const rows = [['Score', `${score.toLocaleString()}${best ? ' (new best)' : ''}`]]; if (s.goal > 1) rows.push([`${s.unit} reached`, String(run.level)]); if (s.endless) rows.push(['Best wave', String(op.level[s.id])]); if (won) { rows.push(['Rank', rank()]); save.clear(op, s.id); }
  stage = null;
  if (won && s === s.set.stages.at(-1)) return ending(s.set, rows);
  if (won) { const n = STAGES[i + 1]; return panel({ kicker: s.name, won, title: 'Stage clear', text: `${n.name} is open.`, body: [sheet(rows)], actions: [[`Go to ${n.name}`, () => brief(i + 1)], ['Play again', again], ['All stages', () => select(true)]] }); }
  panel({ kicker: s.name, title: s.lost, body: [sheet(rows)], actions: [['Try again', again], ...(s.endless && op.cleared.includes(s.id) && s !== s.set.stages.at(-1) ? [[`Go to ${STAGES[i + 1].name}`, () => brief(i + 1)]] : []), ['All stages', () => select(true)]] });
}
function ending(m, rows) {
  sound.playSong('menu');
  panel({ kicker: 'Every stage cleared', won: true, title: m.id === 'breach' ? 'System compromised' : `${m.name} complete`, text: m.end, body: [sheet([...rows.filter(r => !r[0].endsWith(' reached')), [`Best ${m.name} total`, m.stages.reduce((n, s) => n + (op.best[s.id] || 0), 0).toLocaleString()]])],
    actions: [['All modes', () => modes(true)], ['All stages', () => select(true)], ['Play it again', () => brief(STAGES.indexOf(m.stages.at(-1)))]] });
}
/** The menu: over the game, or over a choice in the middle of a run. */
let under = 'play';
function pause() {
  if (screen !== 'play' && screen !== 'panel' || !stage || !run || run.over) return; ptr.clear(); under = screen;
  $('menu-stage').textContent = def.name; $('menu-stages').textContent = `All ${mode.name} stages`; $('menu-how').replaceChildren(...def.how.map(t => el('li', '', t))); $('menu').scrollTop = 0; show('menu'); $('menu-resume').focus({ preventScroll: true });
}
function unpause() { if (under === 'play') return resume(); show('panel'); $('panel-body').querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); }
/** Out of a run from the menu, keeping what it earned. */
function leave(go) { if (run && stage) save.record(op, def.id, Math.round(run.score), run.level); shopDone = null; go?.(); }
function resume() { ptr.clear(); show('play'); canvas.focus({ preventScroll: true }); }
const SLOTS = ['q', 'e', 'r', 'g', 't'];
function power(k) {
  if (screen !== 'play' || run.over || run.cool[k] > 0) return; const a = stage.abilities[k]; if (!a) return;
  if ((a.charge !== undefined && a.charge < 1) || a.use() === false) return sound.play('bad'); run.cool[k] = a.cooldown;
}

/* ---------- Heads-up display: touches the page only when something changed ---------- */
let hudCache = {};
function put(id, v, set) { if (hudCache[id] !== v) { hudCache[id] = v; set($(id), v); } }
const text = (n, v) => { n.textContent = v; };
function hud() {
  if (!stage) return; const s = stage.status(), m = stage.meter ? stage.meter() : { label: 'Firewall', value: run.health / 100 }, v = clamp(m.value, 0, 1);
  put('level', def.goal === 1 ? s.level : `${s.level} ${run.level}${run.endless && (!def.endless || run.level > def.goal || op.cleared.includes(def.id)) ? '' : ` of ${def.goal}`}`, text); put('goal', [s.goal, s.extra].filter(Boolean).join(', '), text);
  put('score', Math.round(run.score).toLocaleString(), text); put('meter-name', m.label, text);
  put('meter', Math.round(v * 200) / 2, (n, x) => { n.style.width = `${x}%`; n.classList.toggle('low', x < 30); });
  put('key', s.key ? s.key.join('') + s.found : '', n => { n.hidden = !s.key; n.replaceChildren(...(s.key || []).map((k, i) => el('span', i < s.found ? 'got' : i === s.found ? 'now' : '', k))); });
  for (const k of SLOTS) { const a = stage.abilities[k]; if (a) put(`power-${k}`, Math.ceil((a.charge === undefined ? run.cool[k] / a.cooldown : 1 - a.charge) * 50), (n, x) => { n.style.setProperty('--wait', `${x * 2}%`); n.classList.toggle('ready', !x); }); }
}

/* ---------- Loop ---------- */
function step(dt) {
  if (screen === 'play') {
    ptr.move(dt);
    if (!run.over) { stage.update(dt); for (const k of SLOTS) run.cool[k] = Math.max(0, run.cool[k] - dt); }
    else if ((run.outro -= dt) <= 0) { result(); return; }
    ptr.tapped = false; ptr.fresh.clear(); if (screen === 'play') hud();
  }
  fx.update(dt);
}
function draw() {
  c.clearRect(0, 0, field.W, field.H); if (!stage) return; c.save();
  if (fx.shake) c.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  stage.draw(c); fx.draw(c); c.restore();
  if (fx.flash > 0) { c.globalAlpha = fx.flash; c.fillStyle = fx.flashColour; c.fillRect(0, 0, field.W, field.H); c.globalAlpha = 1; }
}
let then = performance.now(), posed = 0;
function frame(now) { const dt = Math.min(0.04, (now - then) / 1000); then = now; if (screen !== 'menu' && (screen !== 'panel' || !stage)) rain.update(dt); if (!window.arcade.manual) step(dt); draw(); if ((screen === 'select' || screen === 'modes') && now - posed > 66) { posed = now; pose(now); } requestAnimationFrame(frame); }

/* ---------- Controls ---------- */
const TAKEN = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (screen === 'play') {
    if (TAKEN.has(e.code)) e.preventDefault(); if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') pause(); else if (e.code === 'KeyQ') power('q'); else if (e.code === 'KeyE') power('e'); else if (e.code === 'KeyR') power('r'); else if (e.code === 'KeyG') power('g'); else if (e.code === 'KeyT') power('t'); else ptr.key(e.code, true);
  } else if (e.code === 'Escape' && !e.repeat && screen === 'menu') unpause();
  else if (e.code === 'KeyP' && !e.repeat && screen === 'menu') unpause();
  else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && screen === 'panel') { if (stage && !run.over) pause(); else if (e.code === 'Escape') select(true); }
  else if (screen === 'select' && e.code === 'Escape') modes(true);
  else if ((screen === 'select' || screen === 'modes') && /^Digit[1-9]$/.test(e.code)) $(screen === 'select' ? 'deck' : 'sets').children[e.code[5] - 1]?.click();
});
addEventListener('keyup', e => ptr.key(e.code, false));
addEventListener('blur', () => ptr.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('pointerdown', sound.wake, true); addEventListener('keydown', sound.wake, true);
let sized = 0;
addEventListener('resize', () => { field.fit(canvas); cancelAnimationFrame(sized); sized = requestAnimationFrame(() => rain.fit()); });
for (const k of SLOTS) $(`power-${k}`).addEventListener('pointerdown', e => { e.preventDefault(); power(k); });
for (const id of ['pause', 'panel-menu']) $(id).addEventListener('click', pause);
$('menu-resume').addEventListener('click', unpause); $('menu-restart').addEventListener('click', () => leave(() => begin(run.i, run.endless)));
$('menu-stages').addEventListener('click', () => leave(() => select(true))); $('menu-modes').addEventListener('click', () => leave(() => modes(true))); $('panel-modes').addEventListener('click', () => modes(true));
$('menu-games').addEventListener('click', () => { if (run && stage) save.record(op, def.id, Math.round(run.score), run.level); });
function mute(m) { sound.setMuted(m); for (const b of document.querySelectorAll('.sound')) { b.textContent = m ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!m)); } }
for (const b of document.querySelectorAll('.sound')) b.addEventListener('click', () => { save.setMuted(!save.muted()); mute(save.muted()); });
$('to-modes').addEventListener('click', () => modes(true));
$('open-all').addEventListener('change', e => { op.openAll = e.target.checked; save.commit(); select(); $('open-all').focus({ preventScroll: true }); });

if (reduced) document.body.classList.add('still');
// The games' front page is one folder up on the site. On claude.ai every page has an address of its own.
if (/claude|anthropic/.test(location.hostname)) for (const a of document.querySelectorAll('.home')) Object.assign(a, { href: '../', target: '_blank', rel: 'noopener' });
op = save.operator(save.last() || 'guest'); mute(save.muted()); field.fit(canvas); $('title-mark').append(mark()); modes();
// A handle for the play-test script in tests/.
window.arcade = { manual: false, step, hud, field, ptr, power, begin, stages: STAGES, get run() { return run; }, get stage() { return stage; }, get screen() { return screen; } };
requestAnimationFrame(frame);
