"""Build the 2001 JDM iS 5MT from Honda am_it0107078–081. See ../README.md."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import build


class Drawing:
    id = 'dc5is'
    title = '2001 日规 Integra iS 5MT'
    code = 'LA-DC5 iS'
    views = 'Honda • 2001.07.02 • Integra iS'
    drawings = 'Honda am_it0107078–081 • 2001.07.02'
    blend = 'DC5-iS.blend'
    paint = 'b7c0c5'
    nose = 2210
    tracks = 1485
    outlet = (-.439,.251)
    envelope = [(-.984,.984),(-2.210,2.175),(.160,1.400)]
    # Origin on each uncropped EPS rendering and pixels per metre.
    images = dict(front=(834.75,967.5,1219/1.725), rear=(1030.5,1421.5,1787/1.725),
                  side=(1645.25,1187,1822.5/2.570), top=(2+2210*3195/4385,730.25,3195/4.385))


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
