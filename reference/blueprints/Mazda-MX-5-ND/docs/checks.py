"""python3 checks.py <workdir> draft|game [legacy assembly JSON]."""
import json
import sys
from functools import partial
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
from mesh_checks import body, camera, orthographic, photo_pair, render, rotating_light, sheet
from sections import compare

work = Path(sys.argv[1])
mode = sys.argv[2]
assert mode in ('game','draft')
source = work/'out'/'nd'


def load(path):
    return json.loads(path.read_text())


calibration = load(source/'views.json')
drafts = {id:load(source/(id+'.json')) for id in ('nd','nd12')}
normals = np.array(load(source/'glass-normals.json'))
crops = dict(front=(380,790,280,-1960,580),rear=(537,947,-830,1430,580))
scale = dict(front=2,side=2,rear=2,top=1)
color = '9e1929'
poses = {
    'nd1-front': (640,(42.014,10.887,.101,179.485,352.729,191.817,6.452),(35,204,274,360)),
    'nd1-rear': (640,(157.328,.364,-.176,213.425,303.411,226.911,12.57),(264,142,512,304)),
    'nd2-front': (720,(30.958,-.768,.544,150.778,419.49,116.321,8.919),(228,79,419,205)),
    'nd2-rear': (720,(150.991,-1.389,-1.686,154.124,375.487,116.632,8.095),(398,48,589,174)),
    'nd3-front': (926,(39.419,2.573,-.231,214.326,497.954,181.626,11.636),(155,148,430,329)),
    'nd3-rear': (926,(-139.857,3.244,.743,209.634,500.204,153.094,9.045),(107,93,382,274))
}
versions = {'nd':(3,'2.0'),'nd115':(1,'1.5'),'nd120':(1,'2.0'),
            'nd215':(2,'1.5'),'nd220':(2,'2.0'),'nd315':(3,'1.5'),'nd320':(3,'2.0'),'nd12r':(3,'12R')}


def quarter(draw,data,a,e):
    sun = (.55 if a>0 else -.55,1,.55 if abs(a)<90 else -.55)
    return draw(data,camera(a,e),(1536,816),768,591,.365,color,sun)[0]


def photos(data,glass,phase,dest):
    pairs,details = [],[]
    for angle in ('front','rear'):
        key = f'nd{phase}-{angle}'
        width,pose,rect = poses[key]
        pair = photo_pair(data,root/'photos'/(key+'.jpg'),pose,width,
                          'd9dce0' if phase==3 else color,glass,True)
        pairs.extend(pair)
        details.extend(im.crop(tuple(x*2 for x in rect)) for im in pair)
    sheet(pairs,920,540 if phase==1 else 376).save(dest/'model-photos.png')
    sheet(details,540,355).save(dest/'model-photo-details.png')
    return pairs


def check():
    models,images = {},{}
    old = load(Path(sys.argv[3])) if mode=='game' and len(sys.argv)>3 else None
    for code,(phase,litres) in versions.items():
        design = drafts['nd' if phase==3 else 'nd12']
        if mode=='draft':
            if code not in ('nd','nd220'):
                continue
            data = design
            dest = work/'draft'/code
            glass = np.array(data['glass']),normals
        else:
            dest = (root if code=='nd' else root.with_name(f'Mazda-MX-5-ND{phase}-{litres}'))/'checks'
            data = load(work/'game'/(code+'.json'))
            glass = np.array(data['glass']),np.array(load(work/'game'/(code+'-glass-normals.json')))
            np.testing.assert_allclose(glass[1],normals,rtol=0,atol=1e-5)
            assert set(body(data))==set(design)
            # 1230 mm NZ Limited / SP, 1235 mm Japanese S, 1245 mm Spirit Racing.
            lift = 5 if litres=='1.5' else 15 if code in ('nd','nd12r') else 0
            for tag,tris in design.items():
                delta = np.array(data[tag])-np.array(tris)
                np.testing.assert_allclose(delta,np.broadcast_to([0,lift,0],delta.shape),atol=.001,rtol=0)
        models[code] = data
        assert sum(map(len,body(data).values()))==sum(map(len,design.values()))
        dest.mkdir(parents=True,exist_ok=True)
        print('checking',code,flush=True)
        draw = partial(render,glass=glass,roadster=True)
        panels = orthographic(data,draw,root,dest,calibration,color,crops,scale)
        views = [quarter(draw,data,a,e) for a,e in [(38,11),(143,10),(-143,10),(-38,11)]]
        sheet(views,810,430).save(dest/'model-quarters.png')
        if code in ('nd','nd220'):
            rotating_light(data,draw,dest,color,367,.224)
        if mode=='game':
            images[code] = photos(data,glass,phase,dest)
        if code=='nd' and old:
            prev = orthographic(old,draw,root,None,calibration,color,crops,scale)
            sheet([view for pair in zip(prev,panels) for view in pair],980,460).save(dest/'model-overlay-comparison.png')
            sheet([quarter(draw,d,a,e) for a,e in [(38,11),(143,10),(80,22)] for d in (old,data)],
                  810,430).save(dest/'model-comparison.png')
    compare(root,calibration,models,old)
    if mode=='game':
        dest = root/'checks'
        def draw(data,*args,**kw):
            return render(data,*args,glass=(np.array(data['glass']),normals),roadster=True,**kw)
        sheet([quarter(draw,models[c],a,e) for a,e in [(0,3),(38,10)] for c in ('nd220','nd')],
              810,430).save(dest/'model-facelift.png')
        sheet([im for c in ('nd115','nd220','nd') for im in images[c]],810,420).save(dest/'model-all-photos.png')


if __name__=='__main__':
    check()
