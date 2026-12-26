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
from blender_shell import End, plane_height, scene_for, Skin, solve
sys.path.insert(0, str(folder/'docs'))
from roadster_panels import meet, mouth, side_marker, strip
import numpy as np

scene, refs = scene_for(SimpleNamespace(code='NA', views='1995 open two-door',
    images=dict(side=(281.5,172,321/2.265), front=(131,169,236/1.675),
                rear=(139,183,236/1.675), top=(284.35,133,556/3.955))), folder)
skin = Skin()
up, forward = (0,1,0), (0,0,1)


def panel(direction, *points, group='paint', full=False):
    # Explicit diagonals for the folded surfaces. Mirror after triangulation.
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
stations = [(419,803,670,18), (775.75,828,688,9), (1132.5,804,706,0),
            (1296,765,666,-2.8), (1525,701,602,38.5)]
breaks = [(.40,.08),(.84,.52)]


def section(z,h,belt,inset):
    # Half-widths at the axle and next bend are 837.5 and 837.1 mm.
    # Drop the belt with the crown, keeping the shoulder nearly as wide.
    x = 837.5 - (706-belt)*.08 - inset
    return np.array([(x-(h-belt)*1.04*(1-u),h-(h-belt)*v,z)
                     for u,v in [(0,0),*breaks,(1,1)]])


cowl,crest,axle,mid,nose = [section(*row) for row in stations]
cowl,crest = cowl[0],crest[0]
arch,tip,edge = axle[0],nose[0],nose[-1]
low = (edge[0]-(edge[1]-226)*.08-56,226,1525)
for p,q in [(axle,mid),(mid,nose)]:
    for j in range(1,4):
        panel((1,1,0),p[j-1],q[j-1],q[j],p[j])

# The bonnet is slightly crowned between the two wings. A constant
# cross slope up to the last section keeps the highlights continuous.
inner,outer = (388,722,1430),(648,722,1430)


def crown(at,h):
    x,y,z = at
    return x-(h-y)/.053,h,z

v0,v1,v2 = crown(crest,841),crown(arch,817),crown(mid[0],777)
panel(up,cowl,crest,v0)
panel(up,v0,crest,arch,v1)
panel(up,v1,arch,mid[0],v2)
panel(up,v2,mid[0],outer)
panel(up,mid[0],tip,outer)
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
for a,b in [(cowl,back),(back,peak),(peak,centre),(centre,front),(front,end),(end,inner)]:
    band(a,b)
panel(up,back,peak,a1)
panel(up,peak,centre,a2,a1)
panel(up,centre,front,a3,a2)
panel(up,front,end,a3)
panel(up,v0,cowl,back,a1)
panel(up,v0,a1,a2,v1)
panel(up,v1,v2,a3,a2)
panel(up,v2,outer,inner,end,a3)

# The two lids share a horizontal hinge through the rear edge. The sloping
# front edge follows the wing in plan. A 5 mm dark reveal surrounds the lid.
hinge_y,hinge_z = inner[1:]
lid_slope = .34
raised_slope = .625
angle_down = math.atan(raised_slope)+math.atan(lid_slope)

def closed(p):
    x,y,z = p
    dz = math.hypot(y-hinge_y,z-hinge_z)/math.hypot(1,lid_slope)
    return x,hinge_y-lid_slope*dz,hinge_z+dz

# Keep both front corners on the cover plane as it narrows towards the nose.
def raised(x,z):
    return x,hinge_y+raised_slope*(z-hinge_z),z

g,h = raised(388,1698),raised(622,1656)
# Match the pressed opening to the actual shut edge. The reveal on the
# moving panel supplies the visible gap, which keeps the lens out of sight.
a,b = closed(g),closed(h)
band(inner,a)
panel(up, outer,b,tip)
# Shallow black returns cover the gap between the moving pod and the shell.
floor_a,floor_b = (397,572,1638),(616,572,1638)
panel(up,inner,outer,floor_b,floor_a,group='well')
panel(up,inner,floor_a,a,group='well')
panel(up,outer,b,floor_b,group='well')
panel(up,a,floor_a,floor_b,b,group='well')
left,right = (397,656,1659),(616,656,1659)
d,e = (404,853,1650),(616,851,1650)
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
    y = 756 + 88*math.sin(angle)
    circle.append((522+88*math.cos(angle),y,1664-(y-656)*9/205))
panel(forward,*circle,group='head')

# At the horizontal crease below the position lamps, trace the bumper
# independently of the rising wing. Each pair of folds bounds one plane.
belt = 467
plan = [(0,1951.5),(142,1951.5),(398.3,1896.7),(531,1848),(640,1774),(669,1746),(750,1613)]
fascia = End(1,belt,plan,[-.8837,-.5563,-.455,-.33,-.333,-.065])
def flank(z,y):
    return edge[0]+.08*(y-edge[1])-.153*(z-edge[2])

# The lamp carrier ends on the flat side of the wing. Below the
# reflector, a second plane tucks the painted corner in towards the tyre.
def return_side(z,y):
    return flank(z,y)+56*(y-406)/(406-226)

def join_at_height(fn,plane):
    def error(y):
        x,_,z = fn(y)
        return plane_height(*plane,x,z)-y
    return fn(solve(error,600))

# The outer lamp corner carries the same crease as the wing. Clip the
# fascia at the two bonnet planes instead of radiating triangles from b.
def plane(a,b,c):
    n = np.cross(np.subtract(b,a), np.subtract(c,a))
    return np.r_[n,-n@a]

# Continue each shoulder strip to the fascia. Split only where the
# transverse crease crosses the end of one of the longitudinal strips.
brow = (a,b,tip)
lip = [join_at_height(lambda y: fascia.joint(i,y),brow) for i in range(1,4)]
def wing_joint(t):
    return tuple(u+t*(v-u) for u,v in zip(b,tip))
def gap(t):
    x,y,z = wing_joint(t)
    return fascia.point(3,x,y)[2]-z
corner = wing_joint(solve(gap))
assert lip[-1][0] < corner[0] < b[0] and corner[2] > b[2]
panels = [plane(fascia.point(i,0,0),fascia.point(i,0,10),fascia.point(i,10,0)) for i in (3,4,5)]
slope = plane(b,tip,nose[1])
lip.append(meet(slope,*panels[:2]))
u = meet(slope,panels[1],[1,0,0,-673])
# The last side break steepens beyond the arch. Intersect its side
# elevation with the lamp carrier where it turns onto the flank.
def terminal_break(y):
    _,_,z = fascia.corner(flank,y)
    return y-edge[1]+.725*(z-edge[2])
last = fascia.corner(flank,solve(terminal_break,600))
crease = plane(nose[1],nose[2],u)
lip.append(meet(crease,*panels[1:]))
v = meet(crease,plane(nose[2],edge,last),panels[-1])
lip.append(last)
band(a,lip[0])
panel(up,a,b,corner,lip[2],lip[1],lip[0])
panel((1,1,0),u,nose[1],tip,b,corner,lip[3])
panel((1,1,0),nose[1],u,lip[4],v,nose[2])
panel((1,1,0),nose[2],v,last,edge)

waist = fascia.row(belt,flank)[1:]
x,y,z = waist[0]
p,q,r = lip[0]
panel(forward,(-x,y,z),waist[0],lip[0],(-p,q,r),full=True)
for i,extra in enumerate([[],[],[corner],[u],[v]],1):
    panel(forward,waist[i-1],waist[i],lip[i],*extra,lip[i-1])

# The stock lower edge forms a shallow arc beneath the mouth. From the
# crease to the floor the outer corners wrap under in front elevation.
rows = [waist]
apron = []
for height,rakes in [(406,(22/61,.34,.274,.285,.29,.2)),
                     (296,(57/110,.464,.496,.724,.765,.738)),
                     (226,(68/86,.764,.763,.858,.8,.791))]:
    previous = rows[-1]
    outline = [(0,previous[0][2])]+[(x,z) for x,y,z in previous]
    course = End(1,previous[0][1],outline,rakes)
    lower = course.row(height,return_side)[1:]
    if height == 226:
        # The stock apron sweeps up at the corners, then meets the arch at 226 mm.
        for i,y in enumerate((210,232,237,240,235)):
            lower[i] = course.joint(i+1,y)
    assert all(p[0]<q[0] for p,q in zip(lower,lower[1:]))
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
panel((1,0,0),bend,edge,lip[-1],rows[0][-1],rows[1][-1],group='bumper')
panel((1,0,0),bend,rows[1][-1],rows[2][-1],rows[3][-1],low,group='bumper')
base = rows[-1]
down = (0,-1,0)
panel(down,(-low[0],*low[1:]),low,base[0],(-base[0][0],*base[0][1:]),full=True,group='bumper')
panel(down,low,*base,group='bumper')

for patch in side_marker(rows[0],rows[1],flank,430,1550,1680):
    panel((1,0,0),*patch,group='amber')

# The complete lens outline sits above the crease. Clip only at actual
# changes of plane so there are no diagonal cuts across the light.
marker = [(320,545),(328,528),(355,522),(584,523),(615,532),
          (625,548),(608,569),(569,578),(356,563)]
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
lines.append(f'  hinge:[{hinge_y/1000},{hinge_z/1000}],closedAngle:{angle_down:.9f},')

def table(key,values):
    lines.append('  '+key+':'+json.dumps(values,separators=(',',':'))+',')

table('sections',[[v/1000 for v in row] for row in stations])
table('shoulder',breaks)
table('returnSide',[.406,.056])
table('profile',[[row[0][1]/1000,round((plan[0][1]-row[0][2])/1000,6)] for row in rows[1:]])
lines.append('  edge:'+json.dumps([[0,plan[0][1]/1000]]+[[round(x/1000,6),round(z/1000,6)] for x,y,z in waist],separators=(',',':'))+'\n};\n')
(folder.parents[2]/'src/js/simulation/vehicle-dynamics/na-nose.mjs').write_text('\n'.join(lines))
