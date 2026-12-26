"""Build the JDM 96 spec.R with the matching Honda Type R body drawings."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc2 import build


class Drawing:
    early = True
    code = 'E-DC2'
    views = 'Honda • Integra Type R • 1995.08'
    images = dict(front=(151.1,175.3,200.4/1.695), rear=(156.6,182,202/1.695),
                  side=(302,217.9,308.2/2.570), top=(15+2200*521/4380,128,521/4.380))
    id = 'dc2r96'
    title = '1995 日规 Integra Type R DC2 96 spec.R'
    drawings = 'Honda Fact Book 008-001–004'
    blend = 'DC2-1995.blend'
    wheelbase = 2570
    tracks = [1480,1470]
    half_width = 847.5
    nose = 2200
    rear = 2180
    height = 1320
    envelope = [(-.968,.968),(-nose/1000,rear/1000),(.155,height/1000)]
    outlet = (-.395,.275)


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
