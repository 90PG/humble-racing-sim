"""F60 five-door JCW body panels. Dimensions in mm around the axle midpoint.

+Z points forward. Use positive distances from the datum at both bumpers.
All boundaries except the small door fittings are shared, including the
returns around the grilles and the underside of the removable rear visor.
"""
import math
import numpy as np


def plane(a, b, c):
    n = np.cross(np.subtract(b, a), np.subtract(c, a))
    return n, np.dot(n, a)


def intersect(*planes):
    normals, offsets = zip(*planes)
    return tuple(np.linalg.solve(normals, offsets))


def at(*, x=None, y=None, z=None):
    if x is not None:
        return (1, 0, 0), x
    if y is not None:
        return (0, 1, 0), y
    return (0, 0, 1), z


def opposite(p):
    return (-p[0], *p[1:])


def aft(x, y, depth):
    return (x, y, -depth)


class Panels:
    def __init__(self):
        self.faces = []

    def pair(self, material, *points):
        self.faces.append((material, points))
        self.faces.append((material, tuple(map(opposite, reversed(points)))))

    def across(self, material, a, b):
        self.faces.append((material, (opposite(a), a, b, opposite(b))))

    def paint(self, *points):
        self.pair('paint', *points)

    def strip(self, material, a, b):
        assert len(a) == len(b)
        for p, q, r, s in zip(a, a[1:], b[1:], b):
            self.pair(material, p, q, r, s)

    def ring(self, material, outer, inner):
        self.strip(material, outer + outer[:1], inner + inner[:1])


def arch(body, front):
    """From the rocker out towards the bumper, including the inner liner."""
    pair, strip = body.pair, body.strip
    sign = 1 if front else -1
    # The arch rolls inward below the axle. The thresholds of the two
    # doors share one crease. The rear flare dies out sooner in plan.
    points = [
        (858, 165, 819), (864, 305, 819), (881, 501, 846),
        (888, 670, 951), (902, 782, 1128), (911, 824, 1335),
        (903, 786, 1543), (878, 668, 1716), (848, 505, 1820),
        (813, 337, 1850), (785, 201, 1850)
    ] if front else [
        (858, 165, 819), (864, 305, 819), (881, 501, 846),
        (888, 670, 951), (906, 796, 1128), (911, 838, 1335),
        (905, 800, 1568), (870, 688, 1716), (820, 530, 1814),
        (784, 387, 1838), (752, 245, 1840)
    ]
    edge = [(x, y, sign*z) for x, y, z in points]
    # The opening is not circular. It is wider across the hubs than
    # above the tread. Twelve lip chords meet eight outer arch panels.
    radius, height = (404, 397) if front else (397, 394)
    widths = ([862, 886, 897, 903, 908, 910, 911, 911, 911, 908, 900, 889, 867, 844, 820]
              if front else
              [862, 886, 897, 903, 908, 910, 911, 911, 910, 907, 897, 880, 844, 818, 793])
    curve = [(165, 1335-radius)] + [
        (344 + height*math.sin(i*math.pi/12), 1335-radius*math.cos(i*math.pi/12))
        for i in range(13)
    ] + [(201 if front else 232, 1335+radius)]
    lip = [(x, y, sign*d) for x, (y, d) in zip(widths, curve)]
    # A four-corner inner panel closes the liner. Each outer arc still
    # has its own face, without repeating the lip arc behind the wheel.
    inside = 470 if front else 598
    near, far = lip[0][2], lip[-1][2]
    well = [(inside, 165, near), (inside, 344+height, near),
            (inside, 344+height, far), (inside, 165, far)]
    for border, line, start, end in [(edge, lip, well[0], well[1]),
                                     (edge[::-1], lip[::-1], well[3], well[2])]:
        strip('trim', border[:3], line[:3])
        pair('trim', border[2], line[2], line[3])
        strip('trim', border[2:5], line[3:6])
        pair('trim', border[4], line[5], line[6])
        strip('trim', border[4:6], line[6:8])
        pair('trim', start, end, line[1], line[0])
        for a, b in zip(line[1:7], line[2:8]):
            pair('trim', end, a, b)
    pair('trim', well[1], well[2], lip[7])
    pair('trim', *well)
    pair('trim', edge[0], lip[0], well[0])
    pair('trim', edge[-1], lip[-1], well[-1])
    return edge, well[0], well[-1]


def flanks(body, front, rear):
    paint, strip, pair = body.paint, body.strip, body.pair
    f, fi, fo = front
    r, ri, ro = rear
    # Straight, load-bearing folds on both doors. The soft tumblehome
    # starts at the upper shoulder, clear of the two arch crowns.
    toe, post = (788, 1020, 815), (763, 1091, -1638)
    front_shoulder = (848, 981, 891)
    waist = (883, 896, 995)
    rear_shoulder = intersect(plane(toe, post, front_shoulder), at(x=849), at(z=-1490))
    hip = intersect(plane(waist, front_shoulder, rear_shoulder), at(x=883), at(z=-1250))
    paint(toe, post, rear_shoulder, front_shoulder)
    paint(front_shoulder, rear_shoulder, hip, waist)
    paint(waist, hip, r[3], f[3])
    strip('paint', f[1:4], r[1:4])
    paint(waist, f[3], f[4])
    paint(hip, r[3], r[4])
    paint(hip, r[4], r[5])
    # A second break above the lower skirt and a narrow sill return.
    sill = [(883, 275, 755), (883, 275, -755)]
    lip = [(880, 217, 755), (880, 217, -755)]
    strip('trim', [f[1], r[1]], sill)
    strip('trim', sill, lip)
    strip('trim', lip, [f[0], r[0]])
    for arch_edge, a, b in zip((f, r), sill, lip):
        pair('trim', arch_edge[1], a, b, arch_edge[0])
    # Single flat floor, from the inside front liner to the rear liner.
    floor = [fo, fi, f[0], r[0], ri, ro]
    body.faces.append(('trim', (*floor, *map(opposite, reversed(floor)))))

    # Low relief, per door. All four handles lie on the same side facet.
    door = plane(waist, hip, f[3])
    def handle(y, z, offset=5):
        x, _, _ = intersect(door, at(y=y), at(z=z))
        return (x+offset, y, z)

    for z, y in [(-22, 886), (-1006, 916)]:
        pair('metal', handle(y-12, z+114), handle(y+16, z+95),
             handle(y+16, z-111), handle(y-12, z-95))
    # Five-sided JCW scuttle below the mirror, ahead of the front handle.
    rim = [handle(y, z) for z, y in [
        (812, 902), (915, 902), (994, 812), (916, 723), (812, 723)]]
    insert = [handle(y, z, 7) for z, y in [
        (826, 886), (909, 886), (974, 812), (909, 739), (826, 739)]]
    body.ring('red', rim, insert)
    pair('trim', *insert)
    pair('trim', *rim)
    pair('metal', handle(805, 830, 10), handle(824, 830, 10),
         handle(824, 946, 10), handle(805, 928, 10))
    return (toe, front_shoulder, waist), (post, rear_shoulder, hip)


def cabin(body, toe, post):
    """Glazing, black pillars and the return below the contrast roof."""
    pair, strip = body.pair, body.strip
    cowl = [(0, 1032, 1138), (400, 1029, 1085), (733, 1021, 888)]
    lintel = [(0, 1446, 482), (400, 1442, 408), (586, 1433, 316)]
    mid = [(0, 1255, 819), (400, 1252, 758), (669, 1231, 605)]
    strip('glass', cowl, mid)
    strip('glass', mid, lintel)
    hatch = [aft(0, 1378, 1695), aft(400, 1375, 1630), aft(551, 1369, 1566)]
    centre = [aft(0, 1248, 1819), aft(400, 1246, 1762), aft(601, 1238, 1675)]
    back = [aft(0, 1099, 1920), aft(400, 1099, 1872), aft(631, 1098, 1782)]
    strip('glass', hatch, centre)
    strip('glass', centre, back)

    # Two long roof folds, then short returns at both screens. Give the
    # quarter window its own lower header behind the rear door.
    crown = [(0, 1517, 258), (0, 1557, -362), (0, 1539, -1120), (0, 1497, -1508)]
    # Intersect the two long folds with the front and rear returns.
    # Each strip then catches one continuous highlight between stations.
    def end(c, neighbour, header, width):
        centre = plane(c, *header[:2])
        corner = plane(c, neighbour, (367, neighbour[1]-19, neighbour[2]))
        ridge = intersect(centre, corner, at(x=367))
        flank = plane(ridge, (367, neighbour[1]-19, neighbour[2]),
                      (605, neighbour[1]-70, neighbour[2]))
        return ridge, intersect(plane(ridge, *header[1:]), flank, at(x=width))

    front, start = end(*crown[:2], lintel, 591)
    rear, finish = end(*crown[3:1:-1], hatch, 580)
    ridge = [front, (367, 1538, -362), (367, 1520, -1120), rear]
    gutter = [start, (605, 1487, -362), (605, 1469, -1120), finish]
    eave = [(634, 1447, 222), (637, 1454, -362), (645, 1438, -948),
            (666, 1385, -1070), (651, 1381, -1502)]
    strip('roof', crown, ridge)
    strip('roof', ridge, gutter)
    strip('roof', lintel, [crown[0], ridge[0], gutter[0]])
    strip('roof', [crown[-1], ridge[-1], gutter[-1]], hatch)
    strip('hardtop', gutter[:2], eave[:2])
    pair('hardtop', gutter[1], gutter[2], eave[2], eave[1])
    pair('hardtop', gutter[2], eave[3], eave[2])
    strip('hardtop', gutter[2:], eave[3:])
    pair('hardtop', lintel[-1], gutter[0], eave[0])
    pair('hardtop', hatch[-1], gutter[-1], eave[-1])

    def pane(y, z):
        x = 798 - .37*(y-1050) - .00026*(y-1230)**2 - .000006*(z+510)**2
        return (x, y, z)
    w = [pane(y, z) for y, z in [
        (1038, 757), (1432, 222), (1438, -362), (1428, -934), (1408, -980),
        (1371, -1070), (1371, -1521), (1107, -1669), (1083, -825)]]
    door, quarter = pane(1250, -510), pane(1240, -1310)
    for pole, chain in [(door, [w[8], *w[:6], quarter, w[8]]),
                        (quarter, w[5:])]:
        for a, b in zip(chain, chain[1:]):
            pair('glass', pole, a, b)
    pair('frame', w[0], toe, cowl[2])
    pair('frame', w[0], cowl[2], mid[2])
    pair('frame', w[0], mid[2], w[1])
    pair('frame', w[1], mid[2], lintel[2], eave[0])
    strip('frame', w[1:4], eave[:3])
    pair('frame', eave[2], w[3], w[4])
    pair('frame', eave[2], eave[3], w[5], w[4])
    pair('frame', eave[3], eave[4], w[6], w[5])
    pair('frame', w[6], eave[4], hatch[2])
    pair('frame', w[6], hatch[2], centre[2])
    pair('frame', w[6], centre[2], w[7])
    pair('frame', w[7], centre[2], back[2], post)
    pair('frame', w[7], post, w[8])
    pair('frame', w[8], post, toe, w[0])

    # Record the exact projected edges used by the game window checks.
    outline = [toe, cowl[2], mid[2], lintel[2], *gutter, hatch[2], centre[2], back[2], post]
    return cowl, back, outline, w


def fittings(body):
    """Rails, mirror pods on short black stems and a closed, removable spoiler."""
    pair, strip = body.pair, body.strip
    # The centre span stands above the roof. Close both feet below the skin.
    rail = [(1442, 211), (1517, 168), (1556, 55), (1557, -1075),
            (1527, -1280), (1406, -1424), (1435, -1210),
            (1519, -1132), (1520, 2), (1451, 105)]
    def side(x):
        return [(x, y, z) for y, z in rail]
    inner, outer = side(538), side(580)
    body.ring('trim', inner, outer)
    for line in [inner, outer]:
        pair('trim', *line)
    mirror = [(x, y, 511-.51*(x-820)) for x, y in [
        (820, 1062), (860, 1027), (963, 1037), (1001, 1104),
        (971, 1160), (866, 1171), (819, 1137)]]
    cap = [(844, 1071, 609), (931, 1066, 590), (964, 1128, 532), (875, 1156, 588)]
    pair('mirror', *mirror)
    a, b, c, d, e, f, g = mirror
    h, i, j, k = cap
    for patch in ((b,c,i), (c,d,j,i), (d,e,j), (e,f,k,j), (f,g,h,k), (g,a,h), (h,i,j,k)):
        pair('housing', *patch)
    foot = [(797, 990, 520), (804, 972, 550), (797, 990, 621)]
    strip('trim', [a,b,i], foot)
    pair('trim', i, h, foot[2])
    pair('trim', h, foot[2], foot[0], a)
    pair('trim', *foot)
    # Top ridge, swept trailing edge, lower return and buried root. Closing
    # the roof first keeps a complete hatch when the player removes the wing.
    def tip(start, point, x, depth):
        return [point, intersect(plane(*start, point), at(x=x), at(z=-depth))]

    ridge = [aft(327, 1462, 1624), aft(578, 1426, 1582)]
    root = tip(ridge, aft(309, 1470, 1495), 550, 1445)
    end = tip(ridge, aft(327, 1410, 1821), 566, 1712)
    lip = [aft(327, 1376, 1821), aft(566, 1368, 1712)]
    base = tip(lip, aft(309, 1389, 1570), 550, 1494)
    for start, finish in ((root, ridge), (ridge, end), (end, lip), (lip, base), (base, root)):
        body.across('wing', start[0], finish[0])
        strip('wing', start, finish)
    pair('wing', root[1], ridge[1], end[1], lip[1], base[1])


def nose(body, arch_edge, foot, flank, cowl):
    """Carry the two bonnet crests into the upper planes of the lamps."""
    paint, strip, pair = body.paint, body.strip, body.pair
    toe, shoulder, waist = flank
    f = arch_edge

    def seat(x, y):
        z = 1981 - .87*(x-515) - .70*(y-800) - .32*max(0, y-824)
        return (x, y, z)

    high = [seat(x, y) for x, y in [
        (510, 824), (514, 859), (553, 896), (644, 920), (737, 920), (794, 893), (833, 824)]]
    low = [high[0], *[seat(x, y) for x, y in [
        (526, 777), (562, 728), (609, 696), (676, 689), (783, 699), (822, 716), (837, 759)]], high[-1]]
    pair('head', *high)
    pair('head', *low)
    # Intersect the lamp plane with the bonnet and outer wing. This
    # carries the crest to the lens without a diagonal in the highlight.
    valley, peak = (400, 982, 1532), (675, 1030, 1270)
    neck, tip = (400, 916, 1824), (374, 866, 1986)
    inner = plane(cowl[1], valley, peak)
    wing = plane(toe, shoulder, peak)
    lamp = plane(high[0], high[3], high[-1])
    crease = (853, 887, 1407)
    shoulder_top = intersect(wing, plane(shoulder, waist, crease), at(z=1220))
    outer_brow = intersect(lamp, wing, plane(crease, shoulder_top, seat(857, 824)))
    inner_brow = intersect(lamp, inner, at(x=580))
    brow = [seat(473, 824), intersect(lamp, plane(valley, neck, inner_brow), at(x=505)),
            inner_brow, intersect(lamp, inner, wing), outer_brow, seat(857, 824)]
    paint(brow[0], brow[1], high[1], high[0])
    paint(brow[1], brow[2], high[2], high[1])
    paint(brow[2], high[3], high[2])
    paint(brow[2], brow[3], high[4], high[3])
    strip('paint', brow[3:], high[4:])
    rim = [brow[0], seat(488, 751), seat(558, 655), seat(718, 662), seat(853, 670), brow[5]]
    paint(rim[0], rim[1], low[1], low[0])
    paint(rim[1], rim[2], low[2], low[1])
    paint(rim[2], low[3], low[2])
    paint(rim[2], rim[3], low[4], low[3])
    paint(rim[3], low[5], low[4])
    paint(rim[3], rim[4], low[6], low[5])
    paint(rim[4], low[7], low[6])
    paint(rim[4], rim[5], low[8], low[7])

    # Separate inner trough, lamp crown, wing and arch. A single sloping
    # bonnet across these four stations loses the high points over the lamps.
    root = intersect(plane(cowl[0], cowl[1], valley), at(x=0), at(z=1532))
    roll = intersect(plane(root, valley, neck), at(x=0), at(z=1843))
    point = intersect(plane(roll, neck, tip), at(x=0), at(z=2002))
    deck = [root, valley, peak, shoulder_top, crease]
    leading = [point, tip]
    strip('paint', cowl[:2], deck[:2])
    paint(cowl[1], deck[1], deck[2])
    paint(cowl[1], deck[2], cowl[2])
    paint(cowl[2], peak, toe)
    paint(toe, peak, deck[3])
    paint(toe, deck[3], shoulder)
    paint(shoulder, deck[3], deck[4], waist)
    paint(waist, deck[4], f[5])
    paint(waist, f[5], f[4])
    strip('paint', deck[:2], [roll, neck])
    paint(valley, neck, brow[2])
    paint(valley, brow[2], brow[3], peak)
    paint(deck[2], brow[3], brow[4], deck[3])
    paint(deck[3], brow[4], brow[5], deck[4])
    paint(deck[4], brow[5], f[6], f[5])
    paint(brow[5], f[6], f[7])
    paint(brow[5], f[7], rim[4])
    paint(neck, brow[1], brow[2])
    strip('paint', [roll, neck], leading)
    paint(neck, leading[1], brow[1])
    paint(leading[1], brow[0], brow[1])

    # JCW grille. The silver outer bead and red inner edge finish in
    # the same jambs. Drop the sill at the ends of the red strip.
    surround = [(0, 832, 2070), (325, 825, 2053), (411, 798, 2036), (456, 754, 2045),
                (533, 660, 2059), (514, 606, 2086), (460, 582, 2097), (0, 575, 2114)]
    silver = [(0, 815, 2076), (322, 808, 2059), (402, 781, 2042), (441, 744, 2051),
              (512, 657, 2065), (499, 619, 2092), (456, 600, 2103), (0, 593, 2120)]
    strip('paint', leading, surround[:2])
    paint(leading[1], surround[1], surround[2], brow[0])
    paint(brow[0], surround[2], surround[3], rim[1])
    paint(rim[1], surround[3], surround[4], rim[2])
    paint(rim[2], surround[4], surround[5])
    strip('surround', surround, silver)
    reveal = [(0, 802, 2072), (320, 795, 2055), (396, 769, 2038), (432, 735, 2047),
              (498, 654, 2061), (489, 627, 2088), (450, 613, 2099)]
    strip('red', silver[:-1], reveal)
    jog = [(391, 615, 2101), (332, 650, 2088), (0, 648, 2102)]
    base = [silver[-2], (390, 601, 2105), (328, 636, 2092), (0, 634, 2106)]
    strip('red', [reveal[-1], *jog], base)
    pair('grille', *base, silver[-1])
    well = [(0, 774, 2033), (310, 769, 2017), (389, 738, 2002),
            (458, 652, 2029), (407, 644, 2033), (328, 676, 2039), (0, 676, 2056)]
    strip('trim', reveal[:3], well[:3])
    pair('trim', reveal[2], reveal[3], reveal[4], well[3], well[2])
    pair('trim', reveal[4], reveal[5], reveal[6], well[3])
    pair('trim', reveal[6], jog[0], well[4], well[3])
    strip('trim', jog, well[4:])
    pair('grille', well[0], well[1], well[5], well[6])
    pair('grille', *well[1:6])

    # Bumper quarter stations are set by the plan, independently of
    # the flatter lamp sweep. Turn the beam in before the arch lip.
    belt = [(0, 545, 2171), (354, 545, 2155), (516, 545, 2121),
            (683, 544, 2021), (798, 543, 1931), f[8]]
    strip('paint', surround[7:4:-1], belt[:3])
    paint(surround[5], belt[2], rim[2])
    # The three faces below the headlamp turn around the bumper beam.
    # Their intersections with the lens plane form one continuous crease.
    lower = plane(*rim[:3])
    middle = plane(belt[3], belt[4], seat(792, 620))
    inner = intersect(lower, middle, plane(belt[2], belt[3], rim[2]))
    outer = intersect(lower, middle, plane(belt[4], belt[5], rim[4]))
    paint(rim[2], rim[3], rim[4], outer, inner)
    strip('paint', [rim[2], inner, outer, rim[4]], belt[2:])
    paint(rim[4], f[8], f[7])
    intakes(body, f, foot, belt)


def intakes(body, f, foot, belt):
    """The central cooling inlet, two brake ducts and kicked-up front splitter."""
    paint, strip, pair = body.paint, body.strip, body.pair
    rim = [(0, 446, 2165), (312, 446, 2154), (353, 422, 2147),
           (318, 289, 2147), (284, 267, 2148), (0, 267, 2160)]
    throat = [(0, 419, 2114), (298, 419, 2100), (320, 403, 2096),
              (292, 315, 2098), (270, 301, 2099), (0, 301, 2111)]
    strip('trim', rim, throat)
    pair('grille', throat[0], throat[1], throat[4], throat[5])
    pair('grille', *throat[1:5])
    strip('paint', belt[:2], rim[:2])
    paint(belt[1], rim[1], rim[2])

    def duct(x, y, inset=0):
        return (x, y, 2123-.58*(x-440)+.15*(y-451)-inset)

    edge = [duct(x, y) for x, y in [
        (405, 421), (456, 460), (715, 454), (770, 416),
        (757, 308), (713, 265), (423, 253), (366, 296)]]
    floor = [duct(x, y, 46) for x, y in [
        (429, 403), (467, 432), (705, 426), (740, 400),
        (729, 321), (702, 295), (436, 282), (398, 311)]]
    body.ring('trim', edge, floor)
    pair('grille', *floor)
    # Horizontal vanes recessed within the return, ahead of the dark floor.
    for y in (325, 384):
        a, b = ((406, 727) if y == 325 else (423, 736))
        pair('accent', duct(a, y, 42), duct(b, y, 42), duct(b, y+12, 39), duct(a+4, y+12, 39))

    paint(rim[2], edge[0], edge[7], rim[3])
    paint(rim[2], belt[1], edge[1], edge[0])
    paint(belt[1], belt[2], edge[1])
    paint(belt[2], belt[3], edge[2], edge[1])
    paint(belt[3], belt[4], edge[3], edge[2])
    paint(belt[4], f[8], f[9], edge[3])
    paint(f[9], edge[3], edge[4])
    paint(rim[3], rim[4], edge[7])
    paint(rim[4], edge[6], edge[7])
    ledge = [(0, 224, 2170), (360, 224, 2149), (435, 218, 2133),
             intersect(plane(edge[6], edge[5], (435, 218, 2133)), at(x=728), at(y=222)),
             intersect(plane(edge[4], f[9], f[10]), at(x=768), at(y=239)), f[10]]
    pair('trim', rim[5], rim[4], ledge[1], ledge[0])
    pair('trim', rim[4], edge[6], ledge[2], ledge[1])
    paint(edge[6], edge[5], ledge[3], ledge[2])
    paint(edge[5], edge[4], ledge[4])
    paint(edge[5], ledge[4], ledge[3])
    paint(edge[4], f[9], f[10], ledge[4])
    underside(body, ledge, foot)


def underside(body, boundary, foot):
    for a, b in zip(boundary, boundary[1:]):
        body.pair('trim', a, b, foot)
    body.faces.append(('trim', (foot, opposite(foot), boundary[0])))


def tailgate(body, r, foot, flank, back):
    """Two-plane upright lamp sockets and a stepped gate below the backlight."""
    paint, pair, strip = body.paint, body.pair, body.strip
    post, shoulder, hip = flank

    def fold(y):
        return 673-.22*(y-780)

    def seat(x, y):
        return aft(x, y, 1991-.38*(x-580)-.15*(y-780)-.70*max(0, x-fold(y)))

    # Both ends of the diagonal crease are vertices of the red lens.
    inner = [seat(x, y) for x, y in [
        (fold(1023), 1023), (599, 986), (582, 834), (578, 742),
        (595, 712), (623, 704), (fold(704), 704)]]
    outer = [inner[0], *[seat(x, y) for x, y in [
        (652, 1044), (712, 1036), (755, 1000), (773, 910),
        (783, 756), (777, 721), (748, 705)]], inner[-1]]
    pair('tail', *inner)
    pair('tail', *outer)
    def hatch(x, y, offset=0):
        return aft(x, y, -seat(500, y)[2]+.038*(500-x)+offset)

    # A straight lip under the curved glass ends at the two light planes.
    gate = plane(hatch(0, 1064), hatch(500, 1064), hatch(0, 679))
    inside, outside = plane(*inner[:3]), plane(*outer[:3])
    corner = hatch(500, 1064)
    crown = intersect(plane(*back[:2], corner), gate, at(x=0))
    ridge = intersect(plane(*back[1:], corner), inside, outside)
    top = intersect(plane(back[2], post, ridge), outside, at(x=730))
    brow = intersect(plane(shoulder, post, top), outside, at(x=799))
    # A short crease continues the door waist into the rounded quarter.
    flank = intersect(plane(hip, r[5], r[6]), at(y=935), at(z=-1511))
    turn = intersect(plane(shoulder, brow, flank), outside, at(y=895))
    high = [corner, ridge, top, brow, turn]
    low = [seat(500, 679), seat(fold(679), 679), seat(821, 689)]
    paint(high[0], high[1], inner[0], inner[1])
    paint(high[0], inner[1], inner[2])
    paint(high[0], inner[2], inner[3], low[0])
    paint(low[0], inner[3], inner[4], inner[5])
    paint(low[0], inner[5], inner[6], low[1])
    paint(high[1], outer[0], outer[1])
    paint(high[1], high[2], outer[2], outer[1])
    paint(high[2], high[3], outer[3], outer[2])
    paint(high[3], high[4], outer[4], outer[3])
    paint(high[4], low[2], outer[5], outer[4])
    paint(low[2], outer[5], outer[6], outer[7])
    paint(low[2], outer[7], outer[8], low[1])
    strip('paint', back, [crown, *high[:2]])
    paint(back[2], high[1], high[2])
    paint(back[2], high[2], post)
    paint(post, high[2], high[3], shoulder)
    paint(shoulder, high[3], high[4], flank)
    paint(shoulder, flank, hip)
    paint(hip, flank, r[6], r[5])
    paint(flank, high[4], r[6])
    paint(r[6], high[4], r[7])
    paint(r[7], high[4], low[2])

    # A projecting handle shades the upper return. Its lower edge is
    # distinct from the recessed plate plane and the lower painted lip.
    handle = [hatch(260, 1026), hatch(338, 1010), hatch(371, 972)]
    lip = [hatch(264, 966, 30), hatch(338, 966, 22), hatch(371, 958)]
    grip = hatch(0, 1026)
    pair('trim', grip, handle[0], lip[0])
    body.faces.append(('trim', (grip, lip[0], opposite(lip[0]))))
    strip('trim', handle, lip)
    pocket = [aft(297, 924, 1956), aft(285, 819, 1976), aft(240, 794, 1981)]
    rim = [hatch(356, 860), hatch(323, 796), hatch(259, 760)]
    body.across('trim', lip[0], pocket[0])
    pair('trim', lip[0], lip[1], lip[2], pocket[0])
    pair('trim', lip[2], rim[0], pocket[0])
    body.across('paint', pocket[0], pocket[2])
    paint(*pocket)
    body.across('accent', aft(258, 912, 1963), aft(258, 809, 1983))
    strip('paint', rim, pocket)
    centre = hatch(0, 760)
    pair('paint', centre, rim[2], pocket[2])
    body.faces.append(('paint', (centre, pocket[2], opposite(pocket[2]))))
    paint(crown, high[0], handle[0], grip)
    paint(high[0], *handle)
    paint(high[0], handle[2], lip[2])
    paint(high[0], lip[2], rim[0], low[0])
    paint(low[0], *rim)
    bottom = hatch(0, 679)
    paint(low[0], rim[2], centre, bottom)

    # The lower hatch edge turns under sharply before the bumper comes
    # out to its own maximum depth. The side lamps stop above this fold.
    reveal = [aft(0, 662, 2009.4), aft(493, 660.5, 2000), aft(689, 638, 1953.6)]
    strip('trim', [bottom, *low[:2]], reveal)
    # The shoulder sweeps around the bumper in two courses. Each patch
    # through the lamp corner should catch one highlight across its width.
    def shoulder_row(upper, centre, stations):
        row = [centre]
        for a, b, (x, y) in zip(upper[:-1], upper[1:], stations, strict=True):
            row.append(intersect(plane(a, b, row[-1]), at(x=x), at(y=y)))
        strip('paint', upper, row)
        return row

    ledge = shoulder_row([*reveal, *low[1:]], aft(0, 597.5, 2058.7),
                         [(471, 594), (610, 604.5), (742, 613.5), (816, 607)])
    paint(low[2], ledge[4], r[8], r[7])
    beam = shoulder_row(ledge, aft(0, 550, 2128),
                        [(366, 550.5), (655, 550), (748, 570), (796, 574)])
    beam.append(r[8])
    paint(ledge[4], beam[4], beam[5])
    valance(body, r, foot, beam)


def valance(body, r, foot, beam):
    paint, pair, strip = body.paint, body.pair, body.strip
    # Keep the two diagonals through the corners of the octagonal cuts.
    # The root sits behind the entire opening, including the outer cheek.
    def socket(x, y):
        return aft(x, y, 2039-.46*(x-580)+.10*(y-314))
    a, b, c, d = [socket(x, y) for x, y in [(470,424),(690,424),(690,204),(470,204)]]
    pair('trim', a, b, c)
    pair('trim', a, c, d)
    centre = aft(0, 445, 2114)
    turn = intersect(plane(centre, *beam[:2]), plane(*beam[1:3], a), at(y=449))
    sill = [centre, turn, a, b]
    strip('paint', beam[:3], sill[:3])
    paint(beam[2], a, b)
    # Tall unlit reflectors return into the corners of the valance.
    def reflector(x, y):
        return aft(x, y, 1999-.94*(x-690)+.10*(y-424))
    edge = [reflector(702, 513), reflector(777, 513), reflector(761, 348), reflector(700, 348)]
    lens = [reflector(x, y) for x, y in [(716,495), (763,495), (751,372), (705,372)]]
    body.ring('trim', edge, lens)
    pair('red', *lens)
    paint(beam[2], beam[3], edge[0], b)
    paint(beam[3], beam[4], edge[1], edge[0])
    paint(beam[4], beam[5], r[9], edge[1])
    paint(b, edge[0], edge[3])
    paint(edge[1], r[9], edge[2])
    pair('trim', b, edge[3], c)
    pair('trim', edge[3], edge[2], r[10], c)
    pair('trim', r[9], edge[2], r[10])
    # Chamfered diffuser opening, with a V rising under the centre rib.
    ridge = [aft(0, 406, 2108), aft(374, 406, 2092), aft(429, 366, 2079), aft(445, 224, 2055)]
    strip('trim', sill[:2], ridge[:2])
    pair('trim', sill[1], a, ridge[2], ridge[1])
    pair('trim', a, d, ridge[3], ridge[2])
    valley = [aft(0, 274, 2050), aft(54, 274, 2050), aft(102, 376, 2055),
              aft(366, 376, 2043), aft(401, 343, 2036), aft(414, 227, 2012)]
    pair('trim', ridge[0], valley[0], valley[1], valley[2])
    pair('trim', ridge[0], valley[2], valley[3], ridge[1])
    strip('trim', ridge[1:], valley[3:])
    centre = aft(0, 222, 2026)
    pair('grille', centre, valley[0], valley[1])
    pair('grille', centre, *valley[1:])
    underside(body, [centre, valley[-1], ridge[-1], d, c, r[10]], foot)


def sections():
    body = Panels()
    front = arch(body, True)
    rear = arch(body, False)
    nose_side, tail_side = flanks(body, front, rear)
    cowl, back, roofline, window = cabin(body, nose_side[0], tail_side[0])
    fittings(body)
    nose(body, front[0], front[2], nose_side, cowl)
    tailgate(body, rear[0], rear[2], tail_side, back)
    return body.faces, roofline, window
