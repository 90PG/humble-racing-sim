"""Reproject the assembled ND. Run rear.py <workdir> [previous game directory]."""
import base64
import gzip
import json
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
from mesh_checks import camera, overlay, photo_pair, render, sheet

photos = root/'photos'/'rear'
checks = root/'checks'

# Original image, assembly, calibration width, crop in that image, then
# yaw/pitch/roll, pixels per metre, image of (0,650,0) and distance in metres.
views = [
    ('nd1-straight','nd115',900,(84,257,849,630),
     (180.6863,10.8546,0.1717,257.3882,479.5416,220.1248,3.5395)),
    ('nd1-red-right','nd115',900,(26,98,521,404),
     (-144.4493,4.497,0.9733,249.2183,513.7311,202.5717,8.7991)),
    ('nd1-red-left','nd120',900,(425,188,892,478),
     (140.0695,4.1317,4.0261,255.0689,394.4511,258.8461,7.6281)),
    ('nd1-low-right','nd120',850,(70,174,566,472),
     (-157.3602,1.5986,-1.851,204.8947,484.2783,267.9327,4.3083)),
    ('nd1-oblique-side','nd120',850,(107,233,354,401),
     (-126.9006,1.1794,-3.8393,137.8703,437.0536,279.6439,5.0583)),
    ('nd1-high','nd115',750,(56,146,712,564),
     (182.5485,18.3454,0.3751,201.3017,399.7512,120.4548,3.0877)),
    ('nd3-white-left','nd315',850,(302,230,844,604),
     (151.4437,12.7156,-0.8576,244.163,285.1888,207.1665,3.3729)),
]
# Two different photographs in the same UK soft-top brochure, pp. 8–9.
lenses = [
    ('nd1-uk-rear','nd120',554,(205,86,525,286),
     (180.1957,2.1082,-.0137,477.4522,83.849,183.0006,12.5126)),
    ('nd1-uk-side','nd120',1145,(294,725,614,925),
     (-97.1465,.0852,.0441,339.3702,1039.2259,846.6513,20.8066)),
]


def grid(rows,labels,w,h,row_labels=()):
    """One label per column. All cells in a row share the same scale."""
    font_path = Path('/System/Library/Fonts/Hiragino Sans GB.ttc')
    chinese = font_path.exists()
    font = ImageFont.truetype(str(font_path),21) if chinese else ImageFont.load_default()
    left = 90 if row_labels else 0
    result = Image.new('RGB',(w*len(labels)+left,h*len(rows)+50),'#f2f5f7')
    draw = ImageDraw.Draw(result)
    for i,(title,alt) in enumerate(labels):
        draw.text((left+(i+.5)*w,24),title if chinese else alt,fill='#22384a',font=font,anchor='mm')
    for i,(title,alt) in enumerate(row_labels):
        draw.text((left/2,50+(i+.5)*h),title if chinese else alt,fill='#22384a',font=font,anchor='mm')
    result.paste(sheet([im for row in rows for im in row],w,h,len(labels)),(left,50))
    return result


def detail(cars,previous):
    """Keep one pinhole camera for the ND3 close-up and both model views."""
    # Fit the frame about the lens, not the middle of a car outside the crop.
    # All distances here are mm. The lens centre projects to (469.83,278.45).
    cam = camera(163.9602,19.359,-.8724)
    size = (1620,1214)
    def project(world):
        eye = (np.asarray(world)-[430,716,-1852])@cam.T
        depth = 1-eye[...,2:]/879.7364
        xy = (eye[...,:2]*1.45193+[64.831,-25.055])/depth
        return np.concatenate((xy*2+np.array(size)/2,1/depth),axis=-1)

    # Limit rasterisation to the rear quarter, behind the camera's near plane.
    def quarter(data):
        clip = {k:[f for f in data[k] if all(p[2]<-900 and p[0]>=0 for p in f)]
                for k in ('paint','tail','trim','grille')}
        clip = {k:v for k,v in clip.items() if v}
        return clip,render(clip,cam,size,0,0,1,'50505a',(.8,1,-.55),project,roadster=True)[0]
    clip,model = quarter(cars)
    _,old = quarter(previous)
    with Image.open(photos/'nd3-lens.jpg') as original:
        real = original.convert('RGB').resize(size,Image.Resampling.LANCZOS)
    grid([[real,model]],[('实车近照','Photo'),('游戏装配','In game')],755,566).save(
        checks/'model-tail-detail.png')
    crop = (70,220,1370,1070)
    grid([[im.crop(crop) for im in (real,old,model)]],
         [('实车近照','Photo'),('修改前','Before'),('当前装配','After')],585,383).save(
        checks/'model-tail-comparison.png')

    lens,lip,lid,crease = boundaries(clip)
    traced = real.copy()
    draw = ImageDraw.Draw(traced)
    def mark(xyz,color):
        line = [tuple(pt) for pt in project(xyz)[:,:2]]
        draw.line(line,fill='#102636',width=7,joint='curve')
        draw.line(line,fill=color,width=4,joint='curve')
    for edge in lens:
        mark(edge,'#4eeaff')
    mark(lip,'#82ff92')
    for line in (lid,crease):
        mark(line,'#ffd35e')
    grid([[real,traced]],[('实车近照','Photo'),('灯罩 · 灯窝 · 车身折线','Lens / recess / creases')],
         755,566).save(checks/'model-tail-trace.png')


def boundaries(clip):
    """Trace actual exterior mesh edges. Internal triangulation stays hidden."""
    def edges(tag):
        return Counter(tuple(sorted((tuple(a),tuple(b)))) for t in clip[tag]
                       for a,b in zip(t,t[1:]+t[:1]))
    lens,metal = edges('tail'),edges('paint')
    vertices = np.unique(np.asarray(clip['paint']).reshape(-1,3),axis=0)
    def contour(stations):
        line = []
        for x,y in stations:
            dist = np.linalg.norm(vertices[:,:2]-[x,y],axis=1)
            assert dist.min()<2, ('missing station',x,y)
            line.append(tuple(vertices[dist.argmin()]))
        assert all(metal[tuple(sorted(edge))]==2 for edge in zip(line,line[1:]))
        return line
    lip = contour([(361,753),(344,708),(351,679),(369,653),(403,634),
                   (452,634),(493.5,645),(505.5,666),(490,665)])
    crease = contour([(225,633),(428,613),(533,608),(598,571),(703,554),(799,530)])
    lid = contour([(225,758),(361,753)])
    outline = [e for e,count in lens.items() if count==1]
    assert all(metal[e]==1 for e in outline)
    return outline,lip,lid,crease


def pair(models,view):
    stem,code,width,rect,pose = view
    color = 'c8d0d4' if stem in ('nd1-straight','nd3-white-left') else 'af222d'
    imgs = photo_pair(models[code],photos/(stem+'.jpg'),pose,width,color,None,True)
    return [im.crop(tuple(2*p for p in rect)) for im in imgs]


def lens_view(model,angle,pitch=0,reference=None,trace_lip=False):
    # The orthographic drawings have independent world calibrations. Use
    # the same scale for both coordinates, including the photo's blind side.
    width,height = 1024,530
    cam = camera(angle,pitch)
    if reference is None:
        # Frame the entire swept wing, even on the diagonal.
        centre,scale = [518,710,-1741],width/460
    else:
        centre,scale = [514,716,-1785],width/410
    u,v,_ = [width/2,height/2,0]-cam@centre*scale
    img,parts,normals = render(model,cam,(width,height),u,v,scale,'a4afb2',
                               light=(.45,.85,-.4),roadster=True)
    if reference is None:
        return img
    name = 'rear' if angle==180 else 'side'
    x,y,ppm = reference[name]
    k = scale*1000/ppm
    left,top = x-u/k,y-v/k
    with Image.open(root/(name+'.png')) as raw:
        ref = raw.transform(img.size,Image.Transform.EXTENT,
                            (left,top,left+width/k,top+height/k),Image.Resampling.BICUBIC)
    # Use the visible material boundary. Including every body edge here
    # would mix the side of the lens with the crease in the painted recess.
    drawing = overlay(ref,parts,normals,lamps_only=True)
    if trace_lip:
        lip = boundaries(model)[1]
        path = np.array(lip)@cam[:2].T*scale+[u,v]
        ImageDraw.Draw(drawing).line(list(map(tuple,path)),fill='#108061',width=4,joint='curve')
    return drawing


def previous_body():
    """The viewer retains the previous SP mesh after temporary exports expire."""
    html = (checks/'model-compare.html').read_text()
    data = re.search(r'<script id="assemblies" type="application/octet-stream">([^<]+)',html)[1]
    packed = json.loads(gzip.decompress(base64.b64decode(data)))
    return {k:np.asarray(v).reshape(-1,3,3).tolist() for k,v in packed['before'].items()}


def check(work,previous=None):
    def load(file):
        return json.loads(file.read_text())
    cars = {model:load(work/'game'/(model+'.json')) for model in {v[1] for v in views}}
    sp = load(work/'game'/'nd320.json')
    older = load(previous/'nd320.json') if previous else previous_body()
    detail(sp,older)
    grid([pair(cars,v) for v in views],[('实车','Photo'),('游戏装配','In game')],570,346).save(
        checks/'model-rear-photos.png')
    nd = cars['nd120']
    angles = [(180,0),(145,9),(115,7),(90,0)]
    grid([[lens_view(nd,a,p) for a,p in angles]],
         [('正后','Rear'),('斜后 35°','35 deg'),('斜后 65°','65 deg'),('正侧','Side')],
         405,210).save(checks/'model-tail-angles.png')
    calibration = load(work/'out'/'nd'/'views.json')
    # Both SP and Limited use the same rear shell and the 1230 mm datum.
    old = load(previous/'nd120.json') if previous else {**nd,**older}
    models = [('修改前','Before'),('当前','After')]
    frames = [[lens_view(m,a,reference=calibration,trace_lip=m is nd)
               for a in (180,90)] for m in (old,nd)]
    labels = [('正后  ·  蓝色为灯罩','Rear / lens in blue'),('正侧  ·  绿色为灯窝','Side / recess in green')]
    grid(frames,labels,532,276,models).save(checks/'model-tail-drawing.png')
    rows = []
    for view in lenses:
        photo,current = pair(cars,view)
        rows.append([photo,pair({'nd120':old},view)[1],current])
    grid(rows,[('马自达原厂照片','Mazda')]+models,430,270).save(
        checks/'model-tail-photos.png')


if __name__=='__main__':
    check(*map(Path,sys.argv[1:]))
