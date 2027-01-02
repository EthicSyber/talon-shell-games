"""Puts cut sheets into a game's folder."""
import json, os, shutil


def replace(path, text):
    with open(path + '.new', 'w') as f: f.write(text)
    os.replace(path + '.new', path)


def install(out, game_dir):
    J = json.load(open(f'{out}/frames.json')); S = J['sheets']; game = J['game']; compact = lambda v: json.dumps(v, separators=(',', ':'))
    def copy(names, to):
        for n in names: shutil.copyfile(f'{out}/{n}.webp', f'{to}/{n}.webp')
    if game == 'mirror-match':
        f = f'{game_dir}/source/atlas.json'
        if not os.path.exists(f): raise SystemExit('Mirror Match needs its source/ folder, which is in the project files and not in the site repository.')
        A = json.load(open(f)); old = set(A['anims']); copy(S, f'{game_dir}/source/sheets')
        for n, r in S.items(): A['anims'][n] = dict(file=f'sprites/{n}.webp', n=len(r), cols=1, cw=369, ch=369, ox=0, oy=0, r=r)
        replace(f, json.dumps(A)); after = 'Next: use the sheets in js/fighters/, then run tools/frames.mjs and tools/pack.py as its README says.'
    elif game == 'arcade':
        f = f'{game_dir}/js/atlas.js'; L = open(f).read().splitlines(True); name = lambda l: l.split(':')[0].strip(); end = max(i for i, l in enumerate(L) if l.strip() == '};')
        old = {name(l) for l in L}; new = [f'  {n}: {compact(r)},\n' for n, r in S.items()]; copy(S, f'{game_dir}/sprites')
        replace(f, ''.join([l for l in L[:end] if name(l) not in S] + new + L[end:])); z = f'{game_dir}/tools/zero.json'
        if os.path.exists(z): replace(z, compact({**json.load(open(z)), **S}))  # tools/pack.py keeps what is listed here
        after = 'Next: use the sheets in js/.'
    else:
        f = f'{game_dir}/art/enemies.json'; A = json.load(open(f)); old = set(A)
        for k, v in S.items():
            for i in range(v['n'], A.get(k, {}).get('n', 0)): os.remove(f'{game_dir}/art/{k}_{i}.webp')
            copy([f'{k}_{i}' for i in range(v['n'])], f'{game_dir}/art'); A[k] = v
        replace(f, compact(A)); after = 'Next: a new enemy also needs its entry in js/foes.js.'
    print(f'{game}: replaced {sorted(set(S) & old) or "nothing"}, added {sorted(set(S) - old) or "nothing"}. {after}')
