"""Rebuild the two 2008 elevations and sample their *source* curves.

Requires 7zz, ezdxf and Pillow. Keep the original orthographic planes.
The side uses both wheel centres. The plan has no axles and uses the
specified length, nose and centreline. All game-space dimensions are mm.
"""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import ezdxf
from ezdxf import path
from PIL import Image, ImageDraw


root = Path(__file__).resolve().parents[1]
cfg = json.loads((root / 'docs/stations.json').read_text())
length, width, height, wheelbase, overhang = cfg['size']
with TemporaryDirectory() as tmp:
    subprocess.run(['7zz', 'e', str(root/'source-R35_DXF.lzh'), 'R35_DXF.dxf'], cwd=tmp, check=True)
    drawing = ezdxf.readfile(Path(tmp)/'R35_DXF.dxf')

# The two views are separated by several metres of white space in the DXF.
curves = {e.dxf.handle: list(path.make_path(e).flattening(.12, 8)) for e in drawing.modelspace()}
axles = sorted(e.dxf.center.x for e in drawing.modelspace().query('CIRCLE') if e.dxf.radius == 254)
assert abs(axles[1] - axles[0] - wheelbase) < .01
middle = sum(axles)/2
side = [p for p in curves.values() if p[0].y < 14500]
plan = [p for p in curves.values() if p[0].y > 14500]
floor = min(p.y for line in side for p in line)
x = [p.x for line in plan for p in line]
y = [p.y for line in plan for p in line]
scale = length/(max(x)-min(x))
centre = (min(y)+max(y))/2
nose = wheelbase/2 + overhang
front = min(x)


def elevation(line):
    return [(middle-p.x, p.y-floor) for p in line]


views = {
    'side': [elevation(line) for line in side],
    'top': [[(nose-(p.x-front)*scale, (p.y-centre)*scale) for p in line] for line in plan]
}
for name, paths in views.items():
    u, v, ppm = cfg['images'][name]
    size = 2420, (780 if name == 'side' else 1080)
    image = Image.new('L', size, 255)
    pen = ImageDraw.Draw(image)
    for line in paths:
        pen.line([(round(u-z*ppm/1000), round(v-h*ppm/1000)) for z,h in line], fill=0, width=2)
    image.save(root/(name+'.png'))


def section(lines, z):
    return [a+(b-a)*(z-u)/(v-u) for line in lines
            for (u,a),(v,b) in zip(line,line[1:]) if (u<z) != (v<z)]


# Use both body edges in plan. The door strokes stop beneath the mirrors.
rows = []
for z in range(-2300, 2301, 50):
    if 200 <= z <= 400:
        # Where the mirror stalk interrupts the door stroke, carry the
        # adjacent unoccluded section across the overlap.
        def door(t):
            return max(abs(w) for w in section(views['top'], t))
        left = right = door(150) + (door(450)-door(150))*(z-150)/300
    else:
        plan_cut = section(views['top'], z)
        left, right = max(plan_cut), -min(plan_cut)
    rows.append([z, round(max(section(views['side'], z))), round(left), round(right)])
assert abs(max(row[1] for row in rows) - height) <= 1
assert abs(max(max(row[2:]) for row in rows)*2 - width) <= 3


def save(name, rows):
    (root/'docs'/name).write_text('[\n  '+',\n  '.join(map(json.dumps,rows))+'\n]\n')


save('profile.json', rows)

# The long arc starts over the wing outlet and flattens towards the lamps.
# Stop before the short return into the rear light panel.
crease = elevation(curves['27E1D'])
save('waist.json', [[z, round(max(section([crease],z)))] for z in range(900,-1901,-50)])

# Across the outlet, read both diagonal lips at the same height.
lips = [[(h,z) for z,h in elevation(curves[key])] for key in ('27DCB','27E20')]
save('side-vent.json', [[h, *sorted(map(round,section(lips,h)))] for h in range(400,701,50)])

# Use the glass outline in the unmodified DXF, excluding the painted roof
# rail and the door cut. Only the mirror masks a section of the lower edge.
upper = [elevation(curves[h]) for h in ('27DF6','27DFA','27DF2','27DF5','27DF1','27DFC')]
sill = elevation(curves['27DDB'])
corner = upper[-1][-1]
assert round(corner[0]) == 557 and round(sill[0][0]) == 217
lower = [sill, [sill[0], corner]]
windows = []
for z in range(-1050, 551, 50):
    bottom, top = min(section(lower, z)), max(section(upper, z))
    assert top > bottom
    windows.append([z, round(bottom), round(top)])
save('side-window.json', windows)
