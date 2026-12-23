"""python3 checks.py <workdir> draft|game. Compare to the common Cayman S shell."""
from functools import partial
import json
from pathlib import Path
import sys
import numpy as np
import pymupdf

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
from mesh_checks import body, camera, orthographic, photo_pair, render, rotating_light, sheet, widths

work = Path(sys.argv[1])
mode = sys.argv[2]
assert mode in ('draft','game')
source = work/'out'/'cayman98727'
dest = root/'checks' if mode=='game' else work/'draft'/'cayman98727'
dest.mkdir(exist_ok=True,parents=True)


def load(path):
    return json.loads(path.read_text())


def plan(data):
    # Porsche's rescue sheet does not show plates or mirrors. Estimate the
    # centre of each outer stroke on three adjacent columns, without warping.
    with pymupdf.open(root/'source-rescue.pdf') as doc:
        pix = doc[7].get_pixmap(matrix=pymupdf.Matrix(8,8),clip=(54,230,540,438))
    im = np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width,3)
    ink = (im.max(2)<110)&(im.max(2)-im.min(2)<60)
    k = 8*468.44/4372
    u,v = 8*63.18+2222*k-pix.x,8*335.87-pix.y
    stations = [2200,2175,2150,2125,2100,2050,2000,1950,1900,1850,1800,1750,1700,
                1650,1600,1400,1207.5,950,750,600,450,300,150,0,-200,-375,-500,
                -700,-800,-1000,-1207.5,-1400,-1550,-1650,-1750,-1825,-1900,
                -1950,-2000,-2050,-2080,-2100,-2125]
    refs = []
    for z in stations:
        x = int(u-z*k)
        ends = []
        for column in (x-1,x,x+1):
            y = np.flatnonzero(ink[:,column])
            y = y[abs(y-v)<940*k]
            blocks = np.split(y,np.where(np.diff(y)>1)[0]+1)
            ends.append([v-blocks[0].mean()-.5,blocks[-1].mean()+.5-v])
        refs.append(np.mean(ends)/k)
    current = widths(data,stations)
    np.savetxt(root/'docs'/'sections.csv',np.column_stack((stations,refs,current,current-refs)),
               delimiter=',',fmt='%.1f',header='Z_mm,Porsche_half_width_mm,game_mm,game_minus_Porsche_mm',comments='')


design = load(source/'draft.json')
calibration = load(source/'views.json')
data = load(work/'game'/'cayman98727.json') if mode=='game' else design
glass = None
if mode=='game':
    glass = np.array(data['glass']),np.array(load(work/'game'/'cayman98727-glass-normals.json'))
    s = load(work/'game'/'cayman987.json')
    assert set(body(data))==set(design)==set(body(s))
    assert sum(map(len,body(data).values()))==494
    for tag,triangles in design.items():
        np.testing.assert_allclose(data[tag],triangles,rtol=0,atol=.001)
        if tag not in ('metal','grille'):
            np.testing.assert_array_equal(data[tag],s[tag])
    plan(data)

draw = partial(render,glass=glass)
color = '9d1729'
crops = dict(front=(420,850,300,-2220,690),rear=(610,1010,-925,1510,690))
scale = dict.fromkeys(calibration,3)
panels = orthographic(data,draw,root,dest,calibration,color,crops,scale)


def quarter(model,a,e):
    sun = (.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55)
    return draw(model,camera(a,e),(1536,816),768,614,.337,color,sun)[0]


views = [quarter(data,a,e) for a,e in [(38,12),(146,8),(-146,8),(-38,12)]]
sheet(views,810,430).save(dest/'model-quarters.png')
rotating_light(data,draw,dest,color,383,.214)

if mode=='game':
    prev = orthographic(s,draw,root,None,calibration,color,crops,scale)
    sheet([view for pair in zip(prev,panels) for view in pair],900,430).save(dest/'model-overlay-comparison.png')
    images = [quarter(car,a,e) for a,e in [(38,12),(146,8)] for car in (s,data)]
    for car in (s,data):
        images.append(draw(car,camera(180,4),(1536,816),768,568,1.19,color,light=(.5,1,-.6))[0])
    sheet(images,810,430).save(dest/'model-comparison.png')
    pairs,details = [],[]
    for angle,pose,rect in [
            ('front',(-18.002,.494,-5.006,211.495,305.2,236.744,7.274),(190,150,455,331)),
            ('rear',(162.089,2.12,5.232,222.789,303.669,201.006,7.803),(333,244,596,423))]:
        pair = photo_pair(data,root/'photos'/(angle+'-quarter.png'),pose,720,color,glass)
        pairs.extend(pair)
        details.extend(im.crop(tuple(x*2 for x in rect)) for im in pair)
    sheet(pairs,920,630).save(dest/'model-photos.png')
    sheet(details,540,370).save(dest/'model-photo-details.png')
