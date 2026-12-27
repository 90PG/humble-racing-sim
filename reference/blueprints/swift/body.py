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
INLAYS = {'chrome', 'grilleSide', 'accent'}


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
REAR_HEADER = [(0,1398,-1310),(360,1395,-1286),(498,1383,-1254),(550,1368,-1229)]
BACKLIGHT = [(0,1046,-1632),(360,1046,-1610),(560,1046,-1564),(644,1046,-1505)]
# One wraparound side pane. The last two short columns round the rear corners.
TOP = [(605,1396,298),(599,1414,95),(595,1419,-308),(587,1409,-777),
       (582,1391,-947),(581,1375,-1006),(601,1350,-1026)]
MID = [(691,1214,564),(692,1229,108),(685,1236,-305),(674,1234,-787),
       (668,1233,-957),(665,1228,-994),(663,1224,-1010)]
BASE = [(745,980,802),(747,1003,108),(750,1017,-300),(742,1034,-789),
        (732,1040,-940),(726,1055,-974),(713,1098,-987)]
# Outer roof edge above the door seals, then turn down towards the tail lamps.
BROW = [(577,1440,272),(570,1457,88),(567,1464,-310),(558,1454,-778),
        (552,1441,-966),(547,1422,-1160)]
C_SIDE = [BROW[-1],(582,1380,-1220),(676,1196,-1391),(696,1046,-1492)]
SILL_END = (733,1040,-1250)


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
    m.face('frame', C_SIDE[2],SILL_END,C_SIDE[-1])
    # The crown is broad and nearly level. Do not extrapolate the side glass
    # slope through the steel roof, which would pinch the whole turret.
    rows = []
    for edge,(z,y,drop) in zip(BROW, [(362,1470,4),(125,1496,7),(-310,1510,9),
                                      (-805,1502,9),(-1012,1491,11),(-1242,1464,9)]):
        rows.append([(0,y,z),(418,y-drop,.6*z+.4*edge[2]),edge])
    m.rows('roof', *rows)
    for rim,row in [(HEADER,rows[0]),(REAR_HEADER,rows[-1])]:
        m.strip('roof',rim[:2],row[:2])
        m.face('roof',rim[1],rim[2],row[1])
        m.face('roof',rim[2],rim[3],row[2],row[1])
    m.roof_end = rows[-1]
    m.face('roof', HEADER[-1],TOP[0],BROW[0])
    glass_mid = [(0,1231,-1498),(360,1229,-1473),(542,1220,-1421),(626,1206,-1396)]
    m.rows('glass', REAR_HEADER,glass_mid,BACKLIGHT)
    m.strip('roof', [BROW[-1], *C_SIDE[1:]], [REAR_HEADER[-1],REAR_HEADER[-1],glass_mid[-1],BACKLIGHT[-1]])
    m.side_glass = [BASE[0],MID[0],*TOP,MID[-1],*reversed(BASE[1:])]
    m.roofline = [BASE[0],MID[0],TOP[0],*BROW,*C_SIDE[1:],SILL_END,*reversed(BASE[1:-2])]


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
    lip[6] = (845,673,sign*AXLE)
    lip = [(817,m.sill,sign*841),*lip,(edge+5,m.sill,sign*1549)]
    # The unlit inner wall needs only four chords. Keep the rim out of
    # the envelope of a turned tyre, including the widest optional size.
    inner = [(INNER,m.sill,lip[0][2])]
    for i in range(5):
        t = pi*i/4
        inner.append((INNER,319+387*sin(t),sign*(AXLE-354*cos(t))))
    inner.append((INNER,m.sill,lip[-1][2]))
    for i in range(4):
        p,q = inner[i+1:i+3]
        a,b,c,d = lip[3*i+1:3*i+5]
        m.face('trim',p,a,b)
        m.face('trim',p,b,c,q)
        m.face('trim',q,c,d)
    m.strip('trim',lip[:2],inner[:2])
    m.face('trim', *inner)
    m.strip('paint',lip[1:-1],flare)
    foot = (edge+5-(lip[-2][0]-edge),m.sill,sign*1593)
    if m.sport and sign==1:
        # Continue the black valance almost level to the wheel opening.
        # Its upper edge is independent of the start of the circular arch.
        t = (232-m.sill)/(319-m.sill)
        return_edge = mix(lip[-1],lip[-2],t)
        m.chin = mix(foot,flare[-1],t)
        m.face('trim',lip[-1],return_edge,inner[-2],inner[-1])
        m.face('trim',return_edge,lip[-2],inner[-2])
        m.face('paint',return_edge,lip[-2],flare[-1],m.chin)
        m.face('trim',lip[-1],return_edge,m.chin,foot)
    else:
        m.strip('trim',lip[-2:],inner[-2:])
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
REAR = [(801.2,949,-797),(800.4,957,-987),(797,966,-1195),(801,945,-1291),
        (799,873,-1510),(789,742,-1571)]
HEAD = [
    [(453,569,1827),(560,576,1790),(650,589,1746),(690,603,1710)],
    [(476,641,1797),(606,647,1726),(710,661,1652)],
    [(499,708,1727),(626,718,1665),(725,726,1575)],
    [(542,782,1639),(642,787,1575),(728,790,1486)],
    [(595,820,1543),(640,827,1496),(685,835,1451),(707,833,1432)]
]
TAIL = [
    [(482,742,-1688),(612,742,-1665),(721,742,-1634),REAR[-1]],
    [(542,873,-1662),(693,873,-1618),REAR[-2]],
    [(571,928,-1644),(728,928,-1573),(790,928,-1442)],
    [(611,996,-1599),(699,996,-1551),(754,996,-1443),(760,992,-1341)]
]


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
    a,b = [attach(z,11,upper) for z in (z0,z1)]
    c,d = [attach(z,-11,lower) for z in (z0,z1)]
    for edge,start,end in [(upper,a,b),(lower,c,d)]:
        m.face('paint',p,start,edge)
        m.face('paint',start,end,edge)
        m.face('paint',end,q,edge)
    m.face('paint',p,a,c)
    m.face('paint',q,b,d)
    e,f = [shift(base(z),21,-1) for z in (z0-16,z1+16)]
    m.face('paint',a,e,c)
    m.face('paint',b,f,d)
    m.face('paint',a,b,f,e)
    m.face('paint',c,d,f,e)


def sides(m):
    f,fo,ff = arch(m,1)
    r,ro,rf = arch(m,-1)
    fs,rs = skirt(m,1,f,fo),skirt(m,-1,r,ro)
    m.strip('trim' if m.sport else 'paint',fs[:3],rs[:3])
    m.strip('paint',fs[2:],rs[2:])
    fp = [fo[-1],(802,421,1593),(798,540,1593),FRONT[-1]]
    rp = [ro[-1],(797,421,-1593),(799,545,-1593),(796,621,-1588),(794,642,-1584),REAR[-1]]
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
    m.face('paint', REAR[2],SILL_END,TAIL[3][-1],REAR[3])
    m.face('paint', SILL_END,C_SIDE[-1],TAIL[3][-2],TAIL[3][-1])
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


def hatch(m):
    lens(m,'tail',TAIL)
    m.face('tail', TAIL[2][-1],REAR[3],REAR[4])
    m.face('tail', TAIL[2][-1],TAIL[3][-1],REAR[3])
    m.face('tail', TAIL[3][0],TAIL[3][1],C_SIDE[-1],BACKLIGHT[-1])
    m.face('tail', TAIL[3][1],TAIL[3][2],C_SIDE[-1])
    # Shallow crown across the tailgate, kicked out above the bumper shut.
    rows = [[(0,742,-1726),(355,742,-1709),TAIL[0][0]],
            [(0,873,-1718),(355,873,-1701),TAIL[1][0]],
            [(0,928,-1701),(355,928,-1684),TAIL[2][0]],
            [(0,996,-1664),(355,996,-1647),TAIL[3][0]]]
    m.rows('paint',*rows)
    m.strip('paint',rows[-1],BACKLIGHT[:3])
    m.face('paint',TAIL[-1][0],BACKLIGHT[2],BACKLIGHT[-1])
    return [*rows[0],*TAIL[0][1:]]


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
                 (493,211,1850),(672,207,1767),(754,201,1691),post[0]]
        low = [(0,266,1931),(293,266,1919),(343,271,1911),(450,271,1884),
               (490,270,1871),(683,274,1784),(760,276,1705),post[1]]
        high = [(0,405,1938),(300,405,1928),(381,405,1917),(455,405,1898),
                (504,397,1884),(690,397,1795),(762,419,1708),post[2]]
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
    recess(m,'paint',opening,32 if m.sport else 24)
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
    root,lip,bore,end = ring(r,65),ring(r,0),ring(r-6,4),ring(r-6,101)
    surround(m,'grille' if m.sport else 'paint',window,socket,sides=side)
    m.band('trim',socket,root,sides=side)
    m.band('metal',root,lip,sides=side)
    m.band('metal',lip,bore,sides=side)
    m.band('grille',bore,end,sides=side)
    m.face('grille',*end,sides=side)


def rear_bumper(m, post, top):
    # Cut the plate well into the bumper below a pair of tailgate folds.
    # Top and bottom stations are independent: the valance tucks in under it.
    z = m.tail
    shut = [(0,642,-1710),(313,642,-1701),(448,642,-1680),
            (605,642,-1660),(748,644,-1632) if m.sport else (739,642,-1623),post[-2]]
    ledge = [(0,621,z+10),(244,621,z+13),(472,621,z+24),
             (612,619,z+52),(704,627,z+106) if m.sport else (704,633,z+103),post[-3]]
    high = [(0,554,z),(207,554,z+3),(480,554,z+17),
            (621,554,z+45),(706,554,z+100),post[3]]
    low = [(0,337,z+5),(209,337,z+8),(492,337,z+21),
           (600,337,z+47),(708,337,z+104),post[1]]
    h = 173 if m.sport else 197
    bottom = [(0,h,z+59),(223,h,z+63),(507,h+2,z+76),
              (653,h+10,z+104),(729,h+15,z+136),post[0]]
    m.rows('paint',top,shut,ledge,high)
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
    back = [(772,1006,527),(936,1006,481),(958,1021,475),(951,1091,477),
            (918,1116,486),(813,1115,516),(780,1091,525)]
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
                               [(0,1492,-1288),(418,1480,-1266),(549,1457,-1226)],
                               [(0,1500,-1440),(418,1488,-1410),(546,1468,-1346)],
                               [(0,1475,-1447),(418,1459,-1419),(549,1431,-1367)]):
        span.append([shift(p,dy=.2),top,tip,lip,shift(q,dy=.2)])
    a,b,c = span
    m.strip('wing',a,b)
    m.strip('wing',b[:-1],c[:-1])
    k = shift(REAR_HEADER[2],dy=.2)
    m.face('wing',b[-2],b[-1],k)
    m.face('wing',b[-2],k,c[-1],c[-2])
    # Follow the same triangulation as the rear header on the underside.
    p,q,r = [[s[0],s[-1]] for s in span]
    m.strip('wing',p,q)
    m.face('wing',q[0],q[1],k)
    m.face('wing',q[0],k,r[1],r[0])
    m.face('wing',*span[-1])


def insignia(m, front):
    # Two opposed angular strokes in the shallow grille / hatch recess.
    # Reverse the reading direction when seen from the back.
    def point(u,v):
        if front:
            return (u*56,641+v*51,1861-v*16)
        return (-u*42,943+v*38,-1704+v*14)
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
    m.face('accent',(-66,679,-1720),(66,679,-1720),(77,701,-1724),(-77,701,-1724),sides=(1,))


def details(m):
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
