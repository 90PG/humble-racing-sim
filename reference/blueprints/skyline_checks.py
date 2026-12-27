"""Compare exported production coupes to the assembled player cars and four views."""
import json
import sys
from pathlib import Path

import numpy as np
import mesh_checks as checks

checks.palette['indicator'] = 'e68226'
root = Path(__file__).resolve().parent
poses = {
    'sport95': ('Nissan-Skyline-BCNR33',[(61,7,0,120,313,253,13),(117,7,0,124,318,252,13)]),
    'r34': ('Nissan-Skyline-BNR34',[(57,14,0,121,313,253,12),(122,13,0,133,302,242,12)])
}


def review(path,vehicle):
    name,views = poses[vehicle]
    folder = root/name
    c = json.loads((folder/'docs/stations.json').read_text())
    source = json.loads((folder/'docs'/(c['key']+'-mesh.json')).read_text())
    data = json.loads((path/(vehicle+'.json')).read_text())
    parts = checks.body(data)
    assert parts.keys()==source.keys()
    for tag,tris in source.items():
        np.testing.assert_allclose(parts[tag],tris,atol=.001,rtol=0,err_msg=tag)
    dest = folder/'checks'
    dest.mkdir(exist_ok=True)
    color = c['color']
    quarters = []
    for angle in (46,134,-134,-46):
        light = (.65 if angle>0 else -.65,1,.55 if abs(angle)<90 else -.55)
        quarters.append(checks.render(data,checks.camera(angle,13),(780,380),390,303,.14,color,light)[0])
    checks.sheet(quarters,750,365).save(dest/'model-quarters.png')
    checks.orthographic(data,checks.render,folder,dest,c['images'],color,
                        {'front':(150,940,180,-2290,800),'rear':(500,1130,210,1440,820)},
                        dict.fromkeys(c['images'],2) if vehicle=='sport95' else dict(side=3,front=4,rear=4,top=3))
    photos = []
    for view,pose in zip(['front','rear'],views):
        photo = folder/'photos'/(view+'-three-quarter.jpg')
        photos.extend(checks.photo_pair(data,photo,pose,640,color,None))
    checks.sheet(photos,640,480).save(dest/'model-photos.png')
    checks.rotating_light(data,checks.render,dest,color,405,.18)
    print(vehicle,sum(map(len,parts.values())),dest)


if __name__=='__main__':
    for key in sys.argv[2:] or poses:
        review(Path(sys.argv[1]),key)
