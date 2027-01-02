"""Checks the whole toolkit on a small made-up clip, in a few seconds. Needs no art: python3 tests/test_kit.py"""
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT)
from kit import clips, cut, install, look, sheets, start


def film(path, n=12, jump=0):
    """A grey figure 300 tall with a blue light beside it, feet at 200, 340. With jump it rises and comes down."""
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '480x360', '-r', '24', '-i', '-', '-c:v', 'libx264', '-crf', '8', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for i in range(n):
        im = np.zeros((360, 480, 3), np.uint8); up = round(jump * np.sin(i / (n - 1) * np.pi)); im[40 - up if up < 40 else 0:341 - up, 170:231] = (120, 110, 105); im[150 - up:170 - up, 240:300] = (10, 120, 250); p.stdin.write(im.tobytes())
    p.stdin.close(); assert p.wait() == 0


def main():
    assert list(clips.parts('01:0-8/4,11 ~02:3')) == [('', '01', [0, 4, 8, 11]), ('~', '02', [3])]
    rng = np.random.default_rng(1); sizes = [(int(a), int(b)) for a, b in rng.integers(20, 300, (80, 2))]; at, n = sheets.spots(sizes, 1024); used = np.zeros((n, 1024, 1024), np.uint8)
    for (w, h), (p, x, y) in zip(sizes, at): assert x + w <= 1024 and y + h <= 1024; used[p, y:y + h, x:x + w] += 1
    assert used.max() == 1, 'frames overlap on a sheet'
    with tempfile.TemporaryDirectory() as T:
        src = f'{T}/clips'; os.mkdir(src); film(f'{src}/take-0.mp4'); film(f'{src}/take-0-10.mp4', 14, 30); film(f'{src}/take-0-2.mp4', 13)
        V = clips.videos(src); assert [clips.probe(v)[2] for v in V] == [12, 13, 14], 'takes are out of order'
        h, foot, mid = look.measure(V[0]); assert abs(h - 300) < 4 and abs(foot[0] - 200) < 4 and abs(foot[1] - 340) < 4, (h, foot)
        ids = {'01': clips.md5(V[0]), '03': clips.md5(V[2])}; cam = dict(scale=.5, foot=[200, 340], middle=[0, -75])
        os.rename(V[0], f'{src}/renamed.mp4')  # clips are known by their content
        for style in ('plain', 'glow'):
            R = dict(id='t', game='arcade', clips=ids, cameras={'c': cam}, defaults=dict(cutout=style), moves={'t_idle': dict(camera='c', frames='01:0-8/4'), 't_jump': dict(camera='c', frames='~03:0-13')})
            out = f'{T}/{style}'; S = cut.run(R, [src], out); r = S['t_idle'][0]; assert abs(r[3] - 150) < 4 and abs(r[5] + 150) < 4, r
            assert max(q[5] for q in S['t_jump']) - min(q[5] for q in S['t_jump']) < 4, 'a centred jump should stay at one height'
            look.preview(out)
        im = np.asarray(Image.open(f'{out}/t_idle.webp').convert('RGBA')); assert im[80, 30, 3] > 250 and im[2, r[2] - 8, 3] == 0
        g = f'{T}/arcade'; os.makedirs(f'{g}/js'); os.makedirs(f'{g}/sprites'); open(f'{g}/js/atlas.js', 'w').write('// a\nexport const ATLAS = {\n  old: [[1]],\n  t_idle: [[2]],\n};\n')
        install.install(out, g); t = open(f'{g}/js/atlas.js').read(); assert 'old: [[1]]' in t and '[[2]]' not in t and t.count('t_idle:') == 1 and t.endswith('};\n')
        m = f'{T}/mm'; os.makedirs(f'{m}/source/sheets'); json.dump(dict(k=1, anims={'x': {}}), open(f'{m}/source/atlas.json', 'w')); J = json.load(open(f'{out}/frames.json')); J['game'] = 'mirror-match'; json.dump(J, open(f'{out}/frames.json', 'w'))
        install.install(out, m); A = json.load(open(f'{m}/source/atlas.json')); assert A['k'] == 1 and set(A['anims']) == {'x', 't_idle', 't_jump'} and A['anims']['t_idle']['n'] == 3
        R = dict(id='b', name='foe', game='bridge-shooter', box=[0, 0, 1, 1], clips=ids, defaults=dict(cutout='solid', scale=.5, cutoff=0, head=[200, 60], fade=dict(top=18, bottom=0, sides=0)), moves={'idle': dict(frames='01:0-8/4')})
        cut.run(R, [src], f'{T}/b'); look.preview(f'{T}/b'); b = f'{T}/bridge'; os.makedirs(f'{b}/art'); json.dump({'foe': dict(n=2), 'x': {}}, open(f'{b}/art/enemies.json', 'w')); open(f'{b}/art/foe_1.webp', 'w').close()
        install.install(f'{T}/b', b); A = json.load(open(f'{b}/art/enemies.json')); assert set(A) == {'foe', 'x'} and len(A['foe']['a']['idle'][0]) == 9 and not os.path.exists(f'{b}/art/foe_1.webp')
        start.make(V[2], f'{T}/s.png', 0, 466); s = np.asarray(Image.open(f'{T}/s.png')).max(2) > 60; y = np.flatnonzero(s[:, 560:660].any(1)); assert s.shape == (768, 1376) and abs(y[-1] - 735) < 4 and abs(y[-1] - y[0] - 466) < 8, y
        for bad in (dict(frames='09:0', camera='c'), dict(frames='01:99', camera='c')):
            try: cut.run({**R, 'game': 'arcade', 'cameras': {'c': cam}, 'moves': {'z': bad}}, [src], f'{T}/z')
            except SystemExit: pass
            else: raise AssertionError('a wrong clip or frame must stop the cut')
    for f in sorted(os.listdir(f'{ROOT}/recipes')): R = cut.load(f'{ROOT}/recipes/{f}'); [list(clips.parts(m['frames'])) for m in R['moves'].values()]
    print('The toolkit works.')


if __name__ == '__main__': main()
