"""python3 tools/blender-bg.py --factory-startup --python reference/blueprints/Mazda-MX-5-NA8C/docs/model.py
NA6CE / NA8C. Millimetres, axle midpoint, +Z forward, +Y up.
The shared roadster generator continues the fenders aft.
"""
import json
import math
from pathlib import Path
import sys
from types import SimpleNamespace

import bpy
from mathutils import Vector

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from blender_shell import End, scene_for, Skin
sys.path.insert(0, str(folder/'docs'))
from roadster_panels import X, Y, Z, W, meet, mouth, strip
import numpy as np

scene, refs = scene_for(SimpleNamespace(code='NA', views='1995 open two-door',
    images=dict(side=(281.5,172,321/2.265), front=(131,169,236/1.675),
                rear=(139,183,236/1.675), top=(284.35,133,556/3.955))), folder)
skin = Skin()
up, forward = (0,1,0), (0,0,1)


def panel(direction, *points, group='paint', full=False):
    # A panel must have a single normal before triangulation and mirroring.
    if len(points) > 3:
        surface = plane(*points[:3])
        error = max(abs(surface[:3] @ p + surface[3]) for p in points[3:])
        assert error < .003*np.linalg.norm(surface[:3]), (group, points)
    a = Vector(points[0])
    for b,c in zip(points[1:], points[2:]):
        n = (Vector(b)-a).cross(Vector(c)-a)
        assert n.length > 1
        if n.dot(Vector(direction)) < 0:
            b,c = c,b
        skin.face(group,points[0],b,c,full=True)
        if not full:
            skin.face(group,*[(-x,y,z) for x,y,z in (c,b,points[0])],full=True)


def band(a,b):
    panel(up, a, (-a[0],*a[1:]), (-b[0],*b[1:]), b, full=True)


# The game builds the side panels up to the axle. Export these same
# sections and shoulder breaks so the three strips share one boundary.
# Each row gives Z, crown height, belt height and lateral inset (mm).
# The lower panel stays on the plane through the base of the A-pillar,
# the axle and the front corner of the door, behind the side repeater.
door_knee = (822,479,672)
cowl_z, axle_z = 419, 1132.5
axle_belt = 681
rake,sweep = np.linalg.solve([[670-axle_belt,cowl_z-axle_z],[door_knee[1]-axle_belt,door_knee[2]-axle_z]],
                             [816.62-837.5,door_knee[0]-837.5])


def station(z,h,belt):
    inset = .08*(belt-706) - (belt-axle_belt)*rake - (z-axle_z)*sweep
    return z,h,belt,round(float(inset),6)

breaks = [(.40,.08),(.84,.52)]


def section(z,h,belt,inset):
    x = 837.5 - (706-belt)*.08 - inset
    return np.array([(x-(h-belt)*1.04*(1-u),h-(h-belt)*v,z)
                     for u,v in [(0,0),*breaks,(1,1)]])


def plane(a,b,c):
    n = np.cross(np.subtract(b,a),np.subtract(c,a))
    return np.r_[n,-n@a]


# The top and side drawings constrain the width and height separately.
stations = [station(cowl_z,803,670), station(860,820,690), station(axle_z,804,axle_belt),
            (1296,769,647,1.78)]
cowl,crest,axle,mid = [section(*row) for row in stations]
cowl,crest = cowl[0],crest[0]

# The outboard edge of the shut lid lies on the inner shoulder plane.
# Intersect that plane at both ends of the edge. Prescribing a separate
# hinge height introduces a triangular crease between the lid and arch.
b = (622,636.21,1682.324)
upper = plane(mid[0],mid[1],b)
outer = meet(upper,X-648*W,Z-1430*W)
hinge_y,hinge_z = outer[1:]
inner = (388,hinge_y,hinge_z)
slope = (hinge_y-b[1])/(b[2]-hinge_z)
a = (388,hinge_y-slope*(1729.216-hinge_z),1729.216)

# Swing the two front corners about the shared hinge. The 5 mm reveal
# supplied by the moving cover follows the opening throughout the stroke.
lift = math.radians(24.5)
angle_down = lift+math.atan(slope)


def raised(p):
    x,y,z = p
    reach = math.hypot(y-hinge_y,z-hinge_z)
    return x,hinge_y+reach*math.sin(lift),hinge_z+reach*math.cos(lift)


g,h = raised(a),raised(b)
# As on the NB, run each of the three wing planes all the way to the
# bumper. The inner plane meets the front corner of the shut lid.
belt = 467
plan = [(0,1951.5),(142,1951.5),(398.3,1896.7),(531,1848),(640,1774),(668,1748)]
rakes = [-.8837,-.5563,-.455,-.33,-.316]
faces = [Z-k*X-r*Y-(d-x*k-belt*r)*W for x,d,k,r in End(1,belt,plan,rakes).panels]
corner = meet(upper,faces[2],faces[3])
brow = plane(a,b,corner)
tip = meet(upper,brow,Z-1525*W)
edge_width = 796
level = tip[1]-(edge_width-tip[0])/1.04
stations.append((1525,tip[1],level,837.5-edge_width-.08*(706-level)))
nose = section(*stations[-1])
arch,edge = axle[0],nose[-1]
low = (edge[0]-(edge[1]-226)*.08-56,226,1525)
for p,q in [(axle,mid),(mid,nose)]:
    for j in range(1,4):
        panel((1,1,0),p[j-1],q[j-1],q[j],p[j])

# Let the last bumper plane start exactly on the second shoulder
# break. The outer tip and the crease below the lamps fix its rake.
middle = plane(mid[1],nose[1],nose[2])
outside = plane(mid[2],nose[2],edge)
turn = meet(upper,middle,faces[-1])
x0,z0 = plan[-1]
end_face = plane(turn,edge,(x0,belt,z0))
k,r = -end_face[:2]/end_face[2]
fascia = End(1,belt,plan+[(750,z0+k*(750-x0))],rakes+[r])
lip = [meet(brow,faces[i],faces[i+1]) for i in (0,1)]
lip.extend([corner,meet(upper,faces[3],faces[4]),turn,edge])
outer_cut = meet(middle,outside,end_face)
assert all(p[0] < q[0] for p,q in zip(lip,lip[1:]))
assert turn[0] < outer_cut[0] < edge[0]

# The bonnet is slightly crowned between the two wings. A constant
# cross slope up to the last section keeps the highlights continuous.
def crown(at,h):
    x,y,z = at
    return x-(h-y)/.053,h,z

v0,v1,v2 = crown(crest,833),crown(arch,817),crown(mid[0],mid[0,1]+12)
panel(up,cowl,crest,v0)
panel(up,v0,crest,arch,v1)
panel(up,v1,arch,mid[0],v2)
panel(up,v2,mid[0],outer)
panel(up,mid[0],tip,b,outer)
def deck(z):
    return cowl[1]+(v0[1]-cowl[1])*(z-cowl[2])/(v0[2]-cowl[2])

# The plan shows a broad pressed oval (about 350 mm across). Let it
# disappear into the bonnet before the hinge, without a step at either end.
back = (58,deck(670),670)
peak = (58,v0[1]+5,v0[2])
centre = (54,v1[1]+5.5,v1[2])
front = (56,v2[1]+3.5,v2[2])
end_z = 1359
end = (64,v2[1]+(inner[1]-v2[1])*(end_z-v2[2])/(inner[2]-v2[2]),end_z)
def foot(p,h):
    x,y,z = p
    return (x+(y-h)*24,h,z)
a1,a2,a3 = foot(peak,v0[1]),foot(centre,v1[1]),foot(front,v2[1])
for p,q in [(cowl,back),(back,peak),(peak,centre),(centre,front),(front,end),(end,inner)]:
    band(p,q)
panel(up,back,peak,a1)
panel(up,peak,centre,a2,a1)
panel(up,centre,front,a3,a2)
panel(up,front,end,a3)
panel(up,v0,cowl,back,a1)
panel(up,v0,a1,a2,v1)
panel(up,v1,v2,a3,a2)
panel(up,v2,outer,inner,end,a3)

band(inner,a)
# The well and the lip below the lid both follow its angled leading edge.
# Meet their planes at the outer corners to avoid diagonal highlights.
floor_a = (397,572,1638)
floor_b = meet(plane(inner,outer,floor_a),plane(a,b,floor_a),X-616*W)
panel(up,inner,outer,floor_b,floor_a,group='well')
panel(up,inner,floor_a,a,group='well')
panel(up,outer,b,floor_b,group='well')
panel(up,a,floor_a,floor_b,b,group='well')
left,right = (397,590,1668),(616,590,1668)
d = (409,824,1655)
e = meet(plane(left,right,d),plane(g,h,d),X-607*W)
panel(forward,left,right,e,d,group='pod')
panel((-1,0,0),inner,left,d,group='pod')
panel((1,0,0),outer,right,e,group='pod')
panel(up,inner,outer,h,g,group='cover')
panel(forward,g,h,e,d,group='lid')
panel((-1,0,0),inner,d,g,group='lid')
panel((1,0,0),outer,e,h,group='lid')
circle = []
for i in range(12):
    angle = i*math.pi/6
    y = 720 + 80*math.sin(angle)
    circle.append((508+80*math.cos(angle),y,1673-(y-590)/18))
panel(forward,*circle,group='head')

# Carry the same side plane forward from the wheel arch to the bumper.
sweep = (edge[0]-mid[-1,0]-.08*(edge[1]-mid[-1,1]))/(edge[2]-mid[-1,2])
def flank(z,y):
    return edge[0]+.08*(y-edge[1])+sweep*(z-edge[2])

# The lamp carrier ends on the flat side of the wing. Below the
# reflector, a second plane tucks the painted corner in towards the tyre.
def return_side(z,y):
    return flank(z,y)+56*(y-406)/(406-226)

# These are continuations of the same planes above the wheel arch.
# Each junction belongs to both adjoining strips and to the fascia.
band(a,lip[0])
panel(up,a,b,corner,lip[1],lip[0])
panel((1,1,0),turn,nose[1],tip,b,corner,lip[3])
panel((1,1,0),nose[1],turn,outer_cut,nose[2])
panel((1,1,0),nose[2],outer_cut,edge)

waist = fascia.row(belt,flank)[1:]
x,y,z = waist[0]
p,q,r = lip[0]
panel(forward,(-x,y,z),waist[0],lip[0],(-p,q,r),full=True)
for i in range(1,len(waist)):
    extra = [outer_cut] if i == len(waist)-1 else []
    panel(forward,waist[i-1],waist[i],lip[i],*extra,lip[i-1])

# The stock lower edge forms a shallow arc beneath the mouth. From the
# crease to the floor the outer corners wrap under in front elevation.
rows = [waist]
apron = []
for height,rakes in [(406,(22/61,.34,.274,.285,.29,.41)),
                     (296,(57/110,.464,.496,.724,.765,.655)),
                     (226,(68/86,.764,.763,.858,.8,.674))]:
    previous = rows[-1]
    outline = [(0,previous[0][2])]+[(x,z) for x,y,z in previous]
    course = End(1,previous[0][1],outline,rakes)
    lower = course.row(height,return_side)[1:]
    if height == 226:
        # The stock apron sweeps up at the corners, then meets the arch at 226 mm.
        for i,y in enumerate((210,232,237,240,235)):
            lower[i] = course.joint(i+1,y)
    assert all(p[0]<q[0] for p,q in zip(lower,lower[1:]))
    assert lower[-1][2] > edge[2], 'Apron overlaps the arch return'
    apron.extend(strip(lower,previous))
    rows.append(lower)

# The mouth starts on the first crease. Reuse its exact vertex.
p,q = rows[2][0],rows[3][0]
toe = p[0]+(q[0]-p[0])*(266-p[1])/(q[1]-p[1])
throat = [(toe,266),(293,279),(346,296),(382,337),(353,375),(293,392)]
loop = throat+[(-x,y) for x,y in reversed(throat)]
well = Skin()
mouth(well,apron,loop,1650,'bumper')
cut = bpy.data.meshes.new('NA front apron')
cut.from_pydata(list(well.vertices),[],well.faces)
cut.update()
for tri in cut.loop_triangles:
    pts = [cut.vertices[i].co for i in tri.vertices]
    skin.face(well.groups[tri.polygon_index],*pts,full=True)
bpy.data.meshes.remove(cut)

# Both sides continue the arch return to the break under the side lens.
bend = (flank(1525,406),406,1525)
panel((1,0,0),bend,edge,rows[0][-1],rows[1][-1],group='bumper')
panel((1,0,0),bend,rows[1][-1],rows[2][-1],rows[3][-1],low,group='bumper')
base = rows[-1]
down = (0,-1,0)
panel(down,(-low[0],*low[1:]),low,base[0],(-base[0][0],*base[0][1:]),full=True,group='bumper')
# The underside folds at each change of height along the apron.
for p,q in zip(base,base[1:]):
    panel(down,low,p,q,group='bumper')

# The complete side reflector lies on the last bumper plane. Offset it
# 1.6 mm in X, including the two short ends that face the wheel and nose.
cheek = plane(rows[0][-2],rows[0][-1],rows[1][-1])
reflector = [(1566,417),(1575,407),(1677,407),(1686,417),
             (1686,435),(1677,445),(1575,445),(1566,435)]
for z,y in reflector:
    assert max(row[-1][2] for row in rows[:2]) < z < min(row[-2][2] for row in rows[:2])
panel((1,0,0),*(meet(cheek,Y-y*W,Z-z*W)+1.6*X[:3] for z,y in reflector),group='amber')

# The complete lens outline sits above the crease. Clip only at actual
# changes of plane so there are no diagonal cuts across the light.
# Both ends turn back under the lens. The upper shoulder eases down
# towards the wheel, with a longer straight run along the bottom.
marker = [(332,535),(336,522),(350,515),(380,512),
          (581,516),(602,521),(612,532),(611,546),
          (592,564),(487,576),(377,573),(348,566),(335,554)]
lens = Skin()
fascia.insert(lens,'marker',marker)
points = list(lens.vertices)
for face in lens.faces:
    panel(forward,*(points[i] for i in face),group='marker',full=True)

mesh = bpy.data.meshes.new('NA front clip')
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in skin.vertices],[],skin.faces)
assert not mesh.validate()
mesh.update()
for group,color in dict(paint=(.67,.045,.03),bumper=(.67,.045,.03),lid=(.67,.045,.03),cover=(.67,.045,.03),well=(.012,.016,.02),grille=(.012,.016,.02),pod=(.015,.02,.025),head=(1,1,1),marker=(.66,.69,.71),amber=(1,.31,.015)).items():
    mat = bpy.data.materials.new(group)
    mat.diffuse_color = (*color,1)
    mesh.materials.append(mat)
for poly,group in zip(mesh.polygons, skin.groups, strict=True):
    poly.material_index = mesh.materials.find(group)
obj = bpy.data.objects.new(mesh.name,mesh)
scene.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version = 0
for ref in refs.objects:
    ref.data.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'docs/NA.blend'))

def numbers(row):
    return ','.join(f'{v:.3f}'.rstrip('0').rstrip('.') for v in row)
def array(values,stride):
    return '[\n    '+',\n    '.join(numbers(values[i:i+stride]) for i in range(0,len(values),stride))+'\n  ]'
coords = [v*1000 for vert in mesh.vertices for v in (vert.co.x,vert.co.z,-vert.co.y)]
lines = ['// Generated by reference/blueprints/Mazda-MX-5-NA8C/docs/model.py',
         'export const naNose={', '  xyz:'+array(coords,15)+',']
for mat in mesh.materials:
    indices = [i for poly in mesh.polygons if poly.material_index==mesh.materials.find(mat.name) for i in poly.vertices]
    lines.append('  '+mat.name+':'+array(indices,24)+',')
lines.append(f'  hinge:[{hinge_y/1000:.9f},{hinge_z/1000:.3f}],closedAngle:{angle_down:.9f},')

def table(key,values):
    lines.append('  '+key+':'+json.dumps(values,separators=(',',':'))+',')

table('sections',[[round(v/1000,9) for v in row] for row in stations])
table('doorKnee',[v/1000 for v in door_knee])
table('shoulder',breaks)
table('returnSide',[.406,.056])
table('profile',[[row[0][1]/1000,round((plan[0][1]-row[0][2])/1000,6)] for row in rows[1:]])
lines.append('  edge:'+json.dumps([[0,plan[0][1]/1000]]+[[round(x/1000,6),round(z/1000,6)] for x,y,z in waist],separators=(',',':'))+'\n};\n')
(folder.parents[2]/'src/js/simulation/vehicle-dynamics/na-nose.mjs').write_text('\n'.join(lines))
