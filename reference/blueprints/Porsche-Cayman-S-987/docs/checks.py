"""Inspect the Blender draft or the actual makeCar assembly using the same cameras.
Usage: python3 checks.py <workdir> draft|game [previous.json] [--photos 98721]
Rasterizer and edge extraction adapted from Toyota-GR86/docs/checks.py.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageOps, ImageFilter

car = 'cayman987'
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
               mirror='899aa6', grille='0a111a', accent='222832', metal='c4d1d7',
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
    rgb = np.full((h,w,3),[219,226,233] if project else [242,245,248],dtype=np.uint8)
    normal = np.zeros((h,w,3),np.float32)
    for k,faces in data.items():
        tag = material(k)
        color = paint if tag=='paint' else palette[tag]
        base = np.array(list(bytes.fromhex(color)))
        world = np.array(faces)
        # The assembled mesh has passed through Float32. Only reuse the
        # exported normals on a matching pane with the same triangle order.
        smooth = (tag=='glass' and world.shape==pane_normals.shape and
                  np.allclose(world,draft['glass'],atol=.001,rtol=0))
        norm = unit(np.cross(world[:,1]-world[:,0],world[:,2]-world[:,0]))
        xyz = project(world) if project else world@cam.T*scale+[u,v,0]
        n = np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0])
        use = n[:,2]<-1e-6
        for idx in np.flatnonzero(use):
            tri,N,f = xyz[idx],n[idx],norm[idx]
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
            # Interpolate the exported normals, correcting for depth in the
            # perspective comparisons (their third coordinate is inverse Z).
            # Keep geometric normals for detecting panel breaks in overlays.
            if smooth:
                normals = pane_normals[idx]
                if project:
                    normals = normals*tri[:,2:]
                dx,dy,c = np.linalg.solve(np.column_stack((tri[:,:2],np.ones(3))),normals)
                f = unit(xx[...,None]*dx+yy[...,None]*dy+c)[mask]
            sun = np.maximum(0,np.dot(f,unit(light)))
            sky = f[...,1]*.5+.5
            value = .48+.23*sky+.43*sun
            if tag in ('head','tail'):
                value = .94
            spec = np.maximum(0,np.dot(f,unit(cam[2]+unit(light))))**18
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


assert mode in ('game','draft')
dest = stage if mode=='draft' else root/'checks'
dest.mkdir(exist_ok=True)
data = json.loads(((source/'draft.json') if mode=='draft' else work/mode/(car+'.json')).read_text())
draft = json.loads((source/'draft.json').read_text())
pane_normals = np.array(json.loads((source/'glass-normals.json').read_text()))
if mode=='game':
    for tag,faces in draft.items():
        np.testing.assert_allclose(data[tag],faces,atol=.001,rtol=0)
color = 'd8ad29'
calibration = json.loads((source/'views.json').read_text())
panels = []
lamps = []
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open(root/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    # Enlarge the four line drawings uniformly. The overlays use
    # the exported camera scale, not a fit to the model bounding box.
    factor = 3
    ref = ref.resize(tuple(a*factor for a in ref.size),Image.Resampling.LANCZOS)
    u,v,k = u*factor,v*factor,k*factor
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
    img = overlay(ref,ids,normals)
    panels.append(img)
    if view!='top':
        edges = overlay(ref,ids,normals,True)
        for end in ('front','rear'):
            if view!=end and view!='side':
                continue
            lo,hi = (420,850) if end=='front' else (610,1010)
            x = (-2220 if end=='front' else 1510) if view=='side' else (300 if end=='front' else -925)
            lamps.append(edges.crop(tuple(round(n) for n in (
                u+x*k/1000,v-hi*k/1000,u+(x+690)*k/1000,v-lo*k/1000))))
    img.save(dest/f'overlay-{mode}-{view}.png')
    model.save(dest/f'model-{view}.png')
sheet(panels,800,370).save(dest/'model-overlay.png')
sheet(lamps,600,340).save(dest/'model-lamps.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),768,614,.337,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55))[0]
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
            angles.append(render(shell,camera(azimuth,16),(970,535),485,383,.214,color,light)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')


# Compare the assembled car to the six 98721 views. The pinhole cameras
# approximate the photographs, never the scale of the orthographic drawings.
if mode=='game' and '--photos' in sys.argv[3:]:
    photos = Path(sys.argv[sys.argv.index('--photos')+1])
    # yaw, pitch, roll, pixels/metre, distance, principal offset at 3883x2592
    cameras = {
        6130: (-127.7954,8.5490,2.3793,617.3187,5.80628,47.9340,37.3502),
        6132: (40.4390,16.9174,-.1655,711.9616,3.69231,422.8490,-230.4340),
        6146: (-138.4778,.9910,1.4829,807.8181,6.65644,131.2346,188.2143),
        6147: (89.8790,-1.3076,-.4745,568.2045,11.05181,11.0327,134.6474),
        6152: (31.3559,1.5699,.6250,754.5519,13.53681,403.4668,188.9521),
        6162: (153.0685,28.2923,-16.1156,1018.8821,2.77704,-196.4340,-455.5235),
    }

    def compare_photo(code,box,width):
        yaw,pitch,roll,k,distance,u,v = cameras[code]
        cam = camera(yaw,pitch,roll)
        zoom = width/(box[2]-box[0])
        size = (width,round(zoom*(box[3]-box[1])))
        def projection(world):
            eye = (world-[0,650,0])@cam.T/1000
            z = eye[...,2:]
            uv = (eye[...,:2]*k+[u,v])/(1-z/distance)+[1941.5,1296]
            return np.concatenate(((uv-box[:2])*zoom,10000/(distance-z)),axis=-1)

        with Image.open(photos/f'_DSC{code}.JPG') as photo:
            crop = tuple(np.array(box)*([photo.width/3883,photo.height/2592]*2))
            ref = photo.resize(size,Image.Resampling.LANCZOS,box=crop)
        sun = (.5*np.sign(yaw),1,.33*np.sign(cam[2,2]))
        model = render(data,cam,size,0,0,1,'38485b',sun,projection)[0]
        return [ref,model]

    for name,rows,width in [
        ('fenders',[(6147,(770,1180,1690,1580)),(6147,(2260,1110,3180,1510)),
                    (6152,(1750,1230,2670,1630)),(6146,(1010,1170,2206,1690))],740),
        ('front',[(6132,(690,400,3500,2280)),(6152,(800,850,3520,2200))],850),
        ('rear',[(6147,(500,900,3320,1960)),(6130,(390,800,3240,2110)),
                 (6146,(120,810,3470,2350))],850),
        ('hatch',[(6162,(360,0,3800,2530))],930)]:
        pairs = []
        for code,box in rows:
            pair = compare_photo(code,box,width*2)
            pairs.append(sheet(pair,width,pair[0].height//2))
        plate = Image.new('RGB',(width*2,sum(im.height for im in pairs)),'white')
        row = 0
        for pair in pairs:
            plate.paste(pair,(0,row))
            row += pair.height
        plate.save(dest/f'model-black-{name}.png')


# Supply the earlier makeCar JSON for side-by-side inspection. Default to
# the original rear comparison unless --front is requested.
if mode=='game' and len(sys.argv)>3 and not sys.argv[3].startswith('--'):
    original = json.loads(Path(sys.argv[3]).read_text())
    if '--ends' in sys.argv[4:]:
        ends = []
        for name,cam,boxes in [
            ('side',camera(90),[(0,68,105,158),(462,56,567,146)]),
            ('top',camera(90,90),[(0,123,105,231),(462,123,567,231)])]:
            u,v,k = calibration[name]
            for box in boxes:
                ref = Image.open(root/(name+'.png')).convert('RGB').crop(box)
                bg = ref.resize(tuple(6*n for n in ref.size))
                for shell in [original,data]:
                    _,ids,normals = render(shell,cam,bg.size,(u-box[0])*6,(v-box[1])*6,k*.006,color)
                    ends.append(overlay(bg,ids,normals))
        sheet(ends[:4],460,396).save(dest/'model-ends-side.png')
        sheet(ends[4:],460,474).save(dest/'model-ends-top.png')
        views = []
        for yaw,pitch,focus,zoom in [(0,17,(0,515,1920),.75),
                                     (180,9,(0,598,-1850),.77),
                                     (140,10,(650,515,-1630),1.45)]:
            cam = camera(yaw,pitch)
            x,y,_ = cam@focus
            for shell in [original,data]:
                views.append(render(shell,cam,(1440,600),720-x*zoom,300-y*zoom,zoom,color)[0])
        sheet(views,630,264).save(dest/'model-bumpers-comparison.png')
        sys.exit(0)
    front = '--front' in sys.argv[4:]
    end = 'head' if front else 'tail'
    regions = [('front',camera(0),(158,47,250,120)),
               ('side',camera(90),(0,49,161,122)),
               ('top',camera(90,90),(0,157,161,251))] if front else [
               ('rear',camera(180),(9,60,86,104)),
               ('side',camera(90),(462,59,560,109)),
               ('top',camera(90,90),(460,164,560,243))]
    panels,facets = [],[]
    for name,cam,box in regions:
        u,v,k = calibration[name]
        ref = Image.open(root/(name+'.png')).convert('RGB').crop(box)
        size = tuple(n*8 for n in ref.size)
        enlarged = ref.resize(size)
        for shell in [original,data]:
            _,ids,normals = render(shell,cam,size,(u-box[0])*8,(v-box[1])*8,k*.008,color)
            panels.append(overlay(enlarged,ids,normals,True))
            if front:
                facets.append(overlay(enlarged,ids,normals))
    sheet(panels,680,404).save(dest/f'model-{end}-overlay.png')
    if front:
        sheet(facets,850,456).save(dest/'model-fender-overlay.png')
    panels = []
    angles = [(35,10),(64,16),(-35,10),(-45,36)] if front else [(146,8),(121,13),(-146,8)]
    for angle,pitch in angles:
        cam = camera(angle,pitch)
        sign = np.sign(angle)
        target = [sign*620,695,1700] if front else [sign*700,740,-1830]
        x,y,_ = cam@target
        light = (sign*.55,1,.55 if front else -.55)
        for shell in [original,data]:
            panels.append(render(shell,cam,(1200,620),600-x*1.12,310-y*1.12,1.12,
                                 color,light)[0])
    sheet(panels,680,352).save(dest/f'model-{end}-comparison.png')

    if not front:
        # Approximate the close-up from the outer lamp and wheel lip.
        # Grazing light reveals any spurious diagonal across the paint.
        panels = []
        cam = camera(36.9,22.1)
        for light,finish in [((.3,1,.2),'445061'),((.55,.36,-.7),'9daec2')]:
            for shell in [original,data]:
                panels.append(render(shell,cam,(1488,912),1487.4,302.56,2.42568,finish,light)[0])
        sheet(panels,558,342).save(dest/'model-head-arch.png')
        panels = []
        for angle,pitch,sign in [(80,14,1),(100,14,-1),(52,23,1),(128,23,-1)]:
            cam = camera(angle,pitch)
            x,y,_ = cam@[825,654,1250*sign]
            light = (.45,1,.48*sign) if pitch==14 else (.75,1,-.6*sign)
            for shell in [original,data]:
                panels.append(render(shell,cam,(1500,600),750-x,300-y,1,'9daec2',light)[0])
        sheet(panels,700,280).save(dest/'model-arch-comparison.png')

    if front:
        # One pinhole camera for both assemblies, fitted to the brochure
        # photo using the wheel centres, screen corners, mirrors and nose.
        photo = Image.open(root/'photos/front-high-quarter.jpg').convert('RGB')
        assert photo.size==(961,651)
        cam = camera(-21.608,10.594,-15.926)
        def project(world):
            v = (world-[0,650,0])@cam.T/1000
            z = v[...,2:]
            uv = (v[...,:2]*174.915+[56.682,30.35])/(1-z/7.64015)+[480,325]
            return np.concatenate((uv*3,10000/(7.64015-z)),axis=-1)

        whole,detail,lamps = [],[],[]
        for shell in [None,original,data]:
            if shell is None:
                im,mag = photo,1
            else:
                im = render(shell,cam,(2883,1953),0,0,1,'bfc3c6',(-.4,1,.42),project)[0]
                mag = 3
            for row,box in [(whole,(290,188,910,580)),(detail,(389,328,745,477)),
                            (lamps,(525,388,657,465))]:
                row.append(im.crop(tuple(mag*v for v in box)))
        if original['head'] != data['head']:
            sheet(lamps,396,231,3).save(dest/'model-lower-lip.png')
        # Compare the full width of the nose under raking light.
        views = []
        for yaw,pitch in [(0,4),(28,13)]:
            cam = camera(yaw,pitch)
            x,y,_ = cam@[0,740,1570]
            for shell in [original,data]:
                views.append(render(shell,cam,(1800,756),900-x*.88,378-y*.88,.88,
                                    'e8af24',(-1,.65,.12))[0])
        sheet(views,660,277).save(dest/'model-bonnet-compare.png')
        result = Image.new('RGB',(1860,652),'white')
        result.paste(sheet(whole,620,392,3),(0,0))
        result.paste(sheet(detail,620,260,3),(0,392))
        result.save(dest/'model-bonnet-photo.png')
        current = im.crop((1110,915,2325,1515))
        current.resize((810,400),Image.Resampling.LANCZOS).save(dest/'model-bonnet-current.png')
        sheet([photo.crop((370,305,775,505)),current],680,336,2).save(dest/'model-fender-photo.png')

        # Brochure p. 11, a lower view of both projectors and the fog lamps.
        # Approximate perspective fitted to the wheels, glass corners and nose.
        tunnel = root/'photos/front-tunnel.jpg'
        if not tunnel.exists():
            import pymupdf as pdf
            with pdf.open(root/'docs/brochure.pdf') as book:
                ref = book[10].get_images()[0][0]
                pdf.Pixmap(pdf.csRGB,pdf.Pixmap(book,ref)).save(str(tunnel),jpg_quality=96)
        cam = camera(-19.933,8.492,-8.700)
        def tunnel_view(world):
            v = (world-[0,650,0])@cam.T/1000
            z = v[...,2:]
            uv = (v[...,:2]*133.256+[-53.981,-18.860])/(1-z/5.567)+[210,134]
            return np.concatenate((uv*3,10000/(5.567-z)),axis=-1)

        views = [Image.open(tunnel).crop(tuple(round(x*1902/850) for x in (410,70,830,345)))]
        for shell in (original,data):
            views.append(render(shell,cam,(1260,825),0,0,1,'bfc3c6',(-.4,1,.42),tunnel_view)[0])
        sheet(views,540,354,3).save(dest/'model-tunnel.png')
