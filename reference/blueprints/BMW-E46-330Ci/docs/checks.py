"""Project the game assembly onto the drawings, front corners and M Sport photos.
Run with the directory containing one or more E46 assembly JSON files produced by
Toyota-GR86/docs/assembly.mjs. An optional second directory adds the old car.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.optimize import least_squares

base = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(base))
from e46_refs import variants, view_scales
from mesh_checks import camera, render, overlay, sheet


# Correspondences are x,y,z (mm), u,v (px). Fit the complete image once,
# without a local warp. Both exports are projected through the same camera.
def photo(v,j):
    if v=='i' and not j:
        points=[[-825,314,1362,398,417],[-828,314,-1362,85,222],[-710,940,800,310,161],[710,940,800,637,137],
        [-592,1292,114,269,24],[0,1310,175,387,20],[0,723,2030,854,297],[0,520,2130,873,368],[-309,592,2040,753,363],[-768,620,1760,522,370],[-868,696,1362,392,289],[-820,520,1750,467,387],[-253,690,2008,787,315],[-124,567,2055,822,373]]
    elif v=='d' and not j:
        points=[[825,314,1362,439,436],[828,314,-1362,852,300],[710,940,800,545,234],[-710,940,800,315,197],[590,1292,114,622,112],[0,1310,175,534,101],
        [0,715,2030,109,315],[0,520,2130,99,381],[309,592,2040,164,373],[769,662,1730,318,361],[868,696,1362,443,332],[820,520,1750,360,400],[0,185,2070,125,451],[0,555,2070,106,360]]
    elif v=='i':
        points=[[825,314,1362,389,328],[828,314,-1362,565,325],[710,940,800,419,215],[-710,940,800,172,213],[590,1292,114,421,149],[0,1310,175,334,147],
        [0,710,2030,188,250],[0,520,2130,181,287],[309,592,2040,248,275],[769,620,1760,352,272],[868,696,1362,393,253],[820,520,1750,372,283],[0,185,2070,188,351],[0,555,2070,188,281]]
    else:
        points=[[-825,314,1362,346,409],[-828,314,-1362,44,410],[-710,940,800,280,182],[710,940,800,760,153],[-590,1292,114,267,57],[0,1310,175,440,44],
        [0,704,2030,777,217],[0,520,2130,790,296],[-309,592,2040,648,279],[-769,660,1730,414,255],[-868,696,1362,322,251],[-820,520,1750,370,309],[0,185,2070,791,433],[0,555,2070,778,279]]
    data=np.array(points)

    sources = ['front-330ci-2002.jpg','front-three-quarter-328ci.jpg'] if v=='i' else [
        'front-coupe-2004.jpg','front-330cd-adac.jpg']
    img=Image.open(folder/'photos'/sources[j]).convert('RGB')
    if not j:
        img=img.resize((1000,round(img.height*1000/img.width)),Image.Resampling.LANCZOS)
    initial=[25 if v=='i' else -25,1,0,14000,.2,0,0] if j else [-43 if v=='i' else 43,10,0,6000,.2,0,0]
    return fit_photo(img,data,initial,0,65)


def fit_photo(img,data,initial,yaw,spread):
    cx,cy=img.width/2,img.height/2
    def project(world,p):
        a,b,r,dist,k,x,y=p
        t=(world-[0,665,0])@camera(a,b,r).T
        q=dist/(dist-t[...,2:])
        return np.concatenate(([cx,cy]+(t[...,:2]*k+[x,y])*q,q*1e4),axis=-1)
    def err(p):
        return (project(data[:,:3],p)[:,:2]-data[:,3:]).ravel()
    p=least_squares(err,initial,loss='soft_l1',f_scale=5,bounds=([yaw-spread,-10,-5,2950,.05,-350,-350],[yaw+spread,35,5,70000,.6,350,350])).x
    print(img.filename if hasattr(img,"filename") else yaw,p,'median err',np.median(np.linalg.norm(err(p).reshape(-1,2),axis=1)))
    return img, camera(*p[:3]),lambda w:project(w,p)



def sport_views(folder,cars):
    # One camera per uncropped image. Use the same result for both meshes.
    # The reference car sits lower and wears aftermarket wheels. Match hubs,
    # glass and body landmarks rather than trying to match its tyre sizes.
    views=[
        ('front',0,.33,(65,248,861,581),[
            [0,1369,-470,460,137],[-970,973,380,148,255],[970,973,380,770,255],
            [-710,940,800,286,266],[710,940,800,645,266],
            [0,731,2031,465,304],[-312,580,2039,337,360],[312,580,2039,590,364],
            [-772,657,1740,153,343],[772,657,1740,769,344],
            [0,515,2130,460,384],[-830,515,1758,119,375],[830,515,1758,796,380],
            [-685,321,1926,195,465],[685,321,1926,722,466]]),
        ('rear',180,.29,(150,200,810,551),[
            [0,1369,-470,476,120],[0,1311,-1200,474,134],
            [-620,1050,-1700,690,228],[620,1050,-1700,266,228],
            [0,1000,-2255,479,243],[0,620,-2357,479,373],
            [-354,719,-2280,610,346],[354,719,-2280,353,349],
            [-753,757,-2037,738,344],[753,757,-2037,220,348],
            [0,344,-2311,478,465],[-742,0,-1362,713,536],[742,0,-1362,244,536]]),
        ('side',90,.18,(36,219,936,596),[
            [840,317,1362,189,481],[852,314,-1362,730,492],
            [0,1369,-470,550,294],[709,939,800,319,379],
            [590,1292,114,447,309],[600,1311,-1135,669,305],
            [620,1050,-1700,794,358],[772,657,1740,120,421],
            [230,515,2130,78,448],[350,620,-2357,910,443],
            [860,150,984,266,522],[860,150,-984,651,522]])
    ]
    panels=[]
    for name,yaw,scale,box,points in views:
        img=Image.open(folder/'photos'/(name+'-330cd.jpg')).convert('RGB')
        print(name)
        im,rot,project=fit_photo(img,np.array(points),[yaw,3,0,11000,scale,0,50],yaw,12)
        panels.append(im.crop(box))
        for car in cars[::-1]:
            pic=render(car,rot,im.size,0,0,1,'98A6B4',project=project)[0]
            panels.append(pic.crop(box))
    return sheet(panels,800,392,len(cars)+1)


def drawings(car,folder):
    scales={name:(x,y,scale) for name,x,y,scale in view_scales(folder)}
    for name,rot in [
        ('side',camera(90)),('top',np.array([[0,0,-1],[1,0,0],[0,1,0]])),
        ('front',camera(0)),('rear',camera(180))]:
        x,y,scale=scales[name]
        ref=Image.open(folder/(name+'.png')).convert('RGB')
        size=tuple(a*2 for a in ref.size)
        _,parts,normals=render(car,rot,size,x*2,y*2,2*scale,'477699',roadster='Cabriolet' in folder.name)
        yield overlay(ref.resize(size),parts,normals)


def save_views(car,folder):
    views=list(drawings(car,folder))
    output=folder/'checks'
    output.mkdir(exist_ok=True)
    sheet([views[0],views[1],sheet(views[2:],866,560)],1732,612,1).save(output/'model-views.png')


def m3_photos(car,folder):
    # Uncropped CarSensor catalogue photos. Solve the two cameras separately.
    views=[
        (-12,[
            [-869,330,1365,140,332],[-890,331,-1365,41,317],
            [-709,939,800,151,193],[709,939,800,496,193],
            [-590,1295,114,169,107],[0,1372,-470,257,90],
            [-962,977,413,81,179],[962,977,413,539,182],
            [0,731,2024,400,238],[-310,592,2049,315,271],[310,592,2049,488,274],
            [-759,584,1804,181,272],[759,584,1804,584,277],
            [-664,332,1961,225,337],[664,332,1961,563,337],
            [0,504,2143,406,285],[0,177,2112,406,377]]),
        (196,[
            [-890,331,-1365,464,343],[-870,330,1365,591,292],
            [-620,1050,-1700,390,172],[620,1050,-1700,101,172],
            [0,1372,-470,325,88],[-962,977,413,573,176],
            [0,1000,-2255,202,180],[0,620,-2334,201,275],
            [-354,719,-2280,287,255],[354,719,-2280,115,255],
            [-747,709,-2048,392,254],[747,709,-2048,44,253],
            [0,770,-2280,201,241],[-281,269,-2299,270,364],[281,269,-2299,130,361]])]
    panels=[]
    for i,(yaw,pts) in enumerate(views,1):
        im=Image.open(folder/'photos'/f'BM_S014_F002_M005_{i}_L.jpg').convert('RGB')
        _,rot,proj=fit_photo(im,np.array(pts),[yaw,3,0,9400,.21,0,0],yaw,23)
        pic,parts,n=render(car,rot,im.size,0,0,1,'d7b534',project=proj)
        box=(12,76,619,431) if i==1 else (14,73,620,416)
        panels.extend(v.crop(box) for v in [im,pic,overlay(im,parts,n)])
    sheet(panels,606,358,3).save(folder/'checks/model-photos.png')


# Accept a single assembly as well as a full family export.
for name,(body,late,code) in variants.items():
    if body=='Coupe':
        continue
    path=Path(sys.argv[1])/(code.lower()+'.json')
    if path.exists():
        assembly=json.loads(path.read_text())
        save_views(assembly,base/name)
        if body=='M3':
            m3_photos(assembly,base/name)


for v in 'id':
    folder=base/('BMW-E46-330C'+v)
    if not (Path(sys.argv[1])/('e46330c'+v+'.json')).exists():
        continue
    output=folder/'checks'
    output.mkdir(exist_ok=True)
    cars=[json.loads((Path(path)/('e46330c'+v+'.json')).read_text()) for path in sys.argv[1:3]]
    if v=='d':
        sport_views(folder,cars).save(output/'model-msport.png')
    save_views(cars[0],folder)
    photos,comparisons=[],[]
    for j in range(2):
        im,rot,proj=photo(v,j)
        box=([(455,183,970,550),(37,192,384,390)] if v=='i' else [(28,191,390,515),(384,124,1044,490)])[j]
        crop=im.crop(box)
        photos.append(crop)
        comparisons.append(crop)
        for car in cars:
            img,parts,n=render(car,rot,im.size,0,0,1,'5586AC',project=proj)
            marked=overlay(im,parts,n).crop(box)
            if car is cars[0]:
                photos.extend([img.crop(box),marked])
            comparisons.insert(len(comparisons)-int(car is not cars[0]),marked)
    sheet(photos,650,446,3).save(output/'model-photos.png')
    if len(cars)>1:
        sheet(comparisons,650,446,3).save(output/'model-overlays.png')
