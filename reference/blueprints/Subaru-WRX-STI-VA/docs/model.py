"""Blender -b --factory-startup --python-exit-code 1 -P model.py -- <export directory>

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
    front, rear, side, ground, wheelbase, width = (
        (231.535-185, 322.849-287, 454.8965-375, 626.317-574, 80.769, 54.652)
        if sti else (183.418-137, 274.658-239, 406.5415-327, 751.129-699, 80.941, 54.768))
    # Equal scaling along both axes. Origin in pixels from the top left.
    return root, [
        ('front',front*12,(ground if sti else 750.997-699)*12,width*12/1.795,(q,0,0),(0,2.5,0)),
        ('rear',rear*12,ground*12,width*12/1.795,(q,0,2*q),(0,-2.5,0)),
        ('side',side*12,ground*12,wheelbase*12/2.650,(q,0,q),(-1.2,0,0)),
        ('top',29+789*2275/4595,193.5,789/4.595,(0,0,q),(0,0,-.04))
    ]


def reference_planes(sti,scene):
    name = 'Subaru Japan • 2014.08 • ' + ('Type S p.32' if sti else 'GT-S p.48 • plan from Type S')
    refs = bpy.data.collections.new(name)
    scene.collection.children.link(refs)
    root,views = drawings(sti)
    for name,u,v,scale,angles,location in views:
        pic = bpy.data.images.load(str(root/(name+'.png')))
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
    nose = End(1,(405,500,2252,0,-.48),(405,500,2252,-.54,-.48),(696,750,1974.86,-1.94,-.52))
    tail = End(-1,(0,800,2218,0,-.118),(466,800,2218,-.382,-.118),(686,900,2122.16,-2.88,-.41))
    P = nose.edge(flank,crease_edge)

    front_rim = [(0,512,2275),(519,512,2275),(801,512,2075),(852,512,1986)]
    rear_rim = [(0,611,-2320),(360,611,-2320),(671,611,-2220),(796,611,-2140)]

    rear_tip = (740,994,-1797)
    foot = (777,826,-2010)
    def wrap(x,h):
        return intersect(K,rear_tip,foot,lambda z:(x,h,z))

    def bevel(end,rim,y,outer):
        # The ledge turns independently of the lamp bed. Intersect each
        # sloping face with the next crease so no diagonal shows in the paint.
        a = end.point(0,0,y)
        b = intersect(a,*rim[:2],lambda h:end.joint(1,h))
        c = intersect(b,*rim[1:3],lambda h:end.joint(2,h))
        d = (end.edge(flank,outer) if end is nose else
             intersect(K,rear_tip,foot,lambda z:side(z-2400,outer)))
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2],rim[1])
        paint(c,rim[2],rim[3])
        if end is nose:
            # The lip projects independently below the outer lamp plane.
            rim.append(d)
            paint(c,d,rim[3])
        else:
            rim.append(side(-1991,rim[0][1]))
            fan('paint',c,d,rim[4],rim[3])
        return a,b,c,d

    # The lamp shelf narrows towards the outer corner of the valance.
    front_low = bevel(nose,front_rim,533,560)
    rear_low = bevel(tail,rear_rim,671,760)

    # Main hood folds. The central intake grows directly out of the bonnet.
    cowl = [(0,986,1105),(425,980,1060),(720,976,949)]
    # The side elevation places the bonnet's front cross-fold about 50 mm
    # forward of the old shared station.
    hood_front = 1840
    f0,f1 = nose.point(0,0,728),nose.joint(1,728)
    rise = (0,847,hood_front)
    rib = intersect(f0,f1,rise,lambda y:(422,y,1790))
    ridge = intersect(*cowl[:2],rise,lambda h:nose.edge(shoulder,h))
    high = intersect(rise,*cowl[:2],lambda z:intersect(ridge,*cowl[1:],lambda h:(514,h,z)))
    f2 = intersect(rib,high,ridge,lambda h:nose.joint(2,h))

    def lights(group,low,high,bottom,top,ledge):
        # Cut the lens out of its two host planes and keep every outline edge.
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(group,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1],*(ledge if i==2 else ()))
        paint(low[3],high[3],top[-1][-1],bottom[-1][-1])

    # Trace the brochure's large enclosing clear-lens outline around the
    # projector and LED contours. In front.png at 365.362 px/m the upper
    # edge runs from about (732,399), through (748,373), (785,360), (813,352),
    # and the outer crown near (847,340), then drops to the lamp tip at
    # (862,349). The launch photo confirms that the pale lens encloses the
    # internal hardware. The lower edge follows the same outer contour back
    # around the bumper-side corner.
    a,b = nose.joint(2,617),nose.joint(2,754.5)
    tip = nose.point(2,831,763)
    lights('head',front_low,(f0,f1,f2,P),[
        [nose.point(1,476,627),nose.point(1,606,624),nose.point(1,689,618),a],
        [a,nose.point(2,790,628),nose.point(2,826,648),tip]
    ],[
        [nose.point(1,476,627),nose.point(1,500,672),nose.point(1,520,697),
         nose.point(1,540,709),nose.point(1,620,734),b],
        [b,nose.point(2,740,767),nose.point(2,790,789),
         nose.point(2,810,783),tip]
    ],(ridge,))

    back = [(0,1110,-1825),(407,1108,-1780),(650,1105,-1640)]
    r0,r1 = tail.point(0,0,1080),tail.joint(1,1077)
    corner = (shoulder(-1615,1105),1105,-1615)
    r2 = intersect(back[1],r1,corner,lambda h:tail.point(1,623,h))
    # The outer cover rolls inward above its wide lower corner. The waist
    # crosses its top at the forward tip in the calibrated side elevation.
    tip = rear_tip
    def seam(h):
        return intersect(K,rear_tip,foot,lambda x:tail.point(1,x,h))
    a,b = seam(824),seam(1006)
    joint = intersect((0,1016,0),(1,1016,0),(0,1016,1),
                      lambda t:tuple(v+t*(v-u) for u,v in zip(K,tip)))
    def brow(x,h):
        return intersect(K,tip,corner,lambda z:(x,h,z))
    inner = [tail.point(1,500,836),tail.point(1,523,823),a]
    top = [tail.point(1,540,959),tail.point(1,562,983),tail.point(1,586,991),b]
    edge = [a,foot,wrap(798,839),wrap(802,878),
            wrap(770,931),wrap(754,969),tip]
    cap = [joint,brow(686,1023),tip]
    face('tail',*inner,*top[::-1])
    face('tail',*edge,joint,b)
    face('tail',*cap)
    c,d = rear_low[2:]
    paint(rear_low[0],rear_low[1],r1,r0)
    paint(rear_low[1],r1,top[0],inner[0])
    hi_edge = seam(1019)
    paint(rear_low[1],*inner,c)
    paint(r1,*top,hi_edge,r2)
    paint(*edge,K,d)
    paint(hi_edge,b,joint)
    paint(c,a,d)
    paint(corner,*cap,K)
    paint(corner,hi_edge,joint)
    paint(r2,hi_edge,corner)

    # Bumper, wheel openings and the rising rear undertray.
    def rear_floor(z):
        return sill-.082*(z+940)

    def lower_edge(rim,rake,floor):
        def base(p):
            x,h,z = p
            d = solve(lambda t:t-z-rake*(floor(t)-h))
            return x,floor(d),d
        line = list(map(base,rim[:-1]))
        if rim is front_rim:
            line.append(side(1710,214))
            a,b = line[2:4]
            line[3] = intersect(*rim[3:5],line[4],lambda x:
                                (x,214,a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])))
        else:
            line.append(intersect(*rim[-2:],line[-1],lambda t:side(-2150+t,floor(-2150+t))))
        for i in range(len(rim)-1):
            paint(rim[i],rim[i+1],line[i+1],line[i])
        return line

    toe = lower_edge(front_rim,.115,lambda z:214)
    heel = lower_edge(rear_rim,-.147,rear_floor)

    # Size the cutouts for steering and the largest optional wheel package.
    # A triangular inner wall leaves the high point inboard of the tyre.
    # Both sides of the opening stay clear through lock at the 40 mm drop.
    def arch(z,inner,span,apex,heights,offsets):
        lip = [side(z+dz,h) for h,dz in zip(heights,offsets)]
        a = (inner,heights[0],z+span)
        b = (inner,heights[-1] if z>0 else rear_floor(z-span),z-span)
        u = (*apex,z)
        k = -1 if z>0 else 0
        x,y,t = lip[k]
        seam = side(t,319-.011*t)
        lip[k] = (x+.163*(seam[1]-y),y,t)
        fan('trim',a,lip[0],*([seam] if z<0 else []),lip[1],u)
        fan('trim',b,lip[-1],*([seam] if z>0 else []),lip[-2],u)
        fan('trim',u,*lip[1:-1])
        face('trim',a,b,u)
        return lip,[lip[0],a,b,lip[-1]],seam

    front,front_base,front_sill = arch(1325,358,385,(196,941),
        [214,472,667,727,667,472,sill],[385,378,210,0,-210,-378,-385])
    rear,rear_base,rear_sill = arch(-1325,508,505,(357,925),
        [sill,465,658,720,658,465,rear_floor(-1710)],[385,364,206,0,-206,-364,-385])
    paint(front_rim[-1],P,F,*front[2::-1])
    paint(F,K,*rear[3:0:-1],rear_sill,front_sill,*front[5:1:-1])
    paint(front_sill,rear_sill,rear[0],front[-1])
    paint(K,rear_low[-1],rear_rim[-1],heel[-1],*rear[:2:-1])
    face('trim',(0,*toe[0][1:]),*toe[1:],front_base[1],(0,214,1710))
    front_centre = (0,sill,940)
    rear_centre = (0,*rear_base[1][1:])
    rear_end = (0,*rear_base[2][1:])
    face('trim',(0,214,1710),*front_base[1:3],front_centre)
    face('trim',front_centre,*front_base[2:],*rear_base[:2],rear_centre)
    face('trim',rear_centre,*rear_base[1:3],rear_end)
    face('trim',rear_end,*rear_base[2:],*heel[::-1])
    paint(ridge,P,F,K,corner,D,A)

    # Continuous folded hood with a dark intake, no overlapping appliqué.
    base = (342,847,hood_front)
    mouth = (295,935,hood_front)
    throat = (336,888,hood_front)
    rear = intersect(rise,*cowl[:2],lambda h:(291,h,1155))
    lip = intersect(mouth,rear,cowl[0],lambda h:(0,h,hood_front))
    paint(f0,f1,rib,base,rise)
    face('trim',rise,base,throat,mouth,lip)
    paint(mouth,throat,rear)
    paint(throat,base,rear)
    paint(base,rib,rear)
    fan('paint',rear,rib,high,cowl[1],cowl[0])
    paint(lip,mouth,rear,cowl[0])
    paint(f1,f2,rib)
    paint(f2,ridge,high,rib)
    paint(ridge,cowl[2],cowl[1],high)
    paint(cowl[2],ridge,A)
    wind = [(0,1390,320),pillar(207,1353)]
    def screen(bottom,top,centre,outer):
        # A second row across the glass carries the crown out to both sides.
        fan('glass',centre,bottom[0],bottom[1],outer,top[0])
        fan('glass',outer,bottom[1],bottom[2],top[1],top[0])

    screen(cowl,wind,(0,1211,701),(425,1192,645))
    peak = [(0,1459,-152),(0,1465,-640)]

    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))

    a2 = wind[1]
    a3 = roof_edge(*wind,peak[0],peak[0][2])
    a4 = roof_edge(*peak,a3,peak[1][2])

    # Keep a single C-pillar plane between the backlight and the side window.
    def post(z,h):
        return intersect(a5,D,back[-1],lambda x:(x,h,z))

    a5 = roof_edge(peak[1],a4,(0,1388,-1225),-1095)
    lintel = [(0,1388,-1225),intersect(peak[1],a4,(0,1388,-1225),lambda h:post(-1155,h))]
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])
    screen(back,lintel,(0,1264,-1532),(386,1264,-1475))
    def window_edge(z,h):
        return pillar(z,h)[0]+.12*(h-1067),h,z
    w = [window_edge(z,y) for z,y in [
        (794,945),(506,1135),(190,1301),(-38,1377),(-483,1397),
        (-830,1372),(-1040,1320),(-1293,1202),(-1300,1145),(-1245,1067)]]
    face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
    face('frame',a3,a4,a5,w[6],w[5],w[4],w[3])
    face('frame',a5,D,w[9],w[8],w[7],w[6])
    face('frame',D,A,w[0],w[9])
    face('frame',cowl[-1],A,a2)


    # A single uninterrupted pane with a shallow crown on each side.
    def bow(z,h):
        return window_edge(z,h)[0]+10,h,z
    p,t = bow(42,1164),bow(-767,1220)
    fan('glass',p,t,w[3],w[2],w[1],w[0],w[9],t)
    fan('glass',t,*w[3:])

    face('roof',wind[0],a2,a3,peak[0])
    face('roof',*peak,a4,a3)
    # Centre shark fin. Its base is part of the last transverse roof strip.
    def finpoint(x,z):
        return intersect(peak[1],a4,a5,lambda h:(x,h,z))
    fin = [finpoint(0,-1007),finpoint(35,-1167),finpoint(0,-1167)]
    face('roof',peak[1],a4,a5,lintel[1],lintel[0],fin[2],fin[1],fin[0])
    fan('roof',(0,1475,-1118),*fin)
    face('frame',D,a5,lintel[1],back[-1])

    # Deck and spoiler form one continuous skin. The Type S pylons are
    # cut into the two outer deck planes. GT-S has a shallow turned-up lip.
    def deck(x,z):
        return intersect(back[1],r1,r2,lambda h:(x,h,z))

    if sti:
        fan('paint',back[1],back[0],r0,r1)
        seat = [deck(473,-1855),deck(492,-2130),deck(616,-2077),deck(602,-1894)]
        ring = [back[1],r1,r2,corner]
        for i in range(4):
            paint(ring[i-1],ring[i],seat[i],seat[i-1])
        top = [(581,1301,-1996),(581,1321,-2196),(641,1321,-2196),(641,1301,-1996)]
        band('paint',seat+seat[:1],top+top[:1])
        blade = [(581,1332,-1996),(581,1352,-2196),(641,1352,-2196),(641,1332,-1996)]
        # Continue the inboard wall under the raised span.
        for i in (0,2,3):
            paint(top[i-1],top[i],blade[i],blade[i-1])
        paint(*blade)
        section = [top[0],top[1],blade[1],blade[0]]
        for a,b in zip(section,section[1:]+section[:1]):
            paint(a,b,(0,b[1]+43,b[2]-12),(0,a[1]+43,a[2]-12))
    else:
        paint(back[1],r1,r2,corner)

        lip0,lip1 = (0,1089,-2050),(414,1094,-2040)
        cap0,cap1 = (0,1122,-2200),(456,1120,-2195)
        paint(back[1],back[0],lip0)
        paint(back[1],lip0,lip1)
        paint(back[1],lip1,r1)
        fan('paint',cap1,lip1,lip0,cap0,r0,r1,lip1)

    mirror = [(x,h,515-.52*(x-810)) for x,h in
              [(812,951),(1004,961),(1010,1074),(835,1099)]]
    cap = (888,1034,639)
    foot = (790,943,595)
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


    def upper(x,h):
        return nose.point(0,x,h)[2]

    fore = panel(front_rim,.115)
    aft = panel(rear_rim,-.147)
    one = (1,)
    inset('grille',upper,[(-378,651),(-311,536),(311,536),(378,651),(327,693),(-327,693)],4,one)
    inset('grille',fore,[(-468,291),(468,291),(410,397),(-410,397)],4,one)
    inset('grille',fore,[(543,473),(639,294),(787,293),(787,502),(565,502)],5)
    inset('accent',lambda x,h:tail.point(0,x,h)[2],[(-319,910),(319,910),(246,731),(-246,731)],-4,one)
    inset('accent',aft,[(-356,305),(356,305),(356,445),(-356,445)],-4,one)
    inset('accent',aft,[(360,305),(668,303),(657,445),(360,445)],-4)
    for x in (497,590):
        inset('metal',aft,[(x-39,305),(x+39,305),(x+35,360),(x-35,360)],-8)
        inset('grille',aft,[(x-29,305),(x+29,305),(x+25,351),(x-25,351)],-12)

    # Turn the faceted metre-scale Blender model into indexed game coordinates.
    finish = '2064be' if sti else '92aaba'
    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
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

    # Only the two mirror feet enter the frame. Check triangles without a shared
    # vertex, so the intentional common edges on the shell don't count as clashes.
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            assert {kind(f),kind(g)}=={'trim','frame'}, ('intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            base = f if kind(f)=='trim' else g
            assert any(tuple(map(abs,game(v)))==foot for v in base.verts), ('unexpected overlap',i,j)
            contacts.add(base.calc_center_median().x>0)
    assert len(contacts)==2, 'detached mirror'
    assert all(-2320<=game(v)[2]<=2275 for v in bm.verts), 'bumper envelope'
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==897.5, 'body width'
    assert 450 <= len(bm.faces) <= 600, code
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
        path = '//../'+ref.name+'.png'
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)
    (out/(code+'.json')).write_text(json.dumps(triangles))
    return triangles,glass_normals,[A,cowl[-1],a2,a3,a4,a5,lintel[1],back[-1],D],w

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
        shared[material] = sorted(first & second)
        if material=='paint':
            sti = sorted(first-second)
            s4 = sorted(second-first)
            assert all(p[2]<-1600 for t in sti+s4 for p in t)
        else:
            assert first==second, material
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
                  'export const vabMesh={...vaShell,paint:vaShell.paint.concat('+indices(sti)+')};',
                  'export const vagMesh={...vaShell,paint:vaShell.paint.concat('+indices(s4)+')};',
                  'export const vaRoofline='+profile(vab[2])+';',
                  'export const vaSideGlass='+profile(vab[3])+';',''])
    (out/'va-mesh.mjs').write_text('\n'.join(lines))


export()
