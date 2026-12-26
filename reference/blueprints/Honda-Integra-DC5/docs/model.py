"""Build this JDM Type R from the four Honda elevations. See ../README.md."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import build


class Drawing:
    code = 'LA-DC5'
    views = 'Honda • 2001.07.02 • Integra Type R'
    # Origin (u, v) in the original EPS crops, then pixels per metre.
    images = dict(front=(837,963.5,1214/1.725), rear=(1030,1429.5,1804/1.725),
                  side=(1640.5,1192,1815/2.570), top=(2+2210*3188/4385,723,3188/4.385))
    id = 'dc5'
    title = '2001 日规 Integra Type R 前期'
    drawings = 'Honda am_it0107074–077 • 2001.07.02'
    blend = 'DC5.blend'
    nose = 2210


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
