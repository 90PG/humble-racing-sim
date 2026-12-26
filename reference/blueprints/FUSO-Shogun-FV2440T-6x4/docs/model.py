"""Rebuild the shared NZ Shogun cab. Run with Blender --background --factory-startup --python.
Pass -- --export after checking the standalone scene to write the in-game mesh.
"""
from pathlib import Path
from math import pi
import sys
import bpy
from mathutils import Vector

base = Path(__file__).resolve().parents[1]
scene = bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0
scene.unit_settings.system = 'METRIC'

# Coordinates below are (across to passenger side, aft of front bumper, above road) in mm.
# Each face points outwards. Large panels stay flat, including the two screen pillars.
colours = dict(paint=(.78,.83,.87), roof=(.78,.83,.87), trim=(.021,.029,.041),
               glass=(.046,.098,.149), metal=(.57,.62,.68), head=(1,1,1))
faces = {key: [] for key in colours}
front, up, right = (0,-1,0), (0,0,1), (1,0,0)

def face(key, direction, *points):
    # Newell normal over the full ring: bevelled corners can make the first
    # three vertices turn against the winding of a concave outline.
    normal = Vector((0,0,0))
    for i,a in enumerate(points):
        b = points[(i+1)%len(points)]
        normal += Vector((a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])) * .5
    assert abs(normal.dot(Vector(direction))) > 1e-6, points
    if normal.dot(Vector(direction)) < 0:
        points = points[::-1]
    faces[key].append(points)

def box(key, x0, x1, d0, d1, h0, h1):
    lo = [(x0,d0,h0),(x1,d0,h0),(x1,d1,h0),(x0,d1,h0)]
    hi = [(x,d,h1) for x,d,_ in lo]
    face(key, (0,0,-1), *lo)
    face(key, up, *hi)
    for i, direction in enumerate([front,right,(0,1,0),(-1,0,0)]):
        j = (i+1)%4
        sign = 1 if x0 < x1 or i%2 == 0 else -1
        face(key, tuple(sign*n for n in direction), lo[i],lo[j],hi[j],hi[i])

# The roof and intake are 205 mm apart in the low roof drawing, 225 mm on the Hi Top.
# The dimensioned cab length ends at the 763 mm rear projection behind the front axle.
def ring(h, d, flat, w, shoulder, back):
    side = [(flat,d,h),(w-44,d+76,h),(w,shoulder,h),(w,back-70,h),(w-93,back,h)]
    return side + [(-x,y,z) for x,y,z in side[::-1]]

def band(key, low, high, edges=range(10)):
    for i in edges:
        j = (i+1)%10
        a,b = low[i],low[j]
        face(key, (b[1]-a[1],a[0]-b[0],0), a,b,high[j],high[i])

# Shaped bumper ends and cutaway steps are ahead of the steering envelope.
lip = ring(380,26,1000,1200,273,315+70)
base_line = ring(435,0,1000,1215,273,315+70)
bumper = ring(970,18,1000,1215,273,315+70)
grille = ring(1060,23,1000,1215,273,315+70)
waist = ring(1400,28,1000,1215,273,2020)
sill = ring(1930,72,1090,1215,273,2020)
rail = ring(2810,250,1090,1215,380,1990)
band('trim',lip,base_line)
band('paint',base_line,bumper)
band('paint',bumper,grille)
band('paint',grille,waist,[0,1,7,8,9])
band('paint',waist,sill)
band('paint',sill,rail,range(9))
face('glass',front,sill[9],sill[0],rail[0],rail[9])
face('paint',(0,1,0),waist[4],waist[5],(-1122,2020,1150),(1122,2020,1150))
face('trim',(0,0,-1),*lip)
# Keep a narrow floor over the frame, open on the outboard sides for steering lock.
box('trim',-478,478,320,2020,732,1170)

roof_edge = ring(2925,302,1010,1170,432,1950)
roof_top = ring(2970,405,946,1070,517,1830)
band('roof',rail,roof_edge)
band('roof',roof_edge,roof_top)
face('roof',up,*roof_top)
box('trim',-802,-427,1950,2120,1430,2820)
# Tall intake snorkel follows the rear of the roof on the driver's side.
box('trim',-815,-405,1820,2120,2820,3175)

# Three swept wipers and one continuous windscreen, with slim rubber borders.
def screen(h):
    return 72+(h-1930)*178/880
for x in [-1010,-370,270]:
    face('trim',front,(x,screen(1960)-8,1960),(x+549,screen(2024)-8,2024),
         (x+549,screen(2046)-8,2046),(x,screen(1982)-8,1982))
for h in (1930,2784):
    face('trim',front,(-1090,screen(h)-5,h),(1090,screen(h)-5,h),
         (1090,screen(h+26)-5,h+26),(-1090,screen(h+26)-5,h+26))

# FV84HT2FBA service panel and grille. The FUSO lettering uses unlit metal strips.
def fascia(key, depth, *profile):
    face(key,front,*[(x,depth,h) for x,h in profile])
def strip(key,depth,x0,x1,h0,h1):
    fascia(key,depth,(x0,h0),(x1,h0),(x1,h1),(x0,h1))
fascia('trim',18,(-1000,1410),(1000,1410),(1000,1140),(727,1095),(-727,1095),(-1000,1140))
fascia('trim',13,(-990,1125),(990,1125),(696,936),(-696,936))
strip('metal',8,-727,727,1073,1090)
strip('trim',5,-792,792,576,741)
for x in [-320,0,320]:
    strip('metal',2,x-11,x+11,577,738)
# The individual strokes fill a continuous letter silhouette when reduced.
for i,letter in enumerate(('F','U','S','O')):
    left = -426+i*239
    for y in dict(F=[2,4],U=[0],S=[0,2,4],O=[0,4])[letter]:
        strip('metal',6,left,left+139,1201+y*27,1228+y*27)
    for x,y0,y1 in dict(F=[(0,0,2),(0,3,4)],U=[(0,1,5),(1,1,5)],
                        S=[(0,3,4),(1,1,2)],O=[(0,1,4),(1,1,4)])[letter]:
        a = left+110*x
        strip('metal',6,a,a+29,1201+y0*27,1201+y1*27)
fascia('metal',26,(0,1575),(26,1531),(0,1487),(-26,1531))

for s in [-1,1]:
    def side(key,x,*profile):
        face(key,(s,0,0),*[(s*x,d,h) for d,h in profile])
    def panel(key,depth,*profile):
        fascia(key,depth,*[(s*x,h) for x,h in profile])

    # Wheel-arch lip flares to the full 2490 mm. The tread face is ahead of the tyre.
    well = [(762,494),(820,804),(966,1026),(1130,1115),(1365,1155),(1960,1155)]
    flange = [(684,505),(744,835),(908,1088),(1096,1192),(1365,1237),(1960,1237)]
    for i,(a,b) in enumerate(zip(well,well[1:])):
        c,d = flange[i:i+2]
        side('paint',1245,a,b,d,c)
        face('trim',(0,0,-1),(s*1245,*a),(s*1245,*b),(s*478,*b),(s*478,*a))
        face('paint',up,(s*1245,*c),(s*1245,*d),(s*1190,*d),(s*1190,*c))
    side('paint',1215,(273,1060),(315,1060),(315,433),(684,433),*flange,
         (1950,1400),(273,1400))
    side('trim',1220,(346,477),(669,477),(720,729),(346,729))
    side('trim',1220,(346,817),(731,817),(808,999),(346,999))
    for h,d in [(438,664),(768,719)]:
        box('metal',s*960,s*1243,321,d,h,h+34)
    # Close the steps and the cab rear corners.
    face('paint',(0,1,0),(s*1215,1950,1400),(s*1122,2020,1400),
         (s*1122,2020,1150),(s*1215,1950,1150))
    face('paint',(0,0,-1),(s*478,384,433),(s*1215,315,433),
         (s*1215,684,433),(s*478,684,433))

    # One-piece door pane. Smoked quarter light and LH transom follow the NZ spec.
    side('trim',1218,(328,1940),(1288,2136),(1311,2793),(458,2793))
    side('glass',1223,(360,1984),(1250,2174),(1271,2756),(489,2756))
    side('trim',1219,(1442,2240),(1712,2304),(1754,2345),(1742,2737),
         (1702,2777),(1442,2777),(1405,2739),(1405,2280))
    if s == 1:
        side('trim',1219,(368,1518),(774,1543),(1236,1698),(1258,1995),
             (1213,2038),(373,1862),(347,1817),(347,1562))
    side('trim',1223,(278,1386),(1362,1478),(1362,1490),(278,1398))
    side('trim',1223,(1357,1478),(1369,1479),(1369,2794),(1357,2794))
    side('trim',1226,(1116,1775),(1305,1800),(1305,1877),(1116,1852))
    side('metal',1229,(1140,1807),(1283,1827),(1283,1855),(1140,1834))

    # Swept lamp and corner wrap share an edge at the bumper break.
    panel('head',4,(712,582),(982,582),(1000,601),(1000,897),
          (813,858),(732,801),(660,707))
    face('head',front,(s*1000,4,601),(s*1161,68,756),(s*1161,68,914),(s*1000,4,897))
    for h in [1150,1257,1364]:
        face('trim',front,(s*1000,14,h),(s*1165,83,h+24),
             (s*1165,83,h+86),(s*1000,14,h+62))
    panel('metal',24,(0,1485),(53,1485),(80,1441),(26,1441))

    # The top drawing shows 2.84 m overall across the two stacked mirrors.
    box('trim',s*1194,s*1365,464,503,2730,2768)
    box('trim',s*1328,s*1365,464,503,1897,2748)
    box('trim',s*1194,s*1365,464,503,1897,1935)
    for h,height in [(1988,153),(2164,458)]:
        box('trim',s*1258,s*1420,404,554,h,h+height)
        face('metal',(0,1,0),(s*1274,557,h+15),(s*1404,557,h+15),
             (s*1404,557,h+height-15),(s*1274,557,h+height-15))

# Triangulate the actual Blender mesh, retaining per-face normals in the renderer.
verts = {}
parts = {}
for key,polys in faces.items():
    points = {}
    indices = [[points.setdefault(p,len(points)) for p in poly] for poly in polys]
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata([Vector(p)/1000 for p in points], [], indices)
    assert not mesh.validate(), key
    obj = bpy.data.objects.new('Shogun '+key,mesh)
    scene.collection.objects.link(obj)
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = (*colours[key],1)
    mat.roughness = .25 if key in ('glass','metal') else .6
    mat.metallic = .53 if key in ('glass','metal') else .12
    mat.use_backface_culling = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Metallic'].default_value = mat.metallic
    shader.inputs['Roughness'].default_value = mat.roughness
    mesh.materials.append(mat)
    mesh.calc_loop_triangles()
    parts[key] = []
    for tri in mesh.loop_triangles:
        assert tri.area > 1e-8, (key, tri.polygon_index)
        for idx in tri.vertices:
            x,d,h = mesh.vertices[idx].co
            point = tuple(round(v*1000) for v in (x,h,-d))
            parts[key].append(verts.setdefault(point,len(verts)))

# Source sheets are both 1:50, rendered at five pixels per PDF point.
ppm = 5*72*1000/(25.4*50)
for key,x0,y0 in [('side',479,1340),('top',264,666)]:
    sheet = bpy.data.images.load(str(base/(key+'.png')))
    width,height = sheet.size
    a,b = (width/2-x0)/ppm,(y0-height/2)/ppm
    ref = bpy.data.objects.new('NZ drawing '+key,None)
    scene.collection.objects.link(ref)
    ref.empty_display_type = 'IMAGE'
    ref.data = sheet
    ref.empty_display_size = width/ppm
    ref.location = (-2,a,b) if key=='side' else (-b,a,-.1)
    ref.rotation_euler = (pi/2,0,pi/2) if key=='side' else (0,0,pi/2)
    ref.empty_image_depth = 'BACK'
    ref.show_empty_image_only_axis_aligned = True
    ref.show_empty_image_perspective = False
    ref.color[3] = .52

bpy.ops.object.camera_add(location=(4.5,-6.7,3.6))
scene.camera = cam = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 4.45
cam.rotation_euler = (Vector((0,1,1.76))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.engine = 'CYCLES'
scene.cycles.samples = 5
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 820
scene.render.resolution_percentage = 100
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.31,.35,.4,1)
for location,energy,size in [((3,-6,6),650,4),((-5,-2,4),550,3),((3,5,6),618,3)]:
    bpy.ops.object.light_add(type='AREA',location=location)
    lamp = bpy.context.object
    lamp.data.energy = energy
    lamp.data.shape = 'DISK'
    lamp.data.size = size
    lamp.rotation_euler = (Vector((0,1,1.6))-lamp.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath = '//../checks/model-cab.png'
bpy.ops.wm.save_as_mainfile(filepath=str(base/'docs'/'FV2440T.blend'),compress=True,relative_remap=True)
bpy.ops.render.render(write_still=True)
if '--export' in sys.argv:
    out = base.parents[2]/'src/js/simulation/vehicle-dynamics/shogun-cab.mjs'
    with out.open('w') as f:
        f.write('// Generated by reference/blueprints/FUSO-Shogun-FV2440T-6x4/docs/model.py\n')
        f.write('// Millimetres from front bumper. +Y up, +Z forward.\nexport const shogunCab={\n')
        for key,values in dict(xyz=[c for p in verts for c in p],**parts).items():
            f.write('  '+key+':[\n')
            for i in range(0,len(values),24):
                f.write('    '+','.join(map(str,values[i:i+24]))+',\n')
            f.write('  ],\n')
        f.write('};\n')
    print(out, len(verts), 'vertices,',sum(len(v)//3 for v in parts.values()),'triangles')
