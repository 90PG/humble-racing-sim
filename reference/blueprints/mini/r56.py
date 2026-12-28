"""Pre-facelift R56 Cooper S. Measurements in mm. See calibration.json."""
from r_series import back, mirror, plane, intersect, level


def heel(front,ground):
    return ground


def arches():
    front = [
        (755,221,1648),(773,447.2,1648),(822,630,1552.626),
        (838,743,1370.27),(841.5,768,1233.5),(841,745,1096.73),
        (836,644,914.374),(801,447.2,819.05),(792,301,819.05)]
    rear = [
        (735,251,1648),(747,456,1648),(810,629.6,1552.626),
        (838,732,1370.27),(838,752,1233.5),(836,732,1096.73),
        (824,632,914.374),(801,447.2,819.05),(792,301,819.05)]
    return front,rear


def flank():
    toe = (718,926,704)
    waist = (819.3,752,704)
    hip = (819.3,752,-822)
    door = (757,902,704)
    crease = (758,936,-1241)
    shoulder = (716,978,-1270)
    return toe,waist,hip,door,crease,shoulder


def cabin(toe):
    # Front and rear roof returns are intersections of the crown and the
    # side planes. The glass edge below the gutter has its own taper.
    def side(y,d):
        return back(718-.398*(y-926)-.003*(d+704),y,d)
    def rail(x,d):
        return back(x,1407-.334*(x-387)-.004*(d-280),d)
    cowl = [(0,941,938),(406,936,879),toe]
    first,last = rail(529,-307),rail(529,1146)
    leading = side(1317,-350)
    slope = (first[1]+.004*43-1317)/(leading[0]-529)
    trailing = side(1317-1559*(.004-.003*slope)/(1-.398*slope),1209)
    fore,aft = back(0,1400,-369),back(0,1388,1200)
    a = rail(387+(.004*574+7*574/649)/.334,-294)
    b = rail(387,280)
    c = rail(387+(19*829/920-.004*829)/.334,1109)
    top = [(0,1331,497),(412,1327,419),leading]
    middle = [(0,1115,747),(409,1111,685),side(1103,-545)]
    # The R56 backlight is narrower than the body and bows out of the
    # plane of the pillars. Keep its three transverse arcs independent.
    header = [back(0,1309,1331),back(398,1308,1281),back(468,1305,1250)]
    bow = [back(0,1143,1470),back(398,1143,1431),back(510,1143,1397)]
    sill = [back(0,993,1583),back(398,993,1551),back(548,993,1526)]
    base = side(993,1465)
    glass = [side(943,-607),side(1302,-260),side(1297,1094),
         side(1265,1153),side(1052,1309),side(1007,1317)]
    rim = first,last,fore,aft,a,b,c,trailing
    return cowl,rim,top,middle,header,bow,sill,base,glass


def wing(pair,across,band):
    # A short upward kick at the rear of the contrasting roof. The root
    # crosses the roof panel but never pierces the backlight.
    root = [back(270,1367,1153),back(464,1341,1130)]
    crest = [back(270,1400,1316),back(462,1368,1255)]
    top_end = [back(218,1384,1437),back(459,1350,1304)]
    lower_end = [back(218,1360,1437),back(459,1331,1304)]
    underside = [back(270,1322,1181),back(464,1317,1130)]
    for row,next_row in [(root,crest),(crest,top_end),(top_end,lower_end),
                         (lower_end,underside),(underside,root)]:
        across('wing',row[0],next_row[0])
        band('wing',row,next_row)
    pair('wing',top_end[1],crest[1],root[1],underside[1],lower_end[1])


def mirrors():
    rim = [(775,942,390),(782,1031,392),(849,1060,377),
           (928,1041,352),(960,974,331),(891,915,342)]
    cap = [(795,953,471),(820,1031,456),(908,1018,431),(898,950,429)]
    mount = [(706,871,379),(706,924,459),(706,871,525)]
    return rim,cap,mount


def rear_body(pair,add,across,band,sill,base,shoulder,crease,rear,rear_floor,works=False):
    foot,ankle,hip,arch = rear[:4]
    def panel(*pts):
        pair('paint',*pts)

    # The seal leans towards the centre of the hatch as it climbs.
    # Two lens planes follow this turn. Measure both the inner edge in
    # the rear view and the outer edge in the side and plan views.
    def fold(y):
        return 679-.215*(y-700)
    def seat(x,y):
        return back(x,y,1639-.212*(y-700)-.18*(x-550)-.818*max(0,x-fold(y)))
    def hatch(x,y):
        # Join the flat hatch and the inner lamp plane all along the cut.
        return back(x,y,-seat(565,953)[2]-.082*(x-565)
                    -(.212+.098*66/328)*(y-953))

    top = [hatch(0,953),seat(565,953),seat(fold(953),953),seat(702,953)]
    bottom = [seat(499,625),seat(fold(625),625),seat(733,625)]
    brow = [back(0,977,1612),back(398,977,1612-.082*398)]
    band('paint',sill[:2],brow)
    panel(sill[1],sill[2],brow[1])
    panel(brow[0],brow[1],top[1],top[0])
    panel(brow[1],sill[2],top[1])
    panel(sill[2],top[2],top[1])
    panel(sill[2],base,top[3],top[2])

    a,b,c,d,e,f,g,h,i,j,k,l,m,n = [seat(x,y) for x,y in [
        (555,696),(574,795),(595,878),(610,908),(fold(923),923),
        (661,928),(689,915),(709,878),(734,795),(742,706),
        (730,679),(fold(669),669),(596,670),(565,676)]]
    pair('tail',a,b,c,d,e,l,m,n)
    pair('tail',e,f,g,h,i,j,k,l)
    A,B,C = top[1:]
    G,F,E = bottom
    U,V = seat(770,858),seat(805,738)
    panel(A,B,e,d)
    panel(A,d,c)
    panel(A,c,b)
    panel(A,b,G)
    panel(G,b,a)
    panel(G,a,n)
    panel(G,n,m)
    panel(G,m,F)
    panel(F,m,l)
    panel(B,C,f,e)
    panel(f,C,g)
    panel(C,U,g)
    panel(g,U,h)
    panel(h,U,i)
    panel(U,V,i)
    panel(V,j,i)
    panel(V,E,j)
    panel(j,E,k)
    panel(k,E,l)
    panel(E,F,l)

    # Short beltline return below the black pillar, then a broad rolled
    # shoulder down to the rear wheel. The lens never floats on the flank.
    panel(base,shoulder,crease,C)
    panel(C,crease,U)
    panel(U,crease,arch)
    panel(U,arch,V)
    panel(V,arch,hip)
    panel(E,V,hip)

    # The bright handle projects over a recessed number plate. Its base
    # is the top edge of the stamping, so no painted panel sits behind it.
    handle = [hatch(247,907),hatch(321,894),hatch(356,861)]
    crown = [back(250,891,1694),back(319,881,1682)]
    lip = [back(250,856,1711),back(320,855,1698),hatch(358,852)]
    pair('surround',hatch(0,907),handle[0],crown[0])
    add('surround',hatch(0,907),crown[0],mirror(crown[0]))
    across('surround',crown[0],lip[0])
    band('surround',handle[:2],crown)
    band('surround',crown,lip[:2])
    pair('surround',handle[1],handle[2],crown[1])
    pair('surround',crown[1],handle[2],lip[2],lip[1])
    def recess(x,y,offset=0):
        return back(x,y,1635+.166*(841-y)+offset)
    inset = recess(315,841)
    across('trim',lip[0],inset)
    pair('trim',lip[0],lip[1],inset)
    pair('trim',lip[1],lip[2],inset)
    pocket = [recess(237,690),recess(289,717)]
    across('paint',inset,pocket[0])
    panel(pocket[0],inset,pocket[1])
    across('grille',recess(270,833,5),recess(270,714,5))
    rim = [hatch(238,669),hatch(292,690),hatch(333,751)]
    panel(pocket[0],rim[0],hatch(0,669))
    add('paint',mirror(pocket[0]),pocket[0],hatch(0,669))
    band('paint',pocket,rim[:2])
    panel(pocket[1],rim[2],rim[1])
    panel(inset,lip[2],rim[2],pocket[1])

    # Follow the radius at the lower corners of the hatch. The bumper
    # projects past this edge by 95 mm at the car centreline.
    apron = [hatch(0,580),hatch(390,580),hatch(447,586),
             hatch(479,601),G]
    panel(top[0],A,handle[0],hatch(0,907))
    panel(A,handle[1],handle[0])
    panel(handle[1],A,handle[2])
    panel(handle[2],A,lip[2])
    panel(lip[2],A,G,rim[2])
    panel(rim[2],G,rim[1])
    panel(rim[1],G,apron[1])
    panel(rim[0],rim[1],apron[1])
    panel(hatch(0,669),rim[0],apron[1],apron[0])
    panel(G,apron[2],apron[1])
    panel(G,apron[3],apron[2])
    # Each rear apron turns into the common wheel opening along its own
    # crease. Keep the hatch seal and both folds on the same stations.
    shut = [back(0,570,1704),back(390,570,1704-.082*390)]
    ledge = [back(0,562,1770),back(399,562,1746.5)]
    ridge = [back(0,521,1798.5),back(399,521,1775)]
    belt = [back(0,466,1794),back(399,466,1770.5)]
    if works:
        shut += [back(451,576,1666),back(486,597,1655)]
        ledge += [back(587,574,1707),back(682,582,1667),back(746,596,1607)]
        ridge += [back(575,525,1743),back(682,535,1703),back(750,546,1644)]
        belt += [back(575,470,1738.5),back(682,462,1698.5)]
    else:
        # Continue the lamp sill across the entire return. The two
        # outer facets meet along a crease from the lens to the ridge.
        def shelf(x,y):
            return back(x,y,-G[2]-.18*(x-G[0])+1.04*(G[1]-y))
        shut += [shelf(451,575),shelf(495,601)]
        ledge += [shelf(586.57,574),shelf(679.22,582)]
        inner,outer = back(574.43,522.15,1739.84),back(751.07,542.85,1645.9)
        # Project onto the common edge of two supporting planes.
        def join(p,q,x):
            a,b = level(p,x,-1600),level(p,x,-1700)
            return intersect(a,b,q)
        ledge.append(join(plane(F,E,ledge[3]),plane(E,hip,outer),731.57))
        ridge += [inner,join(plane(*ledge[2:4],inner),plane(*ledge[3:],outer),690.6),outer]
        belt += [back(574.19,469.27,1736.26),back(676.93,460.31,1699.53)]
    belt.append(ankle)
    band('trim',apron[:4],shut)
    pair('trim',apron[3],G,shut[3])

    if works:
        band('paint',shut[:3],ledge[:3])
    else:
        band('paint',shut[:2],ledge[:2])
        # The seal runs past the old diagonal. Join the ledge on the
        # inside of the bend to keep the shelf facing upwards.
        panel(shut[1],shut[2],ledge[1])
        panel(shut[2],ledge[2],ledge[1])
    panel(shut[2],shut[3],ledge[2])
    panel(shut[3],G,ledge[2])
    panel(G,ledge[3],ledge[2])
    panel(G,F,ledge[3])
    panel(F,E,ledge[3])
    panel(E,ledge[4],ledge[3])
    panel(E,hip,ledge[4])
    band('paint',ledge,ridge)
    panel(ledge[4],hip,ridge[4])
    panel(ridge[4],hip,ankle)
    band('paint',ridge,belt)

    if works:
        from r56_jcw import valance
        return valance(pair,add,band,belt,ankle,foot,rear_floor)

    # Recess the dark mesh between the two returns of the bumper.
    upper = [back(0,445,1773),back(394.74,443.82,1764.03),back(556.58,438.64,1728.42),back(593.7,419.25,1709.19)]
    lower = [back(0,372,1763),back(121,372,1763),back(177,346,1759),
             back(389,346,1736),back(536.88,352.35,1724.16),back(572.07,364.5,1720.1)]
    band('paint',belt[:3],upper[:3])
    panel(belt[2],belt[3],upper[3],upper[2])
    pair('trim',upper[0],upper[1],lower[1],lower[0])
    pair('trim',upper[1],lower[2],lower[1])
    pair('trim',upper[1],lower[3],lower[2])
    band('trim',upper[1:],lower[3:])
    edge = [back(0,340,1785),back(131,340,1785),back(174,304,1776),
            back(388.94,303.75,1748.68),back(564.28,316.28,1733.14),back(643.9,361.37,1719.27)]
    band('paint',lower,edge)
    panel(upper[-1],belt[3],edge[5],lower[-1])
    panel(belt[3],ankle,edge[5])
    panel(edge[5],ankle,foot)

    # The octagonal socket centres are at (±53,262). A fold on
    # y = 209 + |x| passes through two corners of each opening.
    bottom = [back(0,209,1748),back(111,186,1730),back(179,204,1720),
              back(389,204,1697),back(567,214,1679),foot]
    pair('trim',edge[0],edge[1],bottom[0])
    pair('trim',bottom[0],edge[1],bottom[1])
    band('trim',edge[1:],bottom[1:])
    under = back(0,181,1647)
    for a,b in zip(bottom,bottom[1:]):
        pair('trim',a,b,rear_floor if a[0]>179 else under)
    pair('trim',bottom[3],rear_floor,under)
    add('trim',under,rear_floor,mirror(rear_floor))


def front_body(pair,add,across,band,cowl,door,waist,front,front_floor,works=False):
    def panel(*pts):
        pair('paint',*pts)
    def strip(tag,top,base):
        band(tag,top,base,True)

    foot,ankle,hip,arch,peak,back_edge = front[:6]
    # At the front axle the side of the wing is already turning down,
    # while its ridge is still above the main bonnet surface.
    valley = (403,865,1345)
    shoulder = (664,907,1345)
    outside = plane(cowl[2],door,shoulder)
    inside = plane(cowl[1],valley,shoulder)
    ridge = intersect(level(outside,600,1194),level(outside,700,1194),inside)
    fold = level(outside,758,1345)
    roll = (799,807,1345)
    over = level(plane(door,fold,roll),796,1194)
    root = level(plane(cowl[0],cowl[1],valley),184,1345)
    add('paint',cowl[0],mirror(root),root)
    panel(cowl[0],root,valley,cowl[1])
    panel(cowl[1],valley,shoulder,ridge)
    panel(cowl[1],ridge,cowl[2])
    panel(cowl[2],ridge,shoulder,fold,door)
    panel(door,fold,roll,over)
    panel(door,over,waist)
    panel(waist,over,back_edge)
    panel(back_edge,over,peak)
    panel(peak,over,arch)
    panel(over,roll,arch)

    # A low S intake, with the cheeks sewn to the bonnet between the
    # centre crown and the two hollows on either side.
    scoop = (164,837,1637)
    mouth = (202,782,1732)
    leading = (0,780,1753)
    valley_end = level(plane(root,valley,mouth),290,1611)
    deck = level(plane(valley_end,mouth,leading),366,1725)
    across('paint',scoop,root)
    panel(root,scoop,mouth)
    panel(root,mouth,valley_end,valley)
    across('trim',mouth,scoop)
    add('paint',mirror(mouth),leading,mouth)
    panel(mouth,leading,deck,valley_end)

    # Two adjoining planes give the lens its sweep in plan. Carry the
    # crease through the paint above and below, all the way to the apron.
    def lamp(x,y):
        return x,y,1687-.661*(x-505)-.730*(y-730)-.14*max(0,x-660)
    a,b,c,d,e,f,g,h,i,j,k,l,m,n,o = [lamp(x,y) for x,y in [
        (505,730),(517,679),(544,638),(589,618),(621,612),(660,617),
        (711,640),(744,681),(753,730),(741,779),(708,814),(660,842),
        (613,846),(562,824),(521,780)]]
    pair('head',a,b,c,d,e,f,l,m,n,o)
    pair('head',f,g,h,i,j,k,l)
    # Terminate the shoulder, the bonnet valley and the outside of the
    # wing at their intersections with the two actual lens planes.
    def crossing(x,sheet):
        return intersect(lamp(x,685),lamp(x,850),sheet)
    rise = plane(valley,valley_end,shoulder)
    B,C = crossing(558,rise),crossing(660,rise)
    A = crossing(456,plane(valley_end,deck,B))
    D = crossing(786,plane(shoulder,C,fold))
    E = lamp(791,689)
    cheek = lamp(415,670)
    chin = lamp(465,623)
    inner,mid,rim = lamp(505,573),lamp(660,572),lamp(758,574)
    panel(A,cheek,a,o)
    panel(cheek,b,a)
    panel(cheek,chin,c,b)
    panel(chin,inner,c)
    panel(inner,d,c)
    panel(inner,e,d)
    panel(inner,mid,f,e)
    panel(mid,g,f)
    panel(mid,rim,g)
    panel(rim,h,g)
    panel(rim,E,h)
    panel(E,i,h)
    panel(E,D,i)
    panel(D,j,i)
    panel(D,k,j)
    panel(D,C,l,k)
    panel(C,B,m,l)
    panel(B,A,o,n)
    panel(B,n,m)

    # Terminate the two long bonnet folds on the actual lamp socket.
    panel(valley,valley_end,B,shoulder)
    panel(valley_end,A,B)
    panel(B,C,shoulder)
    panel(shoulder,C,D,fold)
    panel(fold,D,roll)
    panel(roll,D,arch)
    panel(arch,D,E)
    panel(arch,E,hip)
    panel(hip,E,rim)
    panel(valley_end,deck,A)
    panel(deck,cheek,A)

    # The R56 carries the whole upper grille in the bonnet. Its chrome
    # lower edge sits above the painted beam and the larger lower inlet.
    outer = [(0,721,1813),(246,712,1806),(353,696,1798),cheek,chin,
             inner,(500,552,1816),(407,550,1829),(0,557,1858)]
    opening = [(0,698,1822),(241,690,1815),(337,672,1806),(390,642,1804),
               (425,606,1808),(455,577,1813),(451,567,1820),
               (403,566,1832),(0,566,1850)]
    panel(leading,outer[0],outer[1],deck)
    panel(deck,outer[1],outer[2])
    panel(deck,outer[2],cheek)
    strip('trim' if works else 'surround',outer,opening)
    bar = [(0,628,1840),(245,623,1827),(379,603,1804)]
    strip('trim',opening[:3],bar)
    pair('trim',opening[2],bar[2],opening[3])
    pair('trim',opening[3],bar[2],opening[4])
    pair('trim',opening[4],bar[2],opening[5])
    pair('trim',opening[5],bar[2],opening[6])
    pair('trim',opening[6],bar[2],opening[7])
    pair('trim',opening[7],bar[2],bar[1])
    pair('trim',opening[7],bar[1],bar[0],opening[8])

    front_bumper(panel,pair,add,across,strip,outer,inner,mid,rim,hip,ankle,foot,front_floor,works)


def front_bumper(panel,pair,add,across,strip,outer,inner,mid,rim,hip,ankle,foot,front_floor,works):
    # The bumper starts with a narrow ledge under the bonnet and projects
    # past both grilles. Use the outline in plan for the beam stations.
    beam = [(0,524,1905),(257,524,1890),(430,513,1865.5),
            (574,505,1815.5),(656,509,1765.5),(714,511,1715.5),(756,516,1665.5)]
    panel(outer[8],beam[0],beam[1],outer[7])
    panel(outer[7],beam[1],beam[2])
    panel(outer[7],beam[2],outer[6])
    panel(outer[6],beam[2],beam[3])
    panel(outer[6],beam[3],outer[5])
    panel(inner,beam[3],beam[4],mid)
    panel(mid,beam[4],beam[5])
    panel(mid,beam[5],beam[6],rim)
    panel(rim,beam[6],hip)
    panel(hip,beam[6],ankle)
    belt = [(0,445,1915.5),(257,445,1900.5),(430,453,1864),
            (557,462,1816),(655,460,1756),(707,432,1711),(753,424,1662)]
    strip('paint',beam,belt)
    panel(beam[6],belt[6],ankle)

    if works:
        from r56_jcw import apron
        return apron(pair,add,across,strip,belt,ankle,foot,front_floor)

    # The centre of the lower inlet lies behind both the beam and the
    # splitter. A separate swept recess carries each round fog lamp.
    top = [(0,414,1884),(324,414,1863),(410,407,1834),(443,383,1812)]
    lower = [(0,257,1875),(324,257,1854),(405,279,1827),(434,328,1815)]
    high = [(0,386,1867),(378,379,1816)]
    low = [(0,282,1860),(378,295,1808)]
    strip('paint',belt[:3],top[:3])
    panel(belt[2],top[2],top[3],belt[3])
    strip('trim',top[:2],high)
    pair('trim',top[1],high[1],top[2])
    pair('trim',top[2],high[1],top[3])
    strip('trim',high,low)
    pair('trim',high[1],low[1],lower[3],top[3])
    strip('trim',low,lower[:2])
    pair('trim',low[1],lower[1],lower[2],lower[3])

    def pad(x,y,lift=0):
        return x,y,1751-.517*(x-614)+.09*(y-390)+lift
    a,b,c,d,e,f = [pad(x,y) for x,y in [
        (542,444),(655,444),(687,392),(660,323),(545,318),(506,382)]]
    panel(a,f,e,d,c,b)
    pair('fog',*[pad(x,y,5) for x,y in [(665,391),(650,428),(613,444),
        (576,428),(561,391),(576,354),(613,338),(650,354)]])
    panel(belt[3],top[3],f,a)
    panel(belt[3],a,b,belt[4])
    panel(top[3],lower[3],f)
    panel(f,lower[3],e)
    panel(belt[4],b,belt[5])
    panel(belt[5],b,c)
    corner = (712,336,1685)
    panel(c,d,corner,belt[5])
    panel(belt[5],corner,belt[6])
    panel(belt[6],corner,ankle)
    panel(corner,foot,ankle)

    lip = [(0,209,1907),(324,209,1886),(426,224,1843),(543,239,1796),(661,269,1715)]
    strip('paint',lower[:3],lip[:3])
    panel(lower[2],lip[2],lip[3],lower[3])
    panel(lower[3],lip[3],e)
    panel(e,lip[3],lip[4],d)
    panel(d,lip[4],corner)
    panel(corner,lip[4],foot)
    inner_skirt,outer_skirt = (399,184,1731),(643,166,1681)
    add('trim',lip[0],mirror(inner_skirt),inner_skirt)
    pair('trim',lip[0],inner_skirt,lip[1])
    pair('trim',lip[1],inner_skirt,lip[2])
    pair('trim',lip[2],inner_skirt,lip[3])
    pair('trim',lip[3],inner_skirt,outer_skirt,lip[4])
    pair('trim',lip[4],outer_skirt,foot)
    pair('trim',outer_skirt,front_floor,foot)
    pair('trim',inner_skirt,front_floor,outer_skirt)
    across('trim',front_floor,inner_skirt)
