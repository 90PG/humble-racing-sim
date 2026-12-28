"""Verify the stock Three.js assemblies against the BMW views in each folder.

python3 reference/blueprints/BMW-E92-335i/docs/checks.py TEMP [ID ...]
"""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image
from e9x_refs import ROOT, TRIMS, LCI, calibrations, directory, drawing, photo_name
sys.path.insert(0, str(ROOT))
from mesh_checks import camera, overlay, palette, photo_pair, render, rotating_light, sheet, unit

palette.update(stop="86131d")

# Approximate photo registration. Fit the two near wheel centres and radii,
# lamp centres, plate and header. No non-uniform scaling of the image or model.
# Each row is (photo width, yaw, pitch, roll, px/m, centre u/v, distance in m).
POSES = {
    'e91330i': [(430,-32.21,1.44,-.44,67.25,151.29,174.00,18.27),
                (430,154.42,4.92,-4.10,114.56,159.28,392.05,8.71)],
    'e92330i': [(430,-23.34,2.54,1.49,60.51,102.70,143.75,13.45),
                (430,-136.09,4.78,2.52,69.23,208.62,176.27,7.84)],
    'e93330i': [(430,32.40,2.28,.79,59.07,141.98,144.14,10.86),
                (430,-138.65,4.76,0,73.43,209.45,133.96,9.43)],
    'e91': [(396,12.20,1.12,-.28,55.97,298.12,144.57,10.36),
            (396,140.10,29.49,-4.54,72.24,202.97,110.11,9.95)],
    'e92': [(390,45.38,6.86,-1.53,63.01,191.44,124.64,8.32),
            (390,138.28,17.16,-1.22,61.99,193.70,124.72,7.76)],
    'e93': [(390,47.77,4.08,-4.03,68.32,204.20,171.21,14.23),
            (390,-154.27,2.20,-1.48,51.56,124.01,158.68,7.00)],
    'e90m3': [(390,-34.70,8.56,-5.17,77.63,210.04,98.49,21.39),
              (390,142.66,12.76,-.55,55.72,224.38,138.38,6.60)],
    'e92m3': [(390,-23.58,-4.87,-6.12,77.85,219.00,91.18,7.23),
              (390,143.60,8.25,5.72,72.66,150.79,105.45,9.05)],
    'e93m3': [(390,-36.14,12.10,-1.51,42.64,81.16,138.77,8.45),
              (390,157.37,-.37,-8.41,65.33,235.13,145.36,7.91)],
}


# Independent photographs for the facelift wagon, closed coupe and open cabin.
# Same pinhole convention as POSES. Keep these optional for local-only PDFs.
EXTRA = {
    'e91330i': ('front-M-Sport-2009-NL.png',660,(28.75,2.155,-.862,167.15,380.84,180.72,11.18)),
    'e92335i': ('side-E92-2010-USA.jpg',565,(-89,2,-.3,71,354,206,14)),
    'e93335i': ('open-overhead-Cabrio-2007-USA.jpg',480,(-102,43,-2,83,257,119,8)),
}


def glazing(triangles):
    # Same area weighting as carSurfaceNormals. No blending into the window frames.
    glass = np.array(triangles)
    totals = {}
    for a,b,c in glass:
        n = np.cross(b-a,c-a)
        for p in (a,b,c):
            totals[tuple(p)] = totals.get(tuple(p),0)+n
    return glass, unit(np.array([[totals[tuple(p)] for p in face] for face in glass]))


def assembly(code, work):
    subprocess.run(['node', ROOT/'Toyota-GR86/docs/assembly.mjs',work,code],check=True)
    return json.loads((work/(code+'.json')).read_text())


def facelift(code, work, data):
    # The 325i and 330i have the same tailpipe layout. Keep their scale,
    # angle and lighting identical to isolate the changes to the panels.
    early = assembly(code[:3]+'325i',work)
    images = []
    for yaw in (12,-142):
        for model in (early,data):
            image = render(model,camera(yaw,9),(1030,498),515,404,.226 if yaw==12 else .212,
                           '6896ba',light=(.5,.92,.46 if yaw==12 else -.58),
                           glass=glazing(model['glass']),roadster=code.startswith('e93'))[0]
            images.append(image)
    sheet(images,900,446).save(directory(code)/'checks/model-facelift.png')


def check(code, work):
    root = directory(code)
    dest = root/'checks'
    dest.mkdir(exist_ok=True)
    data = assembly(code,work)
    palette.update(seat='c9ab83' if code.startswith('e93') else '333942',surround='a1aab7',rim='818794' if code.endswith('m3') else 'c3c8cb')
    if code in LCI:
        facelift(code,work,data)
    if code=='e92m3':
        data['trim'].extend(data.pop('roof'))
    cab = code.startswith('e93')
    glass = glazing(data['glass'])
    paint = '6896ba'
    def draw(*args):
        return render(*args,glass=glass,roadster=cab)

    views = {'front':camera(0),'rear':camera(180),'side':camera(90),'top':camera(90,90)}
    solids,lines,lamps = {},{},[]
    for key,x,y,k in calibrations(code):
        ref = Image.open(root/(key+'.png')).convert('RGB')
        image,parts,normals = draw(data,views[key],ref.size,x,y,k,paint)
        solids[key] = image
        lines[key] = overlay(ref,parts,normals)
        if key in ('front','rear'):
            edges = overlay(ref,parts,normals,lamps_only=True)
            lamps.append(edges.crop((round(x+195*k),round(y-1040*k),
                                     round(x+974*k),round(y-398*k))))
    for label,pics in [('views',solids),('overlay',lines)]:
        ends = sheet([pics['front'],pics['rear']],670,465)
        sheet([pics['side'],pics['top'],ends],1340,469,1).save(dest/('model-'+label+'.png'))
    sheet(lamps,670,494).save(dest/'model-lamps.png')

    angles = [draw(data,camera(a,14),(1280,636),640,470,.246,paint,
                   (1 if a>0 else -1,1,.5 if abs(a)<90 else -.5))[0]
              for a in (40,-40,141,-141)]
    sheet(angles,940,469).save(dest/'model-quarters.png')
    rotating_light(data,draw,dest,paint,416,.20)

    pairs = []
    for end,(width,*pose) in zip(('front','rear'),POSES[drawing(code)]):
        photo = root/'photos'/photo_name(code,end)
        a,b,r,k,u,v,d = pose
        pairs.extend(photo_pair(data,photo,(a,b,r,k*2,u*2,v*2,d),width*2,paint,glass,cab))
    sheet(pairs,1024,660).save(dest/'model-photos.png')
    if code in EXTRA:
        file,width,(a,b,r,k,u,v,d) = EXTRA[code]
        photo = root/'photos'/file
        if photo.exists():
            pair = photo_pair(data,photo,(a,b,r,k*2,u*2,v*2,d),width*2,paint,glass,cab)
            sheet(pair,1140,722).save(dest/'model-supplement.png')


if __name__ == '__main__':
    for trim in sys.argv[2:] or TRIMS:
        check(trim,Path(sys.argv[1]).resolve())
