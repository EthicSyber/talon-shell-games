// Mirror Match's fighters, cut down for the arcade by tools/pack.py. A sheet loads the first time something asks for it.
import { ATLAS } from './atlas.js';
const sheets = {};
function sheet(name) { let s = sheets[name]; if (!s) { s = sheets[name] = new Image(); s.src = `sprites/${name}.webp`; } return s; }
export const frames = name => ATLAS[name].length;
/** Start loading sheets ahead of time. */
export const need = names => { for (const n of names) sheet(n); };
/** Frame i of a pose with its feet at x, y. At scale 1 a standing figure is about 250 tall. `flip` faces it left. */
export function figure(c, name, i, x, y, scale = 1, flip = false, alpha = 1) {
  const s = sheet(name); if (!s.complete || !s.naturalWidth) return;
  const [sx, sy, w, h, dx, dy] = ATLAS[name][Math.max(0, Math.min(ATLAS[name].length - 1, Math.floor(i)))];
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.scale(flip ? -scale : scale, scale); c.drawImage(s, sx, sy, w, h, dx, dy, w, h); c.restore();
}
/** Frame number for a pose that repeats, or for one that plays once and holds. */
export const loop = (name, t, fps = 12) => Math.floor(t * fps) % ATLAS[name].length;
export const once = (name, t, time) => Math.min(ATLAS[name].length - 1, Math.floor(t / time * ATLAS[name].length));
