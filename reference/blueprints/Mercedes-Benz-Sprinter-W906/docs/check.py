from pathlib import Path
import json, subprocess
import numpy as np
from PIL import Image, ImageDraw,ImageFont
root=Path(__file__).resolve().parent
dest=root.parent/'checks'
game=json.loads(subprocess.check_output(['node',root/'geometry.mjs']))
def render(rows,v,scale=200):
    # Game x=left, z=forward, y=up. Scale in px/m. Ground margin 180 mm.
    width=7500 if v in ('side','top') else 3210
    height=3200 if v!='top' else 3000
    factor=2
    s=scale*factor
    w,h=round(width*s/1000),round(height*s/1000)
    rgb=np.zeros((h,w,4),np.uint8)
    z=np.full((h,w),-10000.)
    for tri,color in rows:
        p=np.array(tri)
        x,y,f=p.T
        X,Y,Z={'front':(x,y,f),'rear':(-x,y,-f),'side':(-f-.297,y,x),'top':(-f-.297,-x+1.32,y)}[v]
        X=np.rint(X*s+w*.5)
        Y=np.rint(h-(Y+.18)*s)
        xa,xb,xc=X
        ya,yb,yc=Y
        d=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc)
        if d>=0:continue
        u1=max(0,int(min(X)))
        u2=min(w,int(max(X))+1)
        v1=max(0,int(min(Y)))
        v2=min(h,int(max(Y))+1)
        if u1>=u2 or v1>=v2: continue
        yy,xx=np.ogrid[v1:v2,u1:u2]
        a=((yb-yc)*(xx-xc)+(xc-xb)*(yy-yc))/d
        b=((yc-ya)*(xx-xc)+(xa-xc)*(yy-yc))/d
        c=1-a-b
        zz=Z[0]*a+Z[1]*b+Z[2]*c
        vis=(a>=-1e-8)&(b>=-1e-8)&(c>=-1e-8)&(zz>=z[v1:v2,u1:u2])
        z[v1:v2,u1:u2][vis]=zz[vis]
        rgb[v1:v2,u1:u2][vis]=[color>>16,(color>>8)&255,color&255,255]
    return Image.fromarray(rgb).resize((w//2,h//2),Image.Resampling.LANCZOS)

# Sparse landmarks read directly from HVA 9061000179, p.1 in PDF points.
# At the sides align the axle stations. For all elevations use a common
# roof reference, since the tyre and the laden baseline differ from MY14.
points={
    'front':[(737.96,84.9),(703.4,85.1),(698.0,94.3),(697.8,109.2),
             (694.3,142.1),(691.6,157.3),(695.0,171.1),(707.6,161.4),
             (677.84,139.0),(688.64,176.2)],
    'side':[(110.6,180.1),(113.9,158.6),(153.7,141.0),(190.0,107.6),
            (205.0,94.3),(232.0,85.0),(311.0,84.9),(435.0,85.1),
            (446.8,90.0),(450.4,106.8),(454.4,159.0),(455.12,190.8),
            (161.12,171.8),(375.20,174.0),(172.5,136.3),(225.6,110.0)],
    'rear':[(737.96,327.5),(702.5,328.2),(697.8,351.0),(698.0,384.0),
            (695.0,406.4),(688.7,419.0),(677.84,376.0),(698.6,351.2)],
    'top':[(110.6,395.96),(112.6,377.4),(121.6,352.3),(143.0,347.4),
           (161.12,346.9),(184.5,336.1),(234.1,346.6),(375.2,346.7),
           (442.5,347.4),(450.6,350.0),(454.9,395.96)],
}
mm=4325/(375.20-161.12)
def plot(view,x,y):
    if view in ('front','rear'):
        return 321+(x-737.96)*mm*.2,58+(y-(84.9 if view=='front' else 327.5))*mm*.2
    u=54+(x-110.6)*mm*.2
    return u,58+(y-84.9)*mm*.2 if view=='side' else 300+(y-395.96)*mm*.2

def font(size):
    for path in ['Arial.ttf','DejaVuSans.ttf','/System/Library/Fonts/Supplemental/Arial.ttf']:
        try:
            return ImageFont.truetype(path,size)
        except OSError:
            pass
    return ImageFont.load_default(size=size)

sheet=Image.new('RGB',(2210,1470),'#edf1f4')
draw=ImageDraw.Draw(sheet)
draw.text((30,18),'W906     /     313 CDI     ·     4 325 mm WB     /     6 961 × 1 993 × 2 815 mm',fill='#1e3850',font=font(34))
draw.text((1405,24),'HVA 9061000179   ·   p. 1 landmarks',fill='#007c80',font=font(26))
draw.text((1920,24),'Axle stations',fill='#c76024',font=font(26))
for view,(l,t) in dict(front=(20,115),side=(682,115),rear=(20,820),top=(682,820)).items():
    im=render(game,view)
    assert im.getbbox(),view
    m=Image.new('RGB',im.size,'#dbe3e9')
    m.paste(im,(0,0),im)
    m.save(dest/('model-'+view+'.png'),optimize=True)
    sheet.paste(m,(l,t))
    draw.text((l+12,t-34),view.upper(),fill='#274562',font=font(25))
    if view!='top':
        draw.line((l,t+604,l+m.width,t+604),fill='#9aafb8',width=2)
    if view in ('side','top'):
        for x in (1021,5346):
            u=l+54+x*.2
            draw.line((u,t+500,u,t+585),fill='#d86626',width=3)
    for x,y in points[view]:
        u,v=plot(view,x,y)
        dots=[(u,v)]
        if view in ('front','rear') and u!=321:
            dots.append((642-u,v))
        if view=='top' and v!=300:
            dots.append((u,600-v))
        for a,b in dots:
            draw.ellipse((l+a-7,t+b-7,l+a+7,t+b+7),outline='#007877',width=4)
sheet.save(dest/'w906-comparison.png',optimize=True)
