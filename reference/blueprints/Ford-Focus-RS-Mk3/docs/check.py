"""Render the assembled game mesh dumped by Toyota-Prius-NHW20/docs/assembly.mjs."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, ImageFilter


# Orthographic rasterizer adapted from Subaru-WRX-STI-VA/docs/checks.py.
def unit(a):
    return a / np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))


def camera(angle,pitch=0):
    a,b = np.deg2rad([angle,pitch])
    n = [np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)]
    h = [np.cos(a),0,-np.sin(a)]
    return np.array([h,np.cross(h,n),n])


palette = dict(glass='243449', trim='202733', liner='202733', head='ffffff', tail='f92035',
               mirror='899aa6', grille='0a111a', accent='222832', metal='c4d1d7',
               rim='636b76', tyre='222831', rotor='6d7883')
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
    mask = Image.fromarray(edge).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.6))
    canvas = ImageOps.colorize(ref.convert('L'),'#cf6b20','white')
    canvas.paste('#075bb5',(0,0,*ref.size),mask)
    return canvas


def sheet(images,width,height,columns=2):
    out = Image.new('RGB',(width*columns,height*((len(images)+columns-1)//columns)),'white')
    for i,im in enumerate(images):
        obj = ImageOps.contain(im,(width-4,height-4),Image.Resampling.LANCZOS)
        out.paste(obj,(width*(i%columns)+(width-obj.width)//2,height*(i//columns)+(height-obj.height)//2))
    return out


folder = Path(__file__).resolve().parents[1]
data = json.loads(Path(sys.argv[1]).read_text())
out = folder/'checks'
out.mkdir(exist_ok=True)
blue = '129de2'
angles = [(40,12,(.55,.82,1)),(140,10,(.46,.82,-1)),(90,0,(1,.72,.2)),(-140,8,(-.65,.8,-.55))]
images = [render(data,camera(y,p),(1440,620),720,514,.267,blue,light=s)[0] for y,p,s in angles]
sheet(images,920,400).save(out/'model-views.png')
images = []
for name,angle,u,v,scale in [
    ('front',camera(0),56,90.5,91/1823),('rear',camera(180),56,90.5,91/1823),
    ('side',camera(90),127.5,90.5,135/2647),('top',camera(90,90),125,60.5,217/4358)]:
    ref = Image.open(folder/(name+'.png'))
    ref = ref.resize((ref.width*6,ref.height*6))
    _,parts,normals = render(data,angle,ref.size,u*6,v*6,scale*6,blue)
    images.append(overlay(ref,parts,normals))
sheet(images,890,426).save(out/'model-overlay.png')
