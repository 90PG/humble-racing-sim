"""2011 and 2017 Swift Sport exterior. One independent closed body per set of sections."""
from math import cos, sin, pi
import json

from body import ROOT, INNER, Shell, mix, shift, reflect, lens, handle, surround, octagon, exhaust
from sport_sections import zc32s, zc33s


class Sport(Shell):
    def __init__(self, code):
        self.sport, self.turbo, self.code = True, code == 'ZC33S', code
        self.folder = ROOT / ('Suzuki-Swift-' + code)
        self.calibration = json.loads((self.folder/'docs/calibration.json').read_text())
        length, width, self.height, wb, fh = self.calibration['size']
        self.axle, self.width = wb//2, width/2
        self.nose, self.tail = self.axle+fh, self.axle+fh-length
        self.sill = 181 if self.turbo else 175
        self.radius = 425 if self.turbo else 406
        self.section = zc33s() if self.turbo else zc32s()
        self.vehicle = json.loads((self.folder/'vehicle.json').read_text())
        self.spec = self.vehicle['spec']
        self.tips = self.vehicle['exhaust']['tips']
        self.vertices, self.faces, self.groups = {}, [], []

    def build(self):
        cabin(self, self.section)
        front, rear = sides(self, self.section)
        bonnet(self, self.section)
        front_bumper(self, self.section, front)
        rear_bumper(self, rear, hatch(self, self.section))
        mirrors(self, self.section)
        spoiler(self, self.section)
        details(self)
        self.check()


def cabin(m, s):
    """The black A-pillar and the ZC33S concealed pull are outside the glass."""
    b, mid, top, rim = s.base, s.mid, s.top, s.brow
    m.rows('glass',s.cowl,s.screen,s.header)
    m.rows('glass',s.rear_header,s.rear_mid,s.rear_base)
    m.strip('trim',[s.cowl[-1],s.screen[-1],s.header[-1]],[b[0],mid[0],top[0]])
    m.rows('glass',b[:5],mid[:5],top[:5])
    m.strip('frame',top[:5],rim[:5])
    m.side_glass = [b[0],mid[0],*top,mid[-1],*reversed(b[1:])]
    m.roofline = [b[0],mid[0],top[0],*rim]
    p,q,r = s.pillar
    if m.turbo:
        # A slim bridge links the rear door garnish to the backlight. Weld a
        # folded, vertical door pull into the front half of the black panel.
        u = (689,1122,-981)
        v = (640,1230,-1057)
        w = (628,1252,-1112)
        k = (610,1339,-1080)
        m.face('frame',rim[4],rim[5],k,top[-1])
        m.face('frame',k,rim[5],p)
        m.face('trim',mid[-1],v,u,b[-1])
        m.face('trim',k,p,q,w)
        m.face('trim',k,w,v)
        a,d = (672,1197,-996),(627,1312,-1014)
        e,f = shift(a,16,0,15),shift(d,16,0,15)
        # Taper into both ends of a short projecting lip.
        m.face('trim',mid[-1],a,d,top[-1])
        m.face('trim',v,a,mid[-1])
        m.face('trim',v,a,e)
        m.face('trim',v,e,f,k)
        m.face('trim',k,f,d)
        m.face('trim',k,d,top[-1])
        m.face('grille',a,e,f,d)
        m.face('paint',b[-1],u,s.quarter)
        m.face('paint',s.quarter,u,v,w)
        m.face('paint',s.quarter,w,q,r)
        m.roofline.extend([p,k,top[-1],mid[-1],*reversed(b[1:])])
    else:
        for row in [b,top]:
            m.face('glass',mid[4],row[4],row[5])
            m.face('glass',mid[4],row[5],row[6],mid[-1])
        # Both rows terminate at the same rounded rear edge.
        m.face('frame',rim[4],top[4],top[5],rim[-1])
        m.face('frame',rim[-1],top[5],top[6],p)
        m.face('frame',top[-1],mid[-1],q,p)
        m.face('frame',mid[-1],b[-1],s.quarter,q)
        m.face('frame',b[4],b[5],b[6],s.quarter)
        m.face('frame',s.quarter,q,r)
        m.roofline.extend([p,q,r,s.quarter,*reversed(b[1:5])])

    rows = []
    for (z,y,drop),edge in zip(s.crown,rim,strict=True):
        rows.append([(0,y,z),(410,y-drop,.62*z+.38*edge[2]),edge])
    m.rows('roof',*rows)
    for edge,row in [(s.header,rows[0]),(s.rear_header,rows[-1])]:
        m.face('roof',*edge[:2],row[1],row[0])
        m.face('roof',edge[1],edge[2],row[1])
        m.face('roof',edge[2],edge[3],row[2],row[1])
    m.face('roof',s.header[-1],top[0],rim[0])
    m.face('roof',rim[-1],p,s.rear_header[-1])
    m.face('trim' if m.turbo else 'roof',p,q,s.rear_mid[-1],s.rear_header[-1])
    m.face('roof',q,r,s.rear_base[-1],s.rear_mid[-1])
    m.roof_end = rows[-1]


def arch(m, sign):
    """Two concentric cut lines roll into the front and rear bumper returns."""
    center = 323 if m.turbo else 315
    lip, flare = [], []
    outer = m.width-(41 if sign==1 else 34)
    for i in range(13):
        c,h = cos(pi*i/12),sin(pi*i/12)
        t = max(0,-c-.45)/.55
        # The early shell narrows sooner on either side of each arch crown.
        tuck = 6*(1-h)+(0 if m.turbo else 16*abs(c)*h)
        lip.append((m.width-tuck-t*(17 if sign==1 else 8),
                    round(center+361*h,2),round(sign*(m.axle-361*c),2)))
        x = m.width-23+7*h
        flare.append((x+(outer-x)*t,round(center+m.radius*h,2),round(sign*(m.axle-m.radius*c),2)))
    # Both bumpers curl up ahead of the wheel. At the rear the lower
    # diffuser sits well above the sill and tucks in towards the centre.
    bumper_h = (209 if m.turbo else 189) if sign>0 else (257 if m.turbo else 237)
    foot = (outer-(31 if sign>0 else 53),bumper_h,flare[-1][2])
    lip = [(m.width-29,m.sill,lip[0][2]),*lip,(outer-(16 if sign>0 else 30),bumper_h,lip[-1][2])]
    left, right = lip[0][2],lip[-1][2]
    box = [(INNER,m.sill,left),(INNER,715,left),(INNER,715,right),(INNER,m.sill,right)]
    # Side wall and dark return. Leave the full steering envelope clear at -40 mm.
    m.face('trim',*box)
    m.face('trim',lip[0],box[0],box[1])
    m.face('trim',lip[-1],box[3],box[2])
    for i in range(7):
        m.face('trim',box[1],lip[i],lip[i+1])
        m.face('trim',box[2],lip[-1-i],lip[-2-i])
    m.face('trim',box[1],lip[7],box[2])
    m.strip('paint',lip[1:-1],flare)
    m.face('trim' if m.turbo else 'paint',lip[-1],lip[-2],flare[-1],foot)
    z = flare[0][2]
    x = m.width-23
    skirt = [(x-13,m.sill,z),(x+5,221,z),(x+9,270 if m.turbo else 258,z),
             (x,285 if m.turbo else 276,z),flare[0]]
    m.face('trim' if m.turbo else 'paint',lip[0],*skirt[:3])
    m.face('paint',lip[0],skirt[2],lip[1])
    m.face('paint',lip[1],skirt[2],skirt[3])
    m.face('paint',lip[1],skirt[3],skirt[4])
    centre = (0,bumper_h,foot[2])
    m.face('trim',lip[0],skirt[0],box[0])
    m.face('trim',lip[-1],foot,centre,box[-1])
    m.face('trim',centre,box[0],box[-1])
    m.face('trim',centre,box[0],reflect(box[0]),sides=(1,))
    return flare, [foot,flare[-1]], skirt, box[0]


def quarter(m, arch, line, post, front):
    """Land the shoulder on the lip at stations on each side of the wheel summit."""
    a = arch[0]
    # One continuous lower door panel between the sill and the shoulder.
    door = [a,(a[0]+4,567,a[2]),(a[0]+2,759,a[2])]
    m.face('paint',door[1],*arch[:2])
    m.face('paint',door[1],*arch[1:3])
    m.face('paint',door[1],*arch[2:4],door[2])
    m.face('paint',door[2],*arch[3:5],line[1])
    if front:
        m.face('paint',door[2],line[0],line[1])
    m.face('paint',line[1],*arch[4:6],line[2])
    m.face('paint',line[2],*arch[5:7])
    m.face('paint',line[2],*arch[6:8],line[3])
    m.face('paint',line[3],*arch[7:9],line[4])
    m.face('paint',line[4],*arch[8:10],line[5])
    m.face('paint',line[5],*arch[9:11],post[-2])
    for p,q in zip(post[3:-2],post[4:-1]):
        m.face('paint',p,q,arch[10])
    m.face('paint',post[3],*arch[10:12],post[2])
    m.face('paint',post[2],*arch[11:])
    return door


def sides(m, s):
    f, fp, fs, a = arch(m,1)
    r, rp, rs, b = arch(m,-1)
    m.face('trim',a,b,reflect(b),reflect(a),sides=(1,))
    m.face('trim',a,b,rs[0],fs[0])
    m.strip('trim' if m.turbo else 'paint',fs[:3],rs[:3])
    m.strip('paint',fs[2:],rs[2:])
    face,back,glass = s.front,s.rear,s.base
    fp.extend([*s.fpost,face[-1]])
    rp.extend([*s.rpost,back[-1]])
    fd = quarter(m,f,face,fp,True)
    rd = quarter(m,r,back,rp,False)
    m.strip('paint',fd,rd)
    m.face('paint',fd[-1],rd[-1],face[0])
    handle(m,face[0],back[0],glass[2],rd[-1],51,-166)
    if m.turbo:
        m.face('paint',rd[-1],back[0],back[1])
        m.face('paint',back[0],back[1],glass[4])
    else:
        handle(m,back[0],back[1],glass[4],rd[-1],-861,-1071)
    # Seat the inboard ends of the mirror stalks just under the sill.
    u,v,w = face[0],glass[0],glass[1]
    t = .147 if m.turbo else .253
    root = [mix(mix(v,w,i),u,j) for i,j in [(t,.26),(t-.06,.02),(t+.065,.02)]]
    m.band('paint',[u,v,w],root)
    m.mirror_root = root
    m.face('paint',u,w,glass[2])
    m.face('paint',back[0],glass[2],glass[3])
    m.face('paint',back[0],glass[3],glass[4])
    m.face('paint',back[1],glass[4],s.quarter,back[2])
    m.face('paint',back[2],s.quarter,s.tail[-1][-1],back[3])
    m.face('paint',s.quarter,s.pillar[-1],s.tail[-1][-2],s.tail[-1][-1])
    m.face('paint',v,s.cowl[-1],face[1],u)
    return fp,rp


def bonnet(m, s):
    """The ZC32S has a long upswept point. The ZC33S cuts back over the grille."""
    f,h,l = s.front,s.hood,s.head
    lens(m,'head',l)
    m.rows('paint',*h)
    m.strip('paint',h[-1],s.cowl[:3])
    # Both inner edges terminate at the shut line running over the nose.
    m.face('paint',h[0][-1],h[1][-1],l[1][0],l[0][0])
    m.face('paint',h[1][-1],h[2][-1],l[2][0],l[1][0])
    m.face('paint',h[2][-1],h[3][-1],l[3][0],l[2][0])
    m.face('paint',h[3][-1],l[4][0],l[3][0])
    m.face('paint',h[3][-1],l[4][1],l[4][0])
    m.face('paint',h[3][-1],h[4][-1],l[4][2],l[4][1])
    e = s.hood_edge
    m.face('paint',h[4][-1],e,l[4][-1],l[4][2])
    m.face('paint',h[4][-1],s.cowl[2],s.cowl[3],e)
    m.face('paint',e,s.cowl[3],f[1],f[2])
    m.face('paint',e,f[2],f[3],l[4][-1])
    m.face('paint',l[4][-1],f[3],l[3][-1])
    m.face('paint',l[3][-1],f[3],f[4],l[2][-1])
    m.face('paint',l[2][-1],f[4],f[5],l[1][-1])
    m.face('paint',l[1][-1],f[5],l[0][-1])


def hatch(m,s):
    t,b = s.tail,s.rear
    lens(m,'tail',t)
    m.strip('paint',[row[-1] for row in t],[b[5],b[4],b[3],b[3]])
    m.face('paint',t[-1][0],t[-1][1],s.pillar[-1],s.rear_base[-1])
    m.face('paint',t[-1][1],t[-1][2],s.pillar[-1])
    rows = [[(0,y,z),(350,y,edge),tail[0]] for (y,z,edge),tail in zip(s.gate,t,strict=True)]
    m.rows('paint',*rows)
    m.strip('paint',rows[-1],s.rear_base[:3])
    m.face('paint',t[-1][0],s.rear_base[2],s.rear_base[-1])
    return [*rows[0],*t[0][1:],b[-1]]


def grille(m, rim):
    """Return the edges into the nose, with the plate bar between the two openings."""
    lo,mid,hi,top = rim
    depth = 41 if m.turbo else 34
    inside = []
    for row,dy in zip(rim,[10,1,-1,-10]):
        inside.append([shift(p,-p[0]*.026,dy,-depth) for p in row])
    a,b,c,d = inside
    for row in [b,c]:
        row[1] = (165,row[0][1],row[0][2]-6)
    m.strip('trim',lo,a)
    m.strip('trim',top,d)
    m.strip('trim',[r[-1] for r in rim],[r[-1] for r in inside])
    m.strip('grille',a,b)
    m.strip('grille',c,d)
    # A high, satin crossbar on the ZC32S. On the ZC33S it is black.
    m.strip('trim' if m.turbo else 'metal',b[1:],c[1:])
    y = 481 if m.turbo else 502
    plate = [(0,y-81,2048),(166,y-81,2048),(166,y+81,2030),(0,y+81,2030)]
    m.strip('trim',plate,[b[0],b[1],c[1],c[0]])
    m.face('grille',*plate)


def fog_pod(m, edge):
    a,l,b,c,t,d = edge
    x,y = (679,394) if m.turbo else (638,385)
    # Centre the circular lamp on the local swept plane of the duct.
    def z_at(x,y):
        p,q = [mix(u,v,(y-u[1])/(v[1]-u[1])) for u,v in [(a,d),(b,c)]]
        return mix(p,q,(x-p[0])/(q[0]-p[0]))[2]
    lamp = octagon(x,y,46,lambda u,v:z_at(x,y)-13-.65*u)
    pocket = [shift(p,(x-p[0])*.11,(y-p[1])*.10,-28) for p in [a,b,c,d]]
    # The front of the pod follows the two bends in the bumper. The inset
    # terminates on a simpler trapezoid behind the lamp.
    m.face('trim',a,l,pocket[0])
    m.face('trim',l,b,pocket[1],pocket[0])
    m.face('trim',b,c,pocket[2],pocket[1])
    m.face('trim',c,t,pocket[2])
    m.face('trim',t,d,pocket[3],pocket[2])
    m.face('trim',d,a,pocket[0],pocket[3])
    surround(m,'grille',pocket,lamp)
    m.face('fog',*lamp)
    if not m.turbo:
        for i in [-1,0,1]:
            p = mix(a,d,.35+i*.28)
            q = (587,y+i*41,z_at(587,y+i*41))
            # These three vanes sweep upwards and stop at the inner rim.
            m.face('grilleSide',shift(p,6,-7,2),shift(q,0,-7,-3),shift(q,0,7,-3),shift(p,6,7,2))


def front_bumper(m, s, post):
    z = m.nose
    top = s.hood[0]
    if m.turbo:
        hi = [(0,546,2042),(285,546,2037),(461,549,1997)]
        mid = [(0,418,2038),(299,421,2034),(487,447,2004)]
        lo = [(0,310,2030),(291,309,2020),(402,320,1991)]
        belt = [hi[-1],(566,475,1951),(677,522,1871),(776,536,1770),post[3]]
        low = [lo[-1],(522,301,1966),(654,300,1881),(757,326,1797),post[1]]
        rim = [(0,252,2041),(280,251,2037),(410,257,2018),(511,238,2011),
               (651,241,1921),(795,254,1786),post[0]]
        bottom = [(0,201,2035),(268,202,2029),(419,205,2011),(517,198,2005),
                  (654,198,1913),(795,198,1776),post[0]]
    else:
        hi = [(0,580,2011),(313,580,1994),(398,580,1967)]
        mid = [(0,429,2026),(272,429,2016),(342,429,2004)]
        lo = [(0,302,2028),(215,302,2023),(287,302,2014)]
        belt = [hi[-1],(420,438,1968),(633,503,1831),(746,493,1701),post[3]]
        low = [lo[-1],(395,300,1984),(579,302,1876),(700,320,1757),post[1]]
        rim = [(0,260,z),(247,259,2053),(316,252,2041),(390,235,2013),
               (601,237,1878),(729,246,1738),post[0]]
        bottom = [(0,204,2025),(228,204,2014),(331,198,1997),(402,194,1975),
                  (602,191,1840),(729,186,1712),post[0]]
    grille(m,[lo,mid,hi,top])
    head = [*s.head[0],post[-1]]
    m.face('paint',top[-1],hi[-1],head[0])
    m.strip('paint',belt,head)
    m.face('paint',belt[0],mid[-1],belt[1])
    m.face('paint',mid[-1],low[0],low[1])
    m.face('paint',mid[-1],low[1],belt[1])
    # The duct occupies two whole stations of the lower valance. Its border
    # shares its vertices with the surrounding paint, including the midpoint.
    fog_pod(m,[*low[1:4],*belt[3:0:-1]])
    m.face('paint',low[3],post[1],post[2])
    m.face('paint',low[3],post[2],post[3],belt[3])
    m.strip('paint',[*lo,*low[1:]],rim)
    m.strip('trim' if m.turbo else 'paint',rim,bottom)
    m.face('trim',(0,post[0][1],post[0][2]),*bottom)


def plate_pocket(m, tag, edge, y, height, z):
    # Press a tapered pocket into the panel, then fit the number plate inside.
    pocket = [(0,y,z),(208,y,z),(185,y+height,z+12),(0,y+height,z+12)]
    m.strip(tag,edge,pocket)
    m.face(tag,*pocket)
    a,b = (165,y+(height-165)*.5,z-6),(165,y+(height+165)*.5,z+3)
    m.face('accent',reflect(a),a,b,reflect(b),sides=(1,))


def rear_bumper(m, post, top):
    end = m.tail
    if m.turbo:
        # The ZC33S tailgate extends well below the lamp. The plate, twin pipes
        # and centre fog light are carried in a single dark lower valance.
        shut = [(0,670,-1776),(350,670,-1761),(529,682,-1718),(622,689,-1686),
                (738,696,-1656),(782,701,-1633),post[5]]
        high = [(0,623,end),(357,623,end+5),(534,625,-1810),(654,625,-1780),
                (740,623,-1737),(790,619,-1705),post[4]]
        belt = [(0,581,-1831),(338,581,-1826),(482,549,-1817),(660,549,-1782),
                (751,552,-1738),(791,553,-1694),post[3]]
        rim = [(0,541,-1816),(325,541,-1811),(449,519,-1802),(631,519,-1772),
               (705,518,-1742),(776,512,-1694),post[2]]
        # The ends of the bumper and the pipes sit at different depths.
        ledge = [(0,354,-1799),(375,354,-1790),(439,462,-1782),(622,465,-1752),
                 (696,459,-1725),(778,441,-1693),post[1]]
        lower = [(0,255,-1766),(378,255,-1759),(430,251,-1755),(631,252,-1729),
                 (733,275,-1702),(760,259,-1682),post[0]]
        m.rows('paint',top,shut,high,belt)
        m.strip('trim',belt[:2],rim[:2])
        m.strip('paint',belt[1:],rim[1:])
        plate_pocket(m,'trim',[ledge[0],ledge[1],rim[1],rim[0]],357,174,-1758)
        m.strip('trim',rim[1:4],ledge[1:4])
        m.strip('trim',rim[3:5],ledge[3:5])
        m.strip('paint',rim[4:],ledge[4:])
        a,b = (79,275,-1778),(105,341,-1800)
        # Weld the reflector into the diffuser, keeping it separate from stop lamps.
        m.face('red',reflect(a),a,b,reflect(b),sides=(1,))
        m.face('grille',lower[0],lower[1],a)
        m.face('grille',lower[1],ledge[1],b,a)
        m.face('grille',ledge[1],ledge[0],b)
        m.face('grille',lower[0],a,reflect(a),sides=(1,))
        m.face('grille',ledge[0],b,reflect(b),sides=(1,))
        m.face('trim',ledge[1],ledge[2],lower[2],lower[1])
        m.strip('trim',lower[3:],ledge[3:])
    else:
        shut = [(0,727,-1774),(366,727,-1769),(477,727,-1757),(608,734,-1730),
                (716,738,-1690),(777,738,-1648),post[5]]
        inner, outer = (354,626,-1787),(775,625,-1671)
        belt = [(0,510,end),(338,510,end+4),(489,510,-1798),(637,510,-1772),
                (715,513,-1729),(779,516,-1689),post[3]]
        ledge = [(0,353,-1810),(159,353,-1807),(267,433,-1795),(550,433,-1767),
                 (609,413,-1752),(764,395,-1700),post[1]]
        lower = [(0,245,-1764),(155,245,-1761),(266,243,-1755),(565,243,-1731),
                 (615,245,-1724),(728,233,-1688),post[0]]
        m.strip('paint',top,shut)
        # Keep the pocket and corner returns, span the broad bumper in one strip.
        m.face('paint',inner,shut[1],shut[2])
        m.face('paint',inner,shut[2],belt[2],belt[1])
        m.strip('paint',shut[2:5],belt[2:5])
        m.face('paint',shut[4],shut[5],outer,belt[4])
        m.face('paint',belt[4],outer,belt[5])
        m.rows('paint',shut[5:],[outer,post[4]],belt[5:])
        pocket = [(0,532,-1741),(214,532,-1741),(188,710,-1724),(0,710,-1724)]
        m.face('paint',belt[0],belt[1],pocket[1],pocket[0])
        m.face('paint',belt[1],inner,pocket[1])
        m.face('paint',inner,shut[1],pocket[2],pocket[1])
        m.face('paint',shut[1],shut[0],pocket[3],pocket[2])
        m.face('paint',*pocket)
        a,b = (165,538,-1748),(165,703,-1731)
        m.face('accent',reflect(a),a,b,reflect(b),sides=(1,))
        m.strip('paint',belt[:-1],ledge[:-1])
        m.face('paint',belt[-2],post[3],post[2],ledge[-2])
        m.face('paint',ledge[-2],post[2],post[1])
        m.strip('trim',lower[:3],ledge[:3])
        m.strip('trim',lower[3:5],ledge[3:5])
        m.strip('paint',lower[4:],ledge[4:])
    aperture = [lower[2],lower[3],ledge[3],ledge[2]]
    for tip in m.tips:
        exhaust(m,aperture,tip)
    m.face('trim',(0,post[0][1],post[0][2]),*lower)


def mirrors(m, s):
    back,cap = s.mirror,s.cap
    m.face('mirror',*back)
    m.strip('housing',back,cap)
    for p,q in zip(cap,cap[1:]+cap[:1]):
        m.face('housing',p,q,s.mirror_tip)
    a,b,c = m.mirror_root
    m.face('trim',a,cap[0],back[0])
    m.face('trim',a,b,cap[-1],cap[0])
    m.face('trim',b,c,back[-1],cap[-1])
    m.face('trim',c,a,back[0],back[-1])


def spoiler(m, s):
    # The detachable blade arches clear of the rear window. End plates follow
    # the full path of the painted roof seam, including its inboard kink.
    rows = [[shift(p,dy=.3),*profile,shift(q,dy=.3)] for p,q,profile in
            zip(m.roof_end,[s.rear_header[i] for i in (0,1,3)],s.wing)]
    a,b,c = rows
    m.band('wing',a[:4],b[:4])
    m.strip('wing',b[:4],c[:4])
    mid = shift(s.rear_header[2],dy=.3)
    m.face('wing',b[3],c[3],c[4],mid)
    m.face('wing',b[3],mid,b[0])
    m.face('wing',b[0],mid,c[4],c[0])
    m.face('wing',*c)


def badge(m, front):
    """Two slanted strokes, centred on either the intake or the hatch."""
    if front:
        w,y,z,k = (60,612,2015,5) if m.turbo else (53,650,1962,-20)
    else:
        w,y,z,k = (43,927,-1777,14) if m.turbo else (39,968,-1740,13)
    def point(a,b):
        return ((1 if front else -1)*a*w,y+b*w*.87,z+b*k)
    path = [(-.93,.36),(.08,1),(.97,.32),(.47,.14),(-.32,.57)]
    a,b,c,d,e = [point(*p) for p in path]
    f,g,h,i,j = [point(-x,-y) for x,y in path]
    for tri in [(a,b,e),(b,c,d),(b,d,e),(a,e,f),(f,g,j),(g,h,i),(g,i,j),(f,j,a)]:
        m.face('chrome',*tri,sides=(1,))


def details(m):
    badge(m,True)
    badge(m,False)
    # Above the rear glass, below the removable spoiler.
    if m.turbo:
        a,b = (105,1362,-1350),(101,1380,-1318)
        y,z = 1113,-1619
    else:
        a,b = (118,1382,-1372),(114,1406,-1346)
        y,z = 1102,-1603
    m.face('stop',reflect(a),a,b,reflect(b),sides=(1,))
    m.face('accent',(-40,y,z),(282,y+6,z+20),(282,y+23,z+36),(-40,y+21,z+15),sides=(1,))
    # Roof aerial starts at the last raised station of the crown.
    z,y,_ = m.section.crown[-2]
    a,b,c,d = (0,y,z),(-12,y,z-29),(12,y,z-29),(0,y+(111 if m.turbo else 146),z-139)
    for tri in [(a,b,c),(a,b,d),(b,c,d),(a,c,d)]:
        m.face('trim',*tri,sides=(1,))
