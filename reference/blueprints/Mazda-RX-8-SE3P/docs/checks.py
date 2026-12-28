"""Inspect the Blender draft or the actual makeCar assembly using the same cameras.
Usage: python3 checks.py <workdir> draft|game [vehicle ID]
Rasterizer and edge extraction adapted from Toyota-GR86/docs/checks.py.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter

sys.path.insert(0,str(Path(__file__).resolve().parent))
from versions import version
car = sys.argv[3] if len(sys.argv)>3 else 'rx8'
root,record,profile,fog,color = version(car)
late = record['family']['year']>=2008
speed = profile=='rx8ms'
work = Path(sys.argv[1])
mode = sys.argv[2]
stage = work/mode/car
stage.mkdir(parents=True,exist_ok=True)
source = work/'out'/profile


def unit(a):
    return a / np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))


def camera(angle,pitch=0,roll=0):
    a,b,r = np.deg2rad([angle,pitch,roll])
    n = [np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)]
    h = [np.cos(a),0,-np.sin(a)]
    spin = np.array([[np.cos(r),-np.sin(r),0],[np.sin(r),np.cos(r),0],[0,0,1]])
    return spin @ np.array([h,np.cross(h,n),n])


palette = dict(red='e31e32',fog='e1e7ed', surround='adb6bc', glass='243449', trim='202733', liner='202733', head='ffffff', tail='f92035',
               mirror='899aa6', grille='0a111a', grilleSide='3c3c42', accent='222832', metal='c4d1d7',
               rim='cad0d7', tyre='222831', rotor='6d7883')
palette.update({k:'e4c734' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','housing','wing'):
        return 'paint'
    if k in palette:
        return k
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','939ea5':'metal','667785':'mirror'}.get(k[6:],'trim')
    return k


def render(data,cam,size,u,v,scale,paint,light=(.48,.91,.4),project=None,glass_normals=None):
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
        pane = glass_normals if tag=='glass' else None
        for index in np.flatnonzero(use):
            tri,N,f = xyz[index],n[index],norm[index]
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
            if pane is not None:
                # Interpolate only within the actual assembled glass triangles.
                row,col = np.nonzero(mask)
                pixel = np.column_stack((col+x,row+y,np.ones(len(row))))
                coef = pixel @ np.linalg.inv(np.column_stack((tri[:,:2],np.ones(3))))
                if project:
                    coef *= tri[:,2]
                f = unit(coef @ pane[index])
            sun = np.maximum(0,f @ unit(light))
            sky = f[...,1]*.5+.5
            value = .48+.23*sky+.43*sun
            if tag in ('head','tail'):
                value = .94
            spec = np.maximum(0,f @ unit(cam[2]+unit(light)))**18
            rgb[roi][mask] = np.clip(base*np.asarray(value)[...,None]+spec[...,None]*42,0,255)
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


def assembly(name):
    path = work/name
    data = json.loads((path/(car+'.json')).read_text())
    normals = np.array(json.loads((path/(car+'-glass-normals.json')).read_text()))
    assert normals.shape == (len(data['glass']),3,3)
    return data,normals


assert mode in ('game','draft')
dest = stage if mode=='draft' else root/'checks'
dest.mkdir(exist_ok=True)
draft = json.loads((source/'draft.json').read_text())
if not fog and 'fog' in draft:
    draft['grille'].extend(draft.pop('fog'))
data,glass = draft,None
before,old_glass = None,None
if mode=='game':
    data,glass = assembly('game')
    colors = work/'game'/(car+'-colors.json')
    if colors.exists():
        palette.update(json.loads(colors.read_text()))
    if (work/'before'/(car+'.json')).exists():
        before,old_glass = assembly('before')
    assert {k for k in data if k!='rim' and not k.startswith('wheel')}==set(draft)
    for tag,faces in draft.items():
        np.testing.assert_allclose(data[tag],faces,atol=.001,rtol=0)
calibration = json.loads((source/'views.json').read_text())
panels = []
comparisons = []
lamps = []
lamp_comparisons = []
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open(root/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    # Enlarge the four line drawings uniformly. The overlays use
    # the exported camera scale, not a fit to the model bounding box.
    factor = 1 if late else 7
    ref = ref.resize(tuple(a*factor for a in ref.size),Image.Resampling.LANCZOS)
    u,v,k = u*factor,v*factor,k*factor
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color,glass_normals=glass)
    img = overlay(ref,ids,normals)
    panels.append(img)
    if before:
        _,old_ids,old_normals = render(before,cam,ref.size,u,v,k/1000,color,glass_normals=old_glass)
        comparisons.extend([overlay(ref,old_ids,old_normals),img])
    if view!='top':
        edges = overlay(ref,ids,normals,True)
        if before:
            old_edges = overlay(ref,old_ids,old_normals,True)
        for end in ('front','rear'):
            if view!=end and view!='side':
                continue
            lo,hi = (420,850) if end=='front' else (610,1010)
            x = (-2220 if end=='front' else 1570) if view=='side' else (300 if end=='front' else -925)
            box = tuple(round(n) for n in (
                u+x*k/1000,v-hi*k/1000,u+(x+690)*k/1000,v-lo*k/1000))
            lamps.append(edges.crop(box))
            if before:
                lamp_comparisons.extend([old_edges.crop(box),lamps[-1]])
    img.save(dest/f'model-overlay-{view}.png')
    model.save(dest/f'model-{view}.png')
sheet(panels,800,370).save(dest/'model-overlay.png')
sheet(lamps,600,340).save(dest/'model-lamps.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),768,614,.337,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55),glass_normals=glass)[0]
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
            angles.append(render(shell,camera(azimuth,16),(970,535),485,383,.214,color,light,glass_normals=glass)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')

    # Compare both brochure photos using separate pinhole cameras.
    # Estimate from the two visible wheels and bumper, using the original image size.
    pairs = []
    lenses = [
        ('front',(49.69088,10.52505,-1.85165,376.82595,197.02433,3.62087,130.52767)),
        ('rear',(148.9,3.55,-1.42,280.1,209.8,6.57,141.8))
    ]
    if late:
        lenses = [
            ('front',(45.33746,2.92844,-1.8103,331.74261,243.70241,14.91392,156.77154)),
            ('rear',(133.94789,4.57405,-2.76157,271.17663,244.89418,7.92986,152.37912))
        ]
    if speed:
        lenses = [
            ('front',(-33.39748,-1.38264,-.47478,178.6262,160.27051,6.85107,80.40666)),
            ('rear',(-150.78429,2.02541,.4117,243.76309,145.05631,4.94985,102.92326))
        ]
    for end,params in lenses:
        angle,elev,roll,u,v,d,k = params
        cam = camera(angle,elev,roll)
        centre = np.array([u,v])

        name = end+'-quarter.jpg'
        if not (root/'photos'/name).exists():
            name = ('type-rs-' if late else 'type-s-')+name
        photo = Image.open(root/'photos'/name)
        principal = np.array(photo.size)/2
        def perspective(world):
            q = (world/1000-[0,.65,0]) @ cam.T
            z = q[...,2:]
            xy = centre+(d*k*q[...,:2]+z*(centre-principal))/(d-z)
            return np.concatenate((xy,1.e4/(d-z)),axis=-1)

        view = render(data,cam,photo.size,0,0,1,color,(.4,1,.3 if end=='front' else -.3),perspective,glass)[0]
        crop = (0,36,400,279) if speed else (0,65,640,402)
        pairs.extend(img.crop(crop) for img in (photo,view))
    sheet(pairs,640,389 if speed else 337).save(dest/'model-photo-comparison.png')

    if before:
        # Use the same registered projection for each pair, including wheels.
        sheet(comparisons,920,410).save(dest/'model-overlay-revision.png')
        sheet(lamp_comparisons,600,340).save(dest/'model-lamps-revision.png')
        shots = []
        for yaw,pitch in [(59,14),(90,2),(143,9)]:
            light = (.58,.93,.46 if yaw<=90 else -.46)
            for model,pane in [(before,old_glass),(data,glass)]:
                view = render(model,camera(yaw,pitch),(1850,886),925,665,.371,color,light,glass_normals=pane)[0]
                shots.append(view)
        overview = sheet(shots,900,430)
        result = Image.new('RGB',(overview.width,overview.height+70),'#192736')
        result.paste(overview,(0,70))
        draw = ImageDraw.Draw(result)
        font = ImageFont.load_default(size=26)
        for x,label,mesh in [(32,'BEFORE',before),(932,'AFTER',data)]:
            count = sum(len(t) for k,t in mesh.items() if k!='rim' and not k.startswith('wheel'))
            draw.text((x,21),f'RX-8   /   SE3P       {label}     {count} triangles',font=font,fill='#f7fafc')
        result.save(dest/'model-revision.png')
# Use the same Series II origin and scale for both generations. Only the
# visible tail material is outlined, so bumper occlusion remains measurable.
if mode=='game':
    late_root = version('rx8s08')[0]
    tail_views = []
    for view,yaw,u,v,k,x in [('rear',180,458.42,646.88,795.84/1.770,-835),
                             ('side',90,1017.18,632.82,1207.66/2.700,1740)]:
        scale = k/1000
        ref = Image.open(late_root/(view+'.png')).convert('L')
        box = (round(u+x*scale),round(v-1010*scale),
               round(u+(x+550)*scale),round(v-690*scale))
        ref = ref.crop(box)
        size = tuple(n*3 for n in ref.size)
        _,ids,_ = render(data,camera(yaw),size,3*(u-box[0]),3*(v-box[1]),
                         3*scale,color,glass_normals=glass)
        mask = Image.fromarray((ids==list(palette).index('tail')+1).astype('uint8')*255)
        border = np.asarray(mask.filter(ImageFilter.MaxFilter(5)))-np.asarray(mask.filter(ImageFilter.MinFilter(5)))
        canvas = ImageOps.colorize(ref.resize(size,Image.Resampling.LANCZOS),'#cf6b20','white')
        canvas.paste('#075bb5',(0,0,*size),Image.fromarray(border))
        tail_views.append(canvas)
    sheet(tail_views,650,380).save(dest/'model-tail-series2.png')
