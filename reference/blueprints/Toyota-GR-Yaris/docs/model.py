"""Toyota GR Yaris GXPA16, 2020 European Circuit Pack.

blender -b --factory-startup --python-exit-code 1 -P model.py -- <draft directory>
Blender is Z-up, metres. The survey and the exported index table use the
project's (lateral x, height y, forward z) in mm. The axles are at +/-1280.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
refs = bpy.data.collections.new('The-Blueprints 19360 • 2019 preview • see README')
scene.collection.children.link(refs)
q = math.pi/2
views = [
    ('front', 83.4, 117.5, 128/1.805, (q,0,0), (0,2.4,0)),
    ('rear', 83.4, 117.5, 128/1.805, (q,0,2*q), (0,-2.4,0)),
    ('side', 166.2, 117.5, 190/2.560, (q,0,q), (-1.2,0,0)),
    ('top', 12+2.085*296/3.995, 83, 296/3.995, (0,0,q), (0,0,-.04))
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
    ref.color[3] = .60

# Each physical joint is a single edge. Reuse coordinates across materials,
# including the two changes of plane in each pair of lamp seats.
vertices, faces, tags = {}, [], []
def face(tag, *points):
    for sign in (1,-1):
        ids = []
        for x,y,z in points:
            key = tuple(round(c,3) for c in (sign*x,y,z))
            idx = vertices.setdefault(key,len(vertices))
            if not ids or idx != ids[-1]:
                ids.append(idx)
        if ids[-1] == ids[0]:
            ids.pop()
        if len(ids) >= 3:
            assert len(ids) == len(set(ids)), (tag,points)
            faces.append(ids if sign == 1 else ids[::-1])
            tags.append(tag)

def paint(*points):
    face('paint',*points)

def fan(tag, pivot, *chain):
    for a,b in zip(chain,chain[1:]):
        face(tag,pivot,a,b)

def strip(tag, first, second):
    assert len(first) == len(second)
    for a,b,c,d in zip(first,first[1:],second[1:],second):
        if a[1:]==b[1:] and c[1:]==d[1:]:
            face(tag,a,b,c,d)
        else:
            fan(tag,a,b,c,d)

def lerp(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))

def on_line(points,x):
    for a,b in zip(points,points[1:]):
        if x<=b[0]:
            return lerp(a,b,(x-a[0])/(b[0]-a[0]))[2]
    raise ValueError(x)

# The door glass rises into a short, rounded quarter light. Only the glass
# bows out of the pillar plane. There is no mullion in the projected opening.
def pillar(z,y):
    return 789+.008*z-.478*(y-990),y,z

a,b,d = [pillar(*v) for v in [(895,949),(95,951),(-1092,1038)]]

def quarter(z,y):
    # The return of the C-pillar and the edge of the rear glass share
    # one plane, folded inwards about the same vertical line.
    x,y,z = pillar(z,y)
    return x+.203*(z-d[2]),y,z
# Carry the centre hood plane into the lower windscreen corners. Intersect
# the same plane with the swept lamp bed at the outboard crease.
slope = (1021-777)/(2034-.69*(777-720)-1210)
cowl = [(0,1021,1210),(408,1021+27*slope,1183),(725,1002,1033)]
brow = [(0,1391,363),(361,1382,345),(559,1360,300)]
lintel = [(0,1294,-1282),(342,1287,-1256),quarter(-1268,1284)]
hatch = [(0,1067,-1768),(403,1067+32*3/24.6,-1736),quarter(-1558,1059)]
eaves = [pillar(*v) for v in [(107,1400),(-201,1414),(-1092,1338)]]
e1,e2,e3 = eaves
fc,ft,bt,bc = cowl[-1],brow[-1],lintel[-1],hatch[-1]
window = [pillar(*v) for v in [
    (813,970),(695,1104),(286,1306),(-32,1370),(-424,1360),
    (-812,1301),(-990,1190),(-944,1121),(-448,1031),(111,970)]]
# Link outer and inner rings in order. The aperture stays flush with the
# quarter panel and the back of the front fender at both lower corners.
def frame(*points):
    face('frame',*points)

w = window
foot = lerp(a,fc,.38)
fan('frame',w[0],a,foot,fc,w[1])
frame(fc,ft,w[2],w[1])
frame(ft,e1,w[2])
frame(e1,e2,w[4],w[3],w[2])
frame(e2,e3,w[5],w[4])
frame(e3,bt,bc,d)
frame(e3,d,w[7],w[6],w[5])
frame(d,b,w[9],w[8],w[7])
frame(b,a,w[0],w[9])

def bowed(z,h,rise):
    x,y,z = pillar(z,h)
    return x+rise,y,z
u,v = bowed(242,1134,15),bowed(-517,1187,14)
fan('glass',u,*w[:5])
fan('glass',v,*w[4:])
face('glass',u,w[4],v)
face('glass',u,v,w[9])
face('glass',u,w[9],w[0])

# Three horizontal sections per screen, with an outward crown through the
# middle. A single vertex on each pillar keeps the neighbouring edges paired.
for bottom,top,lift in [(cowl,brow,21),(hatch,lintel,13)]:
    mid = []
    for i in (0,1):
        x,y,z = lerp(bottom[i],top[i],.5)
        mid.append((x,y+lift,z))
    strip('glass',bottom[:2],mid)
    strip('glass',mid,top[:2])
    fan('glass',mid[-1],bottom[1],bottom[2],top[2],top[1])

# Forged-carbon panel, painted rails and a short overhanging spoiler. The
# spoiler underside returns directly to the backlight, never through it.
ribs = [
    [(0,1431,107),(514,1431,107)],
    [(0,1455,-201),(518,1455,-201)],
    [(0,1379,-1092),(529,1379,-1092)],
]
fan('roof',ribs[0][1],ribs[0][0],*brow)
face('frame',ft,e1,ribs[0][1])
for i in range(len(ribs)-1):
    strip('roof',ribs[i],ribs[i+1])
    strip('frame',[eaves[i],ribs[i][1]],[eaves[i+1],ribs[i+1][1]])
lip = [(0,1339,-1456),(547,1339,-1456)]
edge = [(0,1299,-1418),(547,1299,-1418)]
strip('roof',ribs[-1],lip)
strip('roof',lip,edge)
fan('roof',edge[-1],edge[0],*lintel)
face('frame',e3,bt,ribs[-1][1])
fan('roof',ribs[-1][1],bt,edge[1],lip[1])

# Lamp outlines on two intersecting planes. The return plane on the flank
# has a much steeper sweep than the bumper below it. All points are exterior.
def nose(x,y):
    depth = 2034-.63*max(0,x-330)-1.28*max(0,x-650)-.69*(y-720)
    return x,y,depth

def tail(x,y):
    depth = 1818-.39*max(0,x-493)-4.06*max(0,x-698)-.20*(y-937)
    return x,y,-depth

def lamps(tag,point,lower,upper,inside,outside):
    low = [point(*p) for p in lower]
    high = [point(*p) for p in upper]
    paint(low[0],low[1],high[1],high[0])
    l,r = [[point(*p) for p in chain] for chain in inside]
    m,n = [[point(*p) for p in chain] for chain in outside]
    assert l[-1]==m[0] and r[-1]==n[0]
    paint(low[1],l[0],r[0],high[1])
    for j,(bottom,top) in enumerate(((l,r),(m,n)),1):
        face(tag,*bottom,*top[::-1])
        paint(low[j],low[j+1],*bottom[::-1])
        paint(high[j],high[j+1],*top[::-1])
    paint(low[3],high[3],n[-1],m[-1])
    return low,high

front_low,front_high = lamps('head',nose,
    [(0,661),(330,661),(650,655),(853,706)],
    [(0,777),(330,777),(650,777+.63*320*slope/(1-.69*slope)),(817,897)],
    ([(365,714),(465,682),(650,715)],
     [(393,744),(650,844)]),
    ([(650,715),(748,748),(791,836)],
     [(650,844),(798,880)]))
rear_low,rear_high = lamps('tail',tail,
    [(0,856),(493,856),(698,817),(814,913)],
    [(0,1064),(493,1064),(698,1051),(794,1024)],
    ([(535,868),(646,868),(698,887)],[(546,1027),(698,1031)]),
    ([(698,887),(741,945),(790,948)],[(698,1031),(788,980)]))

# The central hood is one flat plate. The two outer bevels link its
# long edges to the raised fender and the upper corner of the lamp.
paint(*front_high[:3],cowl[1],cowl[0])
paint(front_high[2],fc,cowl[1])
paint(front_high[2],front_high[3],fc)
heel = lerp(a,front_high[3],.135)
paint(front_high[3],heel,foot,fc)
strip('paint',rear_high[:3],hatch)
paint(rear_high[2],rear_high[3],bc)
paint(rear_high[3],d,bc)

# The bumper envelope comes from the plan, separately from the lamp beds.
# The front bulkhead rakes back towards the sill. Each grille insert below
# inherits its host facet's depth and stops at the next fold.
sill = 194
def row(y, pairs):
    return [(x,y,z) for x,z in pairs]

front = row(631,[(0,2085),(550,2085),(625,2040),(815,1815),(864,1660)])
rear = row(531,[(0,-1910),(478,-1910),(701,-1862),(878,-1660)])

def base(rim, inset):
    return [(x,sill,z+inset) for x,y,z in rim]
chin,skirt = base(front,-19),base(rear,48)
strip('paint',front,chin)
strip('paint',rear,skirt)

# Separate shelf immediately below the lens. The front corners pull back
# farther at the top, while the waist of the tailgate projects over its panel.
paint(front_low[0],front_low[1],front[1],front[0])
paint(front_low[1],front[1],front[2])
paint(front_low[1],front[2],front_low[2])
paint(front_low[2],front[2],front[3])
paint(front_low[2],front[3],front_low[3])
paint(front_low[3],front[3],front[4])
jamb = [(0,672,-1827),(478,672,-1827),(691,693,-1785)]
strip('paint',rear_low[:3],jamb)
strip('paint',jamb,rear[:3])
r_corner = (874,754,-1648)
paint(rear[2],rear[3],jamb[2])
paint(rear[3],r_corner,jamb[2])
paint(jamb[2],r_corner,rear_low[2])
paint(rear_low[2],r_corner,rear_low[3])

# The outer lip is a seven-segment opening, not a black disk on the side.
# Give the largest approved tyre room at 40 mm drop, including steering
# lock at the front. The floor breaks at the inner walls of both wells.
def wheel_well(axle,profile,inner):
    outer = [(x,y,axle+z) for z,y,x in profile]
    near,far = outer[0][2],outer[-1][2]
    a0,a1 = (inner,sill,near),(inner,sill,far)
    t0,t1 = (inner,739,near),(inner,739,far)
    face('trim',a0,t0,t1,a1)
    fan('trim',t0,a0,*outer[:4])
    face('trim',t0,outer[3],outer[4],t1)
    fan('trim',t1,a1,*reversed(outer[4:]))
    return outer,[outer[0],a0,a1,outer[-1]]

fw,ff = wheel_well(1280,[
    (361,194,864),(368,451,866),(238,636,871),(83,696,880),
    (-83,696,880),(-238,636,871),(-366,451,849.285),(-367,194,839)
],441)
rw,rf = wheel_well(-1280,[
    (364,194,852),(353,451,873),(229,620,890),(80,693,899),
    (-80,693,899),(-229,620,894),(-352,451,877),(-332,194,878)
],613)
assert fw[0]==chin[-1] and rw[-1]==skirt[-1]
# Notch the underside around the wells. The two wheel-well feet meet
# the lip exactly and the two halves share the centreline.
# Intersect the plane of the shoulder with the lower door. Keep all
# triangulation within each panel flat, right up to the rear arch flare.
def door(z,y):
    return 839+.005*(z-913)+.04*(y-sill),y,z

def waist(z):
    y = (pillar(z,0)[0]-door(z,0)[0])/(.478+.04)
    return door(z,y)

rocker = door(-245,sill)
floor = [*chin[:-1],*ff,rocker,*rf,*skirt[-2::-1]]
face('trim',*floor)

# Long front door and high, flared rear quarter of the three-door shell.
# The crease rises from the rocker *ahead* of the rear wheel.
wing = (885,816,1280)
belt = waist(852)
fold = waist(-648)
flare = (878,824,-911)
peak = (902.5,794,-1280)
paint(front[4],fw[0],fw[1])
paint(front[4],fw[1],fw[2])
fan('paint',front_low[3],front[4],*fw[2:4],wing,front_high[3])
fan('paint',wing,a,heel,front_high[3])
paint(wing,belt,a)
fan('paint',wing,belt,fw[5],fw[4],fw[3])
fan('paint',belt,fw[5],fw[6],fw[7])
paint(a,b,belt)
paint(b,fold,belt)
paint(belt,fold,rocker)
paint(belt,rocker,fw[7])
paint(rocker,rw[0],fold)
paint(b,fold,d)
paint(d,fold,flare)
paint(d,flare,rear_low[3])
paint(d,rear_low[3],rear_high[3])
paint(rear_low[3],flare,peak)
paint(rear_low[3],peak,r_corner)
paint(fold,flare,rw[1],rw[0])
fan('paint',flare,*rw[1:4],peak)
fan('paint',peak,*rw[3:6],r_corner)
paint(r_corner,rw[5],rw[6])
paint(r_corner,rw[6],rear[3])
paint(rear[3],rw[6],rw[7])

# The foot replaces a triangle at the A-pillar. The housing and the
# single five-sided mirror close the opening and share the mounting rim.
def mirror(x,y):
    return x,y,648-.36*(x-840)

m0,m1,m2,m3,m4 = [mirror(*p) for p in [
    (844,1002),(875,1147),(978,1147),(1022,1092),(1001,1031)]]
crown = (950,1097,804)
face('mirror',m0,m1,m2,m3,m4)
fan('housing',crown,m1,m2,m3,m4,m0)
strip('housing',[a,heel,foot,a],[m0,crown,m1,m0])

def bumper_inset(rim,shift,x,y,lift=2):
    z = on_line(rim,x)+shift*(rim[0][1]-y)/(rim[0][1]-sill)
    return x,y,z+math.copysign(lift,z)

def intake(x,y):
    # The high point of the intake stays behind the outermost bumper edge.
    return bumper_inset(front,-19,x,y,1)

def diffuser(x,y,lift=2):
    return bumper_inset(rear,48,x,y,lift)

# The open T-shaped ducts flank the tall, stepped central cooling inlet.
def decal(tag,project,points):
    face(tag,*(project(x,y) for x,y in points))

decal('grille',intake,[(0,234),(550,234),(550,575),(483,607),(0,607)])
decal('grille',intake,[(550,234),(606,222),(606,461),(550,506)])
decal('grille',intake,[(630,558),(684,529),(676,237),(786,237),(793,530),(814,599)])
# Thin black connection between the lamps, below the leading hood edge.
decal('grille',lambda x,y:(x,y,nose(x,y)[2]+2),[(0,710),(330,710),(330,739),(0,739)])
decal('grille',lambda x,y:(x,y,nose(x,y)[2]+2),[(330,710),(365,714),(393,744),(330,739)])
# Tailgate garnish, licence plate and valance are separate from the red lenses.
decal('grille',lambda x,y:(x,y,tail(x,y)[2]-2),
      [(0,934),(289,934),(452,861),(493,861),(493,1030),(0,1030)])
decal('grille',lambda x,y:(x,y,tail(x,y)[2]-2),
      [(493,861),(535,868),(546,1027),(493,1030)])
decal('accent',diffuser,[(0,194),(478,194),(478,447),(0,447)])
decal('accent',diffuser,[(478,194),(701,194),(701,274),(514,447),(478,447)])
decal('accent',diffuser,[(701,194),(878,194),(878,274),(701,274)])
decal('grille',lambda x,y:(x,y,-1830-(y-672)*7.2/184),[(0,729),(263,729),(263,842),(0,842)])
# A flat six-sided opening with a bright rim, one at each end of the valance.
for tag,r,lift in [('metal',61,10),('grille',48,13)]:
    face(tag,*(diffuser(557+r*math.cos(i*math.pi/3),281+r*math.sin(i*math.pi/3),lift)
               for i in range(6)))

colors = dict(paint=(.82,.8,.73),frame=(.82,.8,.73),roof=(.024,.029,.037),
              accent=(.022,.027,.04),trim=(.022,.027,.04),glass=(.052,.105,.14),head=(1,1,1),tail=(.82,.012,.022),
              housing=(.012,.015,.021),mirror=(.22,.27,.31),grille=(.006,.009,.013),
              metal=(.31,.34,.39))
mesh = bpy.data.meshes.new('GR Yaris • GXPA16')
for tag,color in colors.items():
    mat = bpy.data.materials.new(tag)
    mat.diffuse_color = (*color,1)
    mat.roughness = .19 if tag=='glass' else .45
    mesh.materials.append(mat)
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
for poly,tag in zip(mesh.polygons,tags):
    poly.material_index = mesh.materials.find(tag)
    poly.use_smooth = tag=='glass'
mesh.update()
bm = bmesh.new()
bm.from_mesh(mesh)

def tag_of(f):
    return mesh.materials[f.material_index].name

def point(v):
    x,z,y = v.co
    return tuple(round(c*1000,3) for c in (x,y,-z))
def structural(f):
    return tag_of(f) not in ('metal','grille','accent')

# Dissolve redundant centreline vertices on the full-width flat panels.
def redundant(v):
    if v.co.x or any(tag_of(f)=='glass' for f in v.link_faces):
        return False
    across = [e.other_vert(v) for e in v.link_edges if e.other_vert(v).co.x]
    return len(across)==2 and (across[0].co+across[1].co-2*v.co).length<1e-6

for e in list(bm.edges):
    if all(v.co.x==0 for v in e.verts) and len(e.link_faces)==2 and e.calc_face_angle()<1e-4 and len(set(map(tag_of,e.link_faces)))==1:
        bmesh.ops.dissolve_edges(bm,edges=[e],use_verts=False)
bmesh.ops.dissolve_verts(bm,verts=[v for v in bm.verts if redundant(v)])
bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY',ngon_method='EAR_CLIP')
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
bm.normal_update()
groups = {}
for f in bm.faces:
    tag = tag_of(f)
    if not structural(f) and f.normal.y*f.calc_center_median().y<0:
        f.normal_flip()
    tri = [point(v) for v in f.verts]
    groups.setdefault(tag,[]).append(tri)
    assert len(f.verts)==3 and f.calc_area()>1e-7, ('degenerate',tag,tri)
    if tag in ('head','tail','mirror'):
        assert f.normal.y*(-1 if tag=='head' else 1)>0, ('inverted',tag,tri)
print('Body triangles:',len(bm.faces),{key:len(tris) for key,tris in groups.items()})
assert len(bm.faces)<=550, 'Exceeded passenger-car triangle budget'
skin = [f for f in bm.faces if structural(f)]
mounts = {-1:0, 1:0}
for e in bm.edges:
    if not any(structural(f) for f in e.link_faces):
        continue
    assert e.is_manifold and e.is_contiguous, ('open seam',[point(v) for v in e.verts])
    materials = set(map(tag_of,e.link_faces))
    if 'housing' in materials and materials.intersection({'paint','frame'}):
        mounts[1 if e.verts[0].co.x>0 else -1] += 1
    if materials.intersection({'head','tail'}) and 'paint' in materials:
        assert e.calc_face_angle()<.004, ('lamp seat',[point(v) for v in e.verts])
assert mounts=={-1:3,1:3}, ('mirror mounting edges',mounts)
body = [point(v) for f in skin if tag_of(f) not in ('housing','mirror') for v in f.verts]
assert [(min(a),max(a)) for a in zip(*body)]==[(-902.5,902.5),(194,1455),(-1910,2085)]
assert all(-1910<=point(v)[2]<=2085 for v in bm.verts)
assert sum(f.calc_center_median().dot(f.normal)*f.calc_area()/3 for f in skin)>0
bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)
for i,j in tree.overlap(tree):
    if i>=j:
        continue
    f,g = bm.faces[i],bm.faces[j]
    assert not set(f.verts).isdisjoint(g.verts), ('intersection',tag_of(f),tag_of(g),i,j)
bm.to_mesh(mesh)
bm.free()
mesh.update()
obj = bpy.data.objects.new('GR Yaris • 2020 Circuit Pack',mesh)
scene.collection.objects.link(obj)
obj['triangles'] = len(mesh.polygons)
obj['wheelbase_mm'] = 2560
obj['front_track_mm'] = 1536
obj['rear_track_mm'] = 1572
bpy.context.view_layer.objects.active = obj
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'MATERIAL'
        view.overlay.show_floor = False
        view.region_3d.view_location = (0,0,.75)
        view.region_3d.view_distance = 5.4
        view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.file.pack_all()
for ref in refs.objects:
    ref.data.filepath_raw = '//../'+ref.name+'.png'
    for part in ref.data.packed_files:
        part.filepath = ref.data.filepath_raw
bpy.ops.wm.save_as_mainfile(filepath=str(out/'GR-Yaris.blend'),relative_remap=False)
(out/'draft.json').write_text(json.dumps(groups))

# Reuse the very same indices in Three.js. Flat normals come from each
# expanded triangle. Save Blender's angle-weighted glass corner normals,
# keyed by the same indices, so reflected highlights match the source.
def array(numbers,stride):
    parts = [str(int(n)) if n==int(n) else str(n) for n in numbers]
    rows = [','.join(parts[i:i+stride]) for i in range(0,len(parts),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

def profile(points):
    return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))

coords = {}
lines = []
for tag,tris in groups.items():
    indices = [coords.setdefault(p,len(coords)) for tri in tris for p in tri]
    lines.append('  '+tag+':'+array(indices,24))
lines.insert(0,'  xyz:'+array([c for p in coords for c in p],15))
glazing = {}
for f in mesh.polygons:
    if mesh.materials[f.material_index].name!='glass':
        continue
    for i in f.loop_indices:
        idx = coords[point(mesh.vertices[mesh.loops[i].vertex_index])]
        x,z,y = mesh.corner_normals[i].vector
        normal = [round(c,7) for c in (x,y,-z)]
        assert glazing.setdefault(idx,normal)==normal
rows = [f'{i}:'+json.dumps(n,separators=(',',':')) for i,n in sorted(glazing.items())]
lines.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
outline = [a,fc,ft,*[r[-1] for r in ribs],bt,bc,d,b]
(out/'gryaris-mesh.mjs').write_text(
    '// 首代 GR Yaris，2020 欧规 Circuit Pack。由 reference/blueprints/Toyota-GR-Yaris/docs/model.py 导出。\n'
    '// 顶点以毫米计，车头朝 +Z，两轴位于 ±1280。侧窗及车顶轮廓以米计。\n'
    'export const grYarisMesh={\n'+',\n'.join(lines)+'\n};\n\n'
    'export const grYarisRoofline='+profile(outline)+';\n'
    'export const grYarisSideGlass='+profile(window)+';\n')
