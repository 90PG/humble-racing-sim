"""Overlay the original reference crops and same-camera WebGL passes from render.mjs."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

folder = Path(__file__).resolve().parents[1]
photos = json.loads((folder/'docs/cameras.json').read_text())
points = json.loads((folder/'docs/points.json').read_text())
bumper = json.loads((folder/'docs/bumper.json').read_text())
review = json.loads((folder/'docs/validation.json').read_text())
rims = json.loads((folder/'docs/rims.json').read_text())
previous, current = map(Path,sys.argv[1:3])
out = Path(sys.argv[3]) if len(sys.argv)>3 else folder/'checks'
layers = out/'model-views'
layers.mkdir(exist_ok=True,parents=True)
size = Image.Resampling.LANCZOS
bg,ink,light = '#edf1f4','#11263d','#55687a'

def font(n):
    for f in ['/System/Library/Fonts/Hiragino Sans GB.ttc',
              '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc','msyh.ttc']:
        try:
            return ImageFont.truetype(f,n)
        except OSError:
            pass
    raise RuntimeError('Install Hiragino Sans GB, Noto Sans CJK or Microsoft YaHei.')

def label(board,xy,text,n=22,color=ink):
    ImageDraw.Draw(board).text(xy,text,font=font(n),fill=color,anchor='lm')

def fit(im,width):
    return im.resize((width,round(width*im.height/im.width)),size)

def composite(im,base=None):
    dest = Image.new('RGB',im.size,bg) if base is None else base.copy()
    dest.paste(im,mask=im.getchannel('A'))
    return dest

def photo(key,crop):
    # Scale the entire file uniformly and then crop. No local image warping.
    file=folder/'photos'/photos[str(key)]['image']
    with Image.open(file) as original:
        return fit(original.convert('RGB'),2440).crop(tuple(x*2 for x in crop))

def frame(source,key,crop=None,suffix=''):
    with Image.open(source/(str(key)+suffix+'.png')) as file:
        if crop is not None:
            return file.crop(tuple(x*2 for x in crop))
        return file.copy()

def runs(region):
    x=np.flatnonzero(region.any(axis=0))
    if x.size:
        for cols in np.split(x,np.flatnonzero(np.diff(x)>1)+1):
            yield cols[0],cols[-1]+1

def outline(mask):
    # Edges between segment IDs, with a thin dark keyline for white backgrounds.
    a=np.asarray(mask)
    code=a[:,:,0].astype('uint16')*2+a[:,:,1].astype('uint16')+a[:,:,2].astype('uint16')*4
    # Wheel rotation in a parked photo is arbitrary. Show the rim envelope
    # without drawing spoke edges across the spokes in the photograph.
    alloy=a[:,:,0]==112
    for left,right in runs(alloy):
        band=alloy[:,left:right]
        inside=np.maximum.accumulate(band,axis=1)&np.maximum.accumulate(band[:,::-1],axis=1)[:,::-1]
        code[:,left:right][inside]=112*7
    edge=np.zeros_like(code,dtype='uint8')
    edge[:-1,:][code[:-1,:]!=code[1:,:]]=255
    edge[:,:-1][code[:,:-1]!=code[:,1:]]=255
    edge=Image.fromarray(edge)
    im=Image.new('RGBA',mask.size,'#071927')
    im.putalpha(edge.filter(ImageFilter.MaxFilter(5)).point(lambda v:v*.72))
    im.paste('#60ffe5',(0,0,*im.size),edge.filter(ImageFilter.MaxFilter(3)))
    return im

def boundary_errors(pixels,part,marks):
    channel=0 if part=='head' else 2
    region=(pixels[:,:,1]==255)&(pixels[:,:,channel]==255)&(pixels[:,:,2-channel]==0)
    inside=np.logical_and.reduce([np.roll(region,i,axis) for i in (1,-1) for axis in (0,1)])
    y,x=np.nonzero(region & ~inside)
    return [np.hypot((x+.5)/2-u,(y+.5)/2-v).min() for u,v in marks] if x.size else []

def measure(source):
    # The front lens is visible even in the shallow side view (19).
    keys={'head':['lampToe','lampTip','lampSide'],
          'glass':['cornerA','rearGlassFoot','rearGlassTop','windowTR','windowBR']}
    errors={name:[] for name in keys}
    for k in photos:
        pixels=np.asarray(frame(source,k,suffix='-mask'))
        for name,labels in keys.items():
            marks=[p[2:] for key in labels for p in points[key]['marks'] if str(p[0])==k]
            if not marks:
                continue
            distances=boundary_errors(pixels,name,marks)
            assert len(distances)==len(marks),(name,k)
            errors[name].extend(distances)
    for name,e in errors.items():
        print(source.name,name,len(e),'median / mean / max (px)',np.round([np.median(e),np.mean(e),np.max(e)],2))

def validate(source):
    # Camera anchors and the independent check points are stored separately.
    def targets(key,names):
        return [p[2:] for p in review[key]['checks'] if p[0] in names]
    for key,part,names in [
        ('10','head',['lampToe','lampTip','lampSide','fog']),
        ('20','glass',['cornerA','windowTR','windowBR','rearGlassFoot','rearGlassTop']),
        ('20','head',['lampTip'])]:
        mask=np.asarray(frame(source,key,suffix='-mask'))
        e=boundary_errors(mask,part,targets(key,names))
        print(source.name,key,part,len(e),'median (px)',round(np.median(e),2) if e else 'hidden')
    # Check the outer metal lip against the ellipse fitted to the photo.
    mask=np.asarray(frame(source,20,suffix='-mask'))
    diameters=[float((r-l)/2) for l,r in runs(mask[:,:,0]==112)]
    assert len(diameters)==2,(source,'unexpected rim visible through the underbody',diameters)
    print(source.name,'20 rim widths (px)',diameters,'photo',np.round([p[2]*2 for p in rims['20']],1))
    # The rear view separates the four lenses and the four exhaust tips in X.
    # Exclude the high brake lamp above the main lights.
    mask=np.asarray(frame(source,39,suffix='-mask'))[720:,:,:3]
    for part,names,rgb in [('tail',['tailIn','tailOut'],(255,0,0)),('tips',['pipe','innerPipe'],(0,0,255))]:
        region=(mask==rgb).all(axis=-1)
        centres=[]
        for l,r in runs(region):
            y=np.flatnonzero(region[:,l:r].any(axis=1))
            centres.append([(l+r)/4,360+(y[0]+y[-1]+1)/4])
        assert len(centres)==4,(source,part,centres)
        e=np.linalg.norm(np.array(centres)-sorted(targets('39',names)),axis=1)
        print(source.name,'39',part,'median / max (px)',np.round([np.median(e),np.max(e)],2))

def measure_bumper(source):
    # Same orthogonal scanlines and nearest visible material borders on
    # both revisions. Coordinates in bumper.json use the 1220 px photo.
    errors = {name:[] for name in ('grille','fog','seam','bottom','silhouette','lowTop','lowBottom','deflector')}
    for key,marks in bumper.items():
        a = np.asarray(frame(source,key,suffix='-mask'))
        x = a[:,:,0]
        trim = (x==136)|(x==85)
        paint = (x==255)&(a[:,:,2]==255)
        body = paint|trim|((x==255)&(a[:,:,1]==255))
        # Scan down past the splitter. The lowest trim edge is visible
        # against the tyres or ground. The older shell has no separate dam.
        for u,v in marks.get('deflector',[]):
            rows = np.flatnonzero(trim[:,2*u])
            assert len(rows), (key,u)
            errors['deflector'].append(abs((rows[-1]+1)/2-v))
        if 'lowTop' in marks:
            # Ground-level check. The eight columns cross both visible
            # grille edges. Exclude the separate black splitter below.
            for top,bottom in zip(marks['lowTop'],marks['lowBottom'],strict=True):
                u,v = top
                assert u==bottom[0]
                rows = np.flatnonzero(trim[2*396:2*536,2*u])
                assert len(rows) and np.all(np.diff(rows)==1), (key,u)
                errors['lowTop'].append(abs(396+rows[0]/2-v))
                errors['lowBottom'].append(abs(396+(rows[-1]+1)/2-bottom[1]))
        if 'silhouette' in marks:
            sign = -1 if marks['outer']=='right' else 1
            u,v = np.array(marks['silhouette']).T
            scan = body[(v*2).astype(int),::sign]
            assert scan.any(axis=1).all(), key
            edge = scan.argmax(axis=1)/2
            if sign<0:
                edge = a.shape[1]/2-edge
            errors['silhouette'].extend(abs(u-edge))
        if 'fog' in marks:
            errors['fog'].extend(boundary_errors(a,'head',marks['fog']))
        # The grille and splitter share a trim material. Locate the nearest
        # visible trim contour or vertical change of material at the lip.
        if 'grille' in marks:
            inner = np.logical_and.reduce([np.roll(trim,i,j) for i in (1,-1) for j in (0,1)])
            y,x = np.where(trim&~inner)
            for u,v in marks['grille']:
                errors['grille'].append(np.hypot((x+.5)/2-u,(y+.5)/2-v).min())
        if 'seam' in marks:
            # Use the strip itself, even if the separate air dam or a
            # wheel is visible behind it. Compare both revisions identically.
            lip = trim&(a[:,:,1]==0)
            assert lip.any(), (key,'missing splitter')
            for part,region,offset in [('seam',lip&np.roll(paint,1,axis=0),0),
                                       ('bottom',lip&~np.roll(lip,-1,axis=0),1)]:
                y,x = np.where(region)
                for u,v in marks[part]:
                    errors[part].append(np.hypot((x+.5)/2-u,(y+offset)/2-v).min())
    for part,e in errors.items():
        assert len(e)==sum(len(m.get(part,[])) for m in bumper.values()),part
        print(source.name,part,len(e),'median / mean / max (px)',np.round([np.median(e),np.mean(e),np.max(e)],2))

def comparisons(filename,rows,width):
    gap=8
    sizes=[round(width*(b-t)/(r-l)) for _,(l,t,r,b) in rows]
    board=Image.new('RGB',(width*3+4*gap,64+sum(sizes)+len(rows)*gap),'white')
    for i,t in enumerate(('实车照片','上一版','本次装配')):
        x=gap+i*(width+gap)
        label(board,(x+10,31),t,24)
    label(board,(board.width-219,33),'2006  CORVETTE  Z06',17,light)
    y=64
    for (k,crop),height in zip(rows,sizes):
        images=[photo(k,crop),*(composite(frame(path,k,crop)) for path in (previous,current))]
        for j,im in enumerate(images):
            board.paste(fit(im,width),(gap+j*(width+gap),y))
        y+=height+gap
    board.save(out/filename)

def chart(source,filename):
    board=Image.new('RGB',(1394,708),'#12273b')
    for key,offset in [('side',(0,0)),('top',(0,275)),('front',(936,0)),('rear',(934,275))]:
        im=frame(source,key)
        drawing=Image.open(folder/(key+'.png')).convert('RGB').resize(im.size,size)
        fill=Image.blend(drawing,composite(im,drawing),.47)
        line=outline(frame(source,key,suffix='-mask'))
        line.putalpha(line.getchannel('A').point(lambda v:v*.7))
        board.paste(composite(line,fill),offset)
    label(board,(950,583),'ABP32   /   2006 C6 Z06',24,'white')
    label(board,(950,635),'青绿线表示模型可见边界',19,'#60ffe5')
    label(board,(950,668),'按轴距、车宽与车长分别等比标定',18,'#e2ebf3')
    board.save(out/filename)

def grid(filename,keys,width):
    board=Image.new('RGB',(len(keys[0])*(width+4)-4,len(keys)*(width//2+4)-4),'white')
    for i,row in enumerate(keys):
        for j,key in enumerate(row):
            board.paste(composite(fit(frame(current,key),width)),(j*(width+4),i*(width//2+4)))
    board.save(out/filename)

for root in [previous,current]:
    measure(root)
    measure_bumper(root)
    validate(root)
chart(previous,'model-before.png')
chart(current,'model-overlay.png')
comparisons('model-comparison.png',[(k,photos[str(k)]['crop']) for k in (48,19,45)],560)
comparisons('model-ends.png',[(k,photos[str(k)]['crop']) for k in (2,31)],555)
comparisons('model-lenses.png',[(11,(215,255,675,528)),(31,(670,375,946,539))],520)
comparisons('model-splitter.png',[(2,(253,439,980,709)),(11,(252,300,1037,715)),
                                  (18,(141,521,501,704)),(19,(129,515,344,687))],526)
comparisons('model-bumper.png',[(1104,(256,352,970,651)),(1106,(121,360,874,690)),
                                (1111,(91,385,423,601)),(1141,(175,156,1105,690))],526)
comparisons('model-nose.png',[(1104,(256,352,970,651)),(11,(252,300,1037,715)),
                              (19,(129,509,393,688))],464)
comparisons('model-undercut.png',[(1146,(112,229,1083,672)),
                                  (1146,(268,380,1062,596))],540)
comparisons('model-wheels.png',[(20,(216,540,425,721)),(20,(800,540,1009,721))],388)
comparisons('model-validation.png',[(k,photos[str(k)]['crop']) for k in (10,20,39)],564)
grid('model-quarters.png',[['turn52','turn133'],['turn-33','turn-145']],780)
grid('model-light.png',[[f'light{yaw}-{i}' for i in range(3)] for yaw in (49,132)],536)

# Cropped transparent overlays remain local, next to the reference photos.
manifest=[]
for key,ref in photos.items():
    l,t,r,b=ref['crop']
    manifest.append([key,ref['label'],ref['image'],l,t,r-l,b-t])
    for prefix,path in [('new',current),('old',previous)]:
        frame(path,key,ref['crop']).save(layers/f'{key}-{prefix}.png')
        outline(frame(path,key,ref['crop'],'-mask')).save(layers/f'{key}-{prefix}-line.png')
(out/'model-views.js').write_text('const views = '+json.dumps(manifest,ensure_ascii=False)+';\n'
                                  +'const marks = '+json.dumps(bumper,separators=(',',':'))+';\n')
