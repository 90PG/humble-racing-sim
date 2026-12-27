"""1991 Mazda 787B. Body stations in mm, with the origin between the axles.

+X is the driver's left, +Y is up, +Z is forward. Each pair of rails below
describes a single continuous strip. Only the right exhaust is asymmetric.
"""
import json
from collections import defaultdict
from math import cos, sin, tau, sqrt
from pathlib import Path

UP, DOWN = (0, 1, 0), (0, -1, 0)
SIDE, IN = (1, 0, 0), (-1, 0, 0)
FRONT, BACK = (0, 0, 1), (0, 0, -1)


def delta(a, b):
    return tuple(x-y for x, y in zip(a, b))


def mix(a, b, u):
    return tuple(x+(y-x)*u for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return (y*k-z*j, z*i-x*k, x*j-y*i)


def dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def closed(points):
    return [*points, points[0]]


def flip(p):
    return (-p[0], p[1], p[2])


class Body:
    def __init__(self):
        self.vertices = {}
        self.faces = defaultdict(list)

    def index(self, point):
        point = tuple(round(k) for k in point)
        return self.vertices.setdefault(point, len(self.vertices))

    def face(self, name, points, normal, pair=True):
        """Orient the outer face before reflecting its winding."""
        points = [tuple(round(k) for k in p) for p in points]
        a = points[0]
        for b, c in zip(points[1:], points[2:]):
            n = cross(delta(b, a), delta(c, a))
            if not any(n):
                continue
            if dot(n, normal) < 0:
                b, c = c, b
            self.faces[name].append(tuple(map(self.index, (a, b, c))))
            if pair:
                self.faces[name].append(tuple(map(self.index, (flip(a), flip(c), flip(b)))))

    def strip(self, name, a, b, normal, pair=True):
        assert len(a) == len(b)
        for i in range(1, len(a)):
            self.face(name, [a[i-1], a[i], b[i], b[i-1]], normal, pair)

    def beam(self, a, b, r, name='trim'):
        """Triangular section for the exposed rear truss and mirror stems."""
        v = delta(b, a)
        def unit(p):
            return [s / sqrt(dot(p, p)) for s in p]
        u = unit(cross(v, FRONT if abs(v[0]) > abs(v[2]) else SIDE))
        w = unit(cross(v, u))
        offsets = [tuple(r*(p*cos(i*tau/3)+q*sin(i*tau/3)) for p, q in zip(u, w))
                   for i in range(3)]
        def at(p, offset):
            return tuple(x+y for x, y in zip(p, offset))
        for s, t in zip(offsets, closed(offsets)[1:]):
            self.face(name, [at(a,s), at(a,t), at(b,t), at(b,s)], mix(s,t,.5))

    def export(self, dest):
        def js(obj):
            return json.dumps(obj, separators=(',', ':'))
        lines = ['// Mazda 787B · 1991. Source: reference/blueprints/Mazda-787B/docs/body.py',
                 'export const mazda787bMesh={']
        def part(name, rows):
            lines.append('  '+name+':[')
            for i in range(0, len(rows), 12):
                lines.append('    '+','.join(str(n) for t in rows[i:i+12] for n in t)+',')
            lines.append('  ],')
        part('xyz', list(self.vertices))
        for key, faces in self.faces.items():
            part(key, faces)
        lines.append('};')
        for key, ring in [('SideGlass', self.window), ('Roofline', self.frame)]:
            profile = [[round(z)/1000,round(y)/1000] for x,y,z in ring]
            lines.append('export const mazda787b'+key+'='+js(profile)+';')
        Path(dest).write_text('\n'.join(lines)+'\n')
        print(len(self.vertices), 'vertices,', sum(map(len,self.faces.values())), 'triangles')
        print({key:len(rows) for key,rows in self.faces.items()})


# z, arch edge Y, rolled shoulder Y, crown Y, inside fender X and Y.
# The opening includes space for full rack travel and a 40 mm suspension drop.
FRONT_ARCH = [
    (1727, 374, 510, 556, 505, 525),
    (1683, 520, 556, 591, 500, 550),
    (1595, 625, 642, 660, 495, 610),
    (1470, 686, 702, 722, 493, 670),
    (1331, 707, 719, 738, 495, 679),
    (1190, 685, 702, 729, 514, 667),
    (1060, 618, 662, 703, 548, 649),
    (972, 507, 642, 682, 569, 641),
    (935, 366, 630, 675, 578, 638),
]
REAR_ARCH = [
    (-922, 380, 691, 714, 578, 698),
    (-966, 540, 710, 736, 572, 702),
    (-1050, 649, 734, 759, 566, 718),
    (-1180, 742, 764, 789, 560, 748),
    (-1331, 771, 781, 804, 554, 768),
    (-1482, 742, 764, 789, 548, 753),
    (-1612, 649, 725, 756, 542, 737),
    (-1696, 540, 654, 745, 539, 727),
    (-1740, 380, 589, 739, 537, 729),
]


def fenders(m, rows, front):
    face, strip = m.face, m.strip
    inside = 423 if front else 525
    # The arch sides turn into a dark continuous reveal, not a black decal.
    opening = [(992,y,z) for z,y,*_ in rows]
    # Follow the outer fender on the inner side too. A level ceiling would
    # cut through the low hood valley and the glass at the two front corners.
    if front:
        reveal=[(inside,min(y,455),z) for z,y,*_ in rows]
        crown=[(566,min(y+5,hy+12),z) for z,y,_,_,_,hy in rows]
    else:
        reveal=[(525,min(y,hy-4),z) for z,y,_,_,x,hy in rows]
    for i in range(1,len(rows)):
        sign = (rows[i-1][0]+rows[i][0])/2
        normal = (0, 345-(rows[i-1][1]+rows[i][1])/2, (1331 if front else -1331)-sign)
        sections=[opening,crown,reveal] if front else [opening,reveal]
        for outer,inner in zip(sections,sections[1:]):
            face('trim',[outer[i-1],outer[i],inner[i],inner[i-1]],normal)
    face('trim', [*reveal,(inside,62,rows[-1][0]),(inside,62,rows[0][0])], SIDE)
    for idx, bottom, normal in [(0,62,BACK),(-1,62 if front else 298,FRONT)]:
        z=rows[idx][0]
        face('trim',[reveal[idx],opening[idx],(992,bottom,z),(inside,bottom,z)],normal)
    rails = [
        [(992,sy,z) for z,_,sy,*_ in rows],
        [(955,cy-8,z) for z,_,_,cy,*_ in rows],
        [(775,cy,z) for z,_,_,cy,*_ in rows],
        [(ix,iy,z) for z,_,_,_,ix,iy in rows],
    ]
    if not front:
        # The outer corners roll down towards the short cut-off tail.
        rails[1][-2:] = [(955,718,-1696),(955,684,-1740)]
    strip('paint', opening,rails[0],SIDE)
    strip('paint', rails[0],rails[1],(1,1,0))
    strip('paint', rails[1],rails[2],UP)
    strip('paint', rails[2],rails[3],UP)
    return rails


def nose(m, rails):
    face, strip=m.face,m.strip
    # Rolled front corners. The low centre aperture and the two brake ducts
    # terminate at the painted divider, immediately above the splitter.
    lip=[(0,82,2278),(435,82,2278),(638,82,2255),(823,82,2174),
         (944,82,2047),(986,82,1906),(992,82,1727)]
    chin=[(0,207,2292),(435,207,2292),(638,212,2258),(823,217,2176),
          (944,218,2047),(986,221,1906),(992,224,1727)]
    def perimeter(t):
        return [mix(a,b,t) for a,b in zip(lip,chin)]
    lower,upper=perimeter(.11),perimeter(.87)
    strip('paint',lip,lower,(1,0,1))
    strip('paint',upper,chin,(1,0,1))
    strip('grille',lower[:2],upper[:2],FRONT)
    for x in (-6,415):
        face('trim',[(x,92,2284),(x+12,92,2284),(x+12,191,2292),(x,191,2292)],FRONT,x>0)
    def edge(row):
        return [row[1],mix(row[1],row[2],.31),*row[2:4],mix(row[3],row[4],.42),*row[4:]]
    a,b=edge(lower),edge(upper)
    strip('paint',a[:2],b[:2],FRONT)
    strip('grille',a[1:5],b[1:5],(1,0,1))
    strip('paint',a[4:],b[4:],SIDE)
    # The splitter projects beyond the lower lip within the overall dimensions.
    rim=[(0,70,2292),(436,70,2292),(651,70,2270),(842,70,2196),
         (966,70,2059),(996,70,1910),(997,70,1727)]
    foot=[(x,49,z) for x,y,z in rim]
    strip('trim',lip,rim,UP)
    strip('trim',rim,foot,(1,0,1))
    face('trim',foot+[(0,49,1727)],DOWN)

    # Hood valley with a raised rim and a dark recessed radiator outlet.
    center=[chin[0],(0,243,2218),(0,354,1810),(0,393,1685),(0,504,1331)]
    shoulder=[chin[1],(490,246,2218),(508,493,1810),rails[-1][0],rails[-1][4]]
    ridge=[chin[1],(393,245,2218),(407,364,1810),(407,403,1685)]
    strip('paint',center[:3],ridge[:3],UP)
    strip('paint',ridge,shoulder[:4],UP)
    strip('grille',center[2:4],ridge[2:4],UP)
    face('trim',[center[3],ridge[3],(407,421,1662),(0,411,1662)],FRONT)
    for i in range(1,5):
        t,s=(i-1)/4,i/4
        a,b=mix(center[3],center[4],t),mix(center[3],center[4],s)
        u,v=mix(ridge[3],(407,555,1331),t),mix(ridge[3],(407,555,1331),s)
        face('paint',[a,u,v,b],UP)
        face('paint',[u,rails[-1][i-1],rails[-1][i],v],UP)

    # The two lamps stand upright inside each bucket. The clear covers rest
    # on the fender perimeter, not in the plane of the circular reflectors.
    toe,brow=shoulder[1:3]
    lamp=[toe,(642,242,2229),(805,242,2155),(926,245,2023),
          (951,258,1904),(951,457,1810),(916,493,1810),brow]
    strip('paint',chin[1:6],lamp[:5],(0,1,1))
    inside=(508,246,1810)
    outside=(951,258,1810)
    face('grilleSide',[inside,*lamp[:5],outside],UP)
    face('grille',[inside,outside,*lamp[5:]],FRONT)
    face('grilleSide',[inside,brow,toe],SIDE)
    face('grilleSide',[outside,lamp[4],lamp[5]],IN)
    face('headCover',lamp,(0,1,1))
    face('paint',[lamp[4],chin[5],chin[6],(992,374,1727),rails[0][0],lamp[5]],SIDE)
    face('paint',[lamp[5],rails[0][0],rails[1][0],lamp[6]],(1,1,1))
    face('paint',[lamp[6],rails[1][0],rails[2][0],rails[3][0],brow],UP)
    for cx,depth,slope in ((628,1912,.74),(818,1851,.18)):
        def lens(r,d):
            return [(cx+r*cos(i*tau/10),367+r*sin(i*tau/10),d-slope*r*sin(i*tau/10))
                    for i in range(10)]
        outer,inner=lens(87,depth+20),lens(66,depth)
        strip('surround',closed(outer),closed(inner),FRONT)
        face('head',inner,FRONT)
    return center[-1]


def pods(m,front,rear):
    face,strip=m.face,m.strip
    # The sidepods roll in just ahead of the rear brake intakes.
    shoulder=[rail[-1] for rail in front]
    hip=[rail[0] for rail in rear]
    rails=[shoulder,
           [(990,610,550),(953,648,550),(748,661,550),(570,646,550)],
           [(954,631,-180),(920,660,-180),(742,670,-180),(566,678,-180)],
           [(905,645,-355),(884,667,-355),(721,680,-355),(565,687,-355)],
           [(997,656,-393),(960,686,-393),(755,697,-393),(568,689,-393)],hip]
    for i,(a,b) in enumerate(zip(rails,rails[1:])):
        strip('paint',a,b,UP)
    # Main flank. The mouth is in the surface, so that a low camera sees
    # the outer return and a dark recessed inner cheek at the same time.
    belt=[(992,355,935),(986,362,550),(936,378,-180),(885,378,-355),
          (997,378,-393),(992,380,-922)]
    strip('paint',[r[0] for r in rails[:4]],belt[:4],SIDE)
    strip('paint',[r[0] for r in rails[4:]],belt[4:],SIDE)
    # Intake vanes and vertical walls.
    mouth=[belt[3],rails[3][0],rails[4][0],belt[4]]
    face('grille',mouth,FRONT)
    face('trim',[belt[2],belt[3],belt[4],(987,372,-180)],UP)
    face('paint',[(992,366,935),shoulder[0],belt[0]],SIDE)
    for i in (0,1):
        face('paint',[belt[i],belt[i+1],(987,372,-180) if i else (992,360,550),
                      (992,360,550) if i else (992,355,935)],UP)
    # Split low sill, oil-cooler exit and aluminium closeout panel.
    upper=[(992,355,935),(992,360,550),(990,365,256),(990,371,36),(990,378,-393),(992,380,-922)]
    foot=[(x,83,z) for x,_,z in upper]
    for i in (0,1,3):
        strip('paint',upper[i:i+2],foot[i:i+2],SIDE)
    strip('grille',upper[2:4],foot[2:4],SIDE)
    face('paint',[foot[0],upper[0],(992,366,935),(992,62,935)],SIDE)
    for sign in (1,-1):
        a,b=(upper[-2],upper[-1])
        c,d=(foot[-1],foot[-2])
        panel=[a,b,c,d]
        if sign>0:
            face('surround',panel,SIDE,False)
        else:
            side_exhaust(m,[flip(p) for p in panel])
    for z in (-415,-620,-888):
        face('trim',[(994,81,z),(994,378,z),(994,378,z-10),(994,81,z-10)],SIDE)
    edge=[(997,67,935),(997,67,-922)]
    strip('trim',[foot[0],foot[-1]],edge,SIDE)
    strip('trim',edge,[(997,45,935),(997,45,-922)],SIDE)
    face('trim',[(0,55,935),(997,45,935),(997,45,-922),(0,55,-922)],DOWN)
    face('trim',[(0,49,1727),(423,49,1727),(423,55,935),(0,55,935)],DOWN)
    return rails


def side_exhaust(m,panel):
    # Fold the sheet into an octagonal sleeve, leaving the bore fully open.
    def ring(x,w,h):
        return [(x,210+h*sin(i*tau/8),-769+w*cos(i*tau/8)) for i in range(8)]
    a,b,c,d=panel
    border=[mix(d,a,.43),a,mix(a,b,.71),b,mix(b,c,.57),c,mix(c,d,.29),d]
    steps=[border,ring(-992,94,106),ring(-928,73,69),ring(-985,59,50),
           ring(-985,48,40),ring(-898,47,40)]
    for name,s,t in zip(['surround','grille','metal','metal','grille'],steps,steps[1:]):
        for i in range(8):
            j=(i+1)%8
            p=[s[i],s[j],t[j],t[i]]
            norm=IN if s is border or s is steps[3] else delta((-985,210,-769),mix(s[i],s[j],.5))
            if s is steps[2]:
                norm=(-1,-norm[1],-norm[2])
            m.face(name,p,norm,False)
    m.face('grille',steps[-1],IN,False)


def canopy(m,hood,front,rear,shoulders):
    face,strip=m.face,m.strip
    # The windscreen wraps around the nose of the monocoque. Moving each
    # latitude back by a different amount keeps the crown gently convex.
    screen=[
        [(0,561,1255),(190,565,1214),(358,580,1100),(480,608,943),(545,632,743)],
        [(0,733,976),(175,734,944),(322,740,868),(431,749,763),(491,759,635)],
        [(0,900,649),(157,899,634),(291,893,595),(385,887,547),(431,877,492)],
        [(0,987,443),(131,982,438),(223,976,430),(301,963,422),(349,943,408)],
    ]
    for s,t in zip(screen,screen[1:]):
        strip('glass',s,t,(0,1,1))
    seal=[(x*1.015,y-6,z+33) for x,y,z in screen[0]]
    strip('trim',screen[0],seal,UP)
    inner=front[3]
    # Rear edge of the hood joins both the screen sill and the fenders.
    valley=(407,555,1331)
    face('paint',[hood,valley,seal[1],seal[0]],UP)
    face('paint',[valley,inner[4],seal[1]],UP)
    face('paint',[seal[1],inner[4],inner[5],seal[2]],UP)
    face('paint',[seal[2],inner[5],*inner[6:8],seal[3]],UP)
    face('paint',[seal[3],inner[7],inner[8],shoulders[1][3],seal[4]],UP)

    # The roof ends at the opaque engine cover. There is no rear windscreen.
    crown=[(0,1003,242),(132,1001,242),(228,993,242),(306,983,242),(350,966,242)]
    back=[(0,987,-78),(130,984,-78),(223,975,-78),(304,964,-78),(354,949,-78)]
    strip('roof',screen[-1],crown,UP)
    strip('roof',crown,back,UP)
    m.frame=[s[-1] for s in screen]+[crown[-1],back[-1],
             (452,867,-83),(515,776,-87),(544,716,-90),(555,676,330)]
    # Inset by equal visual margins in side elevation. The transverse
    # offsets keep a curved pane instead of a flat cutout.
    m.window=[(532,662,655),(479,762,581),(422,875,455),(358,928,373),
              (361,943,232),(369,928,-36),(448,863,-42),
              (503,785,-45),(520,742,-44),(538,705,330)]
    strip('frame',closed(m.frame),closed(m.window),SIDE)
    w=m.window
    strip('glass',[w[0],w[9],w[8]],[w[1],(473,799,268),w[7]],SIDE)
    strip('glass',[w[1],(473,799,268),w[7]],[w[2],(411,890,253),w[6]],SIDE)
    strip('glass',[w[2],(411,890,253),w[6]],w[3:6],SIDE)
    face('paint',[screen[0][-1],seal[-1],shoulders[1][3],m.frame[-1]],UP)
    face('paint',[m.frame[-1],shoulders[1][3],shoulders[2][3],m.frame[-2]],UP)

    # The long fairing tapers towards the rear deck in both plan and profile.
    shoulder=[back[0],back[2],back[4],m.frame[6],m.frame[8]]
    stations=[shoulder,
              [(0,956,-355),(210,943,-355),(343,899,-355),(433,814,-355),(516,699,-355)],
              [(0,873,-922),(172,863,-922),(295,822,-922),(366,767,-922),(414,707,-922)],
              [(0,797,-1394),(114,790,-1394),(189,772,-1394),(218,747,-1394),(232,720,-1394)],
              [(0,734,-1760)]*5]
    for row,nextrow in zip(stations,stations[1:]):
        strip('paint',row,nextrow,UP)
    for i,p in [(0,back[1]),(1,back[3]),(3,m.frame[7])]:
        face('paint',[shoulder[i],p,shoulder[i+1]],BACK)
    waist=[s[3] for s in shoulders]
    end=[s[-1] for s in stations]
    face('paint',[end[0],waist[2],waist[3],end[1]],UP)
    face('paint',[end[1],waist[3],waist[4],waist[5],end[2]],UP)
    for i,(a,b) in enumerate(zip(rear[3],rear[3][1:])):
        s,t=(end[2],end[3]) if i<4 else (end[3],end[4])
        face('paint',[mix(s,t,i%4/4),a,b,mix(s,t,(i%4+1)/4)],UP)
    face('paint',[end[-1],rear[3][-1],(535,730,-1820),(0,735,-1820)],UP)


def tail(m,rear):
    face,strip=m.face,m.strip
    # Rear wings end just behind the tyres. The centre is open to the
    # transaxle, suspension braces and the two underfloor tunnels.
    end=[(992,497,-1820),(950,624,-1820),(786,728,-1820),(535,730,-1820)]
    strip('paint',[rail[-1] for rail in rear],end,UP)
    edge=[(992,380,-1740),rear[0][-1],end[0],(992,300,-1820),(992,298,-1740)]
    face('paint',edge,SIDE)
    face('paint',[*end,(535,302,-1820),edge[3]],BACK)
    face('trim',[edge[3],edge[4],(505,298,-1740),(535,302,-1820)],DOWN)
    face('paint',[(0,735,-1820),end[-1],(535,592,-1820),(0,592,-1820)],BACK)
    face('trim',[(0,592,-1820),(535,592,-1820),(505,562,-1650),(0,562,-1650)],DOWN)
    face('grille',[(0,565,-1650),(507,565,-1650),(507,98,-1650),(0,98,-1650)],BACK)
    face('trim',[(505,565,-1650),(535,592,-1820),(535,302,-1820),(505,260,-1650)],IN)
    # Carbon diffuser, raised roof and a dropped keel in the centre.
    throat=[(0,76,-922),(130,76,-922),(204,76,-922),(505,76,-922)]
    outlet=[(0,126,-1978),(93,126,-1978),(190,315,-1978),(546,315,-1978)]
    strip('trim',throat,outlet,DOWN)
    strip('trim',outlet,[(x,y+32,z) for x,y,z in outlet],BACK)
    face('trim',[throat[-1],outlet[-1],(546,55,-1978),(505,55,-922)],SIDE)
    face('trim',[(0,126,-1978),(93,126,-1978),(190,315,-1978),(230,382,-1700),(0,509,-1700)],(0,1,-1))
    face('trim',[(0,76,-922),(505,76,-922),(505,55,-922),(0,55,-922)],FRONT)
    # Compact horizontal lamps are low and inboard of the rear haunches.
    def lamp(mat,cx,cy,w,h,z):
        face(mat,[(cx-w,cy-h,z),(cx+w,cy-h,z),(cx+w,cy+h,z),(cx-w,cy+h,z)],BACK)
    lamp('trim',352,433,101,87,-1823)
    lamp('tail',343,395,74,26,-1834)
    lamp('indicator',391,470,34,29,-1833)
    # Trailing edge, carbon frame and the cross-braced central wing support.
    for start,stop,r in [
        ((82,184,-1900),(130,368,-2079),19),
        ((411,549,-1777),(130,368,-2079),14),
        ((84,579,-1805),(130,368,-2079),15),
        ((130,368,-2079),(134,709,-2060),18),
        ((130,368,-2079),(139,792,-2336),15),
        ((134,709,-2060),(139,792,-2336),16),
        ((-116,398,-2072),(131,694,-2060),10),
    ]:
        m.beam(start,stop,r)
    # Fixed, full-width airfoil with swept end plates.
    profile=[(789,-1935),(754,-1931),(721,-2040),(750,-2220),
             (860,-2464),(883,-2464),(806,-2194),(787,-2050)]
    blade=lambda x:[(x,y,z) for y,z in profile]
    for i,(a,b) in enumerate(zip(closed(blade(0)),closed(blade(0))[1:])):
        face('paint',[a,b,(986,*b[1:]),(986,*a[1:])],
             FRONT if i==0 else DOWN if i<4 else BACK if i==4 else UP)
    plate=[(724,-1928),(795,-1928),(875,-2210),(880,-2453),(859,-2480),
           (652,-2490),(626,-2464),(626,-2287)]
    outer=[(997,y,z) for y,z in plate]
    inner=[(983,y,z) for y,z in plate]
    face('paint',outer,SIDE)
    face('paint',inner,IN)
    for a,b,c,d in zip(outer,closed(outer)[1:],inner,closed(inner)[1:]):
        face('paint',[a,b,d,c],delta(mix(a,b,.5),(990,755,-2240)))


def details(m):
    face,strip=m.face,m.strip
    # Raised stalks and aerodynamic mirror pods, aligned with the forward tyre.
    m.beam((707,720,1260),(759,852,1255),21,'housing')
    pod=[(674,841,1202),(835,841,1202),(857,878,1202),
         (838,924,1202),(691,924,1202),(663,893,1202)]
    face('mirror',pod,BACK)
    nose=(755,878,1368)
    belt=[(x,y,1280) for x,y,_ in pod]
    for a,b,c,d in zip(pod,closed(pod)[1:],belt,closed(belt)[1:]):
        normal=delta(mix(a,b,.5),(754,880,1202))
        face('housing',[a,b,d,c],normal)
        face('housing',[c,d,nose],(*normal[:2],70))
    # Brake vents in both front wheel housings. They sit on the actual crown.
    for z,y,d in [(1280,735,0),(1226,732,-1),(1172,727,-4),(1118,716,-7),(1064,705,-7)]:
        face('grille',[(774,y+2,z),(922,y-5,z),(922,y-5+d,z-26),(774,y+2+d,z-26)],UP)
    # Twin induction scoops on the rear deck, plus the fender exits.
    lip=[(368,768,-1029),(379,844,-1029),(424,879,-1029),(471,855,-1029),(493,719,-1029)]
    face('grille',lip,FRONT)
    for a,b in zip(lip,lip[1:]):
        face('trim',[a,b,(454,726,-1318)],delta(mix(a,b,.5),(422,733,-1000)))
    for z,y,y2 in [(-960,737,750),(-1046,761,775)]:
        face('grille',[(770,y+4,z),(943,y-2,z),(943,y2-2,z-46),(770,y2+4,z-46)],UP)
    # The centre wiper follows the curved screen.
    path=[(0,557,1297),(0,744,984),(0,903,661),(0,956,544)]
    strip('trim',[(-12,y,z) for _,y,z in path],[(12,y,z) for _,y,z in path],UP,False)


def build():
    m=Body()
    front=fenders(m,FRONT_ARCH,True)
    rear=fenders(m,REAR_ARCH,False)
    hood=nose(m,front)
    shoulders=pods(m,front,rear)
    canopy(m,hood,front,rear,shoulders)
    tail(m,rear)
    details(m)
    return m


if __name__ == '__main__':
    import sys
    build().export(sys.argv[1])
