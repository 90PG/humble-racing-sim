"""Render the editable or in-game geometry using the same calibrated cameras.

python3 checks.py <workdir> draft|before|game gt86|gr86
python3 checks.py <workdir> compare gr86  # after the two game runs
python3 checks.py <workdir> photos gt86|gr86  # finite-distance photo checks
Expect Blender's files in workdir/out and assembly.mjs output in workdir/game.
"""
import json
from pathlib import Path
import sys

import cv2
import numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFont

car = sys.argv[3]
assert car in ('gt86','gr86')
gt = car=='gt86'
root = Path(__file__).resolve().parents[2]/('Toyota-'+car.upper())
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
               rim='cad0d7' if gt else '444a54', tyre='222831', rotor='6d7883')
palette.update({k:'e4c734' for k in ('paint','frame','roof','housing')})


def material(k):
    if k=='housing' and not gt:
        return 'trim'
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
            if tag in ('head','tail'):
                value = .94
            spec = max(0,np.dot(f,unit(cam[2]+unit(light))))**18
            rgb[roi][mask] = np.clip(base*value+spec*42,0,255)
    return Image.fromarray(rgb),parts,normal


# Fixed camera fits, independent of the lamp positions. For every original JPEG:
# crop, paint, yaw / elevation / roll in degrees, projection of (0,650,0) in
# pixels, distance in metres, scale in px/m there, and measured image anchors.
# Do not refit the camera to a new silhouette or stretch one view to the other.
photo_specs = {
    'gt86': {
        'uk-front-quarter': ((22,131,656,452),'e66e24',
            (27.513687,4.777023,7.492849,388.842646,262.755249,6.683419,161.571657),((369,371),(589,325))),
        'uk-rear-quarter': ((125,177,894,599),'bd1733',
            (206.800603,5.315468,.169964,559.883966,361.599143,8.313236,218.721707),((819,414),(616,494))),
        'uk-front-left': ((162,177,960,601),'b85223',
            (-34.653792,4.360529,.760478,504.347446,353.433705,6.407555,212.66909),((515,485),(228,405))),
        'uk-rear-side': ((80,284,857,632),'c81f2b',
            (229.673572,3.053101,-.449854,505.258256,432.940704,10.667371,180.3671),((774,487),(413,536))),
        'uk-rear-high': ((215,175,805,630),'c41a33',
            (157.006249,19.647330,-.157212,449.412085,330.240019,5.755248,168.499444),((274,330),(370,511))),
        'uk-front-high': ((80,205,620,960),'e97825',
            (1.650935,34.641251,.358841,352.528374,508.360333,6.619381,203.509736),
            ((570,494),(135,480),(520,568),(178,556)))
    },
    'gr86': {
        'rz-front-quarter': ((30,0,870,341),'c9252f',
            (47.323640,4.006413,.921236,487.007986,146.295212,7.499425,182.086822),((407,239),(753,207))),
        'uk-rear-quarter': ((212,175,802,480),'1872c7',
            (216.318012,1.483303,-.097455,542.472972,316.800928,9.291570,145.06315),((737,363),(536,377)))
    }
}


def photo_camera(name,centre):
    a,e,r,u,v,d,k = photo_specs[car][name][2]
    cam = camera(a,e,r)
    origin = np.array([u,v])

    def pixels(world):
        q = (world/1000-[0,.65,0]) @ cam.T
        z = q[...,2:]
        xy = origin+(d*k*q[...,:2]+z*(origin-centre))/(d-z)
        # Screen-space depth is linear in reciprocal distance.
        return np.concatenate((xy,1.e4/(d-z)),axis=-1)
    return cam,pixels


def photo_pair(data,name):
    crop,paint,_,picked = photo_specs[car][name]
    ref = Image.open(root/'photos'/(name+'.jpg')).convert('RGB')
    cam,pixels = photo_camera(name,np.array(ref.size)/2)
    scale = 2

    def project(world):
        pts = pixels(world)
        pts[...,:2] = (pts[...,:2]-crop[:2]+.5)*scale-.5
        return pts

    if name=='uk-front-high':
        # The wheels are hidden. Check the mirror tips and windscreen corners.
        anchors = [[1001,956,264],[-1001,956,264],[732,878,730],[-732,878,730]]
    else:
        side = np.sign(cam[2,0])
        anchors = ([[side*826.742,312.65,1285],[side*836.742,312.65,-1285]] if gt else
                   [[side*830.018,314.6,1287.5],[side*845.018,314.6,-1287.5]])
    xy = pixels(np.array(anchors))[:,:2]
    errors = np.linalg.norm(xy-picked,axis=1)
    print(name,'anchor errors in original pixels',errors.round(2))
    assert errors.max()<(7 if 'high' in name else 3), (name,errors)
    ref = ref.crop(crop)
    size = tuple(s*scale for s in ref.size)
    photo = ref.resize(size,Image.Resampling.LANCZOS)
    light = (np.sign(cam[2,0])*.55,1,.75 if 'front' in name else -.55)
    # The ZN6 fog pockets and inset grille share their dark material
    # with the wheel liners and mirror stems. Only trace the front trim.
    exterior,liners = [],[]
    for tri in data['trim']:
        (exterior if gt and min(p[2] for p in tri)>1660 else liners).append(tri)
    surfaces = {**data,'liner':liners}
    if exterior:
        surfaces['trim'] = exterior
    else:
        del surfaces['trim']
    model,parts,_ = render(surfaces,cam,size,0,0,1,paint,light,project)
    layer = ImageOps.colorize(photo.convert('L'),'#131e28','#ecf0f1')
    # Compare visible boundaries only. Suppress internal wheel and glazing edges.
    def mask(*tags):
        return np.isin(parts,[list(palette).index(t)+1 for t in tags])
    for area,ink,width,kind in [(parts!=0,'#ffffff',2,cv2.RETR_EXTERNAL),
                               (mask('glass','grille','trim'),'#55e0ee',2,cv2.RETR_LIST),
                               (mask('metal'),'#55e0ee',2,cv2.RETR_EXTERNAL),
                               (mask('head','tail'),'#ffbf32',3,cv2.RETR_LIST)]:
        contours,_ = cv2.findContours(area.astype('uint8'),kind,cv2.CHAIN_APPROX_SIMPLE)
        stroke = np.zeros(parts.shape,'uint8')
        cv2.drawContours(stroke,contours,-1,136,width+3,cv2.LINE_AA)
        layer.paste('#122030',(0,0,*size),Image.fromarray(stroke))
        stroke.fill(0)
        cv2.drawContours(stroke,contours,-1,255,width,cv2.LINE_AA)
        layer.paste(ink,(0,0,*size),Image.fromarray(stroke))
    return (photo,model,layer,errors)


# Hand-picked ZN6 exterior points in the uncropped Toyota photographs.
# Front: inboard headlamp tip, highest corner and fog lamp centre.
# Rear: inboard top corner, forward corner and lowest point of the lens.
# These guide the modelling, so the errors measure alignment to these photos
# only. They are neither calibration targets nor an independent accuracy test.
zn6_marks = {
    'uk-front-high': ((451,829),(536,736),(523,852)),
    'uk-front-quarter': ((207,307),(315,282),(272,377)),
    'uk-front-left': ((725,427),(594,379),(635,506)),
    'uk-rear-quarter': ((434,358),(545,355),(505,403)),
    'uk-rear-high': ((508,443),(416,430),(448,478)),
    'uk-rear-side': ((239,424),(323,423),(288,456))
}


def lamp_error(data,name):
    with Image.open(root/'photos'/(name+'.jpg')) as ref:
        cam,pixels = photo_camera(name,np.array(ref.size)/2)
    front = 'front' in name
    lens = np.unique(np.asarray(data['head' if front else 'tail']).reshape(-1,3),axis=0)
    lens = lens[lens[:,0]*cam[2,0]>0]
    inner = lens[np.abs(lens[:,0]).argmin()]
    if front:
        top = lens[lens[:,1].argmax()]
        fog = lens[lens[:,1]<400].mean(0)
        points = [inner,top,fog]
    else:
        points = [inner,lens[lens[:,2].argmax()],lens[lens[:,1].argmin()]]
    return np.linalg.norm(pixels(np.asarray(points))[:,:2]-zn6_marks[name],axis=1)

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
    line = edge if lamps_only else cv2.dilate(edge,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)))
    mask = Image.fromarray(np.uint8(cv2.GaussianBlur(line,(3,3),.62)*.86))
    grey = ref.convert('L')
    if not gt:
        # Separate the ink of the GR86 drawing from the dark blue paint
        # using its brightest channel, without altering the original file.
        grey = Image.fromarray(np.max(np.asarray(ref),axis=2))
    canvas = ImageOps.colorize(grey,'#cf6b20','white')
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


def comparison(name, heading, columns, subtitles, pictures):
    """Use equal-sized crops at fixed scale, with no perspective or lens correction."""
    pad,gap = 44,22
    w,h = pictures[0].size
    width = 2*pad+2*w+gap
    y = 164
    out = Image.new('RGB',(width,y+h*2+gap+pad),'#ffffff')
    pen = ImageDraw.Draw(out)
    pen.text((pad,22),heading,font=font(35,True),fill='#182935')
    for i,label in enumerate(columns):
        x = pad+i*(w+gap)
        pen.line((x,80,x+w,80),fill='#a6b4bb',width=2)
        pen.text((x,94),label,font=font(26,True),fill='#182935')
        pen.text((x,130),subtitles[i],font=font(19),fill='#506274')
    for i,pic in enumerate(pictures):
        assert pic.size==(w,h)
        out.paste(pic,(pad+(i%2)*(w+gap),y+(i//2)*(h+gap)))
    checks = root/'checks'
    out.save(checks/name)
    if name!='model-comparison.png':
        link = root.parent/'Toyota-GT86'/'checks'/name
        if not link.is_symlink():
            link.symlink_to('../../Toyota-GR86/checks/'+name)


def photo_sheet(filename,subtitle,rows,detail=None):
    # Figures share a fixed projection and the same pixel crop in every column.
    pad,gap,w = 38,20,790
    width = 2*pad+2*w+gap
    heights = [round(w*p[0].height/p[0].width) for _,p in rows]
    y = 108
    h = y+sum(heights)+len(rows)*88+12
    if detail:
        name,box = detail
        crop = photo_specs[car][name][0]
        rect = 2*(np.array(box)-np.tile(crop[:2],2))
        inset = results[name][2].crop(rect)
        inset = inset.resize((width-2*pad,round(inset.height*(width-2*pad)/inset.width)),Image.Resampling.LANCZOS)
        h += inset.height+76
    out = Image.new('RGB',(width,h),'white')
    pen = ImageDraw.Draw(out)
    def title(x,y,s,size,bold=False,color='#243846'):
        pen.text((x,y),s,font=font(size,bold),fill=color)
    title(pad,18,'2012   Toyota 86 GT Limited   /   ZN6' if gt else '2021   Toyota GR86 RZ   /   ZN8',34,True)
    title(pad,65,subtitle,22,False,'#506274')
    for (name,entry),height in zip(rows,heights):
        photo,model,_,errors = entry
        a,e,r,*_ = photo_specs[car][name][2]
        origin = 'Toyota UK' if name.startswith('uk') else 'Toyota Japan'
        label = 'Mirrors and screen' if len(errors)>2 else 'Wheel centres'
        pen.line((pad,y,width-pad,y),fill='#a6b4bb',width=2)
        title(pad,y+14,origin+'    /    '+label+'   '+', '.join(f'{v:.1f}' for v in errors)+' px',21,True)
        title(pad+w+gap,y+14,f'Japan 6MT    /    yaw {a:.1f}°    pitch {e:.1f}°    roll {r:.1f}°',21,True)
        for i,img in enumerate([photo,model]):
            out.paste(img.resize((w,height),Image.Resampling.LANCZOS),(pad+i*(w+gap),y+50))
        y += height+88
    if detail:
        title(pad,y,'Visible outline on the photograph',25,True)
        title(pad+500,y+3,'Gold   /   lamp lenses          Cyan   /   glass and trim          White   /   silhouette',21)
        out.paste(inset,(pad,y+50))
    out.save(root/'checks'/filename)


def adjustment_sheet(previous,current,results):
    """Use the very same full-image projections for both generations of the mesh."""
    crops = [
        ('uk-front-high','High front',(103,699,583,939)),
        ('uk-front-quarter','Front quarter',(27,255,351,417)),
        ('uk-front-left','Opposite front corner',(540,342,956,550)),
        ('uk-rear-quarter','Rear quarter',(145,290,673,554)),
        ('uk-rear-high','High rear',(357,359,805,583)),
        ('uk-rear-side','Rear quarter from the side',(85,360,477,556))
    ]
    gap,pad,w = 14,32,618
    h = w//2
    canvas = Image.new('RGB',(pad*2+3*w+2*gap,152+len(crops)*(h+63)+65),'white')
    draw = ImageDraw.Draw(canvas)
    def label(x,y,text,size=23,bold=False,ink='#213748'):
        draw.text((x,y),text,font=font(size,bold),fill=ink)
    label(pad,17,'2012   Toyota 86 GT Limited    /    ZN6    /    Fixed camera overlays',36,True)
    label(pad,68,'Same lens, pose and crop across each row.    Gold   /   lamps          Cyan   /   glass and trim          White   /   silhouette',24)
    for col,title in enumerate(['Toyota UK     /     Exterior reference','Previous body     /     500 triangles','Revised body     /     500 triangles']):
        label(pad+col*(w+gap),117,title,26,True)
    for index,(name,title,box) in enumerate(crops):
        y = 152+index*(h+63)
        old = photo_pair(previous,name)
        rect = (np.array(box)-np.tile(photo_specs[car][name][0][:2],2))*2
        for col,im in enumerate([results[name][0],old[2],results[name][2]]):
            x = pad+col*(w+gap)
            canvas.paste(im.crop(rect).resize((w,h),Image.Resampling.LANCZOS),(x,y))
            if col==0:
                label(x,y+h+10,title,23,True)
            else:
                error = lamp_error(previous if col==1 else current,name).mean()
                label(x,y+h+10,f'Mean distance to 3 lamp points     {error:.1f} px')
    label(pad,canvas.height-55,'Distances use original image pixels and hand-marked points on the near side. These figures describe the lamps only.',22)
    canvas.save(root/'checks'/'photo-adjustment.png')


if mode=='photos':
    data = json.loads((work/'game'/(car+'.json')).read_text())
    (root/'checks').mkdir(exist_ok=True)
    results = {name:photo_pair(data,name) for name in photo_specs[car]}
    items = list(results.items())
    photo_sheet('photo-perspective-comparison.png',
                'Front and rear    /    Estimated camera pose, identical crops.  Anchor errors use original photo pixels.',
                items[:2])
    photo_sheet('photo-perspective-overlay.png',
                'Gold   /   lamp lenses          Cyan   /   glass and trim          White   /   silhouette',
                [(n,(p[0],p[2],p[1],p[3])) for n,p in items[:2]])
    if gt:
        previous = work/'before/gt86.json'
        for name in zn6_marks:
            print(name,'lamp errors in original pixels',lamp_error(data,name).round(2))
        if previous.is_file():
            adjustment_sheet(json.loads(previous.read_text()),data,results)
        photo_sheet('photo-side-comparison.png',
                    'Front corner and rear haunch    /    Additional views, independent camera fits.',items[2:4])
        photo_sheet('photo-rear-high.png',
                    'High rear view    /    Estimated camera pose.  The rear lamps were excluded from the camera fit.',
                    items[4:5],('uk-rear-high',(388,338,777,501)))
        photo_sheet('photo-front-high.png',
                    'High front view    /    The wheels are hidden.  The mirrors and windscreen provide the reference.',
                    items[5:6],('uk-front-high',(99,668,589,935)))
    sys.exit(0)

if mode=='compare':
    assert car=='gr86'
    pair = ['gt86','gr86']
    labels = ['2012    Toyota 86 GT Limited     /     ZN6','2021    Toyota GR86 RZ     /     ZN8']
    def angles(id,step='game'):
        return Image.open(work/step/id/'angles.png').convert('RGB')
    def pair_views(images):
        return [im.crop((i*810+2,2,(i+1)*810-2,428)) for i in range(2) for im in images]
    comparison('model-generations.png','Toyota 86    /    Japan    /    6MT',labels,
               ['FA20     200 PS     1,230 kg     215/45 R17','FA24     235 PS     1,270 kg     215/40 R18'],
               pair_views([angles(id) for id in pair]))
    if (work/'before/gr86/angles.png').is_file():
        comparison('model-comparison.png','GR86    /    Body rebuild',
                   ['Previous model','GR86 RZ    /    ZN8'],
                   ['122 body triangles','500 body triangles'],
                   pair_views([angles('gr86','before'),angles('gr86')]))
    closeups = []
    for angle,elevation in [(90,0),(124,7)]:
        cam = camera(angle,elevation)
        x,y,_ = cam@[680,740,-1060]
        for id in pair:
            gt = id=='gt86'
            palette['rim'] = 'cad0d7' if gt else '444a54'
            data = json.loads((work/'game'/(id+'.json')).read_text())
            image = render(data,cam,(1612,852),806-x*.755,426-y*.755,.755,
                           'e66e24' if gt else 'ca242b',(.72,1,-.27))[0]
            closeups.append(image.resize((806,426),Image.Resampling.LANCZOS))
    comparison('model-shoulders.png','Rear quarter    /    Door crease and raised wheel arch',labels,
               ['Arch peak   836 mm     /     Lens tip   868 mm','Arch peak   841 mm     /     Lens tip   877 mm'],closeups)
    sys.exit(0)


assert mode in ('game','draft','before')
dest = stage if mode=='draft' else root/'checks'
dest.mkdir(exist_ok=True)
data = json.loads(((source/'draft.json') if mode=='draft' else work/mode/(car+'.json')).read_text())
if mode=='game':
    draft = json.loads((source/'draft.json').read_text())
    for tag,faces in draft.items():
        np.testing.assert_allclose(data[tag],faces,atol=.001,rtol=0)
color = 'e66e24' if gt else 'ca242b'
calibration = json.loads((source/'views.json').read_text())
panels = []
lamps = {}
for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
    ref = Image.open(root/(view+'.png')).convert('RGB')
    u,v,k = calibration[view]
    # Enlarge the four line drawings uniformly. The overlays use
    # the exported camera scale, not a fit to the model bounding box.
    factor = 2 if gt and view!='top' else 5 if gt else 4
    ref = ref.resize(tuple(a*factor for a in ref.size),Image.Resampling.LANCZOS)
    u,v,k = u*factor,v*factor,k*factor
    model,ids,normals = render(data,cam,ref.size,u,v,k/1000,color)
    img = overlay(ref,ids,normals)
    panels.append(img)
    if mode=='game' and view!='top':
        # The positive-X side is on the right of the front drawing and
        # the left of the rear drawing. Pair each with its side elevation.
        lenses = overlay(ref,ids,normals,lamps_only=True)
        for end in ['front','rear']:
            if view!=end and view!='side':
                continue
            extent = 2130 if gt else 2152.5
            if end=='rear':
                extent = 2110 if gt else 2112.5
            side = view=='side'
            left = -extent-20 if side else 245
            low = 148 if end=='front' else 494
            high = 818 if end=='front' else 1060
            if end=='rear':
                left = -left-685
            box = tuple(round(t) for t in (u+k*left/1000,v-k*high/1000,
                                           u+k*(left+685)/1000,v-k*low/1000))
            lamps[end,side] = lenses.crop(box)
    img.save(dest/f'overlay-{mode}-{view}.png')
    if mode!='before':
        model.save(dest/f'model-{view}.png')
summary = sheet(panels,980,445)
summary.save(stage/'four.png')
if mode=='game':
    summary.save(dest/'model-overlay.png')
    details = Image.new('RGB',(1400,1404),'white')
    pen = ImageDraw.Draw(details)
    pen.text((28,12),('ZN6' if gt else 'ZN8')+'    /    Lamp outlines',font=font(32,True),fill='#213748')
    pen.text((28,59),'Orange   /   source drawing      Blue   /   visible lamp boundaries      Same height scale for both views.',
             font=font(21),fill='#415866')
    for i,(end,side) in enumerate([('front',False),('front',True),('rear',False),('rear',True)]):
        x,y = 28+684*(i%2),109+710*(i//2)
        pen.text((x,y),end.capitalize()+('   /   side' if side else '   /   end'),font=font(23,True),fill='#213748')
        details.paste(ImageOps.contain(lamps[end,side],(656,646),Image.Resampling.LANCZOS),(x,y+36))
    details.save(dest/'model-lamps.png')
views = []
for a,e in [(38,12),(146,8),(-146,8),(-38,12)]:
    im = render(data,camera(a,e),(1536,816),768,614,.337,color,(.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55))[0]
    views.append(im)
quarters = sheet(views,810,430)
quarters.save(stage/'angles.png')
if mode=='game':
    quarters.save(dest/'model-quarters.png')
if mode!='before':
    sheet(views[1:3],1080,574).save(dest/'model-rear-quarters.png')
    # Keep the observer fixed for each half-turn of the light.
    angles = []
    shell = {m:t for m,t in data.items() if m!='rim' and not m.startswith('wheel')}
    for azimuth in [38,142]:
        for heading in [30,120,210,300]:
            light = camera(heading,24)[2]
            angles.append(render(shell,camera(azimuth,16),(970,535),485,383,.214,color,light)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')
