// Progress lives in this browser only, one record per operator handle.
const KEY = 'talon-shell-arcade/1';
let data = { last: '', muted: false, operators: {} };
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* storage is off: play on without it */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* same */ } };

export const cleanHandle = s => s.trim().toLowerCase().replace(/[^\p{L}\p{N}_.-]/gu, '').slice(0, 16) || 'guest';
export const last = () => data.last;
export const muted = () => data.muted;
export function setMuted(m) { data.muted = m; store(); }
export function operator(handle) {
  const o = Object.hasOwn(data.operators, handle) ? data.operators[handle] : (data.operators[handle] = {});
  o.cleared ??= []; o.best ??= {}; o.level ??= {}; o.openAll ??= false;
  data.last = handle; store(); return o;
}
export const commit = store;
export function record(o, id, score, level) {
  const isBest = score > (o.best[id] || 0);
  o.best[id] = Math.max(score, o.best[id] || 0); o.level[id] = Math.max(level, o.level[id] || 0); store(); return isBest;
}
/** Anything else a mode wants to remember, such as a deck of cards. */
export function keep(o, key, value) { (o.kept ??= {})[key] = value; store(); }
export function clear(o, id) { if (!o.cleared.includes(id)) o.cleared.push(id); store(); }
