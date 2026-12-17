"""Pre-LCI E90 M Sport saloons. Blender -b --python-exit-code 1 -P model.py -- <folder> [335i|323i]

Measurements are (lateral, height above road, forward) in mm. The wheel centres
are 1380 mm ahead of and behind the origin. See the adjacent README for sources.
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

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
variant = args[1] if len(args)>1 else '335i'
assert variant in ('335i','323i')
jp = variant=='323i'
width,length = (1815,4525) if jp else (1817,4520)
drop = 11 if jp else 0
folder = Path(__file__).resolve().parents[2]/('BMW-E90-'+variant)
out = (Path(args[0]).resolve() if args
       else Path(tempfile.mkdtemp(prefix='e90-')))
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
refs = bpy.data.collections.new('E90 • 2007 shared saloon elevations')
scene.collection.children.link(refs)
# Pixel origin and px/m, no independent rescaling of the two axes.
q = math.pi/2

# Camera looks towards +Y in Blender's front view. Road contact is at Z=0.
# Wheel centres on the side image are u=437 and 1377. The top view has
# no axle ticks, so use the 755 mm front overhang printed on the elevation.
views = [
    ('front', 423, 540, 618000/width, (q,0,0), (0,2.6,0)),
    ('rear', 418, 568, 608000/width, (q,0,2*q), (0,-2.5,0)),
    ('side', 907, 535, 940/2.76, (q,0,q), (-1.2,0,0)),
    ('top', 187+2135*1519/length, 389, 1519000/length, (0,0,q), (0,0,-.04))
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

# An end panel is a small number of planes, each of the form
# distance = intercept + slope*x + rake*(height-origin). Intersections
# provide exact common edges, including where a lens changes direction.
class End:
    def __init__(self,sign,origin,*planes):
        self.sign, self.origin, self.planes = sign,origin,planes

    def point(self,i,x,h):
        a,b,c = self.planes[i]
        return x,h,self.sign*(a+b*x+c*(h-self.origin))

    def joint(self,i,h):
        a,b,c = self.planes[i-1]
        u,v,w = self.planes[i]
        return self.point(i, (a-u+(c-w)*(h-self.origin))/(v-b), h)

    def edge(self, width, height):
        # Solve the intersection of a side plane, the outermost lamp
        # plane and the selected fold. All three equations are linear.
        a,b,c = self.planes[-1]
        def residual(z):
            h = height(z)
            return z-self.sign*(a+b*width(z,h)+c*(h-self.origin))
        u,v = self.sign*1700,self.sign*2100
        for _ in range(4):
            z = u+(v-u)*residual(u)/(residual(u)-residual(v))
            u,v = z,z+1
        return width(z,height(z)),height(z),z

    def rim(self,y0,y1,y2,edge):
        return [self.point(0,0,y0),self.joint(1,y1),self.joint(2,y2),edge]


# The door and both wings meet the shoulder on this rising crease. The
# rear quarter folds towards the tail just behind the rear axle centre.
def crease(z):
    return 844-.031*(z+1380)

def half_width(z):
    return width/2-.0065*(z+1380)+.17*min(0,z+1380)-.068*max(0,z-1580)

def flank(z,h):
    return half_width(z)+.046*(h-crease(z))

def shoulder(z,h):
    return width/2-.0065*(z+1380)-.92*(h-crease(z))

def at_side(z,y):
    return flank(z,y),y,z


# Follow the lamp's inboard edge down to the central air intake.
# Leave 6 mm of paint flush with the lens before folding the bumper.
cheek_slope = (460-394)/(711-566)
def cheek(h):
    return 394-6+cheek_slope*(h-566)

lip_height,ledge = 392,530
middle_slope,wing_slope = -0.048,-0.338
lip_rake = 0.233
taper = middle_slope-wing_slope

centre_depth = 2106
def mouth(x,h):
    return centre_depth+middle_slope*x+(2135-centre_depth)*(lip_height-h)/(lip_height-169)

def nose_planes(z,rake,height):
    return ((z,middle_slope,rake),
            (z+taper*cheek(height),wing_slope,rake+taper*cheek_slope))
nose = End(1,ledge,*nose_planes(2085.772,-.312,ledge),(3115-1.05*(ledge-650),-1.72,-1.05))
tail = End(-1,840,(2312,-.055,-.08),(2420,-.36,-.16),(3178,-1.48,-.104))

# Locate the Hofmeister kink and the pillars on the plane of the window trim.
def pillar(z,y):
    return 786-.51*(y-935)-.019*z,y,z

def belt(z):
    def offset(h):
        return shoulder(z,h)-pillar(z,h)[0]
    return pillar(z,offset(0)/(offset(0)-offset(1)))

A,D = belt(705),belt(-1580)

# 940 px = 2760 mm on the elevation. The crease is at y=247–248 px
# over the rear axle and y=246–247 px immediately ahead of the light.
# Locate its height independently of the transverse taper of the wing.
K = at_side(-1380,crease(-1380))
F = nose.edge(flank,crease)
# Meet the same fold as the upper deck and the outer lamp. The K-D-r2
# plane intersects the tapered flank only once along that lamp plane.
r2 = tail.joint(2,1008)
quarter_normal = (Vector(D)-Vector(K)).cross(Vector(r2)-Vector(K))
def quarter_gap(h):
    edge = tail.edge(flank,lambda z:h)
    return quarter_normal.dot(Vector(edge)-Vector(K))
corner_height = 800+100*quarter_gap(800)/(quarter_gap(800)-quarter_gap(900))
R = tail.edge(flank,lambda z:corner_height)
print('shoulder stations',A,F,D,K,R)

nose_high = nose.rim(743,741,764,F)

tail_high = tail.rim(1034,1032,1008,R)
f0,f1,f2,_ = nose_high
r0,r1,r2,_ = tail_high
front_ridge = nose.edge(shoulder,lambda z:795)

# Only the outer bumper steps forward. The centre slopes directly
# nearly upright to the central intake. Hold the existing 755 mm overhang.
grille_base,bumper_top = 534,502
bumper_rake = -.16
bridge = End(1,lip_height,*nose_planes(2135,bumper_rake,lip_height))
chin = [bridge.point(0,0,lip_height),bridge.joint(1,lip_height),
        bridge.point(1,660,lip_height)]
# Both use the drawing's 755 mm front overhang and the same wheel centres.
rear_end = 2135-length
bumper = [(0,575,rear_end),(369,575,rear_end+20.295),(634,575,-2320),(752,575,-2195),
          at_side(-1980,575)]

def intersect(a,b,c,line):
    # Find the height at which the next lamp carrier seam crosses
    # the plane of the current bumper panel.
    x,y,z = a
    slope = (b[2]-z)/(b[0]-x)
    rake = (c[2]-z-slope*(c[0]-x))/(c[1]-y)
    def error(h):
        u,v,w = line(h)
        return w-z-slope*(u-x)-rake*(v-y)
    return line(500+100*error(500)/(error(500)-error(600)))

# The lamp bed, fog light and wheel arch meet on two convex planes.
# Carry each of them all the way to the sill, without a diagonal
# highlight or a separate sliver at the front of the wheel arch.
nose_low = [nose.point(0,0,grille_base),nose.joint(1,grille_base),nose.joint(2,ledge)]
x0,y0,z0 = nose_low[2]
x1,y1,z1 = chin[2]
fog_slope,corner_slope,corner_rake = -.75,-1.37,.03
fog_rake = (z0-z1-fog_slope*(x0-x1))/(y0-y1)
fog_plane = (z1-fog_slope*x1,fog_slope,fog_rake)
corner_plane = (z0-corner_slope*x0-corner_rake*(y0-lip_height),corner_slope,corner_rake)
valance_front = End(1,lip_height,
    (2135,middle_slope,lip_rake-taper*cheek_slope),
    (z1-wing_slope*x1,wing_slope,lip_rake),fog_plane,corner_plane)
# Follow the headlamp's inner crease over the top. The shelf runs
# out on the fog lamp plane, with a single flat face under each lens.
upright = End(1,lip_height,*bridge.planes,fog_plane)
bumper_edge = [upright.point(0,0,bumper_top),upright.joint(1,bumper_top)]
origin = Vector(nose_low[1])
shelf_normal = (Vector(nose_low[2])-origin).cross(Vector(bumper_edge[1])-origin)
def shelf_gap(y):
    return shelf_normal.dot(Vector(upright.joint(2,y))-origin)
shelf_y = lip_height+(ledge-lip_height)*shelf_gap(lip_height)/(shelf_gap(lip_height)-shelf_gap(ledge))
bumper_edge.append(upright.joint(2,shelf_y))
assert lip_height<shelf_y<ledge and lip_height<bumper_top<grille_base<545
# Cut a diagonal valley below each inboard lamp corner. The outer
# return meets the existing cheek and fades into the fog lamp plane.
def channel(row):
    x,y,z = row[1]
    return [row[0],(x,y,mouth(x,y)),(x+42,y,z+42*wing_slope),row[2]]

upper,lower = channel(bumper_edge),channel(chin)
# Run straight from the kidney base to the intake without a centre shelf.
centre = (95,lip_height,mouth(95,lip_height))
lower[0] = (0,lip_height,centre_depth)
fan('paint',nose_low[0],lower[0],centre,nose_low[1])
paint(nose_low[1],centre,lower[1])
fan('paint',nose_low[1],lower[1],lower[2],upper[2])
fan('paint',upper[2],upper[3],lower[3],lower[2])
fan('paint',upper[2],upper[3],nose_low[2],nose_low[1])

def corner_edge(h):
    return valance_front.edge(flank,lambda z:h)
nose_low.append(intersect(corner_edge(lip_height),valance_front.joint(3,lip_height),nose_low[2],
                          lambda h:nose.edge(flank,lambda z:h)))
toe = [valance_front.point(0,0,169),*(valance_front.joint(i,169) for i in (1,2,3)),corner_edge(169)]
toe[0] = (0,169,2135)
toe[1] = (toe[1][0],169,mouth(toe[1][0],169))
fan('paint',toe[1],toe[0],lower[0],centre,lower[1])
paint(lower[1],lower[2],toe[1])
paint(lower[2],lower[3],toe[2])
paint(lower[2],toe[2],toe[1])
paint(nose_low[2],bumper_edge[2],chin[2],toe[2],toe[3])
paint(nose_low[2],toe[3],toe[4],nose_low[3])

def transition(end,corners,height):
    low = [end.point(0,0,height),end.joint(1,height)]
    low.append(intersect(corners[1],corners[2],low[1],lambda h:end.joint(2,h)))
    low.append(intersect(corners[2],corners[3],low[2],lambda h:end.edge(flank,lambda z:h)))
    for i in range(3):
        paint(low[i],corners[i],corners[i+1],low[i+1])
    paint(low[3],corners[3],corners[4])
    return low

tail_low = transition(tail,bumper,621)

# Trace the two lights as cutouts on the flat lamp carriers. A colour
# change is the only edge along a lens outline, even at grazing angles.
def carrier(label,low,high,brow,bottom,top,side_cut=()):
    paint(low[0],low[1],high[1],high[0])
    paint(low[1],high[1],top[0][0],bottom[0][0])
    for i,(lo,hi) in enumerate(zip(bottom,top),1):
        face(label,*lo,*hi[::-1])
        paint(low[i],*lo,low[i+1])
        paint(high[i],*hi,high[i+1],*([brow] if i==2 and brow else []))
    if side_cut:
        paint(low[-1],*side_cut,high[-1],top[-1][-1],bottom[-1][-1])
    else:
        # Fix the shared diagonal at the outer lamp corner on both wheel packages.
        fan('paint',low[-1],high[-1],top[-1][-1],bottom[-1][-1])

# The flank changes direction at the arch. Split the adjoining face there.
def gap(y):
    return nose.point(2,flank(1580,y),y)[2]-1580
knee = at_side(1580,gap(0)/(gap(0)-gap(1)))
a,b = nose.joint(2,582),nose.joint(2,739)
carrier('head',nose_low,nose_high,front_ridge,[
    [nose.point(1,394,562),a],
    [a,nose.point(2,825,610),nose.point(2,825,700)]
],[
    [nose.point(1,460,711),nose.point(1,545,713),b],
    [b,nose.point(2,708,744),nose.point(2,813,713)]
],[knee])

a,b = tail.joint(2,749),tail.joint(2,961)
carrier('tail',tail_low,tail_high,None,[
    [tail.point(1,453,779),tail.point(1,490,762),a],
    [a,tail.point(2,764,744)]
],[
    [tail.point(1,399,890),tail.point(1,458,922),tail.point(1,590,954),b],
    [b,tail.point(2,696,938),tail.point(2,753,853)]
])

# Flat valance panels return to a shallow floor. The end corner is the
# intersection with the side plane. The floor sweeps up aft of the sill.
def valance(line,rake,rise):
    def bottom(point):
        x,y,z = point
        h = (169-rise*(1000+z-rake*y))/(1+rise*rake)
        return x,h,z+rake*(h-y)
    last = bottom(line[-1])
    pts = list(map(bottom,line[:-1]))
    def miss(z):
        h = 169-rise*(1000+z)
        x0,y0,z0 = line[-2]
        x1,y1,z1 = line[-1]
        t = (flank(z,h)-x0)/(x1-x0)
        return z-(z0+t*(z1-z0)+rake*(h-y0))
    a,b = last[2],last[2]+1
    z = a+miss(a)/(miss(a)-miss(b))
    pts.append(at_side(z,169-rise*(1000+z)))
    band('paint',line,pts)
    return pts

heel = valance(bumper,-.186,.061)

# Full-depth returns leave room for the maximum steering angle and the
# widest and tallest optional tyres at a 40 mm suspension drop.
def arch(z,inner,span,rise):
    heights = [169,476,653,715,653,476,169+rise*span*2]
    sizes = [span,span-2,200,0,-200,2-span,-span]
    lip = [at_side(z+dz,h) for h,dz in zip(heights,sizes)]
    a,b = (inner,169,z+span),(inner,heights[-1],z-span)
    u,v = (inner,740,z+span),(inner,740,z-span)
    # The M Sport sill turns out below the door, right up to the arch.
    i = -1 if z>0 else 0
    x,y,t = lip[i]
    seam = at_side(t,255-.019*t)
    lip[i] = (x+.23*(seam[1]-y),y,t)
    fan('trim',u,a,lip[0],*([seam] if z<0 else []),*lip[1:4],v)
    fan('trim',v,b,lip[-1],*([seam] if z>0 else []),*lip[-2:2:-1])
    face('trim',a,b,v,u)
    return lip, [lip[0],a,b,lip[-1]], seam

front,front_floor,skirt_f = arch(1380,433,386,0)
rear,rear_floor,skirt_r = arch(-1380,600,380,.061)
paint(toe[-1],nose_low[-1],knee,*front[2::-1])
paint(knee,F,K,*rear[3:0:-1],skirt_r,skirt_f,*front[5:1:-1])
paint(skirt_f,skirt_r,rear[0],front[-1])
paint(K,R,tail_low[-1],bumper[-1],heel[-1],*rear[:2:-1])
face('trim',*toe,*front_floor,*rear_floor[:2],(0,169,-1000))
face('trim',(0,169,-1000),*rear_floor[1:],*heel[::-1])

# Fold at the base of the C-pillar, keeping each shoulder panel planar.
paint(front_ridge,F,K,D,A)
paint(K,R,r2,D)

# The two hood ridges converge beside the grille. The screen edge bows
# forward in plan and the boot continues beyond the backlight by 367 mm.
cowl = [(0,968,925),(400,968.03,876),(713,951,702)]
brow = [(0,1351,190),(550,1322,118)]
back = [(0,1063,-1930),(400,1062.599,-1880),(622,1052.065,-1768)]
lintel = [(0,1345,-1280),(548,1314,-1205)]

# Broad bonnet and deck surfaces with separate outside facets over the wings.
# Keep both bonnet planes flat as the inboard corner of the lamp moves.
crown = (0,866,1715)
def bonnet_height(a,b,c,x,z):
    normal = (Vector(b)-Vector(a)).cross(Vector(c)-Vector(a))
    return a[1]-(normal.x*(x-a[0])+normal.z*(z-a[2]))/normal.y
def bonnet_gap(z):
    return bonnet_height(crown,f0,f1,493,z)-bonnet_height(crown,cowl[0],cowl[1],493,z)
join_z = 1600+100*bonnet_gap(1600)/(bonnet_gap(1600)-bonnet_gap(1700))
hood = [crown,(493,bonnet_height(crown,f0,f1,493,join_z),join_z)]
paint(f0,f1,hood[1],hood[0])
paint(f1,f2,hood[1])
paint(f2,front_ridge,hood[1])
paint(hood[0],hood[1],cowl[1],cowl[0])
paint(hood[1],front_ridge,cowl[2])
paint(hood[1],cowl[2],cowl[1])
paint(front_ridge,A,cowl[2])
paint(r0,r1,back[1],back[0])
paint(r1,r2,back[2],back[1])
paint(r2,D,back[2])
fan('glass',(0,1182,550),*cowl,brow[1],brow[0])
fan('glass',(0,1225,-1595),*back,lintel[1],lintel[0])

rail = [A,pillar(586,992),pillar(66,1314),pillar(-295,1380),
        pillar(-842,1377),pillar(-1172,1312),D]
w = [pillar(z,y) for z,y in [
    (602,908),(455,1018),(80,1245),(-245,1330),(-830,1340),
    (-1135,1271),(-1357,1134),(-1360,1088),(-1302,982)]]
_,a1,a2,a3,a4,a5,_ = rail
face('frame',*rail[:4],w[3],w[2],w[1],w[0])
face('frame',a3,a4,a5,w[5],w[4],w[3])
face('frame',a5,D,w[8],w[7],w[6],w[5])
face('frame',D,A,w[0],w[8])
fan('frame',cowl[-1],A,a1,a2,brow[-1])
fan('frame',back[-1],D,a5,lintel[-1])
# A continuous pane on each side with a shallow crown, including the kick
# at the trailing corner. The four windows alone have smooth normals.
def crown(z,h):
    return pillar(z,h)[0]+17,h,z
p,t = crown(60,1092),crown(-790,1155)
fan('glass',p,t,w[4],w[3],w[2],w[1],w[0],t)
fan('glass',t,*w[4:],w[0])

peak = [(0,1421,-295),(0,1418,-842)]
fan('roof',brow[0],brow[1],a2,a3,peak[0])
band('roof',peak,[a3,a4])
fan('roof',lintel[0],lintel[1],a5,a4,peak[1])

# Each small pre-LCI mirror has a single reflective plane, an angled
# painted cap and a black base that meets the front corner of the frame.
mirror = [(x,y,480-.79*(x-830)) for x,y in
          [(832,942),(971,954),(1006.5,1001),(981,1057),(856,1062)]]
cap = (913,1019,535)
foot = (784,911,625)
face('mirror',*mirror)
fan('housing',cap,*mirror[1:])
fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

# Separate dark panels and narrow metal highlights sit on their host
# planes. Split an appliqué exactly at every turn of the bumper.
def inset(kind,project,outline,offset=4,sides=(1,-1)):
    face(kind,*[(x,h,project(x,h)+offset) for x,h in outline],sides=sides)

def kidney(x,h):
    return nose.point(0,x,h)[2]

def panel(row,rake):
    def z(x,h):
        for a,b in zip(row,row[1:]):
            if x<=b[0]:
                return a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])+rake*(h-a[1])
        raise ValueError(x)
    return z

def air(x,h):
    segment = 1 if x<=valance_front.joint(2,h)[0] else 2
    return valance_front.point(segment,x,h)[2]

diffuser = panel(bumper,-.186)
# The front drawing distinguishes the slats (y=345) from the lower
# surround (y=354–355). Preserve the shallower inboard corner and let
# the outboard edge turn upwards in two steps towards the headlight.
kidney_opening = [(23,712),(20,619),(29,589),(54,577),
                  (224,579),(282,591),(319,628),(337,712)]
kidney_frame = [(12,712),(8,574),(54,545),
                (226,549),(281,560),(309,580),(338,627),(349,712)]
inset('metal',kidney,kidney_frame+[(313,732),(46,732)],4)
inset('grille',kidney,kidney_opening,8)
inset('grille',mouth,[(0,231),(196,231),(246,258),(cheek(373),373),(0,373)],1.8)
low_join,high_join = (valance_front.joint(2,h)[:2] for h in (295,388))
# The intake follows the lower corner plane.
inset('grille',lambda x,h:air(x,h)+.1*(low_join[0]-x+(high_join[0]-low_join[0])*(h-295)/93),[(378,283),low_join,high_join,(418,373)])
inset('grille',air,[low_join,(754,301),(752,391),high_join])

def disc(group,project,x,y,radius,count,offset,sides=(1,-1)):
    inset(group,project,[(x+radius*math.cos(i*math.tau/count),
                          y+radius*math.sin(i*math.tau/count)) for i in range(count)],offset,sides)

# An equal radius in the two in-plane directions keeps the fog light round.
fog_origin = Vector(valance_front.point(2,718,346))
across = Vector((1,0,fog_slope)).normalized()
up = Vector((-fog_slope,-fog_rake,1)).cross(across).normalized()
rim = [fog_origin+39*(math.cos(i*math.pi/4)*across+math.sin(i*math.pi/4)*up)
       for i in range(8)]
assert all(valance_front.joint(2,q.y)[0]<q.x<valance_front.joint(3,q.y)[0] for q in rim)
inset('metal',air,[(q.x,q.y) for q in rim],7)

# Plain rear plate. The Japanese car has the narrower mount.
plate = 172 if jp else 256
inset('accent',lambda x,h: tail.point(0,x,h)[2],
      [(0,733),(plate,733),(plate,864),(0,864)],-4)
inset('accent',diffuser,[(0,256),(369,256),(369,425),(0,425)],-4)
inset('accent',diffuser,[(369,256),(634,256),(634,406),(585,425),(369,425)],-4)
inset('accent',diffuser,[(634,256),(710,256),(677,373),(634,406)],-4)
# In the game +X is the car's left. The N52 has two adjacent outlets
# there. The N54 has a larger tip on either side of the diffuser.
if jp:
    for x in (502,592):
        disc('metal',diffuser,x,290,41,8,-9,(1,))
        disc('grille',diffuser,x,290,32,8,-13,(1,))
else:
    disc('metal',diffuser,503,304,54,8,-9)
    disc('grille',diffuser,503,304,42,8,-13)

# Generate an editable, metre-scale Blender mesh. Export the triangulated
# BMesh rather than tessellating a second version in the game.
colors = dict(paint='70828f',frame='70828f',roof='70828f',glass='34495b',trim='212832',
              head='ffffff',tail='e32032',mirror='667785',housing='70828f',grille='0b1016',accent='212832',metal='939ea5')
if jp:
    colors.update(paint='e9eae7',roof='e9eae7',frame='e9eae7',housing='e9eae7')
mesh = bpy.data.meshes.new('E90 shell')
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
# The JP trim sits 11 mm lower. Keep ride height independent of wheelbase.
if drop:
    bmesh.ops.translate(bm,vec=Vector((0,0,-drop/1000)),verts=list(bm.verts))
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
        assert any(tuple(map(abs,game(v)))==(foot[0],foot[1]-drop,foot[2]) for v in base.verts), ('unexpected overlap',i,j)
        contacts.add(base.calc_center_median().x>0)
assert len(contacts)==2, 'detached mirror'
assert all(rear_end<=game(v)[2]<=2135 for v in bm.verts), 'trim outside bumper envelope'
print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
bm.to_mesh(mesh)
bm.free()
mesh.update()
low = [min(v.co[axis] for v in mesh.vertices) for axis in range(3)]
high = [max(v.co[axis] for v in mesh.vertices) for axis in range(3)]
assert abs(high[0]-low[0]-2.013)<1e-6, ('overall width including mirrors',low,high)
assert abs(high[1]-low[1]-length/1000)<1e-6, ('overall length',low,high)
assert abs(low[2]-(169-drop)/1000)<1e-6 and abs(high[2]-(1421-drop)/1000)<1e-6, ('road-aligned body height',low,high)
obj = bpy.data.objects.new(variant+' M Sport • E90 pre-LCI',mesh)
scene.collection.objects.link(obj)
obj['variant'] = ('2007 Japanese 323i' if jp else '2007–2008 European 335i')+' saloon • M Sport package • pre-LCI'
obj['triangles'] = len(mesh.polygons)
obj['wheelbase_mm'] = 2760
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
bpy.ops.wm.save_as_mainfile(filepath=str(out/'E90.blend'))
(out/'e90-mesh.json').write_text(json.dumps(triangles))

# All material groups share the same coordinates. Preserve winding and the
# glass vertex indices for normal interpolation within individual panes.
def js_array(values,stride):
    def number(v):
        return str(int(v)) if v==int(v) else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

def indexed_mesh(parts,lift):
    coords,groups = {},{}
    for tag,tris in parts.items():
        groups[tag] = [coords.setdefault(tuple(p),len(coords)) for tri in tris for p in tri]
    local = [(x,round(y-lift,3),z) for x,y,z in coords]
    return local,groups

local,groups = indexed_mesh(triangles,15-drop)
if jp:
    # Only emit the difference from the already accepted 335i. The remaining
    # material groups can reuse their exact Blender triangle indices.
    common = folder.parent/'BMW-E90-335i/docs/e90-mesh.json'
    base,indices = indexed_mesh(json.loads(common.read_text()),15)
    assert len(base)==len(local) and indices.keys()==groups.keys(), 'recheck shared E90 topology'
    changes = [(i,*point) for i,point in enumerate(local) if base[i]!=point]
    groups = {k:v for k,v in groups.items() if indices[k]!=v}
    assert set(groups)<=set(('metal','grille')), 'recheck shared shell triangulation'
    header = """// Blender 生成。日规 323i M Sport 与 335i 共用车身索引，换用左侧双出。
// 取点见 reference/blueprints/BMW-E90-323i/docs/model.py。单位 mm，装配时抬升 4 mm。
import {e90Mesh} from './e90-mesh.mjs';

const xyz=e90Mesh.xyz.slice();
const changes="""
    delta = js_array([v for row in changes for v in row],16)
    lines = [header+delta+""";
for(let i=0;i<changes.length;i+=4){
  const j=changes[i]*3;
  xyz[j]=changes[i+1];
  xyz[j+1]=changes[i+2];
  xyz[j+2]=changes[i+3];
}
export const e90323Mesh={
  ...e90Mesh,xyz"""]
    target = out/'e90-323i-mesh.mjs'
    print('323i adjusted vertices',len(changes),'of',len(base),'changed groups',list(groups))
else:
    header = """// Blender 生成。取点与导出脚本见 reference/blueprints/BMW-E90-335i/docs/model.py。
// 游戏局部坐标，单位 mm。轴心位于 Z = ±1380。装配时车壳抬升 15 mm。
export const e90Mesh={
  xyz:"""
    lines = [header+js_array([v for p in local for v in p],15)]
    target = out/'e90-mesh.mjs'
for tag,indices in groups.items():
    lines.append('  '+tag+':'+js_array(indices,24))
target.write_text(',\n'.join(lines)+'\n};\n')
print('E90 output',out)
