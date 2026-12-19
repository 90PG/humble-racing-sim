"""US 2022 Bronco Raptor 4-door. Blender -b --python-exit-code 1 -P model.py -- <output directory>

Survey points in mm (left, height above ground, forward). The axles sit at
Z = +/-1479.55. Blender's scene is in metres with the nose towards -Y.
See ../README.md for the source drawing, photographic checks and datums.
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
out = Path(args[0]).resolve() if args else Path(tempfile.mkdtemp(prefix='bronco-'))
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
refs = bpy.data.collections.new('2022 Bronco Raptor • four-door elevations')
scene.collection.children.link(refs)

# The 4851 mm dimension leader stops at the bumper on the drawing. The
# wheelbase/length ratio instead agrees with the OUTSIDE of the spare.
q = math.pi/2
views = [
    ('front', 201, 338, 357/2.17678, (q,0,0), (0,2.7,0)),
    ('rear', 202, 337.5, 357/2.17678, (q,0,2*q), (0,-2.5,0)),
    ('side', 402.5, 338, 487/2.9591, (q,0,q), (-1.3,0,0)),
    ('top', 25+2292*798/4851.4, 204.5, 798/4.8514, (0,0,q), (0,0,-.04))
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
    ref.empty_image_offset = (-u/w,v/h-1)
    ref.empty_display_size = max(w,h)/scale
    ref.empty_image_depth = 'BACK'
    ref.empty_image_side = 'FRONT'
    ref.show_empty_image_perspective = False
    ref.show_empty_image_only_axis_aligned = True
    ref.hide_render = ref.hide_select = True
    ref.color[3] = .64

# Keep one coordinate per seam. Only glass has interpolated normals.
vertices,faces,groups = {},[],[]
def opposite(p):
    x,h,z = p
    return -x,h,z

def face(group,*points,both=True):
    for sign in (1,-1) if both else (1,):
        ids = []
        for x,h,z in points:
            key = tuple(round(v,3) for v in (sign*x,h,z))
            i = vertices.setdefault(key,len(vertices))
            if not ids or ids[-1]!=i:
                ids.append(i)
        if ids[0]==ids[-1]:
            ids.pop()
        assert len(ids)>=3 and len(set(ids))==len(ids), (group,points)
        faces.append(ids if sign==1 else ids[::-1])
        groups.append(group)

def across(group,*half):
    # The first and last points are either central or terminate a straight edge.
    face(group,*half,*map(opposite,half[::-1]),both=False)

def fan(group,a,*edge):
    for b,c in zip(edge,edge[1:]):
        face(group,a,b,c)

def strip(group,a,b):
    assert len(a)==len(b)
    for i in range(len(a)-1):
        face(group,a[i],a[i+1],b[i+1],b[i])

def paint(*p):
    face('paint',*p)

def trim(*p):
    face('trim',*p)

def side(z,h):
    return 881,h,z

def shoulder(z):
    return side(z,1248-.025*(1-.16*82/81)*(z-880))

# A continuous outer shoulder solves the changing width between the boxy
# doors and the hardtop. B and C pillars are omitted inside the aperture.
def cabin(z,h):
    return 800-.16*(h-1330),h,z

a = cabin(880,1330)
d = cabin(-2140,1410)
r1,r2 = cabin(451,1896),cabin(370,1942)
r3,r4 = cabin(-1950,1942),cabin(-2055,1896)
step1,step2 = cabin(-943,1375.575),cabin(-1030,1410)
pane = [cabin(z,h) for z,h in [
    (698,1358),(393,1789),(-1905,1810),
    (-1960,1460),(-1023,1452),(-923,1398)]]
# Two low crowns, inside the pane only. Keep the rear quarter step.
p1,p2,p4,p5,p6,p7 = pane
def bulge(p,depth):
    x,h,z = p
    return x+depth,h,z
u,v = bulge(cabin(35,1576),10),bulge(cabin(-1375,1628),9)
fan('glass',u,p6,p7,p1,p2,v,p6)
fan('glass',v,p2,p4,p5,p6)
face('frame',a,r1,p2,p1)
face('frame',a,p1,p7,step1)
face('frame',step1,p7,p6,step2)
face('hardtop',step2,p6,p5,d)
face('hardtop',d,p5,p4,r3,r4)
face('hardtop',r1,r2,r3,p4,p2)

# A narrow flat roof corner on each side, plus separate screen headers.
rf,rb = (624,1976,340),(624,1976,-1950)
hf,hb = (625,1930,447),(631,1930,-2060)
hc = (0,1930,497)
face('roof',r2,rf,rb,r3)
across('roof',rf,rb)
fan('roof',hf,r1,r2,rf)
fan('roof',hb,r4,r3,rb)
face('roof',rf,hf,hc)
across('roof',rf,hc)
across('roof',rb,hb)

# Front and rear screens. The top and bottom corners are pulled back from
# the central section in plan. Outer frame faces always have hard normals.
base,top = (0,1385,933),(0,1815,573)
bl,tl = (645,1391.806,850),(600,1815,525)
centre = (0,1610,760)
fan('glass',centre,base,bl,tl,top)
fan('paint',a,bl,tl,r1)
paint(r1,tl,hf)
paint(top,tl,hf,hc)
back = (0,1436,-2165)
lower,upper = (594,1436,-2137),(558,1838,-2106)
face('glass',back,lower,upper)
across('glass',back,upper)
fan('roof',d,lower,upper,r4)
face('roof',r4,upper,hb)
across('roof',upper,hb)

# The bonnet is a single plane surrounding the raised extractor. Its front
# edge folds down to the grille, independently of the steel bumper below.
def bonnet(x,z):
    return x,1385-.082*(z-933),z

lip,crease = bonnet(480,2070),bonnet(733,2010)
vent = [bonnet(x,z) for x,z in [(335,1710),(535,1550),(535,1080)]]
paint(bl,crease,lip,*vent)
across('paint',base,bl,vent[2])
across('paint',lip,vent[0])
vx = (330,1368,1550)
across('trim',vent[0],vx)
fan('trim',vx,*vent)
across('trim',vent[2],vx)
# The outer hood crease runs back to the fixed, cowl-mounted mirror.
s0 = shoulder(2050)
fan('paint',crease,bl,a,s0)

# Each round lamp and the inboard extension form ONE white lens.
# Adjacent grille panels terminate at the exact same edges.
def front(x,h):
    return x,h,2228-.17*max(0,x-425)

def ring(a):
    t = math.radians(a)
    return front(686+101*math.cos(t),1028+100*math.sin(t))

lamp = [front(425,1009),*[ring(t) for t in range(-168,169,42)],front(425,1047)]
face('head',*lamp)
g1,g2,g3,g4,g5,g6 = [front(x,h) for x,h in [
    (425,856),(786,887),(820,924),(820,1145),(790,1178),(425,1178)]]
trim(g1,g2,g3,g4,g5,g6,*lamp[::-1])
across('trim',g1,lamp[0],lamp[-1],g6)
nb,nb2 = front(425,800),front(820,800)
# The central leading edge has no midpoint on the grille.
across('paint',g6,lip)
fan('paint',g6,g5,crease,lip)
paint(g5,g4,crease)
paint(g1,g2,g3,nb2,nb)
across('paint',g1,nb)
fa = side(2050,800)
paint(nb2,g3,g4,s0,fa)
paint(s0,g4,crease)

# The continuous tailgate narrows just outside the spare. The outer folds of
# the lamps turn onto the quarter panels above the separate black bumper.
def tail(x,h):
    return x,h,-2200+.22*max(0,x-663)+.89*max(0,x-794)

b1,b2 = [tail(x,812) for x in (663,794)]
t1,t2 = [tail(x,1312) for x in (663,794)]

tl1,tl3 = tail(663,988),tail(794,967)
tl6 = tail(663,1300)
# Leave a rectangular opening for the actual spare carrier.
mount = [(146,1018,-2200),(146,1226,-2200)]
notch = (367,812,-2200)
paint(notch,b1,tl1,tl6,t1,mount[1],mount[0])
across('paint',notch,mount[0])
across('paint',mount[1],t1)
face('tail',tl1,tl3,t2,tl6)
paint(b1,b2,tl3,tl1)
paint(t1,tl6,t2)
tr1,tr2 = tail(826,1008),tail(826,1274)
face('tail',tl3,tr1,tr2,t2)
# Keep the rear corner vertical so the diagonal joining the lamp to the
# fender is invisible when the lighting direction changes.
ze = tail(881,812)[2]
re,rs = side(ze,812),side(ze,1312)
paint(b2,tl3,tr1,tr2,t2,rs,re)
rear_belt = (663,1410,-2168)
across('paint',t1,rear_belt)
fan('paint',rear_belt,t1,t2,d)
paint(t2,rs,d)
fan('paint',rear_belt,d,lower,back)
across('paint',rear_belt,back)

# The flares add 207.39 mm to each side of the doors. Scaling the
# inner edge about the axle keeps each of the sloping panels planar.
def arch(root,axle,inside,feet):
    lip = [(1088.39,500+.84*(h-500),axle+.84*(z-axle)) for x,h,z in root]
    strip('trim',root,lip)
    # Wheel well backs sit inboard of the swept tyre, even at full lock.
    f,r = [(inside,h,z) for x,h,z in feet]
    height = 1060 if axle>0 else 1014
    u,v = (inside,height,f[2]),(inside,height,r[2])
    fan('trim',u,f,*lip[:4],v)
    fan('trim',v,r,*lip[:2:-1])
    trim(f,r,v,u)
    for i,b in [(0,f),(-1,r)]:
        fan('trim',feet[i],b,lip[i],root[i])
    return f,r

front_root = [fa]+[side(z,y) for z,y in [
    (1950,1045),(1760,1150),(1290,1150),(1100,1051),(810,640)]]
rear_root = [side(z,y) for z,y in [
    (-848,640),(-948,939),(-1250,1216),(-1890,1216),(-2010,1108)]]+[re]
feet = [(850,544,2010),(891,435,936),(891,435,-946),(865,569,-2028)]
f1,f2 = arch(front_root,1479.55,480,feet[:2])
r5,r6 = arch(rear_root,-1479.55,720,feet[2:])

# Broad door skins, rising shoulder and the small kick at the hardtop.
rise1,rise2 = shoulder(-943),side(-1030,1312)
paint(s0,rise1,rise2,rs,*rear_root[::-1],*front_root[::-1])
paint(a,step1,rise1,s0)
fan('paint',rise1,step1,step2,rise2)
paint(rise2,step2,d,rs)
# The lower sill folds in to a fixed rock rail between the two arches.
for i,root in [(1,front_root[-1]),(2,rear_root[0])]:
    z = root[2]
    toe = (842,542,z)
    rail = (945,509,z)
    if i==1:
        toe1,rail1 = toe,rail
    else:
        paint(front_root[-1],root,toe,toe1)
        trim(toe1,toe,rail,rail1)
        trim(rail1,rail,feet[2],feet[1])
    fan('trim',feet[i],root,toe,rail)

# The steel bumper has a separate leading edge and a short side return.
# Front skid plate and tow openings are below the painted surround.
bumper = [(560,800,2292),(779,800,2240),(927,800,2110)]
jaw = [(560,544,2244),(779,544,2192),(927,544,2062)]
across('trim',bumper[0],jaw[0])
strip('trim',bumper,jaw)
across('trim',nb,nb2,fa,bumper[2],bumper[1],bumper[0])
fan('trim',fa,bumper[2],jaw[2],feet[0])
across('trim',jaw[0],jaw[1],jaw[2],feet[0],f1)
skid = (388,333,1490)
across('trim',f1,skid)
across('trim',skid,f2)
trim(f1,skid,f2)
across('trim',f2,feet[1],feet[2],r5)
across('trim',r5,r6)

# Low central step under the spare. The outer sections reach the load
# floor and turn back in towards the rear wheel opening.
platform = (367,632,-2270-34*63/243)
rr = [(367,812,-2304),(740,812,-2304),(890,812,-2222)]
heel = [(740,569,-2270),(890,569,-2188)]
step = (367,632,-2200)
across('trim',step,notch)
across('trim',step,platform)
trim(step,notch,rr[0],platform)
trim(notch,b1,b2,re,rr[2],rr[1],rr[0])
across('trim',platform,rr[0],rr[1],heel[0])
trim(rr[1],rr[2],heel[1],heel[0])
fan('trim',re,rr[2],heel[1],feet[3])
across('trim',*heel,feet[3],r6)

# Keep the hub within the 17-inch barrel, clear of the inner sidewall.
# The arm extends into the back of the rim. Only the carrier is bodywork.
# The full-size stock wheel is installed separately, just like the road wheels.
hub = [(146,1018,-2232),(146,1226,-2232)]
mast = [(146,1626,-2211),(146,1626,-2388),(146,1597,-2388),(146,1597,-2232)]
trim(*mount,*mast,*hub[::-1])
across('trim',mount[0],hub[0])
across('trim',mount[1],mast[0])
across('trim',mast[0],mast[1])
across('tail',mast[1],mast[2])
across('trim',mast[2],mast[3])
across('trim',mast[3],hub[1])
adaptor = [(52,1070,-2465.18),(52,1174,-2465.18)]
across('trim',hub[0],adaptor[0])
across('trim',hub[1],adaptor[1])
trim(*hub,*adaptor[::-1])
across('trim',*adaptor)

# Short, fixed mirrors project from the cowl, not the side glass. The
# foot intersects the shoulder just below the A pillar on each side.
foot = (829,1285,816)
reflector = [(x,h,795-.54*(x-865)) for x,h in [
    (865,1353),(865,1518),(1103.63,1518),(1103.63,1353)]]
cap = (1080,1470,812)
inner = (876,1480,909)
face('mirror',*reflector)
fan('housing',cap,inner,reflector[1],reflector[2],reflector[3])
fan('housing',foot,inner,reflector[1],reflector[0],reflector[3],cap,inner)

# Small insets sit on their respective host planes. Winding is explicit.
def overlay(group,points,normal,both=False):
    a,b,c = map(Vector,points[:3])
    if (b-a).cross(c-a).dot(Vector(normal))<0:
        points = points[::-1]
    face(group,*points,both=both)

# The upper/lower grille openings frame the horizontal light signature.
for y1,y2 in [(884,963),(1093,1152)]:
    overlay('grille',[(x,h,2232) for x,h in [
        (-421,y1),(421,y1),(421,y2),(-421,y2)]],(0,0,1))
# Two black hood vents. The outer extractor facets are separate from
# the plane between them.
def scoop(x,z):
    return x,1368+(1550-z)*(vent[2][1]-1368)/470+4,z
overlay('grille',[scoop(92,1510),scoop(292,1510),scoop(304,1422),scoop(118,1384)],(0,1,0),True)

# Front bumper, lower air opening and bash plate.
def chin(x,h):
    return x,h,2292+(h-800)*48/256-52/219*max(0,x-560)+5
overlay('metal',[chin(x,h) for x,h in [
    (-554,548),(554,548),(554,704),(-554,704)]],(0,0,1))
overlay('grille',[(x,h,z+4) for x,h,z in [chin(-260,600),chin(260,600),
    chin(293,713),chin(-293,713)]],(0,0,1))
overlay('grille',[chin(595,625),chin(749,625),chin(766,705),chin(595,705)],(0,0,1),True)
# Licence plate sits on the left in the travel direction.
overlay('metal',[(x,h,-2270-34*(h-569)/243-5) for x,h in [
    (395,620),(681,620),(681,754),(395,754)]],(0,0,-1))

# Prepare an editable mesh and check both topology and facing in Blender.
colors = dict(paint='c9963b',frame='c9963b',roof='2d3136',hardtop='2d3136',
              glass='34495b',trim='212832',head='ffffff',tail='e32032',
              mirror='667785',housing='212832',grille='0b1016',metal='939ea5')
mesh = bpy.data.meshes.new('Bronco Raptor • body and spare')
mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in vertices],[],faces)
mesh.update()
for tag,col in colors.items():
    mat = bpy.data.materials.new(tag)
    mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mesh.materials.append(mat)
for poly,group in zip(mesh.polygons,groups):
    if group!='glass' and len(poly.vertices)>3:
        points = [mesh.vertices[i].co for i in poly.vertices]
        error = max(abs((p-points[0]).dot(poly.normal)) for p in points)
        assert error<1e-5, ('non-planar panel',group,points)
    poly.material_index = mesh.materials.find(group)
    poly.use_smooth = group=='glass'
bm = bmesh.new()
bm.from_mesh(mesh)
def kind(f):
    return mesh.materials[f.material_index].name
def surface(f):
    return kind(f) not in ('grille','metal')
def game(v):
    return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
bm.normal_update()
bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='EAR_CLIP')
bm.normal_update()
triangles = {}
for f in bm.faces:
    group = kind(f)
    tri = [game(v) for v in f.verts]
    triangles.setdefault(group,[]).append(tri)
    assert f.calc_area()>1e-7, ('degenerate',group,tri)
    if group in ('head','tail','mirror'):
        assert f.normal.y*(-1 if group=='head' else 1)>.01, ('inverted',group,tri)
    if group in ('roof','frame','hardtop','glass','paint') and f.calc_center_median().z>1.3:
        assert f.normal.z>-.06, ('folded upper surface',group,tri)
for e in bm.edges:
    if any(surface(f) for f in e.link_faces):
        assert e.is_manifold and e.is_contiguous, ('open seam',[game(v) for v in e.verts])

# The only shell intersections should be the two feet embedded in the shoulder.
bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)
contacts = set()
for i,j in tree.overlap(tree):
    if i>=j:
        continue
    f,g = bm.faces[i],bm.faces[j]
    if set(f.verts).isdisjoint(g.verts):
        assert {kind(f),kind(g)}=={'housing','paint'}, ('intersecting panels',kind(f),kind(g))
        stem = f if kind(f)=='housing' else g
        assert any(tuple(map(abs,game(v)))==foot for v in stem.verts), 'mirror enters the body'
        contacts.add(stem.calc_center_median().x>0)
assert len(contacts)==2, 'detached mirror'
print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
bm.to_mesh(mesh)
bm.free()
mesh.update()
obj = bpy.data.objects.new('2022 Bronco Raptor • hardtop • US four-door',mesh)
scene.collection.objects.link(obj)
obj['triangles'] = len(mesh.polygons)
obj['wheelbase_mm'] = 2959.1
obj['track_mm'] = (1859.28,1869.44)
obj['spare_center_mm'] = (0,1122,-2400.65)
bpy.context.view_layer.objects.active = obj
# The five wheels are assembly gauges. The game supplies the actual stock
# wheels independently, so these guides never enter the exported mesh.
guides = bpy.data.collections.new('37 × 12.50 R17 • static envelope only')
scene.collection.children.link(guides)
rubber = bpy.data.materials.new('Tyre')
rubber.diffuse_color = (.014,.018,.024,1)
alloy = bpy.data.materials.new('Alloy')
alloy.diffuse_color = (.33,.34,.31,1)
for axle,track in [(1479.55,1859.28),(-1479.55,1869.44),(0,0)]:
    for sign in (1,-1) if track else (1,):
        x,h,z = (sign*track/2,463.55,axle) if track else obj['spare_center_mm']
        axis = (0,q,0) if track else (q,0,0)
        label = ('Front' if axle>0 else 'Rear') if track else 'Spare'
        for r,depth,mat in [(.46355,.3175,rubber),(.2159,.318,alloy)]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=depth,
                location=(x/1000,-z/1000,h/1000),rotation=axis)
            guide = bpy.context.object
            guide.name = label+' • '+mat.name
            guide.data.materials.append(mat)
            guide.select_set(False)
            guide.hide_select = True
            scene.collection.objects.unlink(guide)
            guides.objects.link(guide)
bpy.context.view_layer.objects.active = obj
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'MATERIAL'
        view.overlay.show_floor = False
        view.region_3d.view_location = (0,.1,1)
        view.region_3d.view_distance = 6.7
        view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bronco-Raptor.blend'))

# Preserve Blender winding and use one shared table of millimetre coordinates.
# Subtract the stock ride lift once. The shell transform restores it in-game.
def js_array(values,stride):
    def number(v):
        return str(int(v)) if v==int(v) else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

coords,parts = {},{}
for key,faces in triangles.items():
    parts[key] = [coords.setdefault(p,len(coords)) for tri in faces for p in tri]
local = [(x,round(h-75,3),z) for x,h,z in coords]
assert max(x for x,h,z in coords)==1103.63
assert max(z for x,h,z in coords)==2292
assert max(h for x,h,z in coords)==1976
assert min(h for x,h,z in coords)==333
header = """// Blender 生成。四视图与取点见 reference/blueprints/Ford-Bronco-Raptor/docs/model.py。
// 单位 mm，轴心 Z = ±1479.55，装配时车壳抬升 75 mm。备胎使用原厂后轮。
export const broncoMesh={
  xyz:"""
lines = [header+js_array([v for p in local for v in p],15)]
for tag,indices in parts.items():
    lines.append('  '+tag+':'+js_array(indices,24))
(out/'bronco-mesh.mjs').write_text(',\n'.join(lines)+'\n};\n')
(out/'bronco-mesh.json').write_text(json.dumps(triangles,separators=(',',':'))+'\n')
