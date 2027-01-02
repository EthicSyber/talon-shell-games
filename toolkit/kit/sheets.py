"""Laying frames out on sheets."""
from PIL import Image


def rows(ims, wide=2040, gap=2):
    """One picture, filled row by row. Returns it and each frame's [x, y, w, h]."""
    x = y = tall = most = 0; at = []
    for c in ims:
        if x and x + c.width > wide: x, y, tall = 0, y + tall + gap, 0
        at.append([x, y, c.width, c.height]); x += c.width + gap; tall = max(tall, c.height); most = max(most, x)
    S = Image.new('RGBA', (most, y + tall))
    for c, r in zip(ims, at): S.paste(c, (r[0], r[1]))
    return S, at


def spots(sizes, S=2048):
    """Tight packing on square pages (best short side fit). [(w, h)] -> [(page, x, y)], number of pages."""
    pages = []; out = [None] * len(sizes)
    for j in sorted(range(len(sizes)), key=lambda j: (-max(sizes[j]), -min(sizes[j]))):
        w, h = sizes[j]; best = None
        if max(w, h) > S: raise SystemExit(f'a frame of {w} x {h} does not fit a {S} pixel sheet: use a smaller scale')
        for p, free in enumerate(pages):
            fits = [(min(a - w, b - h), max(a - w, b - h), x, y) for x, y, a, b in free if w <= a and h <= b]
            if fits: best = (p, *min(fits)[2:]); break
        if best is None: pages.append([(0, 0, S, S)]); best = (len(pages) - 1, 0, 0)
        p, x, y = out[j] = best; n = set()
        for a, b, c, d in pages[p]:
            if x >= a + c or x + w <= a or y >= b + d or y + h <= b: n.add((a, b, c, d)); continue
            n |= {(a, b, x - a, d), (x + w, b, a + c - x - w, d), (a, b, c, y - b), (a, y + h, c, b + d - y - h)}
        n = [r for r in n if r[2] > 20 and r[3] > 20]
        pages[p] = [r for r in n if not any(q != r and q[0] <= r[0] and q[1] <= r[1] and q[0] + q[2] >= r[0] + r[2] and q[1] + q[3] >= r[1] + r[3] for q in n)]
    return out, len(pages)


def paged(ims, S=2048):
    at, n = spots([(c.width + 2, c.height + 2) for c in ims], S); tall = [0] * n
    for c, (p, x, y) in zip(ims, at): tall[p] = max(tall[p], y + c.height + 2)
    P = [Image.new('RGBA', (S, min(S, (t + 3) // 4 * 4))) for t in tall]
    for c, (p, x, y) in zip(ims, at): P[p].paste(c, (x + 1, y + 1))
    return P, [[p, x + 1, y + 1, c.width, c.height] for c, (p, x, y) in zip(ims, at)]
