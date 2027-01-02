#!/usr/bin/env python3
"""Turns Leonardo clips into game sheets. README.md explains each step.

  python3 art.py look CLIPS [--every N]            numbered contact sheets, to see what each clip holds
  python3 art.py new RECIPE CLIPS --game GAME      start a recipe: lists the clips and measures them
  python3 art.py cut RECIPE CLIPS... [-m MOVE...]  cut the recipe's moves into sheets, with previews
  python3 art.py install RECIPE GAME_FOLDER        put the cut sheets into the game
  python3 art.py start SOURCE OUT.png [--frame N]  a start picture for Leonardo, from a clip or a picture

CLIPS is a folder of videos. Everything made on the way goes to work/, which is not kept."""
import argparse, json, os, sys
from kit import clips, cut, install, look, start

HERE = os.path.dirname(os.path.abspath(__file__))
def recipe(name): return name if name.endswith('.json') else f'{name}.json' if '/' in name else f'{HERE}/recipes/{name}.json'
def work(name): return f'{HERE}/work/{os.path.splitext(os.path.basename(name))[0]}'
def numbered(folder):
    v = clips.videos(folder)
    if not v: raise SystemExit(f'no videos in {folder}')
    return {f'{i + 1:02d}': p for i, p in enumerate(v)}


def new(a):
    f = recipe(a.recipe)
    if os.path.exists(f): raise SystemExit(f'{f} is already there')
    N = numbered(a.clips); G = cut.GAMES[a.game]; cams = {}; seen = {}
    for c, p in N.items():
        try: h, foot, mid = look.measure(p)
        except SystemExit as e: print(c, e); continue
        print(f'{c}  {os.path.basename(p)[-60:]}   stands {h} tall, feet at {foot[0]:.0f}, {foot[1]}')
        key = (round(h / 8), round(foot[0] / 8), round(foot[1] / 8)); cam = seen.setdefault(key, f'from-{c}')
        if cam not in cams: s = G['tall'] / h if 'tall' in G else .5; cams[cam] = dict(scale=round(s, 4), foot=foot, middle=[round((mid[0] - foot[0]) * s, 1), round((mid[1] - foot[1]) * s, 1)])
    R = dict(about='', game=a.game, clips={c: clips.md5(p) for c, p in N.items()}, defaults=dict(cutout='solid' if G.get('pages') else 'glow'), cameras=cams, moves={})
    if G.get('pages'): R.update(name=os.path.basename(a.recipe), box=[0, 0, 1344, 768], cameras={}); R['defaults'].update(scale=.5, cutoff=0, fade=dict(top=18, bottom=0, sides=0))
    os.makedirs(os.path.dirname(f) or '.', exist_ok=True); save(R, f); print(f'\n{f}\nNow fill in "moves". Cameras were measured on frame 0: keep only the ones where the fighter stands.')


def save(R, f):
    """One line per clip, camera and move, so changes are easy to read."""
    line = lambda v: json.dumps(v, ensure_ascii=False); o = []
    for k, v in R.items():
        o.append(f' "{k}": ' + ('{\n' + ',\n'.join(f'  "{n}": {line(x)}' for n, x in v.items()) + '\n }' if k in ('clips', 'cameras', 'moves') and v else line(v)))
    with open(f, 'w') as h: h.write('{\n' + ',\n'.join(o) + '\n}\n')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = p.add_subparsers(dest='do', required=True)
    c = s.add_parser('look'); c.add_argument('clips'); c.add_argument('--every', type=int); c.add_argument('--only', nargs='*', help='clip numbers'); c.add_argument('--out', default=f'{HERE}/work/look')
    c = s.add_parser('new'); c.add_argument('recipe'); c.add_argument('clips'); c.add_argument('--game', required=True, choices=list(cut.GAMES))
    c = s.add_parser('cut'); c.add_argument('recipe'); c.add_argument('clips', nargs='+'); c.add_argument('-m', '--moves', nargs='*', default=[]); c.add_argument('--no-preview', action='store_true')
    c = s.add_parser('install'); c.add_argument('recipe'); c.add_argument('game_folder')
    c = s.add_parser('start'); c.add_argument('source'); c.add_argument('out'); c.add_argument('--frame', type=int, default=0); c.add_argument('--tall', type=float, default=466)
    c.add_argument('--ref', nargs=2, metavar=('FILE', 'FRAME'), help='the same character standing, to take the size from'); c.add_argument('--lift', type=int, default=0, help='pixels off the floor, for poses in the air')
    a = p.parse_args()
    if a.do == 'look': N = numbered(a.clips); look.strips({k: N[k] for k in a.only or N}, a.out, a.every)
    if a.do == 'new': new(a)
    if a.do == 'cut':
        cut.run(cut.load(recipe(a.recipe)), a.clips, work(a.recipe), a.moves)
        if not a.no_preview: look.preview(work(a.recipe))
    if a.do == 'install': install.install(work(a.recipe), a.game_folder)
    if a.do == 'start': start.make(a.source, a.out, a.frame, a.tall, (a.ref[0], int(a.ref[1])) if a.ref else None, a.lift)


if __name__ == '__main__': main()
