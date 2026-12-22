"""Build the NC photo, light and inspection sheets and 72-angle WebP atlases.

python3 proof.py <staging directory>
  actual, proof, shape: groups and orthographic checks from assembly.mjs and alignment.py
  game, old: current --orbit and optional pre-rebuild frames from render.mjs
  bonnet-before, quarter-before: optional close-ups before each local revision
"""
from pathlib import Path
import json
import os
import shutil
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

from alignment import ROOT, HERE, INK, GREY, PAPER, font, card, fit
from cameras import views

STAGE=Path(sys.argv[1])
CAM=json.loads((HERE/'cameras.json').read_text())
YEARS={1:2005,2:2009,3:2014}
COUNTS={}
RESAMPLE=Image.Resampling.LANCZOS
# Keep white headlamps legible even where they reach the silhouette.
STUDIO='#687b8c'
LIGHT='#dce5ed'


def image(n,view,old=False):
    return Image.open(STAGE/('old' if old else 'game')/f'nc{n}-{view}.png').convert('RGBA')


def shared(n,file):
    folder=ROOT/f'Mazda-MX-5-NC{n}'/'checks'
    master=ROOT/'Mazda-MX-5-NC1'/'checks'/file
    if n!=1:
        link=folder/file
        if not link.is_symlink():
            link.symlink_to(os.path.relpath(master,folder))
        assert link.resolve()==master.resolve()
    return master


def triptych(images,headers,title,note,width=620,height=320,back=STUDIO):
    w=width*3+80
    img=card(w,170+(height+16)*len(images),title,note)
    draw=ImageDraw.Draw(img)
    for j,label in enumerate(headers):
        x=24+j*(width+16)
        draw.text((x,119),label,font=font(23),fill=INK)
        for i,row in enumerate(images):
            img.paste(fit(row[j],(width,height),back),(x,154+i*(height+16)))
    return img


def family():
    years=['NC1     2005    /    椭圆中网 · 短前悬','NC2     2009    /    上扬开口 · 叶形侧孔',
           'NC3     2014    /    五边形中网 · 横梁']
    rows=[[image(n,view).crop(box) for n in YEARS] for view,box in [
        ('colour-left',(80,71,800,436)),('colour-front',(12,43,608,439)),
        ('colour-back',(153,70,873,435))]]
    sheet=triptych(rows,years,'Mazda MX-5    /    NCEC    ·    Roadster RS',
        '日规软顶开篷    /    相同机位与光照，示例车漆    /    车身三角面    '+ '   ·   '.join(f'NC{n}   {COUNTS[n]}' for n in YEARS),
        width=652,height=345,back=LIGHT)
    sheet.save(shared(1,'model-generations.png'))
    if (STAGE/'game'/'nc1-traffic-front.png').exists():
        rows=[[image(n,'traffic-'+key).crop(box) for n in YEARS] for key,box in [
            ('front',(202,100,648,354)),('left',(66,62,724,438)),('flank',(3,36,847,447)),
            ('back',(116,60,774,436)),('behind',(202,100,648,354))]]
        sheet=triptych(rows,[f'NC{n}     {year}' for n,year in YEARS.items()],
            'Mazda MX-5    /    车流中的三款 RS',
            '保留右舵驾驶员及原厂轮组。首末两行放大风挡和灯组，对照驾驶员、窗框与防滚架的遮挡关系。',
            width=604,height=322,back=LIGHT)
        sheet.save(shared(1,'model-traffic.png'))
        for n in (2,3):
            shared(n,'model-traffic.png')
    bonnet()


def bonnet():
    folders=[STAGE/'bonnet-before',STAGE/'game']
    if not all((d/'nc3-bonnet-high.png').exists() for d in folders):
        return
    w=650
    sheet=card(w*3+80,1250,'Mazda MX-5    /    NC1 · NC2 · NC3    /    机盖分面对照',
        '车流实装，保留驾驶员。正面与车流图的第一排同机位，同一角度下两排的车漆、光源和比例相同。')
    draw=ImageDraw.Draw(sheet)
    for n,year in YEARS.items():
        left=24+(n-1)*(w+16)
        draw.text((left,117),f'NC{n}    /    {year}',font=font(23),fill=INK)
        y=154
        for name,h,label in [('bonnet',201,'正面'),('bonnet-high',294,'前斜')]:
            for d,stage in zip(folders,['修正前','修正后']):
                im=Image.open(d/f'nc{n}-{name}.png').convert('RGBA')
                sheet.paste(fit(im,(w,h),LIGHT),(left,y))
                draw.rectangle((left,y,left+134,y+29),fill=INK)
                draw.text((left+9,y+4),f'{label}  {stage}',font=font(19),fill='white')
                y+=15+h
    sheet.save(shared(1,'model-bonnet.png'))
    for n in (2,3):
        shared(n,'model-bonnet.png')


def before(n,dest):
    rows=[]
    for view,box in [('left',(75,51,805,449)),('back',(148,54,878,452)),('side',(5,45,935,437)),
                     ('facing',(84,188,555,450)),('behind',(415,155,852,410))]:
        a,b=[image(n,view,old).crop(box) for old in (True,False)]
        overlay=fit(b,b.size,STUDIO)
        mask=a.getchannel('A')
        edge=ImageChops.subtract(mask.filter(ImageFilter.MaxFilter(5)),mask.filter(ImageFilter.MinFilter(3)))
        overlay.paste('#e45221',mask=edge)
        rows.append([a,b,overlay])
    triptych(rows,['修前    546 面',f'重建    {COUNTS[n]} 面','旧轮廓叠在新车身上'],
        f'NC{n}    /    全车与灯角    ·    修前修后',
        '车漆、光源、机位与裁切范围相同。橙线为旧模型轮廓，包含原有车轮、座舱和后视镜。').save(dest/'model-before-after.png')


def rear_quarter(n,dest):
    previous=STAGE/'quarter-before'
    if not (previous/f'nc{n}-quarterR1.png').exists() or not (STAGE/'game'/f'nc{n}-quarterR1.png').exists():
        return
    rows=[]
    for i in (1,0,2):
        original=Image.open(previous/f'nc{n}-quarterR{i}.png').convert('RGBA')
        rows.append([original,image(n,'quarterR'+str(i)),image(n,'quarterL'+str(i))])
    sheet=triptych(rows,['局部修正前','重新分面后','另一侧复核'],
        f'NC{n}    /    尾灯外角与后轮拱    ·    {COUNTS[n]} 面',
        '前两列与转光图使用同一机位，放大取样。尾灯下沿的折线延伸到轮眉，折线上下的钣金各自共面。',640,434,back=LIGHT)
    pen=ImageDraw.Draw(sheet)
    for i,degrees in enumerate((132,0,252)):
        y=154+i*450
        pen.rectangle((24,y,152,y+32),fill=INK)
        pen.text((35,y+5),f'主光  {degrees}°',font=font(19),fill='white')
    sheet.save(dest/'model-rear-quarter.png')


def photos(n,dest):
    names=dict(front='日规前斜',rear='开篷后斜',road='低机位',closed='闭篷后斜',launch='发布照',
               right='美规右前',high='美规高机位',club='美规 Club',low='美规 Club 低机位')
    rows,close=[],[]
    labels=[]
    for v,view,file,w0,_,_,marks in views:
        if v!=n:
            continue
        model=image(n,'photo-'+view)
        photo=Image.open(dest.parent/'photos'/(file+'.jpg')).convert('RGB')
        assert abs(photo.height*model.width/photo.width-model.height)<.51
        photo=photo.resize(model.size,RESAMPLE)
        overlay=photo.copy()
        overlay.paste(model,mask=model.getchannel('A').point(lambda a:a*.5))
        l,t,r,b=model.getbbox()
        region=(0,max(0,t-32),model.width,min(model.height,b+24))
        if view=='closed':
            region=(0,68,model.width,region[3])
        group=[photo,model,overlay]
        rows.append([im.crop(region) for im in group])
        camera=CAM[str(n)][view]
        labels.append(f"{names[view]}   /   {camera['yaw']:+.1f}°    {camera['pitch']:+.1f}°")
        # Fixed crop around the near lamp in the original shot. Identical box
        # for the camera-matched assembly and the photo.
        if view in ('front','rear'):
            x,y=[m/w0 for m in marks['H']]
            x=min(max(.31,x),.69)*model.width
            y=min(max(.18*model.width,y*model.width),model.height-.18*model.width)
            box=tuple(round(p) for p in (x-.31*model.width,y-.18*model.width,
                                         x+.31*model.width,y+.18*model.width))
            close.append([im.crop(box) for im in group])
    headers=['实车照片','游戏网格','50% 叠合']
    title=f'NC{n}    /    {YEARS[n]} Roadster RS'
    sheet=triptych(rows,headers,title+'    ·    实车机位',
        '据轮心、风挡角点及灯位估计透视。角度依次为偏航与俯仰，前视为 0°。每行等比缩放，同一范围裁切。',620,372,back=LIGHT)
    pen=ImageDraw.Draw(sheet)
    for i,label in enumerate(labels):
        x,y=24,154+i*388
        pen.rectangle((x,y,x+287,y+25),fill=INK)
        pen.text((x+5,y+3),label,font=font(17),fill='white')
    sheet.save(dest/'model-photos.png')
    triptych(close,headers,title+'    ·    灯角与包围',
        '同一机位放大。上排为前灯、机盖折边与两侧开口，下排为尾灯、行李厢盖与后杠。',666,388,back=LIGHT).save(dest/'model-detail.png')


def atlas(n,dest):
    if not (STAGE/'game'/f'nc{n}-orbit-0.png').exists():
        return
    w,h=840,400
    result=Image.new('RGB',(w*9,h*8),STUDIO)
    for k in range(72):
        frame=image(n,f'orbit-{k}')
        l,t,r,b=frame.getbbox()
        assert min(l,t,frame.width-r,frame.height-b)>12
        result.paste(fit(frame,(w,h),STUDIO),(w*(k%9),h*(k//9)))
    result.save(dest/'model-orbit.webp',quality=92,method=4)


def save(n):
    folder=ROOT/f'Mazda-MX-5-NC{n}'
    dest=folder/'checks'
    dest.mkdir(exist_ok=True)
    rows=json.loads((STAGE/'actual'/f'NC{n}.json').read_text())
    COUNTS[n]=sum(len(g) for k,g in rows.items() if not k.startswith('wheel') and k!='rim')
    assert COUNTS[n]<=500
    src=STAGE/'proof'/f'NC{n}'
    for p in src.glob('model-*.png'):
        shutil.copyfile(p,dest/p.name)
    shutil.copyfile(src/'sections.csv',folder/'docs'/'sections.csv')
    shutil.copyfile(STAGE/'shape'/src.name/'model-overlay.png',dest/'model-blender-overlay.png')
    if n!=2 and (STAGE/'old'/f'nc{n}-left.png').exists():
        before(n,dest)
    rear_quarter(n,dest)
    views_light=[[image(n,key+str(i)) for i in range(3)] for key in ('light','tail')]
    triptych(views_light,['主光 0°','主光 132°','主光 252°'],f'NC{n}    /    移动主光',
        '每行机位固定。检查机盖隆起、轮拱上缘、门肩和后杠折面，观察同一平板内有无斜向明暗分界。').save(dest/'model-light.png')
    around=[[image(n,k) for k in row] for row in [('left','high','right'),('back','other','low')]]
    triptych(around,['左前与左后','高机位','右前与低机位'],f'NC{n}    /    高低机位及遮挡',
        '原厂轮组及车身，隐藏驾驶员。检查远侧灯角、风挡和座舱开口，以及后翼子板转向灯罩的折线。').save(dest/'model-angles.png')
    photos(n,dest)
    atlas(n,dest)
    shared(n,'model-generations.png')
    print('NC',n,COUNTS[n],flush=True)


if __name__=='__main__':
    for n in YEARS:
        save(n)
    family()
