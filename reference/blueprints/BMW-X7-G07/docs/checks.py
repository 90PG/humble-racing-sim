"""Inspect the Blender draft or the actual makeCar assembly using the same cameras.
Usage: python3 checks.py <workdir> draft|game
Rasterizer and edge extraction adapted from Toyota-GR86/docs/checks.py.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageOps, ImageFilter

car = 'x7g07'
root = Path(__file__).resolve().parents[1]
work = Path(sys.argv[1])
mode = sys.argv[2]
stage = work/mode/car
stage.mkdir(parents=True,exist_ok=True)
source = work/'out'/car


def unit(a):
    return a / np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))


def camera(angle,pitch=0,roll=0):
    a,b,r = np.deg2rad([angle,pitch,roll])
    n = [np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)]
    h = [np.cos(a),0,-np.sin(a)]
    spin = np.array([[np.cos(r),-np.sin(r),0],[np.sin(r),np.cos(r),0],[0,0,1]])
    return spin @ np.array([h,np.cross(h,n),n])


palette = dict(glass='243449', trim='202733', liner='202733', head='ffffff', tail='f92035',
               mirror='899aa6', grille='0a111a', accent='222832', surround='adb6bc', metal='c4d1d7',
               rim='cad0d7', tyre='222831', rotor='6d7883')
palette.update({k:'e4c734' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','housing','wing'):
        return 'paint'
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','939ea5':'metal','667785':'mirror'}.get(k[6:],'trim')
    return k


def render(data,cam,size,u,v,scale,paint,light=(.48,.91,.4),project=None):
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
        xyz = project(world) if project else world@cam.T*scale+[u,v,0]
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
            if tag=='head':
                value = .94
            spec = max(0,np.dot(f,unit(cam[2]+unit(light))))**18
            rgb[roi][mask] = np.clip(base*value+spec*42,0,255)
    return Image.fromarray(rgb),parts,normal

def overlay(ref,parts,normal,lamps_only=False):
    edge = np.zeros(parts.shape,np.uint8)
    if lamps_only:
        parts = np.isin(parts,[list(palette).index(key)+1 for key in ('head','tail','metal')])
    for axis in [0,1]:
        adj = np.roll(parts,1,axis=axis)
        change = parts!=adj
        if not lamps_only:
            cos = (normal*np.roll(normal,1,axis=axis)).sum(2)
            tyre = list(palette).index('tyre')+1
            glass = list(palette).index('glass')+1
            change |= (parts>0)&(parts!=tyre)&(parts!=glass)&(cos<.986)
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


assert mode in ('game','draft')
dest = stage if mode=='draft' else root/'checks'
dest.mkdir(exist_ok=True)
data = json.loads(((source/'draft.json') if mode=='draft' else work/mode/(car+'.json')).read_text())
if mode=='game':
    draft = json.loads((source/'draft.json').read_text())
    for tag,faces in draft.items():
        np.testing.assert_allclose(data[tag],faces,atol=.001,rtol=0)
color = '47637a'
calibration = json.loads((source/'views.json').read_text())
panels = []
lamps = []
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open(root/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    # Use the calibrated pixel scale of each original crop.
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
    img = overlay(ref,ids,normals)
    panels.append(img)
    edges = overlay(ref,ids,normals,True)
    if view=='top':
        # Plan alone reveals how far the outer lens wraps round the corner.
        plan = edges.crop((1665,58,1896,354)).transpose(Image.Transpose.ROTATE_90)
    else:
        for end in ('front','rear'):
            if view!=end and view!='side':
                continue
            lo,hi = (720,1160) if end=='front' else (875,1280)
            x = (-2490 if end=='front' else 2030) if view=='side' else (300 if end=='front' else -980)
            lamps.append(edges.crop(tuple(round(n) for n in (
                u+x*k/1000,v-hi*k/1000,u+(x+760)*k/1000,v-lo*k/1000))))
    img.save(dest/f'overlay-{mode}-{view}.png')
    model.save(dest/f'model-{view}.png')
sheet(panels,800,370).save(dest/'model-overlay.png')
sheet(lamps,600,340).save(dest/'model-lamps.png')
sheet([lamps[1],lamps[3],plan],630,365,3).save(dest/'model-tail-three-views.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),768,675,.275,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55))[0]
    views.append(im)
quarters = sheet(views,810,430)
quarters.save(stage/'angles.png')
if mode=='game':
    quarters.save(dest/'model-quarters.png')
    sheet(views[1:3],1080,574).save(dest/'model-rear-quarters.png')
    # Keep the observer fixed for each half-turn of the light.
    angles = []
    shell = {m:t for m,t in data.items() if m!='rim' and not m.startswith('wheel')}
    for azimuth in [38,142]:
        for heading in [30,120,210,300]:
            light = camera(heading,24)[2]
            angles.append(render(shell,camera(azimuth,16),(970,535),485,432,.172,color,light)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')

    # Keep matching cameras and pixel scales when comparing revisions.
    def comparison(file,box):
        before=dest/(file+'-before-profile.png')
        return [Image.open(path).crop(box) for path in (before,dest/(file+'.png'))]

    if (dest/'model-side-before-profile.png').is_file():
        sheet(comparison('model-side',(0,0,1916,700)),1536,562,1).save(dest/'model-profile-revision.png')
        pairs = [
            ('model-side',(1140,142,1890,504)),
            ('overlay-game-side',(0,206,614,584)),
            ('overlay-game-side',(1688,390,1916,580)),
            ('model-lamps',(0,0,1200,680)),
        ]
        for name,(file,box) in zip(('shoulder','nose','exhaust','lenses'),pairs):
            sheet(comparison(file,box),800,round(800*(box[3]-box[1])/(box[2]-box[0]))).save(
                dest/('model-'+name+'-revision.png'))

    # Use identical camera positions and directional light on both versions.
    # Shade the red lens by face normal to reveal folds in its outer end.
    def side_details(assembly):
        result = []
        for a,x,y,z in [(67,950,940,1500),(119,920,1090,-1900)]:
            cam = camera(a,8)
            u,v,_ = cam @ np.array([x,y,z])*.72
            result.append(render(assembly,cam,(960,506),480-u,253-v,.72,
                                 '506e88',(.26,.94,.4))[0])
        return result
    current = side_details(data)
    sheet(current,856,452).save(dest/'model-wing-panels.png')
    previous = work/'beforeSideGame'/f'{car}.json'
    if previous.exists():
        old = json.loads(previous.read_text())
        sheet(side_details(old)+current,768,406).save(dest/'model-wing-revision.png')
        side = Image.open(dest/'model-side.png')
        u,v,k = calibration['side']
        before = render(old,camera(90),side.size,u,v,k/1000,color)[0]
        sheet([im.crop((0,0,1916,700)) for im in (before,side)],1400,512,1).save(
            dest/'model-side-flow.png')

    rails = []
    for view,box in [('front',(140,0,708,148)),('rear',(251,0,819,148)),
                     ('side',(760,0,1670,120)),('top',(760,160,1670,285))]:
        rails.append(Image.open(dest/f'overlay-game-{view}.png').crop(box))
    sheet(rails,790,180).save(dest/'model-rails.png')

    old_front = dest/'overlay-game-front-before-taper.png'
    if old_front.is_file():
        sheet([Image.open(old_front),Image.open(dest/'overlay-game-front.png')],
              850,796).save(dest/'model-front-revision.png')

    # Approximate perspective from wheel hubs, lamp ends and glass corners
    # in the 500 x 333 launch photos. Distances in mm, scale in px/mm.
    pairs, contours = [], []
    for name,a,e,r,u,v,k,distance in [
        ('front-quarter',-16.9,-.1,-.48,221,181,.0935,9700),
        ('rear-left',148.36,.6,-.49,275,214,.0845,22198),
        ('rear-quarter',-136.76,3.57,6.75,245,202,.0835,12547),
        ('rear',180.1,2.1,0,283,185,.100,15400)
    ]:
        cam = camera(a,e,r)
        def project(world):
            x,y,z = ((world-[0,900,-149])@cam.T).transpose(2,0,1)
            scale = k/(1-z/distance)
            return np.stack([u+x*scale,v+y*scale,z],axis=-1)
        photo = Image.open(root/'photos'/(name+'.jpg'))
        model,ids,_ = render(data,cam,photo.size,u,v,k,color,cam[2]+[.4,1,.2],project)
        pairs.extend([photo,model])
        # Show just the projected perimeter, including the fitted wheels.
        mask = Image.fromarray((ids>0).astype(np.uint8)*255)
        edge = np.asarray(mask.filter(ImageFilter.MaxFilter(3))) != np.asarray(mask)
        traced = photo.convert('RGB')
        traced.paste('#00f5da',mask=Image.fromarray(edge))
        contours.append(traced)
    sheet(contours,504,337).save(dest/'model-photo-outline.png')
    sheet(pairs,504,337).save(dest/'model-photo-comparison.png')

    orbit = []
    for a in range(0,360,30):
        cam = camera(a,8)
        orbit.append(render(data,cam,(820,400),410,330,.143,color,cam[2]+[.3,1,.2])[0])
    sheet(orbit,500,246,3).save(dest/'model-orbit.png')
