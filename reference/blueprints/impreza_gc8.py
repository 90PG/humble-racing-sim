"""GF-GC8, September 1999. JDM Impreza WRX and WRX STi Version VI.

All stations are in millimetres with +Z forward, +Y up and the origin on
the ground midway between the axles. The front and rear elevations have
different scales in the scanned drawings. Do not stretch the plan to fit.
"""
import math
import bpy
from mathutils import Vector

from blender_shell import Skin, End, scene_for, solve
from integra_dc5 import plane, blender_mesh, write_export
from gc8_reference import attach_references


class Sedan:
    wheelbase = 2520
    nose = 2140
    rear = 2210
    half_width = 845
    height = 1405
    envelope = [(-.968,.968),(-2.140,2.210),(.155,1.405)]
    outlets = [(.455,.249)]
    clearance = 155
    coupe = False
    views = 'Impreza 4-door • Subaru Deutschland MY 1999–2000'
    images = dict(front=(567,874,997/1.69),rear=(564,868,988/1.69),
                  side=(1265,866,1490/2.52),top=(1298.86,575,2565/4.35))


class WRX(Sedan):
    id = 'gc8wrx'
    code = 'GF-GC8 • WRX Sedan'
    title = '1999 Subaru Impreza WRX 四门'
    paint = 'b2b9c0'
    sti = False
    outlets = [(.414,.249),(.496,.249)]


class STi(Sedan):
    id = 'gc8sti'
    code = 'GF-GC8 • STi VI Sedan'
    title = '1999 Subaru Impreza WRX STi Version VI 四门'
    paint = 'f2cc63'
    sti = True


class TypeR(STi):
    id = 'gc8r'
    code = 'GF-GC8 • Type R STi VI Coupe'
    title = '1999 Subaru Impreza WRX Type R STi Version VI 双门'
    paint = '28497a'
    coupe = True
    clearance = 145
    envelope = [(-.968,.968),(-2.140,2.210),(.145,1.405)]
    views = 'WRX type R STi • Subaru Japan • 1999.09 p. 31'
    images = dict(front=(98,135,130/1.69),rear=(98,130,131/1.69),
                  side=(193.5,119,191/2.52),top=(191.36,85,328/4.35))


def bridge(skin, top, bottom, group='paint', flat=False):
    """Join two folds without hiding a twisted quad behind smooth shading."""
    assert len(top)==len(bottom)
    for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
        if flat:
            skin.face(group,a,b,d,c)
        else:
            skin.face(group,a,b,d)
            skin.face(group,a,d,c)


def lenses(skin, end, tag, low, high, lower, upper):
    """The inner edge, brow and curved outer corner cut the actual skin.

    Each lamp continues across three rakes. Intersect both margins at
    the same sweep change as the surrounding fender, even on the side.
    """
    join = None
    for i in range(1,4):
        lo,hi = [[end.point(i,x,h) for x,h in line[i-1]] for line in (lower,upper)]
        if join:
            lo.insert(0,join[0])
            hi.insert(0,join[1])
        else:
            skin.paint(low[i],lo[0],hi[0],high[i])
        if i<3:
            join = [end.joint(i+1,h) for h in (lower[-1][i-1],upper[-1][i-1])]
            lo.append(join[0])
            hi.append(join[1])
        else:
            skin.paint(low[-1],lo[-1],hi[-1],high[-1])
        skin.face(tag,*lo,*reversed(hi))
        skin.paint(low[i],*lo,low[i+1])
        skin.paint(high[i],*hi,high[i+1])


def grille(skin, drawing, nose, low, high):
    # The GC8 upper opening narrows at the bottom. Turn its painted
    # surround into the dark centre, leaving a small relief for the badge.
    rim = [nose.point(0,x,h) for x,h in [
        (0,673),(333,662),(311,607),(287,586),(255,581),(0,581)]]
    skin.paint(high[0],high[1],low[1],low[0],*reversed(rim))
    bed = [(x*.962,624+(h-624)*.89,2025-.19*(h-624)*.89) for x,h,z in rim]
    bridge(skin,rim,bed)
    skin.face('trim',*bed)
    def emblem(i):
        t = math.pi*i/4
        y = 627+23*math.sin(t)
        return 38*math.cos(t),y,2028-.19*(y-624)
    skin.face('red' if drawing.sti else 'chrome',*(emblem(i) for i in range(8)),full=True)


def band(sign, h, contour, rake, side):
    # Scale each successive bumper rail about its centre line. The lip
    # can project farther than the bumper and still meet planar flanks.
    edge = End(sign,h,contour,[0]*(len(contour)-1)).corner(side,h)
    scale = (side(edge[2]+sign*rake,h+1)-edge[0])/edge[0]
    slopes = [rake-x*scale*(d2-d)/(x2-x) for (x,d),(x2,d2) in zip(contour,contour[1:])]
    return End(sign,h,contour,slopes)


def fold(skin, row, side, rake, h, close=True):
    sign = 1 if row[0][2]>0 else -1
    contour = [(x,sign*z) for x,y,z in row]
    new = band(sign,row[0][1],contour,rake,side).row(h,side)
    if close:
        bridge(skin,row,new,flat=True)
    return new


def lamp_sill(end, bumper, height, side):
    """A planar ledge between two differently swept rows at each end.

    Solve each joint on the lamp wall and the plane through the previous
    joint and the bumper edge. A constant height leaves a false diagonal
    highlight below the outer lamp, especially in a rear three-quarter view.
    """
    rail = bumper.row(bumper.height,side)
    row = [end.point(0,0,height)]
    for i,(p,q) in enumerate(zip(rail,rail[1:]),1):
        shelf = plane(row[-1],p,q,1)
        def point(h):
            return end.joint(i,h) if i<len(end.panels) else end.corner(side,h)
        def gap(h):
            x,y,z = point(h)
            return shelf(x,None,z)-y
        row.append(point(solve(gap,height)))
    return row


def front_bumper(skin, drawing, low, side, bumper):
    # Facelift bumper. Three shallow returns below the lights, a deep
    # radiator mouth crossed by a horizontal blade, two ducts per side.
    ledge = bumper.row(bumper.height,side)
    bottom = bumper.row(249 if drawing.sti else 226,side)
    bridge(skin,low,ledge,flat=True)
    bridge(skin,ledge[2:],bottom[2:],flat=True)
    # The body-coloured STi blanking panel follows the contour of the
    # fog-lamp recess. Its chamfer catches light even with a plain paint.
    border = [bumper.point(1,x,h) for x,h in [
        (424,454),(446,480),(575,480),(600,454),
        (600,317),(578,292),(450,292),(424,319)]]
    skin.paint(ledge[1],ledge[2],*border[2::-1])
    skin.paint(ledge[2],bottom[2],*border[5:1:-1])
    skin.paint(bottom[2],bottom[1],*border[6:4:-1])
    skin.paint(bottom[1],ledge[1],border[0],border[7],border[6])
    if drawing.sti:
        panel = []
        for x,y in ((442,462),(582,462),(582,310),(442,310)):
            panel.append((x,y,bumper.point(1,x,y)[2]-7))
        for i,t in enumerate(panel):
            j = (i+1)%4
            skin.paint(t,border[2*i],border[2*i+1])
            skin.paint(t,border[2*i+1],border[2*j],panel[j])
        skin.paint(*panel)
    else:
        # The WRX keeps both round lenses. Join each one directly to its
        # recess, with a narrow dark reveal around the perimeter.
        lens = []
        for i in range(12):
            theta = math.radians(165-30*i)
            x,y = 512+75*math.cos(theta),386+75*math.sin(theta)
            lens.append((x,y,bumper.point(1,x,y)[2]-14))
        skin.face('fog',*lens)
        for i,j in enumerate((0,2,3,5,6,8,9,11)):
            k = (i+1)%8
            skin.face('trim',border[i],border[k],lens[(j+1)%12])
            skin.face('trim',border[i],lens[j],lens[(j+1)%12])
            if i%2==0:
                skin.face('trim',border[k],lens[j+1],lens[j+2])
    mouth = [bumper.point(0,x,h) for x,h in [
        (0,479),(311,479),(339,470),(352,445),(369,275),(0,275)]]
    skin.paint(*ledge[:2],bottom[1],bottom[0],*reversed(mouth))
    inset = [(x*.93,376+(h-376)*.90,2056) for x,h,z in mouth]
    wall = plane(mouth[3],mouth[4],inset[4],0)
    _,y,z = inset[3]
    inset[3] = wall(None,y,z),y,z
    bridge(skin,mouth[:4],inset[:4])
    bridge(skin,mouth[4:],inset[4:])
    # Split the left and right reveals at the rib. Both dark insets
    # terminate at the back of the blade so all of its edges are welded.
    def cross(h,z):
        return [(0,h,z),(wall(None,h,z),h,z)]
    top,base = cross(383,2086),cross(370,2086)
    hi,lo = cross(383,2056),cross(370,2056)
    skin.face('trim',*inset[:4],*reversed(hi))
    skin.face('trim',*inset[4:],*lo)
    skin.paint(mouth[3],mouth[4],inset[4],lo[1],base[1],top[1],hi[1],inset[3])
    for a,b in ((hi,top),(top,base),(base,lo)):
        bridge(skin,a,b,flat=True)
    skin.face('accent',(-165,297,2104),(165,297,2104),(165,456,2104),(-165,456,2104),full=True)
    rails = [ledge,bottom]
    if drawing.sti:
        bevel = fold(skin,bottom,side,.88,231)
        lip = fold(skin,bevel,side,-1.35,210)
        rails.extend((bevel,lip))
        toe = [(0,194,2126),(385,192,2104),(615,187,2044),(740,178,1930),
               (side(1810,176),176,1810)]
        bridge(skin,lip,toe)
    else:
        # The WRX chin turns out in a single continuous return.
        toe = fold(skin,bottom,side,-.49,176)
    bumper.insert(skin,'grille',[(633,400),(633,477),(711,477),(731,457),(722,416),(701,400)])
    bumper.insert(skin,'grille',[(633,376),(715,376),(692,339),(661,314),(633,307)])
    if drawing.sti:
        # Small openings below the covered fog lamps follow the lip.
        slit = [(499,229),(607,229),(596,212),(518,212)]
        slope = plane(bevel[1],bevel[2],lip[1],2)
        skin.face('grille',*((x,h,slope(x,h,None)+2) for x,h in slit))
    return [*rails,toe]


def rear_bumper(skin, low, side, bumper):
    rim = bumper.row(bumper.height,side)
    low_row = bumper.row(322,side)
    bridge(skin,low,rim,flat=True)
    bridge(skin,rim[1:],low_row[1:],flat=True)
    # The number plate sits inside the return. The back is a separate
    # vertical plane so a low sight line still reveals the top and sides.
    opening = [bumper.point(0,x,h) for x,h in [
        (0,489),(245,489),(261,478),(265,340),(0,340)]]
    skin.paint(*rim[:2],low_row[1],low_row[0],*reversed(opening))
    bed = [(x*.91,413+(h-413)*.94,-2124) for x,h,z in opening]
    bridge(skin,opening,bed)
    skin.paint(*bed)
    skin.face('accent',(-165,349,-2130),(165,349,-2130),
              (165,476,-2130),(-165,476,-2130),full=True)
    heel = fold(skin,low_row,side,.68,249,False)
    return rim,low_row,heel


def valance(skin, drawing, row, heel, floor):
    """Join the left tailpipe to the notch in the bumper and undertray.

    +X is vehicle left. The barrel grows out of the arch at its root,
    with a much deeper bore than the small bevel on the rolled rim.
    """
    def flip(p):
        return -p[0],p[1],p[2]
    a = skin.face
    for i,(p,q,r,s) in enumerate(zip(row,row[1:],heel,heel[1:])):
        pts = [p,q,s,r]
        if i==1:
            a('paint',*map(flip,pts),full=True)
        else:
            skin.paint(*pts)
    a('trim',floor,*map(flip,heel),full=True)
    # The WRX has a pair inside a common relief. Keep the circular bores
    # and rolled lips separate all the way back to the muffler wall.
    mouth,root = -2198,-2022
    radius,inner,margin = (46.5,40,62) if drawing.sti else (34,28,46)
    def ring(cx,y,r,z):
        return [(cx+r*math.cos(k*math.pi/4),y+r*math.sin(k*math.pi/4),z) for k in range(8)]
    bases = []
    for x,h in drawing.outlets:
        def circle(r,z):
            return ring(x*1000,h*1000,r,z)
        lip,base = circle(radius,mouth),circle(radius,root)
        throat,bore = circle(inner,mouth+4),circle(inner,mouth+106)
        bases.append(base)
        a('metal',*base[4:],base[0],full=True)
        for front,back,tag in ((base,lip,'metal'),(lip,throat,'metal'),(throat,bore,'grille')):
            for i in range(8):
                j = (i+1)%8
                a(tag,front[i],front[j],back[j],back[i],full=True)
        a('grille',*bore,full=True)
    left,right = bases[0],bases[-1]
    def outer(pts):
        return ring(pts[2][0],pts[0][1],margin,root)
    reveal = outer(left)[:5] if drawing.sti else outer(right)[:3]+outer(left)[2:5]
    cut_z = plane(row[1],row[2],heel[1],2)
    arch = [(x,h,cut_z(x,h,None)) for x,h,z in reveal]
    a('paint',row[2],heel[2],*arch,heel[1],row[1],full=True)
    ends = [p for pts in bases for p in (pts[4],pts[0])]
    a('trim',floor,*heel[:2],arch[-1],reveal[-1],*ends,reveal[0],arch[0],*heel[2:],full=True)
    for i in range(len(arch)-1):
        a('trim',arch[i],arch[i+1],reveal[i+1],reveal[i],full=True)
    a('trim',*reveal,*(p for pts in bases for p in pts[4::-1]),full=True)


def wheelarch(skin, centre, side, flank, inner, bottom, clearance):
    turn = 247
    # The painted lip swells beyond the broad, flat door panel at both
    # axles. Its shoulder follows the opening back down to the sill.
    sign = 1 if centre>0 else -1
    def rail(d,h,flare=0):
        z = centre+sign*d
        x = side(z,h) if d>turn else flank(z,h)
        return min(845,x+flare),h,z
    coords = [(354,bottom),(354,354),(339,450),(291,543),(222,611),
              (138,648),(47,667),(-47,667),(-138,648),(-222,611),
              (-291,543),(-339,450),(-354,354),(-354,251)]
    opening = [rail(d,h,14 if 1<i<12 else 5 if 0<i<13 else 0) for i,(d,h) in enumerate(coords)]
    # Retain all 14 stations of the opening. On the outside the sheet
    # between the flare and the broad flat fender needs fewer stations.
    border = [rail(d,h) for d,h in [
        (354,bottom),(371,466),(turn,640),(54,697),(-54,697),
        (-247,640),(-310,557),(-369,463),(-354,251)]]
    seams = (0,2,4,6,7,9,10,11,13)
    for i,(j,k) in enumerate(zip(seams,seams[1:])):
        if k-j==2:
            skin.fan('paint',opening[j+1],opening[j],border[i],border[i+1],opening[k])
        else:
            bridge(skin,border[i:i+2],opening[j:k+1])
    # Inner wall and curved returns share every vertex of the aperture.
    # Keep the front liner clear of the tyre at maximum steering lock.
    a,b = (inner,bottom,opening[0][2]),(inner,clearance,opening[-1][2])
    u,v = (inner,711,a[2]),(inner,711,b[2])
    skin.fan('trim',u,a,*opening[:7],v)
    skin.fan('trim',v,b,*opening[:5:-1])
    skin.face('trim',a,b,v,u)
    return border,opening,[a,b]


def doors(skin, front, rear, F, K, flank):
    """Broad door skin, tapered side moulding and raised skirt ends."""
    f,r = front[0],rear[0]
    skin.paint(F,K,*r[2:7],*f[6:1:-1])
    # The shallow spear dies out just ahead of each wheel arch.
    def taper(p,offset):
        _,h,z = p
        z += -offset if z>0 else offset
        return flank(z,h-19)+7,h-19,z
    a,b = taper(f[6],27),taper(r[6],31)
    skin.paint(f[6],r[6],b,a)
    skin.paint(a,b,r[7],f[7])
    skin.paint(f[6],a,f[7])
    skin.paint(r[6],b,r[7])
    skin.paint(*f[7:],*reversed(r[7:]))
    front_edge,rear_edge = front[1][-1],rear[1][-1]
    lip = [front_edge,f[-1],r[-1],rear_edge]
    # A pinched middle section, with a flared end at each aperture.
    top = [(840,209,906),(832,215,566),(832,215,-566),(840,209,-906)]
    edge = [(839,168,906),(822,191,566),(822,191,-566),(839,168,-906)]
    bridge(skin,lip,top)
    bridge(skin,top,edge)
    ends = [front[2][1],rear[2][1]]
    for j,axle in ((0,front),(-1,rear)):
        skin.paint(ends[j],axle[1][-1],top[j],edge[j])
    skin.fan('trim',ends[0],*edge,ends[-1])


def hood(skin, high, shoulder, pillar):
    """Two successive bonnet slopes, shoulder crease and a raised scoop.

    The intercooler lip straddles the centreline. Cut the aperture into
    the leading face and carry its throat back under the curved top.
    """
    cowl = [(0,921,1095),(366,921,1078),(607,920,1037),(710,913,884)]
    f0,f1,f2,f3,f4 = high
    def seam(i,point):
        fore = plane(high[i],high[i+1],point,1)
        aft = plane(cowl[i],cowl[i+1],point,1)
        def line(x):
            z = solve(lambda z:fore(x,None,z)-aft(x,None,z),1720)
            return x,fore(x,None,z),z
        return line
    peak = (0,806,1750)
    crease = seam(0,peak)(350)
    ridge = seam(1,crease)(601)
    outboard = seam(2,ridge)
    wing = plane(f3,shoulder,cowl[-1],1)
    def clearance(x):
        _,h,z = outboard(x)
        return h-wing(x,None,z)
    crest = [peak,crease,ridge,outboard(solve(clearance,675))]
    bridge(skin,high[:4],crest,flat=True)
    bridge(skin,crest[1:],cowl[1:],flat=True)
    skin.paint(f3,f4,shoulder)
    skin.paint(pillar,shoulder,cowl[-1])
    skin.paint(f3,shoulder,cowl[-1],crest[-1])
    panel = plane(peak,crease,cowl[0],1)
    vent = plane(crease,ridge,cowl[1],1)
    def seat(x,z):
        return x,panel(x,None,z),z
    floor = [seat(0,1428),seat(290,1419),seat(319,1390),seat(288,1186),seat(0,1152)]
    skin.paint(peak,crease,cowl[1],cowl[0],*reversed(floor))
    edge_z = plane(floor[0],floor[1],(0,928,1418),2)
    def point(x,y):
        return x,y,edge_z(x,y,None)
    h = [point(0,928),point(236,926),point(276,907)]
    # The front roll is a single cut panel. All changes of slope take
    # place outside the intake, at the two radiused shoulders and top.
    skin.paint(floor[2],floor[3],h[2])
    skin.paint(floor[1],floor[2],h[2])
    skin.paint(floor[3],h[2],h[1])
    skin.paint(floor[3],h[1],floor[4])
    skin.paint(floor[4],h[1],h[0])
    aperture = [point(0,871),point(244,867),point(253,886),
                point(232,908),point(0,912)]
    skin.paint(*floor[:2],*reversed(h),*reversed(aperture))
    slot = [(x*.92,894+.67*(y-889),1367) for x,y,z in aperture]
    bridge(skin,aperture,slot,'trim')
    skin.face('trim',*slot)
    # Paired louvres on the falling outer panel, aligned with its sweep.
    for vent_poly in [[(407,1602),(482,1618),(468,1431),(404,1418)],
                      [(512,1624),(570,1636),(546,1451),(494,1439)]]:
        skin.face('grille',*((x,vent(x,None,z)+2,z) for x,z in vent_poly))
    return cowl


def low_wing(skin, base):
    """Low WRX arc, with an open span down to the lid between two feet."""
    stations = [
        [(0,1098,-1944),(0,1113,-2118),(0,1076,-2113),(0,1068,-1950)],
        [(529,1086,-1917),(532,1096,-2090),(506,1067,-2082),(512,1059,-1923)],
        [(625,1062,-1892),(637,1074,-2074),(560,1041,-2066),(552,1036,-1897)],
        [base[1],base[2],base[3],base[0]]
    ]
    for first,last in zip(stations,stations[1:]):
        bridge(skin,first+first[:1],last+last[:1])


def wing(skin, base):
    """High double-level Version VI wing. The blade, swept stanchions
    and lower rail are one piece sharing a closed seat with the lid."""
    # Leading and trailing rails, then turn both into the stanchions.
    u = [(0,1019,-1846),(571,1003,-1824),(648,1008,-1797),
         (652,1010,-2013),(566,1001,-2026),(0,1013,-2059)]
    bridge(skin,base,u)
    skin.paint(u[0],u[1],u[4])
    skin.paint(u[0],u[4],u[5])
    # Each row walks from the centre across the leading edge, across
    # the rear edge and down the inside face to the sill of the opening.
    stations = [
        [(0,1215,-1903),(0,1256,-2136),(0,1226,-2125),(0,1193,-1910)],
        [(580,1204,-1866),(590,1241,-2091),(553,1207,-2085),(551,1182,-1873)],
        [(609,1191,-1856),(619,1226,-2082),(580,1195,-2075),(578,1171,-1860)],
        [(637,1157,-1834),(640,1194,-2069),(597,1164,-2057),(598,1138,-1843)],
        [(674,1064,-1796),(671,1090,-2028),(595,1042,-2025),(596,1033,-1810)],
        [u[2],u[3],u[4],u[1]]
    ]
    for first,last in zip(stations,stations[1:]):
        bridge(skin,first+first[:1],last+last[:1])


def trunk(skin, drawing, high, D):
    # From the lamp brow the rear wall tips forwards once more before
    # it meets the level boot pressing. Keep the fold clear of both lamps.
    def lid(x,z):
        return x,973+.026*(z+1946),z
    back = [lid(0,-1628),lid(345,-1593),lid(554,-1523),lid(618,-1473)]
    # Use the swept brow as the common edge of the two planar returns.
    # Project the upper corners onto these planes, avoiding a diagonal
    # shadow across the lid just above the outer edge of the lamp.
    crease = lid(687,-2033)
    centre = plane(high[1],high[2],crease,2)
    corner = plane(high[2],high[3],crease,2)
    z = solve(lambda z:centre(342,lid(342,z)[1],None)-z,-2100)
    rear = plane(high[0],high[1],lid(342,z),2)
    centre_z = solve(lambda v:rear(0,lid(0,v)[1],None)-v,-2100)
    R = high[-1]
    # Cut the upper quarter at the intersection of the sloping shoulder
    # and rear brow. The two triangles on this return share a normal.
    upper = plane(D,R,crease,1)
    x = 730
    h = solve(lambda h:upper(x,None,corner(x,h,None))-h,890)
    lip = [lid(0,centre_z),lid(342,z),crease,(x,h,corner(x,h,None))]
    bridge(skin,high[:4],lip,flat=True)
    skin.paint(high[-2],R,lip[-1])
    skin.paint(R,D,lip[-2],lip[-1])
    skin.paint(D,lip[-2],back[-1])
    if not drawing.sti:
        seat = [lid(x,z) for x,z in [(544,-1840),(651,-1851),(658,-2016),(555,-2032)]]
        skin.paint(*back,lip[2],*seat[2::-1],seat[-1],*lip[1::-1])
        skin.paint(lip[2],lip[1],seat[3],seat[2])
        low_wing(skin,seat)
        return back
    # The whole footprint lies on one plane, including the mounting
    # pad used by the blank deck and the aftermarket wings.
    seat = [lid(x,z) for x,z in [(0,-1808),(533,-1813),(637,-1817),
            (642,-2007),(536,-2033),(0,-2053)]]
    skin.paint(*back,*lip[2::-1],*reversed(seat))
    wing(skin,seat)
    return back


def cabin(skin, drawing, A, D, cowl, back, pillar):
    # The edge of each roof strip is the intersection of a transverse
    # crown and a straight side-window plane. Chamfer it into the cant rail.
    camber = [(0,0),(314,11),(501,29)]
    def station(z,fall,sweep=(0,0,0,0),slope=0):
        top = drawing.height-fall
        row = [(x,top-dy-slope*dz,z+dz) for (x,dy),dz in zip(camber,sweep[:-1],strict=True)]
        d = z+sweep[-1]
        def gap(h):
            x = pillar(d,h)[0]
            return top-29-.224*(x-501)-slope*sweep[-1]-h
        x,h,_ = pillar(d,solve(gap,1330))
        return [*row,(x-16,h+.224*16,d),pillar(d,h-11)]
    rear_fall = 44 if drawing.coupe else 39
    header = -1009 if drawing.coupe else -1056
    panels = [
        station(242,60,(0,-20,-60,-122),44/200),
        station(42,16),
        station(-393,0),
        station(-802,8),
        station(header,rear_fall,(0,14,46,104),(rear_fall-8)/(header+802))]
    for u,v in zip(panels,panels[1:]):
        bridge(skin,u,v,'roof',flat=True)
    brow,lintel = panels[0][:-2],panels[-1][:-2]
    rail = [s[-1] for s in panels]
    r0,r1,r2,r4,r5 = rail
    def windshield(x,z):
        t = (1032-z)/(1032-brow[0][2])
        return x,948+(brow[0][1]-948)*t-25*t*(1-t)-.000192*x*x,z
    screen = [windshield(x,z) for x,z in [(0,1032),(350,1002),(597,920),(702,819)]]
    bridge(skin,cowl,screen,'trim')
    # Keep a regular grid through the curved glass. The chord at the
    # centre of each row follows the longitudinal elevation, the outer
    # points the sweep visible in plan. Only these panes have smooth normals.
    rows = [screen]
    for x,z,d in [(680,867,665),(633,642,493),
                  (572,387,291),(531,294,212)]:
        rows.append([windshield(x*t,z+(d-z)*t*t) for t in (0,.56,.86,1)])
    front_edge = [s[-1] for s in rows[1:]]
    rows.append(brow)
    def pane(rows):
        for u,v in zip(rows,rows[1:]):
            if len(u)>len(v):
                skin.face('glass',u[0],u[1],v[0])
                u = u[1:]
            bridge(skin,u,v,'glass',flat=True)
    pane(rows)
    rows = [back]
    # A slightly earlier cant-rail turn and more exposed rear quarter
    # on the two-door. Its backlight is wider near the bottom corners.
    backlight = ([(1111,-1465,618,1064,-1372),(1243,-1216,579,1189,-1154),
                  (1323,-1066,536,1289,-999)] if drawing.coupe else
                 [(1127,-1453,608,1070,-1368),(1265,-1222,572,1212,-1169),
                  (1330,-1108,532,1295,-1047)])
    for h,z,x,y,d in backlight:
        rows.append([(x*t,h+(y-h)*t*t,z+(d-z)*t*t) for t in (0,.72,1)])
    rear_edge = [s[-1] for s in rows[1:]]
    pane([*rows,lintel])
    # Sweep the front pillar round the windshield. The last, thicker
    # portion of the C pillar terminates on the deck, above the rear axle.
    skin.face('frame',A,cowl[-1],screen[-1])
    skin.fan('frame',A,screen[-1],*front_edge[:3])
    skin.fan('frame',r0,A,*front_edge[2:],brow[-1],panels[0][-2])
    skin.face('frame',D,back[-1],rear_edge[0])
    skin.face('frame',D,*rear_edge[:2])
    skin.fan('frame',r5,D,*rear_edge[1:],lintel[-1],panels[-1][-2])
    mount = [pillar(740, A[1]+(D[1]-A[1])*(A[2]-740)/(A[2]-D[2])),
             pillar(642,963),pillar(636,A[1]+(D[1]-A[1])*(A[2]-636)/(A[2]-D[2]))]
    # A frameless hardtop in the catalog. No simulated B-pillar or
    # rear quarter divider through the single pane on either side.
    outline = [(606,897),(577,962),(458,1060),(247,1186),(90,1269),
               (-48,1298),(-259,1314),(-500,1317),(-748,1307),
               (-844,1282),(-923,1234),(-1064,1112),(-1144,1043),
               (-1175,993),(-1160,962),(-1113,949),(-362,922)]
    if drawing.coupe:
        # The Type R's long door opens into an unbroken, gently falling
        # waist. Its last radius ends further forward of the rear axle.
        outline = [(606,897),(578,963),(453,1062),(245,1188),(96,1269),
                   (-51,1301),(-270,1317),(-511,1317),(-708,1309),
                   (-815,1288),(-907,1243),(-1021,1146),(-1110,1044),
                   (-1142,990),(-1134,958),(-1095,941),(-342,917)]
    window = [pillar(z,h) for z,h in outline]
    frame = lambda *points:skin.face('frame',*points)
    frame(A,*mount[:2],r0)
    frame(r0,mount[1],mount[2],*window[:7],r2,r1)
    frame(r2,r4,r5,*window[9:5:-1])
    frame(r5,D,*window[15:8:-1])
    frame(D,mount[-1],window[0],*window[:14:-1])
    def crown(z,h):
        return pillar(z,h)[0]+12,h,z
    p,q = crown(132,1080),crown(-648,1120)
    skin.fan('glass',p,q,*window[6::-1],*window[:15:-1],q)
    skin.fan('glass',q,*window[6:17])
    mirror(skin,mount)
    perimeter = [A,cowl[-1],screen[-1],*front_edge,brow[-1],panels[0][-2],
                 *rail,panels[-1][-2],lintel[-1],*reversed(rear_edge),back[-1],D,*reversed(mount)]
    return mount,rail,perimeter,window,screen,brow


def mirror(skin, mount):
    # Broad rounded housing, inner corner tucked into the black sail.
    glass = [(x,h,577-.259*(x-798)) for x,h in [
        (783,914),(934,911),(961,924),(968,953),
        (957,996),(935,1013),(879,1019),(807,1013),(781,992)]]
    crown = (874,975,676)
    skin.face('mirror',*glass)
    skin.fan('housing',crown,*glass)
    neck = [crown,glass[-1],glass[0]]
    bridge(skin,neck+neck[:1],mount+mount[:1],'trim')


def body(drawing):
    skin = Skin()
    # A rising belt over a shallow flat door face, returning more
    # sharply in plan past the two outermost arch shoulders.
    def crease(z):
        return 733-.016*z
    def flank(z,h):
        return 837.5+.031*(h-crease(z))
    def front_side(z,h):
        return flank(z,h)-.111*(z-F[2])
    def rear_side(z,h):
        return flank(z,h)+.062*(z-K[2])
    def shoulder(z,h):
        return 837.5-.434*(h-crease(z))
    def belt(z):
        h = 895-.030*z
        return shoulder(z,h),h,z
    def pillar(z,h):
        x,y,_ = belt(z)
        return x-.493*(h-y),h,z
    F = (837.5,crease(1507),1507)
    K = (837.5,crease(-1507),-1507)
    A,D = belt(857),belt(-1530 if drawing.coupe else -1492)
    nose = End(1,625,[(0,2063),(344,2050),(633,1978),
               (736,1888),(797,1746)],[-.295]*4)
    tail = End(-1,705,[(0,2141),(342,2135),(616,2105),
               (738,2016),(808,1786)],[-.074]*4)
    # Fore and aft bumper sections are independent of the lamp sweep.
    # Keep the JDM overhangs and narrow the corners using the aligned GLB
    # sections and both factory plans (see the GC8 measurement table).
    front_end = band(1,522,[(0,2140),(396,2116),(630,2064),
                     (741,1982),(802,1820)],.098,front_side)
    rear_end = band(-1,550,[(0,2210),(284,2202),(586,2165),
                    (732,2081),(803,1851)],.124,rear_side)
    n0,n1 = lamp_sill(nose,front_end,552,front_side),nose.row(701,front_side)
    t0,t1 = lamp_sill(tail,rear_end,595,rear_side),tail.row(834,rear_side)
    # Continue the long shoulder plane past the rear wheel arch. Its
    # trailing corner is shared with both the lamp return and the flank.
    def match_shoulder(h):
        x,y,z = tail.corner(rear_side,h)
        return shoulder(z,y)-x
    t1[-1] = tail.corner(rear_side,solve(match_shoulder,790))
    lenses(skin,nose,'head',n0,n1,
           [[(355,574),(388,572),(529,574)],[(712,575)],[(771,575),(784,585),(789,610)],(575,575)],
           [[(373,639),(390,661),(466,673),(568,684)],[(694,685),(731,681)],
            [(767,674),(783,662),(790,639)],(686,678)])
    lenses(skin,tail,'tail',t0,t1,
           [[(355,644),(361,640),(453,639)],[(727,639)],[(785,640),(799,647),(805,664)],(639,639)],
           [[(356,730),(361,765),(383,790),(414,802),(518,805)],[(692,797),(728,789)],
            [(761,772),(784,748),(799,712),(805,686)],(803,782)])
    grille(skin,drawing,nose,n0,n1)
    skin.paint(*t0[:2],*t1[1::-1])
    bumper = front_bumper(skin,drawing,n0,front_side,front_end)
    ledge,toe = bumper[0],bumper[-1]
    rim,skirt,heel = rear_bumper(skin,t0,rear_side,rear_end)
    front = wheelarch(skin,1260,front_side,flank,404,toe[-1][1],drawing.clearance)
    rear = wheelarch(skin,-1260,rear_side,flank,542,heel[-1][1],drawing.clearance)
    skin.paint(F,n1[-1],n0[-1],*(rail[-1] for rail in bumper),*front[0][:3])
    skin.paint(K,t1[-1],t0[-1],rim[-1],skirt[-1],heel[-1],*rear[0][:3])
    doors(skin,front,rear,F,K,flank)
    ff,fr = front[2]
    rr,rf = rear[2]
    a,b,c,d = [(0,y,z) for x,y,z in (ff,fr,rf,rr)]
    skin.fan('trim',ff,a,*toe,front[1][0])
    skin.face('trim',a,ff,fr,b)
    skin.face('trim',b,fr,rf,c)
    skin.face('trim',c,rf,rr,d)
    skin.face('trim',d,rr,rear[1][0],heel[-1])
    valance(skin,drawing,skirt,heel,d)
    cowl = hood(skin,n1,F,A)
    back = trunk(skin,drawing,t1,D)
    mount,rail,outline,window,screen,brow = cabin(skin,drawing,A,D,cowl,back,pillar)
    skin.paint(K,F,A,mount[0],mount[2],D,t1[-1])
    for z in ((-349,) if drawing.coupe else (-101,-1057)):
        h = 758-.019*z
        def handle(dx,dy):
            t,y = z+dx,h+dy
            return shoulder(t,y)+2,y,t
        skin.face('accent',*(handle(x,y) for x,y in [
            (-76,8),(-62,25),(65,25),(75,8),(55,-24),(-51,-24)]))
    def metres(p):
        return [round(a/1000,6) for a in p]
    def profile(points):
        return [metres((z,y)) for x,y,z in points]
    shape = dict(
        body=[metres((z,x,y)) for x,y,z in (rim[0],rim[2],rim[-1],K,rear[1][6],front[1][6],F,ledge[-1],ledge[2],ledge[0])],
        cabin=[metres((A[1],A[0],D[2],A[2],D[0],D[1])),
               metres((drawing.height,rail[2][0],rail[3][2],rail[1][2],rail[3][0],rail[3][1]))],
        windscreen=metres((screen[0][1],screen[-1][0],screen[0][2],drawing.height,brow[-1][0],brow[0][2])),
        roofline=profile(outline),sideGlass=profile(window),
        headCenter=metres(nose.point(1,554,626)),frontIndicator=metres(nose.point(3,763,629)),
        rearIndicator=metres(tail.point(3,772,684)))
    return skin,shape


def build(drawing, folder, out):
    out.mkdir(parents=True,exist_ok=True)
    scene,refs = scene_for(drawing,folder)
    skin,shape = body(drawing)
    mesh,triangles = blender_mesh(drawing,skin)
    obj = bpy.data.objects.new(drawing.code,mesh)
    scene.collection.objects.link(obj)
    obj['wheelbase_mm'] = drawing.wheelbase
    obj['axle_track_mm'] = [1470,1460]
    obj['triangles'] = len(mesh.polygons)
    obj['reference'] = drawing.views
    attach_references(scene,folder,out,drawing)
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.73)
            view.region_3d.view_distance = 5.55
            view.region_3d.view_rotation = Vector((6,-8,2.7)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for pic in refs.objects:
        pic.data.filepath = '//../'+pic.name+'.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(drawing.id+'.blend')))
    write_export(drawing,folder,out,triangles,shape)
