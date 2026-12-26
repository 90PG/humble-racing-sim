"""Honda S2000 GH-AP1, 1999. Open car, mm from the axle midpoint.
X across, Y above ground, Z forward. See calibration.json for the drawings.
Run in Blender with tools/blender-bg.py and an independent output directory.
"""

import json
import sys
from collections import defaultdict
from itertools import pairwise
from math import cos, pi, sin
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARTS = defaultdict(list)


def face(*row, mat="paint", rev=False):
    """Triangulate a panel from its first corner. Both sides of the car use the same fold lines."""
    a, b = row[:2]
    for c in row[2:]:
        if a != b and b != c and a != c:
            tri = (a, c, b) if rev else (a, b, c)
            PARTS[mat].append(tri)
            PARTS[mat].append(tuple((-x, y, z) for x, y, z in reversed(tri)))
        b = c


def strip(lo, hi, mat="paint", rev=False):
    assert len(lo) == len(hi)
    for a, b, c, d in zip(lo, lo[1:], hi[1:], hi):
        face(a, b, c, d, mat=mat, rev=rev)


def zero(fn):
    """All plane intersections below are linear in the in-plane parameter."""
    a = fn(0)
    return a * 1000 / (a - fn(1000))


def panel(a, b, c):
    """Interpolate bumper depth on the plane through three measured points."""
    x, y, z = a
    u, v, w = (n - m for n, m in zip(b, a))
    p, q, r = (n - m for n, m in zip(c, a))
    det = u * q - v * p
    dx, dy = (w * q - v * r) / det, (u * r - w * p) / det
    return lambda x1, y1: (x1, y1, z + (x1 - x) * dx + (y1 - y) * dy)


def front_side(y, z):
    return 848 + 0.09 * (y - 720) + 0.020 * (z - 840)


def rear_side(y):
    return 875 + 0.09 * (y - 815)


def head(x, y):
    z = 1824 - 0.744 * (y - 575) - 0.56 * (x - 485) - 0.36 * max(0, x - 485) + 0.51 * min(0, x - 305)
    return x, y, z


def front_corner(y):
    x = zero(lambda t: front_side(y, head(700 + t, y)[2]) - 700 - t) + 700
    return head(x, y)


# Seven facets around the crown of each wheel aperture, plus two returns
# to the rocker. The outer arch lives entirely in the plane of its wing.
F = [(front_side(197, 1560), 197, 1560), front_corner(484), front_corner(568)]
F += [
    (front_side(y, z), y, z)
    for y, z in [
        (664, 1400),
        (714, 1271),
        (714, 1129),
        (662, 997),
        (558, 900),
        (424, 848),
        (184, 840),
    ]
]
R = [
    (rear_side(y), y, z)
    for y, z in [
        (184, -840),
        (424, -848),
        (558, -900),
        (662, -997),
        (714, -1129),
        (714, -1271),
        (662, -1403),
        (558, -1500),
        (424, -1552),
        (248, -1586.976),
    ]
]


BROW_END = head(485, 674)


def bonnet(z):
    # Centre line, continued out to the lamp and wing intersections.
    _, y, depth = BROW_END
    return 805 - (805 - y) * (z - 1390) / (depth - 1390)


def nose():
    # Two connected planes carry the entire headlamp and the painted
    # portion up to the wheel arch. No offset ribbons at the lens edge.
    a, b, c, d, e, f, g, h, i, j = [
        head(x, y)
        for x, y in [
            (381, 545),
            (424, 535),
            (485, 537),
            (680, 553),
            (728, 596),
            (747, 672),
            (733, 692),
            (608, 685),
            (485, 655),
            (418, 600),
        ]
    ]
    face(a, b, c, i, j, mat="head")
    face(c, d, e, f, g, h, i, mat="head")
    v0 = head(0, zero(lambda y: head(0, y)[2] - 2000))
    v1, v2, v3 = head(305, 492), head(485, 444), head(767, 415)
    p2 = BROW_END

    def brow(x):
        return head(x, zero(lambda y: y - bonnet(head(x, y)[2])))

    p0, p1 = brow(0), brow(305)
    end = front_corner(720)
    face(v0, v1, p1, p0)
    face(v1, v2, c, b, a)
    face(v1, a, j, p1)
    face(p1, j, i, p2)
    face(v2, v3, d, c)
    face(v3, F[1], F[2], e, d)
    face(F[2], end, f, e)
    face(end, g, f)
    face(p2, i, h)
    face(end, h, g)
    face(end, p2, h)

    # The centre inlet turns onto the next facet. The smaller brake
    # duct is cut into the third facet. Both apertures share paint edges.
    def fascia(v, x, y, pitch=0.116):
        p, q = v
        u = (x - p[0]) / (q[0] - p[0])
        return (x, y, p[2] + (q[2] - p[2]) * u + pitch * (y - p[1] - (q[1] - p[1]) * u))

    base = [v0, v1, v2, v3]
    lip = [fascia(pair, x, 197) for pair, x in zip(pairwise(base), [0, 305, 485])]
    lip += [fascia([v2, v3], 767, 197), F[0]]
    inlet = [fascia([v0, v1], x, y) for x, y in [(0, 246), (305, 246), (305, 435), (0, 435)]]
    l, r, s, t = inlet
    face(*inlet, mat="grille")
    face(lip[0], lip[1], r, l)
    face(t, s, v1, v0)
    u, w = [fascia([v1, v2], x, y) for x, y in [(352, 262), (391, 425)]]
    face(r, u, w, s, mat="grille")
    duct = [fascia([v2, v3], x, y) for x, y in [(485, 260), (654, 260), (685, 354), (485, 354)]]
    face(*duct, mat="grille")
    face(lip[1], lip[2], duct[0], u, r)
    face(u, duct[0], duct[3], w)
    face(v2, v1, s, w, duct[3])
    face(lip[3], duct[1], duct[0], lip[2])
    face(lip[3], v3, duct[2], duct[1])
    face(v3, v2, duct[3], duct[2])
    face(v3, lip[3], F[0], F[1])
    return lip, [p0, p1, p2, end]


def split(y):
    # Intersection of the shallow central panel through the brake lamp
    # and the steeper wrap around the two outer corners.
    return 615 + (2.4 - 0.1688 * (y - 710)) / 1.36


def tail(x, y):
    d = 1997.6 - 0.12 * (x - 615) - 0.10 * (y - 710) - 1.36 * max(0, x - split(y))
    return x, y, -d


HIP = tail(875, 815)


def quarter(y, d):
    return rear_side(y) - 0.32 * (d + HIP[2])


def corner(y):
    x = 700 + zero(lambda t: quarter(y, -tail(700 + t, y)[2]) - 700 - t)
    return tail(x, y)


# The same cross-fall sets the rear shoulder and its
# intersection with the rim of the boot lid. The lid is flat across.
def deck_drop(d):
    return 960 - 50 * (d - 1517) / (-tail(0, 910)[2] - 1517)


LID_Y = zero(lambda y: y - deck_drop(-tail(split(y), y)[2]))
LID = tail(split(LID_Y), LID_Y)
SLOPE = (LID_Y - 815 + 0.212 * (-LID[2] + HIP[2])) / (875 - LID[0])


def stern():
    # The outer edge of the boot lid, rear shoulder and lens share a fold.
    a, b, c, d, e, f, g, h, i, j = [
        tail(x, y)
        for x, y in [
            (344, 681),
            (421, 675),
            (split(676), 676),
            (681, 677),
            (731, 711),
            (744, 817),
            (727, 839),
            (split(842), 842),
            (419, 813),
            (375, 768),
        ]
    ]
    face(a, b, c, h, i, j, mat="tail", rev=True)
    face(c, d, e, f, g, h, mat="tail", rev=True)
    high = LID
    left, right = tail(0, 654), tail(split(654), 654)
    end = corner(654)
    centre = tail(0, 910)
    face(left, right, c, b, a, rev=True)
    bottom, tip, peak = tail(0, 872), tail(311, 880), tail(0, 901)
    top = tail(219, 896)
    face(bottom, tip, top, peak, mat="tail", rev=True)
    face(left, a, j, bottom, rev=True)
    face(bottom, j, tip, rev=True)
    face(tip, j, i, h, high, rev=True)
    face(centre, peak, top, high, rev=True)
    face(top, tip, high, rev=True)
    face(end, e, d, c, right, rev=True)
    face(end, HIP, f, e, rev=True)
    face(high, h, g, HIP, rev=True)
    face(HIP, g, f, rev=True)

    # Two planes from the tail panel to the bumper belt. At each
    # measured plan station solve the height, so the shelf never buckles.
    def shelf(x, d):
        return x, 654 - 0.36 * (d + tail(x, 654)[2]), -d

    belt = [shelf(0, 2135), shelf(270, 2127.4), shelf(544, 2094.5)]
    x, d = 664, 2044
    y = 654 - 0.36 * (d + left[2] + 0.12 * x)
    belt.append((x, y, -d))
    rake = (654 - y) / (d + tail(x, 654)[2])
    y = zero(lambda h: h - 654 + rake * (1943 + tail(quarter(h, 1943), 654)[2]))
    belt.append((quarter(y, 1943), y, -1943))
    face(left, belt[1], belt[0])
    face(belt[1], left, right, belt[2])
    face(right, belt[3], belt[2])
    face(right, end, belt[4], belt[3])

    # The vertical edges converge under the car. Every side of
    # the bumper and all four sides of the number plate stay planar.
    def low(p, y):
        x, h, z = p
        k = rear_side(y) / rear_side(h)
        return x * k, y, HIP[2] + (z - HIP[2]) * k

    # Intersect the third bumper fold with the plane of the painted return.
    # Keep the side limit on the rear quarter and the outlet in the insert.
    toe = (quarter(248, 1770), 248, -1770)
    lip = [low(belt[0], 396), low(belt[1], 396), low(belt[2], 375)]
    side = low(belt[4], 336)
    outer = panel(lip[2], side, toe)

    def gap(h):
        x, _, z = low(belt[3], h)
        return z - outer(x, h)[2]

    lip.extend([low(belt[3], zero(gap)), side])
    strip(lip[1:], belt[1:], rev=True)

    def plate(x, y):
        z = low(belt[0], y)[2]
        u, _, v = low(belt[1], y)
        return x, y, z + (v - z) * x / u

    l, r, s, t = [plate(x, y) for x, y in [(0, 422), (174, 422), (174, 594), (0, 594)]]
    face(l, r, s, t, mat="grille", rev=True)
    face(lip[0], lip[1], r, l, rev=True)
    face(lip[1], belt[1], s, r, rev=True)
    face(s, belt[1], belt[0], t, rev=True)

    face(R[-1], toe, lip[-1], belt[-1], end, HIP)
    return valance(lip, toe, outer(540, 316)), [centre, high]


# Centre of the recessed bore. The opposite pipe is mirrored by face().
BORE = (440, 282, -2016)


def valance(lip, toe, heel):
    """The painted corner, lower insert and exhaust share the undertray edge."""
    face(heel, toe, lip[4], lip[3], lip[2], rev=True)
    insert = panel(lip[1], lip[2], heel)
    arch = [insert(358, 297), insert(400, 354), insert(480, 354), heel]
    centre = panel(lip[0], lip[1], arch[0])(0, 306)
    face(centre, arch[0], lip[1], lip[0], mat="trim", rev=True)
    face(lip[1], *arch[:2], lip[2], mat="trim", rev=True)
    face(lip[2], *arch[1:], mat="trim", rev=True)

    # Extend the sleeve to the floor. Each diagonal on the round mouth
    # tapers to one corner at the root, entirely inside the rim in rear view.
    x, y, z = BORE
    angles = [(i + 0.5) * pi / 4 for i in range(8)]
    rim = [(x + 47 * cos(t), y + 47 * sin(t), z - 21) for t in angles]
    rim.append(rim[0])
    a, b = (x - 40, y + 19, -1934), (x + 40, y + 19, -1934)
    c, d = (x - 40, y - 19, -1934), (x + 40, y - 19, -1934)
    strip(arch, [a, a, b, b], "grille")
    strip(rim, [b, b, a, a, c, c, d, d, b], "surround")
    for p, q in pairwise(rim):
        face(BORE, q, p, mat="trim")
    return [centre, arch[0], a, c, d, b, heel, toe]


def shelf(x, d):
    return (x, 941 + (d - 840) * 19 / 677, -d)


RAIN_RAIL = [shelf(0, 1390), shelf(483, 1320), shelf(648, 1161)]


def sides(front, rear):
    p0, p1, p2, end = front
    b = (front_side(777, 840), 777, 840)
    c = (875, 815, -840)
    # The wing planes include all vertices of the arch cut-outs.
    face(end, F[2], F[3], F[4])
    face(b, end, F[4], F[5])
    face(b, *F[5:])
    face(F[-1], R[0], c, b)
    face(c, R[0], R[1], R[2], R[3], R[4])
    face(c, R[4], R[5], HIP)
    face(HIP, *R[5:])

    # Continue the two bonnet planes through their intersection with the
    # outer lamp plane. This keeps the brow clean even under grazing light.
    cross = 0.425

    def fall(p):
        return (p[1] - b[1] + cross * (p[0] - b[0])) / (p[2] - b[2])

    def fold(y, z, rake):
        return b[0] + (b[1] + rake * (z - b[2]) - y) / cross, y, z

    def ridge_at(z):
        return fold(bonnet(z), z, fall(end))

    def signed_gap(d):
        x, y, z = ridge_at(1400 + d)
        return head(x, y)[2] - z

    v = ridge_at(1400 + zero(signed_gap))
    assert v[0] > 485
    u = (0, *v[1:])
    w = (0, 882, 840)
    x = fold(882, 840, fall(end))
    face(p0, p1, p2, v, u)
    face(p2, end, v)
    face(u, v, x, w)
    face(v, end, b, x)

    # Match the measured wrap at the foot of the windscreen. Place
    # the third station on the intersection of both cowl planes.
    foot = (733, 867, 245)

    def crown(z):
        return 882 + 0.022 * (840 - z)

    bend = fold(crown(397), 397, fall(foot))
    cowl = [(0, crown(565), 565), (387, crown(521), 521), bend, foot]
    face(w, x, *reversed(cowl[:-1]))
    face(x, b, foot, bend)
    # The upper door rail and rear quarter meet at the cockpit edge.
    rx = 875 - (960 - 815 + 0.212 * (1517 + HIP[2])) / SLOPE
    back = [(0, 941, -840), (875 - (875 - rx) * 126 / 145, 941, -840)]
    face(cowl[-1], b, c, back[1])

    # The deck rolls down in one plane to the boot lid.
    ridge = (rx, 960, -1517)
    deck = [(0, 960, -1517), ridge]
    face(back[1], c, HIP, ridge)
    face(ridge, HIP, rear[1])
    # Split the rain rail out of the deck itself. The dark recess is
    # visible through either rear window and between the roll hoops.
    centre, heel, corner = RAIN_RAIL
    face(*back, heel, centre, mat="trim")
    face(back[1], corner, heel, mat="trim")
    face(back[1], ridge, corner)
    face(corner, ridge, heel)
    face(heel, ridge, deck[0], centre)
    strip(deck, rear)
    return cowl, back


def undertray(lip, back):
    s = "trim"
    ends = []
    for arch, x, y0, y1 in [(F, 410, 708, 737), (R, 487, 748, 742)]:
        p, q = [(x, y, z) for _, y, z in (arch[0], arch[-1])]
        ends.extend((p, q))
        a, b = (x, y0, p[2]), (x, y1, q[2])
        face(p, arch[0], arch[1], a, mat=s, rev=True)
        face(a, *arch[1:5], mat=s, rev=True)
        face(a, arch[4], b, mat=s, rev=True)
        face(b, *arch[4:-1], mat=s, rev=True)
        face(q, b, arch[-2], arch[-1], mat=s, rev=True)
        face(p, a, b, q, mat=s, rev=True)
    f0, f1, r0, r1 = ends
    face(f0, *lip, mat=s, rev=True)
    face(r1, *back, R[-1], mat=s)
    face(f1, F[-1], R[0], r0, mat=s, rev=True)
    face(lip[0], f0, f1, r0, r1, back[0], mat=s, rev=True)


def cockpit(cowl, back):
    # An open tub behind the curved windscreen base.
    mat = "trim"
    dash = [(0, 831, 133), (591, 831, 133)]
    floor = [(591, 334, 133), (591, 334, -735)]
    face(dash[0], dash[1], cowl[1], cowl[0], mat=mat, rev=True)
    face(dash[1], cowl[-1], cowl[2], cowl[1], mat=mat, rev=True)
    # Span the footwell without a seam down the middle.
    l, r = floor
    lf, lr = (-l[0], *l[1:]), (-r[0], *r[1:])
    PARTS[mat].extend([(lf, dash[0], l), (l, r, lr), (l, lr, lf)])
    face(l, dash[0], dash[1], mat=mat)
    face(dash[1], l, r, cowl[-1], mat=mat, rev=True)
    face(cowl[-1], r, back[1], mat=mat, rev=True)
    face(r, back[1], back[0], mat=mat)
    PARTS[mat].append((lr, r, back[0]))


def build():
    PARTS.clear()
    lip, front = nose()
    back, rear = stern()
    cowl, seat = sides(front, rear)
    undertray(lip, back)
    cockpit(cowl, seat)
    validate_shell()
    cabin(cowl, seat)
    return [cowl[-1], seat[1]]


# Both roofs pick up the trailing edge of the windscreen and the door sash.
HEADER = [(0, 1240, -64), (277, 1237, -81), (525, 1230, -128), (583, 1203, -154)]
SASH = [(670, 1007, 47), (730, 875, 128)]


def cabin(cowl, rail):
    # Four stations describe the wrap of the glass and follow the
    # intermediate arcs of the frame just behind the bonnet.
    base = [(0, 899, 498), (303, 896, 473), (522, 888, 401), (693, 877, 253)]
    pane = [(0, 1211, 28), (263, 1208, 3), (487, 1201, -54), (545, 1173, -93)]
    brow = [(0, 1236, -22), (277, 1233, -47), (525, 1224, -103), (589, 1198, -135)]
    strip(cowl, base, "frame")
    strip(base, pane, "glass")
    strip(pane, brow, "frame")
    strip(brow, HEADER, "frame")
    strip(HEADER, pane, "frame")
    foot = (732, 870, 199)
    face(cowl[-1], brow[-1], pane[-1], base[-1], mat="frame")
    face(cowl[-1], foot, brow[-1], mat="frame")
    face(base[-1], pane[-1], HEADER[-1], SASH[0], foot, mat="frame")
    face(brow[-1], foot, SASH[0], HEADER[-1], mat="frame")
    # Fixed triangular holder by the door mirror. Glass slides behind it.
    face(foot, SASH[1], SASH[0], mat="frame")

    # The folded hood wraps around the hoops. Its rear seal stays put.
    front = [shelf(0, 980), shelf(451, 980), rail[1]]
    roll = [(0, 998, -1160), (459, 990, -1129), (652, 976, -1024)]
    strip(front, roll, "folded")
    strip(roll, RAIN_RAIL, "folded")
    face(front[-1], RAIN_RAIL[-1], roll[-1], mat="folded")
    # Integral headrests above the wider shoulders of the seat backs.
    base = [(115, 419, -608), (485, 419, -608)]
    waist = [(139, 870, -730), (461, 870, -730)]
    top = [(209, 1072, -785), (391, 1072, -785)]
    back = [(180, 1026, -861), (420, 1026, -861)]
    strip(base, waist, "seat")
    strip(waist, top, "seat")
    strip(top, back, "seat")
    face(base[0], waist[0], top[0], back[0], mat="seat")
    face(base[1], back[1], top[1], waist[1], mat="seat")
    face(*base, (464, 416, -210), (136, 416, -210), mat="seat", rev=True)
    # Outer shell and inner return of each hoop. Keep the centre open.
    outer = [
        (166, 941, -954),
        (192, 1094, -954),
        (300, 1143, -954),
        (408, 1094, -954),
        (434, 941, -954),
    ]
    edge = [
        (175, 941, -871),
        (197, 1091, -871),
        (300, 1138, -871),
        (403, 1091, -871),
        (425, 941, -871),
    ]
    inner = [
        (223, 941, -913),
        (237, 1057, -913),
        (300, 1088, -913),
        (363, 1057, -913),
        (377, 941, -913),
    ]
    strip(outer, edge, "bar")
    strip(outer, inner, "bar", rev=True)
    # The mirror glass is flat. A clipped nose breaks the highlight
    # lengthwise on the housing instead of radiating from a pyramid.
    rim = [
        (x, y, 43 - (x - 766) * 0.455) for x, y in [(766, 912), (946, 927), (955, 984), (788, 1006)]
    ]
    face(*rim, mat="mirror", rev=True)
    a, b, c, d = rim
    left, right = (814, 961, 133), (913, 961, 82)
    face(a, b, right, left, mat="housing")
    face(b, c, right, mat="housing")
    face(c, d, left, right, mat="housing")
    face(d, a, left, mat="housing")
    # The stem spans two crossing edges inside the door and mirror.
    # A closed wedge keeps thickness in oblique views.
    a, b = (778, 810, 137), (764, 820, 17)
    c, d = (784, 947, 52), (840, 946, 83)
    face(a, c, b, mat="trim")
    face(a, b, d, mat="trim")
    face(b, c, d, mat="trim")
    face(c, a, d, mat="trim")


def validate_shell():
    """The skin, apertures, cockpit tub and wheel wells form one closed shell."""
    from collections import Counter

    edges = Counter()
    for panels in PARTS.values():
        for tri in panels:
            edges.update(zip(tri, tri[1:] + tri[:1]))
    for (a, b), count in edges.items():
        assert count == edges[b, a] == 1, (a, b, count, edges[b, a])

    # Check both halves before adding the removable/interior pieces.
    if "bpy" in sys.modules:
        from mathutils.bvhtree import BVHTree

        vertices = {}
        panels = [
            [vertices.setdefault(p, len(vertices)) for p in face]
            for group in PARTS.values()
            for face in group
        ]
        tree = BVHTree.FromPolygons(list(vertices), panels, all_triangles=True)
        for i, j in tree.overlap(tree):
            if i < j:
                assert not set(panels[i]).isdisjoint(panels[j]), ("intersection", i, j)


def exhaust_chart(mesh, trim):
    """Map the lip and the dark throat along the recessed facets, without a second tube."""
    import bpy

    # The first swatch stays white for uncharted parts in the traffic batch.
    # The rest of the trim uses the same solid colour as the game.
    bands = [(4, 0xFFFFFF), (16, 0x212832), (46, 0x010203), (57, 0x111820),
             (60, 0xC9CFD3), (64, 0xE3E7EA)]
    width = bands[-1][0]
    chart = dict(size=[width, 1], plain=[10, 0.5], colors=[colour for _, colour in bands],
                 rows=[[1, *(v for i, (end, _) in enumerate(bands) for v in (end, i))]], faces=[])
    uv = mesh.uv_layers.new(name="Trim")
    polys = (p for p in mesh.polygons if p.material_index == trim)
    for i, (poly, tri) in enumerate(zip(polys, PARTS["trim"], strict=True)):
        centre = [(abs(x), y, z) == BORE for x, y, z in tri]
        coords = [(22 if inner else 62, 0.5) for inner in centre] if any(centre) else [chart["plain"]] * 3
        if any(centre):
            chart["faces"].append([i, *(v for pair in coords for v in pair)])
        for loop, (u, v) in zip(poly.loop_indices, coords):
            uv.data[loop].uv = (u / width, v)
    assert len(chart["faces"]) == 16

    # Pack the same swatches in the Blender scene for material preview.
    image = bpy.data.images.new("AP1 finisher", width=width, height=1, alpha=False)
    pixels = []
    for end, colour in bands:
        rgb = [(colour >> s & 255) / 255 for s in (16, 8, 0)]
        pixels.extend((rgb + [1]) * (end - len(pixels) // 4))
    image.pixels[:] = pixels
    image.pack()
    mat = mesh.materials[trim]
    if mat.node_tree is None:
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    texture.extension = "EXTEND"
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    mat.node_tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    return chart


def blender_export(out):
    import bpy

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    # Local horizontal and vertical axes of each drawing in Blender coordinates.
    # u0,v0 denote the axle midpoint and road, or the centre line in plan.
    scales = json.loads((ROOT / "docs/calibration.json").read_text())["views"]
    drawings = [
        ("side", (1.10, 0, 0), (pi / 2, 0, pi / 2)),
        ("front", (0, -2.25, 0), (pi / 2, 0, 0)),
        ("rear", (0, 2.25, 0), (pi / 2, 0, pi)),
        ("top", (0, 0, 1.4), (0, 0, pi / 2)),
    ]
    for name, origin, rot in drawings:
        width, height, u, v, pixels, mm = scales[name]
        px = pixels / mm
        bpy.ops.object.empty_add(type="IMAGE", location=origin, rotation=rot)
        ref = bpy.context.object
        ref.name = "AP1 / " + name
        ref.data = bpy.data.images.load(str(ROOT / (name + ".png")))
        w, h = ref.data.size
        assert (w, h) == (width, height), name
        ref.empty_display_size = max(w, h) / px / 1000
        ref.empty_image_offset = (-u / w, v / h - 1)
        ref.empty_image_depth = "FRONT"
        ref.show_empty_image_only_axis_aligned = True
        ref.show_empty_image_perspective = False
        ref.empty_image_side = "FRONT"
        ref.color[3] = 0.48
        ref.data.pack()
        ref.data.filepath = "//../" + name + ".png"

    belt = build()
    vertices = {}
    indices = []
    keys = []
    for k, faces in PARTS.items():
        for tri in faces:
            indices.append([vertices.setdefault(tuple(p), len(vertices)) for p in tri])
            keys.append(k)
    mesh = bpy.data.meshes.new("GH-AP1")
    mesh.from_pydata([(x / 1000, -z / 1000, y / 1000) for x, y, z in vertices], [], indices)
    assert not mesh.validate()
    obj = bpy.data.objects.new("Honda S2000 / 1999", mesh)
    scene.collection.objects.link(obj)
    palette = {
        "paint": 0xC32E27,
        "housing": 0xC32E27,
        "trim": 0x212832,
        "grille": 0x10151A,
        "surround": 0xADB6BC,
        "frame": 0x1C2128,
        "glass": 0x879EAA,
        "folded": 0x252932,
        "mirror": 0x667785,
        "seat": 0x333942,
        "bar": 0x262B35,
        "head": 0xFFFFFF,
        "tail": 0xE32032,
    }
    for key, color in palette.items():
        mat = bpy.data.materials.new(key)
        mat.diffuse_color = [((color >> s & 255) / 255) ** 2.2 for s in (16, 8, 0)] + [
            0.45 if key == "glass" else 1
        ]
        mesh.materials.append(mat)
    xyz = [round(v * 1000, 3) for x, mz, y in (p.co for p in mesh.vertices) for v in (x, y, -mz)]
    result = {"xyz": xyz}
    for face, key in zip(mesh.polygons, keys):
        assert face.area > 0, (key, face.index)
        face.material_index = list(palette).index(key)
        face.use_smooth = key == "glass"
        result.setdefault(key, []).extend(face.vertices)
    chart = exhaust_chart(mesh, list(palette).index("trim"))
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.shading.color_type = "MATERIAL"
            view.region_3d.view_location = (0, 0, 0.65)
            view.region_3d.view_distance = 5.6
    bpy.context.preferences.filepaths.save_version = 0
    obj["wheelbase_mm"] = 2400
    obj["body_triangles"] = len(mesh.polygons)
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "AP1.blend"), compress=True)
    data = [
        "// Honda S2000 (1999) · reference/blueprints/Honda-S2000-AP1/docs/model.py",
        "// Millimetres. +Y up, +Z forward, axle centres at ±1200.",
        "export const s2000Mesh={",
    ]
    for key, values in result.items():
        data.append(f"  {key}:[")
        for i in range(0, len(values), 24):
            data.append(
                "    "
                + ",".join(
                    f"{v:g}" if isinstance(v, int) else str(v).removesuffix(".0")
                    for v in values[i : i + 24]
                )
                + ","
            )
        data.append("  ],")
    data.append("};")
    data.append("export const s2000Trim=" + json.dumps(chart, separators=(",", ":")) + ";")
    for name, row in [("Header", HEADER), ("Sash", SASH), ("RainRail", RAIN_RAIL), ("Belt", belt)]:
        data.append(
            "export const s2000"
            + name
            + "="
            + json.dumps([[round(v, 3) for v in p] for p in row], separators=(",", ":"))
            + ";"
        )
    (out / "s2000-mesh.mjs").write_text("\n".join(data) + "\n")
    print("AP1", len(indices), {k: len(v) for k, v in PARTS.items()})


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :]
    blender_export(Path(args[0]).resolve())
