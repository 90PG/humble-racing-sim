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
               rim='c6ccd4', tyre='222831', rotor='6d7883', red='db1832', chrome='c7d1d9')
palette.update({k:'4281ce' for k in ('paint','frame','roof','housing')})


def material(k):
    if k in ('frame','roof','wing'):
        return 'paint'
    if k=='housing':
        return 'metal'
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','939ea5':'metal','667785':'mirror'}.get(k[6:],'trim')
    return k


def render(data,cam,size,u,v,scale,paint,light=(.48,.91,.4),perspective=None,face_ids=None):
    w,h = size
    zbuf = np.full((h,w),-1e5,dtype=np.float32)
    parts = np.zeros((h,w),np.int8)
    rgb = np.full((h,w,3),[242,245,248],dtype=np.uint8)
    normal = np.zeros((h,w,3),np.float32)
    serial = 0
    for k,faces in data.items():
        tag = material(k)
        color = paint if tag=='paint' else palette[tag]
        base = np.array(list(bytes.fromhex(color)))
        world = np.array(faces)
        norm = unit(np.cross(world[:,1]-world[:,0],world[:,2]-world[:,0]))
        xyz = world@cam.T
        if perspective is not None:
            # One pinhole camera for the whole car. Interpolate inverse
            # distance in screen space for the depth test.
            focal,tx,ty,distance = perspective
            xyz[:,:,2] = focal/(distance-xyz[:,:,2])
            xyz[:,:,:2] = (xyz[:,:,:2]+[tx,ty])*xyz[:,:,2:]
        xyz = xyz*scale+[u,v,0]
        n = np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0])
        use = n[:,2]<-1e-6
        # Cull out-of-frame triangles in bulk for the close GLB comparison.
        if len(xyz)>1000:
            use &= (xyz[:,:,0].max(1)>=0)&(xyz[:,:,0].min(1)<w)
            use &= (xyz[:,:,1].max(1)>=0)&(xyz[:,:,1].min(1)<h)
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
            if face_ids is not None:
                serial += 1
                face_ids[roi][mask] = serial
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


def font(n,bold=False):
    path = Path('/System/Library/Fonts/Supplemental')/('Arial Bold.ttf' if bold else 'Arial.ttf')
    return ImageFont.truetype(str(path),n) if path.is_file() else ImageFont.load_default(size=n)


def front_review():
    prior = work/'before/wrxsti.json'
    if not prior.is_file():
        return
    models = [json.loads(p.read_text()) for p in (prior,stage/'wrxsti.json')]

    def closeup(data,angle,pitch,centre,scale,w,h,wire=False):
        cam = camera(angle,pitch)
        x,y,_ = cam@centre
        s = 3 if wire else 2
        ids = np.zeros((s*h,s*w),np.int32) if wire else None
        im,parts,n = render(data,cam,(s*w,s*h),s*(w/2-x*scale),s*(h/2-y*scale),
                            s*scale,'3679cb',(.48,.94,.34),face_ids=ids)
        if wire:
            # Draw only visible edges of the actual game triangles,
            # including coplanar neighbours. The lamps stay white.
            lines = np.zeros_like(parts,dtype=np.uint8)
            for axis in (0,1):
                lines |= np.uint8(ids!=np.roll(ids,1,axis=axis))
            grey = 140+94*n[:,:,2:]
            rgb = np.clip(grey-[15,7,0],105,240).astype(np.uint8)
            rgb[ids==0] = [242,245,248]
            rgb[parts==list(palette).index('head')+1] = [255,255,255]
            rgb[parts==list(palette).index('grille')+1] = [250,176,68]
            rgb[cv2.dilate(lines,np.ones((3,3),np.uint8))>0] = [51,77,99]
            im = Image.fromarray(rgb)
        return im.resize((w,h),Image.Resampling.LANCZOS)

    w,h,lower = 800,368,420
    board = Image.new('RGB',(2*w+6,h+lower+112),'white')
    pen = ImageDraw.Draw(board)
    for i,(label,data) in enumerate(zip(('BEFORE','AFTER'),models)):
        x = i*(w+6)
        pen.rectangle((x,0,x+w-1,59),fill='#132841')
        pen.text((x+22,14),label,fill='white',font=font(25,True))
        pen.text((x+w-22,17),'WRX STI   /   WRX S4    ·    VA',anchor='ra',fill='#b2ceeb',font=font(20))
        board.paste(closeup(data,0,0,[554,700,2060],1.12,w,h,True),(x,60))
        pen.rectangle((x,h+60,x+w-1,h+111),fill='#e3ebf3')
        pen.text((x+22,h+73),'WRX STI    /    TYPE S',fill='#153456',font=font(21,True))
        count = sum(len(v) for k,v in data.items() if k!='rim' and not k.startswith('wheel'))
        pen.text((x+w-22,h+73),f'{count:,}    BODY TRIANGLES',anchor='ra',fill='#23548a',font=font(21,True))
        board.paste(closeup(data,23,11.5,[75,583,1820],.348,w,lower),(x,h+112))
    board.save(root/'checks/model-front-topology.png')

    ref = work/'va-front-reference.npz'
    if not ref.is_file():
        return
    with np.load(ref) as src:
        models.insert(0,{k:src[k] for k in src.files})
    w,h = 566,330
    board = Image.new('RGB',(3*w+8,2*h+58),'white')
    pen = ImageDraw.Draw(board)
    pen.rectangle((0,0,board.width,53),fill='#132841')
    for i,(label,data) in enumerate(zip(('skyfaltus   /   GLB    ·    CC BY 4.0','WRX STI   /   BEFORE','WRX STI   /   AFTER'),models)):
        x = i*(w+4)
        pen.text((x+20,15),label,fill='white',font=font(21,True))
        board.paste(closeup(data,0,0,[558,649,2040],.74,w,h),(x,54))
        board.paste(closeup(data,36,10,[564,662,2010],.67,w,h),(x,h+58))
    board.save(root/'checks/model-front-reference.png')


def waist_review():
    # Match the S4 launch photo in the original full-image coordinates.
    # Apply the same crop to every model, without moving the lamp or waist.
    photo = Image.open(root.with_name('Subaru-WRX-VA')/'photos/launch-rear.jpeg')
    x,y,w,h = 132,170,260,126
    roll = np.deg2rad(5.95)
    c,s = np.cos(roll),np.sin(roll)
    cam = np.array([[c,-s,0],[s,c,0],[0,0,1]])@camera(-135.961,-1.884)
    lens = (1919.744,-147.873,956.83,13481.532)

    def closeup(data):
        return render(data,cam,(4*w,4*h),4*(photo.width/2-x),4*(photo.height/2-y),
                      4,'8ca8bb',(-.36,1,-.45),perspective=lens)[0]

    views = [('SUBARU   /   WRX S4    2014',photo.crop((x,y,x+w,y+h)))]
    for source,title in [('previous','WRX   /   PREVIOUS'),('game','WRX   /   REVISED')]:
        path = work/source/'wrx.json'
        if path.is_file():
            data = json.loads(path.read_text())
            views.append((title,closeup(data)))
    board = Image.new('RGB',(3*w,(3*h+42)*len(views)),'#132841')
    pen = ImageDraw.Draw(board)
    for i,(label,view) in enumerate(views):
        top = (3*h+42)*i
        pen.text((18,top+9),label,fill='white',font=font(20,True))
        board.paste(view.resize((3*w,3*h),Image.Resampling.LANCZOS),(0,top+42))
    board.save(root/'checks/model-waist-revision.png')

    # The external model lives in a separate reference scene. Only its
    # calibrated exterior enters the comparison, never the game export.
    ref = work/'va-reference.npz'
    if len(views)!=3 or not ref.is_file():
        return
    with np.load(ref) as data:
        views.insert(1,('WRX STI   /   skyfaltus    ·    GLB    ·    CC BY 4.0',closeup(data)))
    side = camera(106,6)
    u,v,_ = side@np.array([825,820,-1605])
    scale = .78
    for source,label in [('previous','PREVIOUS'),('game','REVISED')]:
        sti = json.loads((work/source/'wrxsti.json').read_text())
        im = render(sti,side,(4*w,4*h),2*w-scale*u,2*h-scale*v,
                    scale,'3778c8',(.45,.91,-.37))[0]
        views.append(('WRX STI   /   '+label,im))
    board = Image.new('RGB',(6*w+4,3*(3*h+42)),'#132841')
    pen = ImageDraw.Draw(board)
    for i,(label,view) in enumerate(views):
        left,top = (i%2)*(3*w+4),(i//2)*(3*h+42)
        pen.text((left+18,top+9),label,fill='white',font=font(20,True))
        board.paste(view.resize((3*w,3*h),Image.Resampling.LANCZOS),(left,top+42))
    board.save(root/'checks/model-quarter-revision.png')


def fl5_review():
    # Same scale, lighting, paint and camera for all three assemblies.
    fl5 = stage/'fl5.json'
    if not fl5.is_file():
        return
    cars = [('CIVIC TYPE R   /   FL5',json.loads(fl5.read_text())['parts'])]
    old = work/'previous/wrxsti.json'
    if old.is_file():
        cars.append(('WRX STI   /   PREVIOUS',json.loads(old.read_text())))
    cars.append(('WRX STI   /   REVISED',json.loads((stage/'wrxsti.json').read_text())))
    w,h = 740,374
    board = Image.new('RGB',(w*len(cars),3*h+56),'white')
    pen = ImageDraw.Draw(board)
    pen.rectangle((0,0,board.width,55),fill='#132841')
    for i,(title,data) in enumerate(cars):
        pen.text((w*i+26,14),title,font=font(24,True),fill='white')
        for j,(angle,pitch) in enumerate([(34,14),(136,11),(90,4)]):
            light = (.45,1,.37 if angle<90 else -.37)
            im = render(data,camera(angle,pitch),(2*w,2*h),w,558,.285,'3576c9',light)[0]
            panel = im.resize((w,h),Image.Resampling.LANCZOS).crop((2,1,w-2,h-1))
            board.paste(panel,(w*i+2,57+h*j))
    board.save(root/'checks/model-fl5-panels.png')


def wing_review(folder,name,color):
    paths = [work/version/(name+'.json') for version in ('game','swap','none','street','gt')]
    if not all(path.is_file() for path in paths):
        return
    views = []
    for path in paths:
        data = json.loads(path.read_text())
        views.append(render(data,camera(148,16),(1440,660),238,626,.61,color,(.5,1,-.45))[0])
    sheet(views,724,334,1).save(folder/'checks/model-wing-options.png')


def launch_review(sti,folder,data,color):
    # Least-squares fit to the two launch photos. Angles in degrees,
    # focal length in pixels, translation and camera distance in mm.
    yaw,pitch,roll,*lens = (
        (7.302,12.404,6.254,765.444,679.405,163.156,5496.218) if sti else
        (37.858,1.385,.271,782.753,991.627,754.76,4965.898))
    c,s = np.cos(np.deg2rad(roll)),np.sin(np.deg2rad(roll))
    cam = np.array([[c,-s,0],[s,c,0],[0,0,1]])@camera(yaw,pitch)
    photo = Image.open(folder/'photos/launch-front.jpeg')
    w,h = photo.size
    views = [photo]
    old = work/'before'/('wrxsti.json' if sti else 'wrx.json')
    def projected(model):
        image = render(model,cam,(2*w,2*h),w,h,2,color,perspective=lens)[0]
        return image.resize((w,h),Image.Resampling.LANCZOS)

    if old.is_file():
        views.append(projected(json.loads(old.read_text())))
    views.append(projected(data))
    sheet(views,w+4,h+4,len(views)).save(folder/'checks/model-launch-front.png')
    if old.is_file():
        # Identical crop across each row, including the press photograph.
        box = (219,96,681,350) if sti else (187,222,649,476)
        return [view.crop(box) for view in views]


def draw(sti):
    code,name = ('VAB','wrxsti') if sti else ('VAG','wrx')
    folder = root if sti else root.with_name('Subaru-WRX-VA')
    dest = stage/code if mode=='draft' else folder/'checks'
    dest.mkdir(exist_ok=True)
    data = json.loads(((work/'out'/(code+'.json')) if mode=='draft' else stage/(name+'.json')).read_text())
    color = '306ac1' if sti else '98afbe'
    calibration = json.loads((work/'out'/(code+'-views.json')).read_text())
    paths = work/'out'/(code+'-images.json')
    images = json.loads(paths.read_text()) if paths.exists() else {}
    panels = []
    for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
        ref = Image.open(folder/images.get(view,view+'.png')).convert('RGB')
        u,v,k = calibration[view]
        model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
        img = overlay(ref,ids,normals)
        panels.append(img)
        img.save(dest/f'overlay-{mode}-{view}.png')
        if mode!='before':
            model.save(dest/f'model-{view}.png')
    four = sheet(panels,670,358)
    four.save(stage/(code+'-four.png'))
    if mode=='game':
        four.save(dest/'model-four.png')
    views = []
    for a,e in [(40,12),(140,11),(-140,11),(-40,12)]:
        im = render(data,camera(a,e),(1480,768),740,597,.31,color,(.5 if a>0 else -.5,1,.45 if abs(a)<90 else -.45))[0]
        views.append(im)
    sheet(views,710,368).save(stage/(code+'-angles.png'))
    if mode=='game':
        wing_review(folder,name,color)
        review = launch_review(sti,folder,data,color)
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
        return review


vab = draw(True)
if mode!='before' or (stage/'wrx.json').exists():
    vag = draw(False)
if mode=='game':
    front_review()
    waist_review()
    fl5_review()
    # Same lighting and camera for the two stock assemblies. No garage UI.
    board = Image.new('RGB',(1600,990),'#f2f5f8')
    pen = ImageDraw.Draw(board)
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

    if vab and vag:
        comparison = Image.new('RGB',(1434,654),'#ffffff')
        pen = ImageDraw.Draw(comparison)
        pen.rectangle((0,0,1434,54),fill='#132841')
        for i,label in enumerate(['SUBARU  /  2014.08','BEFORE','AFTER']):
            pen.text((22+470*i,14),label,font=font(22,True),fill='white')
        for j,(label,row) in enumerate([('WRX STI   /   Type S',vab),('WRX   /   S4  2.0GT-S',vag)]):
            y = 55+294*j
            pen.text((16,y+8),label,font=font(19,True),fill='#205ea9')
            for i,view in enumerate(row):
                comparison.paste(view,(16+470*i,y+35))
        comparison.save(root/'checks/model-front-revision.png')

        # Check the near and far lamp corners on both stock assemblies.
        panels = Image.new('RGB',(1600,920),'#f2f5f8')
        pen = ImageDraw.Draw(panels)
        pen.rectangle((0,0,1600,63),fill='#132841')
        for i,title in enumerate(('BEFORE','AFTER')):
            pen.text((42+800*i,15),title,fill='white',font=font(27,True))
        for j,(name,label,angle,pitch,finish) in enumerate([
                ('wrxsti','WRX STI   /   Type S',56,14,'306ac1'),
                ('wrx','WRX   /   S4  2.0GT-S',-39,9,'98afbe')]):
            for i,version in enumerate(('before','game')):
                data = json.loads((work/version/(name+'.json')).read_text())
                sun = (.45 if angle>0 else -.45,1,.4)
                view = render(data,camera(angle,pitch),(1600,790),800,587,.331,finish,sun)[0]
                panels.paste(view.resize((800,395),Image.Resampling.LANCZOS),(800*i,94+425*j))
                pen.text((42+800*i,78+425*j),label,fill='#132841',font=font(23,True))
        pen.line((42,486,1558,486),fill='#bbc8d5',width=2)
        pen.line((800,64,800,920),fill='#bbc8d5',width=2)
        panels.save(root/'checks/model-panel-revision.png')
