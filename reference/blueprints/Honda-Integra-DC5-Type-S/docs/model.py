"""Build this JDM Type S from the four Honda elevations. See ../README.md."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc5 import build


class Drawing:
    code = 'ABA-DC5 Type S'
    views = 'Honda • 2004.09.16 • Integra Type S'
    # Ground line and centreline or axle midpoint in the unscaled EPS crops.
    images = dict(front=(812,968,1189/1.725), rear=(762.5,947,1181/1.725),
                  side=(1240.25,1019.5,1418.5/2.570), top=(2.5+2200*2522/4385,568.5,2522/4.385))
    id = 'dc5s'
    title = '2004 日规 Integra Type S 5MT'
    drawings = 'Honda am_it0409050–053 • 2004.09.16'
    blend = 'DC5-Type-S.blend'
    nose = 2200


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
