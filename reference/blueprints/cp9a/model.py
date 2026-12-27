"""GF-CP9A GSR, Jan 1998 and Jan 1999. Model in millimetres, +Z forward.

Blender's -Y is the car's forward axis. Station origins are the ground plane
and the midpoint between axles. Use each manual's complete aero kit.
"""
import json
from math import cos, sin, tau
from pathlib import Path
import sys
from types import SimpleNamespace

from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from blender_shell import End, Skin, build, solve


def opposite(p):
    return -p[0], p[1], p[2]


def metres(row):
    return [round(a / 1000, 6) for a in row]


def plane(a, b, c, at):
    """Intersect an edge with the panel through three surveyed points."""
    x, y, z = (v-u for u, v in zip(a, b))
    i, j, k = (v-u for u, v in zip(a, c))
    n = y*k-z*j, z*i-x*k, x*j-y*i
    return at(solve(lambda h: sum(t*(v-u) for t, u, v in zip(n, a, at(h))), 800))


def circle(x, y, r):
    return [(x + r*cos(i*tau/8), y + r*sin(i*tau/8)) for i in range(8)]


class Lancer(Skin):
    def __init__(self, c):
        super().__init__({'socket': 'metal', 'bore': 'grille', 'lens': 'fog'})
        self.vi = c.key == 'evo6'
        self.stations = c.images
        self.physics = {}

    def patch(self, tag, outer, holes, axes=(0, 1), full=False):
        """Only triangulate within one flat, retaining all cut-out edges."""
        points, loops = [], []
        for loop in [outer, *holes]:
            loops.append(list(range(len(points), len(points) + len(loop))))
            points.extend(loop)
        uv = [Vector((p[axes[0]], p[axes[1]])) for p in points]
        # The CDT needs each region counter-clockwise, including holes.
        for loop in loops:
            if sum(uv[u].cross(uv[v]) for u,v in zip(loop, loop[1:]+loop[:1])) < 0:
                loop.reverse()
        _, _, tris, ids, _, regions = delaunay_2d_cdt(uv, [], loops, 0, .0001, True)
        for tri, region in zip(tris, regions):
            if len(region) == 1 and 0 in region:
                assert all(len(ids[i]) == 1 for i in tri), (tag, outer)
                self.face(tag, *(points[ids[i][0]] for i in tri), full=full)

    def strip(self, tag, a, b, full=False):
        assert len(a) == len(b)
        for u, v, w, t in zip(a, a[1:], b, b[1:]):
            self.face(tag, u, v, t, w, full=full)

    def tube(self, tag, a, b, full=False):
        self.strip(tag, a + [a[0]], b + [b[0]], full)


def crease(z):
    return 815 - .030*z


def flank(h):
    return 837 + .031*(h - 800)


def side(z, h):
    return flank(h), h, z


def shoulder(z, h):
    return flank(crease(z)) - .92*(h - crease(z)), h, z


def belt(z):
    return shoulder(z, 897 - .044*z)


def pillar(z, h):
    x, y, _ = belt(z)
    return x - .443*(h - y), h, z


def deck(z):
    return 1000 + .052*(z + 2100)


def cabin(s):
    # The centre and shoulder of each screen have different longitudinal
    # stations. The rails, A-posts and side opening all meet the pillar plane.
    a, d = belt(807), belt(-1440)
    foot = [(0, 901, 1039), (398, 897, 1016), (704, 884, 862)]
    head = [(0, 1335, 253), pillar(108, 1316)]
    crest, high = (0, 1401, -105), (0, 1415, -525)
    rear = (0, 1360, -1115)
    def rail(p, q, r, z):
        return plane(p, q, r, lambda h: pillar(z, h))
    h0 = head[1]
    h1 = rail(*head, crest, -105)
    h2 = rail(crest, high, h1, -525)
    h3 = rail(high, h2, rear, -924)
    back = [(0, deck(-1706), -1706), (400, deck(-1670), -1670), (635, deck(-1565), -1565)]
    corner = plane(high, h2, rear, lambda h: plane(h3, d, back[-1], lambda x: (x, h, -1032)))
    s.face('roof', *head, h1, crest)
    s.face('roof', crest, h1, h2, high)
    s.face('roof', high, h2, h3, corner, rear)
    def screen(base, top, centre, outer):
        s.fan('glass', centre, base[0], base[1], outer, top[0])
        s.fan('glass', outer, base[1], base[2], top[1], top[0])
    screen(foot, head, (0, 1129, 647), (401, 1121, 586))
    screen(back, [rear, corner], (0, 1200, -1440), (380, 1184, -1390))
    window = [pillar(z, y) for z, y in [
        (722, 882), (450, 1080), (110, 1280), (-77, 1330), (-539, 1344),
        (-803, 1326), (-952, 1251), (-1199, 1040), (-1215, 971)]]
    w = window
    s.face('frame', a, h0, h1, *w[3::-1])
    s.face('frame', h1, h2, h3, *w[6:2:-1])
    s.face('frame', h3, d, *w[8:5:-1])
    s.face('frame', d, a, w[0], w[8])
    s.face('frame', foot[-1], a, h0)
    s.face('frame', d, h3, corner, back[-1])
    def bow(z, h):
        return pillar(z, h)[0] + 13, h, z
    u, v = bow(13, 1118), bow(-702, 1161)
    s.fan('glass', u, v, *w[3::-1], w[8], v)
    s.fan('glass', v, *w[3:])
    outline = [a, foot[-1], h0, h1, h2, h3, corner, back[-1], d]
    s.physics.update(
        cabin=[metres([a[1], a[0], d[2], a[2], d[0], d[1]]),
               metres([h1[1], h1[0], h3[2], h1[2], h3[0], h3[1]])],
        windscreen=metres([foot[0][1], foot[-1][0], foot[0][2], high[1], h0[0], head[0][2]]),
        roofline=[metres([z, h]) for x, h, z in outline],
        sideGlass=[metres([z, h]) for x, h, z in window])
    return a, d, foot, back


def side_panel(s, a, d, f, k):
    # A short stalk grows from a rectangular cut below the front quarter light.
    # No mirror vertex rests on the glass or projects through the window.
    mount = [shoulder(z, h) for z, h in [(655, 839), (558, 842), (558, 866), (655, 860)]]
    s.patch('paint', [f, k, d, a], [mount], (2, 1))
    mirror = [(x, h, 502 - .54*(x - 812)) for x, h in
              [(807, 910), (948, 919), (941, 1030), (816, 1040)]]
    cap = (887, 972, 633)
    s.face('mirror', *mirror)
    s.fan('housing', cap, *mirror[1:])
    s.face('housing', cap, mirror[1], mirror[0])
    s.fan('trim', cap, mirror[0], mount[1], mount[0], mount[3], mirror[3])
    s.fan('trim', mount[2], mount[1], mirror[0], mirror[3], mount[3])


def arches(s, z, front):
    # Flared lips and their returns are distinct from the narrower door skin.
    # Shoulder rail plane ends at the arch, not on the wheel's swept envelope.
    r, y, spread = (383, 325, 44) if front else (368, 329, 56)
    end = (165, 165) if front else (165, 220)
    lip, root = [], []
    for i in range(-1, 9):
        if i in (-1, 8):
            sign = 1 if i == -1 else -1
            h = end[0 if sign > 0 else 1]
            lip.append((858 if front else 866, h, z + sign*r))
            x = 845 if (front and sign < 0) or (not front and sign > 0) else flank(h)
            root.append((x, h, z + sign*(r + spread)))
        else:
            u, v = cos(i*tau/14), sin(i*tau/14)
            # A-5585 §204. The maximum width is at the rear axle.
            curve = 0 if i in (3, 4) else u*u
            x = 877.5 - 13*curve if front else 885 - 7*curve
            lip.append((x, y + r*v, z + r*u))
            root.append(side(z + (r + spread)*u, y + (r + spread)*v))
    for i in range(len(lip) - 1):
        # Each bevel is a radial plane. Retain the straight skirt return.
        s.face('paint', lip[i], root[i], root[i+1])
        s.face('paint', root[i+1], lip[i+1], lip[i])
    inside = 354 if front else 445
    p, q = [(inside, h, t) for x, h, t in (lip[0], lip[-1])]
    u, v = (inside, 749 if front else 804, p[2]), (inside, 812, q[2])
    s.fan('trim', u, p, *lip[:5], v)
    s.fan('trim', v, *lip[4:], q)
    s.face('trim', p, u, v, q)
    return root, [root[0], lip[0], p, q, lip[-1], root[-1]]


def sill(s, front, rear):
    # Give the rocker a real outboard fold between the flares.
    f0, f1 = front[-1], front[-2]
    r0, r1 = rear[:2]
    fp, rp = (851, 217, f0[2] - 16), (851, 217, r0[2] + 16)
    s.paint(f1, r1, rp)
    s.paint(rp, fp, f1)
    s.paint(f0, fp, rp, r0)
    s.paint(f0, f1, fp)
    s.paint(r0, r1, rp)


def bonnet(s, f, a, foot):
    # Plate on each side of the upper grille. The leading edge and lamp
    # shoulders sweep back further than the lower lip in both CP9A manuals.
    end = End(1, 620, [(0, 2043), (332, 2043), (650, 1967), (780, 1712)], [-.32]*3)
    def face_side(z, h):
        return flank(h) - .136*(z - f[2])
    low = end.row(534, face_side)
    high = [end.point(0, 0, 702), end.joint(1, 702), end.joint(2, 719), end.corner(face_side, 715)]
    s.paint(low[0], low[1], high[1], high[0])
    s.face('accent', *((x, h, end.point(0, x, h)[2]+3)
                        for x, h in [(0, 553), (251, 553), (306, 666), (0, 666)]))
    end.surround(s, 'head', low, high, [
        ([(343, 554)], 567, [(764, 577), (779, 596)]),
        ([(374, 677)], 687, [(733, 687), (764, 666), (779, 618)])], centre=False)
    s.physics.update(headCenter=metres(end.point(1, 527, 625)),
                     frontIndicator=metres(end.point(2, 710, 624)))

    h0, h1, h2, edge = high
    ridge = (455, 816, 1480)
    mid = (0, 816, 1480)
    s.paint(h0, h1, ridge, mid)
    s.paint(h1, h2, ridge)
    s.paint(h2, edge, ridge)
    s.paint(mid, ridge, foot[1])
    s.paint(mid, foot[1], foot[0])
    s.paint(foot[1], ridge, foot[-1])
    s.paint(ridge, edge, f)
    s.paint(ridge, f, a)
    s.paint(ridge, a, foot[-1])

    # Two large extractors with the centre bridge left in body colour.
    def vent(panel, outline, full=False):
        def at(x, z):
            _, h, _ = plane(*panel, lambda y: (abs(x), y, z))
            return x, h + 3.5, z
        s.face('accent', *(at(*pt) for pt in outline), full=full)
    vent([h0, h1, ridge], [(35, 1796), (240, 1751), (277, 1727),
                           (336, 1533), (35, 1544)])
    vent([ridge, f, a], [(-492, 1430), (-637, 1375), (-653, 1277), (-561, 1282)], True)
    return low, edge


def rear_lamps(s, k, d, back):
    end = End(-1, 820, [(0, 2155), (315, 2155), (653, 2112), (758, 1970)], [-.11]*3)
    def face_side(z, h):
        return flank(h) + .174*(z-k[2])
    def rim(at):
        return at(solve(lambda h: h - deck(at(h)[2]), 990))
    low = end.row(633, face_side)
    lid = [rim(lambda h: end.point(0, 0, h)), rim(lambda h: end.joint(1, h)),
           rim(lambda h: end.joint(2, h))]
    r = end.corner(face_side, 916)
    end.surround(s, 'tail', low, [*lid, r], [
        ([(429, 697)], 703, [(744, 718), (757, 754)]),
        ([(573, 955), (604, 942)], 918, [(712, 875), (750, 817), (757, 787)])])
    s.physics['rearIndicator'] = metres(end.point(1, 619, 871))
    s.face('accent', *((x, h, end.point(0, x, h)[2]-3)
                        for x, h in [(0, 704), (206, 704), (245, 881), (0, 881)]))
    s.paint(*back, *reversed(lid))
    s.paint(back[-1], lid[-1], d)
    s.paint(lid[-1], r, d)
    s.paint(r, d, k)
    return low, r


def apron(s, lamps):
    # V: flat centre and a vent outboard of each 150 mm fog lamp.
    # VI: smaller outboard lamps, left-hand plate and an open right duct.
    vi = s.vi
    xy = [(0, 2145), (230, 2145), (750, 1988), (815, 1854), (844, 1731)] if vi else [
        (0, 2145), (331, 2145), (606, 2037), (795, 1897), (848, 1728)]
    def row(h, dz):
        return [(x, h, z + dz - 5) for x, z in xy]
    brow, bottom, lip = row(514, 0), row(255, -23), row(178 if vi else 185, 5)
    # All points of the bumper shelf use the lamp's lower height except
    # the forward rim. Keep the corner break independent of the lamp fold.
    def shelf(u, v):
        for i in range(len(u)-1):
            s.paint(u[i], v[i], v[i+1])
            s.paint(u[i], v[i+1], u[i+1])
        s.paint(u[-1], v[-2], v[-1])
    shelf(lamps, brow)
    s.strip('paint', bottom, lip)
    def at(i, x, h, off=0):
        x0, z0 = xy[i]
        x1, z1 = xy[i+1]
        return x, h, z0-5+(z1-z0)*(x-x0)/(x1-x0)+(h-514)*23/259 + off
    s.paint(brow[0], brow[1], bottom[1], bottom[0])
    s.face('accent', *(at(0, x, y, 3) for x, y in [(0, 265), (xy[1][0], 265),
            (xy[1][0], 472), (0, 472)]))
    end = 332 if vi else 357
    s.face('accent', *(at(1, x, y, 3) for x, y in
             [(xy[1][0], 265), (end, 265), (end-18, 472), (xy[1][0], 472)]))
    cx, cy, r = (668, 395, 59) if vi else (487, 390, 80)
    opening = [at(1, x, h) for x, h in circle(cx, cy, r+21)]
    face = [at(1, x, h, 16) for x, h in circle(cx, cy, r)]
    s.patch('paint', [brow[1], brow[2], bottom[2], bottom[1]], [opening])
    s.tube('paint', opening, face)
    # A lens seals its opening and shares the perimeter with the cup.
    s.face('lens', *face)
    s.strip('paint', brow[2:], bottom[2:])
    if vi:
        s.face('accent', *(at(1, x, y, 3) for x, y in
               [(382, 267), (564, 271), (580, 332), (580, 463), (382, 472)]))
    else:
        s.face('accent', *(at(2, x, y, 3) for x, y in
               [(619, 276), (713, 286), (754, 430), (754, 485), (619, 474)]))
    # Blank plate. The VI brackets move it off the intercooler core.
    cx, h, z = (408, 385, 2124) if vi else (0, 470, 2144)
    s.face('metal', *((cx+x, h+y, z - (.124*x if vi else 0))
                       for x, y in [(-161,-78), (161,-78), (161,78), (-161,78)]), full=True)
    for i in ([1] if vi else [1, 2]):
        a, b = max(472, xy[i][0]), min(698, xy[i+1][0])
        def slot(x, y):
            return x, y, at(i, x, 255)[2] - (y-255)*28/(255-lip[0][1]) + 3
        s.face('accent', slot(a,201), slot(b,201), slot(b,237), slot(a,237))
    return brow, bottom, lip


def valance(s, lamps, tip):
    xy = [(0, -2205), (443, -2205), (728, -2105), (802, -2014), (851, -1795)]
    def row(h, dz):
        return [(x, h, z+dz) for x, z in xy]
    rim, lower, heel = row(620, 0), row(411, 12), row(214, 60)
    # Moulded shelf between rear lamps and the projecting bumper.
    for i in range(3):
        s.paint(lamps[i], lamps[i+1], rim[i+1])
        s.paint(lamps[i], rim[i+1], rim[i])
    s.paint(lamps[-1], rim[-2], rim[-1])
    s.strip('paint', rim, lower)
    s.strip('paint', lower[2:], heel[2:])
    s.paint(lower[0], lower[1], heel[1], heel[0])
    s.face('accent', (0, 356, -2183), (443, 356, -2183), (443, 387, -2191), (0, 387, -2191))
    # One left-hand tube, outside the crease in the lower apron. The
    # sleeve and the return are welded to the socket, the bore ends 98 mm in.
    x, y, r, z = (tip[key] for key in ('x', 'y', 'rx', 'depth'))
    def socket(u, v):
        return u, v, -2193+(u-443)*100/285+(411-v)*48/197
    hole = [socket(u,v) for u,v in circle(x,y,r)]
    border = [lower[1], lower[2], heel[2], heel[1]]
    s.patch('paint', border, [hole], full=True)
    s.face('paint', *map(opposite, border), full=True)
    def ring(radius, depth):
        return [(u,v,-depth) for u,v in circle(x,y,radius)]
    outer, inner, end = ring(r,z), ring(r-8,z), ring(r-8,z-98)
    s.tube('socket', hole, outer, True)
    s.tube('socket', outer, inner, True)
    s.tube('bore', inner, end, True)
    s.face('bore', *end, full=True)
    return rim, lower, heel


def spoiler(s):
    # Both assemblies are closed components on top of an unbroken boot.
    # A 0.3 mm bedding allowance keeps the invisible foot away from the lid.
    vi = s.vi
    def seat(z):
        return z, deck(z) + .3
    def fin(z, h):
        x = 559 + .12*(h-1000) + (.05 if vi else .017)*(z+2000)
        return x, h, z
    if vi:
        contour = [seat(-1747), seat(-2050), (-2140, 1060), (-2142, 1254),
                   (-1943, 1254), (-1898, 1230), (-1717, 1040)]
    else:
        contour = [seat(-1714), seat(-2045), (-2111, 1087), (-2069, 1270),
                   (-1852, 1260), (-1852, 1136), (-1702, 1052)]
    boundary = [fin(*p) for p in contour]
    outer = [(x+41,h,z) for x,h,z in boundary]
    s.tube('wing', boundary, outer)
    s.face('wing', *outer)
    upper = [(-1925, 1199), (-2050, 1206), (-2050, 1232), (-1925, 1225)]
    if vi:
        upper = [(z-42, h-7) for z,h in upper]
    cuts = [[fin(*p) for p in upper]]
    s.tube('wing', cuts[0], [(0,h,z) for z,h in upper])
    if vi:
        # N9806CNCP9-A, 5-3. The lower blade rises over a centre stay.
        lower = [(-1863, 1067), (-2101, 1087), (-2101, 1114), (-1863, 1094)]
        cuts.append([fin(*p) for p in lower])
        rib = [(17,h+27,z+24) for z,h in lower]
        mid = [(0,h,z) for x,h,z in rib]
        for i in range(4):
            j = (i+1)%4
            s.face('wing', cuts[1][i], cuts[1][j], rib[j])
            s.face('wing', cuts[1][i], rib[j], rib[i])
            if i:
                s.face('wing', rib[i], rib[j], mid[j], mid[i])
        a, b = [(17,deck(z)+.3,z) for z in (-1794,-1990)]
        c, d = (0,a[1],a[2]), (0,b[1],b[2])
        s.face('wing', a, b, *rib[1::-1])
        s.face('wing', a, b, d, c)
        s.face('wing', c, a, rib[0], mid[0])
        s.face('wing', d, b, rib[1], mid[1])
    s.patch('wing', boundary, cuts, (2,1))


def quarter(s, f, edge, lamp, apron, root):
    """Keep the side of the lamp and bumper independent of the arch flare."""
    a, b, c = root[:3]
    lip, mid, rim = (r[-1] for r in reversed(apron))
    s.paint(f, edge, c)
    s.paint(c, edge, lamp)
    s.paint(c, lamp, rim)
    s.paint(c, rim, b)
    s.paint(b, rim, mid)
    s.paint(b, mid, a)
    s.paint(a, mid, lip)


def floor(s, front, fw, rw, rear):
    # The liner ends and the fore/aft floor returns share every boundary.
    s.fan('trim', fw[2], *front, fw[0], fw[1])
    s.face('trim', fw[3], fw[4], fw[5], rw[0], rw[1], rw[2])
    s.fan('trim', rw[3], *rear, rw[-1], rw[-2])
    rail = [front[0], *fw[2:4], *rw[2:4], rear[0]]
    for a, b in zip(rail, rail[1:]):
        s.face('trim', a, b, opposite(b), opposite(a), full=True)


def body(c):
    s = Lancer(c)
    a, d, foot, back = cabin(s)
    f, k = [side(z, crease(z)) for z in (1490, -1530)]
    side_panel(s, a, d, f, k)
    front, fw = arches(s, 1255, True)
    rear, rw = arches(s, -1255, False)
    sill(s, front, rear)
    s.paint(f, k, *rear[-3:0:-1], *front[-2:1:-1])
    lamps, head = bonnet(s, f, a, foot)
    lights, tail = rear_lamps(s, k, d, back)
    nose = apron(s, lamps)
    trunk = valance(s, lights, c.tip)
    quarter(s, f, head, lamps[-1], nose, front)
    quarter(s, k, tail, lights[-1], trunk, rear[::-1])
    floor(s, nose[-1], fw, rw, trunk[-1])
    spoiler(s)
    s.physics['body'] = [[-2.205,.443,.620], [-1.255,.885,.853], [1.255,.8775,.777],
                         [2.145,.230 if s.vi else .331,.514]]
    return s


def export(name, work):
    folder = root / ('Mitsubishi-Lancer-Evo-' + name)
    c = SimpleNamespace(**json.loads((folder / 'docs/stations.json').read_text()))
    c.views = c.reference
    c.tip, = json.loads((folder / 'vehicle.json').read_text())['exhaust']['tips']
    out = work / c.key
    out.mkdir(parents=True, exist_ok=True)
    module = build(c, folder, out, body, 'Lancer Evolution ' + name, 900)
    header = f'// {c.version} {c.code} · reference/blueprints/cp9a/model.py · mm, +Z forward, axles at ±1255.\n'
    (out / (c.key + '-mesh.mjs')).write_text(header + module)


if __name__ == '__main__':
    work = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    for generation in ('V', 'VI'):
        export(generation, work)
