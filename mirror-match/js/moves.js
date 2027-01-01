// Turns the written move lists into ready-to-play sequences.
import talon from './fighters/talon.js';
import rat from './fighters/shadow-rat.js';
import red from './fighters/red-widow.js';

export const FIGHTERS = { talon, rat, red };

/** "sheet:0-5,9-7 other:1-9:2" -> [[sheet, frame], ...] */
export function parseSeq(text) {
  const out = [];
  for (const part of text.split(' ')) {
    const [sheet, spec, step = '1'] = part.split(':');
    for (const r of spec.split(',')) {
      const [a, b = a] = r.split('-').map(Number), s = +step;
      if (a <= b) for (let i = a; i <= b; i += s) out.push([sheet, i]);
      else for (let i = a; i >= b; i -= s) out.push([sheet, i]);
    }
  }
  return out;
}

/** First sequence slot at or past a sheet frame. */
function slot(seq, frame, last) {
  const main = last ? seq.map((s) => s[1]).lastIndexOf(frame) : seq.findIndex((s) => s[1] === frame);
  if (main >= 0) return main;
  let best = 0;
  seq.forEach((s, i) => { if (Math.abs(s[1] - frame) < Math.abs(seq[best][1] - frame)) best = i; });
  return best;
}

/** Long, heavy and guard-breaking moves take longer to come out, whatever the art does. */
function windup(m) {
  if (m.sup || m.burst || m.port != null || m.air) return 0;
  return 5 + ((m.reach || 250) > 300 ? 3 : 0) + (m.beam ? 4 : 0) + (m.d >= 9 ? 3 : 0) + (m.gb ? 4 : 0);
}

function compile(id, m) {
  const first = build(id, m), wait = Math.max(0, windup(m) - (first.wins[0]?.[0] ?? 99));
  return wait ? build(id, { ...m, delay: wait }) : first;
}

/** How fast attacks play, next to the speeds written in the fighter files. Lower is slower. Jumps, walks, form changes and ultimates keep their own speed. */
export const PACE = 0.76;

/** The next hit of a string waits until every hit of this move is done and this much of it has been seen. */
export const SHOW = 0.72;

function build(id, m) {
  const slow = (m.hit || m.shot) && !m.sup && !m.to ? PACE : 1;
  const seq = parseSeq(m.a), rate = (m.fps * slow) / 60;
  const tick = (i) => Math.round(i / rate) + (m.delay || 0);
  // Moves with several sheets name their hit frames in the last sheet that has them.
  const tail = seq.length && seq[0][0] !== seq.at(-1)[0] && !m.port ? seq.findIndex((s) => s[0] === seq.at(-1)[0]) : 0;
  const part = seq.slice(tail);
  const at = (f, last) => tick(tail + slot(part, f, last));
  const wins = (m.hit || []).map(([a, b]) => { const s = Math.max(3, at(a)); return [s, Math.max(s + 2, at(b, true) + 1)]; });
  const shots = m.shot ? m.shot.at.map((f) => at(f)) : [];
  const len = tick(seq.length);
  const last = wins.length ? wins.at(-1)[1] : shots.length ? shots.at(-1) + 2 : m.port != null ? tick(slot(seq, m.port)) : len;
  return {
    ...m, step: m.step && m.step * slow, id, seq, rate, len, wins, shots,
    start: wins.length ? wins[0][0] : shots[0] ?? 0,
    link: Math.min(len - 1, Math.max(last, m.sup ? 0 : Math.round(len * SHOW))),
    portAt: m.port != null ? tick(slot(seq, m.port)) : -1,
    landAt: m.slam != null ? at(m.slam) : -1,
    healAt: m.heal ? at(m.heal.at) : -1,
    invAt: m.inv === 'all' ? [0, len] : m.inv ? [at(m.inv[0]), at(m.inv[1], true)] : null,
    stepTicks: wins.length ? wins[0][1] : Math.min(20, len),
  };
}

for (const f of Object.values(FIGHTERS)) {
  for (const [key, form] of Object.entries(f.forms)) {
    form.id = key;
    for (const [k, a] of Object.entries(form.anims)) form.anims[k] = { seq: parseSeq(a[0]), rate: a[1] / 60, loop: !!a[2], from: a[3] || 0 };
    for (const [k, m] of Object.entries(form.moves)) form.moves[k] = compile(k, m);
    // How long a hit has to hold the other fighter for the string to carry on.
    for (const m of Object.values(form.moves)) m.hold = m.chain ? m.link + Math.max(...Object.values(m.chain).map((k) => form.moves[k]?.start || 0)) + 4 : 0;
  }
}

/** Every picture frame the game can show: { sheet: Set(frames) }. The packer reads this. */
export function usedFrames() {
  const used = {};
  for (const f of Object.values(FIGHTERS)) for (const form of Object.values(f.forms))
    for (const x of [...Object.values(form.anims), ...Object.values(form.moves)]) for (const [s, i] of x.seq) (used[s] ||= new Set()).add(i);
  return used;
}

/** Sheets one form needs. */
export function formSheets(char, form) {
  const f = FIGHTERS[char].forms[form], s = new Set();
  for (const x of [...Object.values(f.anims), ...Object.values(f.moves)]) for (const [n] of x.seq) s.add(n);
  return [...s];
}
