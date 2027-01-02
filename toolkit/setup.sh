#!/usr/bin/env bash
# One-time setup, on Linux or a Mac. Needs python3.
set -e
cd "$(dirname "$0")"
python3 -c 'import numpy, scipy, PIL, cv2' 2>/dev/null || {
  P="python3 -m pip install -q numpy scipy pillow opencv-python-headless"
  $P 2>/dev/null || $P --break-system-packages; }
command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null || {
  if command -v brew >/dev/null; then brew install ffmpeg; else sudo apt-get install -y ffmpeg; fi; }
python3 tests/test_kit.py
