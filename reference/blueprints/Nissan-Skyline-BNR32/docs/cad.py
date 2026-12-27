"""Render only the BNR32 blocks at 0.5 px/mm (ezdxf and Pillow)."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import ezdxf
from ezdxf.path import make_path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as tmp, ZipFile(root/'auxiliary/skyline-dxf.zip') as archive:
    drawing = ezdxf.readfile(archive.extract('skyline-dxf.dxf', tmp))
blocks = {b.dxf.name.split('（')[0]:b for b in drawing.modelspace().query('INSERT')}
stations = json.loads((root/'docs/stations.json').read_text())
samples = {}
for index, name in enumerate(('front','side','top','rear'),1):
    block = blocks['BNR32-'+str(index)]
    u,v,k = stations['images'][name]
    size = dict(front=(1100,800),rear=(1100,800),top=(2400,1120),side=(2400,800))[name]
    image = Image.new('L',size,255)
    pen = ImageDraw.Draw(image)
    for entity in block.virtual_entities():
        vertices = []
        for point in make_path(entity).flattening(.25):
            x,y,_ = point-block.dxf.insert
            if name in ('side','top'):
                x -= 2255
            vertices.append((round(u+x*k/1000),round(v-y*k/1000)))
        pen.line(vertices,fill=0,width=2)
    image.save(root/(name+'.png'))
    if name in ('top','side'):
        # Intersections in source coordinates, before rasterisation.
        paths = [[p-block.dxf.insert for p in make_path(e).flattening(.25)]
                 for e in block.virtual_entities()]
        for z in range(-2250,2251,50):
            u = 2255-z
            y = max(a.y+(b.y-a.y)*(u-a.x)/(b.x-a.x) for path in paths
                    for a,b in zip(path,path[1:]) if (a.x<u)!=(b.x<u))
            if name=='top':
                # Interpolate the door skin under the projecting mirror.
                y = {350:857,400:856,450:855}.get(z,y)
            samples.setdefault(z,[]).append(round(y))
with (root/'docs/profile.json').open('w') as dest:
    rows = [json.dumps([z,h,x]) for z,(h,x) in samples.items()]
    dest.write('[\n  '+',\n  '.join(rows)+'\n]\n')
