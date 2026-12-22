"""Orthographic proof from real triangles. All view scaling is isotropic.
python3 alignment.py /path/to/groups /path/to/proof
Groups must be NC1.json, NC2.json, NC3.json from model.py or assembly.mjs.
"""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter

from calibration import calibration

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
INK='#14293e'
BLUE='#0879c3'
TEAL='#008c74'
ORANGE='#e95120'
GREY='#627689'
PAPER='#f2f5f7'


def font(size):
    return ImageFont.truetype('/System/Library/Fonts/STHeiti Medium.ttc',size)


def card(w,h,title,description):
    image=Image.new('RGB',(w,h),PAPER)
    draw=ImageDraw.Draw(image)
    draw.rectangle((0,0,w,100),fill=INK)
    draw.text((30,17),title,font=font(30),fill='white')
    draw.text((31,61),description,font=font(20),fill='#c5d6e5')
    return image


def fit(image,size,back='white'):
    canvas=Image.new('RGB',size,back)
    k=min(size[0]/image.width,size[1]/image.height)
    image=image.resize((round(k*image.width),round(k*image.height)),Image.Resampling.LANCZOS)
    canvas.paste(image,((canvas.width-image.width)//2,(canvas.height-image.height)//2),
                 image.getchannel('A') if 'A' in image.getbands() else None)
    return canvas


def section(triangles,coordinate,value,axis):
    p=triangles.reshape(-1,3)
    q=np.roll(triangles,1,axis=1).reshape(-1,3)
    mask=((p[:,coordinate]-value)*(q[:,coordinate]-value)<=0)&(p[:,coordinate]!=q[:,coordinate])
    a,b=p[mask],q[mask]
    if not len(a):
        return None
    t=(value-a[:,coordinate])/(b[:,coordinate]-a[:,coordinate])
    cut=a[:,axis]+t*(b[:,axis]-a[:,axis])
    return float(min(cut)),float(max(cut))


def stations(n,folder,parts):
    hull=np.concatenate([parts[k] for k in ['paint','tail','head']])
    u,v,k=calibration(n)['top']
    bitmap=np.asarray(Image.open(folder/'top.png').convert('L'))<160
    rows=[]
    for z in (1960,1930,1900,1850,1800,1750,1700,1650,1600,1500,1350,1165,1000,850,
              700,600,500,350,235,0,-200,-550,-725,-900,-1165,-1350,-1420,-1500,-1600,
              -1670,-1750,-1800,-1850,-1900,-1950,-2000,-2030):
        if n==1 and z==1960:
            continue
        col=round(u-k*z/1000)
        hits=np.flatnonzero(bitmap[:,col])
        runs=np.split(hits,np.flatnonzero(np.diff(hits)>1)+1)
        # Exclude the mirror, and (past the wheel arch) the straight dimension extension.
        index=(2 if n==1 else 1) if z==0 else int(z<(-1500 if n==1 else -1420))
        # The nose points left on paper. The upper edge is the driver's
        # (right, -X) side. In plan car left (+X) projects towards page bottom.
        right,left=[abs((sum((r[0],r[-1]))*.5+.5-v)*1000/k) for r in (runs[index],runs[-index-1])]
        lo,hi=section(hull,2,z,0)
        rows.append([z,col,round(left,1),round(right,1),round(hi,1),round(-lo,1),
                     round(hi-left,1),round(-lo-right,1)])
    return rows


def traces(view,n,folder,parts,windshield=False):
    # NC1's open plan also checks the position of the folded canvas on the two facelifts.
    more=view=='top-open-nc1'
    if more:
        u,v,ppm=calibration(1)['top']
    else:
        u,v,ppm=calibration(n)[view]
    ref=Image.open(folder/(view+'.png')).convert('RGB')
    img=ref.copy()
    if more:
        view='top'
    coord={'front':(0,1,1,-1),'rear':(0,1,-1,-1),'side':(2,1,-1,-1),'top':(2,0,-1,1)}
    x,y,s,t=coord[view]
    def project(tris):
        return tris[:,:,[x,y]]*[s*ppm/1000,t*ppm/1000]+[u,v]
    def mask(group):
        layer=Image.new('L',ref.size)
        draw=ImageDraw.Draw(layer)
        for label in group:
            if label in parts:
                for face in project(parts[label]):
                    draw.polygon(face.flatten().tolist(),fill=255)
        return layer
    def line(names,color,opacity,width=3):
        shape=mask(names)
        filled=Image.new('RGB',ref.size,color)
        img.paste(filled,(0,0),shape.point(lambda p:p*opacity))
        border=np.asarray(shape.filter(ImageFilter.MaxFilter(width)))-np.asarray(shape.filter(ImageFilter.MinFilter(width)))
        img.paste(filled,(0,0),Image.fromarray(border))
    if windshield:
        line(['frame','lining'],BLUE,.22)
        line(['glass'],TEAL,.14)
        line(['quarter','divider'],ORANGE,.26)
        return img
    wheels=[k for k in parts if k.startswith('wheel') or k=='rim']
    if wheels and view!='top':
        line(wheels,GREY,.07)
    main=['paint','trim','head','tail','frame','lining','glass','quarter','housing','mirror','seat','metal','divider']
    if more:
        main=['frame','glass','lining','seat','metal','quarter','divider']
    line(main,BLUE,.085)
    if view in ('top','side'):
        line(['glass','quarter','divider'],TEAL,.1)
        if view=='top':
            line(['metal','seat'],TEAL,.08)
    if not more:
        if view!='rear':
            line(['head'],ORANGE,.36)
        if view!='front':
            line(['tail'],ORANGE,.36)
        if view not in ('top','rear'):
            line(['grille','accent'],TEAL,.2)
        if view=='rear':
            line(['plate'],TEAL,.2)
    if view=='side':
        draw=ImageDraw.Draw(img)
        for z in [-1.165,1.165]:
            cx,cy=u-z*ppm,v-.30815*ppm
            for r in ((.30815,.2159) if not wheels else (.2159,)):
                r*=ppm
                draw.ellipse((cx-r,cy-r,cx+r,cy+r),outline=GREY,width=2)
            draw.line((cx-9,cy,cx+9,cy),fill=GREY,width=2)
            draw.line((cx,cy-9,cx,cy+9),fill=GREY,width=2)
    return img


def bonnet_facets(paint):
    """Count distinct slopes, independently of how a sheet was triangulated."""
    a,b,c=paint.transpose(1,0,2)
    normals=np.cross(b-a,c-a)
    normals/=np.linalg.norm(normals,axis=1,keepdims=True)
    up=(paint[:,:,2].mean(axis=1)>600)&(normals[:,1]>.93)
    directions=[]
    for normal in normals[up]:
        if not any(normal@prior>np.cos(.0001) for prior in directions):
            directions.append(normal)
    return len(directions),int(up.sum())


def windscreen(n,source,folder,parts,dest):
    pane=parts['glass']
    normals=np.asarray(json.loads((source/f'NC{n}-glass.json').read_text())).reshape(pane.shape)
    normals/=np.linalg.norm(normals,axis=-1,keepdims=True)
    dots=np.sum(normals*np.roll(normals,1,axis=1),axis=-1)
    largest=np.arccos(dots.min().clip(-1,1))
    assert largest<.26
    title=f'NC{n}    /    前风挡与 A 柱    ·    游戏装配'
    sheet=card(1664,1102,title,'蓝色为窗框和内衬，绿色为风挡，橙色为固定三角窗。黑线为原厂线稿。各视图按原比例放大。')
    pen=ImageDraw.Draw(sheet)
    def place(view,box,label,x,y,w,h):
        plan=view.startswith('top')
        u,v,ppm=calibration(1 if plan else n)['top' if plan else view]
        crop=tuple(round(a+b*ppm/1000) for a,b in zip((u,v,u,v),box))
        tile=traces(view,n,folder,parts,windshield=True).crop(crop)
        if plan:
            tile=tile.transpose(Image.Transpose.ROTATE_90)
        pen.text((x,y),label,font=font(22),fill=INK)
        sheet.paste(fit(tile,(w,h)),(x,y+36))
    place('front',(-830,-1300,830,-750),'正视    /    窗框顶点与两侧收角',24,123,960,330)
    place('side',(-830,-1300,280,-715),'侧视    /    A 柱与车肩',1002,123,638,330)
    place('top' if n==1 else 'top-open-nc1',(-770,-830,180,830),
          '开篷俯视    /    车头朝下'+('' if n==1 else '，借用 NC1 共用座舱'),24,503,960,545)
    pen.text((1002,503),'风挡截面    /    毫米',font=font(22),fill=INK)
    pen.rectangle((1002,539,1639,1083),fill='white')
    for i,x in enumerate((None,0,222,470,600)):
        y=571+i*56
        if x is None:
            cells=['距中线','上沿 Z','下沿 Z','上沿高度','下沿高度']
        else:
            far,near=section(pane,0,x,2)
            low,high=section(pane,0,x,1)
            cells=[str(round(v)) for v in (x,far,near,high,low)]
        for j,text in enumerate(cells):
            pen.text((1068+j*126,y),text,font=font(20),fill=GREY if i==0 else INK,anchor='mm')
        pen.line((1024,y+26,1617,y+26),fill='#dce4eb',width=1)
    count=len(np.unique(pane.reshape(-1,3),axis=0))
    notes=['Z 从两轴中点向前量取，高度从地面算起。','左右对称。沿玻璃边界取截面，不计窗框厚度。',
           f'风挡内共享法线，{count} 个顶点，{len(pane)} 个三角面。',
           f'相邻顶点的最大法线夹角为 {np.degrees(largest):.1f}°。']
    for i,line in enumerate(notes):
        pen.text((1032,862+i*48),line,font=font(21),fill=TEAL if i==3 else INK)
    sheet.save(dest/'model-windscreen.png')


def proof(n,source,out):
    folder=ROOT/f'Mazda-MX-5-NC{n}'
    raw=json.loads((source/f'NC{n}.json').read_text())
    parts={k:np.asarray(v,dtype=float) for k,v in raw.items() if v}
    stock=any(key.startswith('wheel') for key in parts)
    count=sum(len(v) for k,v in parts.items() if not k.startswith('wheel') and k!='rim')
    rows=stations(n,folder,parts)
    stamp='游戏装配' if stock else 'Blender 建模'
    trace={view:traces(view,n,folder,parts) for view in calibration(n)}
    dest=out/f'NC{n}'
    dest.mkdir(exist_ok=True,parents=True)
    for view,frame in trace.items():
        frame.save(dest/f'model-{view}.png')
    if n!=1:
        traces('top-open-nc1',n,folder,parts).save(dest/'model-top-open.png')
    if stock:
        windscreen(n,source,folder,parts,dest)
    w,h=2012,1298
    title=f'Mazda MX-5 NC{n} RS    /    {stamp}    ·    {count} 面    ·    轴距 2330 mm'
    img=card(w,h,title,'蓝色为模型外沿，橘色为灯罩，绿色为玻璃、座舱及开口。各视图只做等比缩放。')
    draw=ImageDraw.Draw(img)
    for key,label,x,y,w,h in [('front','正视',22,118,666,430),('rear','后视',22,610,666,430),
                             ('side','侧视',706,118,1284,430),('top','俯视',706,610,1284,575)]:
        img.paste(fit(trace[key],(w,h)),(x,y))
        draw.text((x+5,y+h+7),label,font=font(20),fill=INK)
    notes=['按名义车宽和车长分别标定正后与俯视图。','侧视轮心定标，灰圈为 17 英寸轮辋。']
    notes.append(['软顶收起建模，侧视闭篷顶布不计入。','俯视借用 NC3，敞篷侧视取自英规手册。','软顶收起建模，原图顶布不计入。'][n-1])
    for j,s in enumerate(notes):
        draw.text((24,1110+j*34),s,font=font(21),fill=GREY)
    img.save(dest/'model-overlay.png')
    # Keep separate references and mesh values per side. No width normalisation of the plan.
    header='Z_mm,source_column_px,source_left_mm,source_right_mm,model_left_mm,model_right_mm,error_left_mm,error_right_mm\n'
    (dest/'sections.csv').write_text(header+'\n'.join(','.join(map(str,r)) for r in rows)+'\n')
    slopes,triangles=bonnet_facets(parts['paint'])
    print('NC'+str(n),stamp,count,'bonnet',slopes,'directions in',triangles,'triangles',
          'stations',len(rows),'worst',max(rows,key=lambda r:max(map(abs,r[-2:]))))


if __name__=='__main__':
    source,out=map(Path,sys.argv[1:3])
    for n in (1,2,3):
        if (source/f'NC{n}.json').exists():
            proof(n,source,out)
