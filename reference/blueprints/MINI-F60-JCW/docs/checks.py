"""Render the editable or in-game geometry using the same calibrated cameras.

python3 checks.py <workdir> draft|cuts|game
Expect Blender's files in workdir/out and assembly.mjs output in workdir/game.
"""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageOps, ImageFilter

root = Path(__file__).resolve().parents[1]
work = Path(sys.argv[1])
mode = sys.argv[2]
stage = work/mode
if mode not in ('cuts', 'draft', 'game'):
    raise SystemExit('Expected draft, cuts or game')

if mode == 'cuts':
    # Recut only this car. Do not touch other vehicles or the approved snapshots.
    sys.path.insert(0, str(root.parent/'exhausts'))
    from cut import bake
    draft = json.loads((work/'out/draft.json').read_text())
    tips = json.loads((root/'vehicle.json').read_text())['exhaust']['tips']
    panels = {k: draft[k] for k in ('paint','trim','surround','accent','grille')}
    result = bake('f60jcw', panels, tips)
    (work/'out/exhaust-cuts.json').write_text(json.dumps(result, separators=(',',':'))+'\n')
    print('Replaced faces', {k: list(v) for k,v in result['cuts'].items()})
    sys.exit()

stage.mkdir(exist_ok=True)


def unit(a):
    return a / np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))


def camera(angle,pitch=0):
    a,b = np.deg2rad([angle,pitch])
    n = [np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)]
    h = [np.cos(a),0,-np.sin(a)]
    return np.array([h,np.cross(h,n),n])


palette = dict(glass='243449', trim='202733', head='ffffff', tail='f92035',
               mirror='899aa6', grille='0a111a', accent='222832',
               hardtop='252931',housing='24272a',roof='21252a',wing='21252a',
               surround='adb6bc',metal='939ea5',red='e31e32',rim='41454a', tyre='222831', rotor='6d7883')
palette.update(paint='bfc3c4',frame='212832')


def material(k):
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','667785':'mirror'}.get(k[6:],'trim')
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
            value = .42+.22*sky+.32*sun
            spec = max(0,np.dot(f,unit(cam[2]+unit(light))))**18
            if tag in ('head','tail'):
                value,spec = 1,0
            rgb[roi][mask] = np.clip(base*value+spec*17,0,255)
    return Image.fromarray(rgb),parts,normal


def overlay(ref,parts,normal):
    edge = np.zeros(parts.shape,np.uint8)
    for axis in [0,1]:
        adj = np.roll(parts,1,axis=axis)
        cos = (normal*np.roll(normal,1,axis=axis)).sum(2)
        plain = [list(palette).index(tag)+1 for tag in ('tyre','glass','head','tail')]
        change = (parts!=adj)|((parts>0)&~np.isin(parts,plain)&(cos<.986))
        edge[change] = 255
    mask = Image.fromarray(edge).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.62))
    canvas = ImageOps.colorize(ref.convert('L'),'#cf6b20','white')
    canvas.paste('#075bb5',(0,0,*ref.size),mask)
    return canvas


def changed_outline(before,after,view):
    """Compare the two installed bodies, masking spoke and brake detail."""
    canvas = Image.new('RGB', after.shape[::-1], '#f7f9fa')
    groups = {tag: i+1 for i,tag in enumerate(palette)}
    alias = np.arange(len(groups)+1)
    for tag in ('rim','rotor'):
        alias[groups[tag]] = groups['tyre']
    for parts,ink,width in [(before,'#e78339',5),(after,'#007571',3)]:
        layer = alias[parts]
        if view == 'side':
            # Outline each tyre as one disk, including the gaps between spokes.
            tyre = layer == groups['tyre']
            inside = np.logical_or.accumulate(tyre,0) & np.logical_or.accumulate(tyre[::-1],0)[::-1]
            layer[inside] = groups['tyre']
        edge = (layer != np.roll(layer,1,axis=0)) | (layer != np.roll(layer,1,axis=1))
        mask = Image.fromarray(edge.astype('uint8')*255).filter(ImageFilter.MaxFilter(width))
        canvas.paste(ink, (0,0,*canvas.size), mask.filter(ImageFilter.GaussianBlur(.55)))
    return canvas


def sheet(images,width,height,columns=2):
    out = Image.new('RGB',(width*columns,height*((len(images)+columns-1)//columns)),'white')
    for i,im in enumerate(images):
        obj = ImageOps.contain(im,(width-4,height-4),Image.Resampling.LANCZOS)
        out.paste(obj,(width*(i%columns)+(width-obj.width)//2,height*(i//columns)+(height-obj.height)//2))
    return out


dest = stage if mode=='draft' else work/'checks'
dest.mkdir(exist_ok=True)
data = json.loads(((work/'out'/'draft.json') if mode=='draft' else stage/'f60jcw.json').read_text())
if mode=='game':
    draft = json.loads((work/'out/draft.json').read_text())
    # Same order as replaceFaces in exhausts.mjs. A socket replaces one
    # triangle in place and appends the remainder of its tessellation.
    patch = json.loads((work/'out/exhaust-cuts.json').read_text())
    assert patch == json.loads((root/'exhaust-cuts.json').read_text())
    assert sum(map(len,draft.values())) == 1330
    xyz = np.array(patch['xyz']).reshape(-1,3)
    for tag,changes in patch['cuts'].items():
        for i,indices in sorted(changes.items(),key=lambda item:int(item[0])):
            first,*more = xyz[indices].reshape(-1,3,3).tolist()
            draft[tag][int(i)] = first
            draft[tag].extend(more)
    # Per eight-sided outlet, 16 triangles join bumper to barrel, 32 make
    # up the tube and lip, and 22 close the bore.
    added = dict(trim=32,metal=64,grille=44)
    for tag,faces in draft.items():
        assert len(data[tag]) == len(faces) + added.get(tag,0), tag
        np.testing.assert_allclose(data[tag][:len(faces)],faces,atol=.001,rtol=0)
    assert sum(len(data[tag]) for tag in draft) == 1490
    assert sum(len(data[tag]) for tag in draft if tag != 'wing') == 1454
color = '679498'
calibration = json.loads((work/'out/views.json').read_text())
baseline = work/'before/f60jcw.json'
old = json.loads(baseline.read_text()) if mode=='game' and baseline.exists() else None
panels,changes = [],[]
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open(root/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
    img = overlay(ref,ids,normals)
    panels.append(img)
    if old:
        old_ids = render(old,cam,ref.size,u,v,k/1000,color)[1]
        changes.append(changed_outline(old_ids,ids,view))

summary = sheet(panels,980,445)
summary.save(stage/'four.png')
if mode=='game':
    summary.save(dest/'model-contours.png')
    if changes:
        sheet(changes,1140,550).save(dest/'model-silhouette.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),768,639,.31,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55))[0]
    views.append(im)
quarters = sheet(views,810,430)
quarters.save(stage/'angles.png')
if mode=='game':
    quarters.save(dest/'model-quarters.png')
    # Keep the observer fixed for each half-turn of the light.
    angles = []
    shell = {m:t for m,t in data.items() if m!='rim' and not m.startswith('wheel')}
    for azimuth in [38,142]:
        for heading in [30,120,210,300]:
            light = camera(heading,24)[2]
            angles.append(render(shell,camera(azimuth,16),(970,535),465,383,.188,color,light)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')

    lamps = []
    for name,angle,x,y in [('front',0,680,804),('rear',180,690,867),
                           ('side',90,-1855,804),('side',90,1940,867)]:
        u,v,k = calibration[name]
        ref = Image.open(root/(name+'.png')).convert('RGB')
        left,top = round(u+x*k/1000)-130,round(v-y*k/1000)-110
        crop = ref.crop((left,top,left+260,top+220)).resize((780,660),Image.Resampling.LANCZOS)
        _,ids,n = render(data,camera(angle),crop.size,3*(u-left),3*(v-top),.003*k,color)
        lamps.append(overlay(crop,ids,n))
    sheet(lamps,445,375).save(dest/'model-lamp-detail.png')
    render(data,camera(37,9),(264,148),132,115,.056,'153730')[0].save(stage/'card.png')
    previous = work/'prev.json'
    if previous.exists():
        # Lighten the glazing to make the top edge visible against the black roof.
        palette['glass']='628ba8'
        comparison = [render(car,camera(90),(1024,402),-655,1380,.87,color)[0]
                      for car in (json.loads(previous.read_text()),data)]
        sheet(comparison,900,354,1).save(dest/'model-quarter-window.png')
    # Isolate the near side so the far window and backlight cannot mask the D pillar.
    near = {'glass':[t for t in data['glass'] if min(p[0] for p in t)>610]}
    u,v,k = calibration['side']
    rect = (1350,10,1920,325)
    ref = Image.open(root/'side.png').convert('RGB').crop(rect)
    _,ids,n = render(near,camera(90),ref.size,u-rect[0],v-rect[1],k/1000,color)
    overlay(ref,ids,n).save(dest/'model-quarter-overlay.png')
