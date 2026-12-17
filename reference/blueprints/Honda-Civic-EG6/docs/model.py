"""Build the 1993 JDM Civic SiR three-door body from Honda's four drawings.
blender -b --python-exit-code 1 -P model.py -- <output-directory>

Coordinates here are (lateral, height, forward) in mm from the ground below
the wheelbase midpoint. Blender uses metres, Z up and the nose towards -Y.
"""
import json
import math
import sys
import tempfile
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[1]
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = Path(args[0]).resolve() if args else Path(tempfile.mkdtemp(prefix='eg6-'))
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
refs = bpy.data.collections.new('Honda 1991 • Civic three-door SiR • Fact Book 32')
scene.collection.children.link(refs)

# Pixel centres, px/m, rotation and location of each orthographic backdrop.
# No axle marks in plan. Place the front bumper 800 mm beyond the front axle.
q = math.pi/2
views = [
    ('front', 140, 159.7, 180.5/1.695, (q,0,0), (0,2.2,0)),
    ('rear', 147, 176.4, 199/1.695, (q,0,2*q), (0,-2.3,0)),
    ('side', 194.8, 146, 213.5/2.570, (q,0,q), (-1.1,0,0)),
    ('top', 7.65+2085*345.5/4070, 86.4, 345.5/4.070, (0,0,q), (0,0,-.06))
]
for name,u,v,scale,angles,location in views:
    pic = bpy.data.images.load(str(folder/(name+'.png')))
    w,h = pic.size
    ref = bpy.data.objects.new(name,None)
    refs.objects.link(ref)
    ref.empty_display_type = 'IMAGE'
    ref.data = pic
    ref.location = location
    ref.rotation_euler = angles
    ref.empty_image_offset = (-(u+.5)/w,(v+.5)/h-1)
    ref.empty_display_size = max(w,h)/scale
    ref.empty_image_depth = 'BACK'
    ref.empty_image_side = 'FRONT'
    ref.show_empty_image_perspective = False
    ref.show_empty_image_only_axis_aligned = True
    ref.hide_render = ref.hide_select = True
    ref.color[3] = .7

# Build one connected, closed skin. Mirror the half body at the centre and
# weld exact shared boundaries before Blender computes outward winding.
vertices, faces, groups = {}, [], []
def face(group,*points):
    for side in (1,-1):
        ids = []
        for x,y,z in points:
            p = tuple(round(a,3) for a in (x*side,y,z))
            index = vertices.setdefault(p,len(vertices))
            if not ids or index!=ids[-1]:
                ids.append(index)
        if ids[-1]==ids[0]:
            ids.pop()
        assert len(ids)==len(set(ids)) and len(ids)>=3, (group,points)
        faces.append(ids)
        groups.append(group)

def paint(*points):
    face('paint',*points)

def fan(group,pole,*chain):
    for a,b in zip(chain,chain[1:]):
        face(group,pole,a,b)

def solve(error,t=0):
    # All intersections are linear. Evaluate over a long enough baseline
    # to keep vertices identical when they are rounded to a micron.
    a,b = error(t),error(t+10)
    return t+10*a/(a-b)

def meet(a,b,c,line):
    u,v,w = (q-p for p,q in zip(a,b))
    r,s,t = (q-p for p,q in zip(a,c))
    normal = (v*t-w*s,w*r-u*t,u*s-v*r)
    def error(h):
        return sum(n*(p-q) for n,p,q in zip(normal,line(h),a))
    return line(solve(error,500))

def crease(z):
    return 769-.045*z

def flank(z,h):
    x = 847.5-.064*(crease(z)-h)
    return x-.17*max(0,z-1433)+.13*min(0,z+1433)

def side(z,h):
    return flank(z,h),h,z

# Each lamp replaces part of the sheet metal. The planes are specified by
# a plan contour at a reference height and the rake of each straight facet.
class End:
    def __init__(self,sign,level,contour,rakes):
        self.sign = sign
        self.level = level
        self.planes = []
        for (x,z),(x1,z1),rake in zip(contour[:-1],contour[1:],rakes,strict=True):
            self.planes.append((x,z,(z1-z)/(x1-x),rake))

    def point(self,i,x,h):
        a,b,slope,rake = self.planes[i]
        return x,h,self.sign*(b+slope*(x-a)+rake*(h-self.level))

    def joint(self,i,h):
        x = solve(lambda x:self.point(i-1,x,h)[2]-self.point(i,x,h)[2])
        return self.point(i,x,h)

    def edge(self,height):
        def gap(z):
            h = height(z)
            return z-self.point(-1,flank(z,h),h)[2]
        z = solve(gap,self.sign*1670)
        return side(z,height(z))

    def row(self,*heights):
        a,b,c = heights
        return [self.point(0,0,a),self.joint(1,b),self.joint(2,c),self.edge(crease)]

nose = End(1,550,[(0,2038),(320,2002),(640,1890),(840,1609)],[-.88,-.88,-.39])
tail = End(-1,735,[(0,1902),(335,1891),(620,1840),(820,1592)],[-.08,-.08,-.07])
# Both ends of the door lie on the same flank and shoulder planes.
def belt(z):
    return 854-.045*z

def pillar(z,h):
    return 788-.56*(h-belt(z)),h,z

F,R = (side(z,crease(z)) for z in (1433,-1433))
A,B = (pillar(z,belt(z)) for z in (812,-1433))

# Two broad planes per half of the hood. Follow their common fold from
# the centreline out to the ridge, then meet the leading wing plane.
cowl = [(0,881,996),(400,869,958)]
p0,p1 = nose.point(0,0,604),nose.joint(1,634)
crown = (0,767,1668)
def ridge_point(z):
    return meet(crown,p0,p1,lambda h:(507,h,z))
def ridge_error(z):
    return ridge_point(z)[1]-meet(crown,*cowl,lambda h:(507,h,z))[1]
ridge = ridge_point(solve(ridge_error,1600))
wing = F,A,ridge
cowl.append(meet(*wing,lambda h:(718,h,806)))
p2 = meet(*wing,lambda h:nose.joint(2,h))
p3 = meet(*wing,lambda h:nose.edge(lambda z:h))
hood = [p0,p1,p2,p3]
hatch = tail.row(901,898,879)
front_low = [nose.point(0,0,522),nose.joint(1,522),nose.joint(2,524),nose.edge(lambda z:531)]
rear_low = [tail.point(0,0,609),tail.joint(1,609),tail.joint(2,609),tail.edge(lambda z:609)]

# Split the lens at the same turn as its surround. The outer indicator
# belongs to the single white headlamp silhouette, with no internal line.
def lamps(tag,low,high,lower,upper):
    paint(low[0],low[1],high[1],high[0])
    paint(low[1],high[1],upper[0][0],lower[0][0])
    for i,(a,b) in enumerate(zip(lower,upper),1):
        face(tag,*a,*reversed(b))
        paint(low[i],*a,low[i+1])
        paint(high[i],*b,high[i+1])
    paint(low[-1],high[-1],upper[-1][-1],lower[-1][-1])

lo,hi = nose.joint(2,547),nose.joint(2,661)
lamps('head',front_low,hood,
      [[nose.point(1,336,571),nose.point(1,350,548),lo],
       [lo,nose.point(2,770,550)]],
      [[nose.point(1,354,607),nose.point(1,427,646),hi],
       [hi,nose.point(2,739,655),nose.point(2,768,633),nose.point(2,791,581)]])
lo,hi = tail.joint(2,688),tail.joint(2,837)
lamps('tail',rear_low,hatch,
      [[tail.point(1,364,723),tail.point(1,386,687),lo],
       [lo,tail.point(2,762,690),tail.point(2,790,705)]],
      [[tail.point(1,383,803),tail.point(1,427,832),hi],
       [hi,tail.point(2,711,828),tail.point(2,754,804),tail.point(2,786,730)]])

# A line/plane intersection makes the ledge above each bumper a series of
# straight plates. The bumper corners have their own plan, independent of
# the considerably steeper wrap of the upper lenses.
def ledge(end,low,corner,flush=False):
    up = [end.point(0,0,end.level)]
    for i in (1,2):
        up.append(meet(up[-1],low[i-1],low[i],lambda h:end.joint(i,h)))
        paint(up[i-1],up[i],low[i],low[i-1])
    up.append(end.joint(3,corner))
    up.append(low[3] if flush else meet(up[3],low[2],low[3],lambda h:end.edge(lambda z:h)))
    paint(up[2],low[2],up[3])
    paint(up[3],low[2],low[3],up[4])
    return up

def apron(tag,line,rake,bottom):
    # The outside edge of the valance meets the same plane as the arch.
    stations = [(x,z+rake*(bottom-h)) for x,h,z in line]
    sign = 1 if line[0][2]>0 else -1
    plane = End(sign,bottom,[(x,sign*z) for x,z in stations],[sign*rake]*(len(stations)-1))
    row = [(x,bottom,z) for x,z in stations[:-1]]
    row.append(plane.edge(lambda z:bottom))
    for i in range(len(row)-1):
        face(tag,line[i],line[i+1],row[i+1],row[i])
    return row

x,h,z = front_low[-1]
front = End(1,507,[(0,2085),(407,2046),(641,1960),(707,1898),(x,z-.118*(h-507))],[.118]*4)
rear = End(-1,563,[(0,1985),(335,1972),(615,1930),(726,1885),(829,1738)],[.067]*4)
front_rim = ledge(front,front_low,497,flush=True)
rear_rim = ledge(rear,rear_low,551)
chin = apron('paint',front_rim,.118,254)
lip = apron('trim',chin,.37,194)
rear_bend = apron('paint',rear_rim,-.067,425)
heel = apron('paint',rear_bend,-.69,290)

# Below the belt the door is one plane. Both fenders break away at the
# respective outer arch station. The back of each tub stops well inside
# the steered tyre, including the optional wider tyres at a 40 mm drop.
def arch(z,inner):
    offsets = [350,342,272,148,0,-148,-272,-342,-350]
    heights = [194,415,556,646,666,646,556,415,290 if z<0 else 194]
    arc = [side(z+d,h) for d,h in zip(offsets,heights)]
    a,b = (inner,194,z+350),(inner,heights[-1],z-350)
    u,v = (inner,720,z+350),(inner,720,z-350)
    i = -1 if z>0 else 0
    sill = side(arc[i][2],272)
    x,h,t = arc[i]
    arc[i] = x+9,h,t
    fan('trim',u,a,arc[0],*([sill] if z<0 else []),*arc[1:5],v)
    fan('trim',v,b,arc[-1],*([sill] if z>0 else []),*arc[-2:3:-1])
    face('trim',a,b,v,u)
    return arc,[arc[0],a,b,arc[-1]],sill

f,fore_floor,sill_f = arch(1285,446)
r,aft_floor,sill_r = arch(-1285,592)
paint(F,p3,front_low[-1],chin[-1],lip[-1],*f[:4])
paint(F,R,*r[5:0:-1],sill_r,sill_f,*f[7:2:-1])
paint(sill_f,sill_r,r[0],f[-1])
paint(R,hatch[-1],rear_low[-1],rear_rim[-1],rear_bend[-1],heel[-1],*r[:4:-1])
face('trim',*lip,*fore_floor,*aft_floor[:2],(0,194,-935))
face('trim',(0,194,-935),*aft_floor[1:3],(0,290,-1635))
face('trim',(0,290,-1635),*aft_floor[2:],*reversed(heel))

paint(F,R,B,A)
paint(p0,p1,ridge,crown)
paint(crown,ridge,cowl[1],cowl[0])
paint(p1,p2,ridge)
paint(p2,p3,F,A,cowl[2],ridge)
paint(cowl[1],ridge,cowl[2])

# The split hatch carries a narrow lip below the curved backlight. Solve
# the glass boundary on each plate first, then close the rear shoulder.
h0,h1,h2,h3 = hatch
back = [(0,919,-1866)]
back.append(meet(h0,h1,back[0],lambda z:(400,920,z)))
back.append(meet(h1,h2,back[1],lambda z:(674,960,z)))
D = meet(h2,h3,back[-1],lambda z:meet(R,h3,B,lambda x:(x,930,z)))
paint(h0,h1,back[1],back[0])
paint(h1,h2,back[2],back[1])
paint(h2,h3,D,back[2])
paint(R,h3,D,B)

# The main plates meet at transverse roof folds. The final fold is a
# shallow visor over the hatch. Its return meets the top of the glass.
peak,after,root = (0,1350,-256),(0,1343,-778),(0,1286,-1452)
brow = [(0,1287,182)]
lintel = [(0,1230,-1542),(482,1211,-1528)]
def roof_point(a,b,x,z):
    h = a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])-.055*x
    return x,h,z

def roof_side(a,b,z):
    gap = lambda h:roof_point(a,b,pillar(z,h)[0],z)[1]-h
    return pillar(z,solve(gap,1250))

a2 = roof_side(peak,brow[0],106)
a3 = roof_side(peak,after,peak[2])
a4 = roof_side(peak,after,after[2])
a6 = roof_side(after,root,root[2])
brow.append(roof_point(peak,brow[0],512,135))
tip = [(0,1257,-1632)]
tip.append(roof_point(root,tip[0],530,-1599))
fan('glass',(0,1118,593),*cowl,*reversed(brow))
fan('glass',(0,1092,-1733),*back,*reversed(lintel))

w = [pillar(z,h) for z,h in [
    (718,841),(105,1203),(-110,1264),(-285,1286),(-743,1281),
    (-1286,1237),(-1376,1180),(-1376,1024),(-1336,971),(-1258,944)]]
face('frame',A,a2,a3,*w[2::-1])
face('frame',a3,a4,a6,*w[5:1:-1])
face('frame',a6,B,*w[9:4:-1])
face('frame',D,a6,B)
face('frame',B,A,w[0],w[-1])
fan('frame',cowl[-1],A,a2,brow[-1])
fan('frame',back[-1],D,a6,lintel[-1])
def curved(z,h):
    return pillar(z,h)[0]+18,h,z
u,v = curved(12,1058),curved(-834,1107)
fan('glass',u,v,*w[4::-1],v)
face('glass',v,w[0],w[-1])
fan('glass',v,*w[4:])

face('roof',peak,*brow,a2,a3)
face('roof',peak,a3,a4,after)
face('roof',after,a4,a6,root)
face('roof',root,*tip,a6)
under = [(x,h-26,z+7) for x,h,z in tip]
face('roof',tip[0],tip[1],under[1],under[0])
fan('trim',lintel[0],*under,lintel[1])
face('roof',a6,tip[-1],under[-1])
face('trim',a6,under[-1],lintel[-1])

# A body-coloured cap, one reflective polygon, and a compact dark foot
# that seats inside the painted triangle at the base of the A-pillar.
mirror = [(x,h,536-.72*(x-825)) for x,h in
          [(826,890),(942,901),(958,970),(888,1008),(812,982)]]
cap = (875,951,594)
foot = (776,831,712)
face('mirror',*mirror)
fan('housing',cap,*mirror[1:],mirror[0])
fan('trim',foot,cap,mirror[0],mirror[1],cap)

# Flat intake inserts take their depth from the actual bumper plates.
# Split the openings at each break in plan, so no facet bridges a corner.
def opening(i,*xy):
    pts = [front.point(i,x,y) for x,y in xy]
    face('grille',*((x,y,z+2) for x,y,z in pts))
opening(0,(0,294),(329,294),(367,311),(398,424),(0,424))
opening(1,(432,327),(458,418),(641,418),(625,357),(593,327))
def plate(x,h):
    return x,h,tail.point(0,x,h)[2]-3
face('accent',*(plate(x,h) for x,h in
                [(0,671),(190,671),(215,695),(215,810),(195,839),(0,839)]))
def moulding(z,h):
    y = h-.008*z
    return flank(z,y)+2,y,z
face('accent',*(moulding(z,y) for z,y in
                [(882,515),(-889,515),(-920,533),(-892,551),(882,551)]))

# Construct the editable Blender model, then triangulate that exact mesh.
colors = dict(paint='168b94',frame='168b94',roof='168b94',glass='34495b',trim='212832',
              head='ffffff',tail='e32032',mirror='667785',housing='168b94',grille='0b1016',accent='212832')
mesh = bpy.data.meshes.new('EG6 • exterior')
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
mesh.update()
for name,color in colors.items():
    material = bpy.data.materials.new(name)
    material.diffuse_color = [(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mesh.materials.append(material)
for poly,group in zip(mesh.polygons,groups,strict=True):
    if group!='glass' and len(poly.vertices)>3:
        pts = [mesh.vertices[i].co for i in poly.vertices]
        assert max(abs((p-pts[0]).dot(poly.normal)) for p in pts)<1e-5, ('nonplanar',group,pts)
    poly.material_index = mesh.materials.find(group)
    poly.use_smooth = group=='glass'
bm = bmesh.new()
bm.from_mesh(mesh)
def kind(f):
    return mesh.materials[f.material_index].name
def skin(f):
    return kind(f) not in ('accent','grille')
def game(v):
    return tuple(round(n*1000,3) for n in (v.co.x,v.co.z,-v.co.y))

bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if skin(f)])
bm.normal_update()
for edge in bm.edges:
    if any(skin(f) for f in edge.link_faces):
        assert edge.is_manifold and edge.is_contiguous, ('seam', [game(v) for v in edge.verts])
bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='EAR_CLIP')
bm.normal_update()
parts = {}
for f in bm.faces:
    group = kind(f)
    if not skin(f):
        mid = f.calc_center_median()
        if (f.normal.x*mid.x if abs(mid.y)<1 else f.normal.y*mid.y)<0:
            f.normal_flip()
    tri = [game(v) for v in f.verts]
    parts.setdefault(group,[]).append(tri)
    assert f.calc_area()>1e-7, ('degenerate',group,tri)
    if group in ('head','tail','mirror'):
        assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
print('triangles',len(bm.faces),{k:len(v) for k,v in parts.items()})
# Each mirror base meets the A-pillar. Elsewhere the mesh must not
# intersect itself, including at the wing, the wheel wells and the lamps.
bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)
contacts = set()
for i,j in tree.overlap(tree):
    if i>=j:
        continue
    f,g = bm.faces[i],bm.faces[j]
    if set(f.verts).isdisjoint(g.verts):
        assert {kind(f),kind(g)}=={'trim','frame'}, ('collision',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
        base = f if kind(f)=='trim' else g
        assert any(tuple(map(abs,game(v)))==foot for v in base.verts)
        contacts.add(base.calc_center_median().x>0)
assert len(contacts)==2, 'detached mirror'
bm.to_mesh(mesh)
bm.free()
mesh.update()
obj = bpy.data.objects.new('1993 Honda Civic SiR • E-EG6',mesh)
scene.collection.objects.link(obj)
obj['triangles'] = len(mesh.polygons)
obj['wheelbase_mm'] = 2570
obj['front_overhang_mm'] = 800
obj['rear_overhang_mm'] = 700
bpy.context.view_layer.objects.active = obj
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'MATERIAL'
        view.overlay.show_floor = False
        view.region_3d.view_location = (0,0,.71)
        view.region_3d.view_distance = 5.5
        view.region_3d.view_rotation = Vector((6,-8,3.2)).to_track_quat('Z','Y')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'EG6.blend'),compress=True)
(out/'eg6-mesh.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')

# Use a single shared index for every vertex. The renderer expands faces
# with flat normals except for interpolation inside each individual window.
def js(values,columns):
    def number(x):
        return str(int(x)) if int(x)==x else str(x)
    rows = [','.join(number(x) for x in values[i:i+columns]) for i in range(0,len(values),columns)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

def profile(points):
    return '['+','.join(json.dumps([round(z/1000,6),round(y/1000,6)],separators=(',',':'))
                        for _,y,z in points)+']'

coords,indices = {},{}
for name,triangles in parts.items():
    indices[name] = [coords.setdefault(p,len(coords)) for tri in triangles for p in tri]
lines = ['  xyz:'+js([v for point in coords for v in point],15)]
for name,ids in indices.items():
    lines.append('  '+name+':'+js(ids,24))
outline = [A,cowl[-1],brow[-1],a2,a3,a4,a6,lintel[-1],back[-1],D,B]
header = """// 1993 Civic SiR EG6，生成脚本见 reference/blueprints/Honda-Civic-EG6/docs/model.py。
// 网格坐标为毫米，+Z 朝前，轴心位于 ±1285。侧窗及窗框投影为米。
export const eg6Mesh={
"""
module = header+',\n'.join(lines)+'\n};\n'
module += '\nexport const eg6Roofline='+profile(outline)+';\n'
module += 'export const eg6SideGlass='+profile(w)+';\n'
(out/'eg6-mesh.mjs').write_text(module)
