#!/bin/zsh
# Refresh one national snapshot, derive the road terrain and run the regional checks.
set -e
cd "$(dirname "$0")/.."
PY=.map-cache/nz-survey-build/bin/python
if [ ! -x "$PY" ]; then
  if command -v uv >/dev/null; then
    uv venv .map-cache/nz-survey-build --python 3.11
    uv pip install --python "$PY" -r tools/nz-map-requirements.txt
  else
    python3.11 -m venv .map-cache/nz-survey-build
    "$PY" -m pip install -r tools/nz-map-requirements.txt
  fi
fi
"$PY" tools/nz_map.py update "$@"
"$PY" tools/nz-map-land.py
node build.js
