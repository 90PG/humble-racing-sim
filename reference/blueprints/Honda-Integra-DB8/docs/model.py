"""Build the JDM 98 spec.R with the matching Honda Type R body drawings."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from integra_dc2 import build


class Drawing:
    early = False
    code = 'E-DB8'
    views = 'Honda • Integra Type R • 1995.08'
    images = dict(front=(148.5,178.5,200/1.695), rear=(150.1,184,202/1.695),
                  side=(304.7,207.8,313/2.620), top=(15+2225*537/4525,128,537/4.525))
    id = 'db8'
    title = '1998 日规 Integra Type R DB8 98 spec.R'
    drawings = 'Honda Fact Book 008-005–008'
    blend = 'DB8.blend'
    wheelbase = 2620
    tracks = [1480,1485]
    half_width = 847.5
    nose = 2225
    rear = 2300
    height = 1365
    envelope = [(-.968,.968),(-nose/1000,rear/1000),(.165,height/1000)]
    outlet = (-.395,.285)


if __name__ == '__main__':
    build(Drawing, folder, Path(sys.argv[sys.argv.index('--')+1]).resolve())
