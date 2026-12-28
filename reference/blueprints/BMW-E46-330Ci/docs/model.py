"""E46 family, millimetres along (lateral, up, forward). Run via tools/blender-bg.py.
Plane intersections and BMesh export adapted from BMW-E87-120i/docs/model.py.
"""
import json
import math
import sys
import tempfile
from pathlib import Path

from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
import bpy
import numpy as np

folder = Path(__file__).absolute().parents[1]

sys.path.insert(0,str(Path(__file__).resolve().parent))
from e46_refs import variants, dimensions, view_scales, axle_span

body, late, code = variants[folder.name]
m3 = body.startswith('M3')
cabrio = body.endswith('Cabriolet')
coupe, wagon, compact = body=='Coupe' or m3 or cabrio, body=='Touring', body=='Compact'
axle = axle_span(body)/2
length, breadth, height, overhang = dimensions[body]
half = breadth/2
arch_end = axle+378
fore = axle+overhang
aft = length-fore
shift = fore-2130.5
out = (Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv
       else Path(tempfile.mkdtemp(prefix=code+'-')))
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

refs = bpy.data.collections.new('BMW E46 • '+body+' • '+code)
scene.collection.children.link(refs)
q = math.pi/2
planes = {
    'front': ((q,0,0),(0,2.5,0)),
    'rear': ((q,0,2*q),(0,-2.5,0)),
    'side': ((q,0,q),(-1.2,0,0)),
    'top': ((0,0,q),(0,0,-.04)),
}
for name,u,v,scale in view_scales(folder):
    angles,location=planes[name]
    pic = bpy.data.images.load(str(folder/(name+'.png')))
    w,h = pic.size
    ref = bpy.data.objects.new(name, None)
    refs.objects.link(ref)
    ref.empty_display_type = 'IMAGE'
    ref.data = pic
    ref.location = location
    ref.rotation_euler = angles
    ref.empty_image_offset = (-u/w, v/h-1)
    ref.empty_display_size = max(w,h)/(1000*scale)
    ref.empty_image_depth = 'BACK'
    ref.empty_image_side = 'FRONT'
    ref.show_empty_image_perspective = False
    ref.show_empty_image_only_axis_aligned = True
    ref.hide_render = ref.hide_select = True
    ref.color[3] = .62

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

def paint(*p):
    face('paint',*p)

# All photographs are perspective. Only the four corresponding orthographic
# drawings and the E46 specifications determine dimensions.
def solve(fn,lo=0,hi=1000):
    a,b=fn(lo),fn(hi)
    return lo+(hi-lo)*a/(a-b)


sill = 150 if late or m3 else 163
chin_height = 150 if late or m3 else 188
arch_fold = 1553 if m3 else 1511 if late else 1533
# Peak width on the M3 occurs at the arches, not along the door.
waist = 846 if m3 else half
def crease(z):
    return (854 if coupe else 883 if compact else 862)-.030*z

def width(z):
    if m3:
        return waist-.002*(z+axle)+.042*min(0,z+axle)-.062*max(0,z-arch_fold)
    return waist-.0035*(z+axle)+(.122 if late else .106)*min(0,z+axle)-.072*max(0,z-arch_fold)

def flank(z,h):
    return width(z)+(-.004 if m3 else .070)*(h-crease(z))

def side(z,h):
    return flank(z,h),h,z

def shoulder(z,h):
    return waist-(.002 if m3 else .0035)*(z+axle)-2.57*(h-crease(z))

def pillar(z,h):
    if coupe:
        return 757-.465*(h-939)-.002*z,h,z
    return 760-(.395 if wagon else .416)*(h-939)-.002*z,h,z

def belt(z):
    return pillar(z,solve(lambda h:shoulder(z,h)-pillar(z,h)[0]))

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


# Outer planes pass through the arch fold. Each lamp is cut from the
# adjoining planes, including its far-side return in the garage view.
front_rim = [(0,515,2130.5),(230,515,2130.5),(591,515,2020.5),(767,515,1896.5)] if late else [
             (0,526,2116),(268,526,2116),(633,526,1991),(751,526,1910)]
if m3:
    front_rim = [(0,504,fore),(232,504,fore),(590,504,2027),(761,504,1903)]
elif not coupe:
    front_rim = [(x,h,z+shift) for x,h,z in front_rim]
F = side(arch_fold,767 if m3 else 718 if late else 729)
# The facelift has a level shelf below the lenses. Match the two
# lamp-seat slopes to the bumper so the shelf stays planar at each bend.
inner_rake,outer_rake = (-.244,-.72)
if late:
    inner_rake,outer_rake = [(b[2]-a[2])/(b[0]-a[0])
                             for a,b in zip(front_rim[1:3],front_rim[2:4])]
seam_x = 612 if late else 608
nose = End(1,(302,600,2036+shift,-.104,-.28),(302,600,2036+shift,inner_rake,-.28),
           (seam_x,600,2036+shift+inner_rake*(seam_x-302),outer_rake,-.28),
           (*F,-2.08,-.675) if late else (*F,-1.85,-.415))
tail = End(-1,(350,730,2280,-.052,-.066),(350,730,2280,-.220,-.066),
           (750,730,2040,-1.94,-.12))
rear_rim = [(0,620,-2357.5),(350,620,-2357.5),(567,620,-2313),
            (735,620,-2204)] if late else [(0,620,-2357.5),(350,620,-2357.5),
            (620,620,-2320),(743,620,-2245)]

if m3:
    rear_rim = [(0,620,-aft+14),(350,620,-aft+14),(623,620,-aft+64),(734,620,-aft+141)]
elif not coupe:
    # E46/3 is nearly vertical behind the load floor. E46/5 has a much
    # shorter lamp return, leaving clearance over the rear wheel opening.
    if compact:
        tail = End(-1,(350,730,2080,-.042,-.08),(350,730,2080,-.210,-.08),
                   (750,730,1943,-1.38,-.18))
        rear_rim = [(0,620,-aft),(350,620,-aft),(635,620,-2102),(761,620,-2020)]
    else:
        tail = End(-1,(350,730,aft-63,-.046,-.05),(350,730,aft-63,-.195,-.05),
                   (750,730,2198 if wagon else 2125,-1.35 if wagon else -1.74,-.10))
        rear_rim = [(0,620,-aft),(350,620,-aft),(625,620,-aft+38),(755,620,-aft+127)]

def at_divider(left,right):
    # Longitudinal section through the paint between the Compact lamps.
    t=(490-left[0])/(right[0]-left[0])
    return tuple(u+t*(v-u) for u,v in zip(left,right))

def bevel(end,rim,y,outer=None,return_z=None):
    # The ledge turns independently of the lamp bed. Intersect each
    # sloping face with the next crease so no diagonal shows in the paint.
    a = end.point(0,0,y)
    b = intersect(a,*rim[:2],lambda h:end.joint(1,h))
    c = intersect(b,*rim[1:3],lambda h:end.joint(2,h))
    fan('paint',a,b,rim[1],rim[0])
    paint(b,*([at_divider(b,c)] if compact and end is nose else []),c,rim[2],rim[1])
    if end is nose:
        rim.append(side(1802 if m3 else 1758,rim[0][1]))
        e = intersect(c,*rim[2:4],lambda h:end.joint(3,h))
        d = intersect(e,*rim[3:5],lambda h:end.point(3,781 if late else 770,h))
        paint(c,e,rim[3],rim[2])
        paint(e,d,rim[4],rim[3])
        paint(F,d,rim[4])
        return a,b,c,e,d
    # The coupé bumper rolls back towards the arch below the lamp.
    d = end.edge(flank,outer)
    rim.append(side(return_z,rim[0][1]))
    paint(c,rim[2],rim[3])
    fan('paint',rim[3],c,d,rim[4])
    return a,b,c,d


shelf_faces = set()

def level_shelf(rim):
    # Keep the reveal level across the kidneys and both lamp beds.
    # The bumper bends at different stations, so split each ruled panel.
    h = 544
    top = [nose.point(0,0,h), *(nose.joint(i,h) for i in range(1,4)),
           nose.point(3,770,h)]
    rim.append(side(1802 if m3 else 1758,rim[0][1]))
    start = len(faces)
    for i,(a,b) in enumerate(zip(top,top[1:])):
        chain = [at_divider(a,b),b] if compact and i==1 else [b]
        fan('paint',rim[i],a,*chain,rim[i+1])
    points = list(vertices)
    shelf_faces.update(frozenset(points[i] for i in f) for f in faces[start:])
    paint(F,top[-1],rim[-1])
    return top


front_low = bevel(nose,front_rim,530) if late else level_shelf(front_rim)
rear_low = bevel(tail,rear_rim,647,694,-1870 if compact else -2160 if wagon else -2065 if not coupe else -1938 if late else -2050)
A,D = belt(779),belt({'Coupe':-1660,'Sedan':-1730,'Touring':-2085,'Compact':-1685}['Coupe' if coupe else body])
K = side(-axle,crease(-axle))

def rear_crease(z):
    return solve(lambda h:flank(z,h)-shoulder(z,h))

# At the top of the light the boot lid rolls forward onto a short bevel.
brow = 947 if compact else 923 if wagon else 944 if not coupe else 909
lip = End(-1,*[(x,brow,-tail.point(i,x,brow)[2],slope,rake)
               for i,((x,_,_,slope,_),rake) in enumerate(zip(tail.planes,(-.34,-.34,-.54)))])
return_edge = tail.edge(flank,brow)
R = lip.edge(flank,rear_crease)
# Follow the narrowing centre of the bonnet down to the inner lamp
# corners. The wing rolls off well before the top of the wheel arch.
cowl = [(0,958,928),(400,953,894),(709,939,800)]
if not coupe:
    cowl = [(0,975,919),(400,970,885),(712,951,796)]
f0,f1 = nose.point(0,0,731 if coupe else 746),nose.joint(1,722 if coupe else 735)
rise,crown = (0,801,1830),(0,886,1410)
rib = intersect(f0,f1,rise,lambda h:(380,h,1800))
high = intersect(rise,rib,crown,lambda h:(500,h,1410))
wing = (710,836,1380) if m3 else (680,830,1440) if late else (715,824,1360)
rail = side(780,crease(780))


def lights(group,low,high,bottom,top):
    # Cut the lens out of its host planes and keep every outline edge.
    if low[0]!=low[1]:
        paint(low[0],low[1],high[1],high[0])
    paint(low[1],high[1],top[0][0],bottom[0][0])
    for i,(lo,hi) in enumerate(zip(bottom,top),1):
        face(group,*lo,*hi[::-1])
        paint(low[i],*lo,low[i+1])
        paint(high[i],*hi,high[i+1])
    paint(low[-1],high[-1],top[-1][-1],bottom[-1][-1])


a,b = nose.joint(2,565 if late else 580),nose.joint(2,708 if late else 705)
c,e = nose.joint(3,591 if late else 580),nose.joint(3,707 if late else 700)
def lens(x,h):
    return nose.point(1,x,h)
def turn(x,h):
    return nose.point(3,x,h)
tip = turn(772,657) if late else turn(768,620)
if late:
    # The dip is under the outer reflector. Its lip rises again before
    # the return, leaving a strip of paint below the far corner.
    bottom = [[lens(312,580),lens(565,586),a],
              [a,nose.point(2,681,572),c],[c,turn(747,605),tip]]
    top = [[lens(350,656),lens(392,696),lens(451,704),b],[b,e],
           [e,turn(764,688),tip]]
else:
    bottom = [[lens(310,592),lens(408,578),lens(491,600),lens(570,576),a],
              [a,c],[c,turn(759,584),tip]]
    top = [[lens(344,673),lens(382,698),lens(436,707),b],[b,e],
           [e,turn(740,683),turn(762,650),tip]]
f2,f3 = nose.joint(2,712),e
if compact:
    # The E46/5 has a round inner lamp isolated by paint. The larger
    # outer lens and its indicator share a single silhouette at the fold.
    P,Q=at_divider(*front_low[1:3]),at_divider(f1,f2)
    paint(*front_low[:2],f1,f0)
    circle=[lens(415+56*math.cos(i*math.pi/5),645+56*math.sin(i*math.pi/5)) for i in range(10)]
    face('head',*circle)
    paint(front_low[1],P,circle[0],*circle[9:4:-1])
    paint(f1,Q,*circle[:6])
    # Use the edges of the first lamp to close its surround.
    paint(front_low[1],circle[5],f1)
    paint(P,Q,circle[0])
    a,b=nose.joint(2,573),nose.joint(2,706)
    c,e=nose.joint(3,609),nose.joint(3,687)
    tip=turn(765,622)
    bottom=[[lens(506,623),lens(531,589),lens(568,570),a],
            [a,nose.point(2,654,610),c],[c,tip]]
    top=[[lens(510,668),lens(536,698),lens(561,706),b],[b,e],[e,turn(750,671),tip]]
    lights('head',(P,P,*front_low[2:]),(Q,Q,f2,e,F),bottom,top)
    f3=e
else:
    if not coupe:
        # Four-door cars have a higher lower edge and an independent
        # indicator sweep. Front sheet metal is common with the Touring.
        a,b=nose.joint(2,588 if late else 584),nose.joint(2,722 if late else 711)
        c,e=nose.joint(3,622 if late else 576),nose.joint(3,722 if late else 703)
        f2,f3=nose.joint(2,728),e
        tip=turn(767,667) if late else turn(765,620)
        bottom=[[lens(322,596),lens(409,586),lens(487,607),lens(559,584),a],
                [a,c],[c,turn(752,644 if late else 582),tip]]
        top=[[lens(352,660 if late else 667),lens(405,696 if late else 706),lens(470,706 if late else 710),b],[b,e],
             [e,turn(752,711 if late else 667),tip]]
    lights('head',front_low,(f0,f1,f2,f3,F),bottom,top)

if coupe:
    back = [(0,1044,-1838),(400,1040,-1790),(620,1050,-1700)]
    r0,r1 = lip.point(0,0,1000),lip.joint(1,996)
    r2 = lip.joint(2,986.546)
    corner = intersect(back[1],r1,r2,lambda h:lip.edge(shoulder,h))
else:
    back = ([(0,1002,-2240),(400,1000,-2228),(685,995,-2194)] if wagon else
            [(0,1046,-1920),(400,1041,-1893),(614,1040,-1760)] if compact else
            [(0,1070,-1922),(400,1066,-1875),(625,1052,-1780)])
    top_y=990 if wagon else 1050 if compact else 1038
    r0,r1 = lip.point(0,0,top_y),lip.joint(1,top_y-5)
    corner=lip.edge(shoulder,995 if wagon else 1001 if compact else 994)
    r2=lip.joint(2,top_y-14)
a,b = tail.joint(2,705),tail.joint(2,892)
tip = tail.point(2,753,757)

ledge = [tail.point(0,0,brow),tail.joint(1,brow),tail.joint(2,brow),return_edge]
paint(ledge[0],ledge[1],r1,r0)
paint(ledge[1],ledge[2],r2,r1)
paint(ledge[2],return_edge,R,corner,r2)
if compact:
    # Steeper than either saloon lamp, inset from the edge of the hatch.
    a,b=tail.joint(2,696),tail.joint(2,936)
    tip=tail.point(2,786,744)
    lights('tail',rear_low,ledge,[
        [tail.point(1,522,696),a],[a,tail.point(2,783,696),tip]
    ],[
        [tail.point(1,604,920),tail.point(1,629,936),b],
        [b,tail.point(2,731,885),tip]
    ])
elif not coupe:
    a,b=tail.joint(2,681),tail.joint(2,brow-10)
    u=426 if wagon else 368
    tip=tail.point(2,759,748)
    lights('tail',rear_low,ledge,[
        [tail.point(1,u,697),tail.point(1,u+20,681),a],
        [a,tail.point(2,741,689),tip]
    ],[
        [tail.point(1,u+28,817 if wagon else 824),tail.point(1,536,824),
         tail.point(1,568,brow-28),tail.point(1,605,brow-10),b],
        [b,tail.point(2,734 if wagon else 707,brow-42),tip]
    ])
else:
    lights('tail',rear_low,ledge,[
    [tail.point(1,354,719),tail.point(1,395,705),a],
    [a,tail.point(2,747,709),tip]
],[
    [tail.point(1,382,810),tail.point(1,403,835),tail.point(1,515,835),tail.point(1,552,898),b],
    [b,tail.point(2,718,852),tip]
])

def rear_floor(z):
    return sill-(.036 if late else .046 if m3 else .076)*(z+990)

def panel_z(x,rim):
    a,b = rim[2:4]
    return a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])

def panel_depth(rim,rake):
    def depth(x,h):
        x = abs(x)
        for a,b in zip(rim,rim[1:]):
            if x<=b[0]:
                return a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])+rake*(h-a[1])
        raise ValueError(x)
    return depth

def lower_edge(rim,rake,floor):
    def base(p):
        x,y,z = p
        d = solve(lambda t:t-z-rake*(floor(t)-y))
        return x,floor(d),d
    line = list(map(base,rim[:-1]))
    end = arch_end if rim is front_rim else -arch_end
    line.append(side(end,floor(end)))
    if rim is front_rim:
        # Intersect each bumper section with the return to the wheel arch.
        def section(h,offset):
            row = [(x,h,z+offset) for x,y,z in rim[:3]]
            row.append(intersect(*rim[-2:],line[4],lambda x:(x,h,panel_z(x,rim)+offset)))
            return row
        if m3:
            # The centre duct has a returned edge and a recessed grille.
            # The chin under the fog pockets rolls out towards the ground.
            mid = section(213,(213-rim[0][1])*rake)
            line[:3] = section(chin_height,-31)[:3]
            line[:2] = [(x,177,z) for x,y,z in line[:2]]
            x = rim[3][0]-18
            line[3] = (x,chin_height,panel_z(x,rim)-31)
            for i in range(3):
                fan('paint',mid[i],mid[i+1],line[i+1],line[i])
            paint(rim[2],rim[3],mid[3],mid[2])
            paint(rim[3],rim[4],line[4],mid[3])
            project = panel_depth(rim,rake)
            mouth = [(0,224),(232,224),(299,230),(342,258),(391,382),
                     (379,405),(232,405),(0,405)]
            edge = [(x,h,project(x,h)) for x,h in mouth]
            inner = [(0,243,2034),(276,243,2034),(349,388,2034),(0,388,2034)]
            paint(rim[0],rim[1],edge[6],edge[7])
            paint(mid[0],mid[1],edge[1],edge[0])
            paint(mid[1],mid[2],*edge[3:0:-1])
            paint(mid[2],rim[2],edge[4],edge[3])
            paint(rim[2],rim[1],*edge[6:3:-1])
            fan('paint',inner[1],inner[0],*edge[:5],inner[2])
            fan('paint',inner[2],*edge[4:],inner[3])
            face('trim',*inner)
        elif compact and late:
            # The hatch has a single rounded undercut across the full chin,
            # without the projecting corners of the saloon air dam.
            mid = section(222,(222-rim[0][1])*rake)
            line[:3] = section(chin_height,-67)[:3]
            x = rim[3][0]-23
            line[3] = (x,chin_height,panel_z(x,rim)-67)
            for i in range(3):
                paint(rim[i],rim[i+1],mid[i+1],mid[i])
                paint(mid[i],mid[i+1],line[i+1],line[i])
            paint(rim[3],rim[4],line[4],mid[3])
        elif late:
            # M II: upright upper apron, recessed waist, projecting lower lip.
            # The lip projects below each fog pocket and tapers into
            # the higher centre opening. Keep a single edge across it.
            mid = section(225,(225-rim[0][1])*rake)
            mid[:2] = section(190,(190-rim[0][1])*rake)[:2]
            line[:2] = mid[:2]
            line[2] = (520,chin_height,2048+shift)
            x = rim[3][0]-9
            line[3] = (x,chin_height,line[2][2]+outer_rake*(x-line[2][0]))
            # The notch under the grille ends in a short, dropped corner.
            notch = (467,190,mid[1][2]+inner_rake*(467-mid[1][0]))
            paint(rim[0],rim[1],mid[1],mid[0])
            paint(rim[1],rim[2],mid[2],notch,mid[1])
            paint(notch,mid[2],line[2])
            paint(rim[2],rim[3],mid[3],mid[2])
            paint(mid[2],mid[3],line[3],line[2])
            paint(rim[3],rim[4],line[4],mid[3])
        else:
            roll = section(481,front_projection)
            mid = section(260,front_projection-221*rake)
            line[:3] = section(chin_height,-79)[:3]
            x = rim[3][0]-30
            line[3] = (x,chin_height,panel_z(x,rim)-79)
            bands = (rim,roll,mid,line)
            for upper,lower in zip(bands,bands[1:]):
                for i in range(3):
                    paint(upper[i],upper[i+1],lower[i+1],lower[i])
            paint(rim[3],rim[4],line[4],mid[3],roll[3])
        paint(line[4],line[3],mid[3])
        if late and not compact:
            line.insert(2,notch)
    elif m3:
        # Upper roll, high point and the kicked-in valance below the rub line.
        band = [(x,419,d-14) for x,y,d in rim[:4]]
        line[:4] = [(x,231,d+62) for x,y,d in rim[:4]]
        for a,b in ((rim,band),(band,line)):
            for i in range(3):
                fan('paint',a[i],a[i+1],b[i+1],b[i])
        fan('paint',rim[4],rim[3],band[3],line[3],line[4])
    else:
        line[-2] = intersect(*rim[-2:],line[-1],lambda x:(x,*base((x,rim[2][1],panel_z(x,rim)))[1:]))
        for i in range(len(rim)-1):
            paint(rim[i],rim[i+1],line[i+1],line[i])
    return line

front_projection = fore-front_rim[0][2]
apron_rake = .082 if m3 else .135 if late else .120
toe = lower_edge(front_rim,apron_rake,lambda z:chin_height)
heel = lower_edge(rear_rim,-.168,rear_floor)

# Size the cutouts for steering and the largest optional wheel package.
# A triangular inner wall leaves the high point inboard of the tyre.
# Both sides of the opening stay clear through lock at the 40 mm drop.
flare_normals, flare_faces = {}, set()
def arch(z,inner,span,apex,heights,offsets):
    if m3:
        heights[1]=heights[5]=493
        offsets[1],offsets[5]=375,-375
    lip = [side(z+dz,h) for h,dz in zip(heights,offsets)]
    a = (inner,heights[0],z+span)
    b = (inner,heights[-1] if z>0 else rear_floor(z-span),z-span)
    u = (*apex,z)
    k = -1 if z>0 else 0
    x,y,t = lip[k]
    seam = side(t,254 if late else 333-.035*t)
    lip[k] = (x+(.365 if late else .163)*(seam[1]-y),y,t)
    root = lip[:]
    if m3:
        # The wheel opening is pulled out from an independently sized
        # shoulder. Both ends taper back to the sill, leaving the door inset.
        for i in range(1,6):
            delta = offsets[i]
            rise = (0,27,46,52,46,27,0)[i]
            root[i] = side(arch_fold if z>0 and i==2 else z+delta*1.105,heights[i]+rise)
            x,h,t=lip[i]
            lip[i] = ((883 if z>0 else 890)-(0,13,4,0,4,13,0)[i],h,t)
        # Blend the radial lip into the shoulder. Limit the normals to
        # the return itself so that the door, sill and liners stay flat.
        for row,weight in ((root+[seam],.15),(lip,.66)):
            for x,h,t in row:
                for side_sign in (-1,1):
                    p=tuple(round(a,3) for a in (side_sign*x,h,t))
                    normal=np.array([side_sign,weight*(h-334)/390,weight*(t-z)/390])
                    flare_normals[p]=normal/np.linalg.norm(normal)
        start=len(faces)
        for i in range(6):
            a0,a1=root[i:i+2]
            if z>0 and i==5:
                paint(lip[i],a0,seam)
            elif z<0 and i==0:
                paint(lip[i+1],a1,seam)
            else:
                fan('paint',a0,a1,lip[i+1],lip[i])
        flare_faces.update(frozenset(f) for f in faces[start:])
    if cabrio and z<0:
        # Leave a level well under the tonneau, above the rear tyres.
        crown = 713 if m3 else 698
        u,v = (inner,crown,z+255),(inner,crown,z-345)
        fan('trim',a,lip[0],seam,lip[1],u)
        fan('trim',b,lip[-1],lip[-2],v)
        fan('trim',u,lip[1],lip[2],lip[3],v)
        fan('trim',v,lip[3],lip[4],lip[5])
        fan('trim',a,u,v,b)
    else:
        fan('trim',a,lip[0],*([seam] if z<0 else []),lip[1],u)
        fan('trim',b,lip[-1],*([seam] if z>0 else []),lip[-2],u)
        fan('trim',u,*lip[1:-1])
        face('trim',a,b,u)
    return root,[lip[0],a,b,lip[-1]],seam


# The narrower four-door fender needs the extra rise under the leading
# fold at full steering lock with the optional 18-inch staggered tyres.
front_arch = 679 if m3 else (687 if coupe else 695) if late else 676
front,front_base,front_sill = arch(axle,380,425 if m3 else 378,(21,889) if m3 else (100,877),
    [chin_height,462,front_arch,721 if m3 else 708,663 if m3 else 652,462,sill],[378,365,arch_fold-axle,0,-211,-365,-378])
rear,rear_base,rear_sill = arch(-axle,510,457 if m3 else 510,(185,952) if m3 else (365,928),
    [sill,460,661 if m3 else 650,715 if m3 else 706,661 if m3 else 650,460,rear_floor(-arch_end)],[378,365,205,0,-205,-365,-378])
paint(front_rim[-1],*front[:3],F)
paint(F,rail,K,*rear[3:0:-1],rear_sill,front_sill,*front[5:1:-1])
paint(front_sill,rear_sill,rear[0],front[-1])
paint(K,R,return_edge,rear_low[-1],rear_rim[-1],*rear[:2:-1])
if m3:
    fan('trim',front_base[1],front_base[0],*toe[::-1],(0,chin_height,arch_end))
elif late:
    fan('trim',front_base[1],front_base[0],*toe[:0:-1])
    face('trim',front_base[1],toe[1],toe[0],(0,chin_height,arch_end))
else:
    face('trim',*toe[::-1],(0,chin_height,arch_end),front_base[1],front_base[0])
front_centre = (0,sill,axle-378)
rear_centre = (0,*rear_base[1][1:])
rear_end = (0,*rear_base[2][1:])
face('trim',(0,chin_height,arch_end),*front_base[1:3],front_centre)
face('trim',front_centre,*front_base[2:],*rear_base[:2],rear_centre)
face('trim',rear_centre,*rear_base[1:3],rear_end)
if m3:
    fan('trim',rear_base[2],rear_base[3],*heel[::-1],rear_end)
else:
    face('trim',rear_end,*rear_base[2:],*heel[::-1])
paint(rail,K,R,corner,D,A)
fan('paint',wing,F,rail,A,cowl[2],high,rib)
if late:
    # Two additional stations between the arch and the lamp brow
    # carry the change in slope visible in the low ADAC quarter view.
    bend = (646,775,1740)
    roll = (683,741,1815)
    fan('paint',bend,wing,rib,f2,roll,F,wing)
    fan('paint',roll,f2,f3,F)
else:
    fan('paint',wing,rib,f2,f3,F)
paint(high,cowl[1],cowl[2])
paint(rib,f2,*([Q] if compact else []),f1)
paint(rib,f1,f0,rise)
if m3:
    # Closed S54 power dome. The raised centre broadens toward the cowl.
    # Cross-sections at Z=1650, 1410 and 1110 follow the measured fall-off.
    crest = [(0,856,1650),(0,901,1410),(0,939,1110)]
    edge = [(139,851,1650),(196,896,1410),(237,935,1110)]
    valley = [(211,838,1650),(282,882,1410),(331,929,1110)]
    start=len(faces)
    fan('paint',rise,crest[0],edge[0],valley[0],rib)
    for i in range(2):
        for p,q in ((crest,edge),(edge,valley)):
            fan('paint',p[i],q[i],q[i+1],p[i+1])
    fan('paint',valley[1],valley[0],rib,high,cowl[1],valley[2])
    fan('paint',cowl[0],crest[2],edge[2],valley[2],cowl[1])
    dome_faces = faces[start:]
else:
    paint(rib,rise,crown,high)
    paint(crown,high,cowl[1])
    paint(crown,cowl[1],cowl[0])

dy = 0 if cabrio else height-1369
wind = ([(0,1287,163),(567,1265,117)] if cabrio else
        [(0,1310+dy,175),pillar(114,1292+dy)])
def screen(bottom,top,centre,outer):
    # A second row across the glass carries the crown out to both sides.
    fan('glass',centre,bottom[0],bottom[1],outer,top[0])
    fan('glass',outer,bottom[1],bottom[2],top[1],top[0])


if cabrio:
    screen(cowl,wind,(0,1141,550),(403,1131,506))
else:
    screen(cowl,wind,(0,1151+dy*.7,552),(406,1142+dy*.7,509))

def strip(group,a,b):
    for i in range(len(a)-1):
        fan(group,a[i],a[i+1],b[i+1],b[i])

if cabrio:
    # An open four-seat tub. The header wraps continuously around the
    # aperture. Only the windscreen spans the opening, with no roof glass.
    outer = [A,(606,1299,97),(0,height,134)]
    inner = [cowl[-1],wind[1],wind[0]]
    sill_line = [(686,888,584),(686,953,-1185)]
    post = [(713,881,673),(600,1294,48),(0,height-6,84)]
    inside = [(686,909,635),(562,1257,77),(0,1280,116)]
    strip('frame',outer,inner)
    strip('frame',outer,post)
    strip('frame',post,inside)
    strip('frame',inside,inner)
    # Dashboard and door caps, down to the footwell.
    a,b=sill_line
    fan('frame',a,A,post[0],inside[0])
    dash = [(0,900,535),(400,894,547),a]
    fan('trim',a,inside[0],cowl[2],cowl[1],dash[1])
    fan('trim',dash[0],dash[1],cowl[1],cowl[0])
    fan('paint',D,A,a,b)
    back = [(0,1016,-1818),(400,1014,-1790),(638,1009,-1700)]
    strip('paint',back,[r0,r1,r2])
    paint(back[2],r2,corner)
    paint(D,corner,back[2])
    # Padded lip behind the back seats and the raised tonneau.
    roll = [(0,1001,-1247),(493,998,-1236),b]
    # A padded tonneau follows the rear head restraints. Its narrow rear
    # return matches the paint and swings with the upholstered part.
    cushion = [(0,1017,-1742),(408,1013,-1712),back[2]]
    strip('seat',cushion,roll)
    strip('paint',back[:2],cushion[:2])
    paint(back[1],back[2],cushion[1])
    paint(b,D,back[2])
    footwell = [(0,290,500),(605,290,500),(605,290,-819),(0,290,-819)]
    fan('trim',footwell[0],*dash,footwell[1])
    strip('trim',sill_line,footwell[1:3])
    fan('trim',footwell[3],*roll,footwell[2])
    face('trim',*footwell)
    # Low polygon bucket backs and integrated head restraints. The rear
    # pair sits closer to the belt line, behind the front pair.
    def seat(x,rows):
        # Lower corners and the head restraint meet along narrow crests.
        rings=[[(x-w,h,t),(x+w,h,t),(x,h,t-depth)] for h,w,t,depth in rows]
        face('seat',*rings[0])
        for a0,a1 in zip(rings,rings[1:]):
            strip('seat',a0+a0[:1],a1+a1[:1])
        face('seat',*rings[-1])
    seat(300,[(344,211,-158,214),(892,192,-312,138),(1101,101,-373,101)])
    seat(303,[(362,236,-681,140),(931,224,-987,126),
              (1065,113,-1050,111)])
    w=[]
else:
    peak = [(0,height-12,-107),(0,height,-470)]
    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))

    a2 = wind[1]
    a3 = roof_edge(*wind,peak[0],peak[0][2])
    a4 = roof_edge(*peak,a3,peak[1][2])

    def post(z,h):
        return intersect(a5,D,back[-1],lambda x:(x,h,z))


    # Each hatch has its own rear header and rear-glass rake.
    header_z, header_h, edge_z, post_z = {
        'Coupe': (-1200,1311,-1070,-1135),
        'Sedan': (-1260,1359,-1135,-1198),
        'Touring': (-1860,1369,-1675,-1780),
        'Compact': (-1230,1342,-1110,-1170),
    }['Coupe' if coupe else body]
    header=(0,header_h,header_z)
    a5=roof_edge(peak[1],a4,header,edge_z)
    lintel=[header,intersect(peak[1],a4,header,lambda h:post(post_z,h))]
    fan('paint',back[1],back[0],r0,r1)
    if coupe:
        paint(back[1],r1,r2,corner)
    else:
        fan('paint',back[1],r1,r2,corner)
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])
    if coupe:
        screen(back,lintel,(0,1195,-1511),(396,1186,-1460))
    else:
        def rear_bow(p,q):
            return p[0],(p[1]+q[1])/2+15,(p[2]+q[2])/2-20
        screen(back,lintel,rear_bow(back[0],header),rear_bow(back[1],(400,header_h-12,header_z+35)))

    # Side openings measured between the A-pillar, roof rail and the return
    # at the C/D pillar. One continuous glass surface per side.
    window = {
        'Coupe': [(652,899),(205,1187),(-35,1267),(-279,1306),(-615,1302),
                  (-919,1268),(-1160,1187),(-1345,1066),(-1370,1028),(-1312,950)],
        'Sedan': [(653,910),(202,1205),(-35,1309),(-290,1334),(-665,1336),
                  (-980,1309),(-1197,1235),(-1345,1138),(-1374,1087),(-1304,968)],
        'Touring': [(655,910),(202,1205),(-35,1302),(-290,1328),(-906,1328),
                    (-1390,1311),(-1640,1280),(-1790,1176),(-1900,1033),(-1878,989)],
        'Compact': [(648,935),(196,1233),(-40,1310),(-306,1338),(-665,1333),
                    (-945,1309),(-1170,1251),(-1375,1144),(-1415,1089),(-1340,993)],
    }['Coupe' if coupe else body]
    w=[pillar(z,h) for z,h in window]
    face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
    face('frame',a3,a4,a5,w[5],w[4],w[3])
    face('frame',a5,D,w[9],w[8],w[7],w[6],w[5])
    face('frame',D,A,w[0],w[9])
    face('frame',cowl[-1],A,a2)


    # A single uninterrupted pane with a shallow crown on each side.
    centre = pillar(-610 if wagon else -390,1110+dy/2)
    fan('glass',(centre[0]+17,*centre[1:]),*w,w[0])

    face('roof',wind[0],a2,a3,peak[0])
    face('roof',*peak,a4,a3)

    face('roof',peak[1],a4,a5,lintel[1],lintel[0])
    face('frame',D,a5,lintel[1],back[-1])

mirror = [(x,h,485-.46*(x-806)) for x,h in
          ([(797,907),(942,923),(962,977),(831,1009)] if m3 else
           [(809,905),(970,914),(959,1001),(822,1008)])]
cap = (901,955,564)
foot = (751,923,663) if cabrio else (777,885,615)
if not coupe:
    mount = 896 if not compact else 921
    mirror = [(x,h+mount-885,z) for x,h,z in mirror]
    cap = (901,mount+70,564)
    foot = (pillar(615,mount)[0]-4,mount,615)
face('mirror',*mirror)
fan('housing',cap,mirror[1],mirror[2],mirror[3])
fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

# Kidneys, plate and lower apertures are shallow appliqués, with a new plane at
# each bumper fold. The lamps above are solid parts of the shell itself.
def inset(group,project,outline,offset,sides=(1,-1)):
    face(group,*[(x,y,project(x,y)+offset) for x,y in outline],sides=sides)

def kidney(x,h):
    return nose.point(0,x,h)[2]

# The bright surround separates the two kidney openings from the bonnet.
outline = ([(8,679),(16,591),(45,564),(205,564),(261,591),
            (288,659),(270,705),(40,704)] if late else
           [(10,680),(17,591),(43,564),(195,564),(247,592),
            (273,659),(261,694),(200,710),(39,704)])
if m3:
    outline=[(10,680),(20,583),(47,561),(196,561),(250,589),(279,672),(255,705),(35,704)]
elif compact:
    outline=[(9,688),(12,596),(37,556),(190,556),(225,580),(265,684),(249,710),(37,710)]
inset('metal',kidney,outline,3)
inset('grille',kidney,[(141+.897*(x-141),633+.85*(y-633)) for x,y in outline],6)
front_panel = panel_depth(front_rim if late or m3 else [(x,481,z+front_projection) for x,_,z in front_rim],apron_rake)
def opening(points):
    inset('grille',front_panel,points,4)

bottom_y,top_y = (232,405) if late else (262,354)
centre_x = front_rim[1][0]
if not m3:
    inset('grille',front_panel,[(-centre_x,bottom_y),(centre_x,bottom_y),(centre_x,top_y),(-centre_x,top_y)],4,sides=(1,))

if m3:
    opening([(463,271),(511,376),(590,376),(590,271)])
    opening([(590,271),(687,271),(724,297),(724,347),(694,376),(590,376)])
    inset('fog',front_panel,[(664+45*math.cos(i*math.pi/3),332+47*math.sin(i*math.pi/3))
                           for i in range(6)],7)
    # A single dark cut on each front wing. The body-colour moulding
    # below the gill stays part of the door.
    face('accent',*[(flank(z,h)+3,h,z) for z,h in
                    [(946,728),(870,661),(675,665),(675,726)]])
elif compact and late:
    opening([(centre_x,232),(282,239),(336,405),(centre_x,405)])
    opening([(393,245),(591,245),(591,389),(420,397)])
    opening([(591,245),(698,259),(721,289),(706,361),(591,389)])
    inset('fog',front_panel,[(630+34*math.cos(i*math.pi/4),322+34*math.sin(i*math.pi/4))
                            for i in range(8)],7)
elif late:
    opening([(centre_x,232),(323,238),(365,267),(406,405),(centre_x,405)])
    opening([(485,252),(591,252),(591,380),(524,365)])
    opening([(591,252),(717,266),(753,305),(739,380),(591,380)])
    inset('fog',front_panel,[(685+44*math.cos(i*math.pi/4),321+44*math.sin(i*math.pi/4))
                            for i in range(8)],7)
elif compact:
    opening([(centre_x,262),(572,270),(603,299),(591,347),(centre_x,354)])
    inset('fog',front_panel,[(452,298),(566,298),(566,333),(452,333)],7)
elif not coupe:
    opening([(centre_x,262),(568,270),(611,310),(555,354),(centre_x,354)])
    opening([(450,377),(598,377),(618,419),(482,419)])
    inset('fog',front_panel,[(533,385),(590,385),(590,410),(533,410)],7)
else:
    opening([(centre_x,262),(560,267),(633,294),(633,416),(314,419),(centre_x,354)])
    opening([(633,294),(655,391),(633,416)])

if not coupe:
    # Bumper inserts on the four-door bodies and early hatch. All three
    # body styles carry the rub strip below the door handle.
    if not (compact and late):
        for l,r in zip(front_rim[1:3],front_rim[2:4]):
            left,right=max(l[0],296),r[0]
            inset('accent',front_panel,[(left,439),(right,439),(right,478),(left,478)],4)
        for l,r in zip(rear_rim,rear_rim[1:4]):
            inset('accent',panel_depth(rear_rim,-.168),[(l[0],550),(r[0],550),(r[0],595),(l[0],595)],-4)
    face('accent',*[(flank(z,h)+3,h,z) for z,h in
                    [(971,527),(-963,576),(-971,608),(968,558)]])
if (late or m3) and coupe:
    inset('accent',lambda x,h:tail.point(0,0,h)[2],[(-260,714),(260,714),(260,830),(-260,830)],-4,sides=(1,))
else:
    inset('accent',lambda x,h:tail.point(0,x,h)[2],[(0,714),(260,714),(260,830),(0,830)],-4)

bumper = panel_depth(rear_rim,-.168)
x = rear_rim[2][0]
if m3:
    # Two tight pairs set into the painted valance. Keep the four dark
    # mouths distinct even when the rear is viewed from high above.
    def valance(x,h):
        return -aft+(419-h)*76/188
    inset('grille',valance,[(174,229),(395,229),(370,317),(204,317)],-5)
    for cx in (233,329):
        for group,radius,depth in [('metal',43,-10),('grille',33,-14)]:
            inset(group,valance,[(cx+radius*math.cos(i*math.pi/3),269+radius*math.sin(i*math.pi/3))
                                for i in range(6)],depth)
elif late:
    inset('grille',bumper,[(-350,203),(350,203),(350,344),(-350,344)],-4,sides=(1,))
    inset('grille',bumper,[(350,203),(x,201),(x,344),(350,344)],-4)
    inset('grille',bumper,[(x,201),(684,203),(x,344)],-4)
else:
    inset('grille',bumper,[(-350,362),(350,362),(350,403),(-350,403)],-4,sides=(1,))
    inset('grille',bumper,[(350,362),(x,367),(x,401),(350,403)],-4)

# Generate an editable, metre-scale Blender mesh. Export the triangulated
# BMesh rather than tessellating a second version in the game.

finish = 'a9b4b8' if late else '477699'
colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
              glass='34495b', trim='212832', head='ffffff', tail='e32032',
              mirror='667785', grille='0b1016', accent='212832', metal='939ea5')

if late or m3 or not coupe:
    colors['fog']='ffffff'
if cabrio:
    colors.update(frame='212832',seat='333942')
if not m3:
    dome_faces = set()
else:
    original=list(vertices)
    # The two folds have separate tangent planes on either side.
    dome_faces = {frozenset(original[i] for i in ids) for ids in dome_faces}
    flare_faces = {frozenset(original[i] for i in ids) for ids in flare_faces}
mesh = bpy.data.meshes.new(code)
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
    return kind(f) not in ('accent','grille','metal','fog') and not (cabrio and kind(f)=='glass')
def game(v):
    return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
bm.normal_update()
if cabrio:
    for f in bm.faces:
        if kind(f)=='glass' and f.normal.z<0:
            f.normal_flip()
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
                    assert edge.is_convex, ('glass fold',game(edge.verts[0]))
                    pending.remove(other)
                    pane.append(other)
    glass_normals.update(pane_normals(pane))

triangles = {}
for f in bm.faces:
    group = kind(f)
    if not surface(f) and group!='glass':
        axis = 0 if group=='accent' and abs(f.normal.x)>.95 else 1
        if f.normal[axis]*f.calc_center_median()[axis]<0:
            f.normal_flip()
    tri = [game(v) for v in f.verts]
    triangles.setdefault(group,[]).append(tri)
    assert f.calc_area()>1e-7, ('degenerate face',group,tri)
    if group=='paint' and min(p[2] for p in tri)>1500 and min(p[1] for p in tri)>500:
        assert f.normal.z>-.1, ('inverted brow',tri)
    if group in ('head','tail','mirror'):
        assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
    if group=='roof':
        assert f.normal.z>.8, ('folded roof',tri)
    if group=='frame' and not cabrio:
        assert f.normal.z>0, ('folded window frame',tri)
for e in bm.edges:
    if cabrio and any(kind(f)=='glass' for f in e.link_faces):
        # A single transparent sheet meets a closed section around the
        # windscreen. Check the two uses of each frame edge separately.
        loops=[loop for loop in e.link_loops if surface(loop.face)]
        assert (len(loops)==2 and loops[0].vert!=loops[1].vert) or (
            not loops and e.is_contiguous), ('open windshield edge',e)
    elif any(surface(f) for f in e.link_faces):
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

assert all(-aft<=game(v)[2]<=fore for v in bm.verts),[game(v) for v in bm.verts if not -aft<=game(v)[2]<=fore]
# Budget the open cockpit and flared fenders separately.
budget = (550 if coupe else 620) + (165 if m3 else 0) + (65 if cabrio else 0)
assert 450 <= len(bm.faces) <= budget, len(bm.faces)
assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==half
print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
bm.to_mesh(mesh)
bm.free()
mesh.update()
# Blender stores custom normals per face corner, including at the shared
# glass/frame seam. Zero leaves Blender's flat normal on the other parts.
corner_normals = [(0,0,0)] * len(mesh.loops)
# A corner index belongs to the paint buffer alone. Shared vertices on
# the boundary must not change the normals of the adjoining flat facets.
paint_normals = []
paint_corner = 0
def dome_normal(p,points):
    # Centre, raised ridge, valley and outboard sheet, from front to rear.
    x,h,z=p
    inner = any(abs(q[0]) in (139,196,237) for q in points)
    slope = inner and any(abs(q[0]) in (211,282,331) for q in points)
    fall = (.156 if slope else .032 if inner else .071) * min(1,abs(x)/120)
    tilt = np.interp(z,[928,1110,1410,1650,1830],[.081,.112,.169,.249,.313])
    n = np.array([math.copysign(fall,x),1,tilt])
    return n/np.linalg.norm(n)

def shelf_normal(p):
    # Round the reflection around the bumper without softening either edge.
    x = p[0]
    angle = np.interp(abs(x),[0,260,600,760,840],[0,.15,.48,1.05,1.32])
    tilt = .88 if m3 else .48
    n = np.array([math.copysign(math.sin(angle),x)*tilt,1,math.cos(angle)*tilt])
    return n/np.linalg.norm(n)

for poly in mesh.polygons:
    if poly.material_index==mesh.materials.find('paint'):
        points=[game(mesh.vertices[i]) for i in poly.vertices]
        key=frozenset(points)
        if key in shelf_faces or key in flare_faces or key in dome_faces:
            poly.use_smooth=True
            for j,(i,p) in enumerate(zip(poly.loop_indices,points)):
                normal = (shelf_normal(p) if key in shelf_faces else
                          flare_normals[p] if key in flare_faces else dome_normal(p,points))
                x,y,z=normal.round(6).tolist()
                corner_normals[i]=(x,-z,y)
                paint_normals.extend([paint_corner+j,x,y,z])
        paint_corner+=3
    if poly.material_index == mesh.materials.find('glass'):
        for i in poly.loop_indices:
            point = game(mesh.vertices[mesh.loops[i].vertex_index])
            x,y,z = glass_normals[point]
            corner_normals[i] = (x,-z,y)
assert len(paint_normals)==12*(len(shelf_faces)+len(flare_faces)+len(dome_faces))
mesh.normals_split_custom_set(corner_normals)
low = [min(v.co[axis] for v in mesh.vertices) for axis in range(3)]
high = [max(v.co[axis] for v in mesh.vertices) for axis in range(3)]

assert abs(high[0]-low[0]-(1.924 if m3 else 1.94))<1e-6
assert abs(high[1]-low[1]-length/1000)<1e-6
assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-height/1000)<1e-6
obj = bpy.data.objects.new(code,mesh)
scene.collection.objects.link(obj)
obj['triangles'] = len(mesh.polygons)
obj['wheelbase_mm'] = axle*2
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
(out/'draft.json').write_text(json.dumps(triangles))

# All material groups share the same coordinates. Preserve winding and the
# glass vertex indices for normal interpolation within individual panes.
def js_array(values,stride):
    def number(v):
        return str(int(v)) if v==int(v) else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

coords,groups = {},{}
for tag,tris in triangles.items():
    groups[tag] = [coords.setdefault(p,len(coords)) for tri in tris for p in tri]
identifier = code.lower()
source = folder.name
header = f"""// Blender 生成。取点与导出脚本见 reference/blueprints/{source}/docs/model.py。
// 游戏局部坐标，单位 mm。轴心 Z = ±{axle}，静态抬升为零。
export const {identifier}Mesh={{
  xyz:"""
lines = [header+js_array([v for p in coords for v in p],15)]
for tag,indices in groups.items():
    lines.append('  '+tag+':'+js_array(indices,24))
# One unit vector per shared glass vertex in game coordinates.
rows = [f'{i}:'+json.dumps(glass_normals[p].round(6).tolist(),separators=(',',':'))
        for p,i in coords.items() if p in glass_normals]
lines.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
def profile(points):
    return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))

outline = [A,cowl[-1],wind[1],post[1],sill_line[1],D] if cabrio else [A,cowl[-1],a2,a3,a4,a5,lintel[1],back[-1],D]
(out/(identifier+'-mesh.mjs')).write_text(',\n'.join(lines)+'\n};\n\n'
    +f'export const {identifier}Roofline='+profile(outline)+';\n'
    +f'export const {identifier}SideGlass='+profile(w)+';\n')
print(code,'output',out)

if cabrio:
    # Same BMesh triangles used by the parked body and the animated cover.
    edge=set(back+roll+cushion)
    cover={k:[i for i,f in enumerate(triangles[k])
              if all((abs(x),y,z) in edge for x,y,z in f)] for k in ('paint','seat')}
    assert len(cover['seat'])==8 and len(cover['paint'])==6, cover
    with (out/(identifier+'-mesh.mjs')).open('a') as js:
        js.write('export const '+identifier+'Cover='+json.dumps(cover,separators=(',',':'))+';\n')

if paint_normals:
    with (out/(identifier+'-mesh.mjs')).open('a') as js:
        js.write('export const '+identifier+'PaintNormals='+js_array(paint_normals,12)+';\n')
