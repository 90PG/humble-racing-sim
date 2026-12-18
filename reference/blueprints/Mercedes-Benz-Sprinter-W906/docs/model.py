"""Build and export the complete NZ W906 camper body (Blender 5.3).

Run with -- --export after inspecting the standalone scene. Model coordinates
are in millimetres, positive left, aft of the bumper and above the road.
"""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root/'docs'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
datum = 1021 + 4325/2
tones = dict(paint=(.81,.85,.89),roof=(.81,.85,.89),trim=(.021,.031,.043),
             glass=(.042,.091,.14),head=(1,1,1),tail=(.86,.022,.012),metal=(.59,.65,.71))
parts = {key: [] for key in tones}
front, rear, up, down = (0,-1,0),(0,1,0),(0,0,1),(0,0,-1)

def face(key, direction, *points):
    a,b,c = map(Vector,points[:3])
    normal = (b-a).cross(c-a)
    assert abs(normal.dot(Vector(direction))) > .01, points
    if normal.dot(Vector(direction)) < 0:
        points = points[::-1]
    parts[key].append(points)

def box(key,x0,x1,d0,d1,h0,h1):
    x0,x1 = sorted((x0,x1))
    low = [(x0,d0,h0),(x1,d0,h0),(x1,d1,h0),(x0,d1,h0)]
    high = [(x,d,h1) for x,d,_ in low]
    face(key,down,*low)
    face(key,up,*high)
    for i,direction in enumerate((front,(1,0,0),rear,(-1,0,0))):
        j = (i+1)%4
        face(key,direction,low[i],low[j],high[j],high[i])

# Body above the bonnet. The vent accounts for the final 85 mm.
# Height, half width, foremost point, rear edge, front and rear chamfers.
sections = [
    (1360, 996.5,  835, 6926, 84, 55),
    (2200, 928.0, 1635, 6866, 72, 55),
    (2520, 866.0, 1985, 6796, 68, 60),
    (2670, 798.0, 2255, 6720, 60, 60),
    (2730, 707.0, 2495, 6650, 55, 54),
]

def ring(h,w,f,b,c,d):
    return [(-w+c,f,h),(w-c,f,h),(w,f+c,h),(w,b-d,h),
            (w-d,b,h),(-w+d,b,h),(-w,b-d,h),(-w,f+c,h)]

def loft(key,rings):
    for a,b in zip(rings,rings[1:]):
        for i in range(len(a)):
            j = (i+1)%len(a)
            face(key,(a[j][1]-a[i][1],a[i][0]-a[j][0],0),a[i],a[j],b[j],b[i])
    face(key,up,*rings[-1])

def vent(w,l,h):
    return [(-w,3180-l,h),(w,3180-l,h),(w,3180+l,h),(-w,3180+l,h)]

loft('roof',[ring(*s) for s in sections])
loft('roof',[vent(320,315,2730),vent(294,289,2803)])
loft('trim',[vent(255,245,2803),vent(246,236,2815)])

def section(h):
    lo,hi = sections[:2]
    assert lo[0] <= h <= hi[0]
    return [a+(b-a)*(h-1360)/840 for a,b in zip(lo,hi)]

def screen(x,h,offset=7):
    return x,section(h)[2]-offset,h

def split(x,h):
    return x,section(h)[3]+7,h

face('glass',front,screen(-885,1415),screen(885,1415),screen(823,2120),screen(-823,2120))
face('trim',rear,split(-11,1360),split(11,1360),split(11,2180),split(-11,2180))

# A recessed grille behind the three bright horizontal bars. The swept W906
# lamp shares the swept-back front corner with the bonnet and front wings.
def nose(key,d,*profile):
    face(key,front,*[(x,d,h) for x,h in profile])

# Width stations at the grille break, forward lamp and fender, then the side.
def row(h,d,f,g,j):
    return [(0,d,h),(555,d,h),(863,f,h),(966,g,h),(996.5,j,h)]

lip = row(320,58,155,284,456)
apron = row(406,0,97,226,398)
bumper = row(743,10,107,236,408)
lamp = row(814,69,166,295,467)
brow = row(1095,147,244,373,545)
cowl = [(0,835,1360),(555,835,1360),(912.5,835,1360),(996.5,919,1360)]
toe = [(0,6935,283),(941.5,6935,283),(996.5,6880,283)]
step = [(0,6961,353),(941.5,6961,353),(996.5,6906,353)]
edge = [(0,6961,585),(941.5,6961,585),(996.5,6906,585)]
rail = [(0,6926,1360),(941.5,6926,1360),(996.5,6871,1360)]

for s in (-1,1):
    direction = (s,0,0)
    def side(key,x,*profile):
        face(key,direction,*[(s*x,d,h) for d,h in profile])
    def pair(key,normal,*points):
        face(key,normal,*[(s*x,d,h) for x,d,h in points])
    def strip(key,normal,a,b):
        for i in range(len(a)-1):
            pair(key,normal,a[i],a[i+1],b[i+1],b[i])

    for a,b in [(lip,apron),(apron,bumper),(bumper,lamp),(lamp,brow)]:
        strip('paint' if a is not apron else 'trim',front,a,b)
    strip('paint',up,brow[:3],cowl[:3])
    pair('paint',up,brow[2],brow[3],cowl[3],cowl[2])
    pair('paint',up,brow[3],brow[4],cowl[3])
    strip('paint',rear,toe,step)
    strip('trim',rear,step,edge)
    strip('paint',rear,edge,rail)

    # Front steering sweep and full-width rear tyres are tested at -40 mm
    # suspension travel. The actual cutouts are open all the way to the liner.
    outline = []
    for station in (1021,5346):
        arch = [(station+i,h) for i,h in
                [(-462,262),(-449,480),(-359,673),(-198,795),(0,838),
                 (198,795),(359,673),(449,480),(462,262)]]
        outline.extend(arch)
        for (d,h),(e,k) in zip(arch,arch[1:]):
            pair('trim',down,(996.5,d,h),(996.5,e,k),(455,e,k),(455,d,h))
        side('trim',455,*arch)
    side('paint',996.5,*[(a[-1][1],a[-1][2]) for a in (lip,apron,bumper,lamp,brow,cowl,rail,edge,step,toe)],
         *reversed(outline))

    # Side protection rub strips stop short of the open wheel wells.
    for d0,d1 in [(1480,4888),(5802,6850)]:
        side('trim',1001,(d0,554),(d1,554),(d1,744),(d0,744))
    side('trim',1001,(2236,295),(2251,295),(2374,1360),(2359,1360))
    side('trim',1004,(1948,1193),(2177,1193),(2187,1242),(1958,1242))
    # One sliding door and utility vent on vehicle left.
    if s == 1:
        side('trim',1005,(2460,1206),(2680,1206),(2680,1254),(2460,1254))
        side('trim',1003,(3830,303),(3844,303),(3844,1358),(3830,1358))
        side('trim',1001,(3888,1200),(5092,1200),(5092,1242),(3888,1242))
        side('metal',1005,(4058,812),(4392,812),(4392,1080),(4058,1080))
        for h in range(857,1060,47):
            side('trim',1009,(4090,h),(4360,h),(4360,h+18),(4090,h+18))

    # Glazing sweeps with the supporting plane. Both rental accommodation
    # windows and the left-side access door are bodybuilder estimates.
    for pane in [
        [(1070,1440),(2124,1594),(2202,2081),(2090,2128),(1740,2103),(1620,2050)],
        [(2550,1470),(3750,1470),(3750,2110),(2550,2110)],
        [(3970,1470),(6520,1470),(6466,2110),(3970,2110)],
    ]:
        face('glass',direction,*[(s*(section(h)[1]+5),d,h) for d,h in pane])
    face('glass',rear,*[split(s*x,h) for x,h in
         [(54,1460),(765,1460),(755,2080),(54,2080)]])
    face('trim',front,*[screen(s*x,h,17) for x,h in
         [(111,1455),(684,1542),(684,1561),(111,1474)]])
    box('trim',s*956,s*1142,1418,1506,1477,1558)
    box('trim',s*1013,s*1215,1300,1463,1451,1788)
    pair('metal',rear,(1033,1467,1474),(1197,1467,1474),(1197,1467,1766),(1033,1467,1766))

    # Continuous lens on the inclined front plane and a second plane around the corner.
    def lens(x,h):
        return x,69+(h-814)*78/281+(x-555)*97/308-7,h
    pair('head',front,*[lens(x,h) for x,h in
         [(555,823),(801,846),(863,884),(863,1095),(777,1084),(586,1040)]])
    pair('head',front,lens(863,884),(955,266,947),(955,311,1095),lens(863,1095))
    pair('tail',rear,(835,6960,678),(928,6960,678),(928,6930,1330),(835,6930,1330))
    pair('tail',rear,(928,6960,678),(999,6892,691),(999,6862,1328),(928,6930,1330))
    for x,d,h in [(780,6953,790),(817,6904,1870)]:
        box('metal',s*(x-18),s*(x+18),d-22,d+16,h,h+65)
    # Twin bonnet vents flanking the wiper pivots.
    pair('trim',up,*[(x,d,1095+(d-147)*265/688+6) for x,d in
         [(329,670),(723,670),(741,760),(329,760)]])

face('trim',down,(-455,136,270),(-455,6890,270),(455,6890,270),(455,136,270))
for a,b in [(456,559),(1483,4884),(5808,6880)]:
    face('trim',down,(-996.5,a,262),(-996.5,b,262),(996.5,b,262),(996.5,a,262))
face('trim',rear,(-11,6965,589),(11,6965,589),(11,6933,1360),(-11,6933,1360))
box('trim',70,322,6936,6961,1043,1097)
box('metal',-697,-256,6940,6961,731,835)
nose('metal',-2,(-220,448),(220,448),(220,555),(-220,555))
for s in (-1,1):
    face('head',front,*[(s*x,((x-555)*97/308),h) for x,h in
        [(652,514),(796,514),(796,584),(652,584)]])

def grille(x,h,offset):
    return x,69+(h-814)*78/281-offset,h
face('trim',front,*[grille(x,h,12) for x,h in
    [(-464,793),(464,793),(539,1095),(-539,1095)]])
for h in (836,936,1036):
    span = 430+(h-836)*.257
    face('metal',front,*[grille(x,y,21) for x,y in
        [(-span,h),(span,h),(span,h+19),(-span,h+19)]])
# Three-point emblem and perimeter. Keep the centre dark behind the spokes.
outer,inner = [[(r*math.sin(i*math.pi/6),949+r*math.cos(i*math.pi/6))
                for i in range(12)] for r in (119,103)]
face('trim',front,*[grille(x,h,29) for x,h in inner])
for i in range(12):
    j = (i+1)%12
    face('metal',front,*[grille(x,h,32) for x,h in (outer[i],outer[j],inner[j],inner[i])])
for i in (0,4,8):
    a = i*math.pi/6
    face('metal',front,grille(*inner[i],36),
         grille(-14*math.cos(a),949+14*math.sin(a),36),
         grille(14*math.cos(a),949-14*math.sin(a),36))

# All materials come from Blender and share one table of game-space vertices.
positions,triangles = {},{}
for key,polygons in parts.items():
    points = {}
    faces = [[points.setdefault(p,len(points)) for p in panel] for panel in polygons]
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata([(x/1000,(s-datum)/1000,h/1000) for x,s,h in points],[],faces)
    mesh.update()
    assert not mesh.validate()
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = (*tones[key],1)
    mat.use_backface_culling = True
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(key,mesh)
    scene.collection.objects.link(obj)
    mesh.calc_loop_triangles()
    triangles[key] = []
    for tri in mesh.loop_triangles:
        assert tri.area > 1e-8, (key,tri.polygon_index)
        for i in tri.vertices:
            p = mesh.vertices[i].co
            point = tuple(round(v*1000,3) for v in (p.x,p.z,-p.y))
            triangles[key].append(positions.setdefault(point,len(positions)))

# Axle, ground and bumper datums for the four orthographic checks.
guides=bpy.data.collections.new('313 CDI long • datums')
scene.collection.children.link(guides)
def marker(name,x,s,h):
    obj=bpy.data.objects.new(name,None)
    obj.location=(x/1000,(s-datum)/1000,h/1000)
    obj.empty_display_size=.085
    guides.objects.link(obj)

for axle,station,track in [('front',1021,1710),('rear',5346,1716)]:
    for direction,offset in [('L',1),('R',-1)]:
        marker(axle+' '+direction,offset*track/2,station,355.95)
marker('nose',0,0,0)
marker('tail',0,6961,0)
quarter=math.pi/2
for name,position,angles,span in [
    ('front',(0,-10,1.4),(quarter,0,0),3.3),
    ('rear',(0,10,1.4),(quarter,0,2*quarter),3.3),
    ('side',(10,.297,1.4),(quarter,0,quarter),7.5),
    ('top',(0,.297,10),(0,0,quarter),7.5)
]:
    camera=bpy.data.cameras.new(name)
    camera.type='ORTHO'
    camera.ortho_scale=span
    obj=bpy.data.objects.new(name,camera)
    obj.location=position
    obj.rotation_euler=angles
    guides.objects.link(obj)
    if name=='side':
        scene.camera=obj
scene.render.resolution_x=scene.render.resolution_y=1440
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'W906.blend'),compress=True)

if '--export' in sys.argv:
    path = root.parents[2]/'src/js/simulation/vehicle-dynamics/w906-mesh.mjs'
    with path.open('w') as file:
        file.write('// Blender export from reference/blueprints/Mercedes-Benz-Sprinter-W906/docs/model.py\n')
        file.write('// Millimetres from axle midpoint, +Y up, +Z forward.\nexport const w906Mesh={\n')
        for key,data in dict(xyz=[c for point in positions for c in point],**triangles).items():
            file.write('  '+key+':[\n')
            for i in range(0,len(data),24):
                file.write('    '+','.join(str(int(v)) if v==int(v) else str(v) for v in data[i:i+24])+',\n')
            file.write('  ],\n')
        file.write('};\n')
print('Triangles', {k:len(v)//3 for k,v in triangles.items()})
