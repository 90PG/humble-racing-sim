"""M Sport rear fascias. Run after checks.py with CURRENT [PREVIOUS].

The saloon uses the legacy game id 'e90'. Extract that stock assembly with
Toyota-GR86/docs/assembly.mjs alongside the others. There is no LCI saloon
in the non-M3 game range, so its photographs have no corresponding render.
"""
from pathlib import Path
import sys

from PIL import Image, ImageDraw
from checks import directory, glazing, palette, photo_pair
from lamp_checks import label
from msport import PHOTOS, load, put

# Width and pinhole pose in the convention of checks.py, followed by the
# crop in that camera and the reference vehicle (not the in-game trim).
rear = {code:(name,width,pose) for code,name,width,pose,*_ in PHOTOS
        if name.startswith('rear-')}
ROWS = [
    ('e90','rear-quarter-2008-jp.jpg',650,(-160.505,9.596,1.458,123.858,411.562,195.371,4.616),
     (42,151,532,421),'335i  ·  2008','Carsensor'),
    (None,'rear-M-Sport-LCI-2011-CarsBids.jpg',542,None,
     (110,102,540,339),'335i  ·  2011','Cars & Bids'),
    ('e91335i',*rear['e91335i'],(6,199,259,338),'335i Touring','nakhon100  /  CC BY 2.0'),
    ('e91330i','rear-M-Sport-2010-SeymourPope.jpg',642,(156.32,2.98,1.50,144.73,263.71,231.04,8.17),
     (201,146,608,370),'335i Touring  ·  2010','Seymour Pope'),
    ('e92335i','E92-335i-M-Pack-deck-return.jpg',670,(-153.22,4.16,.11,141.33,451.52,231.15,4.267),
     (6,149,496,419),'335i Coupé','OLX  /  M Pack'),
    ('e92330i','rear-M-Sport-2012-CarsBids.jpg',540,(141.5,11.75,.51,113.56,186.7,142.14,4.47),
     (154,122,535,332),'335i Coupé  ·  2012','Cars & Bids'),
    ('e93335i','rear-M-Sport-2009-Grays.jpg',650,(156.17,8.4,.84,151.09,249.86,205.35,6.36),
     (159,143,631,403),'335i Cabrio  ·  2009','Grays'),
    ('e93330i','rear-M-Sport-2012-CarsBids.jpg',542,(179.06,3.75,-1.13,239.38,266.27,192.07,21.93),
     (10,70,538,361),'335i Cabrio  ·  2012','Cars & Bids'),
]
# Use the additional six-cylinder Touring for the game comparison. It has
# the adjacent tailpipes of the 330i, unlike the 335i on the photo sheet.
TOURING = ('e91330i','rear-M-Sport-330d-Zedline.jpg',642,(-152.69,7.08,4.19,170.09,381.63,221.15,8.64),
           (0,155,413,382),'330d Touring','Zedline')
ROOT = directory('e92335i')/'checks'
BLUE = '#116495'
MUTED = '#496476'


def plate(row,current,previous):
    code,name,width,pose,crop,_,_ = row
    path = directory('e90335i' if code in (None,'e90') else code)/'photos'/name
    if not code:
        image = Image.open(path).convert('RGB')
        return [image.crop(tuple(round(p*image.width/width) for p in crop))]
    shots = []
    for folder in [previous,current]:
        if not folder:
            continue
        data = load(folder,code)
        photo,model = photo_pair(data,path,pose,width,'739ab9',glazing(data['glass']),code.startswith('e93'))
        if not shots:
            shots.append(photo)
        shots.append(model)
    return [im.crop(tuple(2*p for p in crop)) for im in shots]


def page(title,columns,rows,w,h):
    canvas = Image.new('RGB',(48+len(columns)*w,221+h*rows),'white')
    label(canvas,35,25,title,39)
    for i,name in enumerate(columns):
        label(canvas,36+i*w,94,name,27,BLUE if i else MUTED)
    return canvas


def report(current,previous=None):
    palette.update(seat='c9ab83',rim='c3c8cb')
    cars = page('BMW  335i  M Sport    /    前后期实车后杠',['前期','后期  ·  LCI'],4,740,466)
    columns = ['实车','修改前','本版'] if previous else ['实车','本版']
    fit = page('BMW  M Sport    /    后杠装车对照',columns,7,614,400)
    row = 0
    for i,entry in enumerate(ROWS):
        code,*_,model,credit = entry
        family = 'E9'+str(i//2)
        photos = plate(entry,current,previous)
        x,y = 24+i%2*740,144+i//2*466
        ImageDraw.Draw(cars).line((x+12,y,x+728,y),fill='#c7d7e0',width=2)
        label(cars,x+12,y+16,family+'   '+model,24)
        label(cars,x+436,y+18,credit,19,MUTED)
        put(cars,photos[0],(x+12,y+57,716,394))
        if not code:
            continue
        if code=='e91330i':
            photos = plate(TOURING,current,previous)
            model,credit = TOURING[-2:]
        y = 144+row*400
        row += 1
        ImageDraw.Draw(fit).line((36,y,fit.width-36,y),fill='#c7d7e0',width=2)
        stage = '后期' if i%2 else '前期'
        label(fit,36,y+14,family+'   '+stage+'   /   '+model,25)
        trim = '330i' if i%2 else '335i'
        desc = '游戏  '+trim+'    '+('左侧双出' if i%2 else '双边单出')
        if family=='E93':
            desc += '  ·  开篷'
        label(fit,652,y+16,desc,22,BLUE)
        label(fit,fit.width-346,y+17,credit,20,MUTED)
        for j,image in enumerate(photos):
            put(fit,image,(36+j*614,y+54,590,330))
    label(cars,36,cars.height-59,'同排均为 335i M Sport。重点比较下饰板上沿、中央凹槽和尾管开口。后期 E90 仅作实车参考。',22,MUTED)
    label(fit,36,fit.height-60,'照片机位为估算。后期 E91 用左侧双出的 330d 核对。后期 E92、E93 参照 335i 的包围，游戏 330i 保留左侧双出。',23,MUTED)
    cars.save(ROOT/'model-msport-rear-generations.png')
    fit.save(ROOT/'model-msport-rear-fit.png')


if __name__=='__main__':
    report(*map(Path,sys.argv[1:3]))
