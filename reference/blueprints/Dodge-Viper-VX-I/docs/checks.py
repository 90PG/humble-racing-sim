"""Build depth-tested overlays, the static gallery and lamp/window residuals.
Usage: python3 checks.py <first WebGL pass> <current WebGL pass>
"""
from pathlib import Path
import sys
from PIL import Image, ImageFilter
import numpy as np
from scipy.ndimage import distance_transform_edt, binary_erosion
from fit import shots

folder=Path(__file__).resolve().parents[1]
out=folder/'checks'
layers=out/'model-views'
layers.mkdir(parents=True,exist_ok=True)
first,last=map(Path,sys.argv[1:])
bg='#e8edf2'

def rgb(im):
    dest=Image.new('RGB',im.size,bg)
    dest.paste(im,mask=im.getchannel('A'))
    return dest

def overlay(mask):
    a=np.asarray(mask).astype('int16')
    code=a[:,:,0]+a[:,:,1]*2+a[:,:,2]*4
    # Show the wheel envelope without small internal rim details.
    edge=(code!=np.roll(code,1,0))|(code!=np.roll(code,1,1))
    edge=Image.fromarray(edge.astype('uint8')*255)
    result=Image.new('RGBA',mask.size,'#071927')
    result.putalpha(edge.filter(ImageFilter.MaxFilter(5)).point(lambda n:n*.52))
    result.paste('#59ffd7',(0,0,*mask.size),edge.filter(ImageFilter.MaxFilter(3)))
    return result

def measure(source):
    errors={'head':[], 'tail':[], 'glass':[]}
    for k,(name,_,marks) in shots.items():
        a=np.asarray(Image.open(source/f'{k}-mask.png'))
        for key,labels,color in [('head','HTB',(255,255,0)),('tail','LKU',(255,0,0)),('glass','AWSJDCN',(0,255,255))]:
            pts=[v for label,v in marks.items() if label.upper() in labels]
            if not pts: continue
            region=np.all(a[:,:,:3]==color,axis=2)
            assert region.any(),(k,key)
            dist=distance_transform_edt(~(region & ~binary_erosion(region)))
            errors[key].extend(dist[2*y,2*x]/2 for x,y in pts)
    for key,values in errors.items():
        print(source.name,key,len(values),np.round([np.median(values),np.mean(values),max(values)],1))

for source,suffix in [(first,'before'),(last,'after')]:
    measure(source)
    for k in [*shots,'side','top','front','rear']:
        im=Image.open(source/f'{k}.png')
        mask=Image.open(source/f'{k}-mask.png')
        if k in shots:
            im=im.resize((1220,813),Image.Resampling.LANCZOS)
            edge=overlay(mask).resize(im.size,Image.Resampling.LANCZOS)
            edge.save(layers/f'{k}-{suffix}.webp',lossless=True)
            if source==last:
                im.save(layers/f'{k}.webp',quality=94)
        else:
            ref=Image.open(folder/f'{k}.png').convert('RGB')
            scale=4
            ref=ref.resize(tuple(n*scale for n in ref.size))
            m=mask.resize(ref.size,Image.Resampling.NEAREST)
            pix=np.asarray(m).astype('int16')
            code=pix[:,:,0]+2*pix[:,:,1]+4*pix[:,:,2]
            edge=(code!=np.roll(code,1,0))|(code!=np.roll(code,1,1))
            ink=Image.fromarray(edge.astype('uint8')*255).filter(ImageFilter.MaxFilter(3))
            ref.paste('#0958ce',(0,0,*ref.size),ink)
            ref.save(out/f'overlay-{suffix}-{k}.png')
            if source==last:im.save(out/f'model-{k}.png')
for f in last.glob('orbit-*.png'):
    Image.open(f).resize((1080,600),Image.Resampling.LANCZOS).save(layers/(f.stem+'.webp'),quality=92)
for f in last.glob('light*.png'):
    Image.open(f).resize((960,480),Image.Resampling.LANCZOS).save(layers/(f.stem+'.webp'),quality=92)

# Put the factory finish, both quarter views and the ground line on one sheet.
board=Image.new('RGB',(1720,970),bg)
for k,x,y,w in [(52,0,40,875),(-145,870,40,850)]:
    im=Image.open(last/f'turn{k}.png')
    im=im.crop(im.getbbox())
    im.thumbnail((w-54,410),Image.Resampling.LANCZOS)
    board.paste(im,(x+(w-im.width)//2,y+400-im.height),im)
for k,x,y,w in [('front',22,551,422),('side',444,551,832),('rear',1276,551,422)]:
    im=Image.open(last/f'{k}.png')
    im=im.crop(im.getbbox())
    im=im.resize((w-30,round((w-30)*im.height/im.width)),Image.Resampling.LANCZOS)
    board.paste(im,(x+15,y+270-im.height),im)
board.crop((0,0,1720,888)).save(out/'model-overview.png')
