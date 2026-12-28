"""Project installed E9x lamp faces onto selected BMW brochure paths.

Run after checks.py with the same assembly directory. Optionally supply an
older assembly directory to generate the before/after review sheets.
"""
import json
from functools import lru_cache
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
import pymupdf

from checks import camera, palette, render
from e9x_refs import BOOKS, VIEWS, calibrations, directory, drawing

# A triple selects a PyMuPDF path and its first/last segment, inclusive.
# Pairs close breaks across the shut line or between separate drawing paths
# (mm). The lens cover includes the clear portion, not its internal rings.
TRACES = [
    ('e91335i','rear','tail',[(183,1,7)]),
    ('e91335i','side','tail',[(355,1,6)]),
    ('e91330i','rear','tail',[(845,0,3),(878,0,0),(405,874),(868,1,0),(846,1,0)]),
    ('e91330i','side','tail',[(1262,0,6),(1265,0,0)]),
    ('e92335i','side','head',[(565,3,6),(1767,654),(564,1,1),(1862,725),(564,0,0)]),
    ('e92335i','rear','tail',[(356,5,8),(504,787),(356,14,10),(356,9,9)]),
    ('e92335i','side','tail',[(665,0,9)]),
    ('e92330i','side','head',[(830,0,4),(831,1,0)]),
    ('e92330i','rear','tail',[(1151,0,3),(520,797),(1154,2,0),(1152,1,0),(1134,3,1)]),
    ('e92330i','side','tail',[(885,0,11)]),
    ('e93335i','side','head',[(982,0,4),(980,0,0),(1861,725),(981,0,0)]),
    ('e93335i','rear','tail',[(538,0,3),(504,782),(536,4,0),(537,0,0)]),
    ('e93335i','side','tail',[(1004,0,9)]),
    ('e93330i','side','head',[(791,0,4),(897,1,0)]),
    ('e93330i','rear','tail',[(290,0,3),(520,795),(293,2,0),(291,1,0),(327,2,0)]),
    ('e93330i','side','tail',[(881,0,9)]),
    ('e92m3','rear','tail',[(911,0,3),(510,782),(909,4,0),(910,0,0)]),
    ('e92m3','side','tail',[(248,0,9)]),
    ('e93m3','rear','tail',[(3274,0,3),(511,784),(3272,4,0),(3273,0,0)]),
    ('e93m3','side','tail',[(3862,0,9)]),
]


# The bonnet path extends past the lens into the wing. Stop at its
# intersection with the outside lens boundary instead of tracing the hood.
FRONT = [
    ('e92335i','front','head',[(478,0,1),(465,10,8),(475,1,1)]),
    ('e93335i','front','head',[(791,0,1),(797,2,0),(710,0,0)]),
    ('e92330i','front','head',[(4412,0,0),(4409,0,0),(4410,3,0),(4355,0,1)]),
    ('e93330i','front','head',[(4335,0,0),(4332,0,0),(4333,3,0),(4276,0,1)]),
]


@lru_cache(maxsize=1)
def curves(code):
    name, page, *_ = BOOKS[drawing(code)]
    with pymupdf.open(directory(code)/('source-'+name+'.pdf')) as doc:
        return doc[page-1].get_drawings()


def outline(code,view,route):
    kind = drawing(code)
    x0,y0,*_ = VIEWS[kind][view][0]
    zoom = BOOKS[kind][2]
    _,u,v,scale = next(row for row in calibrations(code) if row[0]==view)
    points = []
    for item in route:
        if len(item)==2:
            points.append(np.array(item))
            continue
        index,start,stop = item
        step = 1 if stop>=start else -1
        for j in range(start,stop+step,step):
            cmd,*ctrl = curves(code)[index]['items'][j]
            assert cmd in ('c','l'), (code,index,j,cmd)
            path = (np.array(ctrl)-[x0,y0])*zoom-[u,v]
            path *= np.array([-1 if view=='side' else 1,-1])/scale
            if cmd=='c':
                a,b,c,d = path
                s = np.linspace(0,1,21)[:,None]
                t = 1-s
                path = a*t**3+3*b*t*t*s+3*c*t*s*s+d*s**3
            if points and np.linalg.norm(path[0]-points[-1])>np.linalg.norm(path[-1]-points[-1]):
                path = path[::-1]
            points.extend(path)
    xy = np.array(points)
    if view=='front':
        xy = xy[xy[:,0]<=(824 if code.endswith('330i') else 800)]
    if view=='side':
        xy[:,0] *= -1
    assert np.ptp(xy[:,0])<540 and np.ptp(xy[:,1])<280, (code,view)
    return xy


@lru_cache(maxsize=2)
def body(work,code):
    data = json.loads((work/(code+'.json')).read_text())
    return {k:v for k,v in data.items() if not k.startswith(('wheel','rim'))}


def compare(work,code,view,tag,xy):
    # Keep the actual depth buffer and neighbouring panels in the test.
    # Work at 1 mm/px. This bounds the raster error, not the drawing error.
    x0,y0 = np.floor(xy.min(axis=0)-80)
    x1,y1 = np.ceil(xy.max(axis=0)+80)
    size = (int(x1-x0),int(y1-y0))
    mask = Image.new('L',size)
    ImageDraw.Draw(mask).polygon([(x-x0,y1-y) for x,y in xy],fill=255)
    ref = np.asarray(mask)>0
    cam = camera({'rear':180,'side':90,'front':0}[view])
    data = body(work,code)
    _,parts,_ = render(data,cam,size,-x0,y1,1,'7899bd')
    model = parts==list(palette).index(tag)+1
    iou = (ref&model).sum()/(ref|model).sum()
    rgb = np.full((size[1],size[0],3),[245,248,251],dtype=np.uint8)
    rgb[ref] = [239,143,40]
    rgb[model] = [12,125,218]
    rgb[model&ref] = [30,56,77]
    return Image.fromarray(rgb),iou


def label(canvas,x,y,caption,size,color='#183344'):
    font = ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',size)
    ImageDraw.Draw(canvas).text((x,y),caption,font=font,fill=color)


def report(rows,name):
    canvas = Image.new('RGB',(1320,150+len(rows)*203),'white')
    label(canvas,36,25,'BMW  E9x    /    灯罩投影',38)
    label(canvas,390,36,'修前',27)
    label(canvas,850,36,'修后',27)
    for j,(color,title) in enumerate([('#1e384d','重合区域'),('#ef8f28','仅线稿'),('#0c7dda','仅模型')]):
        x = 36+j*222
        ImageDraw.Draw(canvas).rectangle((x,92,x+25,117),fill=color)
        label(canvas,x+36,94,title,21)
    label(canvas,845,94,'面积交并比   /   每个视图独立计算',21)
    for i,(code,view,tag,pairs) in enumerate(rows):
        y = 142+i*203
        label(canvas,34,y+53,code[:3].upper()+'  '+code[3:].replace('m','M'),32)
        caption = {'front':'正前方','rear':'正后方','side':'侧面'}[view]+(' · 头灯' if tag=='head' else ' · 尾灯')
        label(canvas,36,y+108,caption,23,'#476078')
        for j,(im,score) in enumerate(pairs):
            x = 274+518*j
            canvas.paste(im.resize(tuple(round(k*.46) for k in im.size),Image.Resampling.LANCZOS),
                         (x+round(180-im.width*.23),y+round(98-im.height*.23)))
            label(canvas,x+350,y+79,f'{score:.1%}',30)
        ImageDraw.Draw(canvas).line((36,y,1285,y),fill='#d5dfe6',width=2)
    canvas.save(directory('e92335i')/'checks'/('model-'+name+'.png'))


if __name__=='__main__':
    work = Path(sys.argv[1])
    previous = Path(sys.argv[2]) if len(sys.argv)>2 else None
    palette.update(surround='a1aab7')
    rows = []
    for code,view,tag,route in TRACES+FRONT:
        xy = outline(code,view,route)
        pairs = [compare(d,code,view,tag,xy) for d in (previous,work) if d]
        rows.append((code,view,tag,pairs))
        print(code,view,tag,*[f'{score:.1%}' for _,score in pairs])
    if previous:
        report(rows[:10],'lamp-trace-coupe')
        report(rows[10:len(TRACES)],'lamp-trace-cabrio')
        report(rows[len(TRACES):],'lamp-trace-front')
        report([rows[i] for i in (0,1,4,5,13,14)],'lamp-trace')
