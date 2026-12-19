"""Blender -b -t 1 --python-exit-code 1 -P model.py -- OUTPUT
XA40 GX. Dimensions in mm (lateral, up, forward), origin between axles.
"""

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

folder = Path(__file__).resolve().parents[1]
if "--" not in sys.argv or len(sys.argv) <= sys.argv.index("--") + 1:
    raise SystemExit("Pass -- OUTPUT after the script name")
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
refs = bpy.data.collections.new("RAV4 GX")
scene.collection.children.link(refs)
q = math.pi / 2
views = [
    ("front", 144, 222, 251 / 1.845, (q, 0, 0), (0, 2.6, 0)),
    ("rear", 144, 244, 251 / 1.845, (q, 0, 2 * q), (0, -2.6, 0)),
    ("side", 308.5, 222, 343 / 2.66, (q, 0, q), (-1.2, 0, 0)),
    ("top", 2260 * 611 / 4605, 140, 611 / 4.605, (0, 0, q), (0, 0, -0.04)),
]
for name, u, v, scale, angles, location in views:
    pic = bpy.data.images.load(str(folder / (name + ".png")))
    w, h = pic.size
    ref = bpy.data.objects.new(name, None)
    refs.objects.link(ref)
    ref.empty_display_type = "IMAGE"
    ref.data = pic
    ref.location = location
    ref.rotation_euler = angles
    ref.empty_image_offset = (-u / w, v / h - 1)
    ref.empty_display_size = max(w, h) / scale
    ref.empty_image_depth = "BACK"
    ref.empty_image_side = "FRONT"
    ref.show_empty_image_perspective = False
    ref.show_empty_image_only_axis_aligned = True
    ref.hide_render = ref.hide_select = True
    ref.color[3] = 0.62
    ref.use_empty_image_alpha = True


bm = bmesh.new()
vertices = {}
colors = {
    "paint": "537aae",
    "frame": "537aae",
    "roof": "537aae",
    "glass": "314656",
    "trim": "22252a",
    "grille": "14171a",
    "accent": "28292a",
    "head": "ffffff",
    "tail": "ce1822",
    "housing": "537aae",
    "mirror": "778998",
}
parts = list(colors)


def face(part, *points):
    for sign in (1, -1):
        loop = []
        for x, y, z in points:
            key = tuple(round(v, 4) for v in (sign * x, -z, y))
            if key not in vertices:
                vertices[key] = bm.verts.new(Vector(key) / 1000)
            loop.append(vertices[key])
        f = bm.faces.new(loop)
        f.material_index = parts.index(part)


def strip(part, a, b):
    assert len(a) == len(b)
    for i in range(1, len(a)):
        face(part, a[i - 1], a[i], b[i], b[i - 1])


def polygon(part, points, axes=(2, 1)):
    uv = [Vector((p[axes[0]], p[axes[1]], 0)) for p in points]
    tris = tessellate_polygon([uv])
    assert len(tris) == len(uv) - 2, (len(tris), points)
    for tri in tris:
        face(part, *(points[i] for i in tri))


# The rising waist and kicked-up quarter glass share a single pillar plane.
def side(y, z):
    return (834 - .36 * (y - 1040), y, z)


frame = [
    side(1000, 1100), side(1450, 385), side(1568, 145), side(1635, -601), side(1585, -1665), side(1210, -1590),
]
window = [
    side(1050, 913), side(1396, 375), side(1511, 125), side(1580, -588), side(1523, -1510), side(1484, -1550),
    side(1320, -1440), side(1260, -1335),
]
strip("frame", frame[:5], window[:5])
face("frame", frame[4], window[4], window[5])
polygon("frame", [frame[4], frame[-1], window[7], window[6], window[5]])
face("frame", frame[-1], window[7], window[0], frame[0])
polygon("glass", window)

# Swept screens. Only glass is smoothed in the assembled game mesh.
cowl = [(0, 1110, 1165), (482, 1100, 1122), (720, 1085, 1020)]
header = [(0, 1514, 461), (421, 1506, 437), (563, 1490, 397)]
strip("glass", cowl, header)
face("paint", frame[0], cowl[-1], header[-1])
face("paint", frame[0], header[-1], frame[1])
crown = [(0, 1610, 132), (447, 1601, 124), frame[2]]
strip("roof", header, crown)
face("roof", header[-1], frame[1], frame[2])
for edge, h, z in zip(frame[3:], [1685, 1625], [-601, -1665]):
    row = [(0, h, z), (455, h - 7, z), edge]
    strip("roof", crown, row)
    crown = row

# Short integral spoiler above the rear screen, with a visible underside.
tip = [(0, 1566, -1945), (558, 1559, -1918)]
lip = [(0, 1530, -1945), (558, 1523, -1918)]
back_top = [(0, 1504, -1872), (537, 1495, -1845.172)]
strip("roof", crown[:2], tip)
face("roof", crown[1], frame[-2], tip[1])
strip("roof", tip, lip)
strip("trim", lip, back_top)
face("roof", frame[-2], tip[1], lip[1], back_top[1])
back_low = [(0, 1206, -2125), (605, 1206, -2075)]
strip("glass", back_top, back_low)
pillar = (698, 1248, -1950)
face("paint", back_top[-1], frame[-2], pillar)
face("paint", frame[-2], frame[-1], pillar)
face("paint", pillar, back_low[-1], back_top[-1])


# Both black arch lips are inset slightly from the painted flare. The
# flares return to a common door plane above the sill.
def door(y, z):
    return (922.5 + .05 * (y - 1175), y, z)


def arch(axle):
    opening = [(425, 302), (413, 548), (290, 738), (114, 813)]
    if axle < 0:
        opening = [(415, 308), (401, 556), (281, 752), (111, 826)]
    offsets = [(-z, y) for z, y in opening] + opening[::-1]
    rim = [(910, y, axle + z) for z, y in offsets]
    wing = [door(y + 48, axle + round(z * 1.11)) for z, y in offsets]
    return rim, wing


rear_arch, rear_wing = arch(-1330)
front_arch, front_wing = arch(1330)
step = [(885, 285, -874), (885, 266, 864)]
face("trim", rear_arch[-1], rear_wing[-1], step[0])
face("trim", front_arch[0], front_wing[0], step[1])
face("trim", rear_wing[-1], *step, front_wing[0])


# The end of the shoulder is also the front edge of the rear lamp seat.
def rear(x, y):
    depth = 2240 - .115 * (x - 280) - .19 * (y - 970)
    depth -= 2.515 * max(0, x - 733)
    return x, y, -depth


rb = [rear(x, 957) for x in (274, 733, door(957, 0)[0])]
rt = [rear(x, y) for x, y in [(274, 1168), (733, 1180), (922.5, 1175)]]
upper_rear = rt[-1]


# Intersect the shoulder plane through the two window feet and lamp
# with the inclined door skin at the front wheel.
def shoulder_height(z):
    a = Vector(frame[0])
    n = (Vector(frame[-1]) - a).cross(Vector(upper_rear) - a)
    level = Vector(door(0, z))
    return (a - level).dot(n) / (Vector(door(1000, z)) - level).dot(n) * 1000


upper_front = door(shoulder_height(1522), 1522)
polygon("paint", rear_wing[2:] + front_wing[:-2] + [upper_front, upper_rear])
face("paint", frame[0], frame[-1], upper_rear, upper_front)


# Split the lens and its painted surround at exactly the same sweep
# changes. Each row lists the bottom and top edges from centre to flank.
def lamp(part, planes, lower, upper):
    for i, (left, right) in enumerate(zip(planes, planes[1:])):
        a, b = left
        c, d = right
        lo, hi = lower[i], upper[i]
        polygon(part, lo + hi[::-1], (0, 1))
        if i == 0:
            border = [a, c] + lo[::-1] + hi + [d, b]
        elif i == len(planes) - 2:
            border = [a, c, d, b] + hi + lo[::-1]
        else:
            polygon("paint", [a, c] + lo[::-1], (0, 1))
            border = [b, d] + hi[::-1]
        polygon("paint", border, (0, 1))


# Fold the headlamp surround just once. The outboard plane continues
# through the shoulder and the top of the arch to the bumper corner.
def front(x, y):
    return x, y, 2195 - .38 * (x - 350) - .32 * (y - 805)


joint = front(655, 762)
normal = (Vector(upper_front) - Vector(joint)).cross(Vector(front_wing[-3]) - Vector(joint))
sweep, rake = normal.x / normal.z, normal.y / normal.z


def flank(x, y):
    return x, y, joint[2] - sweep * (x - joint[0]) - rake * (y - joint[1])


def fold(y):
    return front(joint[0] - (y - joint[1]) * (rake - .32) / (sweep - .38), y)


# Continue the lamp plane to the arch. The next facet meets the
# black wheel lip below it, without a separate bevel on the bumper.
front_wing[-2] = flank(*front_wing[-2][:2])
fb = [front(355, 678), fold(678), front_wing[-2]]
ft = [front(355, 888), fold(920), flank(852, 975)]
brow = fold(898)
lamp("head", list(zip(fb, ft)), [
    [front(357, 819), front(481, 805), front(572, 738), joint],
    [joint, flank(752, 804), flank(842, 945)],
], [
    [front(357, 848), brow],
    [brow, flank(840, 965)],
])
face("paint", ft[-1], fb[-1], front_wing[-3], upper_front)
face("paint", ft[-1], upper_front, frame[0])
face("paint", ft[-1], frame[0], cowl[-1])
bonnet = [(0, 885, 2205), *ft]
mid = [(0, 1016, 1780), (488, 1015, 1700), ft[-1]]
strip("paint", mid, cowl)
strip("paint", bonnet[:2], mid[:2])
face("paint", mid[1], ft[0], ft[1])
face("paint", mid[1], ft[1], ft[2])
nose = (0, 678, 2260)
face("paint", nose, fb[0], ft[0], bonnet[0])
# Intake with a raked lower lip, separate from the upper grille.
waist_f = [nose, fb[0], fb[1]]
foot_f = [(x, 312, z - 62) for x, y, z in waist_f]
corner = (Vector(front_wing[-2]) - Vector(fb[1])).cross(Vector(foot_f[-1]) - Vector(fb[1]))


def bumper(x, y):
    return fb[1][2] - (corner.x * (x - fb[1][0]) + corner.y * (y - fb[1][1])) / corner.z


front_wing[-1] = (873, 350, bumper(873, 350))
strip("trim", front_arch, front_wing)
strip("trim", rear_arch, rear_wing)
strip("paint", waist_f, foot_f)
face("paint", fb[1], front_wing[-2], front_wing[-1], foot_f[-1])
foot_f.append(front_wing[-1])


# The outer tail sweeps forwards above the rear tyre. A short inboard
# blade tapers into the hatch just under the rear window.
lamp("tail", list(zip(rb, rt)), [
    [rear(324, 1063), rear(476, 1063), rear(636, 1004), rear(733, 1004)],
    [rear(733, 1004), rear(801, 1012), rear(837, 1101), rear(915, 1127)],
], [
    [rear(339, 1106), rear(733, 1164)],
    [rear(733, 1164), rear(914, 1172)],
])
face("paint", frame[-1], rt[2], rt[1], pillar)
face("paint", pillar, rt[1], back_low[1])
face("paint", back_low[1], rt[1], rt[0])
hatch_high = [(0, 1168, -2226), rt[0]]
strip("paint", back_low, hatch_high)
hatch_mid = [(0, 957, -2267), rb[0]]
strip("paint", hatch_high, hatch_mid)
hatch_low = [(0, 691, -2228), (700, 691, -2154)]
face("paint", hatch_mid[0], rb[0], hatch_low[0])
face("paint", hatch_low[0], rb[0], rb[1], hatch_low[1])
waist_r = [(0, 616, -2345), (715, 616, -2266), (833, 616, -2140), (892, 616, -1960)]
strip("paint", hatch_low, waist_r[:2])
face("paint", hatch_low[-1], rb[1], waist_r[2], waist_r[1])
face("paint", rb[1], rb[2], waist_r[3], waist_r[2])
crease = [(x, 507, z + 7) for x, y, z in waist_r]
foot_r = [(0, 362, -2250), (707, 362, -2171), (817, 352, -2060), (874, 337, -1897)]
strip("paint", waist_r, crease)
strip("trim", crease, foot_r)
face("paint", upper_rear, rb[2], rear_wing[2])
face("paint", rear_wing[2], rb[2], waist_r[-1], rear_wing[1])
face("paint", rear_wing[1], waist_r[-1], crease[-1], rear_wing[0])
face("trim", rear_wing[0], crease[-1], foot_r[-1], rear_arch[0])


# Continuous inner arch liners and flat floor. The four tyres can rotate
# through the suspension travel without moving their centres.
outline = rear_arch + front_arch
inside = []
for rim in (rear_arch, front_arch):
    z0, z1 = rim[0][2], rim[-1][2]
    inner = [(400, 264, z0 - 43), (400, 880, z0 - 43), (400, 880, z1 + 43), (400, 264, z1 + 43)]
    if inside:
        face("trim", rear_arch[-1], step[0], inside[-1])
        face("trim", front_arch[0], step[1], inner[0])
        face("trim", step[0], step[1], inner[0], inside[-1])
    inside.extend(inner)
    for j, (a, b) in enumerate(((0, 2), (2, 5), (5, 7))):
        mid = (a + b) // 2
        for k in range(a, b):
            face("trim", rim[k], rim[k + 1], inner[j + (k >= mid)])
        face("trim", rim[mid], inner[j], inner[j + 1])
face("trim", *inside[:4])
face("trim", *inside[4:])
floor = [inside[j] for j in (0, 3, 4, 7)]
polygon("trim", floor + [(0, 264, floor[-1][2]), (0, 264, floor[0][2])], (0, 2))
for j, row in [(0, foot_r), (-1, foot_f)]:
    polygon("trim", row + [outline[j], inside[j], (0, 264, floor[j][2])], (0, 2))


# Mirror housings meet the shoulder ahead of the door glass.
mirror = [(829, 1065, 631), (1020, 1081, 631), (1036, 1203, 631), (869, 1217, 631)]
mount = (817, 1032, 777)
cap = (1008, 1156, 774)
face("mirror", *mirror)
face("housing", mirror[0], mirror[1], cap, mount)
face("housing", mirror[1], mirror[2], cap)
face("housing", mirror[2], mirror[3], mount, cap)
face("housing", mirror[3], mirror[0], mount)


# Grille, lower intake and plate sit on the corresponding bumper planes.
def insert(part, points, z):
    face(part, *[(x, y, z(x, y)) for x, y in points])


def intake(x, y):
    a, b = waist_f[:2] if x <= fb[0][0] else waist_f[1:]
    return a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]) + (y - 678) * 62 / 366 + 5


insert("grille", [(0, 330), (355, 330), (355, 642), (0, 642)], intake)
insert("grille", [(355, 330), (655, 330), (446, 642), (355, 642)], intake)
insert("grille", [(fb[1][0], 538), (798, 581), (798, 393)], lambda x, y: bumper(x, y) + 5)
insert("grille", [(0, 753), (125, 753), (184, 807), (355, 820), (355, 847), (0, 843)],
       lambda x, y: 2265 - .29 * (y - 678) - .087 * x)
insert("accent", [(0, 829), (187, 829), (187, 943), (0, 943)],
       lambda x, y: -2276 + .075 * x + .14662 * (957 - y))


bmesh.ops.triangulate(bm, faces=list(bm.faces))
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
for f in bm.faces:
    if parts[f.material_index] in ("accent", "grille"):
        if f.normal.y * f.calc_center_median().y < 0:
            f.normal_flip()
    else:
        assert all(e.is_manifold for e in f.edges), [tuple(v.co) for v in f.verts]
    assert f.calc_area() > 1e-9, [tuple(v.co) for v in f.verts]
    if parts[f.material_index] == "paint":
        centre = f.calc_center_median()
        assert centre.x * f.normal.x > -.01, (centre, f.normal)
mesh = bpy.data.meshes.new("XA40")
bm.to_mesh(mesh)
obj = bpy.data.objects.new("RAV4 GX 2.5 AWD", mesh)
scene.collection.objects.link(obj)
for name, hexcolor in colors.items():
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [float(v / 255) ** 2.2 for v in bytes.fromhex(hexcolor)] + [1]
    mesh.materials.append(mat)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.shading.color_type = "MATERIAL"
        view.region_3d.view_location = (0, 0, 0.94)
        view.region_3d.view_distance = 6.6
        view.region_3d.view_rotation = Vector((-5, 6, -2)).to_track_quat("-Z", "Y")
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out / "RAV4.blend"), compress=True)
data = {"xyz": []}
for v in mesh.vertices:
    x, z, y = v.co
    data["xyz"].extend(round(1000 * t, 3) for t in (x, y, -z))
for f in mesh.polygons:
    data.setdefault(parts[f.material_index], []).extend(f.vertices)
print(len(mesh.polygons), "triangles")
bm.free()


# Export the cabin outlines used for area and hood-camera checks from the
# same source points, so later shape changes cannot leave stale metadata.
def side_profile(points):
    return json.dumps([[z / 1000, y / 1000] for x, y, z in points], separators=(",", ":"))


def rows(values, width):
    def number(v):
        return str(int(v)) if v == int(v) else str(v)

    return ",\n".join(
        "    " + ",".join(map(number, values[i : i + width])) for i in range(0, len(values), width)
    )


with (out / "rav4-mesh.mjs").open("w", encoding="utf-8") as file:
    print("// Blender · reference/blueprints/Toyota-RAV4-2016/docs/model.py", file=file)
    print("// Local millimetres, X across, Y up, Z forwards. Axles at ±1330 mm.", file=file)
    print("export const rav4Mesh={", file=file)
    for key, values in data.items():
        print("  " + key + ":[", file=file)
        print(rows(values, 15 if key == "xyz" else 27), file=file)
        print("  ],", file=file)
    print("};", file=file)
    print("export const rav4Roofline=" + side_profile(frame) + ";", file=file)
    print("export const rav4SideGlass=" + side_profile(window) + ";", file=file)
