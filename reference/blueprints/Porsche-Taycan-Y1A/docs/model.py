"""Build and export the 2019 Porsche Taycan Turbo S shell.

Run with Blender using `blender -b --python-exit-code 1 -P model.py -- <output>`.
Coordinates are metres in the game convention, with +Z at the nose.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--') + 1]).resolve() if '--' in sys.argv else folder / 'docs'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

# Each projection retains its aspect ratio. The side view is
# anchored to the wheelbase, the other views to body width.
views = [
    ('front', 228, 381, 362 / 1.966, (math.pi / 2, 0, 0), (0, 2.1, 0)),
    ('rear', 228, 338, 360 / 1.966, (math.pi / 2, 0, math.pi), (0, -2.1, 0)),
    ('side', 456, 378, 528 / 2.900, (math.pi / 2, 0, math.pi / 2), (-1.25, 0, 0)),
    ('top', 462, 222, 350 / 1.966, (0, 0, math.pi / 2), (0, 0, -.04)),
]
refs = bpy.data.collections.new('Porsche Taycan Y1A · 2019 Turbo S · four orthographic views')
scene.collection.children.link(refs)
for name, u, v, scale, rotation, location in views:
    image = bpy.data.images.load(str(folder / f'{name}.png'))
    w, h = image.size
    ref = bpy.data.objects.new(name, None)
    refs.objects.link(ref)
    ref.empty_display_type = 'IMAGE'
    ref.data = image
    ref.location = location
    ref.rotation_euler = rotation
    ref.empty_image_offset = (-u / w, v / h - 1)
    ref.empty_display_size = max(w, h) / scale
    ref.empty_image_depth = 'BACK'
    ref.empty_image_side = 'FRONT'
    ref.show_empty_image_perspective = False
    ref.show_empty_image_only_axis_aligned = True
    ref.hide_render = ref.hide_select = True
    ref.color[3] = .58

# Dimensions in mm, right half only. Weld shared boundaries before mirroring.
vertices, faces, groups, ids = [], [], [], {}
def vertex(p):
    if p not in ids:
        ids[p] = len(vertices)
        vertices.append(tuple(v / 1000 for v in p))
    return ids[p]

def panel(tag, *points):
    for side in (1, -1):
        loop = [vertex((side*x, y, z)) for x, y, z in points]
        for i in range(1, len(loop)-1):
            faces.append((loop[0], loop[i], loop[i+1]))
            groups.append(tag)

def strip(tag, a, b):
    assert len(a) == len(b)
    for i in range(1, len(a)):
        panel(tag, a[i-1], a[i], b[i], b[i-1])

# Wheel tubs extend inboard of the steered tyre at full lock. Their vertical
# ends meet the floor and the sill at the very same vertices.
arch = [(-420,155),(-420,390),(-364,590),(-210,735),(0,793),
        (210,735),(364,590),(420,390),(420,155)]
shoulder = []
for axle in (-1450,1450):
    rear = axle < 0
    widths = [949,964,981,983,982,976,970] if rear else [970,974,978,979,977,968,947]
    heights = [916,943,971,985,989,974,956] if rear else [923,921,912,892,870,829,799]
    lip = [(w,y,axle+d) for (d,y),w in zip(arch,[widths[0]-32,*widths,widths[-1]-32])]
    # Keep all nine visible lip samples. The concealed inboard wall only
    # needs the two returns and a raised crown to clear the steered tyre.
    inner = [(455,y,axle+d) for d,y in
             [(-420,155),(-420,739),(0,848),(420,739),(420,155)]]
    panel('trim',*inner)
    for arc,wall in [(lip,inner),(lip[::-1],inner[::-1])]:
        panel('trim',wall[1],wall[0],*arc[:3])
        panel('trim',wall[1],arc[2],arc[3])
        panel('trim',wall[2],wall[1],arc[3],arc[4])
    ridge = [(w-22,h,p[2]) for w,h,p in zip(widths,heights,lip[1:-1])]
    strip('paint',lip[1:-1],ridge)
    if rear:
        back = lip[:2]+ridge[:1]
        sill = [lip[-1],lip[-2],ridge[-1]]
    else:
        front = [lip[-1],lip[-2],ridge[-1]]
        other = lip[:2]+ridge[:1]
        mid = [(891,155,0),(948,390,0),(938,923,0)]
        for a,b in [(sill,mid),(mid,other)]:
            strip('paint',a,b)
        panel('trim',mid[0],other[0],(455,155,1030),(455,155,-1030),sill[0])
        shoulder.append(mid[-1])
    shoulder.extend(ridge)
panel('trim',(0,155,-1870),(455,155,-1870),(455,155,-1030),
      (455,155,1030),(455,155,1870),(0,155,1870))

# Belt, screen corners and roof rail. The rear quarter tapers to a point.
belt = [(626,1003,-1870),(708,1009,-1430),(811,986,-900),
        (835,949,-265),(831,926,360),(807,914,837)]
def join(a,b,tag):
    # Connect two independently sampled longitudinal curves.
    i = j = 0
    while i+1<len(a) or j+1<len(b):
        if j+1==len(b) or (i+1<len(a) and a[i+1][2]<=b[j+1][2]):
            panel(tag,a[i],b[j],a[i+1])
            i += 1
        else:
            panel(tag,a[i],b[j],b[j+1])
            j += 1
join(shoulder,belt,'paint')
rail = [(587,1230,-1240),(607,1301,-864),(625,1341,-393),
        (632,1336,-45),(640,1273,309)]
crown = [(0,1262,-1220),(0,1340,-864),(0,1378,-393),
         (0,1365,-45),(0,1302,427)]
strip('roof',rail[:-1],crown[:-1])
header = (491,1299,370)
cowl = (522,932,986)
panel('roof',rail[-2],rail[-1],header)
panel('roof',crown[-2],rail[-2],header,crown[-1])
# The backlight is inset on all sides. Its lower corners sit forward of
# the centre, leaving a painted return to the haunches and deck.
rear_base, front_base = (0,981,-2040),(0,942,1050)
glass_top = [(0,1255,-1314),(529,1235,-1330)]
glass_bottom = [(0,1054,-1838),(468,1058,-1779)]
strip('paint',[rear_base,belt[0]],glass_bottom)
strip('glass',glass_bottom,glass_top)
strip('roof',glass_top,[crown[0],rail[0]])
panel('paint',belt[0],rail[0],glass_top[1],glass_bottom[1])
strip('glass',[front_base,cowl,belt[-1]],[crown[-1],header,rail[-1]])

lower = [(724,1037,-1330),(802,1000,-900),(821,966,-265),
         (817,943,360),(794,934,741)]
upper = [(715,1082,-1299),(685,1187,-1044),(669,1252,-795),
         (655,1294,-390),(653,1284,-60),(675,1234,181),(750,1098,476)]
join(belt,lower,'frame')
join(rail,upper,'frame')
for i in (0,-1):
    panel('frame',belt[i],rail[i],upper[i],lower[i])
join(lower,upper,'glass')

# Bonnet and rear deck terminate in transverse sections. Lamps replace faces
# in the surrounding panels, sharing their vertices and swept corners.
back += [belt[0],rear_base]
front += [belt[-1],front_base]
# The lower corner of the headlight also starts the vertical air curtain.
# Keep the outer wing higher than the centre of the bonnet.
for end,rows in [
    (front,[
        [(896,153,2020),(932,364,2008),(920,778,1910),(676,752,1940),(0,773,1850)],
        [(845,167,2144),(892,332,2125),(901,640,2035),(454,607,2260),(0,582,2355)],
        [(754,180,2231),(689,288,2302),(754,566,2286),(424,551,2411),(0,545,2455)]]),
    (back,[
        [(870,220,-2070),(918,386,-2015),(884,864,-1915),(627,950,-2110),(0,956,-2130)],
        [(796,253,-2202),(819,426,-2218),(834,865,-2140),(610,901,-2290),(0,906,-2350)],
        [(744,273,-2254),(602,500,-2405),(762,808,-2252),(598,851,-2312),(0,858,-2376)]])]:
    nose = end is front
    floor = [(0,155,end[0][2]),(455,155,end[0][2]),end[0]]
    corner = (858,815,-2070)
    cheek = (775,708,-2252)
    diffuser_corner = (690,393,-2332)
    for i,row in enumerate(rows):
        for j in range(4):
            a,b,c,d = end[j],end[j+1],row[j+1],row[j]
            if nose and i==0 and j==3:
                panel('paint',d,a,cowl,b,c)
            elif not nose and i==1 and j==1:
                panel('paint',corner,b,a,d)
            elif not nose and i==2 and j==1:
                panel('tail',b,c,corner)
                panel('tail',rows[0][2],b,corner)
                # Keep the break below the light on the bumper corner.
                panel('paint',cheek,c,corner,a,d)
            elif not nose and i==2 and j==0:
                panel('paint',a,b,diffuser_corner,d)
                panel('paint',b,c,diffuser_corner)
            elif nose and i==1 and j==2:
                # Six points follow the swept inner tip and flatter outer rim.
                lamp = [(893,760,1974),(802,770,1990),(646,730,2098),
                        (482,628,2255),(810,644,2106),d]
                panel('head',*lamp)
                panel('paint',a,b,lamp[1],lamp[0])
                panel('paint',b,c,lamp[3],lamp[2],lamp[1])
                panel('paint',c,lamp[4],lamp[3])
                panel('paint',d,a,lamp[0])
            elif nose and i==2 and j==1:
                duct = [(866,376,2152),b,lamp[4],(809,370,2204)]
                panel('paint',a,b,duct[0])
                panel('paint',d,a,duct[0],duct[3])
                turn = (776,462,2249)
                panel('paint',turn,d,duct[3],duct[2],c)
                panel('grille',*duct)
            elif nose and i==2 and j==2:
                panel('paint',lamp[4],b,c,d)
            else:
                panel('tail' if not nose and i==2 and j>=2 else 'paint',a,b,c,d)
        centre_z = (2437 if nose else -2410) if i==2 else row[0][2]
        bottom = (0,row[0][1],centre_z)
        if i==2:
            lip_mid = (529,178,2358) if nose else (473,282,-2366)
            panel('trim',lip_mid,bottom,*floor,row[0])
        else:
            panel('trim',row[0],bottom,*floor)
        floor = [bottom,row[0]]
        end = row
    # Short transverse bands wrap around the corners. Use the same bends
    # for the intake rim and painted skin so no diagonal crosses a crease.
    base = [floor[0],lip_mid,end[0]]
    if nose:
        opening = [(0,357,2444),(505,348,2389),end[1]]
        brow = [(0,461,2463),(453,466,2415),(704,459,2316)]
        strip('grille',base,opening)
        strip('paint',opening,brow)
        strip('paint',brow,end[4:1:-1])
        panel('paint',brow[-1],end[1],turn,end[2])
    else:
        opening = [(0,533,-2500),(469,527,-2450),end[1]]
        waist = [(0,733,-2437),(432,728,-2395),(637,721,-2331)]
        panel('trim',base[0],base[1],opening[1],opening[0])
        panel('trim',base[1],base[2],diffuser_corner,opening[2],opening[1])
        strip('paint',opening,waist)
        panel('paint',waist[2],end[1],cheek)
        panel('paint',waist[2],cheek,end[2])
        panel('paint',waist[2],end[2],end[3])
        panel('paint',waist[1],waist[2],end[3],end[4])
        panel('paint',waist[0],waist[1],end[4])

# Compact mirror shell with a recessed root and a rear-facing lens.
root = [(803,895,616),(803,898,693),(803,931,688),(803,927,618)]
rim = [(907,952,526),(893,945,678),(893,1035,653),(893,1030,510)]
tip = [(1056,935,504),(1070,960,622),(1051,1029,606),(1040,1021,500)]
strip('housing',root+[root[0]],rim+[rim[0]])
strip('housing',rim,tip)
panel('housing',*root)
panel('housing',*tip)
panel('mirror',rim[0],rim[3],tip[3],tip[0])

materials = {
    'paint': (0.28, 0.36, 0.42, 1), 'roof': (0.24, 0.31, 0.37, 1),
    'frame': (0.23, 0.30, 0.35, 1), 'glass': (0.10, 0.17, 0.23, .42),
    'head': (0.92, 0.95, 1.0, 1), 'tail': (0.86, 0.03, 0.06, 1),
    'housing': (0.28, 0.36, 0.42, 1), 'mirror': (0.52, 0.62, 0.68, 1),
    'grille': (0.025, 0.035, 0.045, 1), 'trim': (0.06, 0.075, 0.09, 1),
}
mesh = bpy.data.meshes.new('Taycan Y1A Turbo S · low-poly body')
mesh.from_pydata(vertices, [], faces)
bm = bmesh.new()
bm.from_mesh(mesh)
assert all(e.is_manifold for e in bm.edges)
assert all(f.calc_area()>1e-8 for f in bm.faces)
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
tree = BVHTree.FromBMesh(bm)
for i,j in tree.overlap(tree):
    if i >= j or set(faces[i]).intersection(faces[j]):
        continue
    # Only the short mirror mounts enter the shoulder and window surround.
    assert 'housing' in (groups[i],groups[j]) and {groups[i],groups[j]} & {'paint','frame'}, (i,j)
bm.to_mesh(mesh)
bm.free()
mesh.update()
for tag, rgba in materials.items():
    mat = bpy.data.materials.new(tag)
    mat.diffuse_color = rgba
    mesh.materials.append(mat)
for poly, tag in zip(mesh.polygons, groups):
    poly.material_index = list(materials).index(tag)
    poly.use_smooth = tag == 'glass'
obj = bpy.data.objects.new('Taycan Y1A • 2019 Turbo S', mesh)
scene.collection.objects.link(obj)
obj['wheelbase_mm'] = 2900
obj['length_mm'] = 4963
obj['width_mm'] = 1966
obj['height_mm'] = 1378
obj['triangles'] = len(mesh.polygons)

# Export the exact triangulated faces and material buckets consumed by the game.
coords = {}
indices = {tag: [] for tag in materials}
for poly, tag in zip(mesh.polygons, groups):
    for vi in poly.vertices:
        co = tuple(round(v*1000) for v in mesh.vertices[vi].co)
        indices[tag].append(coords.setdefault(co, len(coords)))
assert 450 <= len(mesh.polygons) <= 550, len(mesh.polygons)
body_coords = [p for poly, tag in zip(mesh.polygons, groups) if tag in ('paint', 'roof', 'frame', 'glass') for vi in poly.vertices for p in [tuple(mesh.vertices[vi].co)]]
assert max(abs(p[0]) for p in body_coords) <= .983001
assert abs(max(p[1] for p in body_coords) - 1.378) < .002
assert max(p[2] for p in coords) == 2463
assert min(p[2] for p in coords) == -2500

def js_array(values, stride):
    rows = []
    for start in range(0, len(values), stride):
        rows.append(','.join(str(int(x)) if float(x).is_integer() else str(x) for x in values[start:start+stride]))
    return '[\n    ' + ',\n    '.join(rows) + '\n  ]'

source = ['// Blender 生成。取点脚本与四视线稿见 reference/blueprints/Porsche-Taycan-Y1A/docs/.',
          '// 游戏局部坐标，单位 mm。车头 +Z，轮轴位于 Z = ±1450。',
          'export const taycanMesh={',
          '  xyz:' + js_array([v for p in coords for v in p], 12) + ',']
for tag, values in indices.items():
    if values:
        source.append(f'  {tag}:' + js_array(values, 24) + ',')
source[-1] = source[-1].rstrip(',')
source.append('};')
for name, points in [('Roofline',belt[-1:]+rail[::-1]+belt[:-1]),('SideGlass',lower[-1:]+upper[::-1]+lower[:-1])]:
    profile = [[z/1000,y/1000] for _,y,z in points]
    source.append(f'export const taycan{name}={json.dumps(profile)};')
(out / 'taycan-mesh.mjs').write_text('\n'.join(source) + '\n')
(out / 'mesh-stats.json').write_text(json.dumps({
    'triangles': len(mesh.polygons),
    'groups': {tag: len(values) // 3 for tag, values in indices.items() if values},
    'vertices': len(coords),
}, indent=2) + '\n')
# Blender is Z-up. Rotate the object only, retaining game-local mesh axes.
obj.rotation_euler.x = math.pi / 2
for ref in refs.objects:
    ref.data.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'Taycan.blend'), relative_remap=False)
print('Taycan faces', len(mesh.polygons), 'groups', {k: len(v)//3 for k, v in indices.items() if v})
