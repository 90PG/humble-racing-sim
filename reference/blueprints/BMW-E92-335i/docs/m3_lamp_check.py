"""Compare installed E90/E92 M3 lamps with the 2009 BMW brochure, PDF page 31."""
from pathlib import Path
import sys
from PIL import Image, ImageDraw
from lamp_checks import compare, directory, label, outline

# Follow the glass, excluding the washer ledge. The E90 boot seam
# meets the inner lamp edge just below the top of the outer lamp.
ROUTES = [
    ('e90m3', [(2442,0,7),(2439,1,0)], [(1423,0,9),(1425,0,0)]),
    ('e92m3', [(430,0,7),(427,1,0)], [(911,0,3),(510,782),(909,4,0),(910,0,0)]),
]


def report(work):
    page = Image.new('RGB',(1280,840),'white')
    draw = ImageDraw.Draw(page)
    label(page,42,30,'BMW M3   /   2009 原厂图纸与游戏装配',36)
    for j,(color,title) in enumerate([('#1e384d','重合区域'),('#ef8f28','仅原厂图纸'),('#0c7dda','仅游戏模型')]):
        x = 44+j*212
        draw.rectangle((x,102,x+21,123),fill=color)
        label(page,x+34,101,title,21)
    label(page,795,100,'单侧灯罩投影面积交并比 · 1 mm / px',22)
    for i,(code,front,rear) in enumerate(ROUTES):
        y = 160+i*310
        draw.line((40,y,1238,y),fill='#d5dfe6',width=2)
        label(page,40,y+119,code[:3].upper()+' M3',29)
        for x,view,tag,title,route in [(202,'front','head','头灯 · 正前方',front),
                                       (734,'rear','tail','尾灯 · 正后方',rear)]:
            im,score = compare(work,code,view,tag,outline(code,view,route))
            im.thumbnail((480,234),Image.Resampling.LANCZOS)
            page.paste(im,(x+(480-im.width)//2,y+60+(234-im.height)//2))
            label(page,x,y+20,title,23)
            label(page,x+370,y+18,f'{score:.1%}',27)
            print(code,view,f'{score:.1%}')
    label(page,43,792,'BMW M3 2009  ·  PDF 第 31 页     /     按各车型车宽校准，灯罩边缘取自原页矢量路径。',20,'#476078')
    page.save(directory('e92335i')/'checks/model-m3-lamp-projection.png')


if __name__ == '__main__':
    report(Path(sys.argv[1]))
