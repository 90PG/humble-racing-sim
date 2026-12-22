"""S180 Crown. Run in Blender with -- <output directory> [--athlete].
Default UZS186 Majesta C-type, --athlete selects the GRS184 Athlete G Package.

Control points are in mm, X to the right in front view, Y up, Z forward.
The four orthographic reference images stay at their original aspect ratios.
"""
import json
import math
import sys
from pathlib import Path

from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
import bpy
import numpy as np

folder = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
athlete = '--athlete' in sys.argv
code = 'GRS184' if athlete else 'UZS186'
if athlete:
    folder = folder.parent/'Toyota-Crown-Athlete-GRS184'
q = math.pi/2


# u and v locate the intersection of the two-axle midpoint and the road
# in each view. Scale in px/m. See the measurement table in ../README.md.
# Watabe car15.pdf, p. 1. Extract at 8 px/pt with watabe.py.
views = [
    ('front',(453.96-388)*8,(215.88-126)*8,101.76*8/1.795,(q,0,0),(0,2.8,0)),
    ('rear',(453.96-388)*8,(371.52-282)*8,101.76*8/1.795,(q,0,2*q),(0,-2.8,0)),
    ('side',(178.56-35)*8,(371.52-282)*8,161.76*8/2.850,(q,0,q),(-1.2,0,0)),
    ('top',(48.24-35+280.56*2300/4950)*8,(165-103)*8,280.56*8/4.950,(0,0,q),(0,0,-.04))
]


if athlete:
    views = [
        ('front',121,170,196/1.780,(q,0,0),(0,2.8,0)),
        ('rear',120,171,194/1.780,(q,0,2*q),(0,-2.8,0)),
        ('side',250.5,166,305/2.850,(q,0,q),(-1.2,0,0)),
        ('top',14+519*2225/4840,113,519/4.840,(0,0,q),(0,0,-.04))
    ]


def reference_planes(scene):
    refs = bpy.data.collections.new(code+' • S180 four-door')
    scene.collection.children.link(refs)
    for name,u,v,scale,angles,location in views:
        pic = bpy.data.images.load(str((folder if athlete else folder/'watabe')/(name+'.png')))
        w,h = pic.size
        ref = bpy.data.objects.new(name, None)
        refs.objects.link(ref)
        ref.empty_display_type = 'IMAGE'
        ref.data = pic
        ref.location = location
        ref.rotation_euler = angles
        ref.empty_image_offset = (-u/w, v/h-1)
        ref.empty_display_size = max(w,h)/scale
        ref.empty_image_depth = 'BACK'
        ref.empty_image_side = 'FRONT'
        ref.show_empty_image_perspective = False
        ref.show_empty_image_only_axis_aligned = True
        ref.hide_render = ref.hide_select = True
        ref.color[3] = .62
    return refs


def solve(fn,lo=0,hi=1000):
    a,b=fn(lo),fn(hi)
    return lo+(hi-lo)*a/(a-b)

class End:
    # Each facet is given by one surveyed point and the two slopes of the
    # plane in front/rear view. Adjacent paint and glass use its intersections.
    def __init__(self,sign,*planes):
        self.sign,self.planes=sign,planes

    def point(self,i,x,h):
        x0,y0,d,rake,lean=self.planes[i]
        return x,h,self.sign*(d+rake*(x-x0)+lean*(h-y0))

    def joint(self,i,h):
        x=solve(lambda x:self.point(i-1,x,h)[2]-self.point(i,x,h)[2])
        return self.point(i,x,h)

    def edge(self,plane,height):
        def error(z):
            h=height(z) if callable(height) else height
            return z-self.point(-1,plane(z,h),h)[2]
        z=self.sign*1600
        for i in range(3):
            z=solve(error,z,z+1)
        h=height(z) if callable(height) else height
        return plane(z,h),h,z

def intersect(a,b,c,line):
    # Plane through three points. The lamp seat has no horizontal edge.
    u,v,w = (q-p for p,q in zip(a,b))
    r,s,t = (q-p for p,q in zip(a,c))
    normal = (v*t-w*s,w*r-u*t,u*s-v*r)
    def error(h):
        return sum(n*(q-p) for n,p,q in zip(normal,a,line(h)))
    return line(500+100*error(500)/(error(500)-error(600)))


def width_datum(z):
    return 866-.037*z if athlete else 861-.043*z


def flank(z,h):
    # Full width at the belt, turning in beyond either wheel arch.
    taper = .099*max(z-1655,0)-(.032 if athlete else .076)*min(z+1655,0)
    return 897.5-taper+.061*(h-width_datum(z))


def side(z,h):
    return flank(z,h),h,z


def shoulder(z,h):
    return 897.5-(.88 if athlete else .75)*(h-width_datum(z))


def belt(z):
    y = 936-.032*z if athlete else 963-.033*z
    return shoulder(z,y),y,z


def pillar(z,h):
    x,y,z = belt(z)
    return x-(.424 if athlete else .493)*(h-y),h,z


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 165
    vertices, faces, materials = {}, [], []
    def face(group, *points, sides=(1,-1)):
        for side in sides:
            ids = []
            for x,y,z in points:
                p = tuple(round(a,3) for a in (x*side,y,z))
                if not ids or vertices.get(p) != ids[-1]:
                    ids.append(vertices.setdefault(p,len(vertices)))
            if ids[0] == ids[-1]:
                ids.pop()
            if len(ids) >= 3:
                assert len(set(ids)) == len(ids), points
                faces.append(ids)
                materials.append(group)

    def fan(group, pole, *chain):
        for a,b in zip(chain,chain[1:]):
            face(group,pole,a,b)

    def paint(*p):
        face('paint',*p)


    # Project both sets of lenses onto the surrounding sheet metal.
    # Lamp seats and bumpers sweep back independently in plan.
    if athlete:
        # Front view fixes the inner lamp corner and the change of sweep.
        # Side view fixes the depth of the outer return behind the grille.
        nose = End(1,(460,600,2140,0,-.42),(460,600,2140,-.43,-.42),
                   (660,600,2054,-.88,-.42))
        tail = End(-1,(373,750,2548,0,-.19),(373,750,2548,-.105,-.19),
                   (852,671,2240,-3.32,.02))
        A,D = belt(875),belt(-1910)
        W,M,K = side(1290,795),side(-59,855),side(-1655,918)
        P,R = nose.edge(flank,720),tail.edge(flank,920)
        front_rim = [(0,445,2225),(410,445,2225),(690,445,2104.6)]
        rear_rim = [(0,578,-2615),(373,578,-2615),(750,578,-2575.415)]
    else:
        nose = End(1,(408,620,2148,0,-.77),(408,620,2148,-.33,-.77),
                   (620,620,2078.04,-.56,-.77))
        tail = End(-1,(373,750,2583,0,-.39),(373,750,2583,-.38,-.39),
                   (785,750,2352,-1.135,-.725))
        A,D = belt(924),belt(-1825)
        W,M,K = side(1290,774),side(-59,844),side(-1655,888)
        P,R = nose.edge(flank,765),tail.edge(flank,896)
        front_rim = [(0,475,2300),(265,475,2300),(620,475,2182.85)]
        rear_bend = tail.joint(2,650)
        rear_rim = [(0,578,-2650),(373,578,-2650),(rear_bend[0],578,rear_bend[2]-28)]
    F = side(1655,width_datum(1655))

    def shelf(end,rim,height):
        # Carry the creases under each lamp through to the bumper.
        a = end.point(0,0,height)
        b = end.joint(1,height)
        c = end.joint(2,height)
        d = end.edge(flank,height)
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2],rim[1])
        corner = intersect(c,d,rim[2],lambda t:side(end.sign*1300+t*end.sign,rim[0][1]))
        if athlete and end is tail:
            # The bumper continues aft past the swept side of the lens.
            corner = side(-2300,578)
            paint(c,d,corner)
            paint(c,corner,rim[2])
        else:
            paint(c,d,corner,rim[2])
        rim.append(corner)
        return a,b,c,d

    front_low = shelf(nose,front_rim,490 if athlete else 549)
    rear_low = shelf(tail,rear_rim,625 if athlete else 650)

    def lights(tag,low,high,bottom,top,ledge,split=None):
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(tag,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            if i==2 and split is not None:
                j = hi.index(split)
                paint(high[i],*hi[:j+1])
                paint(*hi[j:],high[i+1],ledge)
            else:
                paint(high[i],*hi,high[i+1],*([ledge] if i==2 else []))
        paint(low[3],high[3],top[-1][-1],bottom[-1][-1])

    grille_top = 770 if athlete else 811
    f0,f1 = nose.point(0,0,grille_top),nose.joint(1,grille_top)
    ridge = nose.point(2,788,773) if athlete else nose.point(2,757,840)
    # The leading bevel meets both lamp seats in one plane.
    rib = (510,846,ridge[2]) if athlete else (450,871,ridge[2])
    f2 = intersect(f1,rib,ridge,lambda h:nose.joint(2,h))
    return_edge = nose.point(2,859,756) if athlete else nose.point(2,861,802)
    if athlete:
        # The bottom edge is almost level. Only the outside end kicks up.
        a,b = nose.joint(2,571),nose.joint(2,735)
        lights('head',front_low,(f0,f1,f2,P),[
            [nose.point(1,474,566),nose.point(1,545,568),a],
            [a,nose.point(2,824,585),nose.point(2,839,598)]
        ],[
            [nose.point(1,528,681),nose.point(1,564,709),b],
            [b,nose.point(2,751,766),ridge,nose.point(2,837,757),nose.point(2,846,726)]
        ],return_edge,split=ridge)
    else:
        a,b = nose.joint(2,624),nose.joint(2,782)
        lights('head',front_low,(f0,f1,f2,P),[
            [nose.point(1,436,631),nose.point(1,449,616),a],
            [a,nose.point(2,819,633),nose.point(2,826,643)]
        ],[
            [nose.point(1,463,685),nose.point(1,499,727),nose.point(1,548,760),b],
            [b,nose.point(2,680,810),nose.point(2,720,831),ridge,
             nose.point(2,789,821),nose.point(2,813,795),nose.point(2,828,754)]
        ],return_edge,split=ridge)

    if athlete:
        back = [(0,1050,-2100),(412,1050,-2100),(705,1028,-2000)]
    else:
        back = [(0,1104,-1992),(412,1104,-1992),(703,1085,-1888)]
    lid = 985 if athlete else 1054
    r0,r1 = tail.point(0,0,lid),tail.joint(1,lid)
    corner = tail.edge(shoulder,982 if athlete else 1062)
    r2 = intersect(back[1],r1,corner,lambda h:tail.joint(2,h))
    if athlete:
        # Side drawing: lower tip at (490,94), rising to (513,68).
        # The outer facet turns forward below the flat rear-facing brow.
        a,b = tail.joint(2,673),tail.joint(2,914)
        lights('tail',rear_low,(r0,r1,r2,R),[
            [tail.point(1,400,682),tail.point(1,417,672),a],
            [a,tail.point(2,852,671)]
        ],[
            [tail.point(1,408,713),tail.point(1,535,874),tail.point(1,572,904),b],
            [b,tail.point(2,794,912),tail.point(2,803,888),tail.point(2,814,821)]
        ],corner)
    else:
        a = tail.joint(2,703)
        b = tail.joint(2,solve(lambda y:tail.joint(2,y)[0]-(509+.67*(y-767))))
        lights('tail',rear_low,(r0,r1,r2,R),[
            [tail.point(1,461,703),a],
            [a,tail.point(2,757,706),tail.point(2,779,724),tail.point(2,785,749)]
        ],[
            [tail.point(1,509,767),b],
            [b,tail.point(2,615,924),tail.point(2,644,948),tail.point(2,669,957),tail.point(2,735,957),
             tail.point(2,765,945),tail.point(2,781,914),tail.point(2,785,870)]
        ],corner)

    def rear_floor(z):
        return sill-(.043 if athlete else .075)*(z+1033)

    def lower_edge(rim,rake,floor):
        def base(p):
            x,h,z = p
            d = solve(lambda t:t-z-rake*(floor(t)-h))
            return x,floor(d),d
        low = list(map(base,rim[:-1]))
        z0 = 1240 if rim[0][2]>0 else -2400
        low.append(intersect(*rim[-2:],low[-1],lambda t:side(z0+t,floor(z0+t))))
        for i in range(len(rim)-1):
            paint(rim[i],rim[i+1],low[i+1],low[i])
        return low

    recess = lower_edge(front_rim,.111,lambda z:223)
    toe = lower_edge(recess,.68,lambda z:sill)
    if athlete:
        skirt = lower_edge(rear_rim,-.19,lambda z:335)
        heel = lower_edge(skirt,-.56,rear_floor)
    else:
        heel = lower_edge(rear_rim,-.154,rear_floor)

    # A closed liner inside each opening. The axle and tyre sizes stay fixed.
    # The inner walls clear the full steering sweep, including at 40 mm drop.
    def arch(z,profile,inside):
        if athlete:
            # The door crease is higher than the original arch endpoints.
            # Climb from the crease to the arch without a downward notch.
            if z>0:
                profile[-2] = (-367,552)
            else:
                profile[1] = (362,566)
            profile = [*profile[:2],(325,597),*profile[2:-2],(-325,597),*profile[-2:]]
        lip = [side(z+dz,h) for dz,h in profile]
        j = -1 if z>0 else 0
        x,h,t = lip[j]
        seam = side(t,535-.012*t if athlete else 494-.008*t)
        step = (seam[0]-8,seam[1]-28,t)
        lip[j] = (step[0]-.105*(step[1]-sill),h,t)
        path = list(lip)
        if z>0:
            path[-1:-1] = [seam,step]
        else:
            path[1:1] = [step,seam]
        a,b = [(inside,h,t) for x,h,t in (lip[0],lip[-1])]
        crown = (185 if z>0 else 197,902 if z>0 else 962,z)
        front,back = (1,5) if z>0 else (3,7)
        if athlete:
            back += 2
        fan('trim',a,*path[:front+1],crown)
        fan('trim',b,*path[:back-1:-1],crown)
        fan('trim',crown,*path[front:back+1])
        face('trim',a,b,crown)
        return lip,[lip[0],a,b,lip[-1]],seam,step

    fw,ff,fs,ft = arch(1425,[(392,sill),(381,495),(230,663),(0,728),(-230,663),(-381,495),(-392,sill)],212)
    rw,rf,rs,rt = arch(-1425,[(392,sill),(376,512),(230,662),(0,726),
                           (-230,662),(-376,512),(-392,rear_floor(-1817))],234)
    # Long straight door skin. Share the change of plane with the first
    # edge of each arch instead of splitting the quarter diagonally.
    cut = 3 if athlete else 2
    paint(front_rim[-1],front_low[-1],P,F,*fw[cut::-1],toe[-1],recess[-1])
    paint(F,W,M,K,*rw[-cut-1:0:-1],rs,fs,*fw[-2:cut-1:-1])
    # Fold the door skin along the lower crease and tuck the sill in.
    paint(fs,rs,rt,ft)
    paint(ft,rt,rw[0],fw[-1])
    paint(K,R,rear_low[-1],rear_rim[-1],*([skirt[-1]] if athlete else []),heel[-1],*rw[:-cut-2:-1])
    # The bonnet shut line starts at the actual crown of the clear lens.
    brow = (762,891,1400) if athlete else (754,922,1400)
    # Carry the outer lamp edge back to the A-pillar alongside the shut line.
    if athlete:
        wing,shoulder_mid = (866,806,1655),(844,853,1400)
    else:
        wing,shoulder_mid = (865,832,1655),(841,886,1400)
    fan('paint',wing,return_edge,P,F,W,shoulder_mid,brow,ridge,return_edge)
    paint(brow,shoulder_mid,A)
    paint(shoulder_mid,W,A)
    paint(A,W,M)
    paint(A,M,D)
    fan('paint',D,M,K,R,corner)
    face('trim',*toe,*ff,*rf[:2],(0,sill,-1033))
    face('trim',(0,sill,-1033),*rf[1:],*heel[::-1])

    # Transverse folds roll the broad centre down to the grille. Continue
    # the same side slope across the first two panels, without a diagonal.
    rise = (0,rib[1],rib[2])
    base = (0,975,965) if athlete else (0,1012,1045)
    # Intersect the long centre plane with the side panel so the crease
    # runs outwards all the way to the screen.
    centre = intersect(rise,rib,base,lambda h:(0,h,brow[2]))
    waist = intersect(rib,ridge,brow,lambda x:(x,centre[1],brow[2]))
    ix,iz,edge = (680,925,(755,930,850)) if athlete else (530,1005,(732,967,910))
    inner = intersect(rise,rib,base,lambda h:(ix,h,iz))
    cowl = [base,inner,edge]
    paint(f0,f1,rib,rise)
    paint(f1,f2,ridge,rib)
    paint(rise,rib,waist,inner,base)
    paint(rib,ridge,brow,waist)
    fan('paint',brow,waist,inner,cowl[2],A)

    def screen(bottom,top,centre,outer):
        # A second row across the glass carries the crown out to both sides.
        fan('glass',centre,bottom[0],bottom[1],outer,top[0])
        if bottom is cowl:
            face('glass',bottom[1],bottom[2],top[1])
            face('glass',bottom[1],top[1],outer)
            face('glass',outer,top[1],top[0])
        else:
            fan('glass',outer,bottom[1],bottom[2],top[1],top[0])

    if athlete:
        wind = [(0,1354,225),pillar(163,1320)]
        screen(cowl,wind,(0,1192,609),(424,1186,557))
        peak = [(0,1441,-150),(0,1470,-520)]
    else:
        wind = [(0,1384,305),pillar(243,1350)]
        screen(cowl,wind,(0,1212,689),(424,1204,637))
        peak = [(0,1457,-65),(0,1465,-612)]

    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))
    a2 = wind[1]
    a3 = roof_edge(*wind,peak[0],peak[0][2])
    a4 = roof_edge(*peak,a3,peak[1][2])
    rear_top = (0,1365,-1360) if athlete else (0,1387,-1310)
    a5 = pillar(-1010,1388) if athlete else roof_edge(peak[1],a4,rear_top,-1010)
    lx,lz = (574,-1315) if athlete else (566,-1264)
    lintel = [rear_top,intersect(peak[1],a4,rear_top,lambda h:(lx,h,lz))]
    if athlete:
        screen(back,lintel,(0,1251,-1735),(401,1248,-1701))
        # Broad crown across the centre before the steeper cant rails.
        p0,p1,p2 = (430,1433,-150),(430,1462,-520),(430,1428,-1010)
        mid = (0,1436,-1010)
        fan('roof',p0,peak[0],wind[0],a2,a3)
        face('roof',*peak,p1,p0)
        face('roof',p0,p1,a4)
        face('roof',p0,a4,a3)
        face('roof',peak[1],mid,p2,p1)
        face('roof',p1,p2,a5)
        face('roof',p1,a5,a4)
        fan('roof',p2,mid,lintel[0],lintel[1],a5)
    else:
        screen(back,lintel,(0,1268,-1655),(401,1265,-1621))
        face('roof',wind[0],a2,a3,peak[0])
        face('roof',*peak,a4,a3)
        face('roof',peak[1],a4,a5,lintel[1],lintel[0])

    if athlete:
        w = [pillar(z,h) for z,h in [
            (780,943),(543,1093),(196,1270),(-142,1361),(-550,1375),
            (-913,1347),(-1112,1252),(-1320,1106),(-1382,1022)]]
    else:
        w = [pillar(z,h) for z,h in [
            (819,960),(568,1119),(260,1288),(-82,1373),(-612,1392),
            (-963,1352),(-1164,1260),(-1320,1128),(-1382,1034)]]
    face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
    face('frame',a3,a4,a5,w[6],w[5],w[4],w[3])
    face('frame',a5,D,w[8],w[7],w[6])
    face('frame',D,A,w[0],w[8])
    face('frame',cowl[-1],A,a2)
    fan('frame',a5,lintel[1],back[-1],D)
    def bow(z,h):
        return pillar(z,h)[0]+(21 if athlete else 12),h,z
    p,t = bow(102,1112),bow(-760,1198)
    fan('glass',p,t,w[3],w[2],w[1],w[0],w[8],t)
    fan('glass',t,*w[3:])
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])

    if athlete:
        # Short kicked-up lip integrated into the lid.
        lip = [(0,1021,r0[2]-32),(373,1021,r1[2]-32)]
        paint(back[0],back[1],lip[1],lip[0])
        paint(lip[0],lip[1],r1,r0)
        tip = (r2[0],1014,r2[2]-34)
        paint(back[1],lip[1],tip)
        paint(back[1],tip,corner)
        paint(tip,r2,corner)
        paint(lip[1],tip,r2)
        paint(lip[1],r2,r1)
    else:
        paint(back[0],back[1],r1,r0)
        paint(back[1],r1,r2,corner)

    # Door mirrors mounted just below the leading tips of the side windows.
    mirror = [(x,h,628-.44*(x-840)) for x,h in
              [(853,966),(1014,974),(1003,1093),(846,1095)]]
    cap = (921,1040,761)
    foot = (805,949,833)
    if athlete:
        mirror = [(x,h,588-.39*(x-840)) for x,h in
                  [(845,935),(1008,937),(1014,1037),(976,1067),(849,1058)]]
        cap,foot = (872,970,715),(818,924,826)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:])
    fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

    # Openings follow each bumper plane separately.
    def inset(group,project,outline,offset,sides=(1,-1)):
        face(group,*[(x,y,project(x,y)+offset) for x,y in outline],sides=sides)

    def panel(rim,rake):
        def depth(x,h):
            x = abs(x)
            for a,b in zip(rim,rim[1:]):
                if x<=b[0]:
                    return a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])+rake*(h-a[1])
            raise ValueError(x)
        return depth

    fore = panel(front_rim,.111)
    aft = panel(skirt,-.56) if athlete else panel(rear_rim,-.154)
    one = (1,)
    def grille(x,h):
        return nose.point(0,x,h)[2]

    # One plain opening, with no emblem, surround or slats.
    if athlete:
        inset('grille',grille,[(-441,731),(-428,748),(428,748),(441,731),
                              (363,546),(317,527),(0,512),(-317,527),(-363,546)],4,one)
        # The lower intake narrows at the base. A painted rib separates
        # each short side duct from the clear outer fog lamp.
        inset('grille',fore,[(-410,370),(-383,254),(-366,244),(366,244),(383,254),(410,370)],4,one)
        inset('grille',fore,[(526,283),(686,294),(686,383),(537,369)],4)
        inset('chrome',fore,[(707,274),(809,284),(835,306),(832,404),(707,386)],4)
    else:
        inset('grille',grille,[(-395,777),(-340,630),(-262,581),(0,558),
                              (262,581),(340,630),(395,777)],4,one)
        inset('grille',fore,[(-265,275),(265,275),(265,398),(-265,398)],4,one)
        inset('grille',fore,[(265,275),(451,275),(393,398),(265,398)],4)
        inset('grille',fore,[(620,277),(738,293),(767,388),(620,388)],4)
    # Keep the number plate recess and the two exhaust silhouettes plain.
    def boot(x,h):
        return tail.point(0,x,h)[2]
    if athlete:
        inset('accent',boot,[(-282,850),(-221,670),(221,670),(282,850)],-5,one)
    else:
        inset('accent',boot,[(-320,920),(-234,701),(234,701),(320,920)],-5,one)
    if athlete:
        # Recesses open at the bottom edge of the valance.
        def lip_height(x):
            return solve(lambda y:y-rear_floor(aft(x,y)))
        inset('grille',aft,[(560,lip_height(560)),(560,273),(592,319),(646,329),
                             (701,319),(733,273),(733,lip_height(733))],-6)
    else:
        inset('grille',aft,[(561+70*math.cos(i*math.pi/3),335+44*math.sin(i*math.pi/3))
                            for i in range(6)],-6)
    finish = 'eceae4' if athlete else 'bfc3c4'

    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832')
    if athlete:
        colors['chrome'] = 'edf1f5'
    mesh = bpy.data.meshes.new(code)
    if athlete:
        scale = 890/897.5
        vertices = [(x*scale,y,z) for x,y,z in vertices]
        foot = (round(foot[0]*scale,3),*foot[1:])
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,materials):
        if group!='glass' and len(poly.vertices)>3:
            # Flat plates must stay coplanar before splitting into triangles.
            points = [mesh.vertices[i].co for i in poly.vertices]
            assert max(abs((p-points[0]).dot(poly.normal)) for p in points)<.00001, (group,points)
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'
    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def surface(f):
        return kind(f) not in ('accent','grille','chrome')
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
    bm.normal_update()
    # Remove only vertices on straight edges through the centre plane.
    joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts)
             and len(e.link_faces)==2 and kind(e.link_faces[0])==kind(e.link_faces[1])
             and e.calc_face_angle()<1e-4]
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    unused = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2
              and sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    bmesh.ops.dissolve_verts(bm,verts=unused)
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bm.normal_update()
    # Fit one quadratic per pane, in its own tangent plane. Using the slope
    # of the same surface at every vertex avoids kinks in reflected lines at
    # long diagonals. Keep the actual curvature in the mesh, including at
    # the outer windscreen stations. Never mix glass with a pillar or roof.
    def pane_normals(faces):
        points = sorted({game(v) for f in faces for v in f.verts})
        normal = np.sum([np.array(f.normal)*f.calc_area() for f in faces],axis=0)
        axis = np.array([normal[0],normal[2],-normal[1]]) / np.linalg.norm(normal)
        across = np.cross([0,1,0],axis)
        across /= np.linalg.norm(across)
        basis = np.array([across,np.cross(axis,across),axis])
        u,v,h = ((points-np.mean(points,axis=0)) @ basis.T).T
        system = np.column_stack((u*u,u*v,v*v,u,v,np.ones_like(u)))
        samples = h
        if athlete and abs(axis[0])>.8:
            # The straight lower edge has only two endpoints. Sample the
            # sill beneath both doors so the fit captures vertical curvature.
            start,end = min(points,key=lambda p:p[2]),max(points,key=lambda p:p[2])
            for fraction in (.25,.5,.75):
                point = np.array(start)*(1-fraction)+np.array(end)*fraction
                x,y,z = (point-np.mean(points,axis=0)) @ basis.T
                system = np.vstack((system,[x*x,x*y,y*y,x,y,1]))
                samples = np.append(samples,z)
        a,b,c,d,e,_ = np.linalg.lstsq(system,samples,rcond=None)[0]
        assert a<0 and 4*a*c>b*b, 'inward curved glass'
        normals = np.column_stack((-(2*a*u+b*v+d),-(b*u+2*c*v+e),np.ones_like(u))) @ basis
        normals /= np.linalg.norm(normals,axis=1,keepdims=True)
        normals[abs(normals)<1e-9] = 0
        return dict(zip(points,normals))

    glass_normals = {}
    pending = {f for f in bm.faces if kind(f)=='glass'}
    while pending:
        pane = [pending.pop()]
        for f in pane:
            for edge in f.edges:
                for other in edge.link_faces:
                    if other in pending:
                        assert edge.is_convex, ('inverted glass crease',game(edge.verts[0]))
                        pending.remove(other)
                        pane.append(other)
        glass_normals.update(pane_normals(pane))

    triangles = {}
    for f in bm.faces:
        group = kind(f)
        if not surface(f) and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        tri = [game(v) for v in f.verts]
        triangles.setdefault(group,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate face',group,tri)
        if group in ('head','tail','mirror'):
            assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
        if group=='roof':
            assert f.normal.z>0, ('folded roof',tri)
        if group=='frame':
            assert f.normal.z>0, ('folded window frame',tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])

    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            base = f if kind(f)=='trim' else g
            assert {kind(f),kind(g)}=={'trim','frame'} and any(
                tuple(map(abs,game(v)))==foot for v in base.verts), (
                'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            contacts.add(base.calc_center_median().x>0)
    assert len(contacts)==2, 'detached mirror'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert 450<=len(bm.faces)<=550, code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==(890 if athlete else 897.5)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    # Blender stores custom normals per face corner, including at the shared
    # glass/frame seam. Zero leaves Blender's flat normal on the other parts.
    corner_normals = [(0,0,0)] * len(mesh.loops)
    for poly in mesh.polygons:
        if poly.material_index == mesh.materials.find('glass'):
            for i in poly.loop_indices:
                point = game(mesh.vertices[mesh.loops[i].vertex_index])
                x,y,z = glass_normals[point]
                corner_normals[i] = (x,-z,y)
    mesh.normals_split_custom_set(corner_normals)
    low = [min(v.co[axis] for v in mesh.vertices) for axis in range(3)]
    high = [max(v.co[axis] for v in mesh.vertices) for axis in range(3)]

    assert abs(high[0]-low[0]-2.028*(scale if athlete else 1))<1e-6
    assert abs(high[1]-low[1]-(4.840 if athlete else 4.950))<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-(1.470 if athlete else 1.465))<1e-6
    obj = bpy.data.objects.new('Toyota Crown Athlete G • JDM' if athlete else 'Toyota Crown Majesta C-type • JDM',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2850
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.77)
            view.region_3d.view_distance = 6
            view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    # Keep the scene portable when it is moved from the export folder into docs/.
    for ref in refs.objects:
        path = ('//../' if athlete else '//../watabe/')+ref.name+'.png'
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)

    (out/'draft.json').write_text(json.dumps(triangles))
    outline = [A,cowl[-1],a2,a3,a4,a5,lintel[1],back[-1],D]
    return triangles,glass_normals,outline,w


groups,normals,outline,window = build()


def export():
    def number(v):
        return str(int(v)) if v==int(v) else str(v)

    def array(values,stride):
        rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'

    def profile(points):
        return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))

    coords = {}
    lines = []
    for tag,faces in groups.items():
        indices = [coords.setdefault(p,len(coords)) for tri in faces for p in tri]
        lines.append('  '+tag+':'+array(indices,24))
    lines.insert(0,'  xyz:'+array([v for p in coords for v in p],15))
    rows = [f'{coords[p]}:'+json.dumps(normals[p].round(6).tolist(),separators=(',',':'))
            for p in coords if p in normals]
    lines.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
    prefix = code.lower()
    title = 'Crown Athlete G Package，2005 年' if athlete else 'Crown Majesta C-type，2004 年'
    (out/(prefix+'-mesh.mjs')).write_text(
        '// 日规 '+title+'。由 reference/blueprints/Toyota-Crown-Majesta-S180/docs/model.py 导出。\n'
        '// 车头 +Z，顶点以毫米计，前后轴 Z = ±1425。车顶和侧窗轮廓以米计。\n'
        'export const '+prefix+'Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const '+prefix+'Roofline='+profile(outline)+';\n'
        'export const '+prefix+'SideGlass='+profile(window)+';\n')


export()
