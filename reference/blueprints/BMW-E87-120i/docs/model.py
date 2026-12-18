"""BMW 120i E87 LCI and 135i E82. Blender -b --python-exit-code 1 -P model.py -- <output>

Control points are (lateral, height above ground, forward) in millimetres.
The axle centres are at ±1330. See the accompanying README for the survey.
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
# The E82 docs directory links to this script. Keep the path used by
# Blender so each version gets its own drawings, silhouette and export.
assert folder.name in ('BMW-E82-135i', 'BMW-E87-120i'), folder
coupe = folder.name == 'BMW-E82-135i'
code = 'E82' if coupe else 'E87'
out = (Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv
       else Path(tempfile.mkdtemp(prefix=code+'-')))
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
refs = bpy.data.collections.new('E82 • BMW 1 Series Coupé • 2008 US p. 21' if coupe else
                                'E87 • BMW 1er 5-Türer • 2009 DE p. 27')
scene.collection.children.link(refs)
# Pixel origin and px/m, no independent rescaling of the two axes.
q = math.pi/2

# The side and top drawings both face left. Use the actual front
# overhang rather than centring the asymmetric plan between the bumpers.
views = [
    ('front', 389.5, 554, 632/1.748, (q,0,0), (0,2.4,0)),
    ('rear', 402, 575, 640/1.748, (q,0,2*q), (0,-2.4,0)),
    ('side', 773, 556, 919/2.660, (q,0,q), (-1.2,0,0)),
    ('top', 58+2081*1482/4360, 361, 1482/4.360, (0,0,q), (0,0,-.04))
] if coupe else [
    ('front', 551, 742, 754/1.748, (q,0,0), (0,2.4,0)),
    ('rear', 555, 743, 755/1.748, (q,0,2*q), (0,-2.4,0)),
    ('side', 1026.5, 749, 1127/2.660, (q,0,q), (-1.2,0,0)),
    ('top', 159.5+2081*1772.5/4239, 462, 1772.5/4.239, (0,0,q), (0,0,-.04))
]
for name,u,v,scale,angles,location in views:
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

# All photographs are perspective. Only the four corresponding orthographic
# drawings and the 2007 specification determine dimensions.
def solve(fn,lo=0,hi=1000):
    a,b=fn(lo),fn(hi)
    return lo+(hi-lo)*a/(a-b)

sill = 176 if coupe else 178

def crease(z):
    return 906-.027*(z+1330)

# The forward crease terminates directly above a wheel-arch vertex.
arch_fold = 1484

def width(z):
    return 874-.005*(z+1330)+(.107 if coupe else .119)*min(0,z+1330)-.052*max(0,z-arch_fold)

def flank(z,h):
    return width(z)+.073*(h-crease(z))

def side(z,h):
    return flank(z,h),h,z

def shoulder(z,h):
    return 874-.005*(z+1330)-1.18*(h-crease(z))

def pillar(z,h):
    return 780-.57*(h-934)-.019*z,h,z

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

# Both models share the outer lens and front wing. The lower valance,
# side glass, roof, rear bumper and tail lamps differ between bodies.
# Anchor the outer lamp plane at the end of the wing crease so the
# shoulder holds its width above the lens in a three-quarter view.
F = side(arch_fold,crease(arch_fold))
nose = End(1,(326,650,1988,-.103,-.15),(326,650,1988,-.520,-.15),(*F,-1.23,-.60))
front_rim = [(0,520,2081),(280,520,2081),(533,520,2000),(726,520,1861)]
if coupe:
    rear_rim = [(0,632,-2279),(370,632,-2279),(600,632,-2184),(713,632,-2100)]
    tail = End(-1,(0,803,2217,-.012,-.05),(445,803,2180,-.45,-.18),
               (750,803,1911,-2.93,-.51))
else:
    rear_rim = [(0,633,-2158),(270,633,-2158),(598,633,-2062),(698,633,-1978)]
    tail = End(-1,(0,860,2070,-.089,-.024),(485,745,2017,-.6,-.13),
               (722,910,1736,-1.56,-.80))

def bevel(end,rim,y,outer,return_z=None):
    # The ledge turns independently of the lamp bed. Intersect each
    # sloping face with the next crease so no diagonal shows in the paint.
    a = end.point(0,0,y)
    b = intersect(a,*rim[:2],lambda h:end.joint(1,h))
    c = intersect(b,*rim[1:3],lambda h:end.joint(2,h))
    d = end.edge(flank,outer)
    paint(a,b,rim[1],rim[0])
    paint(b,c,rim[2],rim[1])
    paint(c,rim[2],rim[3])
    if end is nose:
        # The lip projects independently below the outer lamp plane.
        rim.append(d)
        paint(c,d,rim[3])
    elif return_z is None:
        rim.append(intersect(c,d,rim[3],lambda z:side(end.sign*(1200+z),rim[0][1])))
        paint(c,d,rim[4],rim[3])
    else:
        # The coupé bumper rolls back towards the arch below the lamp.
        rim.append(side(return_z,rim[0][1]))
        fan('paint',rim[3],c,d,rim[4])
    return a,b,c,d

# The lamp shelf narrows towards the outer corner of the valance.
front_low = bevel(nose,front_rim,526,520)
rear_low = bevel(tail,rear_rim,664,704,-1832) if coupe else bevel(tail,rear_rim,659,698)

# The door plane folds at the front of the front arch and above the rear hub.
A,D = belt(705),belt(-1475 if coupe else -1585)
K = side(-1330,crease(-1330))

def rear_crease(z):
    return solve(lambda h:flank(z,h)-shoulder(z,h))

R = tail.edge(flank,rear_crease)
# Trace three grades down the centreline. At the side of the hood,
# solve each fold against the adjoining plane instead of adding a fan
# of triangles at the front corner of the windscreen.
cowl = [(0,972.5,909),(426.56,967,867.42),(710,948,731)]
f0,f1 = nose.point(0,0,758),nose.joint(1,751)
rise,crown = (0,827,1840),(0,917,1450)
rib = intersect(f0,f1,rise,lambda y:(395,y,1763))
high = intersect(rise,rib,crown,lambda z:intersect(*cowl[:2],crown,lambda y:(480,y,z)))
ridge = intersect(high,*cowl[1:],lambda h:nose.edge(shoulder,h))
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

a,b = nose.joint(2,603 if coupe else 611),nose.joint(2,759)
tip = nose.point(2,805,709) if coupe else nose.point(2,808,705)
brow = nose.point(2,716,751) if coupe else nose.point(2,692,754)
lights('head',front_low,(f0,f1,f2,F),[
    [nose.point(1,365,604),nose.point(1,506,600),nose.point(1,596,587),a],
    [a,nose.point(2,771,655) if coupe else nose.point(2,772,646),tip]
],[
    [nose.point(1,374,676),nose.point(1,405,730),nose.point(1,494,759 if coupe else 754),b],
    [b,brow,tip]
],(ridge,))

if coupe:
    # Carry the deck out to the lamp fold. Keep the panel from the
    # backlight to the outer corner planar as the shoulder turns in.
    back = [(0,1057,-1795),(400,1056,-1733),(617,1064,-1628)]
    r0,r1 = tail.point(0,0,1035),tail.joint(1,1018)
    corner = tail.edge(shoulder,1032)
    r2 = intersect(back[1],r1,corner,lambda h:tail.joint(2,h))
    a,b = tail.joint(2,705),tail.joint(2,890)
    tip = tail.point(2,763,842)
    lights('tail',rear_low,(r0,r1,r2,R),[
        [tail.point(1,407,703),a],
        [a,tail.point(2,757,715),tip]
    ],[
        [tail.point(1,448,813),tail.point(1,556,837),tail.point(1,584,884),b],
        [b,tail.point(2,742,885),tip]
    ],(corner,))
else:
    r0,r1,r2 = tail.point(0,0,966),tail.joint(1,964),tail.joint(2,1017)
    corner = tail.point(2,618,1040)
    a,b = tail.joint(2,785),tail.joint(2,1010)
    tip = tail.point(2,722,910)
    lights('tail',rear_low,(r0,r1,r2,R),[
        [tail.point(1,484,743),tail.point(1,647,751),a],
        [a,tail.point(2,729,844),tip]
    ],[
        [tail.point(1,522,997),b],
        [b,tail.point(2,620,1030),tail.point(2,688,960),tip]
    ],(corner,))

def lower_edge(rim,rake,floor):
    # Level transverse planes in the front. Behind the rear wheel the
    # floor climbs towards the plate and the single oval exhaust outlet.
    def base(p):
        x,y,z = p
        d = solve(lambda t:t-z-rake*(floor(t)-y))
        return x,floor(d),d
    line = list(map(base,rim[:-1]))
    if rim is front_rim:
        # At the arch the bumper lip stays forward of the tyre. End the
        # last crease at the intersection of the two lower bumper planes.
        line.append(side(1711,198))
        a,b = line[2:4]
        line[3] = intersect(*rim[3:5],line[4],lambda x:
                            (x,198,a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])))
        # The lower intake returns to a projecting lip just above the floor.
        lower = 252
        for i in (0,1,2):
            x,h,z = rim[i]
            line[i] = (x,lower,z+rake*(lower-h))
        lip = [(x,223,z-13) for x,h,z in rim[:3]]
        paint(line[0],line[1],lip[1],lip[0])
        paint(line[1],line[2],lip[2],lip[1])
        paint(line[2],line[3],lip[2])
        paint(lip[0],lip[1],line[3],(0,*line[3][1:]))
        paint(lip[1],lip[2],line[3])
    else:
        line.append(intersect(*rim[-2:],line[-1],lambda t:side(-2250+t,floor(-2250+t))))
    for i in range(len(rim)-1):
        paint(rim[i],rim[i+1],line[i+1],line[i])
    return line

def rear_floor(z):
    return sill-(.074 if coupe else .091)*(z+952)

toe = lower_edge(front_rim,.197,lambda z:198)
heel = lower_edge(rear_rim,-.158,rear_floor)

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
    seam = side(t,333-.035*t)
    lip[k] = (x+.163*(seam[1]-y),y,t)
    fan('trim',a,lip[0],*([seam] if z<0 else []),lip[1],u)
    fan('trim',b,lip[-1],*([seam] if z>0 else []),lip[-2],u)
    fan('trim',u,*lip[1:-1])
    face('trim',a,b,u)
    return lip,[lip[0],a,b,lip[-1]],seam

front,front_base,front_sill = arch(1330,390,381,(110,895),
    [198,462,655,686,711,655,462,sill],[381,370,212,arch_fold-1330,0,-212,-370,-381])
rear,rear_base,rear_sill = arch(-1330,510,510,(370,925),
    [sill,460,649,705,649,460,rear_floor(-1708)],[378,365,203,0,-203,-365,-378])
paint(front_rim[-1],F,*front[3::-1])
paint(F,K,*rear[3:0:-1],rear_sill,front_sill,*front[6:2:-1])
paint(front_sill,rear_sill,rear[0],front[-1])
paint(K,R,rear_low[-1],rear_rim[-1],heel[-1],*rear[:2:-1])
face('trim',(0,*toe[3][1:]),*toe[3:],front_base[1],(0,198,1711))
front_centre = (0,sill,949)
rear_centre = (0,*rear_base[1][1:])
rear_end = (0,*rear_base[2][1:])
face('trim',(0,198,1711),*front_base[1:3],front_centre)
face('trim',front_centre,*front_base[2:],*rear_base[:2],rear_centre)
face('trim',rear_centre,*rear_base[1:3],rear_end)
face('trim',rear_end,*rear_base[2:],*heel[::-1])

if coupe:
    paint(ridge,F,K,R,corner,D,A)
else:
    paint(ridge,F,K,R,D,A)
    paint(R,corner,D)

paint(f0,f1,rib,rise)
paint(rise,rib,high,crown)
paint(crown,high,cowl[1],cowl[0])
paint(f1,f2,rib)
paint(f2,ridge,high,rib)
paint(ridge,cowl[2],cowl[1],high)
paint(cowl[2],ridge,A)
wind = [(0,1325,220),pillar(147,1304)]

def screen(bottom,top,centre,outer):
    # A second row across the glass carries the crown out to both sides.
    fan('glass',centre,bottom[0],bottom[1],outer,top[0])
    fan('glass',outer,bottom[1],bottom[2],top[1],top[0])

screen(cowl,wind,(0,1168,559),(419,1158,516))

# Use the actual intersections of the roof planes and pillar plane.
# Each transverse strip has one normal, even over the corner of a window.
peak = [(0,1398,-177),(0,1408,-550)] if coupe else [(0,1412,-255),(0,1421,-842)]
def roof_edge(a,b,c,z):
    return intersect(a,b,c,lambda h:pillar(z,h))

a2 = wind[1]
a3 = roof_edge(*wind,peak[0],peak[0][2])
a4 = roof_edge(*peak,a3,peak[1][2])

# The backlight ends at a short deck on the coupé and the tail panel on
# the hatchback. Each C-pillar sits on a single plane up to the roof edge.
def post(z,h):
    return intersect(a5,D,back[-1],lambda x:(x,h,z))

if coupe:
    a5 = roof_edge(peak[1],a4,(0,1350,-1200),-1086)
    lintel = [(0,1350,-1200),intersect(peak[1],a4,(0,1350,-1200),lambda h:post(-1118,h))]
    fan('paint',back[1],back[0],r0,r1)
    paint(back[1],r1,r2,corner)
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])
    screen(back,lintel,(0,1225,-1506),(393,1216,-1442))
    w = [pillar(z,y) for z,y in [
        (603,976),(251,1180),(38,1274),(-213,1322),(-534,1335),
        (-806,1312),(-1035,1245),(-1205,1148),(-1252,1088),(-1201,1035)]]
else:
    a5 = pillar(-1405,1340)
    back = [(0,1001,-2023),(400,1004,-1975),corner]
    lintel = [(0,1292,-1743),post(-1620,1247)]
    fan('paint',back[1],back[0],r0,r1,r2,corner)
    screen(back,lintel,(0,1156,-1899),(406,1154,-1824))
    w = [pillar(z,y) for z,y in [
        (591,963),(283,1162),(51,1279),(-239,1333),(-691,1341),
        (-1055,1311),(-1303,1255),(-1386,1194),(-1377,1136),(-1284,1013)]]
face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
face('frame',a3,a4,a5,w[6],w[5],w[4],w[3])
face('frame',a5,D,w[9],w[8],w[7],w[6])
face('frame',D,A,w[0],w[9])
face('frame',cowl[-1],A,a2)


# A single uninterrupted pane with a shallow crown on each side.
def bow(z,h):
    return pillar(z,h)[0]+17,h,z
p,t = bow(37,1112),bow(-811,1168)
fan('glass',p,t,w[3],w[2],w[1],w[0],w[9],t)
fan('glass',t,*w[3:])

face('roof',wind[0],a2,a3,peak[0])
face('roof',*peak,a4,a3)
if coupe:
    face('roof',peak[1],a4,a5,lintel[1],lintel[0])
    face('frame',D,a5,lintel[1],back[-1])
else:
    turn = intersect(peak[1],a4,a5,lambda h:(0,h,a5[2]))
    lip = [(0,1311,-1755),intersect(turn,a5,(0,1311,-1755),lambda h:post(-1697,h))]
    face('roof',peak[1],a4,a5,turn)
    face('roof',turn,a5,lip[1],lip[0])
    face('frame',D,a5,lip[1],lintel[1],corner)
    band('trim',lip,lintel)

# A painted cap, one reflecting plane and a tapered stalk on the A-pillar.
mirror = [(x,h,415-.74*(x-806)) for x,h in
          [(808,961),(967,979),(954,1074),(818,1079)]]
cap = (888,1030,516)
foot = (750,950,603)
face('mirror',*mirror)
fan('housing',cap,*mirror[1:])
fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

# Kidneys, plate and exhaust are shallow appliqués, with a new plane at
# each bumper fold. The lamps above are solid parts of the shell itself.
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

def kidney(x,h):
    return nose.point(0,x,h)[2]
inset('metal',kidney,[(13,710),(17,609),(43,578),(178,571),(259,583),
      (298,615),(322,695),(300,729),(49,743)],4)
inset('grille',kidney,[(25,705),(29,613),(49,589),(177,582),(253,594),
      (288,622),(309,693),(293,718),(53,731)],8)

front_panel = panel(front_rim,.197)
def mouth(bottom):
    # One flat panel crosses the centreline between the two bumper folds.
    inset('grille',front_panel,[(-280,bottom),(280,bottom),(280,395),(-280,395)],4,sides=(1,))

def opening(outline):
    inset('grille',front_panel,outline,4)
if coupe:
    mouth(252)
    opening([(280,252),(345,268),(378,395),(280,395)])
    opening([(414,272),(533,275),(533,394),(438,394)])
    opening([(533,275),(691,299),(680,378),(533,394)])
else:
    mouth(283)
    opening([(280,283),(533,283),(533,395),(280,395)])
    opening([(533,283),(601,301),(658,376),(650,395),(533,395)])
    inset('metal',front_panel,[(-280,333),(280,333),(280,346),(-280,346)],9,sides=(1,))
    inset('metal',front_panel,[(280,333),(412,333),(429,346),(280,346)],9)

bumper = panel(rear_rim,-.158)
if coupe:
    inset('accent',lambda x,h:tail.point(0,x,h)[2],[(0,725),(262,725),(262,850),(0,850)],-4)
    inset('grille',bumper,[(-370,280),(370,280),(370,361),(-370,361)],-5,sides=(1,))
    inset('grille',bumper,[(370,280),(563,283),(599,298),(575,340),(370,361)],-5)
else:
    inset('accent',bumper,[(-262,424),(262,424),(262,549),(-262,549)],-4,sides=(1,))
    inset('grille',bumper,[(501+54*math.cos(i*math.pi/3),311+31*math.sin(i*math.pi/3))
                            for i in range(6)],-6,sides=(1,))

# Generate an editable, metre-scale Blender mesh. Export the triangulated
# BMesh rather than tessellating a second version in the game.
finish = 'b63829' if coupe else '778692'
colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
              glass='34495b', trim='212832', head='ffffff', tail='e32032',
              mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
mesh = bpy.data.meshes.new('E82 coupé' if coupe else 'E87 LCI hatchback')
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
    if not surface(f) and f.normal.y*f.calc_center_median().y<0:
        f.normal_flip()
    tri = [game(v) for v in f.verts]
    triangles.setdefault(group,[]).append(tri)
    assert f.calc_area()>1e-7, ('degenerate face',group,tri)
    if group in ('head','tail','mirror'):
        assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
    if group=='roof':
        assert f.normal.z>.8, ('folded roof',tri)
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
assert all((-2279 if coupe else -2158)<=game(v)[2]<=2081 for v in bm.verts), 'trim outside bumper envelope'
assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==874, 'body width'
assert 450 <= len(bm.faces) <= 500, 'triangle budget'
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
assert abs(high[0]-low[0]-1.934)<1e-6, ('width with mirrors',low,high)
assert abs(high[1]-low[1]-(4.360 if coupe else 4.239))<1e-6, ('length',low,high)
assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-(1.408 if coupe else 1.421))<1e-6, ('body height',low,high)
obj = bpy.data.objects.new('135i • E82 • coupé' if coupe else '120i • E87 LCI • five-door',mesh)
scene.collection.objects.link(obj)
obj['variant'] = 'European 2007 BMW 135i • N54' if coupe else 'European 2007 BMW 120i • LCI • standard bumpers'
obj['triangles'] = len(mesh.polygons)
obj['wheelbase_mm'] = 2660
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
// 游戏局部坐标，单位 mm。轴心 Z = ±1330，静态抬升为零。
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

outline = [A,cowl[-1],a2,a3,a4,a5]+([] if coupe else [lip[1]])+[lintel[1],back[-1],D]
(out/(identifier+'-mesh.mjs')).write_text(',\n'.join(lines)+'\n};\n\n'
    +f'export const {identifier}Roofline='+profile(outline)+';\n'
    +f'export const {identifier}SideGlass='+profile(w)+';\n')
print(code,'output',out)
