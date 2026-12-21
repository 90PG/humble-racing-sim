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
from mathutils import Vector

folder = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--') + 1]).resolve() if '--' in sys.argv else folder / 'docs'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

# Calibration keeps all four drawing axes at one scale. The side view is
# anchored to the 4963 mm body length, then checked against axle centres.
views = [
    ('front', 254, 376, 362 / 1.966, (math.pi / 2, 0, 0), (0, 2.1, 0)),
    ('rear', 254, 345, 360 / 1.966, (math.pi / 2, 0, math.pi), (0, -2.1, 0)),
    ('side', 18, 377, 883 / 4.963, (math.pi / 2, 0, math.pi / 2), (-1.25, 0, 0)),
    ('top', 18, 291, 883 / 4.963, (0, 0, math.pi / 2), (0, 0, -.04)),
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

# Side and plan stations traced from the supplied linework. Axle centres are
# z=+1.450 and -1.450 m. The shoulder width is 0.983 m before mirrors.
# Each row is z, shoulder half-width, shoulder height, upper half-width,
# and upper height. The upper rail follows hood/deck height outside the cabin.
stations = [
    (-2.500, .705, .720, .440, .535), (-2.380, .770, .785, .490, .560),
    (-2.170, .850, .840, .545, .620), (-1.950, .930, .880, .600, .690),
    (-1.700, .970, .895, .625, .780), (-1.450, .983, .905, .640, .845),
    (-1.100, .970, .910, .630, .850), (-.550, .945, .920, .610, .850),
    (-.050, .925, .920, .600, .850), (.450, .920, .915, .600, .850),
    (.850, .945, .925, .620, .870), (1.150, .970, .940, .640, .900),
    (1.450, .983, .950, .650, .925), (1.700, .970, .915, .635, .850),
    (1.950, .925, .860, .595, .740), (2.170, .855, .770, .540, .640),
    (2.350, .785, .655, .480, .555), (2.463, .705, .535, .420, .475),
]

def interpolate(z, column):
    if z <= stations[0][0]:
        return stations[0][column]
    if z >= stations[-1][0]:
        return stations[-1][column]
    for a, b in zip(stations, stations[1:]):
        if a[0] <= z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return a[column] * (1 - t) + b[column] * t
    raise AssertionError(z)

def arch_height(z, axle):
    radius = .412
    d = z - axle
    return .205 + math.sqrt(max(0, radius * radius - d * d)) if abs(d) < radius else .205

# Extra stations trace both wheel openings. The wheel wells remain open to the
# tyre envelope and the side panels stay flat between their traced creases.
z_stations = {row[0] for row in stations}
for axle in (-1.450, 1.450):
    # Blueprint arch edge, quarter points, and crown. The axle station already
    # supplies the crown, keeping the complete body close to the 500-face budget.
    for offset in (-.412, -.206, .206, .412):
        z_stations.add(round(axle + offset, 6))
z_stations = sorted(z_stations)

vertices = []
faces = []
groups = []
def add_triangle(group, a, b, c):
    faces.append((a, b, c))
    groups.append(group)

def add_polygon(group, points):
    if len(points) < 3:
        return
    base = len(vertices)
    vertices.extend(tuple(round(x, 6) for x in p) for p in points)
    for i in range(1, len(points) - 1):
        add_triangle(group, base, base + i, base + i + 1)

def symmetric_polygon(group, points):
    add_polygon(group, points)
    add_polygon(group, [(-x, y, z) for x, y, z in reversed(points)])

def interp_station(z):
    return tuple(interpolate(z, i) for i in range(1, 5))

# Ten vertices around each body section. The lower side edge rises over each
# tyre, making the arch opening part of the body silhouette instead of a decal.
rings = []
for z in z_stations:
    width, shoulder_y, top_width, top_y = interp_station(z)
    wheel_y = max(arch_height(z, -1.450), arch_height(z, 1.450))
    low_y = max(.205, wheel_y)
    low_width = min(width * .94, max(.58, width - .075))
    ring = [
        (0, .205, z), (low_width, low_y, z), (width, shoulder_y, z),
        (top_width, top_y, z), (0, top_y, z), (-top_width, top_y, z),
        (-width, shoulder_y, z), (-low_width, low_y, z),
    ]
    rings.append(ring)

body_group = 'paint'
for ri, (a, b) in enumerate(zip(rings, rings[1:])):
    for j in range(len(a)):
        k = (j + 1) % len(a)
        add_triangle(body_group, len(vertices), len(vertices) + 1, len(vertices) + 2)
        vertices.extend((a[j], a[k], b[k]))
        add_triangle(body_group, len(vertices), len(vertices) + 1, len(vertices) + 2)
        vertices.extend((a[j], b[k], b[j]))
for ring, reverse in ((rings[0], True), (rings[-1], False)):
    center = (0, .205, ring[0][2])
    ordered = ring[1:]
    if reverse:
        ordered = list(reversed(ordered))
    for a, b in zip(ordered, ordered[1:] + ordered[:1]):
        add_polygon(body_group, [center, a, b])

# Front and rear fascia faces are planar patches. The light faces share the
# corresponding body envelope and stay one continuous colour per lamp.
for side in (-1, 1):
    x = side
    add_polygon('head', [(.47*x, .675, 2.402), (.79*x, .700, 2.315),
                         (.88*x, .780, 2.120), (.57*x, .765, 2.210)])
    add_polygon('tail', [(.10*x, .765, -2.476), (.75*x, .765, -2.438),
                         (.79*x, .805, -2.385), (.08*x, .805, -2.426)])

# One continuous side window on each side, with a clear perimeter and no B-pillar
# stripe. The upper edge follows the greenhouse while the lower edge follows the
# beltline. Small outer trim strips are separated as flat paint/frame facets.
window_profile = [
    (.77, .965), (.53, 1.155), (.20, 1.335), (-.48, 1.350),
    (-1.00, 1.305), (-1.43, 1.120), (-1.72, .930),
]
def cabin_x(z, y):
    shoulder = interpolate(z, 1)
    roof_t = max(0, min(1, (y - .88) / .498))
    return shoulder * (1 - roof_t) + .585 * roof_t

for side in (-1, 1):
    points = [(side * cabin_x(z, y), y, z) for z, y in window_profile]
    add_polygon('glass', points)
    # A-pillar and C-pillar are broad planar strips. The glass itself stays whole.
    front_top = (side * .585, 1.366, .105)
    rear_top = (side * .585, 1.315, -1.000)
    front_base = (side * .755, .905, .820)
    rear_base = (side * .740, .905, -1.890)
    add_polygon('frame', [front_base, points[0], points[1], front_top])
    add_polygon('frame', [rear_top, points[4], points[5], rear_base])
    add_polygon('frame', [points[-1], rear_base, front_base, points[0]])

# The low roof is a set of planar cross sections with the four-view width and
# crown. Its longitudinal stations follow the side blueprint's sloping screens.
roof_stations = [(.105, 1.366, .585), (-.20, 1.378, .600),
                 (-.58, 1.378, .598), (-.95, 1.350, .580), (-1.22, 1.280, .545)]
for (za, ya, wa), (zb, yb, wb) in zip(roof_stations, roof_stations[1:]):
    add_polygon('roof', [(-wa, ya, za), (0, ya, za), (0, yb, zb), (-wb, yb, zb)])
    add_polygon('roof', [(0, ya, za), (wa, ya, za), (wb, yb, zb), (0, yb, zb)])

# Front and rear glass each use a single flat pane with their own outline.
add_polygon('glass', [(-.69, .985, 1.02), (.69, .985, 1.02),
                      (.585, 1.366, .105), (-.585, 1.366, .105)])
add_polygon('glass', [(-.64, .930, -2.020), (.64, .930, -2.020),
                      (.585, 1.315, -1.000), (-.585, 1.315, -1.000)])

# Mirrors are light low-poly housings, positioned outside the glass frame.
for side in (-1, 1):
    housing = [(side*.86, 1.015, .69), (side*1.025, 1.050, .64),
               (side*1.025, 1.110, .57), (side*.90, 1.105, .55)]
    add_polygon('housing', housing)
    add_polygon('mirror', [(side*1.026, 1.056, .63), (side*1.026, 1.102, .58),
                           (side*1.027, 1.093, .565), (side*1.027, 1.050, .61)])

# Keep a narrow dark front intake and a full-width rear diffuser, both flat.
add_polygon('grille', [(-.42, .285, 2.445), (.42, .285, 2.445),
                       (.47, .390, 2.383), (-.47, .390, 2.383)])
add_polygon('trim', [(-.56, .245, -2.400), (.56, .245, -2.400),
                     (.64, .315, -2.362), (-.64, .315, -2.362)])

materials = {
    'paint': (0.28, 0.36, 0.42, 1), 'roof': (0.24, 0.31, 0.37, 1),
    'frame': (0.23, 0.30, 0.35, 1), 'glass': (0.10, 0.17, 0.23, .42),
    'head': (0.92, 0.95, 1.0, 1), 'tail': (0.86, 0.03, 0.06, 1),
    'housing': (0.28, 0.36, 0.42, 1), 'mirror': (0.52, 0.62, 0.68, 1),
    'grille': (0.025, 0.035, 0.045, 1), 'trim': (0.06, 0.075, 0.09, 1),
}
mesh = bpy.data.meshes.new('Taycan Y1A Turbo S · low-poly body')
mesh.from_pydata(vertices, [], faces)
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
        co = tuple(round(v, 6) for v in mesh.vertices[vi].co)
        indices[tag].append(coords.setdefault(co, len(coords)))
assert 450 <= len(mesh.polygons) <= 550, len(mesh.polygons)
body_coords = [p for poly, tag in zip(mesh.polygons, groups) if tag in ('paint', 'roof', 'frame', 'glass') for vi in poly.vertices for p in [tuple(mesh.vertices[vi].co)]]
assert max(abs(p[0]) for p in body_coords) <= .983001
assert abs(max(p[1] for p in body_coords) - 1.378) < .002
assert abs(max(p[2] for p in coords) - 2.463) < .002
assert abs(min(p[2] for p in coords) + 2.500) < .002

def js_array(values, stride):
    rows = []
    for start in range(0, len(values), stride):
        rows.append(','.join(str(int(x)) if float(x).is_integer() else str(x) for x in values[start:start+stride]))
    return '[\n    ' + ',\n    '.join(rows) + '\n  ]'

source = ['// Blender 生成。取点脚本与四视线稿见 reference/blueprints/Porsche-Taycan-Y1A/docs/.',
          '// 游戏局部坐标，单位 m。车头 +Z，轮轴位于 Z = ±1.450。',
          'export const taycanMesh={',
          '  xyz:' + js_array([v for p in coords for v in p], 12) + ',']
for tag, values in indices.items():
    if values:
        source.append(f'  {tag}:' + js_array(values, 24) + ',')
source[-1] = source[-1].rstrip(',')
source.append('};')
(out / 'taycan-mesh.mjs').write_text('\n'.join(source) + '\n')
(out / 'mesh-stats.json').write_text(json.dumps({
    'triangles': len(mesh.polygons),
    'groups': {tag: len(values) // 3 for tag, values in indices.items() if values},
    'vertices': len(coords),
}, indent=2) + '\n')
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'Taycan.blend'), relative_remap=False)
print('Taycan faces', len(mesh.polygons), 'groups', {k: len(v)//3 for k, v in indices.items() if v})
