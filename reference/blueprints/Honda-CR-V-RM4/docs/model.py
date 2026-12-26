"""2012 Honda CR-V 24G 4WD (DBA-RM4, pre-facelift JDM) — Blender Python model script.

Run through workspace wrapper on macOS:
  python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 \
      -P reference/blueprints/Honda-CR-V-RM4/docs/model.py -- <output_dir>

Coordinates in source points are millimetres in game convention: x lateral (symmetric shell),
y up above ground, z forward toward front bumper. Game convention uses axles at z = ±1310 mm.
The editable Blender scene uses metres with (X, Y, Z) = (x/1000, -z/1000, y/1000) so +Z is up.
Pure geometry can also be pre-checked without Blender: python3 model.py -- /tmp/crv-out
"""

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

try:
    import bpy
except ImportError:
    bpy = None


# ---------------------------------------------------------------------------
# Basic vector & polygon helpers (pure Python)
# ---------------------------------------------------------------------------
def mirror(p):
    return (-p[0], p[1], p[2])


def vadd(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def vsub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def vscale(a, s):
    return (a[0] * s, a[1] * s, a[2] * s)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross3(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)


def newell(pts):
    nx = ny = nz = 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        nx += (a[1] - b[1]) * (a[2] + b[2])
        ny += (a[2] - b[2]) * (a[0] + b[0])
        nz += (a[0] - b[0]) * (a[1] + b[1])
    return (nx, ny, nz)


def ear_clip(pts3):
    n = norm(newell(pts3))
    ax = max(range(3), key=lambda i: abs(n[i]))
    if ax == 0:
        proj = [(p[1], p[2]) for p in pts3]
    elif ax == 1:
        proj = [(p[0], p[2]) for p in pts3]
    else:
        proj = [(p[0], p[1]) for p in pts3]
    area2 = sum(
        proj[i][0] * proj[(i + 1) % len(proj)][1] - proj[(i + 1) % len(proj)][0] * proj[i][1]
        for i in range(len(proj))
    )
    ccw = area2 > 0

    def cross2(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    idx = list(range(len(pts3)))
    out = []
    guard = 0
    while len(idx) > 3 and guard < 5000:
        guard += 1
        clipped = False
        best_k, best_cost = None, None
        for k in range(len(idx)):
            i0, i1, i2 = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = proj[i0], proj[i1], proj[i2]
            cr = cross2(a, b, c)
            if (ccw and cr <= 1e-7) or (not ccw and cr >= -1e-7):
                continue
            ok = True
            for j in idx:
                if j in (i0, i1, i2):
                    continue
                p = proj[j]
                c1, c2, c3 = cross2(a, b, p), cross2(b, c, p), cross2(c, a, p)
                if (ccw and c1 >= -1e-7 and c2 >= -1e-7 and c3 >= -1e-7) or (
                    not ccw and c1 <= 1e-7 and c2 <= 1e-7 and c3 <= 1e-7
                ):
                    ok = False
                    break
            if ok:
                e1 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
                e2 = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2
                e3 = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2
                cost = max(e1, e2, e3) * 1000.0 + (e1 + e2 + e3)
                if best_cost is None or cost < best_cost:
                    best_cost, best_k = cost, (k, i0, i1, i2)
        if best_k is not None:
            k, i0, i1, i2 = best_k
            out.append((pts3[i0], pts3[i1], pts3[i2]))
            idx.pop(k)
            clipped = True
        if not clipped:
            raise RuntimeError("ear_clip stuck")
    if len(idx) == 3:
        out.append(tuple(pts3[i] for i in idx))
    return out


def on_segment_strict(p, a, b, tol=0.1):
    ab = vsub(b, a)
    l2 = dot(ab, ab)
    if l2 < 1e-9:
        return False
    t = dot(vsub(p, a), ab) / l2
    if t <= 1e-6 or t >= 1 - 1e-6:
        return False
    proj = vadd(a, vscale(ab, t))
    return dot(vsub(p, proj), vsub(p, proj)) < tol * tol


class Mesh:
    def __init__(self):
        self.xyz = []
        self.ids = {}
        self.tris = []

    def vid(self, p):
        key = (round(p[0] * 20), round(p[1] * 20), round(p[2] * 20))
        if key not in self.ids:
            self.ids[key] = len(self.xyz)
            self.xyz.append((key[0] / 20.0, key[1] / 20.0, key[2] / 20.0))
        return self.ids[key]

    def tri(self, group, a, b, c, tag=""):
        i, j, k = self.vid(a), self.vid(b), self.vid(c)
        assert len({i, j, k}) == 3, (group, tag, a, b, c)
        pa, pb, pc = self.xyz[i], self.xyz[j], self.xyz[k]
        n = cross3(vsub(pb, pa), vsub(pc, pa))
        assert dot(n, n) > 1e-4, (group, tag, a, b, c)
        self.tris.append((group, (i, j, k)))

    def symmetric_triangle(self, group, a, b, c, tag):
        self.tri(group, a, b, c, tag)
        self.tri(group, mirror(c), mirror(b), mirror(a), tag)

    def sympoly(self, group, pts, tag=""):
        for a, b, c in ear_clip(pts):
            self.symmetric_triangle(group, a, b, c, tag)

    def quad(self, group, a, b, c, d, tag="", paired=False):
        n1, n2 = cross3(vsub(b, a), vsub(c, a)), cross3(vsub(c, a), vsub(d, a))
        m1, m2 = cross3(vsub(c, b), vsub(d, b)), cross3(vsub(d, b), vsub(a, b))
        s1 = dot(n1, n2) / (math.sqrt(dot(n1, n1)) * math.sqrt(dot(n2, n2)) + 1e-9)
        s2 = dot(m1, m2) / (math.sqrt(dot(m1, m1)) * math.sqrt(dot(m2, m2)) + 1e-9)
        tris = [(a, b, c), (a, c, d)] if s1 >= s2 else [(b, c, d), (b, d, a)]
        emit = self.symmetric_triangle if paired else self.tri
        for t in tris:
            emit(group, *t, tag=tag)

    def squad(self, group, a, b, c, d, tag=""):
        self.quad(group, a, b, c, d, tag, paired=True)

    def sbridge(self, group, A, B, tag=""):
        assert len(A) == len(B), (tag, len(A), len(B))
        for j in range(len(A) - 1):
            self.squad(group, A[j], A[j + 1], B[j + 1], B[j], tag=tag)

    def orient_outward(self):
        tmap = {i: list(t) for i, (g, t) in enumerate(self.tris)}
        edge_faces = defaultdict(list)
        for i, t in tmap.items():
            for k in range(3):
                a, b = t[k], t[(k + 1) % 3]
                edge_faces[(min(a, b), max(a, b))].append((i, a, b))
        adj = defaultdict(list)
        for fl in edge_faces.values():
            if len(fl) != 2:
                continue
            (i, a1, _b1), (j, a2, _b2) = fl
            same = a1 == a2
            adj[i].append((j, same))
            adj[j].append((i, same))
        seen = {}
        comps = []
        for start in list(tmap.keys()):
            if start in seen:
                continue
            comp = []
            seen[start] = False
            q = [start]
            while q:
                u = q.pop()
                comp.append(u)
                for v, same in adj[u]:
                    want = seen[u] ^ same
                    if v not in seen:
                        seen[v] = want
                        q.append(v)
            comps.append(comp)
        for comp in comps:
            for i in comp:
                if seen[i]:
                    t = tmap[i]
                    self.tris[i] = (self.tris[i][0], (t[0], t[2], t[1]))
            vol = 0.0
            for i in comp:
                _g, t = self.tris[i]
                a, b, c = (self.xyz[v] for v in t)
                vol += dot(a, cross3(b, c)) / 6.0
            if vol < 0:
                for i in comp:
                    t = self.tris[i][1]
                    self.tris[i] = (self.tris[i][0], (t[0], t[2], t[1]))


def edge_use_map(m):
    uses = defaultdict(list)
    for _, t in m.tris:
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            uses[(min(a, b), max(a, b))].append(1 if a < b else -1)
    return uses


# Sections run from the centreline to the shoulder. Each material boundary
# is a shared edge. The apertures and inner arches are part of the shell.
def cabin(m):
    frame = [
        (855, 1100, 1040),
        (739, 1410, 510),
        (640, 1590, 150),
        (638, 1645, -330),
        (642, 1638, -1140),
        (585.35, 1591.05, -1752),
        (678.7, 1337.95, -2014.05),
        (826.95, 1090.55, -1807.1),
        (825, 1168, -1310),
        (851, 1124, -260),
    ]
    window = [
        (838 - 0.345 * (y - 1100), y, z)
        for z, y in [
            (940, 1126),
            (435, 1430),
            (80, 1554),
            (-363, 1592),
            (-965, 1583),
            (-1434, 1505),
            (-1740, 1375),
            (-1455, 1241),
            (-1290, 1212),
            (-260, 1166),
        ]
    ]
    m.sbridge("frame", frame + frame[:1], window + window[:1], "pillars")
    m.sympoly("glass", window, "side glass")
    cowl = [(0, 1160, 1220), (741, 1157, 1146)]
    middle = [(0, 1440, 750), (656, 1400, 555)]
    header = [(0, 1617, 298), frame[2]]
    m.sbridge("glass", cowl, middle)
    m.sbridge("glass", middle, header)
    m.squad("paint", frame[0], frame[1], middle[1], cowl[1])
    m.sympoly("paint", [frame[1], frame[2], middle[1]])
    for i, centre in enumerate([(0, 1685, -330), (0, 1678, -1140), (0, 1623, -1804)], 3):
        row = [centre, frame[i]]
        m.sbridge("roof", header, row)
        header = row
    return frame, window, cowl, header


def nose(m, cowl, corner):
    # Front and quarter references 054 and 003. The lamp runs above the
    # outside corner of the grille and turns back over the front arch.
    brow, notch = (300, 901, 2118), (410.05, 904.15, 2086.1)
    # Refit against the inboard lamp corner after matching the wheel ellipses.
    step = (442.45, 933, 2037.1)
    sweep = (722.5, 991.85, 1751)
    tip = (806.45, 1036.2, 1538.5)

    # Fit each strip to a plane before rounding to the 0.05 mm vertex grid.
    # A highlight should follow the hood crease, not a triangle diagonal.
    crown = [(0, 1029.8, 1811.05), (490.8, 1021, 1793.05)]
    roll = [(0, 974.35, 1998.5), (345.45, 955.15, 2029.8)]
    m.sbridge("paint", cowl, crown)
    m.sbridge("paint", crown, roll)
    m.sympoly("paint", [roll[0], roll[1], brow])
    m.tri("paint", roll[0], brow, mirror(brow))
    m.squad("paint", roll[1], step, notch, brow)
    m.squad("paint", roll[1], crown[1], sweep, step)
    m.squad("paint", crown[1], cowl[1], tip, sweep)
    m.sympoly("paint", [cowl[1], corner, tip])

    # Keep the painted panels planar up to the lens. The outer crease
    # leans inwards above the fog light, where the bumper wraps around.
    def outer_crease(y):
        return 820 - 0.035 * (y - 577)

    def bumper(x, y):
        depth = 2222 - 0.2 * (y - 560)
        depth -= 0.34 * max(0, min(x, 660) - 300)
        depth -= max(0, x - 660)
        depth -= 2.10 * max(0, x - outer_crease(y))
        return (x, y, depth)

    lip, lower = bumper(300, 662), bumper(345, 680)
    lens = [bumper(470.25, 773.95), bumper(660, 820.3), bumper(outer_crease(854.3), 854.3), bumper(854.95, 896.75)]
    wing = (538.7, 906.9, 2006.8)
    elbow = (503.5, 817.05, 2077.5)
    # Run the diagonal from the lamp notch to the lower lip so the graphite
    # sides taper into the black opening without an extra strip of geometry.
    m.quad("grille", brow, lip, mirror(lip), mirror(brow))
    m.sympoly("grille", [brow, notch, lip])
    m.sympoly("grilleSide", [notch, lower, lip])
    m.squad("grilleSide", notch, wing, elbow, lens[0])
    m.sympoly("grilleSide", [notch, lens[0], lower])

    # One bend between the grille step and the tip. The lens shares
    # both upper edges with the hood and its return with the fender.
    m.sympoly("head", [notch, step, wing])
    m.sympoly("head", [step, sweep, wing])
    m.squad("head", wing, sweep, lens[2], lens[1])
    m.sympoly("head", [wing, lens[1], elbow])
    m.sympoly("head", [elbow, lens[1], lens[0]])
    m.squad("head", sweep, tip, lens[3], lens[2])

    # The painted strip rises behind the number plate to keep the plate
    # clear of the bumper without increasing the front overhang.
    waist = [
        bumper(0, 600),
        bumper(300, 560),
        bumper(410, 547),
        bumper(493, 584),
        bumper(660, 596),
        bumper(820, 577),
    ]
    skirt = [bumper(605, 424), bumper(660, 419), bumper(846, 421), bumper(874, 445)]
    turn = bumper(873, 744)
    m.sympoly("paint", [lip, waist[0], waist[1]])
    m.tri("paint", waist[0], lip, mirror(lip))
    m.sympoly("paint", [lip, lower, lens[0], lens[1], *reversed(waist[1:5])])
    m.squad("paint", lens[1], lens[2], waist[5], waist[4])
    m.sympoly("paint", [*lens[2:], turn, skirt[3], skirt[2], waist[5]])
    m.sympoly("grille", [*waist[2:5], skirt[1], skirt[0]])
    m.squad("grille", waist[4], waist[5], skirt[2], skirt[1])
    chin = [(0, 357, 2199.65), (300, 357, 2210), (454, 357, 2160)]
    base = [(0, 267, 2110), (620, 267, 2030), (866, 282, 1786)]
    m.sbridge("trim", waist[:2], chin[:2])
    m.squad("trim", waist[1], waist[2], chin[2], chin[1])
    m.squad("trim", waist[2], skirt[0], skirt[1], chin[2])
    m.squad("trim", skirt[2], skirt[3], base[2], base[1])
    m.squad("trim", chin[2], skirt[1], skirt[2], base[1])
    m.sbridge("trim", chin[:2], base[:2])
    m.sympoly("trim", [chin[1], chin[2], base[1]])
    return [tip, lens[-1], turn, skirt[-1], base[-1]], base


def hatch(m, F, rail):
    # Honda 002, 044, 055 and 061. The red lens narrows at the D-pillar
    # before turning onto the quarter panel above the wheel.
    spoiler = [(0, 1598, -1998), (523.7, 1552.25, -1920.25)]
    top = [(0, 1549, -1940), (515.3, 1520, -1880.05)]
    glass_centre = (0, 1385, -2140)
    window_edge = (648.2, 1214, -2185.6)
    sill = [(354, 1100, -2216), (444, 1181, -2194.4), (653.65, 1181, -2194.4)]
    m.sbridge("roof", rail, spoiler)
    m.sbridge("trim", spoiler, top)
    # 044 and 055 show the glass ending just below the wiper. Reuse the
    # lower six triangles for the black plastic panel around the badge.
    m.squad("glass", top[0], top[1], window_edge, glass_centre)
    m.tri("glass", glass_centre, window_edge, mirror(window_edge))
    m.sympoly("tailgateTrim", [window_edge, sill[2], sill[1]])
    m.quad("tailgateTrim", window_edge, sill[1], mirror(sill[1]), mirror(window_edge))
    m.quad("tailgateTrim", sill[1], sill[0], mirror(sill[0]), mirror(sill[1]))
    elbow = (727.2, 1181.7, -2139.05)
    bend = (782.9, 1098.15, -2025.2)
    foot = [(657, 1050, -2205), (786.55, 1051.65, -2107.45), (830.95, 1051.65, -1870.9)]
    m.sympoly("tail", [spoiler[1], F[5], top[1]])
    m.squad("tail", top[1], F[5], F[6], window_edge)
    m.squad("tail", window_edge, F[6], elbow, sill[2])
    m.squad("tail", elbow, F[6], F[7], bend)
    # Keep the factory clear section independently selectable for a future two-tone lens.
    m.squad("tailClear", sill[2], elbow, foot[1], foot[0])
    m.sympoly("tailClear", [elbow, bend, foot[1]])
    m.squad("tailClear", bend, F[7], foot[2], foot[1])

    # The black panel dips above the plate. The outer panel returns to
    # a shallow step just above the bumper.
    inset, corner = (286, 864, -2223.6), (723.25, 864, -2223.6)
    ledge = [(675.45, 793, -2285.35), (829.9, 798.4, -2167.85), (893.65, 806.45, -1818.8)]
    seam = [(664, 597, -2313), (824.4, 571.7, -2194), (894.55, 492.95, -1808)]
    base = [(648, 318, -2208), (831, 318, -2040)]
    m.sympoly("paint", [sill[0], sill[1], inset])
    m.quad("paint", sill[0], inset, mirror(inset), mirror(sill[0]))
    m.sympoly("paint", [sill[1], sill[2], foot[0]])
    m.squad("paint", sill[1], foot[0], corner, inset)
    m.sympoly("paint", [inset, corner, ledge[0]])
    m.quad("paint", inset, ledge[0], mirror(ledge[0]), mirror(inset))
    # Keep the five points around the outer edge of the step coplanar.
    m.sympoly("paint", [foot[0], corner, ledge[1]])
    m.sympoly("paint", [corner, ledge[0], ledge[1]])
    m.sympoly("paint", [foot[0], foot[1], ledge[1]])
    m.squad("paint", foot[1], foot[2], ledge[2], ledge[1])
    m.sbridge("paint", ledge, seam)
    m.quad("paint", ledge[0], seam[0], mirror(seam[0]), mirror(ledge[0]))
    m.squad("trim", seam[0], seam[1], base[1], base[0])
    m.quad("trim", seam[0], base[0], mirror(base[0]), mirror(seam[0]))
    return [foot[-1], ledge[-1], seam[-1], seam[1]], base


def arch(m, zc):
    # Eight lip stations turn into a four-corner inboard well. The well
    # widens inwards to accommodate the front tyre at full steering lock.
    def ring(profile):
        return [(x, y, zc + dz) for x, y, dz in profile] + [(x, y, zc - dz) for x, y, dz in reversed(profile)]

    outer = ring([(910, 454, 461), (910, 662, 397), (910, 820, 260), (910, 882, 91)])
    inner = ring([(899, 310, 420), (903, 599, 363), (905, 742, 232), (906, 803, 78)])
    well = ring([(415, 232, 462), (415, 887, 462)])
    m.sbridge("trim", outer, inner, "arch cladding")
    m.squad("trim", inner[0], inner[1], well[1], well[0])
    m.sympoly("trim", [well[1], *inner[1:4]])
    m.squad("trim", well[1], inner[3], inner[4], well[2])
    m.sympoly("trim", [well[2], *inner[4:7]])
    m.squad("trim", well[2], inner[6], inner[7], well[3])
    m.sympoly("trim", well)
    return outer, inner, well


def sides(m, F, front, rear, front_base, rear_base):
    fa, fo, fi = arch(m, 1310)
    ra, ro, ri = arch(m, -1310)
    tip, lamp, turn, skirt, base = front
    hip = [lamp, (910, 950.3, 1240), (910, 1022, 120), (910, 1098, -1280), rear[0]]
    m.squad("paint", tip, F[0], hip[1], lamp)
    m.sbridge("paint", [F[9], F[8], F[7]], hip[2:], "belt line")
    # A short wedge growing directly from the belt just below the side glass.
    a, b, c = (856, 1096, 720), (856, 1096, 590), (870, 1067, 640)
    m.squad("paint", F[0], F[9], b, a)
    m.squad("paint", F[9], hip[2], c, b)
    m.sympoly("paint", [hip[2], hip[1], c])
    m.squad("paint", hip[1], F[0], a, c)
    p, q, r, s = (873, 1265, 551), (1022, 1266, 580), (1040, 1157, 597), (980, 1235, 735)
    m.squad("mirror", b, p, q, r)
    m.sympoly("housing", [p, q, s])
    m.sympoly("housing", [q, r, s])
    m.squad("housing", a, b, p, s)
    m.sympoly("trim", [b, c, r])
    m.sympoly("trim", [c, s, r])
    m.sympoly("housing", [c, a, s])
    m.sympoly("paint", [lamp, turn, skirt, *fa[:4], hip[1]])
    m.sympoly("paint", [hip[1], *fa[3:6], hip[2]])
    m.sympoly("paint", [hip[2], *ra[2:5], hip[3]])
    m.sympoly("paint", [hip[3], *ra[4:], rear[2], rear[1], rear[0]])
    m.sympoly("paint", [hip[2], *fa[5:], *ra[:3]])
    m.squad("trim", fa[-1], ra[0], ro[0], fo[-1])
    m.sympoly("trim", [fa[0], fo[0], base, skirt])
    # Reuse the lower arch corner at the bumper instead of a separate
    # short edge. Its two triangles per side now define the lens bend.
    m.squad("trim", rear[3], rear[2], ro[-1], rear_base[1])
    m.sympoly("trim", [ra[-1], ro[-1], rear[2]])
    m.squad("trim", fo[-1], ro[0], ri[0], fi[-1])
    m.sympoly("trim", [*front_base, fo[0], fi[0]])
    m.tri("trim", front_base[0], fi[0], mirror(fi[0]))
    m.sympoly("trim", [*rear_base, ro[-1], ri[-1]])
    m.quad("trim", rear_base[0], ri[-1], mirror(ri[-1]), mirror(rear_base[0]))
    for a, b in [(fi[0], fi[-1]), (fi[-1], ri[0]), (ri[0], ri[-1])]:
        m.quad("trim", a, b, mirror(b), mirror(a))


def details(m):
    # A plain outline on each end, with no internal logo or grille bars.
    def badge(y, z, slope, scale, sign):
        def rim(width, height):
            return [
                (x * scale, y + h * scale, z + slope * h * scale)
                for x, h in [(-width, height), (width, height), (width - 9, -height), (9 - width, -height)]
            ]

        a, b = rim(78, 55), rim(66, 43)
        if sign == 1:
            a, b = b, a
        for i in range(4):
            m.quad("chrome", a[i - 1], a[i], b[i], b[i - 1])

    badge(785, 2163, -0.35, 1, 1)
    # Match the black plastic panel, with a small clearance for the badge.
    badge(1158, -2204.55, 76 / 285, 0.57, -1)
    m.quad("grille", (-166, 448, 2222), (166, 448, 2222), (166, 600, 2222), (-166, 600, 2222))
    m.quad("grille", (-165, 875, -2227.25), (-165, 1030, -2222.25), (165, 1030, -2222.25), (165, 875, -2227.25))
    m.sympoly(
        "fog",
        [
            (710 + x, 512 + y, 2067 - x - 0.2 * y)
            for x, y in [(44, 0), (22, 40), (-22, 40), (-44, 0), (-22, -40), (22, -40)]
        ],
    )


def verify_shell_python(m):
    uses = edge_use_map(m)
    non2 = [e for e, u in uses.items() if len(u) != 2]
    bad_dir = [e for e, u in uses.items() if len(u) == 2 and sum(u) != 0]
    bverts = set()
    for e in uses:
        bverts.update(e)
    tj = 0
    for a, b in uses:
        pa, pb = m.xyz[a], m.xyz[b]
        for v in bverts:
            if v != a and v != b and on_segment_strict(m.xyz[v], pa, pb, tol=0.12):
                tj += 1
                break
    assert not non2, f"shell non-2-use edges: {len(non2)} e.g. {[m.xyz[i] for i in non2[0]] if non2 else ''}"
    assert not bad_dir, f"shell inconsistent winding: {len(bad_dir)}"
    assert tj == 0, f"T-junctions in shell: {tj}"
    vol = sum(dot(m.xyz[t[0]], cross3(m.xyz[t[1]], m.xyz[t[2]])) / 6.0 for g, t in m.tris)
    assert len(bverts) - len(uses) + len(m.tris) == 2, "unexpected shell topology"
    assert vol > 1e9, f"unexpected small volume {vol}"


# ---------------------------------------------------------------------------
# Blender scene creation and export
# ---------------------------------------------------------------------------
PALETTE = {
    "paint": "e6e7e2",
    "frame": "e6e7e2",
    "roof": "e6e7e2",
    "glass": "2f4558",
    "trim": "26292e",
    "grille": "111419",
    "grilleSide": "3c3c42",
    "tailgateTrim": "111316",
    "chrome": "dfe6ec",
    "head": "f8fbff",
    "tail": "d71928",
    "tailClear": "d71928",
    "housing": "e6e7e2",
    "mirror": "6b7f91",
    "fog": "f4f8ff",
}


def write_mjs(module_path, xyz, groups_dict, roofline=None, sideglass=None, export_name="crvMesh", header_note=""):
    def arr(values, per_line):
        rows = []
        for i in range(0, len(values), per_line):
            chunk = values[i : i + per_line]
            rows.append(
                "    "
                + ",".join(str(int(round(v, 3))) if abs(v - round(v)) < 1e-6 else str(round(v, 3)) for v in chunk)
            )
        return "[\n" + ",\n".join(rows) + "\n  ]"

    glines = []
    for g, idx in groups_dict.items():
        if not idx:
            if g in ("frame", "mirror"):
                glines.append("  " + g + ":[]")
            continue
        glines.append("  " + g + ":" + arr(idx, 27))
    body_props = ",\n".join(["  xyz:" + arr([c for p in xyz for c in p], 15)] + glines)
    module = (
        "// Blender · reference/blueprints/Honda-CR-V-RM4/docs/model.py " + header_note + "\n"
        "// 单位 mm，车头朝 +Z，Y 向上，前后轮心位于 ±1310 mm。\n"
        f"export const {export_name}={{\n" + body_props + "\n};\n"
    )
    if roofline is not None:
        module += "export const crvRoofline=" + json.dumps(roofline, separators=(",", ":")) + ";\n"
    if sideglass is not None:
        module += "export const crvSideGlass=" + json.dumps(sideglass, separators=(",", ":")) + ";\n"
    Path(module_path).write_text(module, encoding="utf-8")


def mesh_from_arrays(name, xyz_rows, groups_dict, palette):
    mesh = bpy.data.meshes.new(name)
    faces, mat_names = [], []
    for g, idx in groups_dict.items():
        for i in range(0, len(idx), 3):
            faces.append((idx[i], idx[i + 1], idx[i + 2]))
            mat_names.append(g)
    mesh.from_pydata([(x / 1000.0, -z / 1000.0, y / 1000.0) for x, y, z in xyz_rows], [], faces)
    assert not mesh.validate(), "Blender repaired the mesh"
    mesh.update()
    from mathutils.bvhtree import BVHTree

    tree = BVHTree.FromPolygons(xyz_rows, faces, all_triangles=True)
    overlaps = [(i, j) for i, j in tree.overlap(tree) if i < j and set(faces[i]).isdisjoint(faces[j])]
    assert not overlaps, f"Intersecting faces: {overlaps[:5]}"
    groups_sorted = sorted(set(mat_names))
    for g in groups_sorted:
        mat = bpy.data.materials.new(g)
        col = palette.get(g, "cccccc")
        mat.diffuse_color = [(int(col[i : i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4)] + [1.0]
        if g == "tailgateTrim":
            mat.roughness = 1.0
        mesh.materials.append(mat)
    remap = {g: i for i, g in enumerate(groups_sorted)}
    for poly, g in zip(mesh.polygons, mat_names):
        poly.material_index = remap[g]
        poly.use_smooth = g == "glass"
    return mesh


def body_arrays(m):
    groups_dict = {}
    for g, t in m.tris:
        groups_dict.setdefault(g, []).extend(t)
    xyz_rows = [tuple(round(c, 3) for c in p) for p in m.xyz]
    return xyz_rows, groups_dict


def run_blender(xyz, groups, out_dir):
    out_dir.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"

    refs = bpy.data.collections.new("CR-V RM4 references")
    scene.collection.children.link(refs)
    q = math.pi / 2
    views = [
        ("front", 438.5, 677.0, 803.0 / 1.82, (q, 0, 0), (0, 2.6, 0)),
        ("rear", 455.0, 684.0, 792.0 / 1.82, (q, 0, 2 * q), (0, -2.6, 0)),
        ("side", 868.64, 665.5, 1045.94 / 2.62, (q, 0, q), (-1.2, 0, 0)),
        ("top", 228.65, 112.5, 436.0 / 4.535, (0, 0, q), (0, 0, -0.04)),
    ]
    folder = Path(__file__).resolve().parents[1]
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

    obj = bpy.data.objects.new("Honda CR-V 24G", mesh_from_arrays("CR-V body", xyz, groups, PALETTE))
    scene.collection.objects.link(obj)
    obj["body_triangles"] = len(obj.data.polygons)
    obj["wheelbase_mm"] = 2620
    obj["axle_track_mm"] = 1565
    obj["prototype"] = "Honda CR-V 24G (DBA-RM4) 2012 JDM pre-facelift, K24A 190PS 5AT AWD"
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.shading.color_type = "MATERIAL"
            view.region_3d.view_location = (0, 0, 0.85)
            view.region_3d.view_distance = 6.8
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for photo in refs.objects:
        photo.data.filepath = "//../" + photo.name + ".png"
    bpy.ops.wm.save_as_mainfile(filepath=str(out_dir / "CR-V.blend"), compress=True)


def export_all(out_dir, m, roofline, sideglass):
    out_dir.mkdir(parents=True, exist_ok=True)
    xyz, groups = body_arrays(m)
    tris = sum(len(v) for v in groups.values()) // 3
    print(f"body triangles: {tris}, groups:", {g: len(v) // 3 for g, v in groups.items()})
    # Paint envelope from the same shell used by vehicle-dimensions.test.mjs.
    pidx = groups["paint"]
    px = [xyz[i][0] for i in set(pidx)]
    pz = [xyz[i][2] for i in set(pidx)]
    ridx = groups["roof"]
    ry = [xyz[i][1] for i in set(ridx)]
    print(
        "paint bbox mm: length",
        round(max(pz) - min(pz), 2),
        "width",
        round(max(px) - min(px), 2),
        "roof max y",
        round(max(ry), 2),
    )
    assert (min(pz), max(pz), min(px), max(px), max(ry)) == (-2313, 2222, -910, 910, 1685)
    write_mjs(out_dir / "crv-mesh.mjs", xyz, groups, roofline, sideglass, "crvMesh", "CR-V 24G")
    if bpy is not None:
        run_blender(xyz, groups, out_dir)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    out_dir = Path(args[0]).resolve() if args else Path("/tmp/crv-out")
    m = Mesh()
    frame, window, cowl, rail = cabin(m)
    front, front_base = nose(m, cowl, frame[0])
    rear, rear_base = hatch(m, frame, rail)
    sides(m, frame, front, rear, front_base, rear_base)
    m.orient_outward()
    verify_shell_python(m)
    details(m)

    def outline(points):
        return [[z / 1000, y / 1000] for x, y, z in points]

    export_all(out_dir, m, outline(frame), outline(window))


if __name__ == "__main__":
    main()
