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


# Side projection. Width at the shoulder falls inwards 80 mm per metre.
def section(z,h,belt,inset=0):
    x = 837.5 - (690-belt)*.08 - inset
    return np.array([(x-(h-belt)*1.04*(1-u),h-(h-belt)*v,z)
                    for u,v in [(0,0),(.32,.064),(.872,.616),(1,1)]])


cowl = section(419,780,650,18)[0]
crest = section(775.75,814,670,9)[0]
axle = section(1132.5,790,690)
mid = section(1303,755,690,0)
nose = section(1525,701,612,37.76)
arch,tip,edge = axle[0],nose[0],nose[-1]
low = (edge[0]-(612-220)*.08,220,1525)
for p,q in [(axle,mid),(mid,nose)]:
    for j in range(1,4):
        panel((1,1,0),p[j-1],q[j-1],q[j],p[j])

# The centre rib rises from a shallow valley. Keep both sides of that
# valley parallel to the transverse slope next to the lid hinge.
inner,outer = (392,710,1450),(648,710,1450)
p = mid[0]+(tip-mid[0])*((1450-1303)/(1525-1303))
run = (p[0]-648)/(p[1]-710)
v1,v2 = (arch[0]-6*run,784,1132.5),(mid[0][0]-15*run,740,1303)
v0 = (crest[0]-13*run,801,775.75)
panel(up,cowl,crest,v0)
panel(up,v0,crest,arch,v1)
panel(up,v1,arch,mid[0],v2)
panel(up,v2,mid[0],tip,outer)
def deck(z):
    return 780+21*(z-419)/(775.75-419)

# The plan shows a broad pressed oval (about 350 mm across). Let it
# disappear into the bonnet before the hinge, without a step at either end.
back = (58,deck(670),670)
peak = (58,806,775.75)
centre = (54,789.5,1132.5)
front = (56,743.5,1303)
end = (64,740-30*56/147,1359)
def foot(p,h):
    x,y,z = p
    return (x+(y-h)*24,h,z)
a1,a2,a3 = foot(peak,801),foot(centre,784),foot(front,740)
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
angle_down = math.atan(.5625)+math.atan(lid_slope)
def closed(p):
    x,y,z = p
    dz = math.hypot(y-hinge_y,z-hinge_z)/math.hypot(1,lid_slope)
    return x,hinge_y-lid_slope*dz,hinge_z+dz

g,h = (395,872,1738),(645,851,hinge_z+141/.5625)
a0,b0 = closed(g),closed(h)
a,b = (392,a0[1]-3*lid_slope,a0[2]+3),(648,b0[1]-3*lid_slope,b0[2]+3)
band(inner,a)
panel(up, outer,b,tip)
# Shallow black returns cover the gap between the moving pod and the shell.
floor_a,floor_b = (401,560,1683),(643,560,1683)
panel(up,inner,outer,floor_b,floor_a,group='well')
panel(up,inner,floor_a,a,group='well')
panel(up,outer,b,floor_b,group='well')
panel(up,a,floor_a,floor_b,b,group='well')
left,right = (401,644,1704),(643,644,1704)
d,e = (405,841,1695),(639,839,1695)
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
    y = 744 + 88*math.sin(angle)
    circle.append((522+88*math.cos(angle),y,1709-(y-644)*9/205))
panel(forward,*circle,group='head')

# At the horizontal crease below the position lamps, trace the bumper
# independently of the rising wing. Each pair of folds bounds one plane.
belt = 453
plan = [(0,1951.5),(142,1951.5),(398.3,1896.7),(560.6,1845.2),(639,1796.4),(687.1,1730.5),(757.1,1608.4)]
fascia = End(1,belt,plan,[-.8837,-.5563,-.4491,-.3237,-.1199,-.0334])
def flank(z,y):
    return edge[0]+.08*(y-edge[1])-.20*(z-edge[2])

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
u = meet(slope,panels[1],[1,0,0,-704.9])
last = fascia.corner(flank,600)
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

# Follow the drawn return behind the lower intake. The grille is
# recessed into the opening, including the part under the rolled lip.
rows = [waist]
apron = []
for height,rakes in [(395,(22/58,.34,.30,.24,.19,.16)),
                     (282,(158/113,1.26,1.14,.875,.605,.41)),
                     (220,(-20/62,-.25,-.14,-.08,0,.04))]:
    previous = rows[-1]
    outline = [(0,previous[0][2])]+[(x,z) for x,y,z in previous]
    lower = End(1,previous[0][1],outline,rakes).row(height,flank)[1:]
    assert all(p[0]<q[0] for p,q in zip(lower,lower[1:]))
    apron.extend(strip(lower,previous))
    rows.append(lower)

throat = [(218,249),(310,264),(350,282),(375,322),(353,358),(301,368)]
loop = [(-218,249),*throat,*[(-x,y) for x,y in reversed(throat[1:])]]
well = Skin()
mouth(well,apron,loop,1650,'bumper')
cut = bpy.data.meshes.new('NA front apron')
cut.from_pydata(list(well.vertices),[],well.faces)
cut.update()
for tri in cut.loop_triangles:
    pts = [cut.vertices[i].co for i in tri.vertices]
    skin.face(well.groups[tri.polygon_index],*pts,full=True)
bpy.data.meshes.remove(cut)

# A single shared side plane and a flat floor close the bumper.
panel((1,0,0),rows[2][-1],low,edge,lip[-1],rows[0][-1],rows[1][-1],group='bumper')
panel((1,0,0),rows[2][-1],rows[3][-1],low,group='bumper')
base = rows[-1]
down = (0,-1,0)
panel(down,(-low[0],*low[1:]),low,base[0],(-base[0][0],*base[0][1:]),full=True,group='bumper')
panel(down,base[0],*base[1:],low,group='bumper')

for patch in side_marker(rows[0],rows[1],flank,418,1539,1650):
    panel((1,0,0),*patch,group='amber')

# The complete lens outline sits above the crease. Clip only at actual
# changes of plane so there are no diagonal cuts across the light.
marker = [(320,531),(328,513),(355,506),(584,508),(615,516),
          (625,533),(618,550),(593,561),(359,564),(333,555)]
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
lines.append('  edge:'+json.dumps([[0,plan[0][1]/1000]]+[[round(x/1000,6),round(z/1000,6)] for x,y,z in waist],separators=(',',':'))+'\n};\n')
(folder.parents[2]/'src/js/simulation/vehicle-dynamics/na-nose.mjs').write_text('\n'.join(lines))
