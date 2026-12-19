"""Render the editable or in-game geometry using the same calibrated cameras.

python3 checks.py <workdir> draft|before|game
Expect Blender's files in workdir/out and assembly.mjs output in workdir/game.
"""
import json
from pathlib import Path
import sys

import cv2
import numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
work = Path(sys.argv[1])
mode = sys.argv[2]
stage = work/mode
stage.mkdir(exist_ok=True)


def unit(a):
    return a / np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))


def camera(angle,pitch=0):
    a,b = np.deg2rad([angle,pitch])
    n = [np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)]
    h = [np.cos(a),0,-np.sin(a)]
    return np.array([h,np.cross(h,n),n])


palette = dict(glass='243449', trim='202733', head='ffffff', tail='f92035',
               mirror='899aa6', grille='0a111a', accent='222832', metal='c4d1d7',
               rim='c3c1b7', tyre='222831', rotor='6d7883')
palette.update({k:'e4c734' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','housing'):
        return 'paint'
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','939ea5':'metal','667785':'mirror'}.get(k[6:],'trim')
    return k


def render(data,cam,size,u,v,scale,paint,light=(.48,.91,.4)):
    w,h = size
    zbuf = np.full((h,w),-1e5,dtype=np.float32)
    parts = np.zeros((h,w),np.int8)
    rgb = np.full((h,w,3),[242,245,248],dtype=np.uint8)
    normal = np.zeros((h,w,3),np.float32)
    for k,faces in data.items():
        tag = material(k)
        color = paint if tag=='paint' else palette[tag]
        base = np.array(list(bytes.fromhex(color)))
        world = np.array(faces)
        norm = unit(np.cross(world[:,1]-world[:,0],world[:,2]-world[:,0]))
        xyz = world@cam.T*scale+[u,v,0]
        n = np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0])
        use = n[:,2]<-1e-6
        for tri,N,f in zip(xyz[use],n[use],norm[use]):
            x,y = np.maximum(np.ceil(tri.min(0)[:2]).astype(int),0)
            r,t = np.minimum(np.floor(tri.max(0)[:2]).astype(int),[w-1,h-1])
            if r<x or t<y:
                continue
            roi = np.s_[y:t+1,x:r+1]
            yy,xx = np.ogrid[y:t+1,x:r+1]
            mask = True
            for a,b in zip(tri,tri[[2,0,1]]):
                mask = mask & ((a[0]-b[0])*(yy-b[1])-(a[1]-b[1])*(xx-b[0])<.00001)
            z = a[2]-(N[0]*(xx-a[0])+N[1]*(yy-a[1]))/N[2]
            mask &= z>zbuf[roi]
            zbuf[roi][mask] = z[mask]
            parts[roi][mask] = list(palette).index(tag)+1
            normal[roi][mask] = f
            sun = max(0,np.dot(f,unit(light)))
            sky = f[1]*.5+.5
            value = .48+.23*sky+.43*sun
            if tag in ('head','tail'):
                value = .94
            spec = max(0,np.dot(f,unit(cam[2]+unit(light))))**18
            rgb[roi][mask] = np.clip(base*value+spec*42,0,255)
    return Image.fromarray(rgb),parts,normal


def overlay(ref,parts,normal):
    edge = np.zeros(parts.shape,np.uint8)
    for axis in [0,1]:
        adj = np.roll(parts,1,axis=axis)
        cos = (normal*np.roll(normal,1,axis=axis)).sum(2)
        tyre = list(palette).index('tyre')+1
        glass = list(palette).index('glass')+1
        change = (parts!=adj)|((parts>0)&(parts!=tyre)&(parts!=glass)&(cos<.986))
        edge[change] = 255
    line = cv2.dilate(edge,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)))
    mask = Image.fromarray(np.uint8(cv2.GaussianBlur(line,(3,3),.62)*.86))
    canvas = ImageOps.colorize(ref.convert('L'),'#cf6b20','white')
    canvas.paste('#075bb5',(0,0,*ref.size),mask)
    return canvas


def sheet(images,width,height,columns=2):
    out = Image.new('RGB',(width*columns,height*((len(images)+columns-1)//columns)),'white')
    for i,im in enumerate(images):
        obj = ImageOps.contain(im,(width-4,height-4),Image.Resampling.LANCZOS)
        out.paste(obj,(width*(i%columns)+(width-obj.width)//2,height*(i//columns)+(height-obj.height)//2))
    return out


dest = stage if mode=='draft' else root/'checks'
dest.mkdir(exist_ok=True)
data = json.loads(((work/'out'/'draft.json') if mode=='draft' else stage/'evo3.json').read_text())
if mode=='game':
    draft = json.loads((work/'out/draft.json').read_text())
    for tag,faces in draft.items():
        np.testing.assert_allclose(data[tag],faces,atol=.001,rtol=0)
color = 'e4c734'
calibration = json.loads((work/'out/views.json').read_text())
panels = []
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open(root/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    if view=='top':
        # Stock mirrors project beyond the rally sheet. Pad without resizing.
        ref = ImageOps.expand(ref,border=(0,20),fill='white')
        v += 20
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
    img = overlay(ref,ids,normals)
    panels.append(img)
    img.save(dest/f'overlay-{mode}-{view}.png')
    if mode!='before':
        model.save(dest/f'model-{view}.png')
summary = sheet(panels,980,445)
summary.save(stage/'four.png')
if mode=='game':
    summary.save(dest/'model-overlay.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),768,614,.337,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55))[0]
    views.append(im)
quarters = sheet(views,810,430)
quarters.save(stage/'angles.png')
if mode=='game':
    quarters.save(dest/'model-quarters.png')
if mode!='before':
    sheet(views[1:3],1080,574).save(dest/'model-rear-quarters.png')
    # Keep the observer fixed for each half-turn of the light.
    angles = []
    shell = {m:t for m,t in data.items() if m!='rim' and not m.startswith('wheel')}
    for azimuth in [38,142]:
        for heading in [30,120,210,300]:
            light = camera(heading,24)[2]
            angles.append(render(shell,camera(azimuth,16),(970,535),485,383,.214,color,light)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')

def font(size,bold=False):
    base = Path('/System/Library/Fonts/Supplemental')
    for face in (base/('Arial Bold.ttf' if bold else 'Arial.ttf'),
                 Path('/usr/share/fonts/truetype/dejavu')/('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')):
        if face.is_file():
            return ImageFont.truetype(str(face),size)
    return ImageFont.load_default(size=size)


if mode=='game' and (work/'before/angles.png').is_file():
    # The same two calibrated cameras for both assemblies. Photographs are
    # perspective views for comparison only, with the original aspect ratio.
    board = Image.new('RGB',(1692,1596),'#f2f5f8')
    pen = ImageDraw.Draw(board)
    pen.rectangle((0,0,1692,106),fill='#142436')
    pen.rectangle((28,28,36,79),fill='#e4c734')
    pen.text((57,26),'LANCER EVOLUTION III  /  GSR',font=font(46,True),fill='white')
    pen.text((1660,52),'CE9A   ·   1995   ·   5MT   ·   AWD',anchor='rm',font=font(28,True),fill='#e4c734')
    for i,(title,caption) in enumerate([
            ('01    Reference','1995 GSR    /    front and rear quarters'),
            ('02    Before','250 triangles    /    overhangs 925 + 875 mm'),
            ('03    Rebuilt','550 triangles    /    overhangs 845 + 955 mm')]):
        y = 108+i*476
        pen.text((36,y+22),title,font=font(29,True),fill='#112d49')
        pen.text((1656,y+24),caption,font=font(24),anchor='ra',fill='#425a70')
        if i:
            panel = Image.open(work/('game' if i==2 else 'before')/'angles.png')
            board.paste(panel.crop((0,7,1620,414)),(36,y+64))
        else:
            for j,name in enumerate(['front-quarter','rear-quarter']):
                photo = Image.open(root/'photos'/(name+'.jpg'))
                # Keep the bumpers, wing and all tyre contacts in the crops.
                area = [(0,52,2320,1533),(0,410,5446,3370)][j]
                ref = ImageOps.contain(photo.crop(area),(790,401),Image.Resampling.LANCZOS)
                board.paste(ref,(36+810*j+(810-ref.width)//2,y+64+(401-ref.height)//2))
        pen.line((36,y+474,1656,y+474),fill='#b6c4d0',width=2)
    pen.text((36,1552),'Photos    /    Tokumeigakarinoaoshima (CC0)    ·    Guyon (CC BY 4.0)    /    Wikimedia Commons, cropped',
             font=font(20),fill='#445970')
    board.save(dest/'model-comparison.png')
