"""Calibrate unwarped photo views with the hubs, glass and body landmarks.
Measured image coordinates are on reduced copies, not stretched to a common size.
"""
from pathlib import Path
import json
import numpy as np
from scipy.optimize import least_squares
from PIL import Image

HERE=Path(__file__).resolve().parent
# Version, camera name, photo name, width used for measurement, yaw estimate,
# paint and measurements. F and R denote the camera-side hub, f and r the top
# of the tyre, G and g its lower edge. W and w denote the two frame corners.
views=[
 (1,'front','front-three-quarter',640,46,0xa5acb4,dict(
    F=(284,348),R=(587,248),G=(282,405),g=(587,294),f=(284,287),r=(587,202),
    C=(215,171),A=(392,215),W=(420,122),w=(302,104),M=(459,196),
    H=(161,297),N=(71,284),J=(158,356),B=(482,122))),
 (1,'rear','rear-open-rs',399,-129,0x282d39,dict(
    F=(356,138),R=(205,140),G=(356,166),g=(205,176),f=(356,111),r=(205,104),
    W=(252,46),w=(183,49),M=(298,79),H=(122,90),P=(67,95),B=(194,51))),
 (1,'road','front-low-road',530,-53,0x717783,dict(
    F=(224,268),R=(63,259),G=(224,302),g=(63,287),f=(224,233),r=(63,229),
    W=(165,164),w=(245,165),M=(140,197),A=(172,204),H=(297,228),P=(363,251),J=(296,259))),
 (1,'closed','rear-three-quarter',640,-139,0x33343b,dict(
    F=(540,360),R=(326,351),G=(540,402),g=(326,404),f=(540,314),r=(326,298),
    H=(201,270),P=(115,279),M=(461,261))),
 (2,'front','front-three-quarter',640,39,0xeab325,dict(
    F=(345,349),R=(595,252),G=(345,417),g=(595,304),f=(345,280),r=(595,205),
    C=(214,179),A=(435,198),W=(449,115),w=(301,109),M=(499,181),
    H=(216,282),N=(89,282),P=(74,336),J=(225,351),B=(488,120))),
 (2,'rear','rear-three-quarter',640,141,0xbfc3c6,dict(
    F=(62,316),R=(305,326),G=(62,363),g=(305,389),f=(62,267),r=(305,264),
    W=(222,157),w=(350,155),M=(146,212),H=(448,231),P=(539,231),B=(317,161))),
 (2,'launch','front-launch-2008',639,39,0xf2bb20,dict(
    F=(345,284),R=(584,193),G=(345,350),g=(584,244),f=(345,218),r=(584,145),
    C=(218,121),A=(432,140),W=(447,61),w=(299,56),M=(492,122),
    H=(221,221),N=(98,221),P=(84,273),J=(227,291),B=(479,65))),
 (2,'right','front-right-us-2011',450,-47,0xb01d21,dict(
    F=(218,152),R=(63,126),G=(218,184),g=(63,154),f=(218,120),r=(63,96),
    W=(162,38),w=(243,32),M=(138,74),H=(282,116),N=(344,116),J=(278,149),B=(128,41))),
 (2,'high','front-high-us-2011',900,42,0xbb1f28,dict(
    F=(568,435),R=(797,323),G=(568,505),g=(797,378),f=(568,359),r=(797,265),
    W=(657,161),w=(460,121),A=(647,266),C=(366,197),M=(718,245),H=(433,356),N=(279,342),J=(439,441))),
 (3,'front','front-three-quarter',640,39,0xe5e7e9,dict(
    F=(346,330),R=(597,234),G=(346,398),g=(597,289),f=(346,259),r=(597,189),
    W=(450,98),w=(303,89),C=(217,158),A=(439,181),M=(500,161),
    H=(217,261),N=(88,263),P=(73,307),J=(229,333),B=(486,102))),
 (3,'rear','rear-three-quarter',640,141,0xbbc3cb,dict(
    F=(53,286),R=(302,306),G=(53,336),g=(302,373),f=(53,240),r=(302,242),
    W=(213,129),w=(355,130),M=(143,182),H=(454,211),P=(547,215),B=(326,137))),
 (3,'launch','front-launch-2012',639,39,0xeeeef1,dict(
    F=(336,302),R=(562,221),G=(336,366),g=(562,267),f=(336,240),r=(562,180),
    W=(432,97),w=(298,89),C=(218,147),A=(418,169),M=(474,151),
    H=(220,241),N=(105,244),P=(91,285),J=(233,304),B=(469,98))),
 (3,'club','front-club-us-2013',450,32,0xc32027,dict(
    F=(303,188),R=(414,146),G=(303,240),g=(414,182),f=(303,137),r=(414,108),
    W=(332,40),w=(203,37),A=(337,93),M=(373,76),H=(216,137),N=(116,146),J=(232,187))),
 (3,'low','rear-low-club-us-2013',450,156,0xc32027,dict(
    F=(80,207),R=(158,222),G=(80,239),g=(158,258),f=(80,175),r=(158,185),
    W=(156,108),w=(268,109),M=(107,142),H=(228,165),P=(301,170),B=(194,117))),
]


def calibrate(v,name,file,w0,yaw,paint,marks):
    path=HERE.parents[1]/f'Mazda-MX-5-NC{v}'/'photos'/(file+'.jpg')
    w,h=Image.open(path).size
    side=1 if yaw>0 else -1
    rear=abs(yaw)>90
    # A hub is outboard of its axle centre. The visible tyre edges are a
    # little nearer the camera still. A door mirror and a lens get less weight.
    points=dict(F=(.818,.30815,1.165),R=(.821,.30815,-1.165),
                f=(.834,.608,1.165),r=(.836,.608,-1.165),
                G=(.834,.008,1.165),g=(.836,.008,-1.165),
                W=(.502,1.224,-.065),w=(-.502,1.224,-.065),
                C=(-.723,.836,.377),A=(.723,.836,.377),M=(.881,.896,.127),
                B=(.302,1.137,-.835),N=(0,.616,1.88 if v!=1 else 1.856),
                J=[None,(.574,.39,1.770),(.611,.373,1.757),(.629,.389,1.752)][v],
                H=(.538,.72,-1.912) if rear else (.53,.65,1.728 if v==1 else 1.737),
                P=(0,.71,-1.961) if rear else (0,.47,1.965))
    pts=np.array([points[key] for key in marks])*[side,1,1]-[0,.62,0]
    weights=np.array([2 if k in 'FR' else .72 if k in 'HJMBC' else 1 for k in marks])[:,None]
    target=np.array(list(marks.values()))
    def errors(params):
        a,p,t=np.deg2rad(params[:3])
        d,s,u,v0=params[3:]
        eye=np.array([np.sin(a)*np.cos(p),np.sin(p),np.cos(a)*np.cos(p)])
        right=np.array([np.cos(a),0,-np.sin(a)])
        up=np.cross(eye,right)
        xa=right*np.cos(t)+up*np.sin(t)
        ya=up*np.cos(t)-right*np.sin(t)
        screen=np.stack([xa,-ya],axis=1)
        return s*(pts@screen)/(1-pts@eye[:,None]/d)+[u,v0]-target
    def loss(params):
        return np.r_[(errors(params)*weights).flatten(),params[2]*w0*.003]
    fit=least_squares(loss,[yaw,8,0,8,w0*.28,w0/2,h*w0/w/2],
                      bounds=([yaw-35,-15,-7,3.5,w0*.08,0,0],[yaw+35,40,7,40,w0*.6,w0,w0]),
                      loss='soft_l1',f_scale=w0*.008)
    a,p,t,d,s,u,v0=fit.x
    e=np.sqrt(np.sum(errors(fit.x)**2,axis=1))
    out_w=min(w,1200) if w>=600 else 800
    k=out_w/w0
    camera=dict(yaw=a,pitch=p,roll=t,d=d,s=s*k,u=u*k,v=v0*k,w=out_w,h=round(out_w*h/w),paint=paint)
    print(v,name,round(a,1),round(p,1),round(t,1),round(d,1),'median/max @640',round(np.median(e)*640/w0,1),round(max(e)*640/w0,1),list(marks)[np.argmax(e)])
    return {n:round(x,5) for n,x in camera.items()}


if __name__=='__main__':
    cameras={i:{} for i in (1,2,3)}
    for view in views:
        cameras[view[0]][view[1]]=calibrate(*view)
    (HERE/'cameras.json').write_text(json.dumps(cameras,indent=2)+'\n')
