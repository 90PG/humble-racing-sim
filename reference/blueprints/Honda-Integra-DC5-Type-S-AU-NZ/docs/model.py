"""Build the AU/NZ Type S on the common Honda body with the factory sunroof. See ../README.md."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import TypeSDrawing, build


class Drawing(TypeSDrawing):
    code = 'DC5 Type S'
    market = 'AU/NZ'
    paint = '23569a'
    views = 'Honda • Type S common elevations • 06YM AU/NZ'
    id = 'dc5saunz'
    title = '2005 澳新 Integra Type S 6MT'
    drawings = 'Honda am_it0409050–053 • Honda Australia 06YM pp. 3–5'
    blend = 'DC5-Type-S-AU-NZ.blend'


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
