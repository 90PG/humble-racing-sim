"""2004 Swift XS / 2005 Swift Sport, five doors. Millimetres, Y up and Z forward.

The two bumpers share the lamp apertures and the wheel opening endpoints.
All structural panels, including the returns inside the intakes, meet edge to edge.
"""
from collections import Counter
from math import cos, sin, pi, dist
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parent.parent
AXLE = 1195
INNER = 438  # inside face of front wheel housing, including steering clearance
INLAYS = {'stop', 'chrome', 'grilleSide', 'accent'}


def mix(a, b, t):
    return tuple(u + (v-u)*t for u, v in zip(a, b))


def shift(p, dx=0, dy=0, dz=0):
    return p[0]+dx, p[1]+dy, p[2]+dz


def reflect(p):
    return -p[0], p[1], p[2]


def normal(a, b, c):
    u, v, w = (s-t for s, t in zip(b, a))
    x, y, z = (s-t for s, t in zip(c, a))
    return v*z-w*y, w*x-u*z, u*y-v*x


def triangle_quality(a, b, c):
    return dist(normal(a,b,c), (0,0,0)) / (dist(a,b)**2 + dist(b,c)**2 + dist(c,a)**2)


def diagonal_score(a,b,c,d):
    # A concave corner (e.g. the trailing quarter light) has only one
    # admissible diagonal. Never fold one triangle over its neighbour.
    if sum(u*v for u,v in zip(normal(a,b,c),normal(c,d,a))) <= 0:
        return -1
    return min(triangle_quality(a,b,c),triangle_quality(c,d,a))


class Shell:
    """Triangulate each strip once, then reflect it to keep highlights symmetric."""

    def __init__(self, sport):
        self.sport = sport
        self.code = 'ZC31S' if sport else 'ZC21S'
        self.folder = ROOT / ('Suzuki-Swift-' + self.code)
        vehicle = json.loads((self.folder / 'vehicle.json').read_text())
        self.spec = vehicle['spec']
        self.tips = vehicle['exhaust']['tips']
        self.nose, self.tail = (1975, -1790) if sport else (1938, -1757)
        self.sill = 164 if sport else 189
        self.vertices, self.faces, self.groups = {}, [], []

    def face(self, tag, *points, sides=(1,-1)):
        ring = [p for i,p in enumerate(points) if p != points[i-1]]
        if len(ring) < 3:
            return
        if len(ring) == 4:
            a,b,c,d = ring
            # Avoid skinny triangles and keep the same diagonal on both wings.
            if diagonal_score(b,c,d,a) > diagonal_score(a,b,c,d):
                ring = [b,c,d,a]
        for sign in sides:
            ids = [self.vertices.setdefault((round(sign*x,3),round(y,3),round(z,3)),len(self.vertices))
                   for x,y,z in ring]
            for j in range(2, len(ids)):
                tri = [ids[0],ids[j-1],ids[j]]
                assert len(set(tri)) == 3, (tag,ring)
                self.faces.append(tri if sign > 0 else tri[::-1])
                self.groups.append(tag)

    def strip(self, tag, a, b, **kw):
        assert len(a) == len(b)
        for i in range(len(a)-1):
            self.face(tag, a[i], a[i+1], b[i+1], b[i], **kw)

    def rows(self, tag, *rings, **kw):
        for a,b in zip(rings, rings[1:]):
            self.strip(tag, a, b, **kw)

    def band(self, tag, a, b, **kw):
        self.strip(tag, [*a,a[0]], [*b,b[0]], **kw)

    def check(self):
        points = list(self.vertices)
        edges = Counter()
        for group, tri in zip(self.groups,self.faces):
            a,b,c = (points[j] for j in tri)
            assert dist(normal(a,b,c),(0,0,0)) > .2, (group,a,b,c)
            if group in INLAYS:
                continue
            for u,v in zip(tri,tri[1:]+tri[:1]):
                edges[tuple(sorted((u,v)))] += 1
        bad = [(n,points[i],points[j]) for (i,j),n in edges.items() if n != 2]
        assert not bad, (self.code,'unpaired or shared edges',len(bad),bad[:24])


# Windshield, header, crown, rear header and rear window. Each station
# crosses the centreline. The outer corners also bound the A and C pillars.
COWL = [(0,1001,1100),(380,998,1060),(596,988,978),(730,985,884)]
HEADER = [(0,1414,479),(362,1411,439),(502,1402,392),(565,1396,359)]
REAR_HEADER = [(0,1398,-1351),(360,1395,-1328),(498,1383,-1300),(555,1360,-1263)]
BACKLIGHT = [(0,1055,-1581.021),(497,1055,-1560.313),(628.069,1055,-1513.394),(648,1065,-1459)]
# One wraparound side pane. The last two short columns round the rear corners.
TOP = [(605,1396,298),(599,1414,95),(595,1419,-308),(587,1409,-777),
       (576.055,1391,-947),(579.823,1375,-1006),(605.931,1350,-1026)]
MID = [(691,1214,564),(692,1229,108),(685,1236,-305),(674,1234,-787),
       (668,1233,-957),(665,1228,-994),(659.622,1224,-1010)]
BASE = [(745,980,802),(747,1003,108),(750,1017,-300),(742,1034,-789),
        (739.015,1038.171,-940),(731.7,1055,-974),(713.343,1098,-987)]
# Outer roof edge above the door seals, then turn down towards the tail lamps.
BROW = [(577,1440,272),(570,1457,88),(567,1464,-310),(558,1454,-778),
        (552,1441,-966),(547,1422,-1193)]
# The C pillar ends at the lamp crown. Its return to the rear glass is
# one plane through both end corners and the intermediate glass station.
C_SIDE = [BROW[-1],(593.097,1378,-1230.23),(670.044,1196,-1341.848),(702.102,1044.468,-1449.997)]
TAIL_CROWN = (718.569,1044.115,-1358.042)
SILL_END = (733.823,1046.915,-1266.902)


def cabin(m):
    screen_mid = [(0,1228,813),(382,1220,769),(561,1214,698),(655,1205,612)]
    m.rows('glass', COWL, screen_mid, HEADER)
    m.strip('trim', [COWL[-1],screen_mid[-1],HEADER[-1]], [BASE[0],MID[0],TOP[0]])
    # The last two short returns need only one span at mid-height.
    m.rows('glass', BASE[:5],MID[:5],TOP[:5])
    for row in (BASE,TOP):
        m.face('glass',MID[4],row[4],row[5])
        m.face('glass',MID[4],row[5],row[6],MID[6])
    m.strip('frame', TOP[:5], BROW[:5])
    m.face('frame', BROW[4],TOP[4],TOP[5],BROW[-1])
    m.face('frame', BROW[-1],TOP[5],TOP[-1],C_SIDE[1])
    m.face('frame', C_SIDE[1],TOP[-1],MID[-1],C_SIDE[2])
    m.face('frame', MID[-1],BASE[-1],SILL_END,C_SIDE[2])
    m.face('frame', BASE[-1],BASE[-2],BASE[-3],SILL_END)
    m.face('frame', C_SIDE[2],SILL_END,TAIL_CROWN,C_SIDE[-1])
    # The crown is broad and nearly level. Do not extrapolate the side glass
    # slope through the steel roof, which would pinch the whole turret.
    rows = []
    for edge,(z,y,drop) in zip(BROW, [(362,1470,4),(125,1496,7),(-310,1510,9),
                                      (-805,1502,9),(-1012,1491,11),(-1294,1464,9)]):
        rows.append([(0,y,z),(418,y-drop,.6*z+.4*edge[2]),edge])
    m.rows('roof', *rows)
    for rim,row in [(HEADER,rows[0]),(REAR_HEADER,rows[-1])]:
        m.strip('roof',rim[:2],row[:2])
        m.face('roof',rim[1],rim[2],row[1])
        m.face('roof',rim[2],rim[3],row[2],row[1])
    m.roof_end = rows[-1]
    m.face('roof', HEADER[-1],TOP[0],BROW[0])
    glass_mid = [(0,1231,-1468),(423,1229,-1441),(566,1220,-1408),(617,1206,-1358.924)]
    m.rows('glass', REAR_HEADER,glass_mid,BACKLIGHT)
    m.strip('roof', [BROW[-1], *C_SIDE[1:]], [REAR_HEADER[-1],REAR_HEADER[-1],glass_mid[-1],BACKLIGHT[-1]])
    m.side_glass = [BASE[0],MID[0],*TOP,MID[-1],*reversed(BASE[1:])]
    m.roofline = [BASE[0],MID[0],TOP[0],*BROW,*C_SIDE[1:],TAIL_CROWN,SILL_END,*reversed(BASE[1:-2])]


def arch(m, sign):
    """Rolled lip, flare and enclosed wheel well from one set of cut lines.

    Points run from the door to the bumper at each end. The inner housing
    uses the same arc, leaving the entire tyre envelope clear down to -40 mm.
    """
    edge = 803 if sign == 1 else 796
    lip, flare = [], []
    for i in range(13):
        t = pi*i/12
        # The crease stays outside the door but dies away around the bumper.
        dx = (1-cos(t))*.5
        z = sign*(AXLE-354*cos(t))
        x = 839 + 6*sin(t) - max(0,dx-.65)*52
        lip.append((round(x,2),round(319+354*sin(t),2),round(z,2)))
        flare.append((round(821+(edge-821)*max(0,dx-.6)/.4+8*sin(t),2),
                      round(319+398*sin(t),2),round(sign*(AXLE-398*cos(t)),2)))
    if sign < 0:
        # Match the rear arch shoulder to the plane under the lamp elbow.
        flare[7] = (823.571, *flare[7][1:])
        flare[8] = (823.774, *flare[8][1:])
    lip[6] = (845,673,sign*AXLE)
    lip = [(817,m.sill,sign*841),*lip,(edge+5,m.sill,sign*1549)]
    # Square off the hidden well at the original crown height. The outer
    # lip keeps its twelve spans and the tyres gain clearance at full lock.
    inner = [(INNER,y,z) for z,y in [(lip[0][2],m.sill),(lip[0][2],706),
                                     (lip[-1][2],706),(lip[-1][2],m.sill)]]
    for i in range(7):
        m.face('trim',inner[1],lip[i],lip[i+1])
        if i or not (m.sport and sign==1):
            m.face('trim',inner[2],lip[-1-i],lip[-2-i])
    m.face('trim',inner[1],inner[2],lip[7])
    m.face('trim',inner[0],lip[0],inner[1])
    m.face('trim',*inner)
    m.strip('paint',lip[1:-1],flare)
    foot = (edge+5-(lip[-2][0]-edge),m.sill,sign*1593)
    if m.sport and sign==1:
        # Continue the black valance almost level to the wheel opening.
        # Its upper edge is independent of the start of the circular arch.
        t = (232-m.sill)/(319-m.sill)
        return_edge = mix(lip[-1],lip[-2],t)
        m.chin = mix(foot,flare[-1],t)
        m.face('trim',lip[-1],return_edge,inner[-2])
        m.face('trim',lip[-1],inner[-2],inner[-1])
        m.face('trim',return_edge,lip[-2],inner[-2])
        m.face('paint',return_edge,lip[-2],flare[-1],m.chin)
        m.face('trim',lip[-1],return_edge,m.chin,foot)
    else:
        m.face('trim',lip[-1],inner[-2],inner[-1])
        m.face('paint',lip[-1],lip[-2],flare[-1],foot)
    return lip,flare,foot


def skirt(m, sign, lip, flare):
    # A narrow stamped rib above the painted threshold. The Sport gets
    # a deeper moulding with a dark lower return around the wheel feet.
    z = sign*797
    bottom = (805 if m.sport else 785, m.sill,z)
    row = [bottom,(821 if m.sport else 800,227,z),(813,251,z),
           (815,288,z),(820,302,z),flare[0]]
    m.face('paint',lip[0],lip[1],row[-1],row[-2])
    m.face('paint',lip[0],*reversed(row[:-1]))
    return row


# Waist creases meet the outside corners of the lamps. The rear lamp curls
# towards the fuel door above, rather than continuing down into the arch.
FRONT = [(808.4,877,797),(816,869,996),(814,840,1195),(807,783,1378),
         (798,701,1510),(783,627,1593)]
REAR = [(801.2,949,-797),(800.4,957,-987),(795.432,964.772,-1195),(794.544,950.327,-1303.693),
        (786.184,916.739,-1485.919),(774.322,742,-1568.01)]
HEAD = [
    [(453,569,1827),(560,576,1790),(650,589,1746),(690,603,1710)],
    [(476,641,1797),(606,647,1736),(710,661,1652)],
    [(499,708,1727),(626,718,1677),(725,726,1575)],
    [(542,782,1639),(642,787,1575),(728,790,1486)],
    [(591,828,1543),(640,842,1496),(685,848,1451),(710,839,1422)]
]
# The two trims use the same lens. All edges are shared with the hatch,
# bumper and quarter panel. Decimal coordinates preserve plane intersections
# after export. Measurement accuracy is limited by the photos and drawings.
TAIL_BASE = [(495.0,742,-1685.463),(732.445,742,-1619.957),REAR[-1]]
TAIL_INNER = [(554.572,874.435,-1652.186),(588.0,928,-1636.152),
              (615.0,990.927,-1579.905)]
TAIL_BROW = (743.175,1020.978,-1311.382)
# Keep the brow almost level before the diagonal turn into the upright.
TAIL_ELBOW = (788.07,933.947,-1406.152)


def quarter(m, flare, waist, post):
    """Keep the actual door flat longitudinally. Only the arch gets a radial bevel."""
    door = [flare[0], (825,545,flare[0][2]),(822,741,flare[0][2]),waist[0]]
    m.face('paint',door[1],*flare[:3])
    m.face('paint',door[1],*flare[2:4],door[2])
    m.face('paint',door[2],*flare[3:5],waist[1])
    if waist is FRONT:
        m.face('paint',door[2],waist[0],waist[1])
    m.face('paint',waist[1],*flare[4:6],waist[2])
    m.face('paint',waist[2],*flare[5:7])
    m.face('paint',waist[2],*flare[6:8],waist[3])
    if waist is REAR:
        m.face('paint',waist[3],flare[7],TAIL_ELBOW)
        m.face('paint',TAIL_ELBOW,flare[7],flare[8],waist[4])
    else:
        m.face('paint',waist[3],*flare[7:9],waist[4])
    m.face('paint',waist[4],*flare[8:10],waist[5])
    m.face('paint',waist[5],*flare[9:11],post[-2])
    for a,b in zip(post[2:-2],post[3:-1]):
        m.face('paint',a,b,flare[10])
    m.face('paint',post[2],*flare[10:12],post[1])
    m.face('paint',post[1],*flare[11:])
    return door


def handle(m, p, q, upper, lower, z0, z1):
    """Split the two shoulder triangles at the ends of the pull.

    Its roots lie in the original planes, so the reflection on the door
    remains straight even where the waist rises towards the rear wheel.
    """
    def base(z):
        return mix(p,q,(z-p[2])/(q[2]-p[2]))
    def attach(z,dy,tip):
        nx,ny,_ = normal(p,q,tip)
        return shift(base(z),-dy*ny/nx,dy)
    # A tapered pull only needs one raised ridge. Its dark underside
    # gives a readable shadow without a second, hidden mounting surface.
    a,b = [base(z) for z in (z0,z1)]
    c,d = attach((z0+z1)/2,17,upper),attach((z0+z1)/2,-17,lower)
    for edge,mid in [(upper,c),(lower,d)]:
        m.face('paint',p,a,mid,edge)
        m.face('paint',mid,b,q,edge)
    e = shift(base((z0+z1)/2),27,-1)
    for tag,mid in [('paint',c),('trim',d)]:
        m.face(tag,a,e,mid)
        m.face(tag,e,b,mid)


def sides(m):
    f,fo,ff = arch(m,1)
    r,ro,rf = arch(m,-1)
    fs,rs = skirt(m,1,f,fo),skirt(m,-1,r,ro)
    m.strip('trim' if m.sport else 'paint',fs[:3],rs[:3])
    m.strip('paint',fs[2:],rs[2:])
    fp = [fo[-1],(802,421,1593),(798,540,1593),FRONT[-1]]
    rp = [ro[-1],(797,421,-1593),(799,545,-1593),(796,621,-1588),REAR[-1]]
    fd = quarter(m,fo,FRONT,fp)
    rd = quarter(m,ro,REAR,rp)
    m.strip('paint',fd[:3],rd[:3])
    m.face('paint',rd[2],fd[2],FRONT[0])
    handle(m,FRONT[0],REAR[0],BASE[2],rd[2],38,-162)
    handle(m,REAR[0],REAR[1],BASE[4],rd[2],-826,-973)
    # Raised shoulder catches light at the sill. Keep the first crease almost
    # level and in one plane across the full run of both doors.
    # Weld each stalk into the shoulder just below the side glass.
    a,b,c = FRONT[0],BASE[0],BASE[1]
    root = [mix(mix(b,c,t),a,s) for t,s in [(.30,.28),(.21,.025),(.383,.025)]]
    m.band('paint',[a,b,c],root)
    m.face('paint',a,c,BASE[2])
    m.mirror_root = root
    m.face('paint', BASE[2],BASE[3],REAR[0])
    m.face('paint', REAR[0],BASE[3],BASE[4])
    m.face('paint', REAR[1],BASE[4],SILL_END,REAR[2])
    m.face('paint', REAR[2],SILL_END,TAIL_BROW,REAR[3])
    m.face('paint', SILL_END,TAIL_CROWN,TAIL_BROW)
    m.face('paint', BASE[0],COWL[-1],FRONT[1],FRONT[0])
    # The floor stops short of each tyre. Bridge only between the inner liners.
    for sign,lip,sk,foot in [(1,f,fs,ff),(-1,r,rs,rf)]:
        fore = (INNER,m.sill,sign*1549)
        aft = (INNER,m.sill,sign*841)
        m.face('trim',aft,lip[0],sk[0])
        m.face('trim',fore,lip[-1],foot,(0,m.sill,sign*1593))
        centre = (0,m.sill,sign*1593)
        m.face('trim',fore,centre,aft)
        m.face('trim',aft,centre,reflect(aft),sides=(1,))
    m.face('trim',(INNER,m.sill,841),(INNER,m.sill,-841),
           (-INNER,m.sill,-841),(-INNER,m.sill,841),sides=(1,))
    m.face('trim', (INNER,m.sill,841),fs[0],rs[0],(INNER,m.sill,-841))
    return [ff,*fp],[rf,*rp]


def lens(m,tag,rows):
    # Additional stations along the top and bottom of the lens weld to the
    # bumper and fender. The visible middle needs only two spans.
    m.rows(tag,*rows[1:-1])
    for edge,mid in [(rows[0],rows[1]),(rows[-1],rows[-2])]:
        m.face(tag,edge[0],edge[1],mid[1],mid[0])
        m.face(tag,edge[1],edge[2],mid[1])
        m.face(tag,edge[2],edge[3],mid[2],mid[1])


def bonnet(m):
    lens(m,'head',HEAD)
    # The short transverse folds turn down sharply at the grille, then fan
    # out towards the bases of the A-pillars alongside the light apertures.
    upper = [(0,710,1854),(304,708,1844),(405,700,1814)]
    rows = [upper,
            [(0,787,1792),(316,785,1782),(415,769,1741)],
            [(0,850,1695),(334,848,1684),(451,832,1666)],
            [(0,910,1561),(353,908,1549),(483,894,1529)],
            [(0,958,1386),(369,956,1374),(544,945,1359)]]
    m.rows('paint', *rows)
    m.strip('paint',rows[-1],COWL[:3])
    m.face('paint',upper[-1],rows[1][-1],HEAD[2][0])
    m.face('paint',rows[1][-1],rows[2][-1],HEAD[3][0],HEAD[2][0])
    m.face('paint',rows[2][-1],rows[3][-1],HEAD[4][0],HEAD[3][0])
    m.face('paint',rows[3][-1],rows[4][-1],HEAD[4][1],HEAD[4][0])
    brow = (655,928,1315)
    m.face('paint',rows[4][-1],brow,HEAD[4][2],HEAD[4][1])
    m.face('paint',rows[4][-1],COWL[2],COWL[-1],brow)
    m.face('paint',brow,COWL[-1],FRONT[1],FRONT[2])
    m.face('paint',brow,FRONT[2],FRONT[3],HEAD[4][-1])
    m.face('paint',brow,HEAD[4][-1],HEAD[4][2])
    m.face('paint',HEAD[4][-1],FRONT[3],HEAD[3][-1])
    m.face('paint',HEAD[3][-1],FRONT[3],FRONT[4],HEAD[2][-1])
    m.face('paint',HEAD[2][-1],FRONT[4],FRONT[5],HEAD[1][-1])
    shoulder = (760,607,1638)
    m.face('paint',HEAD[1][-1],FRONT[-1],shoulder,HEAD[0][-1])
    return upper,shoulder


def transverse_slope(p,q):
    return (q[2]-p[2])/(q[0]-p[0])


def hatch(m):
    # Five planar facets, from the broad rear panel to the short side tip.
    # Two internal vertices support all folds around the rear corner.
    base,heel,outer = TAIL_BASE
    lower,upper,knee = TAIL_INNER
    tip,corner = REAR[3:5]
    root = (705.049,844.253,-1614.512)
    ridge = (750.35,960.489,-1513.499)
    m.face('tail',base,heel,root,lower)
    m.face('tail',root,upper,lower)
    m.face('tail',heel,outer,corner,root)
    m.face('tail',root,corner,ridge)
    m.face('tail',upper,root,ridge,knee)
    m.face('tail',knee,ridge,C_SIDE[-1])
    m.face('tail',C_SIDE[-1],ridge,TAIL_CROWN)
    m.face('tail',ridge,corner,TAIL_ELBOW,TAIL_CROWN)
    m.face('tail',TAIL_CROWN,TAIL_ELBOW,TAIL_BROW)
    m.face('tail',TAIL_BROW,TAIL_ELBOW,tip)
    # Match the rear lens plane below the shoulder, then crease up to the
    # glass. Constant transverse slopes keep both halves of each panel flat.
    flat = transverse_slope(BACKLIGHT[0],BACKLIGHT[1])
    bevel = transverse_slope(base,heel)
    def hatch_row(end,x):
        _,y,z = end
        joint = z + bevel*(x-end[0])
        return [(0,y,joint-flat*x),(x,y,joint),end]
    bottom = hatch_row(base,439)
    belt = hatch_row(upper,497)
    m.strip('paint',bottom[:2],belt[:2])
    m.face('paint',bottom[1],base,lower)
    m.face('paint',bottom[1],lower,upper,belt[1])
    m.strip('paint',belt[:2],BACKLIGHT[:2])
    # Three planar returns from the bottom of the glass to the lamp.
    m.face('paint',belt[1],upper,knee,BACKLIGHT[1])
    m.face('paint',BACKLIGHT[1],BACKLIGHT[2],knee)
    m.face('paint',BACKLIGHT[2],BACKLIGHT[3],C_SIDE[-1],knee)
    m.hatch_belt = belt[0]
    return [*bottom[:2],*TAIL_BASE]


def surround(m, tag, quad, circle, **kw):
    """Close a rectangular aperture to an octagon. Quad starts at bottom left."""
    for i in range(4):
        p,q = quad[i],quad[(i+1)%4]
        j = (2*i+5)%8
        m.face(tag,p,circle[j],circle[(j+1)%8],**kw)
        m.face(tag,p,q,circle[(j+1)%8],**kw)
        m.face(tag,q,circle[(j+1)%8],circle[(j+2)%8],**kw)


def octagon(x, y, r, depth):
    return [(x+r*cos(i*pi/4),y+r*sin(i*pi/4),depth(r*cos(i*pi/4),r*sin(i*pi/4)))
            for i in range(8)]


def fog(m, aperture):
    # Offset the lamps along the sweep of the bumper, not parallel to its centre.
    x,y = (597,333) if m.sport else (605,335)
    a,b,c,d = aperture
    z = mix(mix(a,b,(x-a[0])/(b[0]-a[0])),mix(d,c,(x-d[0])/(c[0]-d[0])),.5)[2]
    lens = octagon(x,y,43 if m.sport else 39,lambda u,v:z-13-.53*u)
    surround(m,'grille',aperture,lens)
    m.face('fog',*lens)
    if m.sport:
        # The slim rib stops on either side of the round lamp.
        for edge,corner in [(mix(a,d,.5),lens[4]),(mix(b,c,.5),lens[0])]:
            outer,inner = [mix(edge,corner,t) for t in (.04,1)]
            m.face('grilleSide',*[(p[0],y+h,p[2]+4)
                                  for p,h in [(outer,-7),(inner,-7),(inner,7),(outer,7)]])


def recess(m,tag,edge,depth):
    # The corner bevel and back wall meet at each end of the aperture.
    # One span per side suffices on the dark back wall.
    a,b,c,d,e,f = edge
    base = [shift(p,dx=-p[0]*.027,dy=5 if i<2 else -5,dz=-depth)
            for i,p in enumerate([a,c,d,f])]
    m.face(tag,a,b,base[1],base[0])
    m.face(tag,b,c,base[1])
    m.face(tag,c,d,base[2],base[1])
    m.face(tag,d,e,base[2])
    m.face(tag,e,f,base[3],base[2])
    m.face('grille',*base)


def front_bumper(m, post, upper, shoulder):
    """Two different aprons with a common set of bonnet and lamp seams."""
    # The upper honeycomb rolls into the painted perimeter. A shallow return
    # follows both clipped corners, so the opening is readable at 35 degrees.
    lower = [(0,576,1891),(308,577,1879),(355,582,1865)]
    top = [*lower,*HEAD[0],shoulder,FRONT[-1]]
    rim = [*lower,*reversed(upper)]
    recess(m,'trim',rim,17)
    m.face('paint',lower[-1],upper[-1],HEAD[1][0],HEAD[0][0])
    m.face('paint',upper[-1],HEAD[2][0],HEAD[1][0])
    if m.sport:
        # The Sport lip projects either side of the deeper, narrower intake.
        floor = [(0,179,1961),(261,179,1955),(334,180,1944),(431,178,1919),
                 (496,177,1904),(658,176,1834),(751,174,1733),post[0]]
        low = [(0,217,1975),(265,217,1962),(304,224,1957),(422,232,1930),
               (483,249,1909),(677,249,1819),(758,242,1714),m.chin]
        high = [(0,438,1966),(292,438,1959),(346,435,1948),(444,431,1921),
                (476,424,1908),(691,425,1806),(761,435,1713),post[2]]
        belt = [(0,486,1951),(304,486,1942),(445,480,1897),(676,498,1793),
                (763,515,1685),post[3]]
    else:
        floor = [(0,215,1913),(287,214,1905),(376,213,1889),(457,212,1866),
                 (514,211,1844),(672,207,1767),(754,201,1691),post[0]]
        low = [(0,266,1931),(293,266,1919),(343,271,1911),(450,271,1884),
               (519,280,1859),(678,280,1787),(760,276,1705),post[1]]
        high = [(0,405,1938),(300,405,1928),(381,405,1917),(455,405,1898),
                (527,390,1876),(678,390,1801),(762,419,1708),post[2]]
        belt = [(0,476,1931),(305,476,1922),(450,476,1878),(679,495,1793),
                (765,520,1688),post[3]]
    for row in (high,top):
        m.strip('paint',row[:2],belt[:2])
        m.face('paint',row[1],row[2],belt[1])
        m.face('paint',row[2],row[3],belt[2],belt[1])
        m.face('paint',row[3],row[4],belt[2])
        m.face('paint',row[4],row[5],belt[3],belt[2])
        if row is top:
            m.face('paint',top[5],top[6],belt[3])
        m.strip('paint',row[-3:],belt[-3:])
    lip = 3 if m.sport else len(low)-1
    m.strip('paint',floor[:lip+1],low[:lip+1])
    m.strip('trim',floor[lip:],low[lip:])
    # Break the lower aperture into two planes with a real recessed back wall.
    opening = [*low[:3],*reversed(high[:3])]
    recess(m,'paint',opening,47 if m.sport else 24)
    if not m.sport:
        for y,width in [(307,329),(352,341)]:
            m.face('grilleSide',(0,y,1922),(width,y,1903),(width,y+9,1903),(0,y+9,1922))
    m.strip('paint',low[2:4],high[2:4])
    m.strip('trim' if m.sport else 'paint',low[3:5],high[3:5])
    fog(m,[low[4],low[5],high[5],high[4]])
    if m.sport:
        m.face('paint',low[5],low[6],high[6],high[5])
        m.face('paint',low[6],m.chin,post[1],high[6])
        m.face('paint',high[6],post[1],post[2])
    else:
        m.strip('paint',low[5:],high[5:])
    m.face('trim',(0,m.sill,1593),*floor)


def exhaust(m, window, tip):
    """Return the opening to the tube root, roll its lip and close the dark bore."""
    x,y,r = abs(tip['x']),tip['y'],tip['rx']
    side = (1,) if tip['x']>0 else (-1,)
    z = -tip['depth']
    ring = lambda radius,offset: octagon(x,y,radius,lambda u,v:z+offset)
    socket = octagon(x,y,r+12,lambda u,v:z+24+.12*u)
    root,lip,bore = ring(r,57),ring(r,0),ring(r-7,5)
    surround(m,'grille' if m.sport else 'paint',window,socket,sides=side)
    m.band('trim',socket,root,sides=side)
    m.band('metal',root,lip,sides=side)
    m.band('metal',lip,bore,sides=side)
    # A recessed dark cone replaces the unseen second tube and end cap.
    for a,b in zip(bore,bore[1:]+bore[:1]):
        m.face('grille',a,b,(x,y,z+108),sides=side)


def rear_bumper(m, post, top):
    # Cut the plate well into the bumper below a pair of tailgate folds.
    # Top and bottom stations are independent: the valance tucks in under it.
    z = m.tail
    # The hatch tucks under the handle. Outboard of it the bumper rises
    # all the way to the base of the lens without a horizontal step.
    center = transverse_slope(top[0],top[1])
    bevel = transverse_slope(top[2],top[3])
    shut = [(0,642,-1711),(441,642,-1711+441*center)]
    high = [(0,554,z),(207,554,z+207*center),(480,554,z+480*center),
            (621,554,z+480*center+141*bevel),(706,554,z+100),post[3]]
    # Intersect the outer corner panel with the belt just under the lights.
    edge,_,depth = post[-2]
    nx,_,nz = normal(post[-2],high[4],high[5])
    corner = -nx/nz
    start = z+40
    x = (depth-edge*corner-start+472*bevel)/(bevel-corner)
    ledge = [(0,621,start-472*center),(472,621,start),
             (x,621,start+(x-472)*bevel),post[-2]]
    low = [(0,337,z+5),(209,337,z+8),(492,337,z+21),
           (600,337,z+47),(708,337,z+104),post[1]]
    h = 173 if m.sport else 215
    bottom = [(0,h,z+59),(223,h,z+63),(507,h+2,z+76),
              (628,h+15,z+104),(729,h+23,z+136),post[0]]
    m.strip('paint',top[:2],shut)
    m.face('paint',top[1],top[2],shut[1])
    m.strip('paint',shut,ledge[:2])
    m.face('paint',shut[1],top[2],ledge[1])
    m.face('paint',top[2],top[3],ledge[2],ledge[1])
    m.face('paint',top[3],top[4],ledge[3])
    m.face('paint',top[3],ledge[3],ledge[2])
    m.face('paint',ledge[0],ledge[1],high[1],high[0])
    m.face('paint',ledge[1],high[2],high[1])
    m.face('paint',ledge[1],ledge[2],high[3],high[2])
    m.face('paint',ledge[2],high[4],high[3])
    m.strip('paint',ledge[2:],high[4:])
    m.strip('paint',high[1:-1],low[1:-1])
    m.face('paint',high[-2],post[3],post[2],low[-2])
    m.face('paint',low[-2],post[2],post[1])
    lip = [low[0],low[1],high[1],high[0]]
    pocket = [(0,363,z+53),(177,363,z+53),(177,533,z+45),(0,533,z+45)]
    m.strip('paint',lip,pocket)
    m.face('trim',*pocket)
    m.strip('grille' if m.sport else 'paint',bottom[:2],low[:2])
    aperture = [bottom[1],bottom[2],low[2],low[1]]
    for tip in m.tips:
        exhaust(m,aperture,tip)
    if not m.sport:
        m.face('paint',*aperture,sides=(1,))
    if m.sport:
        m.strip('grille',bottom[2:4],low[2:4])
        m.strip('paint',bottom[3:],low[3:])
        m.face('chrome',(540,202,z+69),(610,206,z+82),(576,309,z+43),(512,309,z+28))
    else:
        m.strip('paint',bottom[2:],low[2:])
    m.face('trim',(0,m.sill,-1593),*bottom)


def mirrors(m):
    # The short stalk sits on the front corner of the door. Roll the outside
    # of the painted housing towards the rear-facing, single-colour glass.
    back = [(772,1006,527),(933,1006,481),(967,1030,475),(956,1091,477),
            (913,1125,486),(813,1115,516),(780,1091,525)]
    cap = [(766,1001,590),(919,1006,564),(943,1030,551),(929,1082,553),
           (901,1105,570),(819,1107,592),(785,1076,594)]
    m.face('mirror',*back)
    m.strip('housing',back,cap)
    tip = (861,1055,634)
    for a,b in zip(cap,cap[1:]+cap[:1]):
        m.face('housing',tip,a,b)
    a,b,c = m.mirror_root
    m.face('trim',a,cap[0],back[0])
    m.face('trim',a,b,cap[-1],cap[0])
    m.face('trim',b,c,back[-1],cap[-1])
    m.face('trim',c,a,back[0],back[-1])


def spoiler(m):
    # A shallow centre arch with short wrapped end plates. The removable
    # spoiler has its own underside; the full roof remains when removed.
    span = []
    for p,q,top,tip,lip in zip(m.roof_end,[REAR_HEADER[i] for i in (0,1,3)],
                               [(0,1480,-1330),(418,1471,-1306),(549,1443,-1250)],
                               [(0,1490,-1446),(418,1473,-1398),(546,1453,-1345)],
                               [(0,1469,-1448),(418,1451,-1406),(549,1431,-1351)]):
        span.append([shift(p,dy=.2),top,tip,lip,shift(q,dy=.2)])
    a,b,c = span
    # Keep daylight below the central blade so the stop lamp on the
    # tailgate header remains visible with or without the spoiler.
    m.band('wing',a[:-1],b[:-1])
    m.strip('wing',b[:-1],c[:-1])
    k = shift(REAR_HEADER[2],dy=.2)
    m.face('wing',b[3],c[3],c[4],k)
    m.face('wing',b[3],k,b[0])
    m.face('wing',b[0],k,c[4],c[0])
    m.face('wing',*span[-1])


def insignia(m, front):
    # Two opposed angular strokes in the shallow grille / hatch recess.
    # Reverse the reading direction when seen from the back.
    def point(u,v):
        if front:
            return (u*56,641+v*51,1861-v*16)
        height = 943+v*38
        t = (height-m.hatch_belt[1])/(BACKLIGHT[0][1]-m.hatch_belt[1])
        return (-u*42,height,mix(m.hatch_belt,BACKLIGHT[0],t)[2]-6)
    arc = [(-.93,.36),(.085,1),(.975,.31),(.47,.135),(-.32,.57)]
    a,b,c,d,e = [point(x,y) for x,y in arc]
    f,g,h,i,j = [point(-x,-y) for x,y in arc]
    for tri in [(a,b,e),(b,c,d),(b,d,e),(a,e,f),(f,g,j),(g,h,i),(g,i,j),(f,j,a)]:
        m.face('chrome',*tri,sides=(1,))


def plate(m):
    # Japanese 330 x 165 plate at the centre of the bumper.
    y = 399 if m.sport else 414
    z = 1942 if m.sport else 1927
    a,b = (165,y,m.nose),(165,y+165,z)
    # Return the sides along the two bumper folds. The Sport's bottom
    # edge also projects over the centre intake.
    c = (165,y,m.nose-4)
    d = (165,y+165,1903 if m.sport else 1893)
    k = (165,486,1948) if m.sport else (165,476,1927)
    m.face('accent',reflect(a),a,b,reflect(b),sides=(1,))
    if m.sport:
        j = (165,438,1964)
        m.face('accent',a,c,j)
        m.face('accent',a,j,k)
    else:
        m.face('accent',a,c,k)
    m.face('accent',b,a,k,d)
    m.face('accent',b,d,reflect(d),reflect(b),sides=(1,))
    # Tailgate release between the rear lamps, above the bumper recess.
    m.face('accent',(-66,679,-1718),(66,679,-1718),(77,701,-1720),(-77,701,-1720),sides=(1,))


def details(m):
    # Tapered roof aerial seated on the last full-width crown station.
    a,b,c,d = (0,1491,-1012),(12,1491,-1041),(-12,1491,-1041),(0,1715,-1156)
    for face in [(a,b,c),(a,b,d),(b,c,d),(c,a,d)]:
        m.face('trim',*face,sides=(1,))
    # Rear wiper below the glass centreline.
    m.face('accent',(-42,1083,-1565.07),(327,1090,-1546.75),(327,1110,-1532.67),(-42,1108,-1548.81),sides=(1,))
    m.face('accent',(-42,1083,-1565.07),(5,1083,-1566.81),(5,1060,-1581.6),(-42,1060,-1580.02),sides=(1,))
    # The brake strip is on the hatch header, above the glass, not on
    # the rear pane or the removable Sport wing.
    m.face('stop',(-148,1398,-1354),(148,1398,-1354),(144,1426,-1331),(-144,1426,-1331),sides=(1,))
    mirrors(m)
    insignia(m,True)
    insignia(m,False)
    plate(m)
    if m.sport:
        spoiler(m)


def build(sport):
    m = Shell(sport)
    cabin(m)
    front,rear = sides(m)
    front_bumper(m,front,*bonnet(m))
    rear_bumper(m,rear,hatch(m))
    details(m)
    m.check()
    return m
