"""Project the game mesh onto the unmodified Y1A sheets. Requires Node, NumPy and Pillow."""
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
game = root.parents[2] / 'src/js/simulation/vehicle-dynamics/taycan-mesh.mjs'
mesh = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    'import {taycanMesh} from "./taycan-mesh.mjs"; console.log(JSON.stringify(taycanMesh))',
], cwd=game.parent))
xyz = np.array(mesh.pop('xyz')).reshape(-1, 3)
groups = {name: np.array(ids).reshape(-1, 3) for name, ids in mesh.items() if name!='glassNormals'}
# Origin in source pixels, pixels/mm, horizontal, vertical and viewing axes.
views = {
    'side': ((456,378), 528/2900, (-3,-2,1)),
    'front': ((228,381), 362/1966, (1,-2,3)),
    'top': ((462,222), 350/1966, (-3,1,2)),
    'rear': ((228,338), 360/1966, (-1,-2,-3)),
}
# Independent pixel readings from the drawings. Compare projected bounding
# boxes without stretching views or adjusting the scale to individual parts.
targets = {
    'front': {'head': (60,238,396,267)},
    'rear': {'tail': (67,173,385,188), 'backlight': (128,107,325,144)},
    'side': {'window': (319,141,701,211), 'tail': (802,212,886,230)},
    'top': {'backlight': (696,128,788,316), 'screen': (276,77,406,367)},
}
colors = {'head':'#ec9000', 'tail':'#ec1c47', 'glass':'#009aa4',
          'grille':'#253750', 'trim':'#476685'}
# Trace complete front and rear screens from their centreline vertices.
glass = groups['glass']
cross = np.any(xyz[glass,0]==0,axis=1)
while True:
    adjacent = np.isin(glass,glass[cross]).any(1)
    if np.array_equal(adjacent,cross):
        break
    cross = adjacent
screen = glass[cross & (xyz[glass,2].min(1)>0)]
backlight = glass[cross & (xyz[glass,2].max(1)<0)]
window = glass[~cross & (xyz[glass,0].min(1)>0)]
images = []
for name,(origin,scale,axes) in views.items():
    coords = xyz[:,np.abs(axes)-1] * np.sign(axes)
    uv = coords[:,:2]*scale + origin
    selections = dict(groups, backlight=backlight,screen=screen,window=window)
    for part,target in targets[name].items():
        points = uv[selections[part].ravel()]
        bounds = np.r_[points.min(0),points.max(0)]
        print(name,part,'edge offsets (px)',np.round(bounds-target,1))
    # Rasterise front-facing facets at double resolution with depth testing,
    # so the opposite windows and the wheel tubs cannot obscure the outlines.
    ref = Image.open(root/f'{name}.png').convert('RGB')
    size = tuple(2*n for n in ref.size)
    depth = np.full(size[::-1],-np.inf)
    material = np.zeros(size[::-1],dtype=np.uint8)
    for label,faces in enumerate(groups.values(),1):
        for f in faces:
            a,b,c = uv[f]*2
            u,v = b-a,c-a
            det = u[0]*v[1]-u[1]*v[0]
            if det>=0:
                continue
            left,top = np.floor(np.minimum.reduce([a,b,c])).astype(int)
            right,bottom = np.ceil(np.maximum.reduce([a,b,c])).astype(int)
            region = np.s_[top:bottom,left:right]
            y,x = np.ogrid[top:bottom,left:right]
            s = ((x-a[0])*v[1]-(y-a[1])*v[0])/det
            t = (u[0]*(y-a[1])-u[1]*(x-a[0]))/det
            z = coords[f,2] @ np.array([1-s-t,s,t]).reshape(3,-1)
            z = z.reshape(s.shape)
            visible = (s>=-1e-9)&(t>=-1e-9)&(s+t<=1+1e-9)&(z>depth[region])
            depth[region][visible] = z[visible]
            material[region][visible] = label
    result = ref.resize(size)
    for label,part in enumerate(groups,1):
        mask = Image.fromarray(((material==label)*(104 if part in colors else 28)).astype('uint8'))
        result.paste(colors.get(part,'#086ee7'),(0,0,*size),mask)
    edge = np.zeros_like(material,dtype=bool)
    for axis in [0,1]:
        edge |= material!=np.roll(material,1,axis)
    result.paste('#005cc1',(0,0,*size),Image.fromarray(edge))
    images.append(result.resize(ref.size,Image.Resampling.LANCZOS))

w = max(im.width for im in images[::2])
h = max(im.height for im in images[:2])
sheet = Image.new('RGB',(w+max(im.width for im in images[1::2]),h+max(im.height for im in images[2:])),'white')
for i,im in enumerate(images):
    sheet.paste(im,((i%2)*w,(i//2)*h))
(root/'checks').mkdir(exist_ok=True)
sheet.save(root/'checks/model-overlay.png')
