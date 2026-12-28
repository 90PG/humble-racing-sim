"""M Sport close-ups at fixed poses and an orthographic M3 comparison.

Usage: python3 msport.py ASSEMBLY [BEFORE_ASSEMBLY]
All poses apply to both revisions. Crop only after perspective projection.
"""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageOps
from checks import EXTRA, camera, directory, glazing, palette, photo_pair, render
from lamp_checks import label

# Width at calibration, pose (see checks.py), focus rectangle, photo credit.
PHOTOS = [
    ('e91335i','rear-M-Sport-nakhon100.jpg',650,(-125.50,2.42,-1.19,122.65,350.16,256.53,11.31),
     (3,167,297,349),'E91 335i  ·  Touring','nakhon100   /   CC BY 2.0'),
    ('e91330i','rear-M-Sport-2009-NL.png',550,(-155.25,.26,-1.64,144,310,174.06,15.92),
     (12,81,341,284),'E91 后期  ·  Touring','BMW NL   /   2009   /   p.18'),
    ('e92335i','front-M-Sport-Thomas-doerfer.jpg',650,(31.21,13.45,2.43,165.1,388,172,5.42),
     (2,171,403,419),'E92 前期  ·  Coupé','Thomas doerfer   /   CC BY-SA 3.0'),
    ('e92335i','rear-M-Sport-2010-USA.png',550,(180,2,0,209,341,209,21),
     (105,75,550,350),'E92 前期  ·  Coupé','BMW USA   /   2010   /   p.28'),
    ('e92330i','front-M-Sport-2011-USA.png',550,(30.37,.99,1.4,145.4,331.4,117.81,8.25),
     (6,45,320,239),'E92 后期  ·  Coupé','BMW USA   /   2011   /   p.21'),
    ('e92330i','rear-M-Sport-2011-USA.png',650,(139.26,2.85,.57,139,268,172,7.13),
     (319,82,650,286),'E92 后期  ·  Coupé','BMW USA   /   2011   /   p.21'),
    ('e93335i','front-M-Sport-nakhon100.jpg',560,(-42.58,12.27,-1.88,117.84,241.73,177.68,4.59),
     (305,190,548,340),'E93 335i  ·  Convertible','nakhon100   /   CC BY 2.0   /   合篷实车'),
    ('e93330i','front-M-Sport-2011-USA.png',550,(0,1.6,0,233,260,162,14),
     (10,61,515,373),'E93 后期  ·  Convertible','BMW USA   /   2011   /   p.21   /   335i'),
    ('e93330i','rear-M-Sport-M93.jpg',750,(146.2,5.39,2.66,177.77,320.37,176.68,10.77),
     (343,100,747,350),'E93 后期  ·  Convertible','M 93   /   CC BY-SA 3.0 DE   /   320d 合篷实车'),
    ('e91330i',*EXTRA['e91330i'],
     (65,120,405,316),'E91 后期  ·  Touring','BMW NL   /   2009   /   p.18'),
    # The early Touring and saloon use the same front M apron (51 11 8 041 132).
    ('e91335i','front-2008-jp.jpg',660,(.94,.666,-.055,177.06,340.63,243.19,4.739),
     (69,175,598,444),'E91 前期  ·  Touring','Carsensor   /   2008   /   E90 335i 共用前杠'),
]


def load(folder,code):
    return json.loads((folder/(code+'.json')).read_text())


def put(canvas,image,box):
    x,y,w,h = box
    scaled = ImageOps.contain(image,(w,h),Image.Resampling.LANCZOS)
    canvas.paste(scaled,(x+(w-scaled.width)//2,y+(h-scaled.height)//2))


def title(im,headline,width):
    label(im,28,24,headline,37)
    for j,text in enumerate(['实车','修前','修后']):
        label(im,28+width*j,91,text,26,'#176da0' if j==2 else '#436078')


def photos(work,old=None):
    overview = ['e91330i','e92335i','e92330i','e93335i','e93330i']
    canvas = Image.new('RGB',(1512,145+len(overview)*379+38),'white')
    title(canvas,'BMW  M Sport     /     灯罩与包围',504)
    pairs = Image.new('RGB',(1920,1250),'white')
    label(pairs,28,24,'BMW  M Sport    /    前杠、雾灯口与灯罩',40)
    for col,name in enumerate(('前期实车','前期模型','LCI 实车','LCI 模型')):
        label(pairs,24+col*480,98,name,28,'#176da0' if col%2 else '#436078')
    for code,filename,width,pose,crop,model,credit in PHOTOS:
        source = 'e90335i' if filename=='front-2008-jp.jpg' else code
        path = directory(source)/'photos'/filename
        view = filename.split('-')[0]
        side = '前' if view=='front' else '后'
        if not old and view!='front':
            continue
        def at_pose(folder):
            data = load(folder,code)
            return photo_pair(data,path,pose,width,'7595b5',glazing(data['glass']),code.startswith('e93'))
        def focus_on_bumper(im):
            return im.crop(tuple(p*2 for p in crop))
        photo,image = at_pose(work)
        if view=='front':
            x = 960 if code.endswith('330i') else 0
            y = 150+346*('e91','e92','e93').index(code[:3])
            ImageDraw.Draw(pairs).line((x+20,y,x+940,y),fill='#ccdce7',width=2)
            label(pairs,x+23,y+16,model,25)
            label(pairs,x+420,y+18,credit,20,'#476178')
            for j,frame in enumerate((photo,image)):
                put(pairs,focus_on_bumper(frame),(x+12+480*j,y+53,456,276))
        if not old:
            continue
        frames = (photo,at_pose(old)[1],image)
        height = round(800*photo.height/photo.width)
        page = Image.new('RGB',(2400,height+680),'white')
        title(page,model+'    /    M Sport    /    '+side+'视角',800)
        for j,image in enumerate(frames):
            put(page,image,(j*800+8,138,784,height))
            focus = focus_on_bumper(image)
            put(page,focus,(j*800+8,152+height,784,462))
            if view=='front' and code in overview:
                y = 137+379*overview.index(code)
                if not j:
                    ImageDraw.Draw(canvas).line((24,y,1488,y),fill='#d4e0e9',width=2)
                    label(canvas,27,y+18,model+'    /    '+side+'视角',25)
                    label(canvas,838,y+20,credit,21,'#476178')
                put(canvas,focus,(j*504+12,y+56,480,304))
        label(page,26,height+635,credit+'    ·    照片按比例截取，两版模型使用相同机位。',23)
        page.save(directory(code)/'checks'/('model-msport-'+view+'.png'))
    if old:
        label(canvas,26,canvas.height-50,'按照片估算机位。两版模型同角度、同光照。灯罩按游戏规范保留单色外轮廓。',23,'#476178')
        canvas.save(directory('e92335i')/'checks/model-msport.png')
    label(pairs,25,1196,'前期 E91 用同款前杠的 E90 335i M Sport 照片核对。每组按实车估算机位，模型使用游戏原厂装配。',23,'#476178')
    pairs.save(directory('e92335i')/'checks/model-msport-generations.png')


def m3(work):
    canvas = Image.new('RGB',(1740,1250),'white')
    label(canvas,25,23,'M3    /    E90、E92、E93 同角度装车对照',40)
    label(canvas,26,88,'前灯网格、光束中心和前转向灯坐标一致。尾灯随车身区分。',25,'#476178')
    for i,code in enumerate(('e90m3','e92m3','e93m3')):
        data = load(work,code)
        if code=='e92m3':
            data['trim'].extend(data.pop('roof'))
        y = 150+i*365
        label(canvas,29,y,code[:3].upper()+'   M3',28)
        for j,yaw in enumerate((0,39,143)):
            scale = .24 if j==0 else .18
            image = render(data,camera(yaw,6),(862,480),431,383 if j==0 else 355,scale,'638fb1',
                           (.56,.96,.6 if yaw<90 else -.6),glass=glazing(data['glass']),
                           roadster=code=='e93m3')[0]
            put(canvas,image,(j*580+5,y+34,570,319))
    canvas.save(directory('e92335i')/'checks/model-m3.png')


if __name__=='__main__':
    palette.update(surround='a1aab7',seat='c9ab83',rim='c3c8cb')
    m3(Path(sys.argv[1]))
    photos(Path(sys.argv[1]),Path(sys.argv[2]) if len(sys.argv)>2 else None)
