"""blender -b -t 2 -P reference/blueprints/Mazda-MX-5-NA8C/docs/model.py
NA6CE / NA8C. Millimetres, axle midpoint, +Z forward, +Y up.
The shared roadster generator continues the fenders aft and the bumper below.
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
from blender_shell import scene_for, Skin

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
        skin.face(group,a,b,c,full=True)
        if not full:
            skin.face(group,*[(-x,y,z) for x,y,z in (c,b,a)],full=True)


def band(a,b):
    panel(up, a, (-a[0],*a[1:]), (-b[0],*b[1:]), b, full=True)


# Side projection. Width at the shoulder falls inwards 80 mm per metre.
def section(z,h,belt,inset=0):
    x = 837.5 - (690-belt)*.08 - inset
    return (x-(h-belt)*1.04,h,z), (x,belt,z)


cowl,_ = section(419,780,650,18)
arch,wing = section(1132.5,790,690)
tip,edge = section(1525,715,612)
low = (edge[0]-(612-220)*.08,220,1525)

# Shallow central power bulge, and the recessed flat between each raised wing.
back = (134,780,720)
crest = (78,795,1090)
end = (118,744,1370)
valley = (422,758,1132.5)
inner,outer = (392,710,1450),(648,710,1450)
for a,b in [(cowl,back),(back,crest),(crest,end),(end,inner)]:
    band(a,b)
panel(up, valley,cowl,back,crest,end,inner,outer,arch,cowl)
panel(up, arch,outer,tip)
panel((1,1,0), wing,arch,tip,edge)

# The two lids share a horizontal hinge through the rear edge. The sloping
# front edge follows the wing in plan. A 3 mm dark reveal surrounds the lid.
hinge_y,hinge_z = inner[1:]
angle_down = math.atan(.5625)+math.atan(.25)
def closed(p):
    x,y,z = p
    dz = math.hypot(y-hinge_y,z-hinge_z)/math.hypot(1,.25)
    return x,hinge_y-.25*dz,hinge_z+dz

g,h = (395,872,1738),(645,851,hinge_z+141/.5625)
a0,b0 = closed(g),closed(h)
a,b = (392,a0[1]-.75,a0[2]+3),(648,b0[1]-.75,b0[2]+3)
band(inner,a)
panel(up, outer,b,tip)
# Shallow black returns cover the gap between the moving pod and the shell.
floor_a,floor_b = (401,598,1683),(643,598,1683)
panel(up,inner,outer,floor_b,floor_a,group='well')
panel(up,inner,floor_a,a,group='well')
panel(up,outer,b,floor_b,group='well')
panel(up,a,floor_a,floor_b,b,group='well')
left,right = (401,644,1704),(643,644,1704)
d,e = (405,841,1695),(639,839,1695)
panel(forward,left,right,e,d,group='pod')
panel((-1,0,0),inner,left,d,group='pod')
panel((1,0,0),outer,right,e,group='pod')
panel(up,inner,outer,h,g,group='lid')
panel(forward,g,h,e,d,group='lid')
panel((-1,0,0),inner,d,g,group='lid')
panel((1,0,0),outer,e,h,group='lid')
circle = []
for i in range(12):
    angle = i*math.pi/6
    y = 744 + 88*math.sin(angle)
    circle.append((522+88*math.cos(angle),y,1709-(y-644)*9/205))
panel(forward,*circle,group='head')

# Plan at the belt. The lower bumper is generated from these same stations.
plan = [(0,1951.5),(190,1951.5),(540,1851.5),(676,1751.5),(720,1682)]
lip, waist = [], []
for (x,z),top_x in zip(plan[1:], (190,540,650,690), strict=True):
    y = 715+(475-715)*(z-1525)/(1951.5-1525)
    height = y+122*240/426.5
    # Keep the brow ahead of the closed lid, avoiding a backwards-facing fold.
    lip.append((top_x,height,z-55))
    waist.append((x-.08*(height-y+22),y-22,z))
band(a,lip[0])
panel(up,a,b,lip[1],lip[0])
panel(up,b,tip,lip[2],lip[1])
panel(up,tip,lip[3],lip[2])
band(waist[0],lip[0])
for i in range(3):
    panel(forward,waist[i],waist[i+1],lip[i+1],lip[i])
panel((1,0,0),edge,tip,lip[3],waist[3],low)

# Slim position lamps follow the individual fascia facets and carry a shallow
# convex lens. This keeps them flush to the body through the bumper's corners.
marker_outline = [(340,518),(369,496),(578,496),(630,511),
                  (596,546),(348,540)]
reference_h = sum(h for _,h in marker_outline)/len(marker_outline)
fascia_centreline = [((base[0]+top[0])/2,(base[1]+top[1])/2)
                     for base,top in zip(waist,lip)]
def fascia_centre_h(x):
    for (x0,h0),(x1,h1) in zip(fascia_centreline,fascia_centreline[1:]):
        if x <= x1:
            return h0+(h1-h0)*(x-x0)/(x1-x0)
    return fascia_centreline[-1][1]
marker_outline = [(x,fascia_centre_h(x)+h-reference_h) for x,h in marker_outline]
fascia_triangles = []
for i in range(len(waist)-1):
    fascia_triangles.extend(((waist[i],waist[i+1],lip[i+1]),
                             (waist[i],lip[i+1],lip[i])))

centre = (sum(x for x,_ in marker_outline)/len(marker_outline),
          sum(h for _,h in marker_outline)/len(marker_outline))
def cross2(a,b,p):
    return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])

def clip_to_fascia(polygon,triangle):
    clip = [(x,h) for x,h,_ in triangle]
    if sum(cross2(clip[i],clip[(i+1)%3],clip[(i+2)%3]) for i in range(3)) < 0:
        clip.reverse()
    result = polygon
    for a,b in zip(clip,clip[1:]+clip[:1]):
        source,result = result,[]
        if not source:
            break
        previous = source[-1]
        previous_side = cross2(a,b,previous)
        for current in source:
            current_side = cross2(a,b,current)
            if (current_side >= -1e-6) != (previous_side >= -1e-6):
                fraction = previous_side/(previous_side-current_side)
                result.append((previous[0]+fraction*(current[0]-previous[0]),
                               previous[1]+fraction*(current[1]-previous[1])))
            if current_side >= -1e-6:
                result.append(current)
            previous,previous_side = current,current_side
    clean = []
    for point in result:
        if not clean or math.dist(point,clean[-1]) > .001:
            clean.append(point)
    if len(clean)>2 and math.dist(clean[0],clean[-1]) <= .001:
        clean.pop()
    return clean

def surface_z(x,h,triangle):
    (ax,ay,az),(bx,by,bz),(cx,cy,cz) = triangle
    denominator = (by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
    u = ((by-cy)*(x-cx)+(cx-bx)*(h-cy))/denominator
    v = ((cy-ay)*(x-cx)+(ax-cx)*(h-cy))/denominator
    return u*az+v*bz+(1-u-v)*cz

max_radius = max(math.dist(centre,point) for point in marker_outline)
for triangle in fascia_triangles:
    patch = clip_to_fascia(marker_outline,triangle)
    if len(patch)<3:
        continue
    patch_centre = (sum(x for x,_ in patch)/len(patch),
                    sum(h for _,h in patch)/len(patch))
    def lens_point(point):
        x,h = point
        dome = 5*max(0,1-math.dist(centre,point)/max_radius)
        return x,h,surface_z(x,h,triangle)+2+dome
    crown = lens_point(patch_centre)
    edge = [lens_point(point) for point in patch]
    for j in range(len(edge)):
        panel(forward,crown,edge[j],edge[(j+1)%len(edge)],group='marker')

mesh = bpy.data.meshes.new('NA front clip')
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in skin.vertices],[],skin.faces)
assert not mesh.validate()
mesh.update()
for group,color in dict(paint=(.67,.045,.03),lid=(.67,.045,.03),well=(.012,.016,.02),pod=(.015,.02,.025),head=(1,1,1),marker=(.66,.69,.71)).items():
    mat = bpy.data.materials.new(group)
    mat.diffuse_color = (*color,1)
    mesh.materials.append(mat)
for poly,group in zip(mesh.polygons, skin.groups, strict=True):
    poly.material_index = mesh.materials.find(group)
obj = bpy.data.objects.new(mesh.name,mesh)
scene.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version = 0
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
lines.append('  edge:'+json.dumps([[x/1000,z/1000] for x,z in plan],separators=(',',':'))+'\n};\n')
(folder.parents[2]/'src/js/simulation/vehicle-dynamics/na-nose.mjs').write_text('\n'.join(lines))
