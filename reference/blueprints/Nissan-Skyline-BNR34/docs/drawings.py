"""Read just the BNR34 elevation blocks, not the R32 in the same download."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import sys

import ezdxf
from ezdxf.path import make_path
from PIL import Image, ImageDraw

folder = Path(__file__).resolve().parents[1]
archive = folder.parent/'Nissan-Skyline-BNR32/auxiliary/skyline-dxf.zip'
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory() as tmp, ZipFile(archive) as source:
    cad = ezdxf.readfile(source.extract('skyline-dxf.dxf', tmp))
blocks = {b.dxf.name.split('（')[0]:b for b in cad.modelspace().query('INSERT')}
views = {}
for number,name in [('1','front'),('21','side'),('3','top'),('4','rear')]:
    block = blocks['BNR34-'+number]
    uv = (1190,560 if name=='top' else 735) if name in ('side','top') else (550,735)
    image = Image.new('L', (2400 if uv[0]==1190 else 1100,1120 if name=='top' else 800),255)
    pen = ImageDraw.Draw(image)
    paths = {}
    for item in block.virtual_entities():
        line = [p-block.dxf.insert for p in make_path(item).flattening(.1)]
        points = [(p.x-(2262.5 if name in ('side','top') else 0),p.y) for p in line]
        paths[item.origin_of_copy.dxf.handle] = points
        pen.line([(round(uv[0]+x/2),round(uv[1]-y/2)) for x,y in points],fill=0,width=2)
    views[name] = paths
    image.save(out/(name+'.png'))


def cuts(lines,z):
    return [a+(b-a)*(-z-x)/(y-x) for line in lines
            for (x,a),(y,b) in zip(line,line[1:]) if (x<=-z)!=(y<=-z)]


def write(name,rows):
    (out/name).write_text('[\n  '+',\n  '.join(json.dumps([round(v,2) for v in row]) for row in rows)+'\n]\n')


# Interpolate the door skin across the mirror instead of counting the housing.
plan = views['top'].values()
profile = []
for z in range(-2300,2251,50):
    left = max(cuts(plan,z))
    right = -min(cuts(plan,z))
    if 350<=z<=600:
        t = (z-300)/350
        left = max(cuts(plan,300))*(1-t)+max(cuts(plan,650))*t
        right = -min(cuts(plan,300))*(1-t)-min(cuts(plan,650))*t
    profile.append((z,max(cuts(views['side'].values(),z)),left,right))
write('profile.json',profile)
# Outside of the glass, ignoring subdivisions printed inside the opening.
side = views['side']
window = []
for z in range(-950,601,50):
    upper = cuts([side['184838']],z)
    lower = cuts([side['184834']],z)
    window.append((z,min(lower) if z>=-550 else min(upper),max(upper)))
write('side-window.json',window)
write('quarter.json',[(z,*sorted(cuts([side['18483C']],z))) for z in range(-2100,-600,50)])
