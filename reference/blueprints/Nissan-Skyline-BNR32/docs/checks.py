"""Compare stock game assemblies with the JDM drawings and catalog photos.

Supply the directory containing r32.json and r35.json exported by
Toyota-GR86/docs/assembly.mjs. Camera angles and distances are estimates.
"""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root))
import mesh_checks as checks

# Front and rear (yaw, pitch, roll, pixels per metre, u, v, viewing distance).
poses = {
    'Nissan-Skyline-BNR32': [(63,4,0,120,310,252,14), (114,4,0,131,302,258,14)],
    'Nissan-GT-R-R35': [(58,4,0,127,314,262,11), (130,11,0,129,297,241,10)]
}
for name,views in poses.items():
    folder = root/name
    c = json.loads((folder/'docs/stations.json').read_text())
    color = c['color']
    if len(sys.argv)>2 and c['key'] not in sys.argv[2:]:
        continue
    data = json.loads((Path(sys.argv[1])/(c['key']+'.json')).read_text())
    dest = folder/'checks'
    dest.mkdir(exist_ok=True)
    parts = checks.body(data)
    if c['key']=='r32':
        assert sum(map(len,parts.values())) == 1298
    else:
        assert sum(map(len,parts.values())) <= 500
    quarters = []
    for angle in (46,134,-134,-46):
        light = (.65 if angle>0 else -.65,1,.55 if abs(angle)<90 else -.55)
        quarters.append(checks.render(data,checks.camera(angle,13),(750,355),375,280,.145,color,light)[0])
    checks.sheet(quarters,705,330).save(dest/'model-quarters.png')
    checks.rotating_light(data,checks.render,dest,color,405,.18)
    checks.orthographic(data,checks.render,folder,dest,c['images'],color,
                        {'front':(420,960,290,-2150,800),'rear':(530,1080,270,1400,890)},
                        dict.fromkeys(c["images"],1) if c["key"]=="r32" else dict(side=3,front=4,rear=4,top=3))
    photos = []
    for view,pose in zip(['front','rear'],views):
        path = folder/'photos'/(view+'-three-quarter.jpg')
        photos.extend(checks.photo_pair(data,path,pose,640,color,None))
    checks.sheet(photos,640,480).save(dest/'model-photos.png')
    if c['key']=='r32':
        # 1989 Nissan Heritage Collection no. 210. Fit from wheels and
        # silhouette, leaving lamp and bumper geometry out of the fit.
        pose = (42.837,3.016,.336,166.91,422.688,332.295,13.077)
        pair = checks.photo_pair(data,folder/'photos/nissan-1989-front.jpg',pose,800,color,None)
        checks.sheet(pair,800,600).save(dest/'model-1989-front.png')
