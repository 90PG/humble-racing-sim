"""Compare the actual game assembly with Porsche's 987 rescue sheet, page 8.
Run after assembly.mjs: python3 docs/crosscheck.py <workdir>/game/cayman987.json [previous.json]
"""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import pymupdf

root = Path(__file__).resolve().parents[1]
model = json.loads(Path(sys.argv[1]).read_text())
pdf = pymupdf.open(root/'source-rescue.pdf')
page = pdf[7]
assert 'Cayman/S/R (987)' in page.get_text()
scale = 6
# PDF coordinates in points, measured at stroke centres. The plan has no axles.
side_scale = (429.03-169.65)/2415
plan_scale = (531.62-63.18)/4372
groups = [('body','#0066e6'),('glass','#00a6b9'),('head','#df6116'),('tail','#df3649')]
body = ['paint','frame','roof','trim','glass','head','tail','mirror','housing','wheel20242a','rim','wheelffffff']


def compare(name,box,x0,y0,k):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale,scale),clip=pymupdf.Rect(box))
    bg = Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
    ink = np.asarray(bg)[:,:,0]
    out = bg.copy()
    for group,color in groups:
        mask = Image.new('L',bg.size)
        pen = ImageDraw.Draw(mask)
        for key in body if group=='body' else [group]:
            for triangle in model[key]:
                pen.polygon([((x0-box[0]-z*k)*scale,
                              (y0-box[1]+(x if name=='top' else -y)*k)*scale)
                             for x,y,z in triangle],fill=255)
        if group=='body' and name=='side':
            # Fill enclosed wheel and mirror openings before tracing the silhouette.
            ImageDraw.floodfill(mask,(0,0),128)
            mask = mask.point(lambda v: 0 if v==128 else 255)
            original = np.asarray(Image.open(root/'side.png').convert('L'))
            for z in [2150,2100,2050,2000,1950,1900,1850,1800,1750,1700]:
                col = round((x0-box[0]-k*z)*scale)
                def height(pixels,ground,density):
                    return round((ground-np.flatnonzero(pixels)[0])/density)
                print('z, Outlines, Porsche, model (mm)',z,
                      height(original[:,round(286.5-z*302/2415)]<150,175,302/2415),
                      height(ink[:,col]<100,(y0-box[1])*scale,k*scale),
                      height(np.asarray(mask)[:,col]>0,(y0-box[1])*scale,k*scale))
            # Above 720 mm the side silhouette can include the raised spoiler.
            for h in [320,420,494,540,580,620,685,720]:
                row = round((y0-box[1]-k*h)*scale)
                def span(pixels):
                    loc = np.flatnonzero(pixels)
                    return np.array([loc[0],loc[-1]])/scale+box[0]
                raw = span(ink[row]<100)
                sim = span(np.asarray(mask)[row]>0)
                print(h,'PDF',raw.round(1),'model',sim.round(1),
                      'outward mm',np.round((sim-raw)*[-1,1]/k).astype(int))
        outline = mask.filter(ImageFilter.MaxFilter(5))
        outline.paste(0,mask=mask.filter(ImageFilter.MinFilter(5)))
        out.paste(color,(0,0,*out.size),outline)
    out.resize((out.width//2,out.height//2),Image.Resampling.LANCZOS).save(
        root/'checks'/f'model-rescue-{name}.png')
    return out


side = compare('side',(48,455,546,617),299.34,608.9,side_scale)
compare('top',(48,230,546,441),63.18+2222*plan_scale,335.87,plan_scale)
ends = Image.new('RGB',(1200,520),'white')
for i,x in enumerate([49,446]):
    crop = side.crop(((x-48)*scale,48*scale,(x+99-48)*scale,134*scale))
    ends.paste(crop,(600*i,2))
ends.save(root/'checks/model-rescue-ends.png')


# Use one calibration per drawing for both assemblies. Exclude accessories
# from the projected masks and leave the reference strokes visible.
if len(sys.argv)>2:
    previous = json.loads(Path(sys.argv[2]).read_text())
    assert previous['head']==model['head'] and previous['tail']==model['tail']
    for view in ('side','top'):
        sheet = Image.new('RGB',(1680,800),'white')
        for row,source in enumerate(('outlines','porsche')):
            if source=='outlines':
                bg = Image.open(root/(view+'.png')).convert('RGB')
                bg = bg.resize((bg.width*scale,bg.height*scale))
                k = (302/2415 if view=='side' else 547/4372)*scale
                cx,cy = 286.5*scale,(175 if view=='side' else 128)*scale
            else:
                pix = page.get_pixmap(matrix=pymupdf.Matrix(scale,scale))
                bg = Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
                k = (side_scale if view=='side' else plan_scale)*scale
                cx,cy = ((299.34*scale,608.9*scale) if view=='side'
                         else (63.18*scale+2222*k,335.87*scale))
            for col,assembly in enumerate((previous,model)):
                mask = Image.new('L',bg.size)
                pen = ImageDraw.Draw(mask)
                for key in ['paint','trim','head','tail','glass','frame','roof']:
                    for tri in assembly[key]:
                        pen.polygon([(cx-z*k,cy+(x if view=='top' else -y)*k)
                                     for x,y,z in tri],fill=255)
                outline = mask.filter(ImageFilter.MaxFilter(5))
                outline.paste(0,mask=mask.filter(ImageFilter.MinFilter(5)))
                page_view = bg.copy()
                page_view.paste('#0062db',(0,0,*bg.size),outline)
                for end,z in enumerate((1770,-1688)):
                    x = cx-z*k
                    y = cy+(-525 if view=='side' else 420)*k
                    box = tuple(round(a) for a in (x-510*k,y-485*k,x+510*k,y+485*k))
                    crop = page_view.crop(box).resize((414,394),Image.Resampling.LANCZOS)
                    sheet.paste(crop,(420*(2*row+end)+3,400*col+3))
        sheet.save(root/'checks'/f'model-bumpers-{view}.png')
