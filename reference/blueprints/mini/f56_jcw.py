"""F56 Works. Three-port chin, brake ducts, rear air outlets and diffuser.
The bonnet, front lamp sockets and hatch stay on the F56 hard points.
Dimensions in mm. See MINI-F56-JCW/source-jcw-hatch.pdf p.26.
"""


def mirror(p):
    return (-p[0],*p[1:])


def frame(pair,tag,rim,recess):
    """Return a full perimeter to the inset surface, keeping each shared edge."""
    assert len(rim)==len(recess)
    for i,a in enumerate(rim):
        pair(tag,rim[i-1],a,recess[i],recess[i-1])


def skirts(faces,pair,p):
    # Replace the long rocker panel, leaving the liners and floor intact.
    def rocker(tag,tri):
        return (tag=='trim' and all(abs(x)>.8 and y<.26 for x,y,z in tri)
                and min(q[2] for q in tri)<-.8 and max(q[2] for q in tri)>.8)
    old = [(tag,tri) for tag,tri in faces if rocker(tag,tri)]
    assert len(old)==4
    faces[:] = [(tag,tri) for tag,tri in faces if not rocker(tag,tri)]
    a,b,c,d = sorted({q for _,tri in old for q in tri if q[0]>0},
                     key=lambda q:q[2],reverse=True)
    front,rear = p(834,205,-755),p(834,205,755)
    pair('paint',a,front,b)
    pair('paint',b,front,rear,c)
    pair('paint',c,rear,d)
    pair('trim',a,d,rear,front)


def apron(face,pair,strip,p,edge,rim,turn,ankle,foot,bumper,cheek):
    def panel(*pts):
        pair('paint',*pts)
    # The painted beam stops at the lip of the lower opening. Two thin
    # oblique struts divide the aperture and join it to the lower blade.
    brow = [p(0,389,2011),p(276,389,1999),p(443,386,1970),p(490,367,1952)]
    inner = [p(296,389,1996),p(240,226,2000)]
    panel(edge[9],brow[0],brow[1],edge[8])
    panel(edge[8],brow[1],inner[0])
    panel(edge[8],inner[0],brow[2])
    panel(edge[8],brow[2],brow[3],edge[7])
    corner = p(507,310,1938)
    sill = [p(0,225,2014),p(212,227,2004),p(443,218,1972),p(488,245,1949)]
    upper = [p(0,367,1978),p(248,367,1969)]
    lower = [p(0,245,1970),p(188,245,1964)]
    strip(brow[:2],upper,'trim')
    strip(upper,lower,'trim')
    strip(lower,sill[:2],'trim')
    pair('trim',brow[1],upper[1],lower[1],sill[1])
    # Inset return either side of the splitter. The underside sweeps
    # out beyond the grille and reaches the 782 mm front overhang.
    panel(brow[1],sill[1],inner[1],inner[0])
    high = [p(312,363,1961),p(447,356,1936)]
    low = [p(259,251,1946),p(447,251,1917)]
    # The strut roots split the upper and lower rails at their ends.
    pair('trim',inner[0],high[0],high[1],brow[2])
    pair('trim',inner[0],inner[1],low[0],high[0])
    strip(high,low,'trim')
    pair('trim',low[0],inner[1],sill[2],low[1])
    pair('trim',brow[2],high[1],brow[3])
    pair('trim',brow[3],high[1],corner)
    pair('trim',corner,high[1],low[1])
    pair('trim',corner,low[1],sill[3])
    pair('trim',sill[3],low[1],sill[2])
    blade = [p(0,192,2029.5),p(219,192,2019.5),p(452,193,2001),p(524,204,1974)]
    strip(sill[:2],blade[:2])
    panel(sill[1],blade[1],inner[1])
    panel(inner[1],blade[1],blade[2],sill[2])
    strip(sill[2:],blade[2:])

    # Duct edge in the swept lamp-apron plane. The grille is set behind
    # the return at all six corners, including the outboard lower facet.
    mouth = [bumper(x,y) for x,y in [(605,492),(554,417),(587,302),
                                       (682,327),(732,370),(730,493)]]
    well = [bumper(x,y,-35) for x,y in [(621,466),(580,411),(604,331),
                                           (669,350),(703,381),(705,467)]]
    frame(pair,'paint',mouth,well)
    pair('trim',*well)
    a,b,c,d,e,f = mouth
    panel(rim[1],edge[4],edge[5],a)
    panel(rim[1],a,f,rim[2])
    panel(edge[5],edge[6],a)
    panel(edge[6],edge[7],b,a)
    panel(edge[7],brow[3],b)
    panel(brow[3],corner,b)
    panel(b,corner,c)
    panel(corner,sill[3],c)
    chin = [p(575,241,1927),p(695,249,1819)]
    panel(sill[3],blade[3],chin[0])
    panel(sill[3],chin[0],c)
    panel(c,chin[0],chin[1],d)
    panel(d,chin[1],e)
    side = p(772,429,1735)
    panel(rim[3],rim[2],side)
    panel(rim[2],f,side)
    panel(f,e,side)
    panel(e,chin[1],side)
    panel(turn,rim[3],side,ankle)
    panel(ankle,side,foot)
    # The Works lip rolls towards the arches well ahead of the fog
    # lamp apron on a Cooper S. Keep this break visible in plan too.
    outer = [p(646,203,1885),p(744,211,1798)]
    panel(chin[0],blade[3],outer[0],chin[1])
    panel(chin[1],outer[0],outer[1])
    panel(chin[1],outer[1],side)
    panel(side,outer[1],foot)
    blade.extend(outer)
    under = p(423,172,1815)
    face('trim',blade[0],mirror(under),under)
    for start,end in zip(blade,blade[1:]):
        pair('trim',start,under,end)
    pair('trim',blade[-1],under,foot)
    face('trim',under,mirror(under),mirror(foot),foot)


def valance(face,pair,band,p,crown,heel,foot,liner,floor):
    def panel(*pts):
        pair('paint',*pts)
    # The hatch ends above a full-width bumper. Separate outer ducts
    # wrap below the tail lamps; neither is part of the centre diffuser.
    belt = [p(0,410,1838),p(404,410,1821),p(505,428,1803)]
    band('paint',crown[:3],belt)
    mouth = [p(522,488,1800),p(710,489,1724),p(697,358,1720),
             p(648,316,1744),p(563,297,1779),p(510,380,1796)]
    well = [p(x,y,1742-.41*(x-572)) for x,y in [
        (545,462),(680,462),(667,376),(636,344),(581,329),(539,387)]]
    a,b,c,d,e,f = mouth
    panel(belt[2],crown[2],a)
    panel(a,crown[2],crown[3])
    panel(a,crown[3],crown[4],b)
    panel(b,crown[4],crown[5])
    panel(crown[5],crown[6],heel)
    panel(b,crown[5],heel)
    panel(b,heel,c)
    frame(pair,'paint',mouth,well)
    pair('trim',*well)

    # The cut jig uses (±56,288) and a fold on y = 232 + |x|. All
    # intersections with the pipe openings land on octagon vertices.
    throat = [p(0,362,1819),p(130,362,1819),p(184,226,1790),
              p(420,226,1768),p(487,290,1775),p(439,379,1801)]
    panel(belt[0],belt[1],throat[1],throat[0])
    panel(belt[1],throat[5],throat[1])
    panel(belt[1],belt[2],throat[5])
    panel(belt[2],a,f)
    panel(belt[2],f,throat[5])
    panel(throat[5],f,e,throat[4])
    panel(throat[4],e,throat[3])
    # Inlaid, unlit red reflectors. The surround and the lens belong
    # to one continuous mesh, with no overlapping face under the lens.
    pocket = [p(x,y,1768-.105*(x-290)+.21*(y-300)) for x,y in
              [(170,347),(416,348),(454,292),(409,248),(217,248)]]
    frame(pair,'trim',[throat[i] for i in (1,5,4,3,2)],pocket)
    reflector = [p(x,y,1775-.105*(x-290)+.21*(y-300)) for x,y in
                 [(265,332),(366,332),(399,303),(383,275),(293,275)]]
    frame(pair,'trim',pocket,reflector)
    pair('red',*reflector)
    edge = [p(0,232,1781),p(119,199,1769),p(181,205,1761),
            p(429,205,1739),p(589,225,1726),p(715,241,1680)]
    pair('trim',throat[0],throat[1],edge[0])
    pair('trim',edge[0],throat[1],edge[1])
    band('trim',throat[1:4],edge[1:4])
    panel(throat[3],e,edge[4],edge[3])
    panel(e,d,edge[5],edge[4])
    panel(d,c,edge[5])
    panel(c,heel,edge[5])
    panel(heel,foot,edge[5])
    pair('trim',edge[5],foot,liner)
    pair('trim',edge[4],edge[5],liner,floor)
    pair('trim',edge[3],edge[4],floor)
    under = p(0,170,1628)
    pair('trim',edge[2],edge[3],floor,under)
    pair('trim',edge[1],edge[2],under)
    pair('trim',edge[0],edge[1],under)
    face('trim',under,floor,mirror(floor))
