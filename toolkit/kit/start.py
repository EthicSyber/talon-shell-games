"""Start pictures for Leonardo: one character on plain black, at a known size and with room round them."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from . import clips
from .cutouts import pieces

W, H, CX, FLOOR = 1376, 768, 640, 736


def grab(src, n):
    return clips.read(src, [n])[n] if src.lower().endswith(('.mp4', '.mov')) else np.asarray(Image.open(src).convert('RGB')).astype(np.float32)


def clean(im):
    k = nd.binary_fill_holes(pieces(nd.binary_closing(im.max(2) > 26, iterations=3), .02, 'biggest'))
    a = np.clip(nd.gaussian_filter(nd.binary_dilation(k, iterations=5).astype(np.float32), 1.5), 0, 1); y, x = np.where(k.any(1))[0], np.where(k.any(0))[0]
    if not len(y): raise SystemExit('that picture is black')
    return np.clip(im - 3, 0, 255) * a[..., None], (x[0], y[0], x[-1] + 1, y[-1] + 1)


def make(src, out, n=0, tall=466, ref=None, lift=0):
    """tall: height of the standing character in the new picture. ref: (file, frame) of them standing, when this pose is not."""
    im, b = clean(grab(src, n)); rb = clean(grab(*ref))[1] if ref else b; s = tall / (rb[3] - rb[1])
    x0, y0, x1, y1 = max(b[0] - 8, 0), max(b[1] - 8, 0), min(b[2] + 8, im.shape[1]), min(b[3] + 8, im.shape[0])
    c = Image.fromarray(im[y0:y1, x0:x1].astype(np.uint8)); c = c.resize((round(c.width * s), round(c.height * s)), Image.LANCZOS)
    x, y = round(CX - ((b[0] + b[2]) / 2 - x0) * s), round(FLOOR - lift - (b[3] - y0) * s)
    if min(x, y) < 0 or x + c.width > W: print('Warning: the character does not fit the picture. Use a smaller --tall.')
    o = Image.new('RGB', (W, H)); o.paste(c, (x, y)); os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True); o.save(out)
    print(f'{out}: scale {s:.3f}, feet at {CX}, {FLOOR - lift}')
