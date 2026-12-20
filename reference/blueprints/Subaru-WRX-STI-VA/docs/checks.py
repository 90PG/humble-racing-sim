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
               rim='c6ccd4', tyre='222831', rotor='6d7883')
palette.update({k:'4281ce' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','housing','wing'):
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
        change = (parts!=adj)|((parts>0)&(cos<.986))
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


def draw(sti):
    code,name = ('VAB','wrxsti') if sti else ('VAG','wrx')
    folder = root if sti else root.with_name('Subaru-WRX-VA')
    dest = stage/code if mode=='draft' else folder/'checks'
    dest.mkdir(exist_ok=True)
    data = json.loads(((work/'out'/(code+'.json')) if mode=='draft' else stage/(name+'.json')).read_text())
    color = '306ac1' if sti else '98afbe'
    calibration = json.loads((work/'out'/(code+'-views.json')).read_text())
    panels = []
    for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
        ref = Image.open(folder/(view+'.png')).convert('RGB')
        u,v,k = calibration[view]
        model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
        img = overlay(ref,ids,normals)
        panels.append(img)
        img.save(dest/f'overlay-{mode}-{view}.png')
        if mode!='before':
            model.save(dest/f'model-{view}.png')
    sheet(panels,670,358).save(stage/(code+'-four.png'))
    views = []
    for a,e in [(40,12),(140,11),(-140,11),(-40,12)]:
        im = render(data,camera(a,e),(1480,768),740,597,.31,color,(.5 if a>0 else -.5,1,.45 if abs(a)<90 else -.45))[0]
        views.append(im)
    sheet(views,710,368).save(stage/(code+'-angles.png'))
    if mode=='game':
        sheet(views[1:3],1100,580).save(dest/'model-rear-quarters.png')
        # Keep the observer fixed for each half-turn of the light.
        angles = []
        shell = {m:t for m,t in data.items() if m!='rim' and not m.startswith('wheel')}
        for azimuth in [38,142]:
            for heading in [30,120,210,300]:
                light = camera(heading,24)[2]
                angles.append(render(shell,camera(azimuth,16),(970,535),485,393,.203,color,light)[0])
        sheet(angles,640,355,4).save(dest/'model-light.png')
        pairs = []
        for a,photo in zip([views[0],views[1]],['front','rear']):
            pairs.extend([Image.open(folder/'photos'/('launch-'+photo+'.jpeg')),a])
        sheet(pairs,810,476).save(dest/'model-comparison.png')


draw(True)
if mode!='before':
    draw(False)
if mode=='game':
    # Same lighting and camera for the two stock assemblies. No garage UI.
    board = Image.new('RGB',(1600,990),'#f2f5f8')
    pen = ImageDraw.Draw(board)
    def font(n,bold=False):
        path = Path('/System/Library/Fonts/Supplemental')/('Arial Bold.ttf' if bold else 'Arial.ttf')
        return ImageFont.truetype(str(path),n) if path.is_file() else ImageFont.load_default(size=n)
    pen.rectangle((0,0,1600,81),fill='#132841')
    pen.text((48,20),'SUBARU   /   VA',fill='white',font=font(34,True))
    pen.text((1548,27),'2014.08      2.0 TURBO   /   AWD   /   6MT',fill='#d7e4f0',font=font(23,True),anchor='ra')
    for i,(code,label,spec) in enumerate([
        ('VAB','WRX STI   /   Type S','EJ207     308 PS     422 N·m     245/40 R18'),
        ('VAG','WRX   /   2.0 GT-S + 6MT','FA20 DIT     300 PS     400 N·m     225/45 R18')]):
        top = 82+454*i
        cut = Image.open(stage/(code+'-angles.png'))
        for j in range(2):
            panel = cut.crop((710*j+6,5,710*(j+1)-6,365))
            board.paste(panel.resize((760,392),Image.Resampling.LANCZOS),(17+800*j,top+56))
        pen.rectangle((46,top+20,54,top+52),fill=['#255fb8','#7a94a6'][i])
        pen.text((71,top+16),label,font=font(31,True),fill='#192e46')
        pen.text((1548,top+22),spec,font=font(24),fill='#395269',anchor='ra')
    pen.line((45,536,1555,536),fill='#bdccd7',width=2)
    board.save(root/'checks/model-pair.png')
