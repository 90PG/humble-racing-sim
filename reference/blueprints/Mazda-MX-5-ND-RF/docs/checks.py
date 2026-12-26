"""Run checks.mjs first, then python3 checks.py <same work directory>."""
from pathlib import Path
import sys
import json

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
from mesh_checks import camera, overlay, render, sheet

src = Path(sys.argv[1])
dest = root/'checks'
dest.mkdir(exist_ok=True)
# Centres and scales from the p.12 dimension lines, axle centres and body
# widths in the original PDF. Do not fit a transform to the roof itself.
soft = dict(front=((207.62-137)*8,(273.99-194)*8,100.03*8/1.735),
            rear=((634.615-565)*8,(273.86-194)*8,100.74*8/1.735),
            side=((410.95-290)*8,(274.126-194)*8,133.492*8/2.310),
            top=((410.95-290)*8,(122.93-63)*8,133.492*8/2.310))
hard = json.loads((src/'views.json').read_text())
views = dict(front=camera(0),rear=camera(180),side=camera(90),top=camera(90,90))

for name,calibration,prefix,paint in [('model',hard,'','a32232'),('canvas',soft,'docs/canvas-','969fa6')]:
    closed,opened = [json.loads((src/f'{name}-{state}.json').read_text()) for state in ['closed','open']]
    panels = []
    for key,cam in views.items():
        ref = Image.open(root/(prefix+key+'.png')).convert('RGB')
        x,y,scale = calibration[key]
        img,parts,normals = render(closed,cam,ref.size,x,y,scale/1000,paint,roadster=True)
        combined = overlay(ref,parts,normals)
        combined.save(dest/f'{name}-overlay-{key}.png')
        panels.append(combined)
        if key=='side':
            # Upper contour sampled between the windscreen header and boot.
            px = np.arange(round(x+.18*scale),round(x+1.41*scale))
            body = parts[:,px]>0
            assert body.any(axis=0).all()
            print(name,'roof height',round((y-body.argmax(axis=0).min())*1000/scale,1),'mm',flush=True)
    sheet(panels,1000,450).save(dest/f'{name}-overlay.png')
    pairs = [render(data,camera(a,b),(940,468),470,350,.209,paint,roadster=True)[0]
             for a,b in [(132,14),(90,2)] for data in (closed,opened)]
    sheet(pairs,940,468).save(dest/f'{name}-roof.png')
