"""Build this JDM Type R from the four Honda elevations. See ../README.md."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import build


class Drawing:
    code = 'ABA-DC5'
    views = 'Honda • 2004.09.16 • Integra Type R'
    # Ground line and centreline or axle midpoint in the unscaled EPS crops.
    images = dict(front=(812,960,1180/1.725), rear=(764,949,1185/1.725),
                  side=(1253,1026.5,1433/2.570), top=(2.5+2200*2519/4385,568,2519/4.385))
    id = 'dc5fl'
    title = '2004 日规 Integra Type R 后期'
    drawings = 'Honda am_it0409054–057 • 2004.09.16'
    blend = 'DC5-2004.blend'
    nose = 2200


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
