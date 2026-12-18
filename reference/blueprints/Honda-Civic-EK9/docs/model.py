"""1997 Honda Civic Type R (E-EK9) — Blender -b -P model.py -- <output>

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
out = Path(args[0]).resolve() if args else Path(tempfile.mkdtemp(prefix='ek9-'))
out.mkdir(parents=True, exist_ok=True)
folder = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
refs = bpy.data.collections.new('EK9 • 24942 • three-door Type R')
scene.collection.children.link(refs)
q = math.pi/2
# Origins in the four PNG files. Use track-independent body width at each
# end, wheelbase at the side, overall length in plan. The front axle is
# 860 mm behind the nose. No independent X/Y scaling of the drawings.
views = [
    ('front', 182.6, 253.5, 281/1.695, (q,0,0), (0,2.6,0)),
    ('rear', 182.6, 261, 281/1.695, (q,0,2*q), (0,-2.6,0)),
    ('side', 409.5, 268, 451.5/2.620, (q,0,q), (-1.2,0,0)),
    ('top', 35.5+2.170*720/4.180, 186.5, 720/4.180, (0,0,q), (0,0,-.04))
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


# The outer fold connects the fenders. The waist below the quarter glass
# climbs a little faster. A single belt plane runs the length of the door.
def crease(z):
    return 780-.046*z

def belt(z):
    h = 884-.048*z
    return 847.5-.61*(h-crease(z)),h,z

def pillar(z,h):
    x,y,_ = belt(z)
    return x-.444*(h-y),h,z

def flank(z,h):
    return 847.5+.064*(h-crease(z))

def fore(z,h):
    return flank(z,h)-.153*(z-F[2])

def aft(z,h):
    return flank(z,h)+.106*(z-K[2])

A,D = belt(778),belt(-1480)
nose = End(1,550,(2098,-.08,-.57),(2250,-.52,-.57),(2903,-1.56,-.57))
tail = End(-1,800,(1931,-.052,-.07),(1992,-.18,-.07),(2908,-1.553,-.17))
F = nose.corner(flank,crease)
K = (847.5,crease(-1500),-1500)
nose_lo = nose.row(507,501,500,nose.corner(fore,lambda z:509))
# The bonnet front edge spans the lamp carrier and the central fold.
peak = (0,780,1690)
f0,f1 = nose.point(0,0,630),nose.joint(1,633)
leading = plane(f0,f1,peak,1)
def brow_gap(h):
    x,_,z = nose.joint(2,h)
    return leading(x,None,z)-h

f2 = nose.joint(2,root(brow_gap,703))
nose_hi = [f0,f1,f2,F]
tail_lo = tail.row(601,600,597,tail.corner(aft,lambda z:607))
shoulder = plane(K,D,F,1)
def shoulder_edge(z):
    return root(lambda h:shoulder(aft(z,h),None,z)-h,870)

tail_hi = tail.row(978,973,967,tail.corner(aft,shoulder_edge))
ridge = nose.point(2,696,708.5)


# From the white outer lens up to the high point above the reflector.
# The outboard cut runs back around the corner, alongside the wheel.
a,b = nose.joint(2,520),nose.joint(2,674)
nose.lamps('head',nose_lo,nose_hi,[
    [nose.point(1,399,538),nose.point(1,425,519),a],
    [a,nose.point(2,759,524),nose.point(2,778,547)]
],[
    [nose.point(1,412,588),nose.point(1,474,641),nose.point(1,554,668),b],
    [b,nose.point(2,693,667),nose.point(2,748,625)]
],[ridge])
a,b = tail.joint(2,631),tail.joint(2,950)
tail.lamps('tail',tail_lo,tail_hi,[
    [tail.point(1,564,632),a],
    [a,tail.point(2,782,632)]
],[
    [tail.point(1,595,950),b],
    [b,tail.point(2,679,943),tail.point(2,741,865),tail.point(2,775,778)]
])


# A bumper corner has its own stations in plan. Intersect its upper lip
# with the plane below the lens rather than twisting the transition.
def bridge(row,i,point,x,z):
    y = plane(row[i],row[i+1],point,1)(x,None,z)
    return x,y,z

def wing_at(side,z,h):
    return side(z,h),h,z

j0 = (0,499.5,2170)
j1 = bridge(nose_lo,0,j0,385,2125)
j2 = bridge(nose_lo,1,j1,580,2060)
j3 = bridge(nose_lo,2,j2,741,1930)
j4 = wing_at(fore,1760,472)
front_band = [j0,j1,j2,j3,j4]
b0 = (0,588,-2010)
b1 = bridge(tail_lo,0,b0,468,-1986)
b2 = bridge(tail_lo,1,b1,665,-1944)
b3 = bridge(tail_lo,2,b2,749,-1888)
b4 = wing_at(aft,-1790,567)
rear_band = [b0,b1,b2,b3,b4]
for upper,lower in [(nose_lo,front_band),(tail_lo,rear_band)]:
    for i,(a,b) in enumerate(zip(upper,upper[1:])):
        paint(a,b,lower[i+1],lower[i])
    paint(upper[-1],lower[-2],lower[-1])


def wrap(row,side,rake,h):
    # Follow each lip with straight-sided facets. The last one meets the
    # plane of the arch, so its return is a plane intersection too.
    bottom = [(x,h,z+rake*(h-y)) for x,y,z in row]
    plane_x = plane(row[-2],row[-1],bottom[-2],0)
    z = root(lambda z:plane_x(None,h,z)-side(z,h),row[-1][2])
    bottom[-1] = wing_at(side,z,h)
    for a,b,c,d in zip(row,row[1:],bottom,bottom[1:]):
        paint(a,b,d,c)
    return bottom

chin = wrap(front_band,fore,.145,226)
toe = wrap(chin,fore,-.26,158)
skirt = wrap(rear_band,aft,-.036,354)
heel = wrap(skirt,aft,-.43,214)


# The crease changes sweep exactly at an upper arch vertex. Return the
# liner to a separate inner wall, leaving room for steering and lowering.
def arch(z,inner,span,fold,side,end):
    sign = 1 if z>0 else -1
    far,near = z+sign*span,z-sign*span
    lip = [wing_at(side,far,end),
           wing_at(side,far-sign*23,468),
           wing_at(flank,fold[2],627),
           wing_at(flank,z,676),
           wing_at(flank,z-190*sign,620),
           wing_at(flank,near+sign*24,467),
           wing_at(flank,near,246),
           (flank(near,158)+18,158,near)]
    a,b = (inner,end,far),(inner,158,near)
    u,v = (inner,704,far),(inner,704,near)
    fan('trim',u,a,*lip[:4],v)
    fan('trim',v,b,*lip[:2:-1])
    face('trim',a,b,v,u)
    return lip,[lip[0],a,b,lip[-1]]

front,front_floor = arch(1310,439,361,F,fore,158)
rear,rear_floor = arch(-1310,580,352,K,aft,214)
paint(F,nose_lo[3],j4,chin[-1],toe[-1],*front[:3])
paint(F,K,*rear[2:7],*front[6:1:-1])
paint(K,tail_hi[3],tail_lo[3],b4,skirt[-1],heel[-1],*rear[:3])
paint(front[6],rear[6],rear[7],front[7])
rear_inner = (0,158,rear_floor[2][2])
rear_outer = (0,214,rear_floor[1][2])
face('trim',*toe,*front_floor,*rear_floor[3:1:-1],rear_inner)
face('trim',rear_inner,rear_floor[2],rear_floor[1],rear_outer)
face('trim',rear_outer,rear_floor[1],rear_floor[0],*heel[::-1])

# The vertical rear lamps sit under the hatch. The painted shoulder is
# uninterrupted from the tip of the A pillar to the end of the quarter.
r0,r1,r2,R = tail_hi
paint(K,F,A,D,R)
paint(D,r2,R)

# Hood crown and the creases that sweep back from the headlight brows.
fender = plane(A,F,ridge,1)
cowl_edge = (711,fender(711,None,838),838)
outboard = plane(f2,ridge,cowl_edge,1)
z = root(lambda z:leading(439,None,z)-outboard(439,None,z),1715)
bend = (439,leading(439,None,z),z)
centre = plane(peak,bend,(0,894,1040),1)
z = root(lambda z:centre(400,None,z)-outboard(400,None,z),994)
cowl = [(0,894,1040),(400,centre(400,None,z),z),cowl_edge]
paint(f0,f1,f2,bend,peak)
paint(peak,bend,cowl[1],cowl[0])
paint(bend,f2,ridge,cowl[2],cowl[1])
paint(A,F,ridge,cowl[2])

# The roof is made of three shallow planar facets per side. Solve the
# rail heights from those planes so the triangulation adds no diagonals.
def rail_point(z,panel):
    h = root(lambda h:panel(pillar(z,h)[0],None,z)-h,1300)
    return pillar(z,h)

peak_f,peak_r = (0,1360,-186),(0,1355,-861)
a3 = pillar(-186,1325)
a4 = rail_point(-861,plane(peak_f,peak_r,a3,1))
forward = plane(peak_f,a3,(0,1293,245),1)
backward = plane(peak_r,a4,(0,1310,-1198),1)
a2,a5 = rail_point(161,forward),rail_point(-1112,backward)
rail = [A,a2,a3,a4,a5,D]
brow = [(0,1293,245),(535,forward(535,None,173),173)]
lintel = [(0,1310,-1198),(471,backward(471,None,-1177),-1177)]
back_mid = (0,982,-1870)
hatch = plane(r0,r1,back_mid,1)
back_inner = (400,hatch(400,None,-1826),-1826)
hatch_corner = plane(r1,r2,back_inner,1)
back = [back_mid,back_inner,(652,hatch_corner(652,None,-1717),-1717)]
face('roof',peak_f,*brow,a2,a3)
face('roof',peak_f,a3,a4,peak_r)


# No B-pillar between the long door and fixed quarter glass. Slight
# crown confined to glass, with a single perimeter on the frame plane.
w = [pillar(z,h) for z,h in [
    (697,867),(184,1184),(-5,1268),(-223,1292),(-693,1290),
    (-907,1261),(-1042,1207),(-1241,1068),(-1267,1015),(-1226,974),(-1075,952)]]
face('frame',A,a2,a3,*w[3::-1])
face('frame',a3,a4,a5,*w[5:2:-1])
face('frame',a5,D,*w[:4:-1])
face('frame',D,A,w[0],w[-1])
fan('frame',cowl[-1],A,a2,brow[-1])

def crown(z,h):
    return pillar(z,h)[0]+18,h,z
p,t = crown(109,1054),crown(-748,1112)
fan('glass',p,t,*w[3::-1],t)
fan('glass',t,*w[3:],w[0])
fan('glass',(0,1132,633),*cowl,*reversed(brow))


def along(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))

# Each end plate grows out of the C-pillar. The four lower perimeter
# edges replace part of the painted frame and are shared by both meshes.
L,G = lintel[-1],back[-1]
U = along(L,a5,.71)
V,W = along(L,G,.224),along(U,G,.224)
face('roof',peak_r,*lintel,U,a5,a4)
face('frame',a5,U,W,V,G)
face('frame',a5,G,D)
fan('glass',(0,1168,-1540),*back,V,*reversed(lintel))
# A narrow painted return from the rear screen to the tail lamp brows.
paint(r0,r1,back[1],back[0])
paint(r1,r2,G,back[1])
paint(r2,G,D)

# A low, upswept blade with open air beneath the centre and triangular
# end plates. The two long faces meet without any internal end caps.
front_top,front_under = (471,1341,-1206),(471,1316,-1206)
rear_top,rear_under = (471,1351,-1476),(471,1314,-1476)
front_out,rear_out = (580,1341,-1206),(550,1351,-1476)
tip = (550,1295,-1476)
paint(front_top,front_out,rear_out,rear_top)
paint(rear_top,rear_out,tip,rear_under)
fan('paint',U,L,front_under,front_top,front_out)
fan('paint',W,U,front_out,rear_out,tip)
fan('paint',V,L,front_under,rear_under,tip,W)
blade = [front_top,rear_top,rear_under,front_under]
for a,b in zip(blade,blade[1:]+blade[:1]):
    face('paint',a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),sides=(1,))


# One rear-facing, flat mirror per side. A tapered mounting triangle
# connects the painted cap to the front corner of the window reveal.
mirror = [(x,h,534-.43*(x-819)) for x,h in
          [(817,865),(937,881),(963,914),(954,984),(830,990)]]
cap = (887,966,614)
mount = (773,864,739)
face('mirror',*mirror)
fan('housing',cap,*mirror[1:],mirror[0])
fan('trim',mount,cap,mirror[0],mirror[1],cap)

# Single-colour inserts on the facing planes, 2–3 mm away from the paint.
def inset(group,row,i,profile,offset):
    z = plane(row[0][i],row[0][i+1],row[1][i],2)
    face(group,*[(x,h,z(x,h,None)+offset) for x,h in profile])

inset('grille',(nose_lo,nose_hi),0,[(0,588),(274,588),(263,558),(238,537),(0,537)],2)
air = (front_band,chin)
inset('grille',air,0,[(0,238),(385,238),(385,374),(0,374)],2)
inset('grille',air,1,[(385,238),(460,238),(484,258),(489,355),(469,374),(385,374)],2)
inset('accent',(tail_lo,tail_hi),0,[(0,668),(145,668),(163,682),(174,833),(0,833)],-3)


colors = dict(paint='f3efe3',frame='f3efe3',roof='f3efe3',glass='34495b',trim='212832',
              head='ffffff',tail='e32032',mirror='667785',housing='f3efe3',
              grille='0b1016',accent='212832')
mesh = bpy.data.meshes.new('EK9 body')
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
    return kind(f) not in ('accent','grille')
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
        # A lamp cut that crosses the bumper edge can be topologically
        # closed but leave a folded triangle covering the lens.
        if {kind(f) for f in e.link_faces} in ({'paint','head'},{'paint','tail'}):
            a,b = e.link_faces
            assert a.normal.dot(b.normal)>.99999, ('folded lamp rim',[game(v) for v in e.verts])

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
for (lo,hi),(target_min,target_max) in zip(bounds,[(-.963,.963),(-2.170,2.010),(.158,1.360)]):
    assert max(abs(lo-target_min),abs(hi-target_max))<1e-6, ('envelope',bounds)
assert 450<=len(mesh.polygons)<=550, 'passenger car budget'
obj = bpy.data.objects.new('Civic Type R • E-EK9 • 1997 JDM',mesh)
scene.collection.objects.link(obj)
obj['wheelbase_mm'] = 2620
obj['axle_track_mm'] = 1480
obj['triangles'] = len(mesh.polygons)
obj['reference'] = '1997 JDM Honda Fact Book p.13 + The-Blueprints 24942. See ../README.md.'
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
bpy.ops.wm.save_as_mainfile(filepath=str(out/'EK9.blend'))

# Keep each triangle's winding and material. Convert Blender (X,Y,Z)
# to local (X,Z,-Y). The runtime only averages normals inside each pane.
(out/'ek9-mesh.json').write_text(json.dumps(triangles,separators=(',',':'))+'\n')
def array(values,stride):
    def number(v):
        return str(int(v)) if int(v)==v else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

coords,groups = {},{}
for group,tris in triangles.items():
    groups[group] = [coords.setdefault(tuple(p),len(coords)) for tri in tris for p in tri]
lines = ['''// 1997 日规 Civic Type R。由 reference/blueprints/Honda-Civic-EK9/docs/model.py 导出。
// 单位 mm，车头朝 +Z，前后轮心位于 ±1310。玻璃按共用顶点计算法线。
export const ek9Mesh={
  xyz:'''+array([v for p in coords for v in p],15)]
for group,indices in groups.items():
    lines.append('  '+group+':'+array(indices,24))
module = ',\n'.join(lines)+'\n};\n'

# Project the frame and side glass from the same points as the rendered
# panels, following the cutout in the C-pillar at the foot of the wing.
def metres(v):
    return round(v/1000,6)

def outline(points):
    return [[metres(z),metres(h)] for x,h,z in points]

perimeter = [A,cowl[-1],brow[-1],*rail[1:-1],U,W,V,G,D]
for name,points in [('Roofline',perimeter),('SideGlass',w)]:
    module += 'export const ek9'+name+'='+json.dumps(outline(points),separators=(',',':'))+';\n'
(out/'ek9-mesh.mjs').write_text(module)
