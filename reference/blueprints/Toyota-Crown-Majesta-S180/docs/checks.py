"""Render the editable or in-game geometry using the same calibrated cameras.

python3 checks.py <workdir> draft|game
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
athlete = '--athlete' in sys.argv
if athlete:
    root = root.parent/'Toyota-Crown-Athlete-GRS184'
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
               mirror='899aa6', grille='0a111a', accent='222832',
               rim='cdd2d6', tyre='222831', rotor='6d7883')
if athlete:
    palette['chrome'] = 'edf1f5'
palette.update({k:'bfc3c4' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','housing'):
        return 'paint'
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','667785':'mirror'}.get(k[6:],'trim')
    return k


# Shade the assembled panes with their exported per-vertex normals.
glass_normals = None
if athlete and mode=='game':
    glass_normals = np.array(json.loads((stage/'grs184-glass.json').read_text())).reshape(-1,3,3)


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
            if tag=='glass' and glass_normals is not None:
                # Interpolate normals across this orthographic projection.
                iy,ix = np.nonzero(mask)
                coords = np.column_stack((ix+x,iy+y,np.ones(len(ix))))
                basis = np.column_stack((tri[:,:2],np.ones(3)))
                ns = unit(coords @ np.linalg.solve(basis,glass_normals[index]))
                normal[roi][mask] = ns
                reflected = 2*(ns@cam[2])[:,None]*ns-cam[2]
                sky = np.clip(.5+.5*reflected[:,1:2],0,1)
                highlight = np.maximum(0,reflected@unit(light))[:,None]**28
                rgb[roi][mask] = np.clip(base*(.52+.65*sky)+highlight*95,0,255)
                continue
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


def sheet(images,width,height,columns=2):
    out = Image.new('RGB',(width*columns,height*((len(images)+columns-1)//columns)),'white')
    for i,im in enumerate(images):
        obj = ImageOps.contain(im,(width-4,height-4),Image.Resampling.LANCZOS)
        out.paste(obj,(width*(i%columns)+(width-obj.width)//2,height*(i//columns)+(height-obj.height)//2))
    return out


dest = stage if mode=='draft' else root/'checks'
dest.mkdir(exist_ok=True)
data = json.loads(((work/'out'/'draft.json') if mode=='draft' else stage/('grs184.json' if athlete else 'majesta04.json')).read_text())
if mode=='game':
    draft = json.loads((work/'out/draft.json').read_text())
    for tag,faces in draft.items():
        np.testing.assert_allclose(data[tag],faces,atol=.001,rtol=0)
color = 'eceae4' if athlete else 'bfc3c4'
calibration = json.loads((work/'out/views.json').read_text())
panels = []
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open((root if athlete else root/'watabe')/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    if athlete:
        ref = ref.resize((ref.width*3,ref.height*3),Image.Resampling.LANCZOS)
        u,v,k = u*3,v*3,k*3
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
    img = overlay(ref,ids,normals)
    panels.append(img)

summary = sheet(panels,980,445)
summary.save(stage/'four.png')
if mode=='game':
    summary.save(dest/'model-overlay.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),726,605,.299,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55))[0]
    views.append(im)
quarters = sheet(views,810,430)
quarters.save(stage/'angles.png')
if mode=='game':
    quarters.save(dest/'model-quarters.png')
    if athlete:
        # Fit the complete assembly including both mirrors at every angle.
        points = np.concatenate(list(data.values())).reshape(-1,3)
        def full_view(a,e):
            cam = camera(a,e)
            projected = points @ cam[:2].T
            lo,hi = projected.min(axis=0),projected.max(axis=0)
            scale = min(np.array([1290,630])/(hi-lo))
            u,v = np.array([700,355])-(lo+hi)*scale/2
            light = (.7 if a>=0 else -.7,1,.54 if abs(a)<90 else -.54)
            return render(data,cam,(1400,710),u,v,scale,color,light)[0]
        views = [(0,0),(180,0),(90,0),(-90,0),(43,10),(-137,10),
                 (-32,26),(153,26),(90,90),(90,-35)]
        sheet([full_view(*v) for v in views],700,355).save(dest/'model-around.png')

        # Grazing highlights across each pane, using the assembled normals.
        panes = []
        for a,e,light in [(38,12,(-.46,.83,-.25)),(146,8,(-.39,.71,.51)),
                          (-146,8,(-.47,.38,.81)),(-38,12,(-.46,.38,-.8))]:
            im = render(data,camera(a,e),(1440,630),690,853,.51,color,light)[0]
            panes.append(im)
        sheet(panes,720,315).save(dest/'model-glass.png')
    # Keep the observer fixed for each half-turn of the light.
    angles = []
    shell = {m:t for m,t in data.items() if m!='rim' and not m.startswith('wheel')}
    for azimuth in [38,142]:
        for heading in [30,120,210,300]:
            light = camera(heading,24)[2]
            angles.append(render(shell,camera(azimuth,16),(970,535),465,383,.188,color,light)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')

    # Same-scale view of the plain grille and the outer headlight return.
    nose = []
    front_views = ([(0,0,640,680,.60),(38,7,1240,510,.85)] if athlete else
                   [(0,0,640,756,.64),(38,7,1240,662,.85)])
    for a,e,u,v,k in front_views:
        nose.append(render(data,camera(a,e),(1280,625),u,v,k,color,(.55,.9,.76))[0])
    sheet(nose,695,343).save(dest/'model-front.png')
    rear = []
    rear_views = ([(180,0,640,706,.60),(148,5,70,589,.60)] if athlete else
                  [(180,0,640,774,.64),(140,6,-214,763,.85)])
    for a,e,u,v,k in rear_views:
        rear.append(render(data,camera(a,e),(1280,625),u,v,k,color,(.55,1,-.76))[0])
    sheet(rear,695,343).save(dest/'model-rear.png')
    sheet(nose+rear,650,320).save(dest/'model-lamps.png')

    if athlete:
        # Keep native side-view scale. Isolate the lens perimeter so the
        # bumper and boot creases cannot hide the forward edge of the lamp.
        ref = Image.open(root/'side.png').convert('RGB').crop((450,40,540,128))
        ref = ref.resize((900,880),Image.Resampling.NEAREST)
        u,v,k = calibration['side']
        def lamp_profile(parts):
            _,ids,ns = render({'tail':parts['tail']},camera(90),ref.size,
                              (u-450)*10,(v-40)*10,k*.01,color)
            return overlay(ref,ids,ns)
        profile = lamp_profile(data)
        profile.save(dest/'model-tail-profile.png')
        quarters = [render(data,camera(a,3),(1400,920),offset,1190,1.16,color,(.9,.7,-.6))[0]
                    for a,offset in [(90,-1940),(108,-1510)]]
        sheet(quarters,600,396).save(dest/'model-tail-side.png')
        prior = work/'before/tail.json'
        if prior.exists():
            sheet([lamp_profile(json.loads(prior.read_text())),profile],560,545).save(stage/'tail-change.png')
        sys.exit(0)

    # Draw only the visible perimeter of the lens. Blue lines over both
    # external sources use identical physical vertices and independent scales.
    old_cal = {'front':(115,151.5,191/1.795),'rear':(118,152,191/1.795),
               'side':(242.75,160.5,303.5/2.850),'top':(4+518*2300/4950,105.5,518/4.950)}
    legacy = []
    for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
        ref = Image.open(root/(view+'.png')).convert('RGB')
        ref = ref.resize((ref.width*3,ref.height*3),Image.Resampling.LANCZOS)
        u,v,k = old_cal[view]
        _,ids,normals = render(data,cam,ref.size,u*3,v*3,k*.003,color)
        legacy.append(overlay(ref,ids,normals))
    sheet(legacy,980,445).save(dest/'model-overlay-2004.png')

    def lenses(mesh):
        cells = []
        for view,angle,tag,centre in [('front',0,'head',630),('rear',180,'tail',630),
                                      ('side',90,'head',-1990),('side',90,'tail',2390)]:
            ref = Image.open((root if athlete else root/'watabe')/(view+'.png')).convert('RGB')
            u,v,k = calibration[view]
            ratio = k/1000
            x,y = round(u+ratio*centre),round(v-ratio*(725 if tag=='head' else 825))
            ref = ref.crop((x-141,y-97,x+141,y+97)).resize((846,582),Image.Resampling.LANCZOS)
            _,ids,normals = render({tag:mesh[tag]},camera(angle),ref.size,
                                  3*(u-x+141),3*(v-y+97),ratio*3,color)
            cells.append(overlay(ref,ids,normals))
        return cells

    current = lenses(data)
    sheet(current,564,388).save(dest/'model-lens-overlay.png')
    first = work/'review.json'
    if first.exists():
        sheet(lenses(json.loads(first.read_text()))+current,478,332,4).save(dest/'model-lens-revision.png')
    old = work/'before/majesta04.json'
    if old.exists():
        original = json.loads(old.read_text())
        # The legacy shell had eight non-finite vertex references. Omit only
        # those historical triangles. Never drop geometry from the new shell.
        original = {k:[t for t in v if not any(None in p for p in t)] for k,v in original.items()}
        compare = []
        for mesh in [original,data]:
            for a in [38,146]:
                cam = camera(a,10)
                compare.append(render(mesh,cam,(1536,816),726,605,.299,color,
                                      (.55,1,.55 if a<90 else -.55))[0])
        sheet(compare,710,380).save(dest/'model-comparison.png')
