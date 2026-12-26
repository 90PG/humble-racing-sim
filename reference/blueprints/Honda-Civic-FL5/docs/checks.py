"""Project the FL5 Blender draft or the measured in-game assembly, in mm."""
from collections import defaultdict
import json
from pathlib import Path
import sys

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
import mesh_checks as mc

mc.palette.update(rim='262b32',red='e31e32',caliper='ce2229',rotor='505960',hub='333a40',
                  metal='939ea5',chrome='edf1f5',mirror='667785',accent='20252e')
default_material = mc.material


def material(k):
    if k in ('housing','wing'):
        return 'trim'
    if k.startswith('wheel'):
        return {'20242a':'tyre','ce2229':'caliper','333a40':'hub','505960':'rotor',
                '81888b':'rotor','242a30':'trim','383e44':'hub','262d32':'hub',
                'ca1229':'red','212121':'trim','6a6a6a':'rotor'}.get(k[5:],'metal')
    return default_material(k)


def pane_normals(data):
    # Same per-pane area weighting as car-cabin.mjs. No smoothing on the body.
    glass = np.array(data['glass'])
    weighted = np.cross(glass[:,1]-glass[:,0],glass[:,2]-glass[:,0])
    normals = defaultdict(lambda:np.zeros(3))
    for face,n in zip(glass,weighted):
        for p in face:
            normals[tuple(p)] += n
    return glass,mc.unit(np.array([[normals[tuple(p)] for p in face] for face in glass]))


# Pinhole cameras normalized to a 680 px frame, also used for overlays.
# Match the visible hub centres, tyre diameters, badge and silhouette.
# Keep a fixed pose per Honda photograph across geometry revisions.
poses = {
    'front-quarter':(38.849592,1.229274,0.45722,119.542691,385.405401,227.199201,7.317303),
    'rear-quarter':(-146.844898,1.708815,2.725387,120.379743,349.940089,233.82902,8.251731),
    'left-front':(59.70293,4.490392,0.385984,119.852155,356.463979,215.597641,7.948633),
}

# Honda close-up 044, cropped independently of the full-car frames.
# Its single visible hub and nose landmarks constrain a less certain pose.
arch_pose = (71.493128,1.086358,0.04915,377.339112,1017.458823,126.07006,7.214216)

# Honda 046 and 047. Both use the same 650 mm pivot as the full-car views.
tail_pose = (-179.34,3.979,.84,348.075,151.2575,262.8625,11.12)
tail_side_pose = (-105.42,4.944,-.184,362.10,969.27625,279.4035,8.443)


def rear_shoulder(paint):
    """Trace the outer skin, excluding the mirror, on the 744 × 400 crop of 046."""
    angle,pitch,roll,scale,u,v,distance = tail_pose
    eye = (np.asarray(paint)-[0,650,0]) @ mc.camera(angle,pitch,roll).T / 1000
    uv = (eye[...,:2]*scale/(1-eye[...,2:]/distance)+[u,v])*1600/680-[575,305]
    # Pixel samples along the white panel. Skip the projecting door handle.
    a,b = uv.reshape(-1,2),np.roll(uv,-1,axis=1).reshape(-1,2)
    outline = []
    for y in (191,231,264,295,331,364):
        crosses = (a[:,1] <= y) != (b[:,1] <= y)
        start,end = a[crosses],b[crosses]
        t = (y-start[:,1])/(end[:,1]-start[:,1])
        outline.append(max(start[:,0]+t*(end[:,0]-start[:,0])))
    return np.asarray(outline)


def window_errors(data):
    """Compare visible glass edges to the 1300 x 550 side crop (Simari 3208)."""
    def project(triangles):
        eye = (triangles-[0,650,0]) @ mc.camera(90.84396,.99234,-.28802).T / 1000
        return (eye[...,:2]*94.53704/(1-eye[...,2:]/13.34338)+[278.22617,122.00812])*1600/680

    glass = np.asarray(data['glass'])
    # All three vertices lie outside the roof bevel on the near side.
    pane = project(glass[glass[:,:,0].min(axis=1)>580])
    a,b = pane.reshape(-1,2),np.roll(pane,-1,axis=1).reshape(-1,2)
    def sample(x):
        crosses = (a[:,0]<=x)!=(b[:,0]<=x)
        p,q = a[crosses],b[crosses]
        return p[:,1]+(x-p[:,0])*(q[:,1]-p[:,1])/(q[:,0]-p[:,0])

    upper = [(480,211),(520,182),(540,169),(560,157),(580,147),(600,140),
             (620,135),(640,131),(670,129),(700,128),(730,128),(760,129),
             (800,132),(820,134),(840,137),(860,140),(880,144),(900,149),
             (920,154),(940,160),(965,168),(990,175)]
    lower = [(550,220),(600,219),(700,217),(800,216),(880,216),(920,215),
             (939,214),(950,211),(965,207),(980,202),(990,199),(1000,195)]
    return (np.array([min(sample(x))-y for x,y in upper]),
            np.array([max(sample(x))-y for x,y in lower]))


def review(model,calibration,dest):
    mc.material = material
    dest.mkdir(exist_ok=True,parents=True)
    data = model.get('parts',model)
    for edge,errors in zip(('upper','lower'),window_errors(data)):
        print('Side window %s edge mean absolute error %.2f px' % (edge,np.abs(errors).mean()))
        assert np.abs(errors).max()<4, (edge,errors)
    shoulder = rear_shoulder(data['paint'])
    print('Honda 046 shoulder outline (px)',shoulder.round(1))
    assert np.max(np.abs(shoulder-[573,590,615,637,655,667])) < 10
    glass = (np.array(data['glass']),np.array(model['normals'])) if 'normals' in model else pane_normals(data)
    def draw(*args):
        return mc.render(*args,glass=glass)
    paint = 'f3efe3'
    mc.orthographic(data,draw,root,dest,calibration,paint,
                    dict(front=(500,835,325,-2290,860),rear=(680,1070,325,1450,850)),
                    dict(front=2,rear=2,side=2,top=1))
    quarters = []
    for angle in (39,141,-64,-116):
        quarters.append(draw(data,mc.camera(angle,14),(1330,700),665,522,.235,paint,
                             (np.sign(angle)*.55,1,.55 if abs(angle)<90 else -.55))[0])
    mc.sheet(quarters,944,520).save(dest/'model-quarters.png')
    mc.rotating_light(data,draw,dest,'1673c9',406,.188)
    if 'parts' in model:
        wings = []
        for angle in (-140,140):
            # Focus on both feet, with matched views of the closed bare hatch.
            cam = mc.camera(angle,13)
            u,v,_ = np.array([595,354,0])-cam@[0,931,-1870]*.52
            for shell in (data,{k:v for k,v in data.items() if k!='wing'}):
                wings.append(draw(shell,cam,(1190,664),u,v,.52,'929da6',
                                  (np.sign(angle)*.5,1,-.7))[0])
        mc.sheet(wings,816,456).save(dest/'model-wing.png')
        comparisons = []
        for name,pose in poses.items():
            pair = mc.photo_pair(data,root/'photos'/(name+'.jpg'),pose,680,paint,glass)
            # Crop only the empty margins and caption, equally on both sides.
            comparisons.extend(im.crop((0,172,1360,774)) for im in pair)
        mc.sheet(comparisons,910,404).save(dest/'model-comparison.png')
    # Use the same stations as vehicle-dimensions.test.mjs. Read the two
    # strokes independently, accounting for the mirror at u=559.
    zs = ([2307.5-d for d in (50,100,150,200,250,300,400,500,600,750)] +
          [1000,500,0,-500,-1000] + [d-2287.5 for d in (100,180,250,300,400,500,650,800)])
    points = np.loadtxt(root/'docs'/'sections.csv',delimiter=',',skiprows=1)
    expected = (points[:,2]-points[:,1])*.5*4595/1366
    assert np.allclose(points[:,0],np.round(22+(2307.5-np.array(zs))*1366/4595))
    widths = mc.widths(data,zs)
    error = abs(widths-expected)
    print('Maximum half-width error %.2f mm at Z %.1f mm' % (error.max(),zs[error.argmax()]))
    assert error.max()<20


if __name__=='__main__':
    model,views,dest = map(Path,sys.argv[1:])
    review(json.loads(model.read_text()),json.loads(views.read_text()),dest)
