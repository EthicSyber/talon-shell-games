# Art toolkit

Turns Leonardo clips into the art the games use. One set of tools for Mirror Match, Talon Shell Arcade and Bridge Shooter.

    bash setup.sh        once per computer: installs what is needed, then tests the toolkit

## From clips to game

1. `python3 art.py look CLIPS` makes a numbered contact sheet of each clip in `work/look/`. Look at them to see which move each clip
   holds and at which frames it starts and ends. `--only 06 08 --every 4` shows chosen clips closely.
2. `python3 art.py new NAME CLIPS --game mirror-match` (or `arcade`, `bridge-shooter`) starts `recipes/NAME.json`: every clip by number,
   and a measured camera for each way the clips are framed. Delete cameras measured on a clip that does not open on a standing pose.
3. Write the moves into the recipe (below).
4. `python3 art.py cut NAME CLIPS` cuts them. `-m MOVE` redoes single moves. Look at `work/NAME/preview/`: a picture and a GIF per move.
   The green line is the floor, the grey line the foot point. Frames listed as touching a side were cut off by the video.
5. `python3 art.py install NAME GAME_FOLDER` puts them in the game and says what is left to do there.

`python3 art.py start SOURCE OUT.png` makes a start picture for Leonardo from a clip or a picture: 1376 x 768, black, feet at 640, 736.
For a pose that is not standing, add `--ref FILE FRAME` with the same character standing, so the size is right. `--lift 130` is for the
air. `--tall 466` (the default) is 1.5 times Mirror Match's size; use `--tall 373` for jumps, which need more room.

## Recipes

    "clips":    {"07": "<md5>"}                     found by content, so clips can be renamed or moved
    "defaults": {"cutout": "glow"}                  options for every move
    "cameras":  {"rw12": {"scale": 0.833, "foot": [642, 727], "middle": [0, -168], "light": "red"}}
    "moves":    {"rw_jump": {"camera": "rw12", "frames": "07:0-28/4 ~07:35,42,50 07:180-210/6"}}

`frames` is `clip:frames`, several with spaces between. Frames count from 0; `0-28/4` is every 4th. In front of a part:
- nothing: the feet stay where the camera says.
- `~` puts the middle of the body at `middle` in every frame. For the air, when the game adds the height.
- `^` does that once for the whole part, so movement inside it stays.
- `=` lines it up sideways only, once. For runs and slides that are not in the centre of the video.

`scale` is sheet pixels per video pixel, `foot` is in video pixels, `middle` in sheet pixels from the foot. A standing fighter is 311 tall
in Mirror Match and 250 in the arcade. Options go in defaults, a camera or a move; the nearest one wins:

| option | for |
|---|---|
| `cutout` | `plain`: side view, little light. `glow`: side view with slashes and glows. `solid`: front view characters and machines. `light`: holograms and effects with no body |
| `light` | `glow` only: `blue` (Talon) or `red` (Red Widow, Shadow RAT) |
| `lit_suit` | `glow` only: the body itself shines (the zero suit) |
| `cloth` | `solid` only: she wears red, keep it |
| `smoke` | `solid` only: keep smoke and fire |
| `black` | `solid` only: the clip's black level when it is not 0 |
| `holes` | `solid` only: black gaps bigger than this many pixels are cut open |
| `debris` | pieces smaller than this share of the body are dropped (0.12) |
| `single` | keep only the biggest piece |
| `cutoff` | alpha below this is cleared (14, of 255) |
| `fade` | `{"top": 14, "bottom": 8, "sides": 14}`: how softly art ends at the video's edge |
| `head` | bridge shooter: where the head is in frame 0, followed for aiming. It can lose a head that is hidden or falls fast |

## What is where

- `recipes/`: `jacket-red-widow-moves`, `shadow-rat-moves` (Mirror Match) and `bridge-*` (Bridge Shooter's enemies) remake art that is in the
  games now. Copy one as a start for similar clips.
- `kit/cutouts.py`: the cutout styles. A clip that none of them cuts well gets a new option or style there, not its own script.
- `kit/cut.py` cutting, `kit/sheets.py` packing, `kit/install.py` each game's format, `kit/look.py` contact sheets and previews.
- `work/` is scratch. Clips and work files are never put in the repository.

Still cut by scripts of their own, in each game's `tools/` folder in the project files: Shadow RAT's raised swords (`cut.py` rebuilds blades
that leave the video), the zero suit (`cut-zero.py`, in two games), Red Widow's first moves, Talon's extra moves, the black widow creatures,
the RAT Nexus, Talon herself in Bridge Shooter, and the new ultimate Red Widow. Move one into a recipe when its clips are next worked on.
Mirror Match needs its `source/` folder, which is only in the project files.

## Clips that cut well

Flat black background, no floor glow, dust or camera movement. 1344 x 768, whole body in view with room above and in front. One move per clip,
starting and ending on the same standing pose, from the same start picture as the other clips of that costume.

After changing the toolkit, run `python3 tests/test_kit.py`.
