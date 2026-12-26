"""Build this JDM Type R from the four Honda elevations. See ../README.md."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import EarlyTypeRDrawing, build


class Drawing(EarlyTypeRDrawing):
    code = 'LA-DC5'
    views = 'Honda • 2001.07.02 • Integra Type R'
    id = 'dc5'
    title = '2001 日规 Integra Type R 前期'
    drawings = 'Honda am_it0107074–077 • 2001.07.02'
    blend = 'DC5.blend'


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
