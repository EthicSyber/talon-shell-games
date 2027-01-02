"""Cuts the moves of a recipe into sheets. See README.md for what a recipe holds."""
import json, os
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
from . import clips, sheets
from .cutouts import STYLES, edges, fade, pieces

# tall: how high a standing fighter is on the sheets. pages: many moves share big sheets, with no foot point.
GAMES = {'mirror-match': dict(tall=311, quality=95), 'arcade': dict(tall=250, quality=88), 'bridge-shooter': dict(pages=True, quality=82)}


def load(path):
    R = json.load(open(path)); R['id'] = os.path.splitext(os.path.basename(path))[0]
    if R.get('game') not in GAMES: raise SystemExit(f'{path}: "game" must be one of {", ".join(GAMES)}')
    for k, m in R['moves'].items():
        if m.get('camera') and m['camera'] not in R.get('cameras', {}): raise SystemExit(f'{k}: there is no camera called {m["camera"]}')
    return R


def options(R, name):
    m = R['moves'][name]; return {**R.get('defaults', {}), **R.get('cameras', {}).get(m.get('camera'), {}), **m}


def locate(R, folders, names):
    """clip number -> file, matched by content, so renamed files are fine."""
    need = {c for k in names for _, c, _ in clips.parts(R['moves'][k]['frames'])}; missing = need - set(R['clips'])
    if missing: raise SystemExit(f'not in the recipe\'s "clips": {", ".join(sorted(missing))}')
    files = [f for d in folders for f in clips.videos(d)]
    with ProcessPoolExecutor() as ex: have = dict(zip(ex.map(clips.md5, files), files))
    gone = sorted(c for c in need if R['clips'][c] not in have)
    if gone: raise SystemExit(f'these clips are not in {", ".join(folders)}: {", ".join(gone)}')
    return {c: have[R['clips'][c]] for c in need}


def shrink(c, a, s):
    h, w = a.shape; p = Image.fromarray(np.dstack([np.clip(c, 0, 255), a]).astype(np.uint8), 'RGBA')
    return p.convert('RGBa').resize((round(w * s), round(h * s)), Image.LANCZOS).convert('RGBA')


def frame(im, o):
    """One frame -> picture, its left and top in sheet pixels, the sides it touches, middle of the body in video pixels."""
    a, c, core = STYLES[o.get('cutout', 'plain')](im, **{k: o[k] for k in ('light', 'lit_suit', 'debris', 'cloth', 'holes', 'smoke', 'black') if k in o})
    if o.get('single'): a = np.where(pieces(a > .05, .999, 'biggest'), a, 0)
    A = a * fade(a.shape, **o.get('fade', {})) * 255; A[A < o.get('cutoff', 14)] = 0
    ys, xs = np.nonzero(core if core.any() else a > .5); mid = (np.median(xs), np.median(ys), xs.mean()) if len(xs) else None
    p = shrink(c, A, o['scale']); b = p.getchannel('A').point(lambda v: 255 * (v > 6)).getbbox()
    return [p.crop(b), b[0], b[1], edges(a), mid] if b else [Image.new('RGBA', (1, 1)), 0, 0, ['empty'], None]


def heads(path, want, at):
    """Follows the head through a clip (for aiming at it), from where it is in frame 0."""
    c = cv2.VideoCapture(path); x, y = at[0] / 4, at[1] / 4; out = {}; pic = None
    for i in range(max(want) + 1):
        ok, f = c.read()
        if not ok: break
        if i % 2 and i not in want: continue
        g = cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
        if pic is None: pic = g[max(0, int(y) - 13):int(y) + 13, max(0, int(x) - 13):int(x) + 13].copy()
        x0, y0 = max(0, int(x) - 32), max(0, int(y) - 32); z = g[y0:y0 + 64, x0:x0 + 64]
        if min(z.shape) > 27:
            _, sure, _, l = cv2.minMaxLoc(cv2.matchTemplate(z, pic, cv2.TM_CCOEFF_NORMED))
            if sure > .42: x, y = x0 + l[0] + pic.shape[1] / 2, y0 + l[1] + pic.shape[0] / 2
        out[i] = [round(x * 4), round(y * 4)]
    return out


def move(job):
    """All frames of one move: (name, [[picture, dx, dy, head]], notes). dx, dy are measured from the feet, or from the
    video's corner for games with pages."""
    name, o, files, pages = job; cv2.setNumThreads(1); out = []; notes = {}; s = o['scale']; fx, fy = (0, 0) if pages else o['foot']
    for how, clip, want in clips.parts(o['frames']):
        F = clips.read(files[clip], want); P = [[*frame(F[i], o), i] for i in want]; H = heads(files[clip], set(want), o['head']) if o.get('head') else {}
        mids = [p[4] for p in P if p[4]]
        if how and not mids: raise SystemExit(f'{name}: no body found in clip {clip}')
        mean = np.mean(mids[:16] if how == '=' else mids, 0) if mids else None; X, Y = o.get('middle', [0, 0])
        for p in P:
            dx, dy = p[1] - fx * s, p[2] - fy * s; m = p[4] or mean
            if how == '~': dx, dy = p[1] - m[0] * s + X, p[2] - m[1] * s + Y
            if how == '^': dx, dy = p[1] - mean[0] * s + X, p[2] - mean[1] * s + Y
            if how == '=': dx = p[1] - mean[2] * s + X
            for side in p[3]: notes.setdefault(side, []).append(str(len(out)))
            out.append([p[0], float(dx), float(dy), H.get(p[5])])
    return name, out, notes


def run(R, folders, out, names=(), workers=None):
    G = GAMES[R['game']]; pages = G.get('pages'); wrong = [n for n in names if n not in R['moves']]
    if wrong: raise SystemExit(f'no such move: {", ".join(wrong)}')
    if pages and names: print('This game shares sheets between moves, so all moves are cut.')
    names = list(R['moves']) if pages or not names else list(names); files = locate(R, folders, names); os.makedirs(out, exist_ok=True)
    print('Frames that touch a side of the video are listed after it.')
    with ProcessPoolExecutor(workers or min(4, os.cpu_count() or 1)) as ex:
        made = []
        for m in ex.map(move, [(n, options(R, n), files, pages) for n in names]):
            made.append(m); print(f'{m[0]:14s} {len(m[1]):3d} frames' + ''.join(f'   {side}: {",".join(f)}' for side, f in m[2].items()), flush=True)
    save = dict(quality=G['quality'], method=4, alpha_quality=100)
    if pages:
        P, at = sheets.paged([f[0] for _, fs, _ in made for f in fs]); at = iter(at); kind = R['id'] if 'name' not in R else R['name']
        anims = {n: [next(at) + [round(f[1]), round(f[2])] + (f[3] or []) for f in fs] for n, fs, _ in made}
        for i, p in enumerate(P): p.save(f'{out}/{kind}_{i}.webp', **save)
        res = {kind: dict(s=R['defaults']['scale'], box=R['box'], n=len(P), sz=[p.height for p in P], a=anims)}
    else:
        res = {}
        for n, fs, _ in made:
            S, at = sheets.rows([f[0] for f in fs]); S.save(f'{out}/{n}.webp', **save)
            res[n] = [r + [round(f[1], 2), round(f[2], 2)] for r, f in zip(at, fs)]
    f = f'{out}/frames.json'; old = json.load(open(f)) if os.path.exists(f) else {}
    if old.get('recipe') != R['id'] or pages: old = {}
    json.dump(dict(recipe=R['id'], game=R['game'], sheets={**old.get('sheets', {}), **res}), open(f, 'w'), separators=(',', ':'))
    return res
