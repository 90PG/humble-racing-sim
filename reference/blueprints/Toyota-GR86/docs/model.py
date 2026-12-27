"""Build the two Japanese 86 coupes in Blender. Run with -- <outdir> gr86|gt86.

Millimetres, +X to the right in front view, +Y up, +Z forwards.
Each generation has its own four orthographic references and lamp planes.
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


output,car = sys.argv[sys.argv.index('--')+1:]
assert car in ('gr86','gt86')
gt = car=='gt86'
code = 'ZN6' if gt else 'ZN8'
label = '86 GT Limited 2012.04' if gt else 'GR86 RZ 2021.10'
folder = Path(__file__).resolve().parents[2]/('Toyota-'+car.upper())
out = Path(output).resolve()/car
out.mkdir(parents=True,exist_ok=True)
axle = 1285 if gt else 1287.5
length = 4240 if gt else 4265
height = 1300 if gt else 1310
front, rear = (2130,2110) if gt else (2152.5,2112.5)
q = math.pi/2
# (u,v) is the axle midpoint on the ground. Scale each complete image
# uniformly in px/m. The plan origin comes from the side overhangs.
views = [
    ('front',205.5,281,356/1.775,(q,0,0),(0,2.5,0)),
    ('rear',209.8,281,356/1.775,(q,0,2*q),(0,-2.5,0)),
    ('side',437.7,277.8,515.8/2.570,(q,0,q),(-1.2,0,0)),
    ('top',24.6+210.1*front/length,58.6,210.1/4.240,(0,0,q),(0,0,-.05))
] if gt else [
    ('front',86.6,116.5,131/1.775,(q,0,0),(0,2.5,0)),
    ('rear',85.5,117.5,131/1.775,(q,0,2*q),(0,-2.5,0)),
    ('side',174.7,116.5,190/2.575,(q,0,q),(-1.2,0,0)),
    ('top',15.7+315.8*front/length,85.2,315.8/4.265,(0,0,q),(0,0,-.05))
]


def reference_planes(scene):
    refs = bpy.data.collections.new('ZN6 • Outlines 29192 + 31840 (plan without wing)' if gt else 'ZN8 • The-Blueprints 23272 • RZ')
    scene.collection.children.link(refs)
    for name,u,v,scale,angles,location in views:
        if not (folder/(name+".png")).is_file():
            print("Missing reference plane:",name)
            continue
        pic = bpy.data.images.load(str(folder/(name+'.png')))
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
    # Intersect a line with the plane through three points.
    u,v,w = (q-p for p,q in zip(a,b))
    r,s,t = (q-p for p,q in zip(a,c))
    normal = (v*t-w*s,w*r-u*t,u*s-v*r)
    def error(h):
        return sum(n*(q-p) for n,p,q in zip(normal,a,line(h)))
    return line(solve(error,500,600))


# Datum through the widest points of the two arches. Only the lower
# skin uses this plane across the wheelbase.
def crease(z):
    return (809-.021*z) if gt else (795-.036*z)


def flank(z,h):
    taper = (.010 if gt else .063)*max(z-axle,0)-(.043 if gt else .076)*min(z+axle,0)
    return 887.5-taper+.083*(h-crease(z))


def shoulder(z,h):
    return 887.5-.687*(h-crease(z))


def pillar(z,h):
    return 600-.008*(z-82)-.625*(h-1190),h,z


def side(z,h):
    return flank(z,h),h,z


def crease_edge(z):
    return solve(lambda h:flank(z,h)-shoulder(z,h))


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 157 if gt else 153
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

    # Three intersecting planes per lamp seat. The two changes in rake
    # and the sweep of the lower bumper are independent in plan.
    if gt:
        # ZN6. Cross the end and side strokes at the same height.
        # In particular the outside of the lens turns back faster than
        # its leading edge, and the bumper has a separate sweep below it.
        # Keep the outer seat fixed and hinge the inner plane about
        # their common edge. The bonnet centre meets it at x = 305.
        lean = -.56-.36*.336/.555
        nose = End(1,(305,580,2079,0,lean),(560,580,1926,-.60,lean),
                   (560,580,1926,-.795,-.896))
        tail = End(-1,(320,770,2005.86,0,-.07),(700,770,1893,-.297,-.07),
                   (700,770,1893,-2.43862,-.22))
        front_rim = [(0,535,front),(305,535,front)]
        rear_rim = [(0,584,-rear),(390,584,-rear),(647,584,-2006)]
    else:
        nose = End(1,(334,566,2051,0,-1.10),(334,566,2051,-.337,-1.10),
                   (631,566,1950.911,-1.23,-1.10))
        tail = End(-1,(314,795,2014,0,-.105),(314,795,2014,-.254,-.105),
                   (615,795,1937.546,-1.83,-.105))
        front_rim = [(0,529,front),(430,529,front),(621,529,2019),(748,529,1868)]
        rear_rim = [(0,623,-rear),(368,623,-rear),(634,623,-2004)]

    def waist(z):
        return 647+.025*z if gt else 646+.012*z

    def door_top(z):
        lean = .354 if gt else .370
        h = solve(lambda h:flank(z,h)-lean*(h-waist(z))-pillar(z,h)[0])
        return pillar(z,h)

    start,stop = (727,-465) if gt else (777,-627)
    V,W = side(start,waist(start)),side(stop,waist(stop))
    A,B = door_top(756 if gt else 677),door_top(-690 if gt else -785)
    D = pillar(-1475,968) if gt else pillar(-1415,970)
    F,K = side(axle,crease(axle)),side(-axle,crease(-axle))
    P = nose.edge(flank,crease_edge)
    R = tail.edge(flank,792 if gt else 823)

    def shelf(end,rim,height,outer):
        a = end.point(0,0,height)
        if gt and end == nose:
            # The crease descends towards the arch. The centre, lamp
            # return and flank meet at shared edges, without a shelf.
            b = end.joint(1,height)
            c = end.joint(2,554)
            d = end.edge(flank,outer)
            corner = intersect(b,c,rim[1],lambda z:(489,530,z))
            rim.extend([corner,d])
            paint(a,b,rim[1],rim[0])
            paint(b,c,corner,rim[1])
            paint(c,d,corner)
            return a,b,c,d
        b = intersect(a,*rim[:2],lambda h:end.joint(1,h))
        c = intersect(b,*rim[1:3],lambda h:end.joint(2,h))
        d = end.edge(flank,outer)
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2],rim[1])
        if end==tail:
            rim.append(side(-1815 if gt else -1772,rim[0][1]))
            paint(c,d,rim[-1])
        else:
            corner = intersect(c,d,rim[3],lambda t:side(1760+t,rim[0][1]))
            paint(c,d,corner,rim[3])
            rim.append(corner)
        paint(c,rim[2],rim[3])
        return a,b,c,d


    def lights(tag,low,high,bottom,top,ledge=None):
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(tag,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1],*([ledge] if i==2 and ledge else []))
        assert top[-1][-1]==bottom[-1][-1]
        paint(low[3],high[3],top[-1][-1])


    front_low = shelf(nose,front_rim,567 if gt else 560,519 if gt else 550)
    rear_low = shelf(tail,rear_rim,628 if gt else 678,632 if gt else 698)

    # The early 86 has an extended triangular headlamp; the GR lens
    # starts further out and sweeps upwards over the front corner.
    fh = 622 if gt else 603
    f0,f1 = nose.point(0,0,fh),nose.joint(1,fh)
    if gt:
        a,b = nose.joint(2,591),nose.joint(2,665)
        tip = nose.point(2,772,684)
        bottom = [[nose.point(1,389,566),a],
                  [a,nose.point(2,692,559),nose.point(2,741,572),
                   nose.point(2,771,616),tip]]
        top = [[nose.point(1,428,611),b],
               [b,nose.point(2,742,728),tip]]
    else:
        a,b = nose.joint(2,593),nose.joint(2,726)
        tip = nose.point(2,773,763)
        bottom = [[nose.point(1,445,581),a],
                  [a,nose.point(2,707,607),nose.point(2,752,635),nose.point(2,772,687),tip]]
        top = [[nose.point(1,457,635),nose.point(1,528,681),b],
               [b,nose.point(2,732,766),tip]]
    ridge = P if gt else nose.edge(shoulder,785)
    f2 = b if gt else nose.joint(2,751)
    lights('head',front_low,(f0,f1,f2,P),bottom,top,ridge if not gt else None)

    # The tail lens reaches the outer wing but leaves the short deck
    # above it. The highest crease is the lip on the ZN8.
    rh = 956 if gt else 952
    r0,r1 = tail.point(0,0,rh),tail.joint(1,rh)
    r2 = tail.joint(2,921 if gt else 942)
    corner = tail.point(2,749,948) if gt else tail.point(2,738,947)
    if gt:
        # Keep the low point under the round reflector inboard of the
        # turn. The far lens must still be visible from a rear quarter.
        a,b = tail.joint(2,727),tail.joint(2,876)
        tip = tail.point(2,758,868)
        bottom = [[tail.point(1,465,773),tail.point(1,593,760),tail.point(1,682,715),a],
                  [a,tail.point(2,744,741),tail.point(2,764,794),tip]]
        top = [[tail.point(1,438,866),b],[b,tip]]
    else:
        a,b = tail.joint(2,748),tail.joint(2,896)
        tip = tail.point(2,764,877)
        bottom = [[tail.point(1,391,722),a],
                  [a,tail.point(2,702,768),tail.point(2,744,802),tip]]
        top = [[tail.point(1,456,880),b],
               [b,tail.point(2,743,890),tip]]
    lights('tail',rear_low,(r0,r1,r2,R),bottom,top,corner)

    def rear_floor(z):
        return sill-.061*(z+axle-374)
    def lower_edge(rim,rake,floor):
        def base(p):
            x,h,z = p
            d = solve(lambda t:t-z-rake*(floor(t)-h))
            return x,floor(d),d
        low = list(map(base,rim[:-1]))
        z0 = 1700 if rim[0][2]>0 else -1900
        low.append(intersect(*rim[-2:],low[-1],lambda t:side(z0+t,floor(z0+t))))
        if rim is rear_rim:
            return low  # Split the rear panels around the exhausts below.
        for i in range(len(rim)-1):
            paint(rim[i],rim[i+1],low[i+1],low[i])
        return low


    # Front air dam and rising rear floor. The full wheel envelope, not
    # the paint silhouette, determines where the liners must turn in.
    rear_rake = -.050 if gt else -.126
    if gt:
        # The black pocket sweeps back around the bumper independently
        # of its upper edge. Surround the white fog lamp with trim and
        # leave room above it for the separate clear indicator lens.
        fog_base = (573,255,2015)
        # The upper surround and the pocket occupy one plane. Derive
        # its slopes from the bumper crease to avoid radial highlights.
        normal = np.cross(np.subtract(front_rim[2],fog_base),
                          np.subtract(front_rim[3],fog_base))
        fog = End(1,(*fog_base,-normal[0]/normal[2],-normal[1]/normal[2]))
        def fog_point(x,h):
            return fog.point(0,x,h)
        b,t,u = [fog_point(*p) for p in [(747,260),(804,468),(728,445)]]
        bulb = [fog_point(713+29*math.cos(i*math.pi/4),320+44*math.sin(i*math.pi/4))
                for i in range(8)]
        face('head',*bulb)
        face('trim',fog_base,b,bulb[0],*bulb[:3:-1])
        face('trim',fog_base,*bulb[4::-1],b,t,u)

        # Set the lower lip from plan independently of the swept
        # headlamp planes. Turn the intake back at the bumper corner.
        recess = [(0,204,2116),(420,204,2116),(756,204,1934),side(1825,305)]
        outer,lower = (484,305,2016),(414,243,2075)
        centre = (305,445,2088)
        upper = (372,445,2055)
        paint(*front_rim[:2],centre,(0,*centre[1:]))
        paint(recess[0],recess[1],lower,(0,*lower[1:]))
        face('trim',(0,*centre[1:]),centre,lower,(0,*lower[1:]))
        face('trim',centre,upper,lower)
        face('trim',upper,outer,lower)
        # Wrap the painted cheek past the widest point of the opening.
        # Keep the far edge of the intake inside the body in quarter views.
        cheek = (526,305,2040)
        brow = (399,461,2072)
        paint(front_rim[1],centre,brow)
        paint(centre,upper,brow)
        paint(front_rim[1],brow,front_rim[2])
        paint(brow,upper,outer)
        paint(brow,outer,cheek)
        paint(front_rim[2],brow,cheek)
        paint(front_rim[2],cheek,fog_base)
        paint(cheek,outer,lower)
        paint(cheek,lower,recess[1])
        fan('paint',fog_base,cheek,*recess[1:3],b)
        paint(front_rim[2],fog_base,u,t,front_rim[3])
        fan('paint',t,front_rim[3],recess[3],b)
        paint(b,recess[2],recess[3])
        toe = [side(axle+374,sill)]
        paint(recess[0],recess[1],toe[-1],(0,sill,axle+374))
        fan('paint',toe[-1],*recess[1:])
    else:
        recess = lower_edge(front_rim,.166,lambda z:250)
        toe = lower_edge(recess,-.30,lambda z:sill)
    heel = lower_edge(rear_rim,rear_rake,rear_floor)

    def arch(z):
        ahead = z>0
        base = sill if ahead else rear_floor(z-374)
        # Keep distinct changes of slope around the opening, sharing the
        # lip with the liner at every station.
        arc = [(365,492),(273,620),(144,688)] if ahead else [
               (365,479),(273,609),(144,682)]
        profile = [(374,sill),*arc,(0,708 if ahead else 702),
                   *((-dz,h) for dz,h in reversed(arc)),(-374,base)]
        lip = [side(z+dz,h) for dz,h in profile]
        # The two inboard walls meet at the centreline on the floor.
        # Above it, they block the line of sight through the opposite arch.
        a,b = [(0,h,t) for x,h,t in (lip[0],lip[-1])]
        if gt:
            # Share the central floor vertex across both wheel wells.
            if ahead:
                b = (0,sill,0)
            else:
                a = (0,sill,0)
        crown = (125 if ahead else 172,785 if ahead else 892,z)
        fan('trim',a,*lip[:2],crown)
        fan('trim',b,*lip[:-3:-1],crown)
        fan('trim',crown,*lip[1:-1])
        face('trim',a,b,crown)
        return lip,[lip[0],a,b,lip[-1]]

    fw,ff = arch(axle)
    rw,rf = arch(-axle)
    mid = len(fw)//2
    paint(front_rim[-1],front_low[-1],P,F,*fw[mid::-1],toe[-1],recess[-1])
    # The shallow door fold dies out ahead of the rear wheel. Dip
    # below the handle, then lift and flare independently over the tyre.
    # The upper row rolls inward to the foot of the C-pillar.
    dip = side(-786,590) if gt else side(-828,593)
    peak = intersect(K,R,corner,lambda x:(x,901 if gt else 918,-1218 if gt else -axle))
    paint(F,V,W,dip,K,*rw[mid::-1],*fw[:mid-1:-1])
    paint(K,R,rear_low[-1],rear_rim[-1],heel[-1],*rw[:mid-1:-1])
    fan('paint',F,P,ridge,A,V)
    paint(A,V,W,B)
    paint(B,W,dip)
    paint(B,dip,K)
    paint(B,K,peak)
    paint(peak,K,R,corner)
    fan('paint',peak,corner,D,B)
    if not gt:
        face('trim',*toe,*ff[:2])
    face('trim',*ff[2:],*rf[:2])
    face('trim',*rf[2:],*heel[::-1])

    # Low boxer bonnet with raised wings. At the inner longitudinal
    # fold the cowl and the bonnet plateau occupy the very same plane.
    cowl_y,cowl_z = (872,879) if gt else (865,970)
    rise = (0,786 if gt else 757,1530 if gt else 1520)
    rib = (438 if gt else 422,*rise[1:])
    curvature = (cowl_y-rise[1])/(rise[2]-cowl_z)
    cowl = [(0,cowl_y,cowl_z),(403,cowl_y+42*curvature,cowl_z-42),
            (732,878,730) if gt else (731,883,735)]
    paint(f0,f1,rib,rise)
    paint(f1,f2,rib)
    paint(f2,ridge,rib)
    paint(rib,rise,cowl[0],cowl[1])
    paint(rib,ridge,cowl[1])
    paint(ridge,*cowl[2:0:-1])
    paint(cowl[-1],ridge,A)

    # The side glass curves between the two pillars. No intermediate
    # front-door divider. The roof is built from three flat planes.
    back = ([(0,1019,-1664),(391,1014,-1628),(598,1005,-1560)] if gt else
            [(0,1005,-1640),(392,1004,-1601),(587,989,-1502)])
    wind = [(0,1238,147),pillar(82,1190)] if gt else [(0,1231,170),pillar(79,1188)]
    def screen(bottom,top,centre):
        if gt:
            fan('glass',centre,*bottom,top[1],top[0])
        else:
            fan('glass',centre,*bottom[:2],top[1],top[0])
            face('glass',bottom[1],bottom[2],top[1])


    if gt:
        screen(cowl,wind,(0,1087,517))
        peak = [(0,1287,-185),(0,1300,-515)]
    else:
        screen(cowl,wind,(0,1086,575))
        peak = [(0,1275,-188),(0,1280,-504)]

    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))

    a2 = wind[1]
    a3 = roof_edge(*wind,peak[0],peak[0][2])
    a4 = roof_edge(*peak,a3,peak[1][2])
    rear_top = (0,1239,-921) if gt else (0,1230,-921)
    lintel = [rear_top,roof_edge(peak[1],a4,rear_top,-879)]
    screen(back,lintel,(0,1156,-1300) if gt else (0,1139,-1280))
    face('roof',wind[0],a2,a3,peak[0])
    face('roof',*peak,a4,a3)
    if gt:
        face('roof',peak[1],a4,lintel[1],lintel[0])
    else:
        # RZ's 1310 mm overall height includes the aerial above its 1280 mm roof.
        def finpoint(x,z):
            return intersect(peak[1],a4,rear_top,lambda h:(x,h,z))
        fin = [finpoint(0,-663),finpoint(33,-852),finpoint(0,-852)]
        face('roof',peak[1],a4,lintel[1],lintel[0],fin[2],fin[1],fin[0])
        fan('roof',(0,height,-827),*fin)

    opening = ([(542,843),(96,1129),(-115,1191),(-488,1207),
                (-760,1165),(-995,1059),(-646,921)]
               if gt else
               [(504,867),(71,1123),(-108,1188),(-382,1199),
                (-733,1166),(-1021,1051),(-874,951),(-655,914)])
    w = [pillar(z,h) for z,h in opening]
    face('frame',A,a2,a3,w[2],w[1],w[0])
    face('frame',a3,a4,lintel[1],w[4],w[3],w[2])
    face('frame',lintel[1],D,B,A,w[0],*w[:3:-1])
    face('frame',cowl[-1],A,a2)
    face('frame',D,lintel[1],back[-1])
    bow = (pillar(-293,1057)[0]+13,1057,-293)
    fan('glass',bow,*w,w[0])

    paint(back[1],corner,back[2])
    paint(D,corner,back[2])

    if gt:
        # The boot lid is continuous even with the GT Limited wing removed.
        root,seat = (0,980,-1808),(530,980,-1808)
        paint(back[0],back[1],seat)
        paint(back[0],seat,root)
        fan('paint',seat,back[1],corner,r2,r1)
        paint(root,seat,r1,r0)

        # Independent closed section. The thin leading edge sits on the
        # lid seam. Leave a sub-millimetre gap to keep the meshes disjoint.
        base = (530,980.1,-1808)
        under = (530,970,-1965)
        tip,outer = (699,983,-1718),(679,983,-1867)
        fin1,fin2 = (529,1015,-1965),(566,1015,-1965)
        face('wing',base,under,(0,970,-1965),(0,980.1,-1808))
        face('wing',under,fin2,fin1,(0,1015,-1965),(0,970,-1965))
        face('wing',base,fin1,(0,1015,-1965),(0,980.1,-1808))
        fan('wing',outer,base,under,fin2,tip,base)
        face('wing',tip,fin2,base)
        fan('wing',(550,1036,-1935),base,fin1,fin2,base)
    else:
        # Short upswept lip, with a return into the black tail garnish.
        lip0,lip1,lip2 = (0,1000,-2028),(314,1000,-2028),(573,986,-1946)
        paint(r0,r1,lip1,lip0)
        paint(r1,r2,lip2)
        paint(r1,lip2,lip1)
        paint(r2,corner,lip2)
        paint(back[0],back[1],lip0)
        fan('paint',back[1],lip0,lip1,lip2,corner)

    # Mirror stems meet the painted door just below the continuous pane.
    mirror_z = 338 if gt else 349
    mirror = [(x,h,mirror_z-.52*(x-824)) for x,h in
              [(860,871),(1001,895),(988,995),(865,1003)]]
    cap = (936,961,mirror_z+86)
    foot = (822 if gt else 818,786 if gt else 815,mirror_z+64)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:])
    fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)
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


    aft = panel(rear_rim,rear_rake)
    one = (1,)
    if gt:
        inset('metal',lambda x,h:fog_point(x,h)[2],[(676,386),(766,379),(795,455)],4)
        # Separate V-shaped reverse light housing centred between the exhausts.
        inset('metal',aft,[(-184,312),(-176,357),(176,357),(184,312),(0,272)],-7,one)
        inset('accent',aft,[(-72,347),(72,347),(0,290)],-10.5,one)
        plate = lambda x,h:tail.point(0,x,h)[2]
        inset('accent',plate,[(-237,692),(237,692),(237,858),(-237,858)],-5,one)
    else:
        fore = panel(front_rim,(front-recess[0][2])/(front_rim[0][1]-recess[0][1]))
        inset('grille',fore,[(-430,251),(430,251),(430,489),(-430,489)],4,one)
        inset('grille',fore,[(430,251),(506,258),(483,451),(430,489)],4)
        # L-shaped bumper ducts and the tall outlet behind the arch.
        inset('grille',fore,[(545,466),(621,457),(621,494)],4)
        inset('grille',fore,[(621,457),(690,442),(748,322),(748,495),(621,494)],4)
        inset('grille',fore,[(748,322),(769,250),(779,250),(793,466),(748,495)],4)
        vent = [(704,267),(903,542),(870,644),(849,550)]
        inset('accent',aft,[(-212,430),(212,430),(241,572),(-241,572)],-4,one)
        inset('accent',lambda x,h:tail.point(0,x,h)[2],[(-314,889),(314,889),(314,920),(-314,920)],-4,one)
        inset('accent',lambda x,h:tail.point(1,x,h)[2],[(314,889),(443,889),(466,920),(314,920)],-4)

        face('accent',*[(flank(z,h)+4,h,z) for z,h in vent])

    # Lower valance and two outboard exhausts.
    knee = rear_rim[1][0]
    centre,base = (496,241) if gt else (394,244)
    def panel_point(x,h):
        return x,h,aft(x,h)

    # Share the crease and bottom edge with the painted bumper. Drop the
    # outer corners slightly to leave trim below both circular openings.
    inner = panel_point(knee,233)
    outer = panel_point(641 if gt else 632,233)
    top = panel_point(knee,centre)
    valance_top = [panel_point(499,492)] if gt else [panel_point(539,464),panel_point(457,465)]
    paint(*rear_rim[:2],top,panel_point(0,centre))
    paint(*heel[:2],inner,panel_point(0,base))
    face('trim',panel_point(0,base),inner,top,panel_point(0,centre))
    paint(*rear_rim[2:],*heel[:1:-1])
    paint(*rear_rim[1:3],heel[2],outer,*valance_top,top)
    paint(*heel[1:3],outer,inner)

    cx,cy = (458,300) if gt else (457,300)
    def ring(radius,depth):
        points = []
        for i in range(10):
            angle = i*math.pi/5
            x,h = cx+radius*math.cos(angle),cy+radius*math.sin(angle)
            points.append((x,h,depth(x,h)))
        return points

    opening = ring(65,aft)
    face('trim',inner,*opening[5:],opening[0],outer)
    face('trim',inner,top,*reversed(valance_top),outer,*opening[:6])
    # The socket narrows into the sleeve. Keep the lip perpendicular to
    # the car axis even where the bumper sweeps forward around the corner.
    pipe_root = ring(54,lambda x,h:-1980)
    lip = ring(54,lambda x,h:-rear)
    bore = ring(47,lambda x,h:-rear+4)
    for i in range(10):
        j = (i+1)%10
        fan('trim',opening[i],opening[j],pipe_root[j],pipe_root[i])
        face('sleeve',pipe_root[i],pipe_root[j],lip[j],lip[i])
        face('sleeve',lip[i],lip[j],bore[j],bore[i])
    face('bore',*bore)
    finish = 'e66e24' if gt else 'ca242b'
    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish if gt else '222931',
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
    exhaust_materials = dict(sleeve="metal",bore="grille")
    colors.update({tag:colors[group] for tag,group in exhaust_materials.items()})
    if gt:
        colors['wing'] = finish
    mesh = bpy.data.meshes.new(code+' • '+label)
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
        return kind(f) not in ('accent','grille','metal')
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
        a,b,c,d,e,_ = np.linalg.lstsq(system,h,rcond=None)[0]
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
        if not surface(f):
            c = f.calc_center_median()
            side_vent = abs(c.y)<1.2
            if (f.normal.x*c.x if side_vent else f.normal.y*c.y)<0:
                f.normal_flip()
        tri = [game(v) for v in f.verts]
        triangles.setdefault(exhaust_materials.get(group,group),[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate face',group,tri)
        if group in ('head','tail','mirror'):
            assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
        if group=='roof' and not any(v.co.z>1.30 for v in f.verts):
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
            assert 'trim' in (kind(f),kind(g)) and {kind(f),kind(g)} & {'paint','frame'} and any(
                tuple(map(abs,game(v)))==foot for v in base.verts), (
                'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            contacts.add(base.calc_center_median().x>0)
    assert len(contacts)==2, 'detached mirror'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert len(bm.faces)<=(668 if gt else 658), code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==887.5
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

    assert abs(high[0]-low[0]-2.002)<1e-6
    assert abs(high[1]-low[1]-length/1000)<1e-6, (low,high)
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-height/1000)<1e-6
    obj = bpy.data.objects.new('Toyota '+label,mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2*axle
    bpy.context.view_layer.objects.active = obj
    if gt:
        # Separate the same faces that the renderer mounts on demand.
        obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='DESELECT')
        bpy.ops.object.mode_set(mode='OBJECT')
        for poly in mesh.polygons:
            poly.select = poly.material_index == mesh.materials.find('wing')
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.separate(type='SELECTED')
        bpy.ops.object.mode_set(mode='OBJECT')
        spoiler, = [ob for ob in scene.objects if ob.type=='MESH' and ob!=obj]
        spoiler.name = 'ZN6 • Removable factory spoiler'
        spoiler['triangles'] = len(spoiler.data.polygons)
        obj['triangles'] = len(obj.data.polygons)
        assert spoiler['triangles']==len(triangles['wing'])
        spoiler.select_set(False)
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
        path = '//../'+ref.name+'.png'
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)

    (out/'draft.json').write_text(json.dumps(triangles))
    outline = [A,cowl[-1],a2,a3,a4,lintel[1],back[-1],D,B]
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
    (out/(car+'-mesh.mjs')).write_text(
        '// 日规 Toyota '+label+'。由 reference/blueprints/Toyota-GR86/docs/model.py 导出。\n'
        '// 顶点单位 mm，车头 +Z，前后轴 Z = ±'+str(axle)+'。车顶和侧窗轮廓单位 m。\n'
        'export const '+car+'Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const '+car+'Roofline='+profile(outline)+';\n'
        'export const '+car+'SideGlass='+profile(window)+';\n')


export()
