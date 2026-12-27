"""JDM 08MY CBA-R35. Build a single closed, stock shell in Blender.

Coordinates in mm from the axle midpoint, X to vehicle left, Y up, Z forward.
The side and plan come from the 2008 R35 DXF. Keep the hood, the lamp sweep
and the front skirt independent: at a given width all three end at different Z.
"""
import json
from math import cos, pi, sin
from pathlib import Path
import sys
from types import SimpleNamespace

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parent))
from blender_shell import End, Skin, build_mesh, plane_height, solve
from integra_dc5 import write_export


def m(values):
    return [round(x/1000, 6) for x in values]


def lateral(a,b,c,h,z):
    """Intersect a shoulder plane with a height and a longitudinal station."""
    return plane_height((a[1],a[0],a[2]),(b[1],b[0],b[2]),(c[1],c[0],c[2]),h,z),h,z


def profile(points):
    return [m((z, h)) for x, h, z in points]


class Body(Skin):
    def __init__(self):
        # These finishes are part of the skin, not floating trim. Blender
        # checks each seam, including the grilles and the exhaust walls.
        super().__init__({'duct': 'grille', 'tube': 'metal'})

    def strip(self, group, row, other, reverse=()):
        """Corresponding stations on two rails. Keep each fold explicit."""
        assert len(row) == len(other)
        for i, (a, b, c, d) in enumerate(zip(row, row[1:], other, other[1:])):
            if group == 'glass':
                self.face(group, a, b, d, c)
            elif i in reverse:
                self.face(group, a, b, c)
                self.face(group, b, d, c)
            else:
                self.face(group, a, b, d)
                self.face(group, a, d, c)

    def join(self, group, row, other, steps):
        """Walk the adjacent edges of an irregular strip in drawing order."""
        assert set(steps) <= {'a', 'b'}
        i = j = 0
        for advance in steps:
            a, b = row[i], other[j]
            if advance == 'a':
                i += 1
                self.face(group, a, row[i], b)
            else:
                j += 1
                self.face(group, a, other[j], b)
        assert i == len(row)-1 and j == len(other)-1, (group, row, other, steps)


def front_plane(h):
    return 923+.042*(h-800)


def rear_plane(h):
    return 944+.033*(h-785)


def flank(h,z):
    return 898+.033*(h-765)-(.011 if z>0 else .059)*z,h,z


def quarter(h,z):
    # The outer shoulder rolls in above the arch, then wraps towards the lamps.
    return rear_plane(h)-.42*(h-792)+.21*min(0,z+1640),h,z


# The window sill and the rising crease (DXF 27E1D) bound the same panels.
# Share their control points with the mirror foot, C pillar and rear deck.
GLASS_FRONT, GLASS_REAR = (791,945,553), (763,1017,-1076)
DOOR_TOP, WAIST = flank(794,646), (880.5,848,0)
HIP, SHOULDER = quarter(895,-721), quarter(925,-1640)


def front_band(h,z):
    return lateral(DOOR_TOP,WAIST,GLASS_FRONT,h,z)


def haunch(h,z):
    return lateral(HIP,SHOULDER,GLASS_REAR,h,z)


def lid(x,z):
    return x,1036+.05*(z+1820)-.031*x,z


def pillar(seam, back, sill):
    # A single node where the rear window surround, the shoulder ledge
    # and the return to the deck meet. Each panel is an actual flat.
    def corner(z):
        h = solve(lambda y: plane_height(seam,back,sill,haunch(y,z)[0],z)-y,1080)
        return haunch(h,z)
    def offset(z):
        x,h,_ = corner(z)
        return h-plane_height(sill,lid(593,-1782),SHOULDER,x,z)
    return corner(solve(offset,-1260))


def canopy(s):
    # Six sections along the convex crown. Each transverse pitch is
    # constant between the two glass headers. The rails turn down to the
    # side glass separately from the crown, especially at the rear pillar.
    f = [(0,1311,193),(292,1306,160),(515,1293,91),(576,1281,64)]
    widths = [p[0] for p in f]
    drops = (0,7,25,42)
    def section(h,z):
        return [(x,h-d,z) for x,d in zip(widths,drops)]

    def knee(p,d):
        # Every facet across the header has the same longitudinal pitch.
        # Solve the actual 3D fold, including the sweep at each side.
        x,h,z = p
        a = lambda t: h+(z-t)*43/161
        b = lambda t: 1370-d-(t+248)*16/280
        t = solve(lambda t: a(t)-b(t))
        return x,a(t),t

    fore = [knee(p,d) for p,d in zip(f,drops)]
    aft = [(x,1337-d+(z+780)*33/189,z)
           for x,d,z in zip(widths,drops,[-969,-945,-897,-985])]
    sections = [f,fore,section(1370,-248),section(1360,-558),section(1337,-780),aft]
    rails = [row[-1] for row in sections]
    r = aft[:3]
    for a,b in zip(sections,sections[1:]):
        for i in range(3):
            s.face('roof',a[i],a[i+1],b[i+1],b[i])

    # The scuttle and the top and bottom contours of both panes have
    # measurable sweep in plan. The front screen is widest at the cowl.
    cowl = [(0,980,1009),(380,973,957),(616,955,864),(748,942,765)]
    foot = [(0,931,955),(380,938,921),(642,944,812),(753,942,737)]
    s.strip('trim', cowl, foot)
    wind = [foot, [(0,1120,596),(344,1118,561),(583,1104,473),(670,1082,424)],
            [(0,1247,341),(313,1242,302),(540,1225,222),(606,1207,174)], f]
    for a,b in zip(wind, wind[1:]):
        s.strip('glass', a, b)
    sill = [(0,1069,-1723),(325,1065,-1689),(594,1054,-1610)]
    back = [r, [(0,1207,-1335),(318,1200,-1308),(565,1173,-1240)], sill]
    for a,b in zip(back, back[1:]):
        s.strip('glass', a, b)

    # Black windscreen pillars form the dark continuous leading edge seen
    # on the early GT-R. Keep the broad C pillars and roof band body colour.
    leading = (782,941,690)
    upper = [GLASS_FRONT,(735,1088,339),(670,1231,100),(646,1285,0),
             (650,1279,-265),(658,1256,-536),(670,1220,-736),(686,1170,-959)]
    # Cut the rear side glass into the plane of the C pillar. Its trailing
    # point and the end of the roof rail lie on the two adjoining facets.
    upper.append(lateral(rails[-1],upper[7],back[1][-1],1150,-992))
    # The glass surround and the base of the C pillar each form a broad
    # plane right up to the cut at the back of the side window.
    buttress = pillar(upper[8],back[1][-1],sill[-1])
    lower = [upper[0],front_band(955,190),front_band(973,-218),
             haunch(989,-560),haunch(1006,-920),GLASS_REAR]
    upper.append(lateral(upper[8],lower[5],buttress,1040,-1087))
    lower.append(upper[-1])
    s.join('glass', upper, lower, 'abaabaababaabab')
    s.face('frame', leading, cowl[-1], foot[-1])
    s.face('frame', leading, foot[-1], upper[0])
    s.strip('frame', [row[-1] for row in wind], upper[:4], (0,1))
    # Side elevations use the aperture plus the black A pillar. The
    # roof band, metal quarter and lower shoulder belong to the paint.
    perimeter = [leading, cowl[-1], *[row[-1] for row in wind],
                 *upper[3:], *reversed(lower[:-1])]
    s.join('paint', rails, upper[3:8], 'abaababab')
    s.paint(rails[-1], r[-1], back[1][-1])
    s.paint(rails[-1], back[1][-1], upper[8],upper[7])
    s.paint(upper[8], back[1][-1], sill[-1], buttress)
    s.paint(upper[8], upper[9], lower[5], buttress)
    belt = [leading, *lower[:-1], buttress]
    s.physics.update(blackPillars=True, roofline=profile(perimeter),
                     sideGlass=profile(upper+lower[-2:0:-1]),
                     windscreen=m([cowl[0][1],cowl[-1][0],cowl[0][2],1370,f[-1][0],f[0][2]]),
                     cabin=[m([leading[1],leading[0],buttress[2],leading[2],*buttress[:2]]),
                            m([rails[2][1],rails[2][0],rails[4][2],rails[1][2],*rails[4][:2]])])
    return cowl, belt, sill


def wheel_well(s, front):
    # One flat pressing per wing. Each return between the two concentric
    # outlines is a true plane: corresponding chords are parallel in 3D.
    # At full lock a 265/40 front tyre sweeps a 383.6 mm radius in plan.
    if front:
        axle, inside, plane = 1390, 445, front_plane
        arc = [(388,396),(372,493),(331,594),(250,681),(158,741),(61,760)]
        heights, base, width = (233,239), 126, 930
    else:
        axle, inside, plane = -1390, 579, rear_plane
        arc = [(373,394),(356,493),(309,590),(238,672),(150,731),(58,755)]
        heights, base, width = (257,326), 128, 947.5
    origin = arc[0][1]
    inset = width-plane(arc[-1][1])
    outline = [(arc[0][0],heights[0]), *arc,
               *((-z,h) for z,h in reversed(arc)), (-arc[0][0],heights[1])]
    lip = [(plane(h)+inset,h,axle+d) for d,h in outline]
    brow = []
    for d,y in outline:
        h = origin+(y-origin)*1.08 if y>origin else y
        brow.append((plane(h),h,axle+d*1.08))
    for a,b,p,q in zip(lip,lip[1:],brow,brow[1:]):
        s.paint(a,b,q,p)
    l, r = lip[0], lip[-1]
    a = (l[0]-8, base, l[2])
    b = (r[0]-8, 128 if front else 168, r[2])
    # Closed liner, two top stations inboard of the complete steering sweep.
    c, d = (inside,a[1],a[2]), (inside,b[1],b[2])
    e, f = (inside,820,a[2]), (inside,820,b[2])
    s.fan('trim', e, c, a, *lip[:7], f)
    s.fan('trim', f, *lip[6:], b, d)
    s.face('trim', c, d, f, e)
    return brow, (l,a,c), (r,b,d), lip[6]


def mirrors(s, a, b, toe):
    # One triangular footprint cut into the shoulder below the glass.
    stem = [(835,978,371),(840,978,260),(900,975,320)]
    s.strip('housing', [a,b,toe,a], stem+[stem[0]])
    # Back face and a short swept cap. The measured width is 2020 open.
    lens = [(832,984,257),(986,978,217),(1010,999,225),
            (1005,1055,243),(921,1086,266),(844,1071,282)]
    edge = [(849,986,392),(967,1001,337),(921,1065,377)]
    s.fan('housing', edge[1], *lens[1:4], edge[2])
    s.fan('housing', edge[2], *lens[3:], lens[0], edge[0])
    s.face('housing', edge[0], stem[0], stem[2])
    s.face('housing', edge[0], stem[2], edge[1])
    s.face('housing', edge[1], stem[2], lens[1])
    s.face('housing', lens[1], stem[2], stem[1])
    s.face('housing', lens[1], stem[1], lens[0])
    s.face('housing', lens[0], stem[1], stem[0])
    s.face('housing', lens[0], stem[0], edge[0])
    s.face('housing', *edge)
    s.fan('mirror', lens[4], lens[5], *lens[:4])


def sides(s, belt, fw, rw, front_foot, rear_foot):
    # The front crest dives into the diagonal outlet ahead of the waist.
    # Meet the bonnet return, crown and the bumper on three real creases.
    # The whole area around the arch is a single planar cut-out. Triangles
    # within that panel must keep the same normal in every light.
    def crest(z):
        return 803+.062*(z-1510)

    def crown(z,h):
        return front_plane(h)-.68*(h-crest(z))

    def sweep(z,h):
        return front_plane(h)-.53*(h-803+.50*(z-1510))

    def corner(z,h):
        return front_plane(h)-.17*(z-fw[0][2])

    mid = (front_plane(803),803,1510)
    h = 838
    z = solve(lambda z: crown(z,h)-sweep(z,h))
    ridge = [(sweep(z,y),y,z) for z,y in [(1907,677),(1792,746)]]
    ridge += [(crown(z,h),h,z)]
    ridge += [(crown(z,y),y,z) for z,y in [(1250,858),(1041,863),(919,crest(919))]]
    z = fw[1][2]
    h = solve(lambda h: sweep(z,h)-front_plane(h))
    join = (front_plane(h),h,z)
    h = solve(lambda h: sweep(1900,h)-corner(1900,h))
    angle = (corner(1900,h),h,1900)
    s.paint(*fw[1:],ridge[-1],mid,join)
    s.paint(mid,*ridge[2:])
    s.paint(*ridge[:3],mid,join,angle)
    nose = ridge[-1]

    # The lower relief runs level under the door, then fades into the
    # rear pressing. Its upper and lower edges meet that plane separately.
    def seam(h):
        return flank(h,solve(lambda z: flank(h,z)[0]-rear_plane(h),-740))

    fold, middle_low = flank(326,0), (895.5,248,0)
    sill_edge = seam(326)
    def rocker(h,z):
        offset = (middle_low[0]-fold[0])*(fold[1]-h)/(fold[1]-middle_low[1])
        return flank(fold[1],z)[0]+offset,h,z

    front_low = rocker(242,585)
    z = solve(lambda z: rocker(254,z)[0]-rear_plane(254),-600)
    rear_low = rocker(254,z)

    # The vent is the narrow return between the wing lip and the door.
    # The two diagonal edges stay apart all the way to the lower corner.
    door, waist, hip = DOOR_TOP, WAIST, HIP
    def wing(y,z):
        return lateral(nose,fw[-1],front_low,y,z)
    bar0, bar1 = wing(708,871), flank(730,650)
    end, slit = flank(396,606), (898,713,827)
    z = solve(lambda z: lateral(bar0,slit,end,348,z)[0]-wing(348,z)[0],621)
    rim = wing(348,z)
    z = solve(lambda z: lateral(front_low,end,rim,326,z)[0]-flank(326,z)[0],588)
    vent = flank(326,z)
    s.paint(nose,fw[-1],front_low,rim,bar0)
    s.paint(front_low,vent,end,rim)
    s.face('tube', nose, door, bar1)
    s.face('tube', nose, bar1, bar0)
    s.face('tube', bar0, bar1, slit)
    s.face('duct', bar0,slit,end,rim)

    # Keep the outermost door fold almost level with the arch crown.
    # It meets the rising crease only at the top of the side outlet.
    bulge = seam(792)
    y = solve(lambda y: lateral(waist,hip,bulge,y,0)[0]-flank(y,0)[0],792)
    roll_in = flank(y,0)
    s.paint(end,slit,bar1)
    s.paint(door,roll_in,fold,vent,end,bar1)
    s.paint(door,waist,roll_in)
    bow = lateral(waist,hip,bulge,875,-389)
    s.paint(waist,bow,hip,bulge,roll_in)
    s.paint(sill_edge,fold,roll_in,bulge)
    s.paint(vent,fold,middle_low,front_low)
    s.paint(fold,sill_edge,rear_low,middle_low)
    lf, bf, _ = front_foot
    lr, br, _ = rear_foot
    s.fan('trim', bf, lf, fw[-1], front_low)
    skirt = (887,128,285)
    s.strip('trim', [front_low, middle_low, rear_low], [bf,skirt,br])
    s.join('trim', [bf,skirt,br], [front_foot[2],rear_foot[2]], 'aba')
    s.fan('trim', br, lr, rw[0], rear_low)
    # Return from the A pillar to the mirror foot. Keep its base entirely
    # below the glass and share its three edges with the shoulder.
    s.paint(ridge[-2], nose, belt[0])
    s.paint(nose, door, belt[0])
    s.paint(belt[0], belt[1], door)
    a = front_band(934,393)
    b = front_band(942,250)
    toe = front_band(908,318)
    s.paint(belt[1],belt[2],b,a)
    s.paint(door,belt[1],a,toe,waist)
    s.paint(waist,toe,b,belt[2],belt[3])
    mirrors(s,a,b,toe)
    s.paint(bow,waist,belt[3])
    s.paint(bow,*belt[3:5])
    s.paint(bow,belt[4],hip)
    # Broad rear quarters start ahead of the wheel centre. The shallow
    # upper crease continues to the back, distinct from the outer flare.
    shoulder = [SHOULDER,quarter(930,-1935)]
    apex = quarter(792,-1640)
    z = rw[-2][2]
    roll = quarter(solve(lambda h: quarter(h,z)[0]-rear_plane(h),700),z)
    s.paint(*rw[:-1],roll,apex,bulge,sill_edge,rear_low)
    s.paint(bulge,apex,SHOULDER,hip)
    s.paint(hip,*belt[4:],SHOULDER)
    return ridge, shoulder, (corner, join, angle), (apex,roll), (bulge,roll_in,door)


def front(s, cowl, fw, foot, ridge, leading, panels):
    # Distinct front stations for the painted return, the chin and the
    # bumper crossbar. All dimensions are from the early, pre-LED nose.
    l, a, c = foot
    corner, join, edge_corner = panels
    # The upper cheeks turn straight down. At the crossbar their lower
    # facets slope back into the splitter. Intersect the cuts with each
    # other and with the side so every four-corner patch is planar.
    plan = [(484,2247),(680,2166),(850,2050),(edge_corner[0],1900)]
    cheek = End(1,406,plan,[0,0,0])
    chin = End(1,406,plan,[.24,.265,.39])
    lower = [chin.point(0,483,252),chin.joint(1,251),chin.joint(2,255)]
    crease = [cheek.point(0,484,406),cheek.joint(1,406),cheek.joint(2,406),cheek.corner(corner,406)]
    lip = [(0,226,2305),(240,226,2300),(395,227,2292)]
    bottom = [(0,257,2232)]
    for i,(x,z) in enumerate([(310,2220),(353,2218)]):
        bottom.append((x,plane_height(lip[i],lip[i+1],bottom[i],x,z),z))
    for x,z in [(530,2259),(657,2199),(802,2110)]:
        i = len(lip)-3
        h = plane_height(lip[-1],bottom[-1] if i==0 else lower[i-1],lower[i],x,z)
        lip.append((x,h,z))
    edge = (corner(1990,233),233,1990)
    def finish(h):
        x,_,z = chin.corner(corner,h)
        return plane_height(edge,lip[-1],lower[2],x,z)-h

    lower.append(chin.corner(corner,solve(finish,294)))
    lip.extend([edge,fw[0]])
    bottom.append(lower[0])
    toe = [(x-7 if x else 0, round(155-.033*x), z-11) for x,h,z in lip]
    s.strip('trim', lip, toe)
    s.strip('trim', [l,fw[0]], [a,toe[-1]])
    s.fan('trim', c, a, *reversed(toe), (0,c[1],c[2]))

    # Central opening: recessed upper mouth, projecting dark bridge and
    # the two braces in the lower mouth. No late-model V-shaped garnish.
    mid = [(0,406,2291),(276,406,2271),(301,406,2269),crease[0]]
    high = [(0,526,2290),cheek.point(0,486,545)]
    for i in range(3):
        s.paint(lip[i],lip[i+1],bottom[i+1],bottom[i])
    s.join('trim', mid, high, 'aaba')
    for i in (0,2):
        # Return into the two openings. A shallow painted flange separates
        # the apron from the dark cross-member.
        b, d = bottom[i:i+2], mid[i:i+2]
        inner = [(x,h+8,z-39) for x,h,z in b]
        upper = [(x,h-17,z-78) for x,h,z in d]
        s.strip('trim', b, inner)
        s.strip('duct', inner, upper)
        s.strip('trim', upper, d)
        for j in ([1] if i==0 else [0,1]):
            s.strip('trim', [b[j],d[j]], [inner[j],upper[j]])
    s.strip('trim', bottom[1:3], mid[1:3])
    mouth = [(0,647,2202),(380,644,2189),(390,616,2202),
             (318,546,2228),(0,558,2250)]
    throat = [(x*.95, h*.84+94, 2158) for x,h,z in mouth]
    s.strip('trim', mouth, throat)
    s.face('duct', *throat)
    s.strip('trim', high[:2], list(reversed(mouth[3:])))
    s.paint(mouth[1], mouth[2], high[-1])
    s.face('trim', mouth[2], high[1], mouth[3])
    # Leading edge of bonnet and painted shoulders above the lamps.
    bend = [(0,845,1822),(453,831,1822)]
    crest = [(0,939,1372),(453,925,1372)]

    # Each lamp replaces the wing over a 660 mm sweep. Fit the lower edge
    # and the tip separately in elevation and check each Z against the plan.
    inner = [(573,663,2117),(645,746,1914),(725,827,1647),(833,851,1488)]
    outer = [(796,611,2018),(818,650,1964),(838,744,1794),
             (849,817,1606),(851,847,1494),inner[-1]]

    # Intersect the three cap planes at the bonnet corner.
    def flank(x,z):
        return plane_height(bend[1],inner[0],inner[1],x,z)

    brow = [(0,662,2213),(393,flank(393,2199),2199)]
    joint = (0,728,2137)
    def ridge_depth(x):
        return solve(lambda z: plane_height(*brow,joint,x,z)-plane_height(*bend,joint,x,z),2137)
    x = solve(lambda x: flank(x,ridge_depth(x))-plane_height(*bend,joint,x,ridge_depth(x)),260)
    z = ridge_depth(x)
    edge = [joint,(x,flank(x,z),z)]
    s.strip('paint', brow, mouth[:2])
    s.paint(brow[1], mouth[1], high[-1])

    # The inner point and the lower edge of each lamp cut into two
    # continuous bumper planes, with a straight return at the lamp corner.
    def line(x,z):
        return x,plane_height(brow[1],high[1],inner[0],x,z),z
    u = line(680,2166)
    inner = [line(614,2155),line(570,2140),*inner]
    s.paint(high[1],u,*inner[:3],brow[1])
    v = (850,plane_height(u,inner[0],outer[0],850,2050),2050)
    s.paint(u,v,outer[0],inner[0])
    s.paint(v,outer[0],ridge[0])
    s.paint(v,ridge[0],edge_corner)
    s.strip('head', inner, outer, (0,1,2,3))

    # Use the facet itself for light origins, including the Z coordinate.
    def centre(i, j, k):
        return m([sum(values)/3 for values in zip(i,j,k)])
    s.physics.update(headCenter=centre(inner[2],outer[2],inner[3]),
                     frontIndicator=centre(outer[1],inner[2],outer[2]))
    s.paint(outer[0], outer[1], ridge[0])
    s.strip('paint', outer[1:4], ridge[:3], (1,))
    s.paint(outer[3], outer[4], ridge[2])
    s.paint(outer[4], inner[-1], ridge[3])
    s.paint(outer[4], ridge[2], ridge[3])

    upper = [high[1],u,v,edge_corner]
    for i in range(3):
        s.paint(lip[i+3],lip[i+4],lower[i+1],lower[i])
        s.paint(lower[i],lower[i+1],crease[i+1],crease[i])
        s.paint(crease[i],crease[i+1],upper[i+1],upper[i])
    s.paint(lip[-2],fw[0],fw[1],join,edge_corner,crease[-1],lower[-1])
    # The hood rises most steeply across the first 300 mm. The two ducts
    # sit on a common planar band between the next pair of stations.
    s.paint(*brow,edge[1],edge[0])
    s.paint(*edge,bend[1],bend[0])
    s.paint(brow[-1],edge[-1],bend[-1],inner[3],inner[2])
    s.paint(bend[1],inner[3],inner[4])
    kink = (635,plane_height(bend[1],crest[1],inner[4],635,1370),1370)
    s.paint(crest[1],kink,inner[4],bend[1])
    s.paint(inner[4], inner[5], kink)
    s.paint(kink, inner[5], ridge[3])
    s.paint(ridge[3], ridge[4], kink)
    s.paint(ridge[4], leading, cowl[-1])
    s.paint(ridge[4], cowl[-1], kink)
    s.strip('paint', [*crest,kink], cowl[:3])
    s.paint(kink, cowl[2], cowl[3])
    def bonnet(x,z):
        return (x, 845+(1822-z)*94/450-x*14/453, z)
    opening = [bonnet(x,z) for x,z in [(320,1440),(412,1440),(382,1660),(348,1660)]]
    s.face('duct', *opening)
    s.paint(*crest, opening[1], opening[0])
    s.paint(*bend, opening[2], opening[3])
    s.paint(bend[0], crest[0], opening[0], opening[3])
    s.paint(bend[1], crest[1], opening[1], opening[2])
    return [crease[-1],crease[2],lip[3],lip[0]]


def lamps(s):
    # Depth at the deck break and rake per mm of height. The outer pair
    # is on a steeper corner in plan, not on the central number plate plane.
    spans = [(0,2328),(320,2328),(578,2272),(796,2160)]
    face = End(-1,706,spans,[-.395]*3)
    def panel(x,h):
        return face.point(0 if x<=320 else 1 if x<=578 else 2, x, h)
    lower = [panel(x,706) for x,z in spans]
    # One broad centre spans the two lamp panels above the number plate.
    def joint(h,z):
        x = solve(lambda x: face.point(1,x,h)[2]-z,260)
        return x,h,z
    bevel = joint(822,-2300)
    high = joint(1015,-2200)
    upper = [(0,high[1],high[2]),high,panel(578,1000)]
    # Intersect the last plane with the upper quarter so that the ridge
    # joins the lamp surround without an extra diagonal at the corner.
    h = solve(lambda h: quarter(h,panel(796,h)[2])[0]-796,960)
    upper.append(panel(796,h))
    s.paint(lower[0],lower[1],bevel,(0,822,-2300))
    s.paint((0,822,-2300),bevel,upper[1],upper[0])
    for i,(x,h,r) in enumerate([(478,844,82),(683,861,99)],1):
        circle = [panel(x+r*cos(k*pi/6), h+r*sin(k*pi/6)) for k in range(12)]
        # The lens perimeter is also the cut line on the surrounding panel.
        s.paint(lower[i],lower[i+1],*circle[11:6:-1])
        s.paint(lower[i+1],upper[i+1],circle[1],circle[0],circle[11])
        s.paint(upper[i+1],upper[i],*circle[5:0:-1])
        border = [bevel] if i==1 else []
        s.paint(upper[i],*border,lower[i],circle[7],circle[6],circle[5])
        s.face('tail', *circle)
    s.physics['rearIndicator'] = m(panel(683,861))
    return upper, lower


def spoiler(s, glass, top, shoulder, buttress):
    # Two convex cut-outs in the main lid. All raised vertices behind the
    # mounting line leave with the optional factory wing, as on the DC2.
    front = [lid(0,-1840),lid(320,-1825),lid(593,-1782)]
    s.strip('paint', glass, front)
    s.paint(glass[-1], front[-1], shoulder[-2], buttress)
    s.paint(shoulder[-2], front[-1], shoulder[-1])
    s.strip('paint', front[:2], top[:2])
    a,b,c,d = lid(455,-1900),lid(621,-1868),lid(602,-2086),lid(462,-2116)
    s.strip('paint', front[1:], [a,b])
    s.strip('paint', [d,c], top[1:3])
    s.strip('paint', [front[1],top[1]], [a,d])
    s.paint(front[-1], b, shoulder[-1])
    s.paint(shoulder[-1], b, c)
    s.paint(shoulder[-1], c, top[3])
    s.paint(c, top[2], top[3])
    # The aerofoil sweeps forwards at both tips and turns down over
    # each open support. The upper and lower skins meet at a narrow edge.
    def section(x,z0,z1,h,drop):
        return [(x,h-12,z0),(x,h,z1),(x,h-drop,z1+13),(x,h-drop-6,z0+12)]
    blade = [section(0,-2044,-2246,1125,34),
             section(505,-1960,-2176,1127,39),
             section(646,-1900,-2106,1119,45),
             section(704,-1810,-2058,1103,48)]
    blade[-1][0] = (704,1052,-1810)
    blade[-1][3] = (704,1043,-1798)
    for i,(p,q) in enumerate(zip(blade,blade[1:])):
        for j in range(4):
            if i==1 and j==2:
                continue
            k = (j+1)%4
            s.strip('paint', [p[j],p[k]], [q[j],q[k]])
    s.paint(*blade[-1])
    s.strip('paint', [a,b,c,d,a], [blade[1][3], blade[2][3], blade[2][2],
                                   blade[1][2], blade[1][3]])


def outlets(s, sockets, edge, heel):
    # Two hollow finishers in one dark pocket on each side. The return
    # shares the root of each sleeve, including the bridge between them.
    # DXF side ellipses are 120 mm tall but only 37.6 mm wide.
    # Both rims follow the plan sweep of the two centres (44 over 140).
    inner, outer = sockets
    sweep = (inner['depth']-outer['depth'])/(outer['x']-inner['x'])
    for j,tip in enumerate(sockets):
        x, y, z = tip['x'], tip['y'], -tip['depth']
        def ring(radius, depth):
            return [(x+radius*cos(i*pi/4), y+radius*sin(i*pi/4),
                     z+depth+sweep*radius*cos(i*pi/4)) for i in range(8)]
        # A short metal return, with the deep passage inside the valance.
        root = ring(tip['rx'],12)
        rim = ring(tip['rx'],0)
        bore = ring(tip['rx']-7,4)
        # Preserve both octagonal lips. Four vertices suffice at the blind end.
        back = ring(tip['rx']-7,88)[::2]
        def loop(part,lo,hi):
            s.strip(part,lo+[lo[0]],hi+[hi[0]])
        loop('tube',root,rim)
        loop('tube',rim,bore)
        for i in range(4):
            a, b = back[i], back[(i+1)%4]
            s.face('duct', a, bore[2*i], bore[2*i+1])
            s.face('duct', a, bore[2*i+1], b)
            s.face('duct', b, bore[2*i+1], bore[(2*i+2)%8])
        s.face('duct', *back)
        corners = [edge[j+1],edge[j],heel[j],heel[j+1]]
        for i,q in enumerate(corners):
            p = corners[(i+1)%4]
            s.face('duct', q, root[2*i+1], root[(2*i+2)%8])
            s.face('duct', q, p, root[(2*i+2)%8])
            s.face('duct', p, root[(2*i+2)%8], root[(2*i+3)%8])


def rear(s, rw, foot, shoulder, buttress, glass, sockets, panels):
    top, lower = lamps(s)
    spoiler(s, glass, top, shoulder, buttress)
    # The valance rises aft of the wheel. Its top crease, the belt
    # and the upper break at the taillights are three separate rails.
    l,a,c = foot
    apex, roll = panels
    def return_edge(h,z):
        width = rear_plane(h)+.086*(z-roll[2])+.179*min(z+1930,0)
        return width,h,z

    def turn_at(z):
        return quarter(solve(lambda h: return_edge(h,z)[0]-quarter(h,z)[0]),z)

    turn = return_edge(671,-2123)
    # The outboard facet runs through the edge of the lamp panel and
    # the wraparound. Its upper end meets the same crease as the flank.
    upper = End(-1,706,[(796,2160),(turn[0],-turn[2]-.395*(706-turn[1]))],[-.395])
    def flank(z,h):
        return rear_plane(h)+.086*(z-roll[2])+.179*(z+1930)

    def at_height(h):
        return upper.corner(flank,h)
    h = solve(lambda y: quarter(y,at_height(y)[2])[0]-at_height(y)[0],770)
    bevel, corner = turn_at(-1930), at_height(h)
    low = return_edge(360,-1930)
    s.paint(apex,roll,bevel,corner,top[-1],*reversed(shoulder))
    s.paint(roll,rw[-2],rw[-1],low,bevel)
    s.paint(top[-1],lower[-1],turn,corner)

    # Cut the number plate into the central panel. Keep every band from
    # this opening through the exhaust recess on the same swept planes.
    depth = -turn[2]-.125*(706-turn[1])
    valance = End(-1,706,[(320,2328),(578,2272),(796,2160),(turn[0],depth)],[-.08,-.125,-.125])
    rim = valance.corner(flank,515)
    rub = [(0,515,-2350),valance.point(0,320,515),valance.joint(1,515),valance.joint(2,515)]
    jamb = valance.point(0,320,682)
    opening = [(0,jamb[1],jamb[2]),jamb,rub[1],rub[0]]
    recess = [(0,660,-2280),(278,660,-2280),(266,532,-2280),(0,532,-2280)]
    s.strip('paint', lower[:2], opening[:2])
    s.strip('paint', opening, recess)
    s.face('duct', *recess)
    s.paint(lower[1],opening[1],rub[1],rub[2],lower[2])
    s.paint(lower[2],rub[2],rub[3],lower[3])
    s.paint(lower[3],rub[3],rim,turn)
    band = End(-1,515,[(x,-z) for x,y,z in [*rub,rim]],[.144,.075,.033,.033])
    *apron, end = band.row(420,flank)
    for i in range(3):
        s.paint(rub[i],rub[i+1],apron[i+1],apron[i])
    s.paint(rub[-1],rim,end,apron[-1])
    s.paint(bevel,low,end,rim,turn,corner)
    pocket = [(475,245,-2263),(624,241,-2218),(783,252,-2168)]
    outlets(s, sockets, apron[1:], pocket)
    edge = [(0,360,-2318),(375,348,-2294),(468,224,-2232)]
    s.strip('trim', apron[:2]+[pocket[0]], edge)
    base = [(0,256,-2200),(398,240,-2182)]
    s.strip('duct', edge[:2], base)
    s.face('trim', edge[1],base[1],edge[2])
    outer = (826,222,-2082)
    s.strip('trim', [end,apron[-1]], [outer,pocket[-1]])
    s.face('trim', rw[-1],low,outer)
    s.face('trim', low,end,outer)
    s.face('trim', rw[-1],outer,a)
    s.face('trim', rw[-1],l,a)
    s.fan('trim', c, a,outer,*reversed(pocket),edge[-1],*reversed(base),(0,c[1],c[2]))
    return [rub[0],rub[2],rim,bevel]


def build(c):
    s = Body()
    s.stations = c.images
    s.physics = dict(sill=.128,archLiners=True)
    cowl, belt, back = canopy(s)
    fw, front_toe, first, front_peak = wheel_well(s, True)
    rw, last, rear_toe, rear_peak = wheel_well(s, False)
    ridge, shoulder, panels, turns, side_profile = sides(s,belt,fw,rw,first,last)
    nose = front(s,cowl,fw,front_toe,ridge,belt[0],panels)
    tips = json.loads((root/'vehicle.json').read_text())['exhaust']['tips']
    tail = rear(s,rw,rear_toe,shoulder,belt[-1],back,[t for t in tips if t['x']>0],turns)
    stations = [*tail,rear_peak,*side_profile,ridge[-1],front_peak,*nose]
    s.physics['body'] = [m([z,x,h]) for x,h,z in stations]
    p, q, r, t = [foot[2] for foot in [front_toe,first,last,rear_toe]]
    def centre(v):
        return 0,v[1],v[2]
    s.strip('trim', [p,q,r,t], [centre(v) for v in [p,q,r,t]])
    return s


if __name__ == '__main__':
    dest = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    dest.mkdir(parents=True, exist_ok=True)
    cfg = SimpleNamespace(**json.loads((root/'docs/stations.json').read_text()))
    cfg.id = cfg.key
    cfg.wheelbase = cfg.size[3]
    cfg.title = '2008 日规 Nissan GT-R CBA-R35'
    groups, shape = build_mesh(cfg, root, dest, build, 'Nissan GT-R', limit=1500)
    write_export(cfg, root, dest, groups, shape)
