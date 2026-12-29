"""VA Blender export: model.py -- <export directory> [--plan-only | --spec-sheets]

Subaru VA (2014 Japan). One surveyed shell, two deck treatments.
Controls are in mm (right on the front drawing, up from road, forward).
See README for the scale checks and measurements.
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
q = math.pi/2


def drawings(sti):
    root = folder if sti else folder.with_name('Subaru-WRX-VA')
    # Wheel crosses and dimension extension lines in PDF points.
    # Each view gets a single uniform scale and its own ground origin.
    if '--spec-sheets' in sys.argv:
        if sti:
            front = (862.5275-820,529.424-470,58.161)
            rear = None  # Type S 25360 rear is a raster crop.
            side = (995.1555-914,529.677-470,86.393)
        else:
            front = (158.948-111,785.158-718,60.498)
            rear = (259.565-221,785.304-718,60.498)
            side = (405.416-318,785.304-718,89.410)
    elif sti:
        front = (231.535-185,626.317-574,54.652)
        rear = (322.849-287,626.317-574,54.652)
        side = (454.8965-375,626.317-574,80.769)
    else:
        front = (183.418-137,750.997-699,54.768)
        rear = (274.658-239,751.129-699,54.768)
        side = (406.5415-327,751.129-699,80.941)

    def pixels(view,metres):
        u,v,span = view
        return u*12,v*12,span*12/metres

    return root, [
        ('front',*pixels(front,1.795),(q,0,0),(0,2.5,0)),
        ('rear',*(pixels(rear,1.795) if rear else (185.5,298,309/1.795)),(q,0,2*q),(0,-2.5,0)),
        ('side',*pixels(side,2.650),(q,0,q),(-1.2,0,0)),
        ('top',29+789*2275/4595,193.5,789/4.595,(0,0,q),(0,0,-.04))
    ]


def image_path(view):
    return ('auxiliary/spec-' if '--spec-sheets' in sys.argv and view!='top' else '')+view+'.png'


def reference_planes(sti,scene):
    root,views = drawings(sti)
    name = 'Subaru Japan • 2014.08 • ' + ('Type S p.32' if sti else 'GT-S p.48 • plan from Type S')
    if '--spec-sheets' in sys.argv:
        name = 'STI • INT p.27 + Type S 25360' if sti else 'GT-S • 2014.08 spec + Type S plan'
    if '--plan-only' in sys.argv:
        # Never substitute the perspective US brochure for the JDM elevations.
        views = [view for view in views if view[0]=='top']
        name = 'Type S 25360 • plan only • ' + ('VAB' if sti else 'VAG')
    refs = bpy.data.collections.new(name)
    scene.collection.children.link(refs)
    for name,u,v,scale,angles,location in views:
        pic = bpy.data.images.load(str(root/image_path(name)))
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

# Surveyed planes. Narrow the rear quarter only beyond the rear axle.
# The front wing keeps the full width over the crown of the arch.
def crease(z):
    return 897-.044*z


def width(z):
    return 897.5-.002*(z+1325)+.031*min(0,z+1325)-.036*max(0,z-1535)


def flank(z,h):
    return width(z)+.055*(h-crease(z))


def side(z,h):
    return flank(z,h),h,z


def shoulder(z,h):
    return 897.5-.002*(z+1325)-1.47*(h-crease(z))


def pillar(z,h):
    return 805-.5*(h-933)-.01*z,h,z


def belt(z):
    return pillar(z,solve(lambda h:shoulder(z,h)-pillar(z,h)[0]))


def crease_edge(z):
    return solve(lambda h:flank(z,h)-shoulder(z,h))


def build(sti):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(sti,scene)
    code = 'VAB' if sti else 'VAG'
    cameras = {v[0]:v[1:4] for v in drawings(sti)[1]}
    (out/(code+'-views.json')).write_text(json.dumps(cameras))
    (out/(code+'-images.json')).write_text(json.dumps({k:image_path(k) for k in cameras}))
    sill = 190
    # Build both halves from identical edges. All dimensions refer to exterior
    # surfaces, including the front and rear lights, which replace the sheet metal.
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

    def band(group, a, b):
        assert len(a)==len(b)
        for i in range(1,len(a)):
            fan(group,a[i-1],a[i],b[i],b[i-1])

    def paint(*p):
        face('paint',*p)


    A,D = belt(895),belt(-1500)
    F,K = side(1535,crease(1535)),side(-1325,crease(-1325))
    # The centre above the grille is nearly upright. Only the lamp seats
    # rake back steeply, meeting the bonnet farther aft at each corner.
    nose = End(1,(0,533,2245,0,-.103),(650,670,2031,-.71,-.48),(696,750,1974.86,-1.94,-.52))
    tail = End(-1,(0,800,2218,0,-.118),(466,800,2218,-.382,-.118),(686,900,2122.16,-2.88,-.41))
    P = nose.edge(flank,crease_edge)

    corner_front = nose.edge(flank,560)
    rear_rim = [(0,611,-2320),(360,611,-2320),(671,611,-2220),(796,611,-2140)]

    lamp_plane = (740,994,-1797)
    foot = (777,826,-2010)
    def seam(h):
        return intersect(K,lamp_plane,foot,lambda x:tail.point(1,x,h))

    def wrap(x,h):
        return intersect(K,lamp_plane,foot,lambda z:(x,h,z))

    def along(a,b,f):
        return tuple(x+f*(y-x) for x,y in zip(a,b))

    def rear_bevel(rim):
        a = tail.point(0,0,671)
        b = intersect(a,*rim[:2],lambda h:tail.joint(1,h))
        c = intersect(b,*rim[1:3],lambda h:tail.joint(2,h))
        # The intersection with the full-width flank locates the
        # bumper corner only. It is outside the VA quarter panel.
        guide = intersect(K,lamp_plane,foot,lambda z:side(z-2400,760))
        end_side = side(-1991,rim[0][1])
        i = along(rim[3],rim[2],.34)
        seat = seam(767)
        j = intersect(seat,guide,end_side,lambda x:(x,611,-2092))
        limit = c
        c = intersect(i,j,seat,lambda x:along(b,limit,x))
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2],rim[1])
        paint(c,rim[2],i)
        paint(c,i,j,seat)
        paint(seat,j,end_side)
        rim[3:] = [i,j,end_side]
        return (a,b,c),seat

    rear_low,seat = rear_bevel(rear_rim)

    # Type S plan, u ≈ 204 / 217 / 342 / 370 at the centre. The dark
    # scuttle and upper frit are outside the clear opening on both cars.
    cowl = [(0,993,1184),(560,982,1128),(715,985,1034)]
    bonnet = [(0,990,1260),(626,954,1211),cowl[2]]
    # International brochure p.27. Trace the upper silhouette from the
    # rolled nose to the raised shoulders flanking the recessed inlet.
    f0,f1 = nose.point(0,0,735),nose.joint(1,735)
    rib = (415,914,1815)
    # Keep the fender below the centre crown. The outer fold follows
    # the second line above the lamp, meeting the door shoulder aft.
    f2 = nose.joint(2,848)
    ridge = intersect(f2,bonnet[1],rib,lambda h:nose.edge(shoulder,h))

    # Split the long edge above the lens. The lower rail remains on
    # the lamp planes and the upper one follows the surveyed bonnet.
    brow_low = nose.joint(2,821)
    brow_tip = along(ridge,P,.38)
    brow_high = along(f2,rib,.095)
    def brow_cut(a,b):
        return intersect(brow_low,brow_tip,brow_high,lambda t:along(a,b,t))
    rail = brow_cut(ridge,bonnet[1])

    # 2014 S4 elevation, strokes 452 and 458. Extend the three lens
    # planes into the paint. The first fold follows the inner corner
    # of the lamp up to the leading edge of the bonnet.
    def centre_lens(x,h):
        return nose.point(1,x,h)

    def outer_lens(x,h):
        return nose.point(2,x,h)

    def inner_lens(x,h):
        z = centre_lens(x,h)[2]
        return x,h,z+.14*(x-540+100*(h-710)/85)

    def inboard(h):
        return centre_lens(540-100*(h-710)/85,h)

    l0,l1 = inner_lens(476,618),inner_lens(503,676)
    l2,l3 = inboard(710),inboard(626)
    step = centre_lens(678,614)
    a,b = nose.joint(2,617),nose.joint(2,758)
    crown,tip = outer_lens(785,790),outer_lens(833,759)
    cap = outer_lens(811,783)
    bottom,kick,edge = outer_lens(788,635),outer_lens(822,661),outer_lens(836,710)
    face('head',l0,l1,l2,l3)
    face('head',l3,l2,b,step)
    face('head',step,b,a)
    face('head',a,b,crown,bottom)
    face('head',bottom,crown,cap,kick)
    face('head',kick,cap,edge)
    face('head',cap,tip,edge)

    # S4 stroke 457 runs from the grille corner straight into the lens.
    # Pair the brow stations with the folds of the lens and bonnet.
    bridge = intersect(l0,l1,l2,lambda t:along(f1,brow_low,t))
    shoulder_in,root_in = centre_lens(423,670),(401,578,2227)
    knot = inner_lens(465,667)
    v0 = intersect(shoulder_in,root_in,knot,lambda x:inner_lens(x,577))
    v1 = inboard(590)
    v2,v3 = nose.joint(2,588),outer_lens(804,605)
    paint(f1,bridge,l2,shoulder_in)
    paint(shoulder_in,l2,knot)
    paint(knot,l2,l1)
    paint(bridge,brow_low,b,l2)
    paint(brow_low,b,crown)
    paint(brow_low,crown,cap,brow_tip)
    paint(brow_tip,cap,tip,P)
    paint(P,tip,edge,corner_front)
    paint(corner_front,edge,kick)
    paint(corner_front,kick,v3)
    paint(v3,kick,bottom)
    paint(v3,bottom,a,v2)
    paint(v2,a,step,v1)
    paint(v1,step,l3)
    paint(v0,v1,l3,l0)
    paint(knot,l1,l0,v0)
    paint(shoulder_in,knot,v0,root_in)

    # Both central openings are half profiles. Their backs and reveals
    # meet the painted lip directly, with no overlapping colour patches.
    def opening(mouth,back,depth,links,closed=False):
        # Each mouth vertex maps to the corresponding back vertex. When
        # two consecutive links coincide, the bevel ends in a triangle.
        assert len(links)==len(mouth) and max(links)==len(back)-1
        inner = [(x,h,z-depth) for x,h,z in back]
        for i in range(len(mouth) if closed else len(mouth)-1):
            j = (i+1)%len(mouth)
            a,b = links[i],links[j]
            face('grille',mouth[i],mouth[j],inner[b])
            if a!=b:
                face('grille',mouth[i],inner[b],inner[a])
        if closed:
            face('grille',*inner)
        else:
            face('grille',inner[0],inner[1],inner[-2],inner[-1])
            if len(inner)>4:
                face('grille',*inner[1:-1])

    def front(x,h):
        return x,h,2275+.115*(h-496)

    def side_panel(x,h):
        return x,h,2248-.86*(x-542)+.15*(h-512)

    # S4 strokes 448–449. The top corners of the grille roll back from
    # the bonnet into the lamp seats. Intersect the neighbouring planes
    # to keep these strips flat across both triangles of each panel.
    bottom_mid = front(0,477)
    lower_corner = front(328,477)
    c0,c1 = front(480,496),front(480,270)
    jaw = intersect(lower_corner,c0,root_in,lambda z:(362,501,z))
    g1 = (318,692,2245)
    g0 = intersect(f0,f1,g1,lambda z:(0,695,z))
    g2 = intersect(f1,shoulder_in,g1,lambda z:(377,654,z))
    g3 = intersect(shoulder_in,root_in,g2,lambda z:(369,619,z))
    g5 = (298,515,2258)
    g6 = intersect(lower_corner,bottom_mid,g5,lambda z:(0,510,z))
    g4 = intersect(jaw,lower_corner,g5,lambda z:(328,532,z))
    grille = [g0,g1,g2,g3,g4,g5,g6]
    paint(f0,f1,g1,g0)
    paint(f1,shoulder_in,g2,g1)
    paint(shoulder_in,root_in,g3,g2)
    paint(root_in,g3,g4)
    paint(root_in,g4,jaw)
    paint(jaw,g4,g5,lower_corner)
    paint(lower_corner,g5,g6,bottom_mid)
    grille_back = [(x,h,2245-.08*(h-695)) for x,h in
                   [(0,677),(310,677),(354,646),(297,532),(0,532)]]
    opening(grille,grille_back,36,[0,1,2,2,3,3,4])

    # S4 stroke 490. The front flat ends before the corner intake.
    lower = [front(x,h) for x,h in
             [(0,401),(404,401),(421,388),(465,315),(454,294),(0,294)]]
    lower_back = [front(x,h) for x,h in [(0,389),(399,389),(440,305),(0,305)]]
    opening(lower,lower_back,29,[0,1,1,2,2,3])
    paint(bottom_mid,lower_corner,lower[1],lower[0])
    paint(lower_corner,c0,lower[1])
    paint(c0,lower[2],lower[1])
    paint(c0,c1,lower[3],lower[2])
    paint(c1,lower[4],lower[3])
    paint(c1,front(0,270),lower[5],lower[4])

    # Strokes 463 (front) and 304 (side). Drop the outer corner back
    # towards the wheel and match the ledge below the lamp.
    pod = [side_panel(x,h) for x,h in
           [(550,455),(577,481),(770,508),(797,493),(813,438),
            (813,322),(790,295),(694,289),(631,312)]]
    pod_back = [side_panel(x,h) for x,h in
                [(575,454),(775,487),(790,320),(647,331)]]
    opening(pod,pod_back,31,[0,0,1,1,1,2,2,3,3],True)
    p0,p1,p2,p3,p4,p5,p6,p7,p8 = pod
    e0 = side_panel(535,506)
    e2 = side_panel(826,512)
    def shelf_edge(x):
        return intersect(e0,v0,v1,lambda h:side_panel(x,h))
    e1 = intersect(e2,v2,v3,shelf_edge)
    e3,e4,e5 = [side_panel(x,270) for x in (826,685,535)]
    paint(e0,p0,p1)
    paint(e0,p1,p2,e1)
    paint(e1,p2,p3,e2)
    paint(e2,p3,p4)
    paint(e2,p4,p5,e3)
    paint(e3,p5,p6)
    paint(e3,p6,p7,e4)
    paint(e4,p7,p8,e5)
    paint(e5,p8,p0,e0)
    paint(c0,e0,e5)
    paint(c0,e5,c1)

    # Join the lamp shelf to the bumper, then turn down to the wheel.
    paint(lower_corner,jaw,root_in,c0)
    paint(c0,root_in,v0)
    paint(c0,v0,e0)
    paint(e0,v0,v1,e1)
    paint(e1,v1,v2)
    paint(e1,v2,v3,e2)
    lateral = intersect(e2,v3,corner_front,lambda z:(856,513,z))
    paint(v3,lateral,e2)
    paint(v3,corner_front,lateral)
    side_fold = intersect(e2,lateral,e3,lambda z:(844,270,z))
    front_turn = intersect(side_fold,corner_front,lateral,lambda d:side(1700+d,270))
    paint(e2,lateral,e3)
    paint(e3,lateral,side_fold)
    paint(side_fold,lateral,corner_front,front_turn)

    # The leading edge returns forward under the intakes. Measure it
    # independently of the side inlet recess on the Type S plan.
    lip = [(0,247,2275),(480,247,2275),(535,247,2264),
           (826,247,2045),intersect(e3,side_fold,(826,247,2045),lambda z:(850,247,z))]
    band('paint',[front(0,270),c1,e5],lip[:3])
    paint(e5,e4,lip[2])
    paint(e4,lip[2],lip[3])
    paint(e4,e3,lip[3])
    paint(e3,side_fold,lip[4],lip[3])
    toe = [(.984*x,214,1580+.984*(z-1580)) for x,h,z in lip]
    toe.append(side(1710,214))
    band('paint',lip,toe[:-1])
    paint(side_fold,lip[-1],front_turn)
    paint(lip[-1],toe[-2],toe[-1])
    paint(lip[-1],toe[-1],front_turn)

    back = [(0,1110,-1885),(407,1108,-1840),(650,1105,-1700)]
    r0,r1 = tail.point(0,0,1080),tail.joint(1,1077)
    corner = (shoulder(-1690,1105),1105,-1690)
    r2 = intersect(back[1],r1,corner,lambda h:tail.point(1,623,h))
    # The outer cover rolls inward above its wide lower corner. The waist
    # crosses its top at the forward tip in the calibrated side elevation.
    a,b = seam(824),seam(1006)
    joint = intersect((0,1016,0),(1,1016,0),(0,1016,1),
                      lambda t:tuple(v+t*(v-u) for u,v in zip(K,lamp_plane)))
    inner = [tail.point(1,500,836),tail.point(1,523,823),a]
    top = [tail.point(1,540,959),tail.point(1,562,983),tail.point(1,586,991),b]
    rear_tip = (756,994,-1797)
    # Extend the line through the outer tip to the bend inside the
    # lens. The paint and the lens now share *both* adjoining planes.
    turn_in = along(rear_tip,joint,(-1620-rear_tip[2])/(joint[2]-rear_tip[2]))
    lower_tip = intersect(K,lamp_plane,foot,lambda x:(x,940,-1819))

    def highlight(p,width):
        x,h,z = p
        return x-width,h+width*.5,z

    last_highlight = highlight(turn_in,26)
    cap_end = intersect(last_highlight,turn_in,rear_tip,lambda x:(x,1006,-1824))
    high_corner = intersect(joint,corner,cap_end,lambda x:(x,1023,-1940))
    edge = [a,foot,wrap(798,839),wrap(784.8,900),lower_tip,rear_tip]
    face('tail',*inner,*top[::-1])
    face('tail',*edge[:-2],joint,b)
    fan('tail',joint,*edge[-3:],cap_end,high_corner)
    c = rear_low[2]
    # One short return at the deck edge instead of a right angle.
    # The top cut follows the original lid, independent of either wing.
    drop = 17
    t0 = tail.point(0,0,r0[1]-drop)
    t1 = tail.joint(1,r1[1]-drop)
    hi_edge = seam(1019)
    t2 = along(r2,hi_edge,.31)
    paint(rear_low[0],rear_low[1],t1,t0)
    paint(rear_low[1],t1,top[0],inner[0])
    paint(rear_low[1],*inner,c)
    paint(t1,*top,hi_edge,t2)
    # The waist still ends at rear_tip. Below it, turn the lower edge
    # of the shadow in two steps before it reaches the lens.
    haunch = (861,959,-1230)
    under = (865,905,-1230)
    quarter = intersect(under,haunch,turn_in,lambda x:(x,907,-1666))
    # Extend the crease between the two lens planes into the paint.
    # The entire strip below the lamp then catches light as one flat.
    outer_lamp = intersect(rear_tip,turn_in,lower_tip,lambda x:wrap(x,918))
    ledge = intersect(K,lamp_plane,foot,lambda x:(x,840,-1830))
    paint(*edge[1:-1],outer_lamp,ledge)
    paint(outer_lamp,lower_tip,rear_tip,turn_in)
    paint(quarter,turn_in,outer_lamp)
    paint(quarter,turn_in,haunch,under)
    paint(hi_edge,b,joint)
    paint(c,a,seat)
    paint(seat,a,foot,ledge)
    paint(corner,joint,high_corner,cap_end)
    paint(corner,hi_edge,joint)
    paint(t2,hi_edge,corner)

    # Bumper, wheel openings and the rising rear undertray.
    def rear_floor(z):
        return sill-.082*(z+940)

    def bumper_floor(rim):
        def base(p):
            x,h,z = p
            d = solve(lambda t:t-z+.147*(rear_floor(t)-h))
            return x,rear_floor(d),d
        line = list(map(base,rim[:-1]))
        line.append(intersect(*rim[-2:],line[-1],lambda t:side(-2150+t,rear_floor(-2150+t))))
        for i in range(len(rim)-1):
            paint(rim[i],rim[i+1],line[i+1],line[i])
        return line

    heel = bumper_floor(rear_rim)

    # As on the FL5, ten straight edges describe each wheel opening and
    # eight describe the outside of its painted return. Distances run
    # from the axle towards the bumper, on both ends of the car.
    def arch(sign):
        front = sign>0
        z = sign*1325
        end = toe[-1] if front else side(-1710,rear_floor(-1710))
        door = (879,sill,sign*940)
        crown = 719 if front else 713
        widths = ([875,886,893,896,897.5,896,893,885,878] if front else
                  [859,876,890,892,897.5,896,893,886,881])
        stations = [(379,332),(350,480),(267,607),(144,crown-29),(0,crown),
                    (-144,crown-29),(-267,607),(-350,480),(-379,332)]
        lip = [end]+[(x,h,z+sign*d) for x,(d,h) in zip(widths,stations)]+[door]

        # Four corners inboard of the wheel keep the liner clear when
        # the widest optional tyre steers under a lowered body.
        inside,span = (358,385) if front else (508,505)
        a = (inside,end[1] if front else rear_floor(z-span),z+sign*span)
        b = (inside,sill,z-sign*span)
        u,v = (inside,742,a[2]),(inside,742,b[2])
        fan('trim',u,a,*lip[:6])
        face('trim',u,lip[5],v)
        fan('trim',v,*lip[5:],b)
        face('trim',a,b,v,u)

        # The door plane ends inboard of each rim. Carry the change in
        # section on a broad diagonal, as on the FL5. Keep the lower
        # return separate from the shallow plane above the door.
        t = 824 if front else -765
        x,h = (865,823) if front else (861,935)
        waist = (x,h,t)
        inset = (x+4,h-51,t)
        knee = (x-22,402-.043*t,t)
        fold = (823,279,t)
        toe_out = (887,232,t)
        base = (879,sill,t)

        def outer(d,h):
            return intersect(F,P,corner_front,lambda x:(x,h,z+d))

        def flare(d,h):
            return intersect(inset,knee,rim[6],lambda x:(x,h,z+sign*d))

        # S4 elevation. The high point of the front flare sits behind
        # its axle. The rear crease climbs from the door into the lamp.
        inner = (886,crown+2,z-sign*156)
        if front:
            rim = [end,outer(385,484),outer(291,630),outer(156,crown+2)]
            lead = (887,861,1140)
            peak = (879,803,981)
            shelf = (881,783,1489)
            apex = intersect(shelf,rim[3],inner,lambda x:(x,crown+32,z))
        else:
            # As on the FL5, the same plane reaches both outer lip
            # stations. The crown and the leading edge share the next flat.
            rim = [end,side(z-389,484),(874,630,z-291)]
            rim.append(intersect(under,quarter,rim[2],lambda x:(x,crown+2,z-156)))
            crown_plane = (under,rim[3],inner)
            lead = intersect(*crown_plane,lambda x:(x,861,-1135))
            peak = intersect(inset,under,lead,lambda x:(x,816,-972))
            apex = intersect(*crown_plane,lambda x:(x,crown+32,z))
        rim += [apex,inner,(884,630,z-sign*291)]
        rim += [flare(-388,484),flare(-427,320)]
        fan('paint',lip[1],lip[0],rim[1],lip[2])
        band('paint',rim[1:-1],lip[2:-2])
        fan('paint',lip[-2],lip[-3],rim[-2],rim[-1],lip[-1])
        if front:
            paint(end,front_turn,corner_front,rim[1])
            paint(corner_front,P,shelf)
            paint(P,F,shelf)
            paint(F,lead,shelf)
            fan('paint',rim[2],rim[3],shelf,corner_front,rim[1])
            paint(shelf,*rim[3:6])
            paint(shelf,rim[5],lead)
        else:
            paint(end,heel[-1],rim[1])
            paint(heel[-1],rear_rim[-1],rim[1])
            # The side, the turn below the lens and the bumper meet
            # along shared straight edges. Do not fan out from a separate
            # high point between the lamp and the top of the wheel.
            def return_edge(z):
                return intersect(quarter,outer_lamp,ledge,lambda y:
                                 intersect(seat,ledge,rear_rim[-1],lambda x:(x,y,z)))

            join = intersect(under,quarter,rim[2],return_edge)
            paint(under,lead,rim[5],rim[4],rim[3])
            paint(under,quarter,join,rim[2],rim[3])
            paint(quarter,outer_lamp,ledge,join)
            paint(seat,rear_rim[-1],join,ledge)
            paint(rim[2],rear_rim[-1],join)
            paint(rim[2],rear_rim[-1],rim[1])
        paint(lead,rim[5],rim[6])
        paint(lead,rim[6],peak)
        if front:
            paint(waist,peak,lead)
            paint(inset,waist,peak)
        else:
            paint(inset,peak,lead)
            paint(inset,lead,under)
        paint(inset,peak,rim[6])
        paint(inset,*rim[6:],knee)
        paint(knee,rim[-1],fold)
        paint(fold,rim[-1],door)
        paint(fold,door,toe_out)
        paint(toe_out,door,base)
        floor = [end,a,b,door,base]
        return floor if front else floor[::-1],(lead,waist,inset,knee,fold,toe_out,base)

    front_base,f = arch(1)
    rear_base,r = arch(-1)
    band('paint',f[3:],r[3:])
    face('trim',(0,*toe[0][1:]),*toe[1:],front_base[1],(0,214,1710))
    front_centre = (0,sill,940)
    rear_centre = (0,*rear_base[2][1:])
    rear_end = (0,*rear_base[3][1:])
    face('trim',(0,214,1710),*front_base[1:3],front_centre)
    face('trim',front_centre,*front_base[2:],*rear_base[:3],rear_centre)
    face('trim',rear_centre,*rear_base[2:4],rear_end)
    face('trim',rear_end,*rear_base[3:],*heel[::-1])
    # The two strokes in the JDM S4 elevation form one character line
    # from the front fender to the leading tip of the rear lens. Each
    # straight segment is a shared edge, including at the change in sweep.
    mid = (863,891,0)
    shade = (867,840,0)
    paint(brow_tip,P,F)
    paint(brow_tip,F,f[0])
    paint(brow_tip,f[0],A)
    waist = [f[1],mid,r[1],haunch,turn_in]
    # The narrow facet starts at the leading fender and widens
    # toward the rear wheel. All four segments have the same pitch.
    upper = [highlight(p,w) for p,w in zip(waist[:-1],(12,26,34,34))]+[last_highlight]
    paint(A,f[0],upper[0])
    paint(f[0],upper[0],f[1])
    paint(A,upper[0],upper[1])
    paint(A,upper[1],D)
    fan('paint',D,*upper[1:],corner)
    paint(upper[-1],corner,cap_end)
    paint(upper[-1],turn_in,rear_tip,cap_end)
    band('paint',waist,upper)
    band('paint',waist[:-1],[f[2],shade,r[2],under])
    paint(f[2],shade,f[3])
    paint(shade,r[2],r[3])
    paint(shade,r[3],f[3])

    # The leading edge is a transverse flat followed by a much shallower
    # plane in front of the intake. Return the outer part onto the planes
    # over the lamp. Use the same intersections on both banks.
    ramp = (278,803,2095)
    base = (295,866,1822)
    shoulder_tip = (388,871,1950)
    bank = (362,900,1815)
    inner = intersect(ramp,base,bank,lambda x:
                      intersect(shoulder_tip,rib,bank,lambda h:(x,h,1950)))
    lead = intersect(ramp,inner,shoulder_tip,lambda h:(336,h,2095))
    turn = brow_cut(f2,shoulder_tip)
    rise = (0,773,2174)
    stop = intersect(f1,brow_low,turn,lambda x:(x,*rise[1:]))
    paint(f0,f1,stop,rise)
    crest = along(stop,turn,.45)
    paint(f1,bridge,crest,stop)
    paint(bridge,brow_low,turn,crest)
    paint(rise,stop,ramp,(0,*ramp[1:]))
    paint(stop,ramp,lead)
    paint(stop,crest,lead)
    paint(crest,turn,lead)
    paint(lead,turn,shoulder_tip)
    paint(turn,shoulder_tip,rib,brow_high)
    paint(brow_high,rail,bonnet[1],rib)
    paint(brow_low,turn,brow_high,rail,brow_tip)
    paint((0,*ramp[1:]),ramp,base,(0,*base[1:]))
    paint(ramp,lead,shoulder_tip,inner)
    paint(inner,shoulder_tip,rib,bank)
    paint(ramp,inner,bank,base)

    # Fold the existing scoop into the bonnet. The two straight upper
    # corners follow the front drawing and the crest follows the side.
    def aperture(x,y):
        return x,y,1822-(y-866)*38/89
    mouth = [aperture(0,934),aperture(219,934),aperture(273,923),
             aperture(292,903),base]
    face('trim',(0,*base[1:]),*reversed(mouth))
    crown = [aperture(0,955),aperture(218,955),aperture(296,943),
             aperture(327,918),aperture(343,890)]
    paint(*mouth,*reversed(crown))
    paint(base,crown[-1],bank)
    rear = intersect(*crown[:2],bonnet[0],lambda h:(320,h,1370))
    paint(*crown[:2],rear,bonnet[0])
    fan('paint',rear,*crown[1:],bank,rib,bonnet[1],bonnet[0])
    paint(cowl[2],rail,bonnet[1])
    paint(cowl[2],rail,brow_tip)
    paint(cowl[2],brow_tip,A)
    fan('trim',bonnet[1],bonnet[0],*cowl)
    wind = [(0,1355,462),pillar(416,1306)]
    peak = [(0,1459,-152),(0,1465,-640)]

    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))

    # Keep the roof crown and rear glass fixed when fitting the header.
    a3 = pillar(peak[0][2],1411.417)
    header_centre = (0,1402,298)
    a2 = roof_edge(header_centre,a3,peak[0],250)
    # Carry the bow from the lower sweep to the narrower upper corners.
    # The frit occupies the last strip of the screen, up to the roof seam.
    fan('glass',cowl[1],cowl[0],*wind,cowl[2])
    a4 = roof_edge(*peak,a3,peak[1][2])

    # The backlight corners stay fixed when the C-pillar is split.
    def post(z,h):
        return intersect(a5,D,back[-1],lambda x:(x,h,z))

    a5 = roof_edge(peak[1],a4,(0,1388,-1260),-1095)
    lintel = [(0,1388,-1260),intersect(peak[1],a4,(0,1388,-1260),lambda h:post(-1194,h))]
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])
    centre,outer = (0,1264,-1580),(386,1264,-1521)
    fan('glass',centre,back[0],back[1],outer,lintel[0])
    fan('glass',outer,back[1],back[2],lintel[1],lintel[0])
    def window_edge(z,h):
        # Measure the window rake from the sloping belt, so both lower
        # corners and the door shoulder share one plane.
        return pillar(z,h)[0]+.12*(h-belt(z)[1]),h,z
    w = [window_edge(z,y) for z,y in [
        (794,945),(506,1135),(190,1301),(-38,1377),(-483,1397),
        (-830,1372),(-1040,1320),(-1293,1202),(-1300,1145),(-1245,1067)]]
    # Split at the header so triangulation cannot fold the narrow rail
    # over the top corner of the side window in side elevation.
    fan('frame',wind[1],A,w[0],w[1],w[2],a2)
    fan('frame',a2,w[2],w[3],a3)
    fan('frame',a4,a3,w[3],w[4],w[5])
    fan('frame',a5,a4,w[5],w[6])
    # Two breaks connect the roof rail to the waist without the
    # steep diagonal that used to run from w[7] straight to D.
    upper_post,lower_post = (666,1263,-1224),(721.5,1156,-1390)
    fan('frame',upper_post,a5,w[6],w[7],lower_post)
    fan('frame',lower_post,w[7],w[8],w[9],D)
    fan('frame',lintel[1],a5,upper_post,lower_post,back[-1])
    face('frame',lower_post,back[-1],D)
    face('frame',D,A,w[0],w[9])
    face('frame',cowl[-1],A,wind[1])


    # A single uninterrupted pane with a shallow crown on each side.
    def bow(z,h):
        return window_edge(z,h)[0]+10,h,z
    p,t = bow(42,1164),bow(-767,1220)
    fan('glass',p,t,w[3],w[2],w[1],w[0],w[9],t)
    fan('glass',t,*w[3:])

    # Two transverse pitches per side. The inner panels use the same
    # 3% crossfall. Solve each crease on the plane of its outer rail so
    # triangulation introduces no diagonal highlight across the roof.
    mid = (470,peak[0][1]-.03*470,peak[0][2])
    lift = (mid[1]-peak[0][1])/mid[0] - (a3[1]-peak[0][1])/a3[0]
    def centre_break(o,e,other):
        def section(x):
            _,h,z = along(o,e,x/e[0])
            return x,h+lift*x,z
        return intersect(*other,section)
    front_fold = centre_break(header_centre,a2,(a2,a3,mid))
    aft_fold = centre_break(peak[1],a4,(a3,a4,mid))
    fan('trim',front_fold,header_centre,*wind,a2)
    face('roof',header_centre,front_fold,mid,peak[0])
    face('roof',front_fold,a2,a3,mid)
    face('roof',*peak,aft_fold,mid)
    face('roof',mid,a3,a4,aft_fold)

    # Resolve the change of pitch before the fin. The final transverse
    # plane ends on the unchanged upper edge of the rear glass.
    roof_break = (0,1437,-970)
    def rear_plane(x,z):
        return intersect(*lintel,roof_break,lambda h:(x,h,z))
    def inner_plane(x,z):
        return intersect(peak[1],aft_fold,roof_break,lambda h:(x,h,z))
    tip = intersect(*lintel,roof_break,lambda z:inner_plane(418,z))
    face('roof',peak[1],aft_fold,tip,roof_break)
    rail_end = intersect(a4,a5,aft_fold,lambda z:rear_plane(542,z))
    fan('roof',aft_fold,a4,a5,rail_end,tip)
    face('roof',a5,lintel[1],rail_end)
    fin = [rear_plane(0,-1007),rear_plane(35,-1167),rear_plane(0,-1167)]
    face('roof',roof_break,tip,rail_end,lintel[1],lintel[0],fin[2],fin[1],fin[0])
    fan('roof',(0,1475,-1118),*fin)

    # Both VA cars have the same closed deck. Each factory part is a
    # separate solid, with only its mounting surface just inside the lid.
    deck0 = along(r0,back[0],.055)
    deck1 = along(r1,back[1],.048)
    deck2 = along(r2,corner,.039)
    fan('paint',back[1],back[0],deck0,deck1)
    paint(back[1],deck1,deck2,corner)
    band('paint',[t0,t1,t2],[deck0,deck1,deck2])
    paint(t2,deck2,corner)

    if sti:
        # International brochure p.27: the feet are short. Above them,
        # the swept side plates project forward and curl up at the rear.
        def mount(x,z):
            return intersect(back[1],r1,r2,lambda h:(x,h,z))
        seat = [mount(470,-1865),mount(480,-2122),mount(582,-2100),mount(571,-1865)]
        sole = [(x,h-7,z) for x,h,z in seat]
        lower = [(464,1144,-1878),(521,1144,-2068),(620,1144,-2080),(620,1144,-1812)]
        face('wing',*sole)
        band('wing',sole+sole[:1],lower+lower[:1])

        # The blade sweeps aft at its crown in the Type S plan. Its
        # underside merges into the inner walls, leaving the bridge open.
        a,b,c,d = lower
        knee = (620,1171,-2126)
        fore,aft = (620,1337,-2016),(620,1351,-2216)
        u,v = (529,1298,-2006),(542,1314,-2194)
        face('wing',d,c,knee,aft,fore)
        fan('wing',a,d,fore,u)
        fan('wing',b,a,u,v)
        fan('wing',b,v,aft,knee,c)
        # A shallow central panel flattens the crown in the rear view.
        # Keep the outer faces planar from the crest to both end plates.
        leading = (235,1376,-2036)
        trailing = (235,1386,-2220)
        under_front,under_rear = (0,1345,-2033),(0,1356,-2216)
        band('wing',[fore,u,v,aft],[leading,under_front,under_rear,trailing])
        fan('wing',leading,fore,aft,trailing)
        face('wing',leading,trailing,(0,*trailing[1:]),(0,*leading[1:]))
        face('wing',under_front,leading,(0,*leading[1:]))
        face('wing',under_rear,trailing,(0,*trailing[1:]))
    else:
        # Low S4 lip. Taper the return towards the corners of the deck.
        mid = [(0,1087,-2045),(0,1070,-2172),(0,1122,-2200),(0,1100,-2050)]
        tip = [(512,1084,-2035),(512,1070,-2152),(512,1113,-2170),(512,1096,-2040)]
        band('wing',mid+mid[:1],tip+tip[:1])
        face('wing',*tip)

    # The cap has a distinct outer shoulder ahead of the mirror glass.
    mirror = [(x,h,580-.44*(x-810)) for x,h in
              [(815,964),(972,965),(1010,996),(1004,1055),(922,1094),(839,1099)]]
    cap = (878,1040,704)
    outer = (986,1049,624)
    foot = (790,939,641)
    face('mirror',*mirror)
    fan('housing',outer,*mirror[1:],cap)
    fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],outer,cap)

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


    aft = panel(rear_rim,-.147)
    one = (1,)
    inset('accent',lambda x,h:tail.point(0,x,h)[2],[(-319,910),(319,910),(246,731),(-246,731)],-4,one)
    inset('accent',aft,[(-356,305),(356,305),(356,445),(-356,445)],-4,one)
    inset('accent',aft,[(360,305),(668,303),(657,445),(360,445)],-4)
    for x in (497,590):
        inset('metal',aft,[(x-39,305),(x+39,305),(x+35,360),(x-35,360)],-8)
        inset('grille',aft,[(x-29,305),(x+29,305),(x+25,351),(x-25,351)],-12)

    # Turn the faceted metre-scale Blender model into indexed game coordinates.
    finish = '2064be' if sti else '92aaba'
    colors = dict(paint=finish, wing=finish, frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
    mesh = bpy.data.meshes.new(code+' • 2014.08')
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,materials):
        if group not in ('glass','frame') and len(poly.vertices)>3:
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
        # Only the rear placeholders are separate faces. The front
        # intake walls and backs share every edge with the bumper.
        return kind(f) not in ('accent','metal') and (kind(f)!='grille' or f.calc_center_median().y<0)
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
    bm.normal_update()
    # Keep the centre seams of the long intake and lip strips so each
    # diagonal stays on its own side. Elsewhere, remove the midpoints
    # of straight edges through the centre plane.
    joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts)
             and not all(v.co.y < -2.1 and v.co.z < .74 for v in e.verts)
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

    # Only the mirror feet and spoiler mounts penetrate the body. Check
    # triangles without a shared vertex to exclude intentional seams.
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts, mounts = set(), set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            if {kind(f),kind(g)}=={'wing','paint'}:
                part = f if kind(f)=='wing' else g
                assert all(-2210<=z<=-1812 and 1060<=y<=1144 for x,y,z in map(game,part.verts)), 'wing clash'
                mounts.add(part.calc_center_median().x>0)
                continue
            assert {kind(f),kind(g)}=={'trim','frame'}, ('intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            base = f if kind(f)=='trim' else g
            assert any(tuple(map(abs,game(v)))==foot for v in base.verts), ('unexpected overlap',i,j)
            contacts.add(base.calc_center_median().x>0)
    assert len(mounts)==2, 'detached spoiler'
    assert len(contacts)==2, 'detached mirror'
    assert all(-2320<=game(v)[2]<=2275 for v in bm.verts), 'bumper envelope'
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==897.5, 'body width'
    # Net cost of the four eight-sided outlets and the baked cuts in the game.
    assert len(bm.faces)+376 <= 1500, (code,len(bm.faces)+376)
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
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
    assert abs(high[0]-low[0]-2.020)<1e-6
    assert abs(high[1]-low[1]-4.595)<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-1.475)<1e-6
    obj = bpy.data.objects.new('WRX STI Type S' if sti else 'WRX S4 GT-S • 6MT conversion',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2650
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
        path = '//../'+image_path(ref.name)
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)
    (out/(code+'.json')).write_text(json.dumps(triangles))
    return triangles,glass_normals,[A,cowl[-1],wind[1],a2,a3,a4,a5,lintel[1],back[-1],D],w

vab = build(True)
vag = build(False)



def js_array(values,stride):
    def number(v):
        return str(int(v)) if v==int(v) else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

def profile(points):
    return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))

# Compare coordinates, not Blender polygon indices, when sharing the shell.
# Keep face winding and use deterministic vertex numbers on repeated exports.
def ordered(faces):
    return {min(tuple(face[i:]+face[:i]) for i in range(3)) for face in faces}


def export():
    shared = {}
    for material,faces in vab[0].items():
        first,second = ordered(faces),ordered(vag[0][material])
        assert len(first)==len(faces) and len(second)==len(vag[0][material])
        if material=='wing':
            sti,s4 = sorted(first),sorted(second)
        else:
            assert first==second, material
            shared[material] = sorted(first)
    assert vab[2:]==vag[2:]
    assert all(np.allclose(n,vag[1][p]) for p,n in vab[1].items())
    coords = sorted({p for faces in [*shared.values(),sti,s4] for f in faces for p in f})
    ids = {p:i for i,p in enumerate(coords)}

    def indices(faces):
        return js_array([ids[p] for tri in faces for p in tri],24)

    normal_lines = [f'{ids[p]}:'+json.dumps(vab[1][p].round(6).tolist(),separators=(',',':'))
                    for p in sorted(vab[1])]
    lines = ['// 生成脚本见 reference/blueprints/Subaru-WRX-STI-VA/docs/model.py。',
             '// 日规 VA 前期四门共用车身，单位 mm。车头 +Z，车轴 Z = ±1325。',
             'const vaShell={',
             '  xyz:'+js_array([v for point in coords for v in point],15)+',']
    for tag,faces in shared.items():
        lines.append('  '+tag+':'+indices(faces)+',')
    lines.extend(['  glassNormals:{','    '+',\n    '.join(normal_lines),'  }','};','',
                  'export const vabMesh={...vaShell,wing:'+indices(sti)+'};',
                  'export const vagMesh={...vaShell,wing:'+indices(s4)+'};',
                  'export const vaRoofline='+profile(vab[2])+';',
                  'export const vaSideGlass='+profile(vab[3])+';',''])
    (out/'va-mesh.mjs').write_text('\n'.join(lines))


export()
