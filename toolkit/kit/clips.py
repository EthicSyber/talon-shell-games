"""Finding clips and reading frames from them. Frames count from 0."""
import hashlib, os, re, subprocess
import numpy as np


def md5(path):
    h = hashlib.md5()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()


def order(path):
    """Leonardo ends its file names in a take number: sort 2 before 10, and the one with no number first."""
    name = os.path.splitext(os.path.basename(path))[0]; m = re.search(r'-(\d+)$', name)
    return name[:m.start()] if m else name, int(m[1]) if m else -1


def videos(folder):
    out = []
    for d, _, fs in os.walk(folder):
        out += [os.path.join(d, f) for f in fs if f.lower().endswith(('.mp4', '.mov')) and not f.startswith('._')]
    return sorted(out, key=order)


def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
                        'stream=width,height,nb_read_packets', '-of', 'csv=p=0', path], capture_output=True, text=True, check=True)
    w, h, n = r.stdout.strip().split(',')[:3]
    return int(w), int(h), int(n)


def read(path, want):
    """{frame number: RGB picture as float32} for the wanted frames."""
    w, h, n = probe(path); want = set(want); out = {}
    if want and max(want) >= n: raise SystemExit(f'{os.path.basename(path)} has {n} frames, so there is no frame {max(want)}')
    p = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    for i in range(max(want, default=-1) + 1):
        b = p.stdout.read(w * h * 3)
        if len(b) < w * h * 3: break
        if i in want: out[i] = np.frombuffer(b, np.uint8).reshape(h, w, 3).astype(np.float32)
    p.kill(); p.wait(); p.stdout.close()
    if want - set(out): raise SystemExit(f'{os.path.basename(path)}: could not read frames {sorted(want - set(out))}')
    return out


def parts(text):
    """'06:0,8,16-40/4 ~07:3' -> (how, clip, frames). a-b/s is every s-th frame from a to b."""
    for part in text.split():
        how = part[0] if part[0] in '~^=' else ''
        clip, spec = part[len(how):].split(':'); out = []
        for r in spec.split(','):
            a, _, b = r.partition('-'); b, _, s = b.partition('/')
            out += range(int(a), int(b or a) + 1, int(s or 1))
        yield how, clip, out
