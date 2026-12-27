"""Three-door F56 body sections, including the Cooper S bumpers.

Coordinates are mm from the axle midpoint. Each end uses positive depth
outwards from that datum. The shared MINI jig supplies the cowl, wheel
openings, sill and liner junctions.
"""


def line_cut(a,b,plane):
    def error(v):
        return sum(n*(x-y) for n,x,y in zip(plane[0],v,plane[1]))
    r = error(a)/(error(a)-error(b))
    return tuple(x+r*(y-x) for x,y in zip(a,b))


def normal(a,b,c):
    u,v = [tuple(x-y for x,y in zip(q,a)) for q in (b,c)]
    return (u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])


def reshape(faces, profile, face):
    def retained(tag, tri):
        if tag == 'paint':
            return all(z >= -1.50 for x,y,z in tri)
        if tag == 'trim':
            return not (all(y < .25 and z < -1.58 for x,y,z in tri)
                        and any(z < -1.65 for x,y,z in tri))
        if tag in ('metal','grille'):
            return any(z > -1.5 for x,y,z in tri)
        return tag not in ('roof','hardtop','frame','glass','tail','wing')

    faces[:] = [(g,t) for g,t in faces if retained(g,t)]
    # Resolve the tangency points on the existing tyre envelope, without
    # rounding the coordinates where the two meshes are sewn together.
    joints = {(round(y*1000),round(-z*1000)): (x,y,z)
              for g,t in faces if g in ('paint','trim') for x,y,z in t if x>=0}
    def p(x,y,d):
        return (x/1000,y/1000,-d/1000)

    def pair(tag,*points):
        face(tag,*points,both=True)

    def band(tag,top,base):
        assert len(top)==len(base)
        for a,b,c,d in zip(top,top[1:],base[1:],base):
            pair(tag,a,b,c,d)

    def across(tag,a,b):
        face(tag,(-a[0],*a[1:]),a,b,(-b[0],*b[1:]))

    # Retain the front screen sill and the rear arch lip of the jig.
    cowl = [joints[942,-968],joints[945,-902],p(722,954,-722)]
    toe = cowl[-1]
    shoulder,waist = joints[991,1265],joints[762,874]
    arch,hip,heel = joints[734,1387],joints[637,1574],joints[453,1671]
    foot,liner,floor = joints[201,1672],joints[170,1610],joints[170,1587]

    def bend(y):
        return 700-.164*(y-795)

    def seat(x,y):
        depth = (1691-.26*(y-795)-.28*(x-550)
                 -.34*max(0,x-620)-.65*max(0,x-bend(y)))
        return p(x,y,depth)

    # Rejoin the new rear shoulder to the flat upper door at the same
    # crease. The faces on the inside of the arch stay on the tyre jig.
    front_crease = max(v for g,t in faces if g=='paint' for v in t
                       if abs(v[2]-.722)<.001 and abs(v[1]-.954)<.001)
    skin = {shoulder,waist,front_crease}
    faces[:] = [(g,t) for g,t in faces if g!='paint' or
                {(abs(x),y,z) for x,y,z in t}!=skin]
    # The top of the door meets the headlamp crest below the cowl.
    corner = p(781.96,924,-722)
    arch_map = {front_crease:corner, joints[734,1108]:p(852,733.9,1107.762),
                hip:seat(830,640),foot:p(759,246,1672),
                shoulder:p(730,991,1265),arch:p(851,733.9,1387.239)}
    arch_map.update({(-a[0],*a[1:]):(-b[0],*b[1:]) for a,b in list(arch_map.items())})
    faces[:] = [(g,tuple(arch_map.get(v,v) for v in t)) for g,t in faces]
    hip,foot,shoulder,arch = (arch_map[v] for v in (hip,foot,shoulder,arch))
    front_crease = corner
    nose(faces,face,cowl,front_crease)
    crease = p(850-.42*(928-762),928,1291)
    pair('paint',waist,crease,front_crease)
    pair('paint',crease,shoulder,front_crease)

    # The upper side of the body rolls in well before the roof ends.
    # The long roof return lies in one plane, followed by a steeper
    # gutter on the outboard edge. Keep the crown above the rear screen.
    def rail(x,d):
        return p(x,1414-.291*(x-318)-.0108*(d-260),d)
    # Intersect the roof flanks with the two planes of the centre panel.
    a = rail(318+(500*.0108 + 8*500/575.45)/.291,-240)
    b,c = rail(318,260),rail(318+2.7768/.291,1114)
    front_centre,back_centre = p(0,1406,-315.45),p(0,1402,1114)
    pair('roof',a,b,front_centre)
    pair('roof',b,c,back_centre)
    face('roof',front_centre,b,(-b[0],*b[1:]))
    face('roof',(-b[0],*b[1:]),b,back_centre)
    first,last = rail(539,-303),rail(539,1172)
    pair('hardtop',a,first,b)
    pair('hardtop',first,last,b)
    pair('hardtop',b,last,c)
    def flank(y,d):
        return p(722-.4*(y-954)-.003*(d+722),y,d)
    front = flank(1314,-337)
    # Intersect the edge of the second roof facet with the side plane.
    slope = (first[1]*1000+.0108*34-1314)/(front[0]*1000-539)
    rear = flank(1314-1547*(.0108-.003*slope)/(1-.4*slope),1210)
    pair('hardtop',first,front,rear,last)
    wind = [p(0,1328,-471),p(415,1324,-393),front]
    band('glass',cowl,wind)
    pair('roof',wind[0],wind[1],a)
    pair('roof',wind[1],front,first,a)
    pair('roof',wind[0],a,front_centre)

    # The rear glass turns towards the C-pillars in plan. Three different
    # widths describe the roof edge, the visible glass and the beltline.
    base = flank(1002,1470)
    # Intersection of the flat return around the backlight with its three
    # measured edges. D = 1548 - u*(x-637) - v*(y-1005).
    rx,ry = rear[0]*1000-637,rear[1]*1000-1005
    bx,by = base[0]*1000-637,base[1]*1000-1005
    u,v = (338*by-78*ry)/(rx*by-bx*ry),(78*rx-338*bx)/(rx*by-bx*ry)
    def pillar(x,y):
        return p(x,y,1548-u*(x-637)-v*(y-1005))
    header = [p(0,1308,1374),p(400,1301,1330),pillar(508,1285)]
    corner = pillar(548,1251)
    middle = [p(0,1148,1533),p(400,1145,1506),pillar(600,1140)]
    sill = [p(0,1005,1636),p(400,1005,1614),pillar(637,1005)]
    pair('roof',c,header[1],header[0])
    pair('roof',back_centre,c,header[0])
    pair('roof',c,last,header[2],header[1])
    crown_end = p(557,1311,1253)
    pair('roof',last,rear,crown_end)
    pair('roof',last,crown_end,header[2])
    band('glass',header,middle)
    pair('glass',header[2],corner,middle[2])
    band('glass',middle,sill)

    # One undivided side pane, with a short radius at the quarter light.
    # The bottom of the C-pillar wraps round the shoulder, not the lamp.
    side = [flank(970,-614),flank(1294,-260),flank(1281,1050),
            flank(1260,1125),flank(1055,1319),flank(1018,1335)]
    l,m,n,o,q,r = side
    pair('glass',n,m,l)
    pair('glass',r,n,l)
    pair('glass',r,q,o,n)
    pair('frame',l,m,front,toe)
    pair('frame',n,rear,front,m)
    pair('frame',o,rear,n)
    pair('frame',q,rear,o)
    pair('frame',q,base,rear)
    pair('frame',base,middle[2],corner,rear)
    pair('frame',corner,header[2],crown_end,rear)
    pair('frame',r,base,q)
    pair('frame',base,sill[2],middle[2])
    pair('frame',l,toe,base,r)
    pair('paint',shoulder,base,toe)
    def zy(v):
        return [round(v[2],6),round(v[1],6)]
    profile['sideGlass'] = [zy(v) for v in side]
    profile['roofline'] = [zy(v) for v in (toe,front,first,a,b,c,last,rear,crown_end,
                                         header[2],corner,middle[2],sill[2],base)]
    profile['cabin'] = [[.954,.722,-1.470,.722,round(base[0],6),1.002],
                        [1.414,round(front[0],6),-1.210,.337,round(rear[0],6),round(rear[1],6)]]

    # Short factory spoiler. It follows the rear crown downwards, turning
    # forward at the ends. Underside and tip are visible in the chase view.
    # Both roots start below the roof skin. Above it the outboard tip
    # would produce a disconnected triangle ahead of the actual spoiler.
    root = [p(318,1392,1130),p(521,1340,1110)]
    tip = [p(318,1345,1478),p(521,1324,1380)]
    lip = [p(318,1318,1478),p(521,1304,1380)]
    bottom = [p(318,1349,1130),p(521,1313,1110)]
    for start,end in ((root,tip),(tip,lip),(lip,bottom),(bottom,root)):
        a,b = start[0],end[0]
        face('wing',(-a[0],*a[1:]),a,b,(-b[0],*b[1:]))
        band('wing',start,end)
    pair('wing',tip[-1],root[-1],bottom[-1],lip[-1])

    # Three adjoining lamp planes. The rear and side limits of the lens
    # are both constrained, independently of the maximum bumper breadth.
    # Intersect the main hatch plane with the inner lamp plane. Both
    # endpoints of the crease are shared, including the lower socket.
    rake = .26-(.28-.024)*(522-397)/(955-640)
    def hatch(x,y):
        return p(x,y,-seat(397,955)[2]*1000-.024*(x-397)-rake*(y-955))
    # The outer termination of each lamp plane is the intersection
    # with the shoulder rising from the door to the rear pillar.
    shoulder_plane = (normal(shoulder,crease,base),base)
    top = [hatch(0,955),hatch(397,955),
           seat(620,955),seat(bend(955),955),
           line_cut(seat(700,955),seat(770,955),shoulder_plane)]
    lower = [seat(x,640) for x in (522,620,bend(640))]
    brow = [p(x*1000,986,-z*1000-32) for x,y,z in top[:-1]]
    brow.append(line_cut(brow[-1],p(760,986,-seat(760,955)[2]*1000-32),shoulder_plane))
    band('paint',sill[:2],brow[:2])
    pair('paint',sill[1],sill[2],brow[2],brow[1])
    pair('paint',sill[2],brow[3],brow[2])
    pair('paint',sill[2],base,brow[4],brow[3])
    band('paint',brow,top)

    high = [seat(x,y) for x,y in [(554,872),(566,916),(620,937),
            (bend(925),925),(714,910),(741,877),(756,792)]]
    low = [seat(x,y) for x,y in [(554,703),(572,670),(620,657),
           (bend(659),659),(743,670),(754,695)]]
    band('tail',high[:6],low)
    pair('tail',high[5],high[6],low[5])

    # Each lamp shares the three planes with the stamping. Terminate
    # these planes on the actual creases, without a second perimeter.
    for lens,edge,reverse in ((high,top[1:4],False),(low,lower,True)):
        a,b,c,d = lens[:4]
        A,B,C = edge
        for tri in [(A,B,b),(A,b,a),(b,B,c),(c,B,C),(c,C,d)]:
            pair('paint',*(tri[::-1] if reverse else tri))
    pair('paint',top[1],high[0],low[0],lower[0])

    # Full-depth stamping. The handle overhangs the plate plane, the
    # pocket tapers to a rounded lower rim and the entire door turns
    # back into the top ledge of the independent bumper.
    handle = [hatch(257,904),hatch(330,888),hatch(362,851)]
    cap = [p(253,884,1753),p(322,869,1744)]
    lip = [p(253,828,1758),p(322,828,1751),hatch(369,828)]
    across('trim',handle[0],cap[0])
    across('trim',cap[0],lip[0])
    band('trim',handle[:2],cap)
    band('trim',cap,lip[:2])
    pair('trim',handle[1],handle[2],cap[1])
    pair('trim',cap[1],handle[2],lip[2],lip[1])
    recess = p(290,811,1696)
    across('trim',lip[0],recess)
    pair('trim',lip[0],lip[1],recess)
    pair('trim',lip[1],lip[2],recess)
    def plate(x,y,offset=0):
        return p(x,y,1696+(811-y)*.16+offset)
    pocket = [plate(253,645),plate(290,682)]
    across('paint',recess,pocket[0])
    pair('paint',pocket[0],recess,pocket[1])
    across('grille',plate(265,790,4),plate(265,676,4))
    rim = [hatch(248,619),hatch(299,634),hatch(354,694)]
    across('paint',pocket[0],rim[0])
    band('paint',pocket,rim[:2])
    pair('paint',pocket[1],rim[2],rim[1])
    pair('paint',recess,lip[2],rim[2],pocket[1])

    apron = [hatch(0,581),hatch(404,581),p(570,587,1730),
             p(606,602,1719),lower[1]]
    pair('paint',top[0],top[1],handle[0])
    face('paint',top[0],handle[0],(-handle[0][0],*handle[0][1:]))
    pair('paint',top[1],handle[1],handle[0])
    pair('paint',handle[1],top[1],handle[2])
    pair('paint',handle[2],top[1],lip[2])
    pair('paint',lip[2],top[1],lower[0],rim[2])
    pair('paint',rim[2],lower[0],rim[1])
    pair('paint',rim[1],lower[0],apron[1])
    pair('paint',rim[0],rim[1],apron[1])
    pair('paint',rim[0],apron[1],apron[0])
    face('paint',(-rim[0][0],*rim[0][1:]),rim[0],apron[0])
    pair('paint',lower[0],apron[2],apron[1])
    pair('paint',lower[0],apron[3],apron[2])
    pair('paint',lower[0],apron[4],apron[3])

    # Unlike the hatch, the bumper reaches its maximum depth at 520 mm.
    # The narrow return at the hatch edge changes direction twice in side
    # view. The end of the return runs under, not through, the tail lamp.
    shut = [p(0,574,1753),p(404,574,1743),p(574,580,1723),
            p(614,598,1715)]
    band('trim',apron[:4],shut)
    pair('trim',apron[3],apron[4],shut[3])
    ledge = [p(0,557,1808.5),p(404,557,1791),p(583,562,1756),
             p(776,588,1642),p(809,581,1603)]
    band('paint',shut[:3],ledge[:3])
    pair('paint',shut[2],shut[3],ledge[2])
    # Continue the seam outboard under the lamp before rolling forward
    # onto the arch. The two ridges join at the radiused hatch corner.
    roll_in = [p(653,603,1701),p(720,607,1665),seat(767,609)]
    pair('paint',lower[1],lower[2],roll_in[0])
    pair('paint',lower[2],roll_in[1],roll_in[0])
    pair('paint',lower[2],roll_in[2],roll_in[1])
    pair('paint',shut[3],lower[1],roll_in[0])
    pair('paint',shut[3],roll_in[0],ledge[2])
    pair('paint',roll_in[1],roll_in[2],ledge[3])
    pair('paint',roll_in[2],ledge[4],ledge[3])
    crown = [p(0,520,1845.5),p(404,520,1828),p(584,523,1795),
             p(668,531,1766),p(720,537,1734),
             p(776,544,1681),p(808,556,1629)]
    band('paint',ledge[:3]+roll_in[:2]+ledge[3:],crown)
    # A separate shoulder line rolls around to the arch. Do not continue
    # the two lamp creases down the bumper or across the wheel opening.
    turn = seat(810,839)
    haunch = seat(836,738)
    pair('paint',base,shoulder,crease,brow[-1])
    pair('paint',brow[-1],crease,top[-1])
    pair('paint',top[-1],crease,turn)
    pair('paint',top[-2],top[-1],high[4],high[3])
    pair('paint',top[-1],turn,high[5],high[4])
    pair('paint',high[5],turn,high[6])
    pair('paint',high[6],turn,haunch)
    pair('paint',high[6],haunch,low[5])
    pair('paint',low[5],haunch,hip)
    pair('paint',low[5],hip,roll_in[2],low[4])
    pair('paint',low[4],roll_in[2],lower[2],low[3])
    pair('paint',roll_in[2],hip,ledge[-1])
    pair('paint',ledge[-1],hip,crown[-1])
    pair('paint',crown[-1],hip,heel)
    pair('paint',haunch,turn,crease)
    pair('paint',haunch,crease,arch)
    pair('paint',arch,crease,waist)
    pair('paint',haunch,arch,hip)

    # The painted valance rolls under the grille. Its centre kicks up for
    # the twin pipes; only this short central section drops to floor level.
    belt = [p(0,449,1842.66),p(404,449,1825.16),p(584,449,1792.04),
            p(668,443,1762.48),p(720,441,1730.16),heel]
    band('paint',crown[:6],belt)
    pair('paint',crown[5],crown[6],heel)
    throat = [p(0,413,1826),p(390,413,1809),p(601,412,1771),
              p(651,397,1748),p(665,350,1736)]
    inlet = [p(0,337,1812),p(135,337,1812),p(188,270,1800),
             p(390,270,1782),p(592,276,1746),p(640,297,1736)]
    band('paint',belt[:4],throat[:4])
    pair('paint',belt[3],belt[4],throat[4],throat[3])
    pair('trim',throat[0],throat[1],inlet[1])
    pair('trim',throat[1],inlet[2],inlet[1])
    pair('trim',throat[0],inlet[1],inlet[0])
    pair('trim',throat[1],inlet[3],inlet[2])
    band('trim',throat[1:4],inlet[3:])
    pair('trim',throat[3],throat[4],inlet[5])

    # Each socket is an octagon about (±55, 248). Run the two folds
    # through opposite corners by keeping y = 193 + abs(x). The cut
    # then reuses the octagon vertices without slivers on either pipe.
    arch_lip = [p(0,319,1826),p(126,319,1826),p(176,248,1813),
                p(390,247,1794),p(604,254,1756),p(660,287,1736),p(684,331,1722)]
    band('paint',inlet+[throat[-1]],arch_lip)
    side_lip = p(691,377,1725)
    pair('paint',throat[-1],side_lip,arch_lip[-1])
    pair('paint',throat[-1],belt[4],side_lip)
    edge = [p(0,193,1796),p(115,174,1786),p(176,222,1775),
            p(390,222,1758),p(607,225,1719),p(728,232,1686)]
    pair('trim',arch_lip[0],arch_lip[1],edge[0])
    pair('trim',edge[0],arch_lip[1],edge[1])
    band('trim',arch_lip[1:3],edge[1:3])
    band('paint',arch_lip[2:5],edge[2:5])
    pair('paint',arch_lip[4],arch_lip[5],edge[5],edge[4])
    pair('paint',arch_lip[5],arch_lip[6],edge[5])
    pair('paint',arch_lip[6],side_lip,belt[4],edge[5])
    pair('paint',belt[4],heel,edge[5])
    pair('paint',heel,foot,edge[5])
    pair('trim',edge[5],foot,liner)
    pair('trim',edge[4],edge[5],liner,floor)
    pair('trim',edge[3],edge[4],floor)
    under = p(0,170,1628)
    pair('trim',edge[2],edge[3],floor,under)
    pair('trim',edge[1],edge[2],under)
    pair('trim',edge[0],edge[1],under)
    face('trim',under,floor,(-floor[0],*floor[1:]))

    # Reflectors are unlit. The separate red material does not illuminate
    # together with the main brake lamps.
    def reflector(x,y):
        return p(x,y,1782+(y-270)*27/143-(x-390)*32/175+4)
    pair('red',*[reflector(x,y) for x,y in [(402,338),(418,365),
                (553,365),(562,348),(541,305),(425,305)]])


def nose(faces,face,cowl,door):
    """Lay out the front from the screen sill to the lower Cooper S lip."""
    def p(x,y,z):
        return x/1000,y/1000,z/1000

    def pair(tag,*points):
        face(tag,*points,both=True)

    def panel(*points):
        pair('paint',*points)

    def strip(top,bottom,tag='paint'):
        assert len(top)==len(bottom)
        for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
            pair(tag,a,c,d,b)

    def mirror(v):
        return (-v[0],*v[1:])

    # Remove the temporary front ahead of the first arch station. Neither
    # wheel position nor the inner envelope changes with the wing section.
    faces[:] = [(g,t) for g,t in faces if g!='head' and
                not (g=='paint' and max(v[2] for v in t)>1.111)]
    joints = {(round(y*1000),round(z*1000)): (x,y,z)
              for g,t in faces if g in ('paint','trim') for x,y,z in t if x>0}
    belt = joints[762,722]
    back,peak,turn,ankle,foot = (joints[k] for k in
            [(734,1108),(734,1387),(637,1574),(450,1671),(190,1685)])
    new = {back:p(853,733.9,1107.762),peak:p(848,733.9,1387.239),
           turn:p(837,636.506,1573.557),ankle:p(800,450.188,1670.95),
           foot:p(778,218,1685)}
    new.update({(-a[0],*a[1:]):(-b[0],*b[1:]) for a,b in list(new.items())})
    faces[:] = [(g,tuple(new.get(v,v) for v in t)) for g,t in faces]
    back,peak,turn,ankle,foot = (new[v] for v in (back,peak,turn,ankle,foot))

    # Round the crown of the opening over the front axle. The new top
    # edge is shared by the flare and the liner, including the inboard face.
    upper_lip,inner_lip = p(863.5,754,1193),p(858,691,1247.5)
    inside,entry = joints[673,1128],joints[673,1367]
    pane = {inside,entry,back,peak}
    old = faces[:]
    faces.clear()
    for tag,t in old:
        vertices = {(abs(x),y,z) for x,y,z in t}
        if tag=='trim' and vertices<=pane:
            continue
        if tag=='trim' and {inside,entry}<=vertices:
            # Either diagonal is possible in the liner floor.
            i = next(i for i,(x,y,z) in enumerate(t) if (abs(x),y,z) not in pane)
            a,b,c = t[i],t[(i+1)%3],t[(i+2)%3]
            mid = inner_lip if b[0]>0 else (-inner_lip[0],*inner_lip[1:])
            face(tag,a,b,mid)
            face(tag,a,mid,c)
        else:
            faces.append((tag,t))
    pair('trim',entry,inner_lip,upper_lip,peak)
    pair('trim',inner_lip,inside,back,upper_lip)

    # The screen, the top of the wing and the valley beside the scoop
    # follow separate arcs. The centre roll steepens over the grille.
    def plane(a,b,c):
        return normal(a,b,c),a

    def height(sheet,x,z):
        return line_cut(p(x,0,z),p(x,1000,z),sheet)

    # Intersect the upper wing and the bonnet at the axle station.
    # A single planar strip reaches the door without a second crease.
    valley_end = p(398,890,1397)
    shoulder = p(665,937,1397)
    flank_plane = plane(cowl[2],door,shoulder)
    fold = height(flank_plane,764,1397)
    outer = p(815,831,1397)
    inner_plane = plane(cowl[1],valley_end,shoulder)
    ridge = line_cut(height(flank_plane,600,1210),height(flank_plane,700,1210),inner_plane)
    over_arch = height(plane(door,fold,outer),811,1210)
    root = height(plane(cowl[0],cowl[1],valley_end),202,1397)
    face('paint',cowl[0],mirror(root),root)
    panel(cowl[0],root,valley_end,cowl[1])
    panel(cowl[1],valley_end,shoulder,ridge)
    panel(cowl[1],ridge,cowl[2])
    panel(cowl[2],ridge,shoulder,fold,door)
    panel(door,fold,outer,over_arch)
    panel(door,over_arch,belt)
    panel(belt,over_arch,back)
    panel(back,over_arch,upper_lip)
    panel(upper_lip,over_arch,peak)
    panel(over_arch,outer,peak)

    # The scoop, cheeks and aperture replace the original bonnet skin.
    scoop = p(166,889,1616)
    mouth = p(216,854,1646)
    valley = height(plane(root,valley_end,mouth),360,1646)
    face('paint',mirror(root),mirror(scoop),scoop,root)
    panel(root,scoop,mouth)
    panel(root,mouth,valley,valley_end)
    face('trim',mirror(scoop),mirror(mouth),mouth,scoop)
    deck = p(0,818,1789)
    side = height(plane(deck,mouth,valley),374,1789)
    peak_line = p(0,773,1866)
    leading = plane(peak_line,deck,side)
    tip = height(leading,395,1861)
    face('paint',mirror(mouth),deck,mouth)
    panel(mouth,deck,side,valley)
    panel(deck,peak_line,tip,side)

    # The side elevation gives two slopes through each swept oval. The
    # lower one intersects the fog-lamp apron at a horizontal crease.
    def seat_z(x,y):
        return 1825-.878*(x-515)-.956*(y-730)-.344*max(0,y-782)
    def bumper(x,y,d=0):
        return p(x,y,seat_z(x,608)+.098*(608-y)+d)
    def socket(x,y):
        return p(x,y,seat_z(x,y))
    upper = [socket(x,y) for x,y in [(510,782),(541,832),(586,867),
             (641,879),(695,869),(738,832),(759,782)]]
    lower = [socket(x,y) for x,y in [(510,722),(533,672),(580,641),
             (639,629),(706,647),(747,687),(763,735)]]
    pair('head',upper[0],lower[0],lower[1],lower[2])
    pair('head',upper[0],lower[2],lower[3],upper[6])
    pair('head',upper[6],lower[3],lower[4],lower[5],lower[6])
    pair('head',upper[0],upper[6],upper[3])
    pair('head',upper[0],upper[3],upper[2],upper[1])
    pair('head',upper[6],upper[5],upper[4],upper[3])

    # Both creases of the headlamp seat end on actual panel planes.
    def on_lens(sheet,x):
        return line_cut(socket(x,782),socket(x,920),sheet)
    inside = plane(valley_end,shoulder,valley)
    inner = on_lens(inside,575)
    lamp_wall = plane(valley,side,inner)
    lamp_corner = line_cut(socket(420,782),socket(485,782),leading)
    turn_plane = plane(shoulder,fold,p(665,916,1497))
    out_corner = socket(802.2,782)
    def joint(sheet):
        return line_cut(on_lens(sheet,600),on_lens(sheet,800),turn_plane)
    crest = joint(inside)
    brow = [lamp_corner,on_lens(lamp_wall,503),inner,
            joint(plane(fold,outer,out_corner)),out_corner]
    rim = [socket(470,708),socket(570,608),socket(729,608),socket(781,637)]
    strip(brow[:3],upper[:3])
    panel(brow[2],upper[2],upper[3])
    panel(brow[2],upper[3],brow[3])
    panel(brow[3],upper[3],upper[4])
    panel(brow[3],upper[4],upper[5])
    panel(brow[3],upper[5],brow[4])
    panel(brow[4],upper[5],upper[6])
    panel(brow[0],rim[0],lower[0],upper[0])
    panel(lower[0],rim[0],lower[1])
    panel(lower[1],rim[0],rim[1],lower[2])
    panel(lower[2],rim[1],lower[3])
    panel(lower[3],rim[1],rim[2],lower[4])
    panel(lower[4],rim[2],lower[5])
    panel(lower[5],rim[2],rim[3])
    panel(lower[6],lower[5],rim[3])
    panel(upper[6],lower[6],rim[3],brow[4])

    # Carry the inboard crease into the grille corner. A second curved
    # seam runs from the brow to the lip of the wheel arch.
    panel(valley_end,valley,brow[2],crest,shoulder)
    panel(crest,brow[2],brow[3])
    panel(shoulder,crest,brow[3],fold)
    panel(fold,brow[3],brow[4],outer)
    panel(outer,brow[4],peak)
    panel(peak,brow[4],turn)
    panel(turn,brow[4],rim[3])
    panel(valley,side,brow[1],brow[2])
    panel(side,brow[0],brow[1])
    panel(side,tip,brow[0])
    panel(tip,rim[0],brow[0])

    # A single plane from the grille return to the outside of the duct.
    # Its edge lies on the fog-lamp plane at both ends.
    def cheek(x,y):
        z = 1915.528-.56*(x-555)-.0684186*(y-516)
        return p(x,y,z)
    def depth(x,y,a,b,c):
        return line_cut(p(x,y,0),p(x,y,2000),plane(a,b,c))

    # Keep every strip of the surround flat. Trace the outside edge in
    # three views and intersect the inside contour with successive planes.
    corner = p(408,705,1917.34)
    edge = [p(0,720,1937),p(322,717,1928.8),corner,
            depth(519,621,rim[0],rim[1],corner),bumper(550,566),
            cheek(555,516),cheek(540,473),cheek(507,438),
            p(444,423,1958.32),p(0,418,1984.96)]
    contour = [(322,698),(400,685),(501,607),(528,559),(532,520),
              (520,485),(496,459),(440,443),(0,440)]
    opening = [p(0,700,1946.256)]
    for i,(x,y) in enumerate(contour):
        opening.append(depth(x,y,edge[i],edge[i+1],opening[-1]))
    panel(peak_line,edge[0],edge[1],tip)
    panel(tip,edge[1],edge[2])
    panel(tip,edge[2],rim[0])
    panel(rim[0],edge[2],edge[3],rim[1])
    panel(rim[1],edge[3],edge[4])
    strip(edge,opening,'surround')
    bar_origin = p(0,555,1989.4)
    bar = [bar_origin,depth(348,551,bar_origin,opening[8],opening[9]),opening[5]]
    rail_origin = p(0,578,1988.65)
    rail = [rail_origin,depth(348,574,bar[0],bar[1],rail_origin),opening[4]]
    strip(opening[:2],rail[:2],'trim')
    pair('trim',opening[1],rail[1],opening[2])
    pair('trim',opening[2],rail[1],opening[3])
    pair('trim',opening[3],rail[1],rail[2])
    strip(rail,bar,'surround')
    strip(bar[:2],opening[9:7:-1],'trim')
    pair('trim',bar[1],opening[8],opening[7])
    pair('trim',bar[1],opening[7],opening[6],bar[2])
    # Separate flat front plate, sitting just proud of the central bar.
    plate = [p(257,555,1997),p(257,452,1997)]
    face('grille',mirror(plate[0]),mirror(plate[1]),plate[1],plate[0])

    # Cooper S lower air inlet. The deepest part is below the grille,
    # while the inner wall and the lower splitter roll back under the car.
    lip = p(0,386,2004.5)
    duct = [lip,depth(443,385,lip,edge[8],edge[9]),cheek(490,376),
            cheek(514,352),cheek(515,308),cheek(491,270),
            p(442,255,1974.19),p(0,254,1996.4)]
    centre = [p(0,365,1975.68),p(0,277,1967.72)]
    upper_wall = depth(461,355,duct[0],duct[1],centre[0])
    lower_wall = depth(461,287,centre[0],centre[1],upper_wall)
    strip(edge[9:6:-1],duct[:3])
    pair('trim',duct[0],upper_wall,duct[1])
    pair('trim',duct[0],centre[0],upper_wall)
    pair('trim',duct[1],upper_wall,duct[2])
    pair('trim',duct[2],upper_wall,duct[3])
    pair('trim',duct[3],upper_wall,lower_wall,duct[4])
    pair('trim',duct[4],lower_wall,duct[5])
    pair('trim',duct[5],lower_wall,duct[6])
    pair('trim',duct[6],lower_wall,duct[7])
    pair('trim',duct[7],lower_wall,centre[1])
    pair('trim',centre[0],centre[1],lower_wall,upper_wall)
    bottom = p(0,196,1994.81)
    splitter = [bottom,depth(439,197,bottom,duct[6],duct[7]),p(511,202,1945),p(720,223,1774)]
    strip(duct[7:4:-1],splitter[:3])

    # Both fog lamps lie on the same swept face as the apron. Its ends
    # fold back at the intake and the arch, clear of the lamp perimeter.
    flank = [cheek(575,301),bumper(732,276)]
    panel(rim[1],flank[0],flank[1],rim[2])
    pair('fog',*[bumper(x,y,5) for x,y in [
        (721,426),(702,474),(657,494),(611,474),(592,426),
        (611,378),(657,358),(702,378)]])
    panel(edge[4],edge[5],rim[1])
    panel(edge[5],edge[6],flank[0],rim[1])
    panel(edge[6],edge[7],flank[0])
    panel(edge[7],duct[2],flank[0])
    panel(duct[2],duct[3],flank[0])
    panel(duct[3],duct[4],flank[0])
    panel(duct[4],duct[5],flank[0])
    panel(duct[5],splitter[2],flank[0])
    panel(flank[0],splitter[2],splitter[3],flank[1])
    side = p(772,429,1735)
    panel(rim[3],rim[2],side)
    panel(rim[2],flank[1],side)
    panel(flank[1],splitter[3],foot,side)
    panel(turn,rim[3],side,ankle)
    panel(ankle,side,foot)
    # Return the lower lip into the floor at the existing liner foot.
    under = p(423,183,1815)
    pair('trim',splitter[0],under,splitter[1])
    face('trim',splitter[0],mirror(under),under)
    pair('trim',splitter[1],under,splitter[2])
    pair('trim',splitter[2],under,foot,splitter[3])
    face('trim',under,mirror(under),mirror(foot),foot)


def finish(mesh, shell):
    """Keep planar panels editable. Triangulate a copy for the game."""
    import bmesh
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.normal_update()
    joins = []
    for e in bm.edges:
        if not (e.is_manifold and e.is_contiguous):
            continue
        a,b = e.link_faces
        if a.material_index==b.material_index and (a.normal-b.normal).length<1e-4:
            joins.append(e)
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    unused = [v for v in bm.verts if len(v.link_edges)==2 and
              sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    if unused:
        bmesh.ops.dissolve_verts(bm,verts=unused)
    bm.normal_update()
    assert all(len(f.verts)==len(set(f.verts)) for f in bm.faces)
    for f in bm.faces:
        assert max(abs((v.co-f.verts[0].co).dot(f.normal)) for v in f.verts)<1e-5, (f.index,len(f.verts))
    bm.verts.index_update()
    bm.to_mesh(mesh)
    mesh.update()
    print('F56 editable hull:',len(mesh.vertices),'vertices,',len(mesh.polygons),'faces')
    assert not mesh.validate(verbose=True)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    # Decals have open edges. Every structural edge must still have a
    # mate with opposite winding, including after the coplanar joins.
    for e in bm.edges:
        if any(mesh.materials[f.material_index].name in shell for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam',e.index)
    # Consistent winding alone can leave a whole component facing inwards.
    pending = {f for f in bm.faces if mesh.materials[f.material_index].name in shell}
    while pending:
        stack = [pending.pop()]
        origin = stack[0].verts[0].co
        volume6 = 0
        while stack:
            f = stack.pop()
            a,b,c = (v.co-origin for v in f.verts)
            volume6 += a.dot(b.cross(c))
            for e in f.edges:
                for other in e.link_faces:
                    if other in pending:
                        pending.remove(other)
                        stack.append(other)
        assert volume6>0, ('inward-facing F56 component',tuple(origin))
    assert all(v.link_faces for v in bm.verts)
    triangles = []
    for f in bm.faces:
        assert len(f.verts)==3 and f.calc_area()>1e-4, ('sliver in m²',f.index, f.calc_area())
        tag = mesh.materials[f.material_index].name
        triangles.append((tag,tuple(v.index for v in f.verts)))

    # The detachable spoiler and the two mirror stalks enter their mounts.
    # No other component may cut through an unrelated face, even underneath.
    bm.faces.index_update()
    bm.faces.ensure_lookup_table()
    def mounted_on(i,j):
        tag,other = triangles[i][0],triangles[j][0]
        if tag=='wing':
            return other in ('roof','hardtop','frame')
        return (tag=='trim' and other in ('paint','frame','housing') and
                all(.90<v.co.z<.99 and -.51<v.co.y<-.36 for v in bm.faces[i].verts))
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i<j and not mounted_on(i,j) and not mounted_on(j,i):
            assert not set(bm.faces[i].verts).isdisjoint(bm.faces[j].verts), (
                'F56 intersecting panels',triangles[i],triangles[j])
    bm.free()
    return triangles
