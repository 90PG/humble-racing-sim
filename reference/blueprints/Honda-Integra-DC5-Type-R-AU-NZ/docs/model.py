"""Build the Australian and NZ 6MT using the common early Type R panels."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import EarlyTypeRDrawing, build


class Drawing(EarlyTypeRDrawing):
    id = 'dc5raunz'
    code = 'DC5'
    market = 'AU/NZ'
    title = '2001 澳新 Integra Type R 前期'
    views = 'Honda • Type R common elevations • AU/NZ'
    drawings = 'Honda am_it0107074–077 • Honda AU 03YM • Honda NZ • CAMS 3-09-015'
    blend = 'DC5-Type-R-AU-NZ.blend'
    paint = 'b63132'
    tracks = 1485
    # Keep the same sheet metal. Local ride height puts the roof at 1400 mm.
    lift = 15
    outlet = (-.436,.275)
    envelope = [(-.984,.984),(-2.210,2.175),(.163,1.400)]
    # Move the datum on the three vertical references. The plan is unchanged.
    images = {name:(u,v if name=='top' else v+.015*scale,scale)
              for name,(u,v,scale) in EarlyTypeRDrawing.images.items()}


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
