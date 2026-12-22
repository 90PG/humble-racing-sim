"""2001 Honda Integra Type R (LA-DC5) — Blender -b -P model.py -- <output>

Coordinates below are (left, up, forward), in mm from the midpoint between
the axles at ground level. The editable Blender scene uses metres, Z up.
The four orthographic drawings and the Japanese car are documented in ../README.md.
"""
import json
import math
from pathlib import Path
import sys
import tempfile

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = Path(args[0]).resolve() if args else Path(tempfile.mkdtemp(prefix='dc5-'))
out.mkdir(parents=True, exist_ok=True)
folder = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
refs = bpy.data.collections.new('DC5 • 2002 shared coupe elevations, stock JDM aero excluded')
scene.collection.children.link(refs)
q = math.pi/2
# (u, v) are road datum / axle midpoint in the actual crops. There are no
# axle marks in plan. Carry over the 925 mm nose from the side measurement.
views = [
    ('front', 194.5, 273, 300/1.730, (q,0,0), (0,2.6,0)),
    ('rear', 194.5, 275, 300/1.730, (q,0,2*q), (0,-2.6,0)),
    ('side', 402, 274, 448/2.570, (q,0,q), (-1.2,0,0)),
    ('top', 24.5+2.210*753/4.390, 200, 753/4.390, (0,0,q), (0,0,-.04))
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
    ref.color[3] = .65

vertices, faces, materials = {}, [], []
def face(group, *points, sides=(1,-1)):
    for side in sides:
        ring = []
        for x,h,z in points:
            p = tuple(round(v,3) for v in (side*x,h,z))
            idx = vertices.setdefault(p,len(vertices))
            if not ring or idx!=ring[-1]:
                ring.append(idx)
        if ring[-1]==ring[0]:
            ring.pop()
        if len(ring)>=3:
            assert len(set(ring))==len(ring), (group,points)
            faces.append(ring)
            materials.append(group)

def paint(*points):
    face('paint',*points)

def fan(group, centre, *row):
    for a,b in zip(row,row[1:]):
        face(group,centre,a,b)

def root(delta,guess=0):
    """Zero of a linear residual, e.g. where two planes meet a given line."""
    a = delta(guess)
    return guess + a/(a-delta(guess+1))

def plane(p,a,b,axis):
    u = tuple(x-y for x,y in zip(a,p))
    v = tuple(x-y for x,y in zip(b,p))
    n = [u[i-2]*v[i-1]-u[i-1]*v[i-2] for i in range(3)]
    def ordinate(x,h,z):
        return p[axis]-sum((c-d)*k for c,d,k in zip((x,h,z),p,n) if c is not None)/n[axis]
    return ordinate

# Two large side plates meet at the crease running above both wheel arches.
# The base of the side glass rises towards the rounded quarter window.
def crease(z):
    return 775-.034*z

def belt(z):
    h = 932-.05*z
    return 865-.64*(h-crease(z)),h,z

def pillar(z,h):
    x,y,_ = belt(z)
    return x-.47*(h-y),h,z

A,D = belt(859),belt(-1540)
def flank(z,h):
    return 865+.053*(h-crease(z))

def front_side(z,h):
    return flank(z,h)-.081*(z-F[2])

def rear_side(z,h):
    return flank(z,h)+.18*(z-K[2])

class End:
    """Folded lamp carrier. Each plane gives unsigned depth at (x, h)."""
    def __init__(self,direction,reference,*planes):
        self.direction,self.reference,self.planes = direction,reference,planes

    def point(self,i,x,h):
        depth,sweep,rake = self.planes[i]
        return x,h,self.direction*(depth+sweep*x+rake*(h-self.reference))

    def joint(self,i,h):
        x = root(lambda x:self.point(i-1,x,h)[2]-self.point(i,x,h)[2])
        return self.point(i,x,h)

    def corner(self,side,height):
        def point(z):
            h = height(z)
            return self.point(-1,side(z,h),h)
        return point(root(lambda z:point(z)[2]-z,1700*self.direction))

    def row(self,h0,h1,h2,edge):
        return [self.point(0,0,h0),self.joint(1,h1),self.joint(2,h2),edge]

    def lamps(self,group,low,high,bottom,top,brow=()):
        # Each lens replaces the paint. Above, below and beside it the
        # carrier and the lens share both their exact edges and normals.
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(group,*lo,*reversed(hi))
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1],*(brow if i==2 else []))
        paint(low[-1],high[-1],top[-1][-1],bottom[-1][-1])

nose = End(1,640,(2060.86,-.138,-.87),(2254,-.66,-.87),(2467,-1.015,-.87))
tail = End(-1,820,(2104,0,-.045),(2144,-.20,-.045),(3361,-2,-.16))
F = nose.corner(flank,crease)
K = (865,crease(-1520),-1520)
# The short hatch rises slightly towards the back glass. A single planar
# surface runs under each wing foot from the glass down to the lamp brow.
deck = plane((0,1024,-2060),(0,1039,-1860),D,1)
def hatch(x,z):
    return x,deck(x,None,z),z

def deck_edge(i):
    def gap(h):
        x,_,z = tail.joint(i,h) if i else tail.point(0,0,h)
        return h-deck(x,None,z)
    h = root(gap,1000)
    return tail.joint(i,h) if i else tail.point(0,0,h)

r0,r1,r2 = [deck_edge(i) for i in range(3)]
# The C-pillar, rear wing and top corner of the tail share one shoulder.
quarter = plane(K,D,r2,1)
def corner_gap(h):
    x,_,z = tail.corner(rear_side,lambda z:h)
    return h-quarter(x,None,z)
R = tail.corner(rear_side,lambda z:root(corner_gap,863))
nose_low = nose.row(506,501,548,nose.corner(front_side,lambda z:593))
nose_high = nose.row(699,705,792,F)
tail_low = tail.row(699,680,668,tail.corner(rear_side,lambda z:705))
tail_high = [r0,r1,r2,R]
# Meet the painted shoulder on the outer edge of the cowl. Its lower
# point stays with the shoulder rather than following the screen rake.
ridge = nose.point(2,680,819)
cowl_edge = (706,plane(A,F,ridge,1)(706,None,974),974)
# The two scallops below each early lamp are cut into a single white
# or red silhouette. The outer planes wrap past the bumper into the wing.
a,b = nose.joint(2,624),nose.joint(2,780)
nose.lamps('head',nose_low,nose_high,[
    [nose.point(1,391,633),nose.point(1,464,576),nose.point(1,520,579),a],
    [a,nose.point(2,653,583),nose.point(2,709,590),nose.point(2,778,636)]
],[
    [nose.point(1,432,702),nose.point(1,505,748),b],
    [b,nose.point(2,694,793),nose.point(2,749,751)]
],[ridge])

a,b = tail.joint(2,778),tail.joint(2,902)
tail.lamps('tail',tail_low,tail_high,[
    [tail.point(1,230,775),tail.point(1,355,775),tail.point(1,423,749),
     tail.point(1,513,778),tail.point(1,603,751),a],
    [a,tail.point(2,789,778)]
],[
    [tail.point(1,311,887),tail.point(1,370,905),b],
    [b,tail.point(2,728,892)]
])

# The nose turns into the bumper at a different depth from the front lamps.
# Use common planes above and below the horizontal break wherever possible.
def bridge(row,i,point,x,z):
    y = plane(row[i],row[i+1],point,1)(x,None,z)
    return x,y,z

def front_at(z,h):
    return front_side(z,h),h,z

def rear_at(z,h):
    return rear_side(z,h),h,z

# Lip below the lenses, then the intake face and lower skirt.
j0 = (0,489,2210)
j1 = bridge(nose_low,0,j0,380,2152)
j2 = bridge(nose_low,1,j1,608,2063)
j3 = bridge(nose_low,2,j2,743,1960)
j4 = front_at(1730,503)
nose_belt = [j0,j1,j2,j3,j4]
paint(nose_low[0],nose_low[1],j1,j0)
paint(nose_low[1],j1,j2,nose_low[2])
paint(nose_low[2],j2,j3,nose_low[3])
paint(nose_low[3],j3,j4)

def skirt(row,end,rake,h):
    # The last side facet returns to the fender instead of protruding
    # through it. Each strip is a single plane, even on the swept corners.
    def lower(p):
        x,y,z = p
        return x,h,z+rake*(h-y)
    base = list(map(lower,row))
    if end==rear_side:
        # At the rear the last facet is almost parallel to the flank.
        # Anchor its outer edge first, then intersect the two folded planes.
        base[-1] = rear_at(base[-1][2],h)
        inner = plane(row[-3],row[-2],base[-3],0)
        outer = plane(row[-2],row[-1],base[-1],0)
        z = root(lambda z:inner(None,h,z)-outer(None,h,z),base[-2][2])
        base[-2] = (inner(None,h,z),h,z)
    else:
        outer = plane(row[-2],row[-1],base[-2],0)
        z = root(lambda z:outer(None,h,z)-end(z,h),base[-1][2])
        base[-1] = (end(z,h),h,z)
    for a,b,c,d in zip(row,row[1:],base,base[1:]):
        paint(a,b,d,c)
    return base

chin = skirt(nose_belt,front_side,.094,222)
toe = skirt(chin,front_side,-.262,147)
# Behind the lamps the bumper is rounder in plan than the short hatch.
# Give the broad central face a nearly vertical number plate.
b0 = (0,633,-2180)
b1 = bridge(tail_low,0,b0,530,-2131)
b2 = bridge(tail_low,1,b1,688,-2075)
b3 = bridge(tail_low,2,b2,759,-1985)
b4 = rear_at(-1788,633)
bumper = [b0,b1,b2,b3,b4]
paint(tail_low[1],tail_low[0],b0,b1)
paint(tail_low[1],tail_low[2],b2,b1)
paint(tail_low[2],tail_low[3],b3,b2)
paint(tail_low[3],b3,b4)
heel = skirt(bumper,rear_side,-.115,181)

# Liners return inward to clear the widest tyre through full lock with a
# 40 mm drop. The arch at the sill is a continuation of the painted skirt.
def arch(z,inner,span,fold):
    # At the corner of each wheel arch the crease changes direction in
    # plan. Use this station for the second vertex on the upper arch.
    sign = 1 if z>0 else -1
    outer = front_side if z>0 else rear_side
    end = 147 if z>0 else 181
    extent = z+sign*span
    seam_z = z-sign*span
    lip = [(outer(extent,end),end,extent),
           (outer(extent-sign*4,465),465,extent-sign*4),
           (flank(fold[2],636),636,fold[2]),
           (flank(z,705),705,z),
           (flank(z-210*sign,641),641,z-210*sign),
           (flank(seam_z+sign*4,465),465,seam_z+sign*4),
           (flank(seam_z,245),245,seam_z),
           (flank(seam_z,147)+21,147,seam_z)]
    a,b = (inner,end,extent),(inner,147,seam_z)
    u,v = (inner,734,extent),(inner,734,seam_z)
    fan('trim',u,a,*lip[:4],v)
    fan('trim',v,b,*lip[:2:-1])
    face('trim',a,b,v,u)
    return lip,[lip[0],a,b,lip[-1]]

front,front_floor = arch(1285,431,369,F)
rear,rear_floor = arch(-1285,586,361,K)
paint(F,nose_low[3],j4,chin[-1],toe[-1],*front[:3])
paint(F,K,*rear[2:7],*front[6:1:-1])
paint(K,R,tail_low[3],b4,heel[-1],*rear[:3])
paint(front[6],rear[6],rear[7],front[7])
face('trim',*toe,*front_floor,*rear_floor[3:1:-1],(0,147,-924))
face('trim',(0,147,-924),rear_floor[2],rear_floor[1],(0,181,-1646))
face('trim',(0,181,-1646),rear_floor[1],rear_floor[0],*heel[::-1])

# A very shallow shoulder between the side windows and the wheel arches.
paint(K,R,r2,D)
paint(K,F,A,D)
f0,f1,f2,_ = nose_high
cowl = [(0,952,1158),(400,950,1124),cowl_edge]
# Three transverse folds per half roof. Intersect each with the side of
# the cabin so neither the header nor the roof has a diagonal crease.
def roof_edge(z,panel):
    h = root(lambda h:panel(pillar(z,h)[0],None,z)-h,1310)
    return pillar(z,h)

peak_f,peak_r = (0,1390,-159),(0,1385,-492)
a3 = pillar(-159,1356)
a4 = roof_edge(-492,plane(peak_f,peak_r,a3,1))
screen_top,glass_top = (0,1334,270),(0,1346,-837)
forward = plane(peak_f,a3,screen_top,1)
aft = plane(peak_r,a4,glass_top,1)
a2,a5 = roof_edge(135,forward),roof_edge(-797,aft)
rail = [A,a2,a3,a4,a5,D]
brow = [screen_top,(546,forward(546,None,217),217)]
lintel = [glass_top,(536,aft(536,None,-864),-864)]
back = [hatch(0,-1862),hatch(400,-1809),hatch(574,-1668)]
# On the hood the centre crown is highest. Fit two broad planes, and
# continue the second fold out to the shoulder over the headlamps.
peak = (0,844,1654)
h1 = plane(f0,f1,peak,1)
h2 = plane(cowl[0],cowl[1],peak,1)
z = root(lambda z:h1(465,None,z)-h2(465,None,z),1620)
bend = (465,h1(465,None,z),z)
paint(f0,f1,bend,peak)
paint(peak,bend,cowl[1],cowl[0])
fan('paint',bend,f1,f2,ridge,cowl[2],cowl[1])
paint(A,F,ridge,cowl[2])
# Cut the two supports directly into the panel of the hatch. These are
# corners of the same mesh, so the wing cannot float over the quarter.
# Intersect both raked faces of the blade with the hatch. The outside
# of each support leans inward as it rises from the rear quarter.
def wing_section(leading,h):
    if leading:
        return -1932-.84*(h-1211)
    return -2077-.51*(h-1223)

def wing_corner(leading,outside,h):
    x = 648-.149*(h-1211) if outside else 571-.05*(h-1211)
    return x,h,wing_section(leading,h)

def support(leading,outside):
    def gap(h):
        x,_,z = wing_corner(leading,outside,h)
        return h-deck(x,None,z)
    return wing_corner(leading,outside,root(gap,1000))

foot = [support(True,False),support(True,True),support(False,True),support(False,False)]
paint(r0,r1,r2,foot[3],foot[0],*reversed(back))
paint(r2,foot[3],foot[2])
paint(r2,foot[2],foot[1],D)
paint(D,foot[1],foot[0],back[-1])

# A continuous pane on each side. The jamb around the rounded rear corner
# and the painted base are on the same plane, without a divider on the glass.
w = [pillar(z,h) for z,h in [
    (715,921),(208,1224),(-8,1295),(-279,1312),(-538,1294),
    (-811,1228),(-1085,1114),(-1119,1084),(-1040,1033),(-851,996)]]
face('frame',A,a2,a3,*w[3::-1])
face('frame',a3,a4,a5,*w[5:2:-1])
face('frame',a5,D,*w[:4:-1])
face('frame',D,A,w[0],w[-1])
fan('frame',cowl[-1],A,a2,brow[-1])
fan('frame',back[-1],D,a5,lintel[-1])
def crown(z,h):
    return pillar(z,h)[0]+19,h,z
p,t = crown(95,1092),crown(-555,1134)
fan('glass',p,t,*w[3::-1],t)
fan('glass',t,*w[3:],w[0])
fan('glass',(0,1166,714),*cowl,*reversed(brow))
fan('glass',(0,1212,-1352),*back,*reversed(lintel))

face('roof',peak_f,*brow,a2,a3)
face('roof',peak_f,a3,a4,peak_r)
face('roof',peak_r,*lintel,a5,a4)

# The JDM wing sweeps back and narrows towards the blade. Its two ends
# connect to the supports without a hidden overlapping pair of end caps.
waist = [wing_corner(True,False,1173),wing_corner(False,False,1185)]
blade = [wing_corner(True,False,1211),wing_corner(True,True,1211),
         wing_corner(False,True,1223),wing_corner(False,False,1223)]
paint(foot[0],foot[1],blade[1],blade[0],waist[0])
paint(foot[3],foot[2],blade[2],blade[3],waist[1])
paint(foot[1],foot[2],blade[2],blade[1])
paint(foot[0],foot[3],waist[1],waist[0])
paint(*blade)
spine = [waist[0],blade[0],blade[-1],waist[-1]]
for a,b in zip(spine,spine[1:]+spine[:1]):
    face('paint',a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),sides=(1,))

# Mirror feet tuck into the painted frame at the front of the door.
mirror = [(x,h,529-.38*(x-810)) for x,h in
          [(821,946),(954,955),(986,991),(977,1060),(845,1060)]]
cap = (895,1020,667)
mount = (760,909,766)
face('mirror',*mirror)
fan('housing',cap,*mirror[1:],mirror[0])
fan('trim',mount,cap,mirror[0],mirror[1],cap)

# Dark inserts follow their bumper facet, offset by 2–4 mm in Z.
def inset(group,row,i,profile,offset,sides=(1,-1)):
    z = plane(row[0][i],row[0][i+1],row[1][i],2)
    face(group,*[(x,h,z(x,h,None)+offset) for x,h in profile],sides=sides)

inset('grille',(nose_low,nose_high),0,[(0,689),(350,691),(224,610),(0,565)],2)
air = (nose_belt,chin)
inset('grille',air,0,[(0,238),(380,238),(380,377),(0,377)],2)
inset('grille',air,1,[(380,238),(414,243),(445,376),(380,377)],2)
inset('grille',air,1,[(491,254),(568,264),(606,306),(582,357),(508,369),(485,339)],2)
# Rigid plates span the centre crease and follow the vertical rake.
def plate(group,row,profile,offset):
    z = plane(row[0][0],row[0][1],row[1][0],2)
    face(group,*[(x,h,z(0,h,None)+offset) for x,h in profile],sides=(1,))

plate('accent',(bumper,heel),[(-171,365),(171,365),(171,533),(-171,533)],-3)

# One polygonal tailpipe, on the right (-X).
ring = [(465+45*math.cos(k*math.pi/3),224+45*math.sin(k*math.pi/3)) for k in range(6)]
inset('grille',(bumper,heel),0,ring,-4,(-1,))

plate('red',(nose_low,nose_high),[(-45,664),(45,664),(37,608),(-37,608)],8)
plate('red',(tail_low,tail_high),[(-43,907),(-36,842),(36,842),(43,907)],-5)

colors = dict(paint='fbf5df',frame='fbf5df',roof='fbf5df',glass='34495b',trim='212832',
              head='ffffff',tail='e32032',mirror='667785',housing='fbf5df',
              grille='0b1016',accent='212832',red='ce2333')
mesh = bpy.data.meshes.new('DC5 body')
mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in vertices],[],faces)
mesh.update()
for tag,col in colors.items():
    mat = bpy.data.materials.new(tag)
    mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mesh.materials.append(mat)
for poly,group in zip(mesh.polygons,materials):
    if group!='glass' and len(poly.vertices)>3:
        points = [mesh.vertices[i].co for i in poly.vertices]
        assert max(abs((p-points[0]).dot(poly.normal)) for p in points)<.00001, (group,points)
    poly.material_index = mesh.materials.find(group)
    poly.use_smooth = group=='glass'

bm = bmesh.new()
bm.from_mesh(mesh)
def kind(f):
    return mesh.materials[f.material_index].name
def surface(f):
    return kind(f) not in ('accent','grille','red')
def game(v):
    return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
bm.normal_update()
# Fuse only truly planar centre pairs. Preserve every change in slope.
joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts)
         and len(e.link_faces)==2 and kind(e.link_faces[0])==kind(e.link_faces[1])
         and e.calc_face_angle()<1e-4]
bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
unused = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2
          and sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
bmesh.ops.dissolve_verts(bm,verts=unused)
bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
bm.normal_update()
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
        assert f.normal.z>.75, ('folded roof',tri)
for e in bm.edges:
    if any(surface(f) for f in e.link_faces):
        assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])

print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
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
        assert any(tuple(map(abs,game(v)))==mount for v in base.verts), ('unexpected overlap',i,j)
        contacts.add(base.calc_center_median().x>0)
assert len(contacts)==2, 'detached mirror'
bm.to_mesh(mesh)
bm.free()
mesh.update()

bounds = [(min(v.co[i] for v in mesh.vertices),max(v.co[i] for v in mesh.vertices)) for i in range(3)]
for (lo,hi),(target_min,target_max) in zip(bounds,[(-.986,.986),(-2.210,2.180),(.147,1.390)]):
    assert max(abs(lo-target_min),abs(hi-target_max))<1e-6, ('envelope',bounds)
assert 450<=len(mesh.polygons)<=550, 'passenger car budget'
obj = bpy.data.objects.new('Integra Type R • LA-DC5 • 2001 JDM',mesh)
scene.collection.objects.link(obj)
obj['wheelbase_mm'] = 2570
obj['axle_track_mm'] = 1490
obj['triangles'] = len(mesh.polygons)
obj['reference'] = 'The-Blueprints 7590 • DC5 coupe. Wing, skirts and bumpers from 2001 JDM photos.'
bpy.context.view_layer.objects.active = obj
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'MATERIAL'
        view.overlay.show_floor = False
        view.region_3d.view_location = (0,0,.74)
        view.region_3d.view_distance = 5.7
        view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.file.pack_all()
for photo in refs.objects:
    photo.data.filepath = '//../'+photo.name+'.png'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'DC5.blend'))

# Keep each triangle's winding and material. Convert Blender (X,Y,Z)
# to local (X,Z,-Y). The runtime only averages normals inside each pane.
(out/'dc5-mesh.json').write_text(json.dumps(triangles,separators=(',',':'))+'\n')
def array(values,stride):
    def number(v):
        return str(int(v)) if int(v)==v else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

coords,groups = {},{}
for group,tris in triangles.items():
    groups[group] = [coords.setdefault(tuple(p),len(coords)) for tri in tris for p in tri]
lines = ['''// 2001 日规 Integra Type R。由 reference/blueprints/Honda-Integra-DC5/docs/model.py 导出。
// 单位 mm，车头朝 +Z，前后轮心位于 ±1285。玻璃按共用顶点计算法线。
export const dc5Mesh={
  xyz:'''+array([v for p in coords for v in p],15)]
for group,indices in groups.items():
    lines.append('  '+group+':'+array(indices,24))
module = ',\n'.join(lines)+'\n};\n'

# The collision envelope and projected cabin polygons use the very same
# stations as the model. Only the frame's outer edge enters the side area.
def metres(v):
    return round(v/1000,6)

def outline(points):
    return [[metres(z),metres(h)] for x,h,z in points]

perimeter = [A,cowl[-1],brow[-1],*rail[1:-1],lintel[-1],back[-1],D]
for name,points in [('Roofline',perimeter),('SideGlass',w)]:
    module += 'export const dc5'+name+'='+json.dumps(outline(points),separators=(',',':'))+';\n'
(out/'dc5-mesh.mjs').write_text(module)
