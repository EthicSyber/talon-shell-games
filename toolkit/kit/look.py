"""Seeing what is in clips, and checking what was cut."""
import json, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from . import clips
from .cutouts import plain


def _strip(job):
    path, label, every, wide = job; w, h, n = clips.probe(path); idx = list(range(0, n, every or max(1, n // 24))); F = clips.read(path, idx)
    tall = round(wide * h / w); cols = 8; S = Image.new('RGB', (cols * wide, 18 + -(-len(idx) // cols) * tall)); d = ImageDraw.Draw(S)
    d.text((4, 3), f'{label}   {w} x {h}, {n} frames', fill='yellow')
    for k, i in enumerate(idx):
        x, y = k % cols * wide, 18 + k // cols * tall; S.paste(Image.fromarray(F[i].astype(np.uint8)).resize((wide, tall), Image.LANCZOS), (x, y)); d.text((x + 4, y + 3), str(i), fill='yellow')
    return S


def strips(files, out, every=None, wide=220):
    """One numbered contact sheet per clip. files: {label: path}"""
    os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as ex:
        for l, S in zip(files, ex.map(_strip, [(p, l, every, wide) for l, p in files.items()])): S.save(f'{out}/{l}.jpg', quality=85); print(f'{out}/{l}.jpg')


def measure(path, n=0):
    """Height, foot point and middle of a standing fighter in one frame, in video pixels."""
    a, _, core = plain(clips.read(path, [n])[n]); s = a > .5; ys = np.flatnonzero(s.any(1))
    if not len(ys): raise SystemExit('nothing to measure: that frame is black')
    top, foot = int(ys[0]), int(ys[-1]); xs = np.flatnonzero(s[int(foot - (foot - top) * .06):foot + 1].any(0)); my, mx = np.nonzero(core)
    return foot - top, [float(xs[0] + xs[-1]) / 2, foot], [float(np.median(mx)), float(np.median(my))]


def preview(out):
    """A picture of every frame of every move on grey, with the floor and foot lines, and a GIF of each at 24 frames a second."""
    J = json.load(open(f'{out}/frames.json')); os.makedirs(f'{out}/preview', exist_ok=True); jobs = []
    for n, v in J['sheets'].items():
        if isinstance(v, dict): jobs += [(f'{n}-{m}', [[f'{n}_{r[0]}.webp', *r[1:7]] for r in fs], False) for m, fs in v['a'].items()]
        else: jobs.append((n, [[f'{n}.webp', *r] for r in v], True))
    for name, fs, feet in jobs:
        L = int(min(f[5] for f in fs)) - 6; T = int(min(f[6] for f in fs)) - 6; w = int(max(f[5] + f[3] for f in fs)) + 6 - L; h = int(max(max(f[6] + f[4] for f in fs), 6)) + 6 - T; cells = []
        for file, x, y, fw, fh, dx, dy in fs:
            c = Image.new('RGBA', (w, h), (112, 116, 124, 255)); d = ImageDraw.Draw(c)
            if feet: d.line((0, -T, w, -T), fill=(60, 200, 90)); d.line((-L, 0, -L, h), fill=(150, 154, 162))
            c.alpha_composite(_sheet(f'{out}/{file}').crop((x, y, x + fw, y + fh)), (round(dx) - L, round(dy) - T)); cells.append(c.convert('RGB'))
        k = min(1, 230 / w); cw, ch = round(w * k), round(h * k); cols = min(8, len(cells)); S = Image.new('RGB', (cols * cw, -(-len(cells) // cols) * ch)); d = ImageDraw.Draw(S)
        for i, c in enumerate(cells): S.paste(c.resize((cw, ch), Image.LANCZOS), (i % cols * cw, i // cols * ch)); d.text((i % cols * cw + 3, i // cols * ch + 2), str(i), fill='yellow')
        S.save(f'{out}/preview/{name}.jpg', quality=88); cells[0].save(f'{out}/preview/{name}.gif', save_all=True, append_images=cells[1:], duration=42, loop=0)
    print(f'{len(jobs)} moves in {out}/preview')


_open = {}
def _sheet(f):
    if f not in _open: _open.clear(); _open[f] = Image.open(f).convert('RGBA')
    return _open[f]
