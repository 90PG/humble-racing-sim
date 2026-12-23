"""1993 Toyota Supra RZ (JZA80). Build a standalone, metric Blender scene.

Pass a fresh output directory after "--". Inspect the packed .blend and the
triangle groups in draft.json before copying supra-mesh.mjs into the game.
"""

import json
import math
import sys
from collections import Counter
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

out = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
out.mkdir(exist_ok=True, parents=True)
folder = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
q = math.pi / 2
# Pixel at axle midpoint and ground (centreline for plan), pixels/metre.
views = [
    ('front', 317, 401, 517 / 1.810, (q, 0, 0), (0, 2.5, 0)),
    ('rear', 338, 402, 517 / 1.810, (q, 0, 2 * q), (0, -2.5, 0)),
    ('side', 639, 369, 709 / 2.550, (q, 0, q), (-1.2, 0, 0)),
    ('top', 12 + 1264 * 2240 / 4520, 285, 1264 / 4.52, (0, 0, q), (0, 0, -0.05)),
]


def reference_planes(scene):
    refs = bpy.data.collections.new('JZA80')
    scene.collection.children.link(refs)
    for name, u, v, scale, angles, location in views:
        pic = bpy.data.images.load(str(folder / (name + '.png')))
        w, h = pic.size
        ref = bpy.data.objects.new(name, None)
        refs.objects.link(ref)
        ref.empty_display_type = 'IMAGE'
        ref.data = pic
        ref.location = location
        ref.rotation_euler = angles
        ref.empty_image_offset = (-u / w, v / h - 1)
        ref.empty_display_size = max(w, h) / scale
        ref.empty_image_depth = 'BACK'
        ref.empty_image_side = 'FRONT'
        ref.show_empty_image_perspective = False
        ref.show_empty_image_only_axis_aligned = True
        ref.hide_render = ref.hide_select = True
        ref.color[3] = 0.62


reference_planes(scene)
# Game coordinates in millimetres, longitudinal origin midway between the hubs.
# Build only the +X half. Independent triangle normals everywhere except glass.
groups = {}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
back, down = (0, 0, -1), (0, -1, 0)


def reflected(point):
    x, h, z = point
    return (-x, h, z)


def triangle(mat, direction, tri, mirror):
    u, v, w = map(Vector, tri)
    normal = (v - u).cross(w - u)
    assert normal.length > 1 and normal.dot(Vector(direction)) != 0, (mat, tri)
    if normal.dot(Vector(direction)) < 0:
        tri.reverse()
    faces = groups.setdefault(mat, [])
    faces.append(tri)
    if mirror:
        faces.append([reflected(p) for p in reversed(tri)])


def face(mat, direction, *points):
    """Triangulate one panel on its dominant projection and reflect across X=0."""
    pts = list(dict.fromkeys(points))
    # A central flat panel may bridge the two halves with one pair of faces.
    assert len(pts) >= 3, (mat, points)
    whole = False
    if len(pts) == 4 and sum(p[0] == 0 for p in pts) == 2:
        i = next(i for i, v in enumerate(pts) if v[0] == 0 and pts[(i + 1) % 4][0] != 0)
        u, a, b, v = [pts[(i + j) % 4] for j in range(4)]
        if a[1:] == u[1:] and b[1:] == v[1:]:
            pts = [reflected(a), a, b, reflected(b)]
            whole = True
    if whole:
        tris = [(0, 1, 2), (0, 2, 3)]
    elif len(pts) == 3:
        tris = [(0, 1, 2)]
    else:
        axis = max(range(3), key=lambda i: abs(direction[i]))
        flat = [Vector([v for i, v in enumerate(p) if i != axis]) for p in pts]
        tris = tessellate_polygon([flat])
        assert len(tris) == len(pts) - 2, (mat, pts)
    for indexes in tris:
        triangle(mat, direction, [pts[i] for i in indexes], not whole)


def across(mat, d, apex, outer):
    """One symmetric triangle with its apex on the centreline."""
    assert apex[0] == 0
    triangle(mat, d, [apex, outer, reflected(outer)], False)


def check_plane(*points):
    """Reject a warped panel. Allow only 0.05 mm for rounding the stations."""
    origin, *rest = map(Vector, points)
    offsets = [p - origin for p in rest]
    normal = max((a.cross(b) for a in offsets for b in offsets), key=lambda v: v.length_squared)
    assert normal.length > 1, points
    normal.normalize()
    assert all(abs(normal.dot(v)) < 0.05 for v in offsets), points


def span(mat, direction, *points):
    """Triangulate a convex panel spanning the centreline without a central seam."""
    assert len(points) >= 3 and set(map(reflected, points)) == set(points)
    check_plane(*points)
    for a, b in zip(points[1:], points[2:]):
        triangle(mat, direction, [points[0], a, b], False)


def strip(mat, d, a, b):
    assert len(a) == len(b)
    for i in range(1, len(a)):
        face(mat, d, a[i - 1], a[i], b[i], b[i - 1])


def panel(d, *points):
    face('paint', d, *points)


# The 1810 mm catalogue width is at the arches. The flanks tuck in
# by 37.5 mm per side at the back of the door. Use the width difference
# in the top drawing, which is too wide when calibrated by overall length.
# Keep the radial clearance of the openings for a 40 mm suspension drop.
rear = [
    (886.469, 236.915, -1692.568),
    (890.432, 444, -1624),
    (893.87, 576, -1540),
    (897.673, 654, -1412),
    (901.004, 674, -1275),
    (904.161, 650, -1123),
    (893.946, 560, -995),
    (886.859, 425, -918),
    (884.431, 235, -915),
]
front = [
    (898.094, 261, 888),
    (901.604, 462, 916),
    (902.875, 585, 993),
    (903.286, 669, 1124),
    (902.669, 688, 1275),
    (897, 661, 1425),
    (895.396, 583.44, 1576.234),
    (864.826, 442.073, 1637.179),
    (842.523, 180.977, 1654),
]
belt = (890, 709.662, -1780)
rear_crest = (905, 722, -1123)
front_crest = (905, 704.601, 916)
door_rear = (867.5, 718, -600)
rear_ridge = (879.35, 772.537, -1087.685)
front_ridge = (873.82, 753.288, 501.923)
sillR, sillF = rear[-1], front[0]
door_base_rear = (860.704, 210.601, -587.643)
rockerR, rockerF = (820.531, 164, -915), (821.594, 176, 888)

# Carry each arch out to the corresponding end of the door. The whole
# door, between the two returns, is a single plate under a moving light.
check_plane(belt, *rear[:6], rear_crest)
check_plane(*rear[5:], door_base_rear, door_rear, rear_crest)
check_plane(door_rear, door_base_rear, *front[:2], front_crest)
check_plane(*front[1:5], front_crest)
check_plane(sillR, door_base_rear, sillF, rockerF, rockerR)
panel(X, *rear[:6], rear_crest, belt)
panel(X, *rear[5:7], door_rear, rear_crest)
panel(X, *rear[6:], door_base_rear, door_rear)
panel(X, door_rear, door_base_rear, *front[:2], front_crest)
panel(X, *front[1:5], front_crest)
panel(X, sillR, door_base_rear, sillF, rockerF, rockerR)
face('trim', down, (0, 164, -915), rockerR, rockerF, (0, 176, 888))

# End each wheel well at the corresponding painted facet, including
# the inward fold of the rocker below each end of the door.
for normal, low, top in [
    (Z, [rear[0]], (891.864, 700, -1692.568)),
    (back, [rockerR, sillR], (889.86, 701, -915)),
    (Z, [rockerF, sillF], (904.094, 689.6, 888)),
]:
    span('trim', normal, *low, top, reflected(top), *map(reflected, reversed(low)))

# Share the front wheel opening. The upper return folds in under the hood.
liner = (849, 696, 1457)
for low, high in [(front[8], front[7]), (front[7], front[6]), (front[6], liner)]:
    span('trim', back, low, reflected(low), reflected(high), high)
face('trim', X, (450, 236.915, -1692.568), (450, 192, 1840), (450, 729, 1840), (450, 774, -1692.568))


def scoop(z, h):
    # This slot sits on the forward flank of the rear arch, behind the door.
    a, b, c = map(Vector, (rear_crest, sillR, door_rear))
    n = (b - a).cross(c - a)
    return (round(a.x - (n.y * (h - a.y) + n.z * (z - a.z)) / n.x + 4, 3), h, z)


face(
    'grille',
    X,
    *[scoop(z, h) for z, h in [(-701, 372), (-765, 417), (-765, 475), (-705, 471)]],
)

# Carry the crease around the rear arch and along the full door. Keep
# the shoulder above it planar from the quarter glass to the A-pillar.
shoulder = (824.637, 831.16, -1807.823)
hip = (736.7, 906.6, -1725)
pillar = (767.4, 846.1, 502.1)
mid = (823, 814.146, -590)
check_plane(belt, rear_crest, rear_ridge, shoulder)
check_plane(rear_crest, door_rear, mid, rear_ridge)
check_plane(hip, pillar, front_ridge, mid, rear_ridge, shoulder)
panel(X, belt, rear_crest, rear_ridge, shoulder)
panel(X, rear_crest, door_rear, mid, rear_ridge)
panel(Y, hip, pillar, front_ridge, mid, rear_ridge, shoulder)
# One hard plane runs around the return of the side glass. The upper
# edge follows the hatch. The lower edge meets the shoulder below the pane.
outline = [
    pillar,
    (569.2, 1171, -17.7),
    (492.987, 1224.718, -345),
    (569.777, 1180.307, -855.84),
    (702.531, 963.848, -1503.672),
    hip,
]
window = [
    (760.159, 882.24, 414.904),
    (622.911, 1107.3, 54.741),
    (549.768, 1178.381, -139.866),
    (539.53, 1201.208, -361.963),
    (573.816, 1181.109, -612.936),
    (617.304, 1110.046, -830.619),
    (645.885, 1064.179, -943.974),
    (668.957, 1028.54, -986.162),
    (693.821, 991.248, -991.941),
    (720.996, 951.367, -967.123),
    (741.039, 922.937, -913.831),
]
# All eight triangles around the rear corner on each side must shade as
# one hard panel, including under a grazing light. Distances here are in mm.
check_plane(*outline[3:6], *window[4:])
face('glass', X, *window)
for a, b in [
    (outline[:2], window[:2]),
    (outline[1:3], window[1:3]),
    (outline[2:4], window[2:5]),
    (outline[3:6], window[4:]),
    (outline[5:] + outline[:1], window[-1:] + window[:1]),
]:
    face('frame', X, *a, *reversed(b))
ridge = [(0, 1224.2, 17), (0, 1275, -345), (0, 1240.699, -824.022)]
strip('roof', Y, outline[1:4], ridge)

# Screen bottom sweeps back into the A-pillars. Varying the height as well as
# the depth keeps the side silhouette independent of the windscreen bow.
cowl = [(0, 894.024, 811.112), (486.851, 889.565, 772.42)]
screen = [
    cowl[0],
    cowl[1],
    (674.007, 858.098, 685.148),
    (747, 849, 530),
    (542, 1177, 23),
    ridge[0],
]
face('glass', Y, screen[0], screen[1], screen[4], screen[5])
face('glass', Y, screen[1], screen[2], screen[4])
face('glass', Y, screen[2], screen[3], screen[4])
face('roof', Y, screen[3], pillar, outline[1], screen[4])
face('roof', Y, screen[4], outline[1], ridge[0])
face('roof', Y, pillar, screen[3], screen[2])
# The rear screen widens towards the back before turning in above the wing feet.
hatch = [
    (0, 1221.592, -931.71),
    (428.142, 1180.475, -931.617),
    (522.608, 1163.152, -978.099),
    (606.768, 1001, -1482.196),
    (556.905, 978.599, -1673.761),
    (394, 1011, -1790),
    (0, 1011, -1823),
]
# Fan from the top centre. All five faces turn outwards and rearwards.
for a, b in zip(hatch[1:], hatch[2:]):
    face('glass', Y, hatch[0], a, b)
face('roof', Y, *hatch[:3], outline[3], ridge[-1])
face('roof', Y, outline[3], hatch[2], hatch[3])
face('roof', Y, outline[3], hatch[3], outline[4])
face('roof', Y, outline[4], hatch[3], hatch[4], hip)
face('roof', Y, hip, *hatch[4:6])

# One continuous lens per side. Follow the inside corner, brow and outer
# return, then close along the bottom edge shared with the painted bumper.
lamp = [
    (356.675, 537.057, 2168.667),
    (310.261, 545.504, 2175.7),
    (308.854, 556.723, 2161.781),
    (318.028, 603.335, 2098.152),
    (339.056, 660.556, 2006.088),
    (402.057, 681.372, 1951.955),
    (562.182, 688.345, 1870.88),
    (663.676, 681.426, 1833.443),
    (684.046, 659.789, 1835.916),
    (718.337, 601.451, 1866.307),
    (734.507, 553.926, 1904.591),
    (576.346, 539.324, 2091.372),
]
duct = [
    (560.429, 454.772, 2029.495),
    (663.578, 472.697, 2000.41),
    (693.547, 439.203, 1980.906),
    (670.622, 359.432, 1965.725),
    (614.681, 310.97, 1970.435),
    (559.458, 323.337, 1992.279),
]
crown = (0, 619.912, 2083.386)
centre = (0, 858.997, 1320.421)
toe = (849.7, 265, 1648.587)
bonnet = (611.382, 854.089, 1261.78)
crease = (432.275, 766.774, 1833.202)
peak = (0, 776.937, 1832.864)
haunch = (641.744, 739.683, 1771.697)
lip = (400.806, 493.677, 2240)
corner = (738.623, 500.217, 2001.082)
return_edge = (824.236, 542.69, 1768.554)
fender = (788.948, 777.513, 1461.412)
chin = (472.933, 234.489, 2173.853)
outer_chin = (732.621, 247.863, 1973.743)
splitter = (436.039, 185.033, 2201.891)
outer_splitter = (727.797, 189.085, 1976.978)
inlet_top = (426.998, 408.521, 2153.796)
inlet_side = (420.518, 354.089, 2158.883)
inlet_base = (398.746, 306.545, 2163.327)
bridge = (519.163, 518.485, 2148.017)

# The shoulder rolls down into the arch, then turns inward before the lamp.
check_plane(pillar, screen[2], cowl[1], bonnet)
check_plane(*cowl, bonnet, centre)
check_plane(bonnet, crease, peak, centre)
check_plane(bonnet, fender, haunch, crease)
check_plane(peak, crease, lamp[4], lamp[3], crown)
check_plane(crease, *lamp[4:8], haunch)
check_plane(haunch, lamp[7], lamp[8], fender)
check_plane(lamp[8], lamp[9], fender, front[6], return_edge)
check_plane(*lamp[:4])
check_plane(*lamp[7:11])
check_plane(crown, lamp[2], lamp[1], lip, reflected(lip))

panel(X, fender, front[6], front[5])
panel(X, fender, front[5], front[4])
check_plane(fender, front[4], front_crest, front_ridge, pillar)
check_plane(front_crest, door_rear, mid, front_ridge)
panel(X, fender, front[4], front_crest, front_ridge, pillar)
panel(X, front_crest, door_rear, mid, front_ridge)
panel(Y, pillar, fender, bonnet)
panel(Y, pillar, screen[2], cowl[1], bonnet)
panel(Y, cowl[0], cowl[1], bonnet, centre)

# Carry the hood crease to the inner end of the lamp brow.
panel(Y, bonnet, crease, peak, centre)
panel(Y, bonnet, fender, haunch, crease)
panel(Y, peak, crease, lamp[4])
panel(Y, peak, lamp[4], lamp[3])
panel(Y, crease, lamp[4], lamp[5])
panel(Y, crease, lamp[5], lamp[6], lamp[7], haunch)
panel(Y, haunch, lamp[7], lamp[8], fender)
panel(Y, fender, lamp[8], lamp[9])
panel(X, lamp[9], fender, front[6], return_edge)

# Keep the lens and surrounding paint on the same boundary.
face('head', Z, lamp[0], lamp[1], lamp[3])
face('head', Z, lamp[1], lamp[2], lamp[3])
face('head', Z, lamp[3], lamp[4], lamp[5])
face('head', Z, lamp[0], lamp[3], lamp[5])
face('head', Z, lamp[0], lamp[5], lamp[11])
face('head', Z, lamp[11], lamp[5], lamp[6])
face('head', Z, lamp[11], lamp[6], lamp[7])
face('head', Z, lamp[11], lamp[7], lamp[10])
face('head', Z, lamp[10], lamp[7], lamp[8], lamp[9])

# Roll the nose forward below the lamps to the full 965 mm overhang.
panel(Y, peak, lamp[3], crown)
panel(Z, lamp[3], lamp[2], crown)
across('paint', Z, crown, lamp[2])
panel(Z, lamp[1], lamp[0], lip)
span('paint', Z, lamp[2], reflected(lamp[2]), reflected(lamp[1]), lamp[1])
span('paint', Z, lamp[1], reflected(lamp[1]), reflected(lip), lip)
panel(Y, lip, lamp[0], lamp[11])
panel(Y, lamp[11], lamp[10], corner)
panel(Y, corner, lamp[10], return_edge)
panel(Y, lamp[10], lamp[9], return_edge)

# The central opening sits behind the painted lip. The two smaller
# ducts follow their own planes, turning around the corners of the nose.
check_plane(inlet_top, bridge, inlet_side, chin)
check_plane(*duct)
check_plane(bridge, corner, *duct[:2])
check_plane(bridge, duct[0], duct[5], chin)
check_plane(chin, duct[5], duct[4], outer_chin)
check_plane(corner, outer_chin, duct[3], duct[2])
check_plane(corner, return_edge, *front[6:], toe, outer_chin, outer_splitter)
check_plane(chin, outer_chin, outer_splitter, splitter)
span('paint', Z, lip, reflected(lip), reflected(inlet_top), inlet_top)
panel(Z, inlet_top, lip, bridge)
panel(Y, lip, lamp[11], bridge)
panel(Y, lamp[11], corner, bridge)
panel(Z, inlet_top, bridge, inlet_side)
panel(Z, inlet_side, bridge, chin)
panel(Z, inlet_base, inlet_side, chin)
span('paint', Z, inlet_base, chin, reflected(chin), reflected(inlet_base))
span(
    'grille',
    Z,
    inlet_top,
    inlet_side,
    inlet_base,
    reflected(inlet_base),
    reflected(inlet_side),
    reflected(inlet_top),
)
panel(Z, bridge, corner, duct[1], duct[0])
panel(Z, bridge, duct[0], duct[5])
face('grille', Z, *duct)
panel(Z, chin, bridge, duct[5])
panel(Z, chin, duct[5], duct[4])
panel(Z, chin, duct[4], outer_chin)
panel(Z, duct[4], duct[3], outer_chin)
panel(Z, corner, outer_chin, duct[3], duct[2])
panel(Z, corner, duct[2], duct[1])
panel(X, corner, return_edge, front[6], front[7], outer_chin)
panel(X, front[7], toe, outer_chin)
span('trim', Z, chin, reflected(chin), reflected(splitter), splitter)
face('trim', Z, chin, outer_chin, outer_splitter, splitter)
face('trim', X, outer_chin, toe, front[8], outer_splitter)
span('trim', down, outer_splitter, front[8], reflected(front[8]), reflected(outer_splitter))


# The rear panel, bezels and lenses share three planes. Both folds fall
# between lenses. The outermost plane sweeps around the rear quarter.
def folds(h):
    return round(315.5 - 0.2 * (h - 792), 3), round(521.5 - 0.5 * (h - 792), 3)


def tail_panel(x, h, offset=0):
    inner, outer = folds(h)
    z = -2182.5 + 0.37 * (h - 792) + 0.218 * max(0, x - inner) + 0.343 * max(0, x - outer)
    return (x, h, round(z - offset, 3))


deck = [tail_panel(x, 1007) for x in (0, *folds(1007))] + [tail_panel(733.105, 909.339)]
line = [
    tail_panel(0, 737),
    tail_panel(folds(737)[0], 737),
    tail_panel(folds(724.426)[1], 724.426),
    (782.736, 729.518, -2027.596),
]
bumper = [(0, 699.159, -2280), (391.529, 699.159, -2280), (661.776, 696.933, -2194.122), line[-1]]
heel = [(0, 377.008, -2271.216), (378.849, 377.008, -2271.216), (640.647, 386.511, -2188.488)]
edge = [(0, 292.763, -2188.679), (377.799, 292.763, -2188.679), (736.013, 270.813, -2041.085)]
kick = [(0, 456.072, -2276.165), (373.162, 456.072, -2276.165)]
strip('paint', back, deck, line)
strip('paint', back, line[:2], bumper[:2])
# The outer lamp panel, ledge, bumper corner and lower return turn at
# different angles. Only the ledge ends level with the outer lamp panel.
check_plane(*deck[2:], *line[2:])
check_plane(line[1], bumper[1], bumper[2], line[2])
check_plane(bumper[1], bumper[2], heel[2], heel[1], kick[1])
check_plane(bumper[2], line[-1], edge[-1], heel[2])
check_plane(heel[1], heel[2], edge[-1], edge[1])
check_plane(shoulder, belt, line[-1], deck[-1])
check_plane(belt, rear[0], edge[-1], line[-1])
panel(Y, line[1], bumper[1], bumper[2], line[2])
panel(Y, line[2], bumper[2], line[-1])
panel(back, bumper[1], bumper[2], heel[2], heel[1], kick[1])
panel(back, bumper[2], line[-1], edge[-1], heel[2])
strip('paint', back, kick, heel[:2])
strip('paint', back, heel[:2], edge[:2])
panel(back, heel[1], heel[2], edge[-1], edge[1])
recess = [(0, 673, -2246.967), (329.024, 673, -2246.967), (316.967, 490, -2245.034), (0, 490, -2245.034)]
check_plane(bumper[1], kick[1], recess[1], recess[2])
strip('paint', back, [bumper[0], bumper[1], kick[1], kick[0]], recess)
panel(back, *recess)
face('grille', back, (0, 666, -2249.467), (165, 666, -2249.467), (165, 493, -2247.534), (0, 493, -2247.534))
panel(Y, hatch[-1], hatch[-2], deck[1])
across('paint', Y, hatch[-1], deck[1])
panel(Y, hatch[-2], deck[2], deck[1])
panel(Y, hatch[-2], hip, deck[-1], deck[2])
panel(Y, hip, shoulder, deck[-1])
panel(X, shoulder, belt, line[-1], deck[-1])
panel(X, belt, rear[0], edge[-1], line[-1])
span('trim', down, (615, 321, -2116), (-615, 321, -2116), (-845, 247, -1710), (845, 247, -1710))


# One continuous dark housing per side, with a high crown and tapered ends.
inner_top = folds(853)[0]
outer_top = folds(857)[1]
inner_low, outer_low = folds(742)
for contour in (
    [(187, 742), (179, 768), (213, 837), (inner_top, 853), (inner_low, 742)],
    [(inner_low, 742), (inner_top, 853), (outer_top, 857), (outer_low, 742)],
    [(outer_low, 742), (outer_top, 857), (593, 846), (642, 821), (657, 787), (644, 756), (614, 742)],
):
    face('grille', back, *[tail_panel(x, h, 2.2) for x, h in contour])


# Circles are regular in the plane of the lens, including the end pair.
# Projecting a flat rear-view outline onto the corner would shear those two.
def tail_lens(x):
    h, lift = 794, 4.4
    centre = Vector(tail_panel(x, h, lift))
    tangent = (Vector(tail_panel(x + 10, h, lift)) - centre).normalized()
    rise = Vector(tail_panel(x, h + 10, lift)) - centre
    up = (rise - rise.dot(tangent) * tangent).normalized()
    loop = []
    for i in range(8):
        angle = i * math.pi / 4
        u, v, _ = centre + 46 * (math.cos(angle) * tangent + math.sin(angle) * up)
        point = tail_panel(round(u, 2), round(v, 2), lift)
        radius = Vector(point) - centre
        assert abs(radius.length - 46) < 0.02 and abs(radius.dot(tangent.cross(up))) < 0.02
        loop.append(point)
    face('tail', back, *loop)


for x in (266, 369, 471, 573):
    tail_lens(x)


# Swept arch. The feet sit outside the rear window on the painted surface.
# The rear edge sweeps forward on the outer leg and back on the inside.
# Offset all three corners independently to keep each return coplanar.
wing = [
    [(0, 1214.581, -2161.937), (0, 1197.305, -1955.714), (0, 1175.683, -2163.128)],
    [(320, 1214.581, -2161.937), (320, 1197.305, -1955.714), (320, 1175.683, -2163.128)],
    [(557.487, 1152.503, -2062.623), (560.844, 1138.656, -1906.402), (544.977, 1125.933, -2068.767)],
    [(668.737, 905.306, -1968.095), (656.799, 917.132, -1625.297), (610.142, 919.922, -2008.349)],
]
for a, b in zip(wing, wing[1:]):
    for i, d in enumerate([(1, 1, 0), (-1, -1, 0), back]):
        j = (i + 1) % 3
        face('wing', d, a[i], a[j], b[j], b[i])


# Mirror housing, silver rear face and tapered foot.
a, b, c, inner, tip = [
    (751, 844, 359),
    (949, 865, 174),
    (971, 972, 187),
    (814, 965),
    (926, 958, 353),
]
# Rear-facing glass lies in one plane.
na, nb, nc = map(Vector, (a, b, c))
mn = (nb - na).cross(nc - na)
x, h = inner
e = (x, h, round(a[2] - (mn.x * (x - a[0]) + mn.y * (h - a[1])) / mn.z, 3))
face('mirror', back, a, b, c, e)
for tri in [(a, b, tip), (b, c, tip), (c, e, tip), (e, a, tip)]:
    u, v, w = map(Vector, tri)
    triangle('housing', (v - u).cross(w - u), list(tri), True)

# Export the actual Blender triangles in local game axes, in mm.
palette = {
    'glass': (0.03, 0.075, 0.12),
    'trim': (0.02, 0.02, 0.02),
    'grille': (0.006, 0.008, 0.01),
    'head': (1, 1, 1),
    'tail': (0.95, 0.008, 0.01),
    'mirror': (0.25, 0.33, 0.39),
}


def glass_normal(point):
    # Tangent planes to the three bowed sections, evaluated at their
    # outline vertices. Adjacent painted surfaces keep their flat normals.
    x, h, z = point
    r = x / 550
    if (abs(x), h, z) in screen:
        n = (0.045 * r + 0.255 * r**3, 1, 0.412 + 0.00010 * (z - 425))
    elif (abs(x), h, z) in hatch:
        n = (0.155 * r, 1, -0.228 + 0.000065 * (z + 1360))
    else:
        n = (1 if x > 0 else -1, 0.496 + 0.00114 * (h - 880), 0.000065 * (z + 290))
    return Vector(n).normalized()


glass_normals = {}
coords = {}
parts = {}
for name, faces in groups.items():
    mesh = bpy.data.meshes.new(name)
    vertices = {}
    indices = [[vertices.setdefault(p, len(vertices)) for p in tri] for tri in faces]
    mesh.from_pydata([(x / 1000, -z / 1000, y / 1000) for x, y, z in vertices], [], indices)
    assert not mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*palette.get(name, (0.58, 0.012, 0.018)), 1)
    obj.data.materials.append(mat)
    parts[name] = []
    for poly in mesh.polygons:
        assert poly.area > 1e-8
        poly.use_smooth = name == 'glass'
        for i in poly.vertices:
            x, z, y = mesh.vertices[i].co
            p = tuple(round(v * 1000, 3) for v in (x, y, -z))
            parts[name].append(coords.setdefault(p, len(coords)))
    if name == 'glass':
        normals = [glass_normal(pt) for pt in vertices]
        mesh.normals_split_custom_set_from_vertices([(x, -z, y) for x, y, z in normals])
        for loop in mesh.loops:
            x, z, y = mesh.corner_normals[loop.index].vector
            assert Vector((x, y, -z)).dot(normals[loop.vertex_index]) > 0.99998
        for index, point in enumerate(vertices):
            v = normals[index]
            glass_normals[coords[point]] = [round(t, 6) for t in v]
# A flipped face would traverse one of the exterior seams twice in the
# same direction. Deliberate openings include the wheel arches and wing feet.
edges = Counter()
for name in ('paint', 'frame', 'roof', 'glass', 'head', 'wing'):
    for tri in groups[name]:
        edges.update(zip(tri, tri[1:] + tri[:1]))
assert max(edges.values()) == 1, edges.most_common(1)
counts = {name: len(indices) // 3 for name, indices in parts.items()}
# The JZA80 uses 20 extra triangles for the flares and 4 for the sill returns.
assert sum(counts.values()) <= 524, counts
assert set(parts['glass']) == set(glass_normals)
print(counts, sum(counts.values()))
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'Supra.blend'))


def profile(points):
    return json.dumps([[round(z / 1000, 6), round(y / 1000, 6)] for x, y, z in points])


data = {'xyz': [v for p in coords for v in p], **parts}
lines = [
    '// 1993 JZA80 · reference/blueprints/Toyota-Supra-JZA80/docs/model.py · mm',
    'export const supraMesh={',
]
for key, values in data.items():
    lines.append('  ' + key + ':[')
    for j in range(0, len(values), 18):
        lines.append('    ' + ','.join(f'{v:g}' if int(v) == v else str(v) for v in values[j : j + 18]) + ',')
    lines.append('  ],')
lines.append('  glassNormals:{')
for index, normal in glass_normals.items():
    lines.append(f'    {index}:' + json.dumps(normal, separators=(',', ':')) + ',')
lines += [
    '  },',
    '};',
    'export const supraRoofline=' + profile(outline) + ';',
    'export const supraSideGlass=' + profile(window) + ';',
]
(out / 'supra-mesh.mjs').write_text('\n'.join(lines) + '\n')
(out / 'draft.json').write_text(json.dumps(groups))
