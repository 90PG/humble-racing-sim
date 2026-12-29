"""Export a calibrated GC8 body via tools/blender-bg.py -- <output dir>."""
import sys
from pathlib import Path

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(folder.parent))
from impreza_gc8 import build, TypeR

build(TypeR,folder,Path(sys.argv[sys.argv.index('--')+1]).resolve())
