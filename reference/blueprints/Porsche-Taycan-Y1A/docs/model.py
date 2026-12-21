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

# Calibration keeps all four drawing axes at one scale. The side view is
# anchored to the wheelbase, the other views to body width.
views = [
    ('front', 228, 381, 362 / 1.966, (math.pi / 2, 0, 0), (0, 2.1, 0)),
    ('rear', 228, 338, 360 / 1.966, (math.pi / 2, 0, math.pi), (0, -2.1, 0)),
    ('side', 457, 377, 528 / 2.900, (math.pi / 2, 0, math.pi / 2), (-1.25, 0, 0)),
    ('top', 457, 222, 350 / 1.966, (0, 0, math.pi / 2), (0, 0, -.04)),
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
    widths = [950,970,980,983,974,950,942] if rear else [938,947,963,975,967,950,930]
    heights = [940,967,981,984,967,945,928] if rear else [900,902,899,875,848,824,800]
    lip = [(w,y,axle+d) for (d,y),w in zip(arch,[widths[0]-32,*widths,widths[-1]-32])]
    inner = [(455,y,z) for _,y,z in lip]
    strip('trim', lip, inner)
    for a,b in zip(inner[1:-1],inner[2:]):
        panel('trim',inner[0],a,b)
    ridge = [(w-22,h,p[2]) for w,h,p in zip(widths,heights,lip[1:-1])]
    strip('paint',lip[1:-1],ridge)
    if rear:
        back = lip[:2]+ridge[:1]
        sill = [lip[-1],lip[-2],ridge[-1]]
    else:
        front = [lip[-1],lip[-2],ridge[-1]]
        other = lip[:2]+ridge[:1]
        mid = [(868,155,0),(912,390,0),(929,908,0)]
        for a,b in [(sill,mid),(mid,other)]:
            strip('paint',a,b)
        panel('trim',mid[0],other[0],(455,155,1030),(455,155,-1030),sill[0])
        shoulder.append(mid[-1])
    shoulder.extend(ridge)
for z,t in zip([-1870,-1030,1030],[-1030,1030,1870]):
    panel('trim',(0,155,z),(455,155,z),(455,155,t),(0,155,t))

# Belt, screen corners and roof rail. The rear quarter tapers to a point.
belt = [(620,987,-1870),(713,1007,-1430),(797,974,-900),
        (852,937,-265),(847,915,360),(793,907,880)]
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
rail = [(575,1232,-1260),(601,1310,-864),(610,1351,-393),
        (598,1340,-45),(591,1294,235)]
crown = [(0,1260,-1220),(0,1340,-864),(0,1378,-393),
         (0,1365,-45),(0,1321,345)]
strip('roof',rail,crown)
rear_base, front_base = (0,1015,-1970),(0,940,1170)
for i,base in [(0,rear_base),(-1,front_base)]:
    panel('glass',belt[i],rail[i],crown[i],base)

lower = [(721,1030,-1320),(779,1000,-900),(832,965,-265),
         (827,944,360),(806,940,760)]
upper = [(718,1073,-1270),(678,1167,-1070),(650,1240,-795),
         (643,1290,-390),(637,1285,-60),(656,1245,181),(728,1110,442)]
join(belt,lower,'frame')
join(rail,upper,'frame')
for i in (0,-1):
    panel('frame',belt[i],rail[i],upper[i],lower[i])
join(lower,upper,'glass')

# Bonnet and rear deck terminate in transverse sections. Lamps replace faces
# in the surrounding panels, sharing their vertices and swept corners.
back += [belt[0],rear_base]
front += [belt[-1],front_base]
def inset(quad, uv):
    # Interpolate inside the swept panel so the lamp and air curtain
    # remain on opposite sides of their common bumper crease.
    def sample(u,v):
        weights = [(1-u)*(1-v),u*(1-v),u*v,(1-u)*v]
        return tuple(round(sum(w*x for w,x in zip(weights,axis))) for axis in zip(*quad))
    return [sample(u,v) for u,v in uv]

for end,rows,lights in [
    (front,[
        [(835,160,2110),(877,373,2110),(887,785,1985),(610,759,2010),(0,827,2110)],
        [(743,169,2320),(798,348,2290),(867,606,2140),(500,619,2300),(0,617,2380)],
        [(693,185,2385),(689,325,2380),(647,551,2368),(440,582,2410),(0,587,2463)]],
        {(1,2):'head',(2,1):'grille'}),
    (back,[
        [(837,173,-2160),(901,395,-2140),(903,879,-1960),(631,937,-2130),(0,949,-2130)],
        [(739,200,-2365),(820,443,-2360),(872,862,-2170),(625,910,-2330),(0,919,-2350)],
        [(510,218,-2455),(579,490,-2470),(801,806,-2340),(591,841,-2370),(0,856,-2390)]],
        {(2,2):'tail',(2,3):'tail'})]:
    floor = [(0,155,end[0][2]),(455,155,end[0][2]),end[0]]
    for i,row in enumerate(rows):
        for j in range(4):
            quad = [end[j],end[j+1],row[j+1],row[j]]
            tag = lights.get((i,j),'paint')
            if row[0][2]<0 and i==1 and j==1:
                corner = (876,813,-2170)
                panel('paint',corner,end[2],end[1],row[1])
            elif row[0][2]<0 and i==2 and j==1:
                # Continue the light bar around the rear quarter.
                tip = rows[0][2]
                panel('tail',end[2],row[2],corner)
                panel('tail',tip,end[2],corner)
                panel('paint',corner,row[2],row[1],end[1])
            elif tag == 'grille':
                # Narrow air curtain runs down from the outer headlamp corner.
                duct = inset(quad,[(.10,.09),(.98,.05),(.95,.25),(.10,.23)])
                strip('paint',quad+[quad[0]],duct+[duct[0]])
                panel(tag,*duct)
            elif tag == 'head':
                lamp = inset(quad,[(.05,.13),(.68,.23),(.91,.96),(.04,.96)])
                strip('paint',quad+[quad[0]],lamp+[lamp[0]])
                panel(tag,*lamp)
            else:
                panel(tag,*quad)
        panel('trim',row[0],(0,row[0][1],row[0][2]),*floor)
        floor = [(0,row[0][1],row[0][2]),row[0]]
        end = row
    nose = end[0][2]>0
    centre = (0,333,2450) if nose else (0,490,-2500)
    panel('grille' if nose else 'trim',floor[0],end[0],end[1],centre)
    panel('paint',centre,end[1],end[2],end[3],end[4])

# Compact mirror shell with a recessed root and a rear-facing lens.
root = [(810,903,636),(810,906,713),(810,933,708),(810,928,638)]
rim = [(901,958,588),(901,966,706),(901,1046,671),(901,1050,582)]
tip = [(1062,980,573),(1070,989,661),(1051,1038,643),(1040,1048,569)]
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
