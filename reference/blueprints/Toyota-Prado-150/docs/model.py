"""Blender -b -t 1 --python-exit-code 1 -P model.py -- OUTPUT
J150 TZ. Dimensions in mm (lateral, up, forward), origin between axles.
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
refs = bpy.data.collections.new("Prado LWB")
scene.collection.children.link(refs)
q = math.pi / 2
views = [
    ("front", 515, 774, 795 / 1.89, (q, 0, 0), (0, 2.6, 0)),
    ("rear", 430, 774, 780 / 1.89, (q, 0, 2 * q), (0, -2.6, 0)),
    ("side", 900, 756, 1098 / 2.79, (q, 0, q), (-1.2, 0, 0)),
    ("top", 8 + 2290 * 816 / 4760, 203, 816 / 4.76, (0, 0, q), (0, 0, -0.04)),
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


# A closed half-shell from the wheel lips up. Only the markings, grille bars,
# lower air intake and garnishes are independent of the painted surface.
bm = bmesh.new()
vertices = {}
colors = {
    "paint": "ddd2b8",
    "frame": "ddd2b8",
    "roof": "ddd2b8",
    "glass": "314656",
    "trim": "22252a",
    "grille": "14171a",
    "accent": "28292a",
    "head": "ffffff",
    "tail": "ce1822",
    "housing": "ddd2b8",
    "mirror": "778998",
    "metal": "939ea5",
    "chrome": "edf1f5",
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


# The outer D-pillar shares a plane with the trailing edge of the side glass
# and the lamp shoulder. Keep the bend toward the hatch off the side panel.
frame = [
    (846, 1167, 922),
    (685, 1664, 281),
    (642, 1754, 35),
    (622, 1797, -455),
    (622, 1796, -1815),
    (667.477, 1740, -1970),
    (825.786, 1290, -1935),
]
window = [
    (839, 1198, 821),
    (694, 1614, 278),
    (663, 1700, 30),
    (648, 1743, -470),
    (648, 1743, -1705),
    (671, 1685, -1800),
    (712, 1595, -1860),
    (795, 1312, -1586),
]
strip("frame", frame[:6], window[:6])
face("frame", frame[5], window[5], window[6])
face("frame", frame[5], window[6], window[7], frame[6])
face("frame", frame[6], window[7], window[0], frame[0])
polygon("glass", window)

# The screen reaches further forward along the centerline. Headers have a
# separate edge so the roof reflection breaks at the crown, not the glass.
cowl = [(0, 1260, 1090), (747, 1258, 925)]
header = [(0, 1693, 370), (578, 1680, 300)]
strip("glass", cowl, header)
face("paint", cowl[-1], header[-1], frame[1], frame[0])
crown = [(0, 1788, 146), frame[2]]
strip("roof", header, crown)
face("roof", header[-1], frame[1], frame[2])
roof = [(0, 1850, -448), (501, 1850, -448), frame[3]]
end = [(0, 1849, -1860), (501, 1849, -1860), frame[4]]
strip("roof", crown, roof[:2])
face("roof", crown[-1], roof[1], roof[2])
strip("roof", roof, end)
rear_top = [(0, 1730, -2160), (579, 1710, -2094)]


# Integral short spoiler. The upper and lower surfaces join the roof and rear header.
tip = [(0, 1796, -2225), (562.971, 1771, -2198)]
edge = [(0, 1750, -2225), (562.971, 1725, -2198)]
face("roof", end[0], end[1], tip[1], tip[0])
face("roof", end[1], frame[4], tip[1])
strip("roof", tip, edge)
strip("roof", edge, rear_top)
# Intersection of the roof return and the two planes above the rear lamp.
pillar_crease = (652.325, 1715.911, -2049.277)
face("roof", frame[4], frame[5], pillar_crease, rear_top[-1])
face("roof", frame[4], rear_top[-1], edge[-1], tip[-1])


# Rear lights and windscreen share this boundary. The lower wing wraps
# forward at the bottom of the lamp, above a separate bumper corner.
def rear_seam(y):
    return 790 - (y - 1040) / 8, y


def rear(x, y):
    seam, _ = rear_seam(y)
    depth = 2360 - 0.55 * (x - 670) - 0.31 * (y - 1040) - 1.53 * max(0, x - seam)
    return (x, y, -depth)


rear_lower = [(0, 1300, -2372), rear(662, 1300)]
rear_upper = [(0, 1460, -2294), rear(632, 1460)]
strip("glass", rear_lower, rear_upper)
strip("glass", rear_upper, rear_top)


# Wide, low haunches. An inner guard returns to the floor for steering lock.
# The lips are wider than the doors. The side section leans in at the sill.
def door(y, z):
    return (863 + 0.065 * (y - 420), y, z)


def arch(axle):
    opening = (
        [(439, 370), (426, 601), (299, 828), (135, 897)]
        if axle < 0
        else [(460, 360), (446, 575), (318, 799), (130, 870)]
    )
    offsets = [(-z, y) for z, y in opening] + opening[::-1]
    rim = [(945, y, axle + z) for z, y in offsets]
    wing = [door(round(393 + (y - 348) * 1.135), axle + round(z * 1.17)) for z, y in offsets]
    if axle > 0:
        # Continue the front corner out to the wheel lip without a reverse fold.
        rim[-1] = (945, 409, axle + opening[0][0])
        wing[-2] = (904.224, 666.904, 1923.646)
    # End taper follows the arch down to the rocker instead of a second vertical lip.
    wing[0], wing[-1] = rim[0], rim[-1]
    face("paint", rim[0], rim[1], wing[1])
    strip("paint", rim[1:-1], wing[1:-1])
    face("paint", rim[-1], rim[-2], wing[-2])
    return rim, wing


rear_arch, rear_wing = arch(-1395)
front_arch, front_wing = arch(1395)
skirt = [door(452, -866), door(439, 845)]
# The running board is the sill's outer return. Connect both ends to the
# wheel openings so that daylight cannot pass between step and rocker.
step = [(943, 309, -897), (943, 309, 893)]
face("trim", rear_arch[-1], *skirt, front_arch[0])
face("trim", rear_arch[-1], *step, front_arch[0])
upper_rear = door(1125, -1920)
# The shoulder continues from the A-pillar foot to the lamp. Its forward
# corner lies on the same plane as the side of the lamp and the wheel lip.
upper_front = door(1032.6684, 1657.3496)
face("paint", rear_arch[-1], rear_wing[-2], skirt[0])
face("paint", front_arch[0], front_wing[1], skirt[1])
polygon("paint", rear_wing[2:-1] + skirt + front_wing[1:-2] + [upper_front, upper_rear])


# A planar patch at each change in sweep. The painted polygons and the lens
# share the same boundary, including the diagonal transition into the fender.
def lens(part, project, bottom, top, inner, outer, lo, hi):
    lower = [project(*p) for p in lo]
    upper = [project(*p) for p in hi]
    polygon(part, lower + upper[::-1], (0, 1))
    a, b = bottom
    c, d = top
    if inner is not None:
        polygon("paint", [a, b] + lower[::-1] + upper + [d, c] + inner, (0, 1))
    else:
        polygon("paint", [a, b] + outer + [d, c] + upper + lower[::-1], (0, 1))


rb = [rear(681, 992), rear(*rear_seam(992)), rear(915, 992)]
rt = [rear_upper[-1], rear(*rear_seam(1460)), rear(790.406, 1420)]
shoulder = rear(859, 1220)
lens(
    "tail",
    rear,
    rb[:2],
    rt[:2],
    [rear_lower[-1]],
    [],
    [(703, 1081), rear_seam(1079)],
    [(668, 1419), rear_seam(1420)],
)
lens(
    "tail",
    rear,
    rb[1:],
    rt[1:],
    None,
    [shoulder],
    [rear_seam(1079), (895, 1069), (859, 1161), (803, 1229)],
    [rear_seam(1420), (779, 1421), (796, 1392)],
)
# Carry the corner of the lens up to the roof. The former crosswise split
# left an upward-facing triangular patch immediately above the lamp.
face("paint", rear_top[-1], pillar_crease, rt[1], rt[0])
face("paint", pillar_crease, frame[5], rt[2], rt[1])
face("paint", frame[5], frame[6], rt[2])
face("paint", rt[2], frame[6], shoulder)
face("paint", frame[6], shoulder, rb[2], upper_rear)
face("paint", frame[6], frame[0], upper_rear)
face("paint", upper_rear, frame[0], upper_front)

# The hatch folds below the plate, with a separate sill and lower
# return on the bumper. Heights follow the horizontal bars on the TZ hatch.
hatch_mid = [(0, 992, -2420), rb[0]]
hatch_low = [(0, 731, -2407), (708, 731, -2350)]
hatch_edge = [(0, 653, -2378), (710, 653, -2323)]
strip("paint", rear_lower, hatch_mid)
strip("paint", hatch_mid, hatch_low)
strip("paint", hatch_low, hatch_edge)
rear_step = [(0, 602, -2470), (713, 602, -2434)]
strip("trim", hatch_edge, rear_step)
waist_r = [*rear_step, (836, 637, -2305), (920, 645, -2180)]
foot_r = [(0, 459, -2404), (705, 459, -2368), (817, 467, -2273), (888, 442, -2142)]
strip("paint", waist_r, foot_r)

face("paint", rb[0], rb[1], waist_r[2], hatch_low[-1])
face("paint", rb[1], rb[2], waist_r[3], waist_r[2])
face("paint", hatch_low[-1], hatch_edge[-1], waist_r[2])
face("paint", hatch_edge[-1], waist_r[1], waist_r[2])

polygon("paint", [rb[2], waist_r[3], foot_r[3], rear_arch[0], rear_wing[1], upper_rear])
face("paint", rear_wing[1], rear_wing[2], upper_rear)


# Each headlamp folds into the front wing. The two planes intersect on a
# sloping edge that the painted surfaces above and below the lens also use.
front_sweep, front_rake = 0.28, 0.12


def front(x, y):
    return (x, y, 2244 - front_sweep * (x - 420) - front_rake * (y - 690))


lamp_base = front(706, 884.159)
wing_corner = front_wing[-3]
# Fit the side of the lens to the plane shared by the arch and bumper.
# z = z0 - lamp_sweep * (x - x0) - lamp_rake * (y - y0)
lamp_normal = (Vector(wing_corner) - Vector(lamp_base)).cross(Vector(upper_front) - Vector(lamp_base))
lamp_sweep = lamp_normal.x / lamp_normal.z
lamp_rake = lamp_normal.y / lamp_normal.z


def flank(x, y):
    return (x, y, lamp_base[2] - lamp_sweep * (x - lamp_base[0]) - lamp_rake * (y - lamp_base[1]))


def lamp_seam(y):
    return lamp_base[0] - (lamp_rake - front_rake) * (y - lamp_base[1]) / (lamp_sweep - front_sweep)


lamp_lower = (lamp_seam(912), 912)
lamp_upper = (lamp_seam(1051), 1051)
fb = [front(410, 680), lamp_base, wing_corner]
ft = [front(574, 1100), front(lamp_seam(1100), 1100)]
fa = flank(837.8054, 1161)

lens(
    "head",
    front,
    fb[:2],
    ft,
    [],
    [],
    [(444, 744), (496, 753), (599, 883), lamp_lower],
    [(552, 1020), lamp_upper],
)
lens(
    "head",
    flank,
    fb[1:],
    [ft[1], fa],
    None,
    [upper_front],
    [lamp_lower, (791, 952), (837, 1036), (841, 1105)],
    [lamp_upper, (734, 1105), (829, 1137)],
)
face("paint", fa, upper_front, frame[0])
face("paint", fa, frame[0], cowl[-1])


# The top and bottom corners of the grille share the headlamp seat.
# Use the same plane for the painted nose and the bright mouldings.
nose_taper = (2290 - fb[0][2]) / fb[0][0]
nose_slope = (2290 - nose_taper * ft[0][0] - ft[0][2]) / (ft[0][1] - fb[0][1])


def nose(x, y):
    return 2290 - nose_taper * x - nose_slope * (y - 680)


# The hood rises away from the leading edge.
bonnet = [(0, 1100, nose(0, 1100)), *ft]
face("paint", (0, 680, 2290), fb[0], ft[0], bonnet[0])
ledge = (0, 1186, 1822)
face("paint", bonnet[0], bonnet[1], ledge)
face("paint", bonnet[1], bonnet[2], fa)
face("paint", bonnet[1], fa, cowl[1], ledge)
face("paint", ledge, cowl[1], cowl[0])


# The intake, the fog surround and the headlamp seat meet at waist_f[2].
# Carry each plane across its triangles to avoid a highlight under the lens.
waist_f = [(0, 680, 2290), fb[0], front(641.178, 537.092), (866.657, 680, 1985.414)]


def fog_plane(x, y):
    x0, y0, z0 = waist_f[3]
    return z0 - 0.957717184 * (x - x0) + 0.006577679 * (y - y0)


foot_f = [(0, 387, 2241), (667.869, 395, fog_plane(667.869, 395)), (866.657, 401, 1983.579)]
face("paint", foot_f[0], waist_f[0], waist_f[1])
face("paint", foot_f[0], waist_f[1], waist_f[2], foot_f[1])
face("paint", foot_f[1], waist_f[2], waist_f[3], foot_f[2])
face("paint", fb[0], waist_f[2], fb[1])
face("paint", waist_f[2], waist_f[3], fb[1])
face("paint", waist_f[3], fb[2], fb[1])

face("paint", waist_f[3], wing_corner, front_wing[-2])
face("paint", waist_f[3], front_wing[-2], front_arch[-1], foot_f[-1])


# Continuous inner arch liners and flat floor. The four tyres can rotate
# through the suspension travel without moving their centres.
outline = rear_arch + front_arch
inside = []
for rim in (rear_arch, front_arch):
    z0, z1 = rim[0][2], rim[-1][2]
    inner = [(389, 288, z0 - 43), (389, 938, z0 - 43), (389, 938, z1 + 43), (389, 288, z1 + 43)]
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
polygon("trim", floor + [(0, 288, floor[-1][2]), (0, 288, floor[0][2])], (0, 2))
for j, row in [(0, foot_r), (-1, foot_f)]:
    polygon("trim", row + [outline[j], inside[j], (0, 288, floor[j][2])], (0, 2))


# Mirrors sit on the shoulder at the base of the A pillar.
mirror = [(822, 1180, 548), (1040, 1228, 548), (1033, 1385, 548), (868, 1385, 548)]
front_mount = (819, 1167, 725)
outer_mount = (1001, 1306, 738)
face("mirror", *mirror)
face("housing", mirror[0], mirror[1], outer_mount, front_mount)
face("housing", mirror[1], mirror[2], outer_mount)
face("housing", mirror[2], mirror[3], front_mount, outer_mount)
face("housing", mirror[3], mirror[0], front_mount)


# Five broad silver grille ribs and the bright upper lip.
def insert(part, coords, plane):
    face(part, *[(x, y, plane(x, y)) for x, y in coords])


def chrome(x, y):
    return nose(x, y) + 8


insert("grille", [(0, 756), (399, 756), (490, 1013), (0, 1013)], lambda x, y: nose(x, y) + 4)
insert("chrome", [(0, 1013), (540, 1013), (509, 1059), (0, 1059)], chrome)
insert("chrome", [(389, 746), (435, 746), (540, 1013), (488, 1013)], chrome)
for x in (0, 154, 308):
    insert(
        "chrome",
        [(max(0, x - 31), 737), (x + 31, 737), (x * 1.075 + 29, 995), (max(0, x * 1.075 - 29), 995)],
        chrome,
    )


def intake(x, y):
    return 2295 - nose_taper * x + (y - 680) * 49 / 293


insert("grille", [(0, 545), (544, 545), (555, 589), (0, 589)], intake)
insert("grille", [(544, 545), (628, 410), (659, 410), (555, 589)], intake)
insert(
    "metal",
    [(0, 1106), (598, 1127), (607, 1195), (0, 1195)],
    lambda x, y: -2427 + 0.075 * x + 0.135 * (y - 992),
)
insert("accent", [(0, 901), (170, 901), (170, 1060), (0, 1060)], lambda x, y: -2426 + 0.075 * x)
# The fog surrounds lie on the same bevel as the ends of the bumper.
for radius, part, depth in [(73, "grille", 4), (52, "chrome", 7)]:
    ring = []
    for k in range(6):
        a = k * math.pi / 3
        x, y = 793 + 0.91 * radius * math.cos(a), 603 + radius * math.sin(a)
        ring.append((x, y, fog_plane(x, y) + depth))
    face(part, *ring)


bmesh.ops.triangulate(bm, faces=list(bm.faces))
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
for f in bm.faces:
    if parts[f.material_index] in ("accent", "grille", "metal", "chrome"):
        if f.normal.y * f.calc_center_median().y < 0:
            f.normal_flip()
    else:
        assert all(e.is_manifold for e in f.edges), [tuple(v.co) for v in f.verts]
    assert f.calc_area() > 1e-9, [tuple(v.co) for v in f.verts]
    if parts[f.material_index] == "paint":
        centre = f.calc_center_median()
        assert centre.x * f.normal.x > -0.01, (centre, f.normal)
mesh = bpy.data.meshes.new("J150")
bm.to_mesh(mesh)
obj = bpy.data.objects.new("Prado 4.0 TZ", mesh)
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
bpy.ops.wm.save_as_mainfile(filepath=str(out / "Prado.blend"), compress=True)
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


with (out / "prado-mesh.mjs").open("w", encoding="utf-8") as file:
    print("// Blender · reference/blueprints/Toyota-Prado-150/docs/model.py", file=file)
    print("// Local millimetres, X across, Y up, Z forwards. Axles at ±1395 mm.", file=file)
    print("export const pradoMesh={", file=file)
    for key, values in data.items():
        print("  " + key + ":[", file=file)
        print(rows(values, 15 if key == "xyz" else 27), file=file)
        print("  ],", file=file)
    print("};", file=file)
    print("export const pradoRoofline=" + side_profile(frame) + ";", file=file)
    print("export const pradoSideGlass=" + side_profile(window) + ";", file=file)
