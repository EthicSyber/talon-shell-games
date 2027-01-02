"""Cutting a character out of a black background. Each style takes an RGB float picture and returns
(alpha 0..1, colour, core): core is the solid body, without light. Add a style here when a new kind of clip needs one."""
import cv2
import numpy as np
from scipy import ndimage as nd


def pieces(mask, least, of=None):
    """Keep the pieces of a mask bigger than `least` pixels, or than that share of the biggest when of='biggest'."""
    lab, n = nd.label(mask)
    if n < 2 and of: return mask
    size = np.bincount(lab.ravel(), minlength=n + 1)[1:]
    return np.isin(lab, 1 + np.flatnonzero(size > (least * size.max() if of else least)))


def lum(im): return np.clip((im.max(2) / 255 - .05) / .95, 0, 1) ** .9
def unmix(im, a): return np.clip(im / np.maximum(a[..., None], 1e-3), 0, 255)  # takes the black back out of see-through light


def bright(im, lo=15., span=14., holes=2500):
    v = im.max(2); near = nd.binary_dilation(nd.binary_opening(v > lo), iterations=6); lab, n = nd.label(near)
    if not n: return lum(im)
    size = np.bincount(lab.ravel())[1:]; solid = np.clip((v - lo) / span, 0, 1) * np.isin(lab, 1 + np.flatnonzero(size >= size.max() * .02))
    core = solid > .5; gaps, n = nd.label(nd.binary_fill_holes(core) & ~core)
    if n: solid = np.maximum(solid, np.isin(gaps, 1 + np.flatnonzero(np.bincount(gaps.ravel())[1:] < holes)))
    return np.maximum(solid, lum(im))


def plain(im, debris=.12, **_):
    """Side view fighters with little light on them. Drops faint grey smoke, sparks and loose bits."""
    a = bright(im); v = im.max(2); body = nd.binary_dilation(v > 32, iterations=6)
    a = np.where((v - im.min(2) < 22) & ~body & (v < 60), 0, a)
    a = np.where(pieces(nd.binary_dilation(a > .25, iterations=5), debris, 'biggest'), a, 0)
    return a, unmix(im, a), (v > 40) & (im[..., 0] - im[..., 2] < 40)


def glow(im, light="blue", debris=.12, lit_suit=False, **_):
    """Side view fighters with strong light: the body stays solid, streaks and glows are only as solid as they are bright.
    light: 'blue' (Talon) or 'red' (Red Widow, Shadow RAT). lit_suit: the body itself glows (Talon's zero suit)."""
    a = bright(im); r, g, b = im[..., 0], im[..., 1], im[..., 2]; v = im.max(2)
    a = np.where((v - im.min(2) < 22) & ~nd.binary_dilation(v > 32, iterations=6) & (v < 60), 0, a)
    if light == 'blue':
        q = (b + 6) / (r + 6); li = np.maximum(np.clip((q - 2.2) / 1.2, 0, 1) * np.clip((v - 30) / 40, 0, 1), np.clip((q - 2.2) / .8, 0, 1) * (v < 95) * (v > 8) * (r < 16))
    else:
        o = np.maximum(g, b); q = (r + 6) / (o + 6); li = np.maximum(np.clip((q - 3.2) / 1.5, 0, 1) * np.clip((v - 40) / 50, 0, 1), np.clip((q - 2.6) / .8, 0, 1) * (v < 80) * (v > 8) * (o < 14))
    li = nd.gaussian_filter(li, 2); core = nd.binary_closing(nd.binary_opening((li < .35) & (a > .3), iterations=3), iterations=7)
    core = pieces(core, .08, 'biggest') & ~nd.binary_opening((li > .5) & (v < 90), iterations=6)  # the second part: a glow's dark rim
    near = nd.gaussian_filter(nd.binary_dilation(core, iterations=3).astype(float), 1.5)
    a = a * near + np.minimum(a, np.clip((v - 12) / 236, 0, 1) ** .9) * (1 - near)
    a = np.where(pieces(nd.binary_dilation(a > .2, iterations=5), debris, 'biggest'), a, 0)
    return a, unmix(im, a), core & ((r < 170) | lit_suit)


def solid(im, cloth=False, holes=420, smoke=False, black=0, **_):
    """Front view characters and machines on true black: dark suits stay solid, red or blue light round them is see-through.
    cloth: she wears red, so only smooth red light is taken out. smoke: keep smoke and flames. black: the clip's black level, if not 0."""
    st = nd.generate_binary_structure(2, 1)
    grow = lambda seed, mask, n=0: nd.binary_dilation(seed, st, iterations=n, mask=seed | mask) if n else nd.binary_propagation(seed, st, mask=seed | mask)
    blur = lambda x, s: cv2.GaussianBlur(x.astype(np.float32), (0, 0), s)
    f = np.clip((im - black) * 255 / (255 - black), 0, 255).astype(np.float32); r, g, b = f[..., 0], f[..., 1], f[..., 2]; v = f.max(2); vb = blur(v, .8); h, w = v.shape
    teal = (b > r * 1.8) & (v > 12); red = (r > b * 2) & (r > g * 2) & (v > 10); rough = blur(np.abs(cv2.Laplacian(blur(v, 1), cv2.CV_32F)), 2.5)
    firm = nd.binary_opening((vb > 8) & ~((rough < .9) & (vb < 70)))
    p = np.pad(firm, 12); p[h + 12:] = np.pad(firm[-1:], ((0, 0), (12, 12)))
    p = cv2.morphologyEx(p.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    s = nd.binary_fill_holes(p)[12:h + 12, 12:w + 12]; s = (cv2.erode(s.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) | firm
    s = pieces(pieces(s, .01, 'biggest'), 60)
    smooth = blur(rough < (2.2 + v * .012), 2) > .55 if cloth else blur(rough < (2.6 + v * .03), 1.5) > .5
    lit = (teal | red) & smooth & (((r > g * 3.2) | teal) if cloth else (((r > g * 3.4) & (r > b * 3)) | teal))
    out = grow(~s, v < 17, 7); out = grow(out, lit); out = grow(out, v < 15, 9); out = grow(out, lit); out = grow(out, red & (vb < 60), 5); s &= ~out
    gaps = nd.binary_opening((vb < 4) & s, iterations=2)
    if gaps.any(): s &= ~nd.binary_dilation(pieces(gaps, holes), iterations=3, mask=v < 14)
    s = pieces(nd.binary_opening(s), 300)
    body = np.clip((blur(s, .9) - .25) / .6, 0, 1); li = np.clip((v - 13) / 205, 0, 1) * np.clip(blur((teal | red | (v > 150)) & ~s, 2) * 1.6, 0, 1)
    a = np.maximum(body, li); c = np.where((li > body)[..., None], np.clip(f / np.maximum(a[..., None], .02), 0, 255), f)
    if smoke:
        e = np.clip((v - 8) / 110, 0, 1); k = e > a; c = np.where(k[..., None], np.clip(f / np.maximum(e, .05)[..., None], 0, 255), c); a = np.maximum(a, e)
    return a, c, s


def light(im, **_):
    """Holograms, logos and effects with no body: alpha is brightness."""
    a = lum(im); return a, unmix(im, a), a > .35


STYLES = dict(plain=plain, glow=glow, solid=solid, light=light)


def fade(shape, top=14, bottom=8, sides=14):
    """1 inside, falling to 0 at the video's edge, so what leaves the picture ends softly. 0 turns a side off."""
    h, w = shape; y, x = np.arange(h), np.arange(w); f = lambda d, n: np.clip(d / n, 0, 1) if n else np.ones(len(d))
    return np.minimum(np.minimum(f(y, top), f(h - 1 - y, bottom))[:, None], f(np.minimum(x, w - 1 - x), sides)[None]) ** 1.5


def edges(a):
    """The sides of the video that the solid part touches."""
    s = a > .5; return [n for n, e in (('top', s[:3]), ('bottom', s[-3:]), ('left', s[:, :3]), ('right', s[:, -3:])) if e.any()]
