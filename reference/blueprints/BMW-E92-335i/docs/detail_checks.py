"""Local stock-model comparison boards, using the plates in roofs.md.
python3 detail_checks.py ASSEMBLY PREVIOUS_ASSEMBLY
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

from checks import camera, directory, glazing, palette, photo_pair, render
from e9x_refs import TRIMS
from lamp_checks import label
from msport import PHOTOS, load, put

# Same pose convention as msport.py. Fit wheel centres, glass corners, lamp
# angles and the centre of the boot to the photographs without warping.
COUPE = [
    ('e92335i','E92-335i-2007-direct-rear.jpg',670,(180,2.1,0,182.16,335,200,9.98),
     (106,60,564,297),'E92 335i   /   牌照凹槽、内灯台阶与盖板下沿','CARBIDS   ·   2007 年 335i'),
    ('e92335i','E92-335i-M-Pack-deck-return.jpg',670,(-153.22,4.16,.11,141.33,451.52,231.15,4.267),
     (45,91,460,306),'E92 335i   /   后窗落点、外角分缝与卷边','M Pack   ·   335i'),
]
CABRIO = ('e93330i','E93-335i-LCI-M-Sport-front.jpg',670,(-.775,7.87,.015,197.68,325.16,168.76,8.36),
          (95,146,563,389),'E93 330i LCI   /   前灯内角、双肾和雾灯口','Beyond Cars Japan   ·   335i LCI M Sport')

def board(name,title,rows,current,previous):
    w,h=660,454
    page=Image.new('RGB',(w*3+48,150+len(rows)*h),'white')
    draw=ImageDraw.Draw(page)
    label(page,30,22,title,42)
    for col,text in enumerate(['实车','修改前','本版']):
        label(page,30+w*col,94,text,29,'#0965ac' if col==2 else '#415566')
    for row,(code,file,width,pose,crop,subject,credit) in enumerate(rows):
        y=142+row*h
        draw.line((24,y,w*3+16,y),fill='#bed0e1',width=2)
        label(page,28,y+13,subject,26)
        label(page,w*2+24,y+14,credit,22,'#425f76')
        images=[]
        for path in (previous,current):
            data=load(path,code)
            src=directory('e93335i' if file==CABRIO[1] else code)/'photos'/file
            photo,model=photo_pair(data,src,pose,width,'829db5',glazing(data['glass']),code.startswith('e93'))
            if not images:
                images.append(photo)
            images.append(model)
        for j,pic in enumerate(images):
            put(page,pic.crop(tuple(2*p for p in crop)),(24+j*w,y+51,w-16,385))
    page.save(directory('e92335i')/'checks'/('model-'+name+'.png'))

def deck(code,work,previous):
    if code=='e92335d':
        return
    wagon=code.startswith('e91')
    canvas=Image.new('RGB',(1800,1074),'white')
    label(canvas,26,18,code[:3].upper()+'  '+code[3:].replace('m','M')+'   /   '+('尾门' if wagon else '后备箱盖'),37)
    for j,path in enumerate((previous,work)):
        data=load(path,code)
        if code=='e92m3':
            data['trim'].extend(data.pop('roof'))
        label(canvas,27+j*900,79,['修改前','本版'][j],28,'#0965ac' if j else '#415566')
        for i,(angle,pitch) in enumerate([(180,4),(145,26)]):
            cam=camera(angle,pitch)
            # Locate the same point between the lenses in both revisions.
            w,h=1400,723
            k=.646 if not i else .61
            x,y,_=cam@np.array([0,848 if not wagon else 906,-2280 if not i else -2020])
            shot=render(data,cam,(w,h),w/2-k*x,h/2-k*y,k,'789dbd',(.61,.98,-.46),
                        glass=glazing(data['glass']),roadster=code.startswith('e93'))[0]
            put(canvas,shot,(9+j*900,121+i*470,882,456))
    canvas.save(directory(code)/'checks/model-deck-revision.png')

if __name__=='__main__':
    work,previous=map(Path,sys.argv[1:3])
    palette.update(seat='c9ab83',surround='a1aab7',rim='c3c8cb')
    board('boot-photo','E92   /   后备箱盖与尾灯',COUPE,work,previous)
    board('nose-photo','E92  ·  E93   /   M Sport 前脸',[PHOTOS[2],CABRIO],work,previous)
    for code in TRIMS:
        if not code.startswith('e90'):
            deck(code,work,previous)
