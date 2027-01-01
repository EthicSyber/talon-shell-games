// Backdrops shared by the modes: the broken bridge, the server hall, the vault and the widow's core. They are drawn, not loaded.
import { field, glow, TAU } from './engine.js';
const girders = new Image(); girders.src = 'images/girders.webp';
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const rail = (c, x, y, w, h, colour) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };

const SCENES = {
  bridge(c, x, y, t, tint) {
    const { W, H } = field, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070b14'); g.addColorStop(0.7, '#14202f'); g.addColorStop(1, '#0a0f18'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (girders.naturalWidth) { const h = Math.max(H * 0.95, 560), w = h * girders.naturalWidth / girders.naturalHeight, o = -((x * 0.25) % w + w) % w; c.globalAlpha = 0.75; const first = Math.floor(x * 0.25 / w); for (let k = o, n = first; k < W; k += w, n++) { c.save(); if (n & 1) { c.translate(k * 2 + w, 0); c.scale(-1, 1); } c.drawImage(girders, k, (H - h) / 2 - y * 0.08, w + 1, h); c.restore(); } c.globalAlpha = 1; }
    for (let i = 0; i < 3; i++) glow(c, W * (0.2 + i * 0.33) - (x * 0.1) % 200, H * 0.8, 230, '#ff6a2c', 0.16 + 0.05 * Math.sin(t * 3 + i * 2));
    c.strokeStyle = 'rgba(170,205,240,.17)'; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 60; i++) { const rx = (hash(i) * W * 1.3 - t * 90 - x * 0.6) % (W * 1.2), px = rx < 0 ? rx + W * 1.2 : rx, py = (hash(i + 90) * H + t * 900) % H; c.moveTo(px, py); c.lineTo(px - 5, py + 26); } c.stroke();
  },
  server(c, x, y, t, tint) {
    const { W, H } = field, bw = 150, first = Math.floor(x * 0.35 / bw); c.fillStyle = '#070a12'; c.fillRect(0, 0, W, H);
    for (let i = first; i < first + W / bw + 2; i++) {
      const px = i * bw - x * 0.35; rail(c, px + 8, 0, bw - 16, H, '#0c111c'); rail(c, px + 8, 0, 2, H, 'rgba(255,255,255,.06)');
      for (let k = 0; k < H / 34; k++) { const r = hash(i * 31 + k), on = hash(i * 7 + k * 3 + Math.floor(t * 1.5 + r * 9)) > 0.45; rail(c, px + 18, k * 34 + 8 - (y * 0.2) % 34, bw - 36, 22, '#0f1624'); if (on) rail(c, px + 26 + r * 60, k * 34 + 17 - (y * 0.2) % 34, 12 + r * 18, 3, r > 0.8 ? '#ff5a60' : tint); }
    }
    c.fillStyle = 'rgba(7,7,13,.45)'; c.fillRect(0, 0, W, H);
  },
  vault(c, x, y, t, tint) {
    const { W, H } = field, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c0a18'); g.addColorStop(1, '#090c14'); c.fillStyle = g; c.fillRect(0, 0, W, H); const s = 260, first = Math.floor(x * 0.3 / s);
    c.lineWidth = 2; for (let i = first; i < first + W / s + 2; i++) for (let k = -1; k < H / s + 1; k++) { const px = i * s - x * 0.3 + (k & 1) * s / 2, py = k * s - (y * 0.2) % s + 90, r = 74 + 8 * Math.sin(t + i + k); c.strokeStyle = tint; c.globalAlpha = 0.13; c.beginPath(); c.moveTo(px, py - r * 1.3); c.lineTo(px + r, py); c.lineTo(px, py + r * 1.3); c.lineTo(px - r, py); c.closePath(); c.stroke(); c.globalAlpha = 0.05; c.fillStyle = tint; c.fill(); }
    c.globalAlpha = 1;
  },
  core(c, x, y, t, tint) {
    const { W, H } = field; c.fillStyle = '#0b060c'; c.fillRect(0, 0, W, H); const cx = W / 2 - x * 0.04, cy = H * 0.42 - y * 0.05; glow(c, cx, cy, Math.max(W, H) * 0.55, tint, 0.22 + 0.05 * Math.sin(t * 2));
    c.strokeStyle = tint; for (let i = 1; i < 6; i++) { const r = i * 95 + (t * 24) % 95; c.globalAlpha = 0.24 * (1 - r / 600); c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy - r * 1.25); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r * 1.25); c.lineTo(cx - r, cy); c.closePath(); c.stroke(); }
    c.globalAlpha = 0.1; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; c.moveTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 90); c.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W); } c.stroke(); c.globalAlpha = 1;
  },
};
export function scenery(c, kind, x, y, t, tint) { c.save(); SCENES[kind](c, x, y, t, tint); c.restore(); }
/** The deck the fighters stand on, for modes without a map. */
export function ground(c, y, tint, x = 0) {
  const { W, H } = field, g = c.createLinearGradient(0, y, 0, H); g.addColorStop(0, '#151b28'); g.addColorStop(1, '#07070d'); c.fillStyle = g; c.fillRect(0, y, W, H - y);
  c.save(); c.fillStyle = tint; c.globalAlpha = 0.8; c.fillRect(0, y, W, 3); c.globalAlpha = 0.12; c.strokeStyle = tint; c.lineWidth = 2; c.beginPath(); for (let i = -14; i <= 14; i++) { c.moveTo(W / 2 + i * 70 - x, y); c.lineTo(W / 2 + i * 170 - x, H); } c.stroke(); c.restore();
}
