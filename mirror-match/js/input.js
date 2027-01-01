// Keyboard, gamepads and the touch pad, all read into the same twelve switches per player.
const SOLO = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyJ: 'p', KeyK: 'k', KeyL: 'l', KeyI: 'h', KeyU: 'u', KeyO: 'o', Space: 'o',
};
const LEFT = { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyF: 'p', KeyG: 'k', KeyH: 'l', KeyT: 'h', KeyR: 'u', KeyY: 'o' };
const RIGHT = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyK: 'p', KeyL: 'k', Semicolon: 'l', KeyO: 'h', KeyI: 'u', KeyP: 'o',
  Numpad1: 'p', Numpad2: 'k', Numpad3: 'l', Numpad5: 'h', Numpad4: 'u', Numpad6: 'o',
};
export const KEYS = {
  solo: { p: 'J', k: 'K', l: 'L', h: 'I', u: 'U', o: 'O', dir: 'WASD or arrows' },
  left: { p: 'F', k: 'G', l: 'H', h: 'T', u: 'R', o: 'Y', dir: 'WASD' },
  right: { p: 'K', k: 'L', l: ';', h: 'O', u: 'I', o: 'P', dir: 'Arrows' },
};
const PADMAP = { 2: 'p', 0: 'k', 3: 'l', 1: 'h', 4: 'u', 5: 'o', 6: 'u', 7: 'o', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

const down = new Set(), tapped = new Set(), touch = [new Set(), new Set()];
let duo = false, live = false, padStart = false;
export const setMode = (two, active) => { duo = two; live = active; if (!active) { down.clear(); tapped.clear(); touch[0].clear(); } };
addEventListener('keydown', (e) => {
  if (!live || e.ctrlKey || e.metaKey || e.altKey) return;
  if (SOLO[e.code] || (duo && (LEFT[e.code] || RIGHT[e.code]))) e.preventDefault();
  if (!e.repeat) { down.add(e.code); tapped.add(e.code); }
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => { down.clear(); touch[0].clear(); });

export function press(name, isDown) { if (isDown) { touch[0].add(name); touch[1].add(name); } else touch[0].delete(name); }

/** Read both players once a tick. Quick taps between ticks still count. */
export function read() {
  const res = [{}, {}], put = (map, o) => { for (const [c, n] of Object.entries(map)) if (down.has(c) || tapped.has(c)) o[n] = true; };
  if (duo) { put(LEFT, res[0]); put(RIGHT, res[1]); } else put(SOLO, res[0]);
  for (const n of [...touch[0], ...touch[1]]) res[0][n] = true;
  tapped.clear(); touch[1].clear();
  const pads = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected);
  let start = false;
  pads.slice(0, 2).forEach((p, i) => {
    const o = res[duo ? (pads.length > 1 ? i : 1) : 0];
    p.buttons.forEach((b, n) => { if (b.pressed && PADMAP[n]) o[PADMAP[n]] = true; });
    if (p.axes[0] < -0.45) o.left = true; if (p.axes[0] > 0.45) o.right = true; if (p.axes[1] < -0.55) o.up = true; if (p.axes[1] > 0.55) o.down = true;
    start ||= p.buttons[9]?.pressed;
  });
  res.start = start && !padStart; padStart = start;
  return res;
}
