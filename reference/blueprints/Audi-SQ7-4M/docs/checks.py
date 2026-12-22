"""Inspect the Blender draft or the actual makeCar assembly using the same cameras.
Usage: python3 checks.py <workdir> draft|game
Rasterizer and edge extraction adapted from Toyota-GR86/docs/checks.py.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageOps, ImageFilter

car = 'sq7'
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
               mirror='899aa6', grille='0a111a', accent='222832', surround='b8c0c6', metal='c4d1d7',
               rim='cad0d7', tyre='222831', rotor='48494a', caliper='27282a', titanium='65686d', cut='e4e5e7')
palette.update({k:'e4c734' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','housing','wing'):
        return 'paint'
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','939ea5':'metal','667785':'mirror'}.get(k[6:],'trim')
    return k


def render(data,cam,size,u,v,scale,paint,light=(.48,.91,.4),project=None,body_vectors=None):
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
            if tag=='glass' and body_vectors is not None:
                # Interpolate only the exported normals for this pane.
                rows,cols = np.nonzero(mask)
                pixels = np.stack((cols+x,rows+y,np.ones(len(rows))))
                weights = np.linalg.solve(np.column_stack((tri[:,:2],np.ones(3))).T,pixels)
                f = unit(weights.T @ body_vectors[index])
                normal[roi][mask] = f
                sun = np.maximum(0,f @ unit(light))
                spec = np.maximum(0,f @ unit(cam[2]+unit(light)))**18
                value = .48+.23*(f[:,1]*.5+.5)+.43*sun
                rgb[roi][mask] = np.clip(base*value[:,None]+spec[:,None]*42,0,255)
                continue
            normal[roi][mask] = f
            sun = max(0,np.dot(f,unit(light)))
            sky = f[1]*.5+.5
            value = .48+.23*sky+.43*sun
            if tag in ('head','tail'):
                value = .94
            spec = max(0,np.dot(f,unit(cam[2]+unit(light))))**18
            rgb[roi][mask] = np.clip(base*value+spec*42,0,255)
    return Image.fromarray(rgb),parts,normal

def overlay(ref,parts,normal,lamps_only=False):
    edge = np.zeros(parts.shape,np.uint8)
    if lamps_only:
        parts = np.isin(parts,[list(palette).index(key)+1 for key in ('head','tail')])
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
vector_file = source/'draft-glass.json' if mode=='draft' else work/mode/(car+'-glass.json')
pane_vectors = np.array(json.loads(vector_file.read_text())).reshape(-1,3,3)
paint_file = work/'game/sq7-paint.json'
color = json.loads(paint_file.read_text()) if paint_file.exists() else '2148aa'
calibration = json.loads((source/'views.json').read_text())
panels = []
lamps = []
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open(root/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    # Enlarge the four line drawings uniformly. The overlays use
    # the exported camera scale, not a fit to the model bounding box.
    factor = 2
    ref = ref.resize(tuple(a*factor for a in ref.size),Image.Resampling.LANCZOS)
    u,v,k = u*factor,v*factor,k*factor
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color,body_vectors=pane_vectors)
    img = overlay(ref,ids,normals)
    panels.append(img)
    if view!='top':
        edges = overlay(ref,ids,normals,True)
        for end in ('front','rear'):
            if view!=end and view!='side':
                continue
            lo,hi = (710,1100) if end=='front' else (850,1250)
            x = (-2500 if end=='front' else 1890) if view=='side' else (300 if end=='front' else -925)
            lamps.append(edges.crop(tuple(round(n) for n in (
                u+x*k/1000,v-hi*k/1000,u+(x+690)*k/1000,v-lo*k/1000))))
    img.save(dest/f'overlay-{mode}-{view}.png')
    model.save(dest/f'model-{view}.png')
sheet(panels,800,370).save(dest/'model-overlay.png')
sheet(lamps,600,340).save(dest/'model-lamps.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),768,614,.293,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55),body_vectors=pane_vectors)[0]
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
            angles.append(render(shell,camera(azimuth,16),(970,535),485,383,.18,color,light,body_vectors=pane_vectors)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')

    # For a before/after sheet supply the previous assembly JSON as argv[3].
    if len(sys.argv)>3 and not sys.argv[3].startswith('--'):
        previous = json.loads(Path(sys.argv[3]).read_text())
        for name,angle,pitch,scale,size,centre in [
                ('quarter',-118,9,.54,(880,720),(-960,615,-1660)),
                ('side',104,8,.285,(1620,630),(0,860,0))]:
            cam = camera(angle,pitch)
            u,v = np.array(size)/2 - (cam @ centre)[:2]*scale
            pair = [render(body,cam,size,u,v,scale,color,(.60 if angle>0 else -.60,1,-.55),
                           body_vectors=vectors)[0]
                    for body,vectors in [(previous,None),(data,pane_vectors)]]
            sheet(pair,*size,columns=2 if name=='quarter' else 1).save(dest/f'model-{name}-revision.png')

    # Use the same view for the licence recess and the rear glass.
    rear = render(data,camera(157,12),(1280,900),367,792,.405,color,
                  (.35,.85,-.62),body_vectors=pane_vectors)[0]
    rear.save(dest/'model-tailgate.png')

    if len(sys.argv)>4 and sys.argv[3]=='--nose':
        old = Path(sys.argv[4])
        previous = json.loads(old.read_text())
        normals = np.array(json.loads(old.with_name('sq7-glass.json').read_text())).reshape(-1,3,3)
        comparisons = []
        size = (1220,700)
        for angle,pitch in [(0,5),(45,17)]:
            cam = camera(angle,pitch)
            scale = .54
            u,v = np.array(size)/2 - (cam @ (0,740,2200))[:2]*scale
            for body,vectors in [(previous,normals),(data,pane_vectors)]:
                comparisons.append(render(body,cam,size,u,v,scale,color,(.75,.65,.55),
                                          body_vectors=vectors)[0])
        sheet(comparisons,*size).save(dest/'model-grille-revision.png')

# Pinhole camera fitted to the brochure photo, with no image deformation.
photo = Image.open(root/'photos/front-quarter-black.jpg').convert('RGB')
cam = camera(-33.82,2.88,-.17)
def brochure(world):
    xyz = (world-[0,900,0])@cam.T
    ratio = 4442/(13845-xyz[...,2:])
    pixels = (xyz[...,:2]+[-119.26,-79.26])*ratio+[664,372]
    return np.concatenate([pixels,1000*ratio],axis=-1)

def matched(body,normals):
    return render(body,cam,photo.size,0,0,1,color,(-.36,.91,.48),
                  project=brochure,body_vectors=normals)[0]
model = matched(data,pane_vectors)
crop = (645,225,1328,650)
sheet([photo.crop(crop),model.crop(crop)],683,425).save(dest/'model-photo-nose.png')
sheet([photo,model],1328,744,1).save(dest/'model-photo-full.png')

if mode=='game':
    # Rotate the same assembly through low, level and elevated views.
    views = []
    for pitch in [-5,5,24]:
        for azimuth in [0,-20,-40,-60,-80]:
            cam = camera(azimuth,pitch)
            size = (760,490)
            u,v = np.array(size)/2-(cam @ (0,745,2110))[:2]*.325
            views.append(render(data,cam,size,u,v,.325,color,(-.38,.84,.5),
                                body_vectors=pane_vectors)[0])
    sheet(views,490,316,5).save(dest/'model-nose-angles.png')

# Individual pinhole fits in a 640 x 400 reference frame. Keep these
# fixed when comparing revisions. Last field is 10000 / distance in mm.
cameras = {
    'front': (1.07,1.03,.01,370.31,189.13,.16964,.63672),
    'turn': (-20.49,2.53,-5.80,271.01,189.63,.14960,.99253),
    'low': (-37.01,-2.04,-2.79,290.91,241.42,.12720,.90117),
    'road': (-44.21,8.13,3.61,254.98,174.19,.11239,2.1919),
    'side': (91.69,2.05,.50,318.07,179.03,.09575,.97668),
    'rear-quarter': (159.09,1.31,-.10,302.20,201.96,.13137,.81021),
    'rear': (179.92,.65,.03,312.59,204.46,.18415,.52961),
}
overlays, blends, revisions = [], [], []
def registered(photo,rendered,parts):
    # Keep the original background. Mix the two vehicles at equal opacity.
    mask = Image.fromarray((parts!=0).astype('uint8')*255)
    blend = Image.composite(Image.blend(photo,rendered,.5),photo,mask)
    guide = Image.new('RGBA',photo.size)
    layer = rendered.copy()
    layer.putalpha(mask)
    def trace(region,ink):
        inside = Image.fromarray(region.astype('uint8')*255)
        border = np.asarray(inside.filter(ImageFilter.MaxFilter(3))) - np.asarray(inside.filter(ImageFilter.MinFilter(3)))
        guide.paste(ink,(0,0,*photo.size),Image.fromarray(border))
    for key in ['glass','head','tail','surround','trim']:
        region = parts==list(palette).index(key)+1
        trace(region,'#4ce9ee')
    trace(parts!=0,'#ffdf46')
    annotated = Image.alpha_composite(blend.convert('RGBA'),guide).convert('RGB')
    return blend,annotated,layer,guide

def compare(name,params):
    photo = Image.open(root/'photos'/f'tdi-{name}.jpg').convert('RGB')
    a,b,r,u,v,s,k = params
    view = camera(a,b,r)
    def project(world):
        xyz = (world-[0,900,0])@view.T
        inv = 1/(1-xyz[...,2:]*k/10000)
        xy = (xyz[...,:2]*s+[u-320,v-200])*inv+[320,200]
        return np.concatenate([xy*photo.width/640,inv*1000],axis=-1)
    def picture(body,vectors):
        light = view[2]+[-.43,1.25,.08]
        return render(body,view,photo.size,0,0,1,color,light,
                      project=project,body_vectors=vectors)[:2]
    body = data
    if mode=='draft' and '--overlay' in sys.argv:
        assembly = json.loads((work/'baseline/sq7.json').read_text())
        body = {**data,**{k:v for k,v in assembly.items() if k in ('rim','cut','titanium','caliper','rotor') or k.startswith('wheel')}}
    current,parts = picture(body,pane_vectors)
    if name=='side' and mode=='game' and (work/'r20/sq7.json').exists():
        old = json.loads((work/'r20/sq7.json').read_text())
        prior = picture(old,pane_vectors)[0]
        box = (169,284,342,457)
        closeups = [im.crop(box).resize((519,519),Image.Resampling.LANCZOS)
                    for im in (photo,prior,current)]
        sheet(closeups,519,519,3).save(dest/'model-wheel-comparison.png')
    if mode=='game' or '--overlay' in sys.argv:
        blend,guide,layer,lines = registered(photo,current,parts)
        layer.save(dest/f'model-layer-{name}.png')
        lines.save(dest/f'model-lines-{name}.png')
        blends.append(blend)
        blend.save(dest/f'model-blend-{name}.png')
        guide.save(dest/f'model-trace-{name}.png')
        overlays.append(guide)
        if '--overlay' in sys.argv:
            baseline = work/'baseline'
            body = json.loads((baseline/'sq7.json').read_text())
            normals = np.array(json.loads((baseline/'sq7-glass.json').read_text())).reshape(-1,3,3)
            original,old_parts = picture(body,normals)
            _,old,old_layer,old_lines = registered(photo,original,old_parts)
            old_layer.save(dest/f'model-layer-{name}-540.png')
            old_lines.save(dest/f'model-lines-{name}-540.png')
            revisions.extend([old,guide])
            for y in {'low':[269,280,290,301],'turn':[230,245,260],'road':[236,250,265]}.get(name,[]):
                row = round(y*photo.width/640)
                print(name,y,*(round(np.flatnonzero(mask[row])[-1]*640/photo.width,1)
                              for mask in [old_parts,parts]))
            sheet([old,guide],*photo.size).save(dest/f'model-trace-{name}-revision.png')
    pair = [photo,current]
    if mode=='game' and (work/'before/sq7.json').exists():
        original = json.loads((work/'before/sq7.json').read_text())
        vectors = np.array(json.loads((work/'before/sq7-glass.json').read_text())).reshape(-1,3,3)
        pair.insert(1,picture(original,vectors)[0])
    sheet([photo,current],*photo.size).save(dest/f'model-tdi-{name}.jpg',quality=94)
    if len(pair)==3:
        sheet(pair,*photo.size,3).save(dest/f'model-tdi-{name}-revision.jpg',quality=94)
    return pair
rows = [compare(name,params) for name,params in cameras.items()]
if overlays:
    sheet(overlays,820,512,2).save(dest/'model-trace-all.png')
    sheet(blends,820,512,2).save(dest/'model-blend-all.png')
if revisions:
    sheet(revisions,720,450,2).save(dest/'model-trace-revision.png')
sheet([im for row in rows for im in (row[0],row[-1])],640,400).save(dest/'model-tdi-all.jpg',quality=92)
if len(rows[0])==3:
    sheet([im for row in rows for im in row],640,400,3).save(dest/'model-tdi-revision.jpg',quality=92)

if mode=='game' and revisions:
    import base64
    def embed(path):
        mime = 'jpeg' if path.suffix=='.jpg' else 'png'
        return f'data:image/{mime};base64,'+base64.b64encode(path.read_bytes()).decode()
    assets = [[embed(root/'photos'/f'tdi-{name}.jpg')] + [
        embed(dest/f'model-{kind}-{name}{suffix}.png')
        for suffix in ('','-540') for kind in ('layer','lines')] for name in cameras]
    template = (root/'docs/overlay.html').read_text()
    (dest/'model-compare.html').write_text(template.replace('/*DATA*/null',json.dumps(assets)))
