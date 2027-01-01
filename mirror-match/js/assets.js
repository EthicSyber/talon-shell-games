// Pictures. Every sheet downloads once; only the forms in play stay unpacked in memory,
// because all of them together would take over a gigabyte.
import { ATLAS } from './atlas.js';
import { FIGHTERS, formSheets } from './moves.js';
import { paint } from './skins.js';

const files = new Map(); // sheet -> { img, ready, ok }
const maps = new Map();  // sheet -> { pic, line, used }
const busy = new Set();
let shrink = 1, keep = new Set();

export function setDetail(mode) {
  const light = mode === 'light' || (mode === 'auto' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700);
  const next = light ? 0.5 : mode === 'auto' && (navigator.deviceMemory || 8) < 8 ? 0.7 : 1;
  if (next !== shrink) { shrink = next; for (const k of [...maps.keys()]) drop(k); }
}

function load(path) {
  if (files.has(path)) return files.get(path);
  const img = new Image(), e = { img, ok: false };
  e.ready = new Promise((res) => { img.onload = () => { e.ok = true; res(true); }; img.onerror = () => { files.delete(path); res(false); }; });
  img.decoding = 'async'; img.src = path;
  files.set(path, e);
  return e;
}
let tint = false; // the zero suit's light masks are only needed when its colour is changed
export function setTint(on) { if (on === tint) return; tint = on; for (const k of [...maps.keys()]) if (ATLAS[k].line) drop(k); }
const paths = (k) => (tint && ATLAS[k].line ? [`sprites/${k}.webp`, `masks/${k}.webp`] : [`sprites/${k}.webp`]);

async function shrunk(path) {
  const small = path.startsWith('masks/') ? shrink / 2 : shrink;
  let e = load(path);
  if (!(await e.ready)) { e = load(path); if (!(await e.ready)) throw new Error(`Could not load ${path}`); }
  await e.img.decode().catch(() => {});
  const w = Math.max(1, Math.round(e.img.naturalWidth * small)), h = Math.max(1, Math.round(e.img.naturalHeight * small));
  return createImageBitmap(e.img, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' });
}
async function unpack(k) {
  if (maps.has(k) || busy.has(k)) return;
  busy.add(k);
  try {
    const size = shrink, tinted = tint, [pic, line] = await Promise.all(paths(k).map(shrunk));
    if (size !== shrink || tinted !== tint) { pic.close(); line?.close(); return; }
    maps.set(k, { pic, line, q: size });
  } finally { busy.delete(k); }
}
function drop(k) { const m = maps.get(k); if (m) { m.pic.close(); m.line?.close(); maps.delete(k); } }

/** Download and unpack one form, reporting progress from 0 to 1. */
export async function prepare(list, onProgress = () => {}) {
  const want = [...new Set(list.flatMap(([c, f]) => formSheets(c, f)))];
  let done = 0; onProgress(0);
  const queue = [...want];
  const work = async () => { for (let k; (k = queue.shift());) { while (busy.has(k)) await new Promise((r) => setTimeout(r, 20)); await unpack(k); onProgress(++done / want.length); } };
  await Promise.all([work(), work(), work(), work()]);
}
/** Download the rest quietly, without unpacking it. */
export async function fetchAll(chars) {
  for (const c of chars) for (const f of Object.keys(FIGHTERS[c].forms)) for (const k of formSheets(c, f)) for (const p of paths(k)) await load(p).ready;
}
/** Is a form downloaded, so that switching to it will not stall? */
export const downloaded = (c, f) => formSheets(c, f).every((k) => paths(k).every((p) => files.get(p)?.ok));

let line = [], tidy = 0, running = 0;
async function run() { while (running < 5 && line.length) { running++; const k = line.shift(); if (paths(k).every((p) => files.get(p)?.ok)) unpack(k).catch(() => {}).finally(() => { running--; run(); }); else running--; } }

/** Called while fighting: keeps these forms unpacked and lets go of the rest. */
export function hold(forms) {
  const next = new Set(forms.flatMap(([c, f]) => formSheets(c, f)));
  if (next.size === keep.size && [...next].every((k) => keep.has(k))) return;
  keep = next; line = [...keep].filter((k) => !maps.has(k)); run();
  // Hold on to a form that was just left for a moment, in case it comes straight back.
  clearTimeout(tidy); tidy = setTimeout(() => { for (const k of [...maps.keys()]) if (!keep.has(k)) drop(k); }, 2500);
}
export function sheet(k) { const m = maps.get(k); if (!m && !busy.has(k) && paths(k).every((p) => files.get(p)?.ok)) unpack(k).catch(() => {}); return m; }
export function picture(src) { const e = load(src); return e.ok ? e.img : null; }
export const memory = () => [...maps.values()].reduce((n, m) => n + m.pic.width * m.pic.height * (m.line ? 5 : 4), 0) / 1e6;

/** Draw a fighter's first idle picture on a card. */
export async function portrait(char, cv, dir = 1, skin = '') {
  const f = FIGHTERS[char], [k, i] = f.forms[f.start].anims.idle.seq[0], e = load(`sprites/${k}.webp`);
  if (!(await e.ready)) return; await e.img.decode().catch(() => {});
  const r = ATLAS[k].r[i], g = cv.getContext('2d'), z = (cv.height * 0.94) / r[3];
  const c = skin ? Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }) : cv, h = c.getContext('2d');
  h.translate(cv.width / 2, 0); h.scale(dir * z, z); h.imageSmoothingQuality = 'high'; h.drawImage(e.img, r[0], r[1], r[2], r[3], -r[2] / 2, 6 / z, r[2], r[3]);
  if (skin) g.drawImage(paint(c, skin, [cv.width / 2, 6 + r[3] * z], z, 1), 0, 0);
}
