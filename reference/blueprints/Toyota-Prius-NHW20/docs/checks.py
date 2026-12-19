"""Compare orthographic projections and optional fitted photo views.

python3 checks.py WORK draft|before|game [NHW20|ZVW30|NHP10]
Blender output in WORK/out and assembly.mjs output in WORK/before and
WORK/game. The CPU projection follows the Evo III checks.py conventions.
"""
import runpy
import json
from pathlib import Path
import sys

import cv2
import numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFont

base = Path(__file__).resolve().parents[2]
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
palette.update({k:'9babba' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','housing'):
        return 'paint'
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','939ea5':'metal','667785':'mirror'}.get(k[6:],'trim')
    return k


def render(data,cam,size,u,v,scale,paint,light=(.48,.91,.4),projected=None):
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
        areas = np.cross(world[:,1]-world[:,0],world[:,2]-world[:,0])
        norm = unit(areas)
        if tag=='glass':
            # Match carGlassNormals. Average only the corners of the same
            # pane. No light smoothing on the C pillars or lamp shoulders.
            points,ix = np.unique(world.reshape(-1,3),axis=0,return_inverse=True)
            sums = np.zeros_like(points,dtype=float)
            np.add.at(sums,ix,np.repeat(areas,3,axis=0))
            norm = unit(sums)[ix].reshape(world.shape)
        xyz = world@cam.T*scale+[u,v,0] if projected is None else projected[k]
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
            if tag=='glass':
                rows,cols = np.nonzero(mask)
                pixels = np.array([x+cols,y+rows,np.ones(len(cols))]).T
                weights = pixels@np.linalg.inv(np.column_stack((tri[:,:2],np.ones(3))))
                if projected is not None:
                    weights *= tri[:,2]
                f = unit(weights@f)
            normal[roi][mask] = f
            sun = np.maximum(0,f@unit(light))
            sky = f[...,1]*.5+.5
            value = .48+.23*sky+.43*sun
            if tag in ('head','tail'):
                value = np.array(.94)
            spec = np.maximum(0,f@unit(cam[2]+unit(light)))**18
            rgb[roi][mask] = np.clip(base*value[...,None]+spec[...,None]*42,0,255)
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


def font(size,bold=False):
    base = Path('/System/Library/Fonts/Supplemental')
    for face in (base/('Arial Bold.ttf' if bold else 'Arial.ttf'),
                 Path('/usr/share/fonts/truetype/dejavu')/('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')):
        if face.is_file():
            return ImageFont.truetype(str(face),size)
    return ImageFont.load_default(size=size)


def lamp_views(data, paint):
    # Same positive-X lamp, seen head on, 35 degrees off axis and in profile.
    images = []
    shell = {k:t for k,t in data.items() if k!='rim' and not k.startswith('wheel')}
    for lamp,sign in [('head',1),('tail',-1)]:
        vertices = np.array(data[lamp]).reshape(-1,3)
        half = vertices[vertices[:,0]>0]
        centre = (half.max(0)+half.min(0))/2
        for angle in (0,35,90):
            cam = camera(angle if sign==1 else 180-angle)
            u,v,_ = np.array([320,300,0])-cam@centre*.9
            images.append(render(shell,cam,(640,600),u,v,.9,paint,(.55,1,.55*sign))[0])
    return sheet(images,540,506,3)


def photo_comparisons(root,c,previous,current):
    """Use the same camera, crop, paint and lighting for both assemblies."""
    counts = sum(len(f) for k,f in current.items() if k!='rim' and not k.startswith('wheel'))
    captions = [c['version']+'   /   '+c['name'], 'Before   /   '+c['code'],
                f'After   /   {counts} body triangles']
    for name,views in c['photo_crops'].items():
        width,height = {'perspective':(630,330),'c-pillar':(455,423),'ends':(480,410)}[name]
        board = Image.new('RGB',(3*width,len(views)*height+52),'#f2f5f8')
        pen = ImageDraw.Draw(board)
        pen.rectangle((0,0,board.width,51),fill='#162839')
        for i,caption in enumerate(captions):
            pen.text((i*width+18,26),caption,fill='white',font=font(22,True),anchor='lm')
        for row,(view,crop) in enumerate(views):
            az,el,d,f,u,v = c['photo_cameras'][view]
            cam = camera(az,el)
            light = (.65,1,.7 if abs(az)<90 else -.7)
            with Image.open(root/'photos'/(view+'.jpg')) as photo:
                # Camera fits and crops are in pixels on a 1280 x 960 copy.
                assert photo.size==(2560,1920), view
                ref = photo.crop(tuple(2*x for x in crop))
            images = [ref]
            centre = np.array([u-crop[0],v-crop[1]])*2
            for model in (previous,current):
                projected = {}
                for k,faces in model.items():
                    rel = (np.asarray(faces)-[0,720,0])@cam.T
                    # Reciprocal depth is affine in screen space.
                    inv = 1/(d-rel[:,:,2:3])
                    projected[k] = np.concatenate((rel[:,:,:2]*f*inv*2+centre,inv*1e7),axis=2)
                images.append(render(model,cam,ref.size,0,0,1,'ec773d',light,projected)[0])
            board.paste(sheet(images,width,height,3),(0,52+row*height))
        board.save(root/'checks'/f'model-{name}.png')


def check(root):
    c = runpy.run_path(str(root/'docs/stations.py'))
    code,key,color = c['code'],c['key'],c['color']
    if mode=='before' and code=='NHW20':
        # No previous second generation. Keep the existing liftback as a reference.
        key='liftback10'
    output = stage/code
    output.mkdir(exist_ok=True)
    dest = root/'checks' if mode=='game' else output
    dest.mkdir(exist_ok=True)
    draft = work/'out'/(code+'.json')
    data = json.loads((draft if mode=='draft' else stage/(key+'.json')).read_text())
    if mode=='game':
        for tag,faces in json.loads(draft.read_text()).items():
            np.testing.assert_allclose(data[tag],faces,atol=.001,rtol=0)
    drawings = root/'docs/cad' if (root/'docs/cad').is_dir() else root
    panels = []
    for name,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
        ref = Image.open(drawings/(name+'.png')).convert('RGB')
        u,v,k = c['images'][name]
        model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
        img = overlay(ref,ids,normals)
        panels.append(img)
        img.save(output/f'overlay-{name}.png')
        if mode!='before':
            model.save(dest/f'model-{name}.png')
        if mode=='game':
            img.save(dest/f'model-overlay-{name}.png')
    sheet(panels,930,415).save(dest/'model-overlay.png')

    views = []
    for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
        im = render(data,camera(a,e),(1536,816),768,621,.337,color,
                    (.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55))[0]
        views.append(im)
    panel = sheet(views,810,430)
    panel.save(output/'angles.png')
    if mode=='game':
        panel.save(dest/'model-quarters.png')
        lamp_views(data,color).save(dest/'model-lamps.png')
        prior = work/'before'/(key+'.json')
        if 'photo_cameras' in c and prior.is_file():
            photo_comparisons(root,c,json.loads(prior.read_text()),data)
    if mode!='before':
        angles = []
        shell = {m:t for m,t in data.items() if m!='rim' and not m.startswith('wheel')}
        for azimuth in [38,142]:
            for heading in [30,120,210,300]:
                light = camera(heading,24)[2]
                angles.append(render(shell,camera(azimuth,16),(970,535),485,383,.214,color,light)[0])
        sheet(angles,640,355,4).save(dest/'model-light.png')

    before = work/'before'/code
    if mode=='game' and (before/'angles.png').is_file():
        previous = [Image.open(before/('overlay-'+v+'.png')) for v in ['front','rear','side','top']]
        sheet([im for pair in zip(previous,panels) for im in pair],1170,510).save(dest/'model-overlay-comparison.png')
        counts = sum(len(row) for m,row in data.items() if m!='rim' and not m.startswith('wheel'))
        captions = ['NHW20  /  later front, early rear' if code=='NHW20' else 'Reference  /  '+code,
                    'Previous ZVW30  /  no NHW20 in garage' if code=='NHW20' else 'Before  /  '+key,
                    'Assembled  /  '+str(counts)+' body triangles']
        board = Image.new('RGB',(1660,1500),'#f2f5f8')
        pen = ImageDraw.Draw(board)
        for i,title in enumerate(captions):
            y = 500*i
            pen.rectangle((0,y,1660,y+60),fill='#1e3548')
            pen.text((26,y+13),c['name']+'    '+c['version'],font=font(28,True),fill='white')
            pen.text((1634,y+31),title,font=font(24),fill='white',anchor='rm')
            if i:
                image = Image.open((before if i==1 else output)/'angles.png')
                board.paste(image.crop((0,0,1620,430)),(20,y+65))
            else:
                for j,view in enumerate(('front','rear')):
                    suffix = '-au' if code=='ZVW30' else '-late' if code=='NHW20' and view=='front' else ''
                    photo = Image.open(root/'photos'/(view+'-quarter'+suffix+'.jpg'))
                    photo = ImageOps.contain(photo,(800,412),Image.Resampling.LANCZOS)
                    board.paste(photo,(20+810*j+(810-photo.width)//2,y+66+(430-photo.height)//2))
        board.save(dest/'model-comparison.png')
    print(code,mode,'verified')


for code,folder in [('NHW20','Toyota-Prius-NHW20'),('ZVW30','Toyota-Prius-ZVW30'),('NHP10','Toyota-Aqua')]:
    if len(sys.argv)==3 or code in sys.argv[3:]:
        check(base/folder)
