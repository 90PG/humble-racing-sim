"""Build this JDM Type S from the four Honda elevations. See ../README.md."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import TypeSDrawing, build


class Drawing(TypeSDrawing):
    code = 'ABA-DC5 Type S'
    views = 'Honda • 2004.09.16 • Integra Type S'
    id = 'dc5s'
    title = '2004 日规 Integra Type S 5MT'
    drawings = 'Honda am_it0409050–053 • 2004.09.16'
    blend = 'DC5-Type-S.blend'


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
