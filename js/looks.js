// The Theme button, and the moving layer each theme draws over the header. Colours are in css/themes.css.
const LOOKS = [
  ['', 'Main', '#0a0d14', '#c8192b', '#5fe3e6'],
  ['matrix', 'Ghostly matrix', '#020a06', '#0b5a31', '#3dff8c'],
  ['cyber', 'Magenta cyberpunk', '#2b0646', '#ff3df2', '#4fc3ff'],
  ['jacket', 'Yellow jacket sentinel', '#0d0c07', '#ffd21c', '#ff8a00'],
  ['red', 'Energy red widow', '#26040a', '#ff2f3f', '#ffb199'],
  ['dark', 'Ghostly dark widow', '#08080b', '#55556b', '#eeeef6'],
];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
const button = document.querySelector('#look-open'), list = document.querySelector('#look-list');
const now = () => root.dataset.look || '';

list.innerHTML = LOOKS.map(([id, name, a, b, c]) => `<button type="button" class="haunt" data-id="${id}"><i style="--a:${a};--b:${b};--c:${c}"></i>${name}</button>`).join('');
const mark = () => list.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === now()));
const open = on => { list.hidden = !on; button.setAttribute('aria-expanded', on); };
let tear;
function wear(id) {
  if (id) root.dataset.look = id; else delete root.dataset.look;
  try { localStorage.setItem('talon-theme', id); } catch {}
  document.querySelector('meta[name="theme-color"]').content = LOOKS.find(l => l[0] === id)[2];
  root.classList.add('switching'); clearTimeout(tear); tear = setTimeout(() => root.classList.remove('switching'), 500);
  mark(); start();
}
button.addEventListener('click', () => { open(list.hidden); if (!list.hidden) list.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true }); });
list.addEventListener('click', e => { const b = e.target.closest('button'); if (b) wear(b.dataset.id); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#look')) open(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { open(false); button.focus(); } });

// ---- the moving layer ----
const cv = document.querySelector('#fx'), g = cv.getContext('2d'), art = document.querySelector('header .art'), sign = document.querySelector('#mark');
let W = 0, H = 0, cut = 0, draw = null, seen = true, last = 0, frame = 0;
const rnd = (a, b) => a + Math.random() * (b - a);

const FX = {
  matrix() {
    const S = 18, glyphs = 'アイウカキケサシスタツナニハヒフマミムモヤラリワ0123456789', drops = Array.from({ length: Math.ceil(W / S) * 2 }, () => ({ y: rnd(-H, H), v: rnd(5, 13) }));
    return () => {
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.09)'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over'; g.font = '600 16px monospace';
      drops.forEach((d, i) => { const c = glyphs[Math.random() * glyphs.length | 0]; g.fillStyle = i % 7 ? 'rgba(61,255,140,0.5)' : 'rgba(225,255,236,0.75)'; g.fillText(c, (i >> 1) * S, d.y); d.y += d.v; if (d.y > H + 20) { d.y = rnd(-160, 0); d.v = rnd(5, 13); } });
    };
  },
  cyber() {
    let t = 0;
    return () => {
      t = (t + 0.018) % 1; g.clearRect(0, 0, W, H);
      const top = cut, h = H - cut, x0 = W / 2; g.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) { const k = ((i + t) / 12) ** 2.2; g.strokeStyle = `hsla(${300 - k * 90},100%,66%,${0.08 + k * 0.4})`; g.beginPath(); g.moveTo(0, top + k * h); g.lineTo(W, top + k * h); g.stroke(); }
      for (let i = -14; i <= 14; i++) { g.strokeStyle = `hsla(${300 - Math.abs(i) * 7},100%,66%,0.2)`; g.beginPath(); g.moveTo(x0 + i * W * 0.045, top); g.lineTo(x0 + i * W * 0.14, H); g.stroke(); }
      const glow = g.createLinearGradient(0, top - 40, 0, top + 6); glow.addColorStop(0, 'rgba(255,61,242,0)'); glow.addColorStop(1, 'rgba(255,61,242,0.55)'); g.fillStyle = glow; g.fillRect(0, top - 40, W, 46);
    };
  },
  jacket() {
    const R = 30, cells = []; let sweep = 0;
    for (let r = 0; r * R * 1.5 < H + R; r++) for (let c = 0; c * R * 1.732 < W + R; c++) cells.push({ x: c * R * 1.732 + (r % 2) * R * 0.866, y: r * R * 1.5, a: 0 });
    const hex = c => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(c.x + Math.sin(i * 1.0472) * (R - 3), c.y + Math.cos(i * 1.0472) * (R - 3)); g.closePath(); };
    return () => {
      g.clearRect(0, 0, W, H); sweep = (sweep + W / 130) % (W * 1.25); g.lineWidth = 2;
      for (const c of cells) { const d = sweep - c.x; if (d > 0 && d < W / 60 && Math.random() < 0.4) c.a = rnd(0.35, 0.9); if (c.a > 0.02) { c.a *= 0.94; hex(c); g.strokeStyle = `rgba(255,210,28,${c.a * 0.8})`; g.stroke(); if (c.a > 0.3) { g.fillStyle = `rgba(255,170,0,${c.a * 0.2})`; g.fill(); } } }
      const s = g.createLinearGradient(sweep - 90, 0, sweep, 0); s.addColorStop(0, 'rgba(255,210,28,0)'); s.addColorStop(1, 'rgba(255,210,28,0.28)'); g.fillStyle = s; g.fillRect(sweep - 90, 0, 90, H); g.fillStyle = 'rgba(255,240,170,0.8)'; g.fillRect(sweep, 0, 2, H);
    };
  },
  red() {
    let bolts = [];
    const bolt = () => {
      const a = sign.getBoundingClientRect(), b = cv.getBoundingClientRect(), x = a.x - b.x + a.width / 2, y = a.y - b.y + a.height / 2, tx = rnd(0, W), ty = rnd(0, H), p = [];
      for (let i = 0; i <= 16; i++) { const k = i / 16, j = Math.sin(k * 3.14) * 34; p.push([x + (tx - x) * k + rnd(-j, j), y + (ty - y) * k + rnd(-j, j)]); }
      return { p, a: 1 };
    };
    return () => {
      g.clearRect(0, 0, W, H); if (bolts.length < 4 && Math.random() < 0.2) bolts.push(bolt());
      bolts = bolts.filter(b => (b.a *= 0.88) > 0.04); g.lineJoin = 'round';
      for (const b of bolts) for (const [w, c] of [[11, `rgba(255,24,48,${b.a * 0.22})`], [4, `rgba(255,50,66,${b.a * 0.6})`], [1.4, `rgba(255,225,215,${b.a})`]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); b.p.forEach(q => g.lineTo(...q)); g.stroke(); }
    };
  },
  dark() {
    const fog = Array.from({ length: 7 }, () => ({ x: rnd(0, W), y: rnd(H * 0.3, H), r: rnd(160, 340), v: rnd(0.3, 1) })); let t = 0;
    const web = (cx, cy, from, to, size) => {   // a pale web in the corner
      const n = 7, at = (i, r) => { const a = from + (to - from) * i / (n - 1); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
      g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(cx, cy); g.lineTo(...at(i, size * (i % 2 ? 0.92 : 1))); }
      for (let r = 0.14; r < 0.95; r += 0.13) for (let i = 0; i < n - 1; i++) { const p = at(i, size * r), q = at(i + 1, size * r), m = at(i + 0.5, size * r * 0.86); g.moveTo(...p); g.quadraticCurveTo(...m, ...q); }
      g.stroke();
    };
    return () => {
      t += 0.03; g.clearRect(0, 0, W, H);
      for (const f of fog) { f.x += f.v; if (f.x - f.r > W) f.x = -f.r; const s = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); s.addColorStop(0, 'rgba(214,214,236,0.13)'); s.addColorStop(1, 'rgba(214,214,236,0)'); g.fillStyle = s; g.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
      g.lineWidth = 1.2; g.strokeStyle = `rgba(236,236,250,${0.34 + Math.sin(t) * 0.1})`; const s = Math.min(W * 0.42, 430);
      web(0, 0, 0.02, 1.55, s); web(W, H, 3.16, 4.7, s * 0.8);
    };
  },
};

function start() {
  W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight; cut = art.clientHeight;
  draw = FX[now()]?.() || null;
  if (draw && calm.matches) for (let i = 0; i < 40; i++) draw();   // one still picture for people who turn motion off
  cancelAnimationFrame(frame); if (draw && !calm.matches && seen) frame = requestAnimationFrame(tick);
}
function tick(t) { if (t - last > 40) { last = t; draw(); } frame = requestAnimationFrame(tick); }
const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; cancelAnimationFrame(frame); if (seen && draw && !calm.matches) frame = requestAnimationFrame(tick); });
watch.observe(cv);
const fit = new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== H) start(); });
fit.observe(cv); calm.addEventListener('change', start);

if (!LOOKS.some(l => l[0] === now())) delete root.dataset.look;
mark();
