"""Compare the two assembled GT-Rs with Blender, the drawings and production photos."""
import argparse
import json
from pathlib import Path

import numpy as np
import mesh_checks as checks


root = Path(__file__).resolve().parent
models = {'sport95':'BCNR33','r34':'BNR34'}


def read(path):
    return json.loads(path.read_text())


def sections(triangles,stations):
    """Intersect the mesh edges, including the left and right sides separately."""
    starts = triangles.reshape(-1,3)
    ends = triangles[:,[1,2,0]].reshape(-1,3)
    for z in stations:
        crosses = (starts[:,2]<z)!=(ends[:,2]<z)
        a,b = starts[crosses],ends[crosses]
        yield a[:,:2]+(b[:,:2]-a[:,:2])*(z-a[:,2:])/(b[:,2:]-a[:,2:])


def side_glass(triangles):
    # Remove both screens by connectivity to the centreline. The old
    # side glass is split. Report gaps in those panes as missing samples.
    glass = np.array(triangles)
    screens = set(tuple(p) for p in glass.reshape(-1,3) if p[0]==0)
    while True:
        count = len(screens)
        for tri in glass:
            if any(tuple(p) in screens for p in tri):
                screens.update(map(tuple,tri))
        if len(screens)==count:
            return np.array([tri for tri in glass if tuple(tri[0]) not in screens])


def differences(samples,ref):
    errors = np.abs(np.array(samples)-ref[:,1:])
    return dict(samples=int(np.isfinite(errors).all(axis=1).sum()),stations=len(ref),
                mean=np.nanmean(errors,axis=0).round(2).tolist(),
                max=np.nanmax(errors,axis=0).round(2).tolist())


def measure(data,docs):
    parts = checks.body(data)
    outline = np.concatenate([t for k,t in parts.items() if k not in ('mirror','housing')])
    ref = np.array(read(docs/'profile.json'))
    shape = [[p[:,1].max(),p[:,0].max(),-p[:,0].min()] for p in sections(outline,ref[:,0])]
    result = {'triangles':sum(map(len,parts.values())),'height_left_right':differences(shape,ref)}
    pane = side_glass(parts['glass'])
    window = np.array(read(docs/'side-window.json'))
    for name,sign in [('left',1),('right',-1)]:
        side = pane[(sign*pane[:,:,0]>0).all(axis=1)]
        cuts = sections(side,window[:,0])
        limits = [[p[:,1].min(),p[:,1].max()] if len(p) else [np.nan,np.nan] for p in cuts]
        result[name+'_window'] = differences(limits,window)
    return result


def quarter(data,angle,color):
    light = (.65 if angle>0 else -.65,1,.55 if abs(angle)<90 else -.55)
    return checks.render(data,checks.camera(angle,13),(1450,730),725,569,.268,color,light)[0]


def review(path,vehicle,before):
    folder = root/('Nissan-Skyline-'+models[vehicle])
    docs = folder/'docs'
    c = read(docs/'stations.json')
    source = read(docs/(c['key']+'-mesh.json'))
    data = read(path/(vehicle+'.json'))
    parts = checks.body(data)
    assert parts.keys()==source.keys()
    for tag,tris in source.items():
        np.testing.assert_allclose(parts[tag],tris,atol=.001,rtol=0,err_msg=tag)
    dest = folder/'checks'
    dest.mkdir(exist_ok=True)
    stats = {'current':measure(data,docs)}
    color = c['color']
    quarters = [quarter(data,angle,color) for angle in (46,134,-134,-46)]
    checks.sheet(quarters,930,470).save(dest/'model-quarters.png')
    if before:
        checks.palette['indicator'] = 'e68226'
        previous = read(before/(vehicle+'.json'))
        stats['previous'] = measure(previous,docs)
        images = []
        for angle in (46,-134,90):
            images.extend(quarter(car,angle,color) for car in (previous,data))
        checks.sheet(images,900,450).save(dest/'model-comparison.png')
    print(vehicle,stats,flush=True)
    (path/(vehicle+'-error-mm.json')).write_text(json.dumps(stats,indent=2)+'\n')
    checks.orthographic(data,checks.render,folder,dest,c['images'],color,
                        {'front':(90,900,120,-2340,860),'rear':(145,1100,150,1400,955)},
                        dict.fromkeys(c['images'],3 if vehicle=='sport95' else 1))
    photos = []
    for view,pose in zip(['front','rear'],c['photos']):
        photo = folder/'photos'/(view+'-three-quarter.jpg')
        photos.extend(checks.photo_pair(data,photo,pose,640,color,None))
    checks.sheet(photos,720,540).save(dest/'model-photos.png')
    checks.rotating_light(data,checks.render,dest,color,405,.18)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assembly',type=Path,help='directory written by Toyota-GR86/docs/assembly.mjs')
    parser.add_argument('vehicle',nargs='*',help='sport95 and/or r34 (both by default)')
    parser.add_argument('--before',type=Path,help='same assembly dump from before the revision')
    args = parser.parse_args()
    for key in args.vehicle or models:
        review(args.assembly,key,args.before)
