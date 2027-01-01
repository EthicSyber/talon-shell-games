// Screens and the match loop.
import { SKINS } from './skins.js';
import { FIGHTERS } from './moves.js';
import { Match } from './sim.js';
import { Cpu } from './cpu.js';
import { Renderer, ARENAS } from './render.js';
import * as assets from './assets.js';
import * as audio from './audio.js';
import * as input from './input.js';
import save, { commit } from './save.js';

const $ = (id) => document.getElementById(id);
const opt = save.options, pick = save.last;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const SUITS = [['Ice', '#35c8ff'], ['Ember', '#ff7a2e'], ['Crimson', '#ff1e3c'], ['Violet', '#a24bff'], ['Toxic', '#5dff3a'], ['Gold', '#ffc21a'], ['Ghost', '#ffffff']];
if (!SUITS.some(([, c]) => c === pick.suit)) pick.suit = SUITS[0][1]; // colours saved for the older suit
const LEVELS = ['Rookie', 'Easy', 'Normal', 'Hard', 'Expert', 'Master'];
const LADDER = {
  talon: [
    { char: 'talon', name: 'Shell//Clone', arena: 'vault', film: 'images/ready.mp4', line: 'Someone inside DED-HACK copied you. The copy is slow. Fix that problem first.' },
    { char: 'rat', name: 'Shadow RAT', arena: 'bridge', film: 'images/bridge.mp4', line: 'He has cut you off on the bridge. A former Widow agent with a remote-access grudge, and he starts with his fists.' },
    { char: 'red', name: 'Red Widow', arena: 'vault', line: 'She was like a sister to you, until you fought over where DED-HACK should go. She left and started Shadow Widow.' },
    { char: 'rat', name: 'Widow Rat', arena: 'roof', meter: 100, line: 'Full meter from the opening bell, every round.' },
    { char: 'red', name: 'Red Widow, ultimate form', arena: 'den', meter: 100, film: 'images/entrance.mp4', line: 'This is the weapon she was preparing: an ultimate hacking machine, built to infect every binary stream. She starts each round with a full meter.' },
  ],
  rat: [
    { char: 'rat', name: 'RAT//Clone', arena: 'vault', line: 'A copy of you with half your patience.' },
    { char: 'talon', name: 'Talon Shell', arena: 'roof', line: 'She leads DED-HACK, and she has seen you on the cameras.' },
    { char: 'red', name: 'Red Widow', arena: 'vault', line: 'She was DED-HACK once. Now she runs Shadow Widow, and cyber crime has skyrocketed since she started it.' },
    { char: 'talon', name: 'Zero Talon', arena: 'bridge', meter: 60, line: 'She brought the zero suit.' },
    { char: 'talon', name: 'Talon Shell, root access', arena: 'den', meter: 100, line: 'Full meter from the opening bell, every round.' },
  ],
  red: [
    { char: 'red', name: 'Widow//Clone', arena: 'vault', line: 'You left DED-HACK, started Shadow Widow and became Red Widow. Now there is a copy of you in the way of your ultimate weapon.' },
    { char: 'rat', name: 'Shadow RAT', arena: 'roof', line: 'He starts with his fists. The sword comes out later.' },
    { char: 'talon', name: 'Talon Shell', arena: 'bridge', line: 'She was like a sister to you. Then you disagreed over the direction of DED-HACK, and neither of you let it go.' },
    { char: 'rat', name: 'Widow Rat', arena: 'den', meter: 100, line: 'His suit against yours. He starts with a full meter.' },
    { char: 'talon', name: 'Talon Shell, root access', arena: 'den', meter: 100, line: 'Your arch-nemesis is all that stands between your weapon and the binary streams. She starts each round with a full meter.' },
  ],
};
const view = new Renderer($('stage'));
let match = null, mode = null, look = null, cpus = [null, null], paused = false, rung = 0, dummy = 'stand', run = 0, over = 0, acc = 0, lastT = 0;

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.data || {})) n.dataset[k] = v; n.append(...kids.filter((k) => k != null)); return n; };
const seg = (label, list, value, set) => { const box = el('div', { className: 'seg', role: 'group', ariaLabel: label }); for (const [v, text, color] of list) { const b = el('button', { type: 'button', textContent: color ? '' : text, ariaLabel: text, title: color ? text : '', ariaPressed: String(v === value) }); b.className = color ? 'dot haunt' : 'haunt'; if (color) { b.style.setProperty('--c', color); } b.onclick = () => { for (const x of box.children) x.ariaPressed = 'false'; b.ariaPressed = 'true'; audio.play('ui'); set(v); }; box.append(b); } return el('div', { className: 'set' }, el('span', { textContent: label }), box); };

// ---- screens

const ART = { server: 'images/title-server.webp', bridge: 'images/title-bridge.webp' };
function titleArt() { const src = ART[opt.art], pic = $('still'); pic.hidden = !src; $('art').hidden = !!src; if (src) { if (!pic.src.endsWith(src)) pic.src = src; } else pic.removeAttribute('src'); }
function show(name) {
  document.body.dataset.screen = name;
  for (const s of ['title', 'select', 'play']) $(s).hidden = s !== name;
  const art = $('art'); if (name === 'title') titleArt(); if (name === 'title' && !still.matches && !$('still').src) art.play().catch(() => {}); else art.pause();
  if (name !== 'play') { match = null; run++; input.setMode(false, false); audio.music('title'); }
  if (name === 'title') { const n = Math.max(0, ...Object.keys(FIGHTERS).map((k) => save.ladder[k] || 0)); $('ladder-note').textContent = n >= 5 ? 'Ladder cleared. Go again?' : n ? `Best run: ${n} of 5 beaten` : 'Five fights, each harder than the last'; }
}
$('menu').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; audio.play('ui'); if (b.dataset.mode) select(b.dataset.mode); else if (b.dataset.open === 'moves') moves(pick.p1); else options(); };
document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { audio.play('ui'); show(b.dataset.go); }; });

function card(id, side) {
  const f = FIGHTERS[id], cv = el('canvas', { width: 420, height: 440 });
  const b = el('button', { type: 'button', className: 'card haunt', ariaPressed: String(pick[side] === id), data: { char: id } }, cv, el('i'), el('b', { textContent: f.name }), el('span', { textContent: f.line }));
  b.onclick = () => { pick[side] = id; commit(); audio.play('ui'); for (const c of b.parentElement.children) c.ariaPressed = String(c === b); suitRow(); };
  assets.portrait(id, cv, side === 'p2' ? -1 : 1, id === 'talon' ? '' : pick.skins?.[side]);
  return b;
}
let suitRow = () => {};
function select(m) {
  mode = m; show('select');
  $('select-title').textContent = { arcade: 'Arcade: choose your fighter', cpu: 'Versus computer', duo: 'Two players', training: 'Training', watch: 'Watch a match' }[m];
  const names = { arcade: ['You'], cpu: ['You', 'Computer'], duo: ['Player 1', 'Player 2'], training: ['You', 'Opponent'], watch: ['Left', 'Right'] }[m];
  $('pick-2').hidden = m === 'arcade'; $('pick-1').parentElement.style.gridTemplateColumns = m === 'arcade' ? '1fr' : '';
  ['p1', 'p2'].forEach((s, i) => $(`pick-${i + 1}`).replaceChildren(el('h3', { textContent: names[i] || '' }), el('div', { className: 'cards' }, ...Object.keys(FIGHTERS).map((k) => card(k, s)))));
  const set = $('select-set'); set.replaceChildren();
  suitRow = () => {
    set.querySelectorAll('.suit').forEach((x) => x.remove()); pick.skins = { p1: '', p2: '', ...pick.skins };
    ['p1', 'p2'].slice(0, m === 'arcade' ? 1 : 2).forEach((s, i) => {
      const who = pick[s], only = m === 'arcade', add = (r) => { r.classList.add('suit'); set.append(r); };
      if (who === 'talon') { if (!i && m !== 'watch') add(seg('Zero suit light', SUITS.map(([n, c]) => [c, n, c]), pick.suit, (v) => { pick.suit = v; commit(); })); return; }
      add(seg(only ? 'Skin' : `${names[i]}: skin`, SKINS.map(([v, n]) => [v, n]), pick.skins[s], (v) => { pick.skins[s] = v; commit(); $(`pick-${i + 1}`).querySelector('.cards').replaceChildren(...Object.keys(FIGHTERS).map((k) => card(k, s))); }));
    });
  };
  if (m === 'arcade') set.append(seg('Difficulty', [[-1, 'Easy'], [0, 'Normal'], [1, 'Hard']], pick.hard ?? 0, (v) => { pick.hard = v; commit(); }));
  if (m === 'cpu' || m === 'watch') set.append(seg('Computer level', LEVELS.map((n, i) => [i + 1, n]), pick.level, (v) => { pick.level = v; commit(); }));
  if (m !== 'arcade') set.append(seg('Arena', ARENAS.map((a) => [a.id, a.name]), pick.arena, (v) => { pick.arena = v; commit(); }));
  suitRow();
  $('fight').focus({ preventScroll: true }); $('select').scrollTop = 0;
}
$('fight').onclick = () => { rung = 0; if (mode === 'arcade') versus(); else start({ p2: { char: pick.p2 }, arena: pick.arena, level: pick.level }); };

// ---- a match

function versus() {
  const foe = LADDER[pick.p1][rung];
  box('slim', `Fight ${rung + 1} of 5: ${foe.name}`, [foe.film && !still.matches ? el('video', { src: foe.film, autoplay: true, muted: true, loop: true, playsInline: true, className: 'film' }) : null, el('p', { textContent: foe.line })], [['Fight', () => start({ p2: foe, arena: foe.arena, level: rung + 1 + (pick.hard ?? 0), draw: foe.draw })], ['Leave the ladder', () => show('title')]]);
}

async function start(o) {
  const me = ++run, a = pick.p1, b = o.p2.char; audio.unlock(); audio.music('hold');
  show2play();
  const names = [FIGHTERS[a].name, o.p2.name || FIGHTERS[b].name];
  $('loading').hidden = false; $('load-name').textContent = `${names[0]} vs ${names[1]}`; $('load-line').textContent = 'Loading fighters';
  assets.setDetail(opt.detail); assets.setTint(mode !== 'watch' && [a, b].includes('talon') && pick.suit !== SUITS[0][1]); ['symbol', 'hourglass', 'katana', 'dagger'].forEach((n) => assets.picture(`images/${n}.webp`));
  const base = [[a, FIGHTERS[a].start], [b, FIGHTERS[b].start]];
  try { await assets.prepare(base, (p) => { if (me === run) $('load-bar').style.width = `${p * 100}%`; }); await document.fonts?.load('700 30px "Barlow Condensed"'); }
  catch (err) { if (me !== run) return; $('loading').hidden = true; show('title'); box('slim', 'The fighters did not load', [el('p', { textContent: 'Check the connection and try again.' })], [['Try again', () => start(o)], ['Back to the menu', () => {}]]); return; }
  if (me !== run) return;
  $('loading').hidden = true;
  assets.fetchAll([...new Set([a, b])]);
  const same = a === b;
  look = [{ name: names[0], suit: pick.suit }, { name: names[1], clone: same ? (b === 'talon' ? '#9a5cff' : '#3fb6ff') : null, bar: same ? '#a77bff' : null, suit: same ? null : SUITS[0][1] }];
  const skins = [a === 'talon' ? '' : pick.skins?.p1 || '', b === 'talon' || mode === 'arcade' ? '' : pick.skins?.p2 || ''];
  if (same && a !== 'talon') { if (skins[0] === skins[1]) skins[1] = skins[0] === 'ghost' ? 'dark' : 'ghost'; look[1].clone = null; } // two of one fighter never look alike
  look.forEach((l, i) => { l.skin = skins[i]; });
  if (mode === 'watch') look[0].suit = SUITS[0][1];
  view.reset(); view.calm = opt.calm || still.matches; view.arena(o.arena);
  match = new Match({
    seed: (Math.random() * 1e9) | 0, training: mode === 'training', time: mode === 'training' ? 0 : 60, pickups: opt.pickups && mode !== 'training',
    players: [{ char: a }, { char: b, meter: o.p2.meter }], ready: assets.downloaded,
  });
  cpus = [mode === 'watch' ? new Cpu(0, o.level, 11) : null, mode === 'duo' ? null : new Cpu(1, mode === 'training' ? 3 : o.level, (Math.random() * 1e6) | 0)];
  match.setup = o; over = 0; paused = false; acc = 0; lastT = 0; input.setMode(mode === 'duo', true);
  $('coach').hidden = mode !== 'training'; if (mode === 'training') coach();
  $('pad').hidden = !touch.matches || mode === 'watch' || mode === 'duo'; $('play').classList.toggle('touch', !$('pad').hidden);
  size(); audio.music('fight'); audio.play('round'); $('stage').focus({ preventScroll: true });
}
function show2play() { document.body.dataset.screen = 'play'; $('title').hidden = $('select').hidden = true; $('play').hidden = false; $('art').pause(); }

function coach() {
  const c = $('coach'), note = el('span', { textContent: 'Hit the opponent to see damage.' }); note.id = 'coach-note';
  c.replaceChildren(note, ...[['stand', 'Stand'], ['crouch', 'Crouch'], ['jump', 'Jump'], ['block', 'Block'], ['low', 'Block low'], ['fight', 'Fight back']].map(([v, t]) => { const b = el('button', { type: 'button', textContent: t, className: 'quiet haunt', ariaPressed: String(dummy === v) }); b.onclick = () => { dummy = v; coach(); $('stage').focus(); }; return b; }));
}

function inputs() {
  const r = input.read(); if (r.start) pause();
  for (const i of [0, 1]) if (cpus[i]) {
    if (mode === 'training' && dummy !== 'fight') r[i] = dummy === 'stand' ? {} : dummy === 'crouch' ? { down: true } : dummy === 'jump' ? { up: match.tick % 100 < 4 } : { [match.f[i].dir > 0 ? 'left' : 'right']: true, slow: true, down: dummy === 'low' };
    else { r[i] = cpus[i].think(match); const o = match.setup, f = match.f[i]; if (o.draw && i && match.phase === 'fight' && match.pt > 20 && match.pt < 60 && f.form === 'unarmed' && f.state === 'idle') r[i] = { move: 'draw' }; }
  }
  return r;
}

const SOUND = { block: 'block', perfect: 'perfect', crush: 'crush', port: 'port', form: 'form', super: 'super', pickup: 'pickup', deny: 'deny', fight: 'go', ko: 'ko', round: 'round', clash: 'crush', escape: 'super', heal: 'pickup', slam: 'heavy', thud: 'block', boom: 'boom', beep: 'beep', stick: 'block' };
function hear(events) {
  for (const e of events) {
    if (SOUND[e.type]) audio.play(SOUND[e.type]); else if (e.type === 'hit') audio.play(e.heavy ? 'heavy' : 'hit');
    else if (e.type === 'shot') audio.play({ binary: 'bolt', dagger: 'swing', katana: 'swing', grenade: 'swing', charge: 'swing', bolt: 'bolt', ring: 'bolt' }[e.kind] || 'blast'); else if (e.type === 'move') audio.play(e.move.beam ? 'beam' : e.move.wins.length ? 'swing' : '');
    if (e.type === 'round') view.reset();
    if (e.type === 'hit' && e.by === 0 && mode === 'training') $('coach-note').textContent = `${e.move.name}: ${e.d.toFixed(1)} damage${e.combo > 1 ? `, ${e.combo} hits for ${Math.round(match.f[0].comboDmg)}` : ''}`;
    if (e.type === 'over') over = 40;
  }
}

function frame(t) {
  requestAnimationFrame(frame);
  if (!match || $('play').hidden) return;
  const dt = Math.min(0.1, lastT ? (t - lastT) / 1000 : 0); lastT = t;
  if (!paused) {
    acc += dt;
    for (let n = 0; acc >= 1 / 60 && n < 6; n++) { acc -= 1 / 60; const ev = match.step(inputs()); if (!match) return; hear(ev); view.events(ev, match); view.tick(match); if (over && --over === 0) { finish(); return; } }
    if (acc > 0.1) acc = 0;
    if (view.t % 10 === 0) assets.hold(forms());
  }
  view.draw(match, look);
}
/** Forms to keep unpacked: what each fighter wears, and what they are changing into or close to. */
function forms() {
  const out = [];
  for (const f of match.f) { out.push([f.char, f.form]); if (f.move?.to) out.push([f.char, f.move.to]); const near = f.F.drain ? (f.meter < 25 ? f.F.back : null) : f.char === 'talon' ? (f.meter > 44 ? 'zero' : null) : f.meter > 92 ? 'widow' : null; if (near) out.push([f.char, near]); }
  return out;
}

function finish() {
  const m = match, won = m.result === 0, st = m.stats[0]; input.setMode(false, false);
  const facts = el('div', { className: 'facts' }, ...[[`${m.wins[0]}–${m.wins[1]}`, 'rounds'], [st.best, 'best combo'], [Math.round(st.dmg), 'damage dealt'], [st.perfect, 'perfect blocks']].map(([v, l]) => el('div', {}, el('b', { textContent: v }), l)));
  const again = () => start(m.setup), home = ['Main menu', () => show('title')];
  if (mode === 'arcade') {
    if (won) {
      save.ladder[pick.p1] = Math.max(save.ladder[pick.p1] || 0, rung + 1); commit(); rung++;
      if (rung >= 5) return box('slim', 'Ladder cleared', [el('p', { textContent: { talon: 'DED-HACK answers to Talon Shell again.', rat: 'DED-HACK has a new shadow at the top.', red: 'The ultimate hacking machine is awake, and every binary stream carries the mark of Shadow Widow.' }[pick.p1] }), facts], [['Main menu', () => show('title')], ['Choose another fighter', () => select('arcade')]]);
      return box('slim', `${m.setup.p2.name} is down`, [facts], [['Next fight', versus], home]);
    }
    return box('slim', 'You were hacked', [el('p', { textContent: `${m.setup.p2.name} takes it. You keep your place on the ladder.` }), facts], [['Try again', again], ['Move list', () => moves(pick.p1, () => finish2(again))], home]);
  }
  const w = look[m.result].name; box('slim', mode === 'duo' ? `Player ${m.result + 1} wins` : `${w} wins`, [mode === 'watch' ? null : facts], [['Rematch', again], ['Change fighters', () => select(mode)], home]);
}
const finish2 = (again) => box('slim', 'Ready?', [], [['Try again', again], ['Main menu', () => show('title')]]);

// ---- panels

function calmUi() { document.body.classList.toggle('calm', !!opt.calm); }
calmUi();

// The front page with all the games: one folder up on a site, its own page on claude.ai.
const GAMES = /claude|anthropic/.test(location.hostname) ? { href: '../', target: '_blank', rel: 'noopener' } : { href: '../' };
for (const a of document.querySelectorAll('.to-games')) Object.assign(a, GAMES);

function box(cls, title, body, buttons, onClose) {
  const d = $('box'); d.className = cls; let acted = false; if (d.open) d.close();
  const stack = el('div', { className: 'stack' }, ...buttons.map(([t, fn], i) => { const b = el('button', { type: 'button', className: i ? 'quiet haunt' : 'main haunt', textContent: t }); b.onclick = () => { acted = true; audio.play('ui'); d.onclose = null; d.close(); fn(); }; return b; }));
  if (buttons.some(([t]) => t === 'Main menu')) stack.append(el('a', { className: 'quiet haunt', textContent: 'All games', ...GAMES }));
  d.replaceChildren(el('header', {}, el('h2', { textContent: title })), ...body.filter(Boolean), stack);
  // A dialog's close event arrives late: if the dialog is open again by then, the event belongs to the box before this one.
  d.onclose = () => { if (d.open || acted) return; d.onclose = null; (onClose || buttons.at(-1)[1])(); };
  d.showModal(); return d;
}
function panel(title, body, onClose) { const d = box('', title, body, [['Close', onClose || (() => {})]], onClose); const b = d.querySelector('.stack button'); b.className = 'quiet haunt'; d.scrollTop = 0; return d; }

function pause() {
  if (!match || paused || over || match.phase === 'over' || $('box').open) return; paused = true; audio.hush(true);
  const go = () => { paused = false; lastT = 0; audio.hush(false); input.setMode(mode === 'duo', true); $('stage').focus({ preventScroll: true }); };
  const menu = () => box('slim', 'Paused', [], [['Keep fighting', go], ['Move list', () => moves(match.f[0].char, menu, match.f[0].form)], ['Options', () => options(menu)], ['Restart', () => start(match.setup)], ['Main menu', () => show('title')]], go);
  input.setMode(mode === 'duo', false); menu();
}
$('pause').onclick = pause;
addEventListener('keydown', (e) => { if (e.code === 'Escape' && match && !paused && !$('box').open) { e.preventDefault(); pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.hush(true); if (match && mode !== 'watch') pause(); } else if (!paused) audio.hush(false); });

const DIR = { 6: '→', 4: '←', 8: '↑', 2: '↓', 3: '↘' };
function keysFor(cmd, k) { const b = cmd.at(-1).toLowerCase(), d = cmd.slice(0, -1); return [...(d === '236' ? ['↓', '→'] : d ? [DIR[d]] : []), k[b]].map((t) => el('kbd', { textContent: t })); }
function moves(char, back, form) {
  const f = FIGHTERS[char], k = input.KEYS[mode === 'duo' && match ? 'left' : 'solo'], list = el('div', { className: 'moves' }), tabs = el('div', { className: 'tabs' }); form ||= f.start;
  const fill = (id) => {
    const F = f.forms[id]; list.replaceChildren();
    const row = (keys, name, m, extra) => { const t = [extra, m.cost && !m.keep ? `${m.cost} hack` : m.keep ? 'full hack' : '', m.gb ? 'breaks guard' : '', m.air ? 'block it standing' : '', m.lo ? 'block it crouching' : '', m.up ? 'reaches jumpers' : '', m.kd && !m.sup ? 'knocks down' : '', m.port != null ? 'teleport' : '', m.beam ? 'laser' : m.shot?.kind === 'charge' ? 'sticks, goes off after 2 seconds or when pressed again' : m.shot ? 'ranged' : '', m.steal ? 'steals hack, locks specials' : '', m.heal ? 'restores shell' : ''].filter(Boolean).join(', '); list.append(el('div', {}, el('span', {}, ...keys), el('div', {}, el('b', { textContent: name }), el('small', { textContent: t || `${m.d} damage` })))); };
    for (const b of ['P', 'K', 'L']) { // the longest string on one button
      let m = F.moves[F.cmd[b]], n = 1; const names = [m.name]; while (m.chain?.[b] && n < 5) { m = F.moves[m.chain[b]]; names.push(m.name); n++; }
      if (n > 1) row(Array.from({ length: n }, () => el('kbd', { textContent: k[b.toLowerCase()] })), names.at(-1), m, `${n}-hit string`);
    }
    row(['p', 'k', 'l'].map((b) => el('kbd', { textContent: k[b] })), `In the air: ${F.moves[F.cmd.air].name}`, F.moves[F.cmd.air]);
    for (const [cmd, id2] of Object.entries(F.cmd)) if (cmd !== 'air' && !(cmd.startsWith('236') && Object.entries(F.cmd).some(([c, i]) => i === id2 && !c.startsWith('236')))) row(keysFor(cmd, k), F.moves[id2].name, F.moves[id2]);
  };
  const paint = () => { tabs.replaceChildren(...Object.keys(FIGHTERS).map((c) => { const b = el('button', { type: 'button', textContent: FIGHTERS[c].name, className: 'quiet haunt', ariaPressed: String(c === char) }); b.onclick = () => moves(c, back); return b; }), ...Object.entries(f.forms).map(([id, F]) => { const b = el('button', { type: 'button', textContent: F.name, className: 'quiet haunt', ariaPressed: String(id === form) }); b.onclick = () => { form = id; paint(); }; return b; })); fill(form); };
  paint();
  const rules = el('dl', { className: 'rules' }, ...[['Move', `${k.dir}. Tap a direction twice to dash; a back dash slips through attacks.`], ['Jump', 'Press up, with toward or away to steer. Any attack button strikes in the air. Up together with a button is an up move instead.'], ['Crouch', 'Hold down. Shots and lasers that fly high pass over you.'], ['Block', 'Hold away. Low attacks must be blocked crouching, attacks from the air standing. Blocking drains your shell, the thin white bar, and an empty shell breaks.'], ['Perfect block', 'Tap away just as the hit lands. It costs nothing and earns hack.'], ['Break out', `While being hit, ↓ + ${k.h} spends 50 hack to escape. Once a round.`]].map(([t, d]) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: d }))));
  panel('Move list', [el('p', { textContent: '→ means toward the opponent and ← means away. Any hit that lands can be cancelled into a special.' }), rules, tabs, list], back);
}

function options(back) {
  const row = (label, list, key, after) => { const r = seg(label, list, opt[key], (v) => { opt[key] = v; commit(); after?.(); }); return el('div', { className: 'opt' }, el('span', { textContent: label }), r.lastChild); }, yes = [[true, 'On'], [false, 'Off']];
  const snd = () => { audio.unlock(); audio.settings({ sound: opt.sound, music: opt.music }); };
  panel('Options', [row('Sound effects', yes, 'sound', snd), row('Music', yes, 'music', snd), row('Power-ups in fights', yes, 'pickups'), row('Calm effects (less shake and flash)', yes, 'calm', () => { view.calm = opt.calm || still.matches; calmUi(); }), row('Title picture', [['moving', 'Talon Shell'], ['server', 'Server room'], ['bridge', 'The bridge']], 'art', () => { if (document.body.dataset.screen === 'title') show('title'); }), row('Fighter detail', [['auto', 'Auto'], ['high', 'Full'], ['light', 'Light']], 'detail'),
    el('div', { className: 'opt' }, el('span', { textContent: 'Two-player keys' }), el('small', { textContent: 'Left: WASD, F G H to attack, T hack, R form, Y ultimate. Right: arrows, K L ; to attack, O hack, I form, P ultimate (or the number pad).' }))], back);
}

// ---- touch pad

$('keys').append(...[['u', 'Form'], ['h', 'Hack'], ['o', 'Ult'], ['p', 'Punch'], ['k', 'Kick'], ['l', 'Arm']].map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, tabIndex: -1, data: { k } }); b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); input.press(k, true); }; b.onpointerup = b.onpointercancel = () => { b.classList.remove('on'); input.press(k, false); }; return b; }));
{
  const st = $('stick'), nub = st.firstElementChild, dirs = ['left', 'right', 'up', 'down']; let held = {};
  const set = (e) => { const r = st.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R, l = Math.hypot(x, y) || 1, s = Math.min(1, l) / l; nub.style.translate = `${x * s * R * 0.6}px ${y * s * R * 0.6}px`; const now = { left: x < -0.3, right: x > 0.3, up: y < -0.42, down: y > 0.42 }; for (const d of dirs) if (!!held[d] !== now[d]) input.press(d, now[d]); held = now; };
  st.onpointerdown = (e) => { e.preventDefault(); st.setPointerCapture(e.pointerId); set(e); }; st.onpointermove = (e) => { if (st.hasPointerCapture(e.pointerId)) set(e); };
  st.onpointerup = st.onpointercancel = () => { nub.style.translate = ''; for (const d of dirs) input.press(d, false); held = {}; };
}

function size() { const r = $('play').getBoundingClientRect(), up = $('play').classList.contains('touch') && r.height > r.width; view.resize(r.width, up ? r.height - 320 : r.height); }
addEventListener('resize', () => { if (match) size(); });
addEventListener('pointerdown', () => { audio.unlock(); if (!match) audio.music('title'); }, { once: true });
addEventListener('keydown', () => { audio.unlock(); if (!match) audio.music('title'); }, { once: true });
audio.settings({ sound: opt.sound, music: opt.music });
// A new version reloads the page: put someone on the ladder back at their fight.
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ ladder: mode === 'arcade' && document.body.dataset.screen === 'play', rung, fighter: pick.p1 }));
const resume = (d) => { if (d?.ladder && rung === 0 && !match && LADDER[d.fighter]?.[d.rung]) { mode = 'arcade'; pick.p1 = d.fighter; rung = d.rung; versus(); } };
hot?.ready ? hot.ready(resume) : resume(hot?.data);
show('title'); requestAnimationFrame(frame);
window.mirrorMatch = { get match() { return match; }, view, assets, cpu: (i, l) => { cpus[i] = new Cpu(i, l, 5); } };
