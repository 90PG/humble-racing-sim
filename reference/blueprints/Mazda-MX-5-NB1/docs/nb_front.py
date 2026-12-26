"""NB1 and NB2 share the upper clip. Built by NA8C/docs/roadster.py."""
import numpy as np
from blender_shell import End, Skin
from roadster_panels import X,Y,Z,W, bridge, export, lens, meet, mirror, mouth, side_marker, strip


def shoulder(z,h,belt,inset=0):
    x = 840-(702-belt)*.093-inset
    return np.array([(x-1.04*(h-belt)*(1-u),h-(h-belt)*v,z)
                     for u,v in [(0,0),(.445,.061),(.894,.51),(1,1)]])


def bonnet(skin, arch, tip, inner, lip, peak):
    # The outboard plane rises from a shallow longitudinal trough. At
    # the cowl the trough merges into the scuttle, at the front into the
    # plane above the headlight. The bulge has its own centre section.
    cowl = shoulder(451,830,690,24)[0]
    crest = shoulder(793,863,695.5,12)[0]
    v0 = np.array([crest[0]-(crest[1]-853)/.144,853,793])
    v1 = np.array([arch[0]-(arch[1]-816)/.144,816,1135])
    v2 = np.array([316,tip[1]-(tip[0]-316)*.144,1490])
    skin.paint(cowl,crest,v0)
    skin.paint(v0,crest,arch,v1)
    skin.paint(v1,arch,tip,v2)
    skin.paint(tip,v2,inner,*lip[:3],peak)
    bridge(skin,v2,inner)
    def low(z):
        a,b = (cowl,v0) if z <= 793 else (v0,v1) if z <= 1135 else (v1,v2)
        return a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])
    def foot(p):
        x,h,z = p
        return (x+(h-low(z))*23,low(z),z)
    back = (54,low(735),735)
    high = (62,856,793)
    centre = (51,821.5,1135)
    # Ease the outline back into the valley over a short, broad end.
    toe = (66,low(1295)+2.85,1295)
    front = (71,low(1388),1388)
    a,b,c = foot(high),foot(centre),foot(toe)
    for p,q in [(cowl,back),(back,high),(high,centre),(centre,toe),(toe,front),(front,v2)]:
        bridge(skin,p,q)
    skin.paint(back,a,high)
    skin.paint(high,a,b,centre)
    skin.paint(centre,b,c,toe)
    skin.paint(toe,c,front)
    skin.paint(cowl,back,a,v0)
    skin.paint(v0,a,b,v1)
    skin.paint(v1,b,c,front,v2)


def upper(scene):
    skin = Skin()
    axle = shoulder(1135,856,701)
    nose = shoulder(1490,780,613,48)
    tip = nose[0]
    rate = (nose[-1]-axle[-1])/355
    taper = rate[0]-.093*rate[1]
    def flank(z,h):
        return nose[-1,0]+.093*(h-613)+taper*(z-1490)

    # Intersect the five fascia planes with the bonnet and the same three
    # shoulder facets that run rearwards from this section to the axle.
    plan = [(0,1935),(140,1935),(383,1863),(538,1792),(665,1703),(733,1617)]
    end = End(1,504,plan,[-.82,-.49,-.385,-.33,-.19])
    face = [Z-k*X-r*Y-(d-x*k-504*r)*W for x,d,k,r in end.panels]
    cuts = [a-b for a,b in zip(face,face[1:])]
    side = X-.093*Y-taper*Z-flank(0,0)*W
    hood = Y-tip[1]*W+.301*(Z-1490*W)-.144*(X-tip[0]*W)
    rail = [hood]
    for a,b,c in zip(axle,nose,nose[1:]):
        slope = (c[1]-b[1])/(c[0]-b[0])
        line = (b-a)/(b[2]-a[2])
        rail.append(Y-b[1]*W-line[1]*(Z-b[2]*W)-slope*(X-b[0]*W-line[0]*(Z-b[2]*W)))
    rail.append(side)
    lip = [meet(face[i],cuts[i],rail[j]) for i,j in enumerate((0,0,0,2))]
    inner = meet(hood,face[0],X-220*W)
    a,b,c,d = [meet(p,q,face[j]) for p,q,j in zip(rail,rail[1:],(3,3,4,4))]
    bonnet(skin,axle[0],tip,inner,lip,a)
    skin.paint(tip,a,b,nose[1])
    skin.paint(nose[1],b,lip[3],c,nose[2])
    skin.paint(nose[2],c,d,nose[3])

    waist = np.array(end.row(504,flank)[1:])
    skin.face('paint',mirror(waist[0]),waist[0],lip[0],inner,mirror(inner),mirror(lip[0]),full=True)
    brow = [(398,607),(406,629),(447,653),(602,698),
            (669,702),(721,684),(751,646)]
    sill = [(398,586),(433,555),
            (708,565),(735,583),(751,605)]
    lens(skin,[*lip,d],waist,brow,sill,'head',{2:[a,b],3:[c]})
    seam = [shoulder(451,830,690,24)[0],shoulder(793,863,695.5,12)[0],axle[0],*nose,d,*waist]
    return bake(scene,'nbNose',skin,seam),waist,nose[-1],flank,d


def bake(scene,name,skin,seam):
    return export(scene,name,skin,seam+list(map(mirror,seam)))


def apron(scene,waist,edge,flank,corner,late):
    skin = Skin()
    if late:
        levels = [(241,(.112,.105,.086,.079,.091)),
                  (181,(1.02,.94,.9,.84,.92))]
        profile = [(209,250),(314,263),(375,315),(412,399),(378,429)]
        socket = [(532,294),(588,270),(633,289),(651,333),
                  (633,378),(588,394),(532,372),(516,334)]
        fog = [socket,[(-x,y) for x,y in reversed(socket)]]
    else:
        levels = [(421,(.082,.073,.047,.061,.083)),
                  (234,(.258,.218,.186,.16,.174)),
                  (185,(1.05,.98,.896,.82,.86))]
        profile = [(88,241),(225,254),(337,283),(403,310),(424,347),(413,382),(367,394)]
        fog = []
    panels = []
    rows = [waist]
    for h,rakes in levels:
        prev = rows[-1]
        plan = [(0,prev[0][2])]+[(x,z) for x,y,z in prev]
        row = End(1,prev[0][1],plan,rakes).row(h,flank)[1:]
        assert all(a[0]<b[0] for a,b in zip(row,row[1:]))
        if h==levels[-1][0]:
            # Rise towards the outer corners of the lip, then roll down
            # to the arch foot. Intersect one plane with each bumper rib.
            foot = np.array([flank(1490,h),h,1490])
            normal = np.array([-.125,1,-.183])
            def trim(a,b):
                a,b = map(np.array,(a,b))
                return a+(b-a)*((foot-a)@normal/((b-a)@normal))
            row = [trim(a,b) for a,b in zip(prev,row)]
        panels.extend(strip(row,prev))
        rows.append(row)
    mouth(skin,panels,profile+[(-x,y) for x,y in reversed(profile)],1730,fog=fog)
    for patch in side_marker(rows[0],rows[1],flank,451,1535,1650):
        skin.face('amber',*patch)
    skin.paint(edge,corner,*[r[-1] for r in rows],foot)
    skin.paint(foot,*reversed(row))
    bridge(skin,foot,row[0])
    return bake(scene,'nb2Apron' if late else 'nb1Apron',skin,[*waist,corner,edge,foot])


def build(scene):
    data,*line = upper(scene)
    for late in (False,True):
        data += apron(scene,*line,late)
    scene.objects['nb2Apron'].hide_set(True)
    scene.objects['nb2Apron'].hide_render = True
    return data
