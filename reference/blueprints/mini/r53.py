"""R53 Cooper S, facelift. Measurements in mm from the two axle centres.
Use the common manual for the roof and the Cooper S drawings for the ends.
"""
from r_series import back, mirror, plane, intersect, level


def heel(front,ground):
    # Roll up the lower lip just before it meets the tyre opening.
    return 205 if front else 227


def arches():
    front = [
        (765,216,1633),(792,442,1633),(831,618,1541.077),
        (844,722,1365),(844,741,1233.5),(844,722,1102),
        (844,618,925.924),(813,442,834.05),(802,298,834.05)]
    rear = [
        (780,251,1633),(806,442,1633),(834,618,1541.077),
        (844,722,1365),(844,741,1233.5),(844,722,1102),
        (840,618,925.924),(813,442,834.05),(802,298,834.05)]
    return front,rear


def flank():
    toe = (715,934,738)
    waist = (831,719,738)
    hip = (825,719,-822)
    door = (756,897,738)
    shoulder = (705,961,-1277)
    # Continue the long door crease right into the rear quarter.
    side = plane(hip,waist,door)
    crease = intersect(level(side,710,-1238),level(side,760,-1238),
                       plane(door,toe,shoulder))
    return toe,waist,hip,door,crease,shoulder


def cabin(toe):
    def side(y,d):
        return back(715-.399*(y-934)-.0004*(d+738),y,d)
    def rail(x,d):
        return back(x,1416-.383*(x-366)-.001*(d-212),d)

    cowl = [(0,939,930),(412,933,885),toe]
    first,last = rail(553,-327),rail(553,1156)
    leading = side(1314,-357)
    trailing = intersect(side(1300,1213),side(1350,1213),plane(first,last,leading))
    fore,aft = back(0,1403,-398),back(0,1400,1223)
    a = rail(366+(.001*523+13*523/610)/.383,-311)
    b = rail(366,212)
    c = rail(366+(16*890/1011-.001*890)/.383,1102)
    top = [(0,1332,509),(412,1329,399),leading]
    middle = [(0,1115,776),(412,1115,696),side(1115,-567)]
    header = [back(0,1321,1322),back(400,1322,1247),back(471,1317,1232)]
    bow = [back(0,1147,1471),back(400,1147,1417),back(513,1147,1390)]
    sill = [back(0,972,1578),back(400,972,1546),back(551,972,1521)]
    base = side(972,1488)
    glass = [side(948,-591),side(1299,-269),side(1301,1108),
             side(1279,1150),side(1042,1319),side(987,1324)]
    rim = first,last,fore,aft,a,b,c,trailing
    return cowl,rim,top,middle,header,bow,sill,base,glass


def wing(pair,across,band):
    # A shallow raised blade stands just proud of the rear window.
    root = [back(296,1361,1189),back(491,1349,1144)]
    tip = [back(309,1408,1409),back(456,1395,1366)]
    edge = [back(309,1384,1409),back(456,1374,1366)]
    underside = [back(296,1333,1194),back(491,1323,1144)]
    for a,b in ((root,tip),(tip,edge),(edge,underside),(underside,root)):
        across('wing',a[0],b[0])
        band('wing',a,b)
    pair('wing',tip[1],root[1],underside[1],edge[1])


def mirrors():
    rim = [(777,943,398),(787,1004,396),(855,1035,377),
           (931,1017,354),(962,960,348),(896,903,353)]
    cap = [(795,949,479),(822,1006,464),(918,999,428),(902,934,425)]
    mount = [(704,875,378),(704,921,451),(704,875,510)]
    return rim,cap,mount


def rear_body(pair,add,across,band,sill,base,shoulder,crease,rear,rear_floor):
    foot,ankle,hip,arch = rear[:4]
    def panel(*pts):
        pair('paint',*pts)

    # Bend the inner and outer lamp planes at the same line through
    # the lens. Its lower corners sit much closer to the belt than on R56.
    def fold(y):
        return 652+.044*(y-660)
    def seat(x,y):
        return back(x,y,1670-.26*(y-660)-.174*(x-550)-1.096*max(0,x-fold(y)))
    def hatch(x,y):
        return back(x,y,-seat(563,946)[2]-.044*(x-563)
                    -(.26+.13*74/329)*(y-946))

    top = [hatch(0,946),seat(563,946),seat(fold(946),946),seat(708,946)]
    bottom = [seat(489,617),seat(fold(617),617),seat(718,617)]
    brow = [back(0,961,1593),back(400,961,1575.4)]
    band('paint',sill[:2],brow)
    panel(sill[1],sill[2],brow[1])
    panel(brow[0],brow[1],top[1],top[0])
    panel(brow[1],sill[2],top[1])
    panel(sill[2],top[2],top[1])
    panel(sill[2],base,top[3],top[2])

    a,b,c,d,e,f,h,i,j,k,l,m,n = [seat(x,y) for x,y in [
        (552,686),(564,752),(597,863),(610,896),(fold(908),908),
        (679,896),(688,853),(698,798),(708,697),
        (694,648),(fold(640),640),(585,638),(557,652)]]
    pair('tail',a,b,c,d,e,l,m,n)
    pair('tail',e,f,h,i,j,k,l)
    A,B,C = top[1:]
    G,F,E = bottom
    U = seat(755,846)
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
    panel(f,C,U,h)
    panel(h,U,i)
    panel(U,E,i)
    panel(i,E,j)
    panel(j,E,k)
    panel(k,E,l)
    panel(E,F,l)

    # Short beltline return below the black pillar, then a broad rolled
    # shoulder down to the rear wheel. The lens never floats on the flank.
    panel(base,shoulder,crease,C)
    panel(C,crease,U)
    panel(U,crease,arch)
    panel(U,arch,hip)
    panel(E,U,hip)

    # The painted handle projects over a recessed number plate. Its base
    # is the top edge of the stamping, so no painted panel sits behind it.
    handle = [hatch(188,881),hatch(271,872),hatch(314,839)]
    crown = [back(207,859,1683),back(281,850,1675)]
    lip = [back(207,822,1700),back(282,819,1689),hatch(321,814)]
    pair('paint',hatch(0,881),handle[0],crown[0])
    add('paint',hatch(0,881),crown[0],mirror(crown[0]))
    across('paint',crown[0],lip[0])
    band('paint',handle[:2],crown)
    band('paint',crown,lip[:2])
    pair('paint',handle[1],handle[2],crown[1])
    pair('paint',crown[1],handle[2],lip[2],lip[1])
    def recess(x,y,offset=0):
        return back(x,y,1622+.238*(804-y)+offset)
    inset = recess(289,804)
    across('trim',lip[0],inset)
    pair('trim',lip[0],lip[1],inset)
    pair('trim',lip[1],lip[2],inset)
    pocket = [recess(226,674),recess(278,695)]
    across('paint',inset,pocket[0])
    panel(pocket[0],inset,pocket[1])
    across('grille',recess(253,797,5),recess(253,685,5))
    rim = [hatch(227,658),hatch(280,679),hatch(323,744)]
    across('paint',pocket[0],rim[0])
    band('paint',pocket,rim[:2])
    panel(pocket[1],rim[2],rim[1])
    panel(inset,lip[2],rim[2],pocket[1])

    # Follow the radius at the lower corners of the hatch. The bumper
    # projects past this edge by 68 mm at the car centreline.
    apron = [back(0,590,1712),back(387,590,1700),back(446,592,1697),
             back(473,603,1696),G]
    panel(top[0],A,handle[0],hatch(0,881))
    panel(A,handle[1],handle[0])
    panel(handle[1],A,handle[2])
    panel(handle[2],A,lip[2])
    panel(lip[2],A,G,rim[2])
    panel(rim[2],G,rim[1])
    panel(rim[1],G,apron[1])
    panel(rim[0],rim[1],apron[1])
    panel(rim[0],apron[1],apron[0])
    add('paint',mirror(rim[0]),rim[0],apron[0])
    panel(G,apron[2],apron[1])
    panel(G,apron[3],apron[2])
    # Keep the recessed hatch seal behind the apron, independent of the lamp plane.
    def return_panel(x,y):
        return back(x,y,-G[2]-.174*(x-G[0])+.49*(G[1]-y))
    shut = [back(0,582,1704),back(387,582,1692),back(448,584,1690),back(481,595,1691)]
    band('trim',apron[:4],shut)
    pair('trim',apron[3],G,shut[3])

    # Broad painted beam between the hatch step and the two openings
    # flanking the central pair of outlets on the Cooper S.
    ledge = [back(0,564,1755),back(385,564,1731),back(470,564,1718.22),
             return_panel(590,564),back(752,566,1632)]
    band('paint',shut[:2],ledge[:2])
    panel(shut[1],shut[2],ledge[1])
    panel(shut[2],ledge[2],ledge[1])
    panel(shut[2],shut[3],ledge[2])
    panel(shut[3],G,ledge[2])
    panel(G,ledge[3],ledge[2])
    panel(G,F,ledge[3])
    panel(F,E,ledge[4])
    panel(F,ledge[4],ledge[3])
    panel(E,hip,ledge[4])
    ridge = [back(0,535,1779.5),back(385,535,1755.5),back(590,531,1728),
             back(693,534,1679.5),back(765,542,1648)]
    band('paint',ledge[:3],ridge[:3])
    panel(ledge[2],ledge[3],ridge[2])
    panel(ledge[3],ridge[3],ridge[2])
    band('paint',ledge[3:],ridge[3:])
    panel(ledge[4],hip,ridge[4])
    panel(ridge[4],hip,ankle)
    belt = [back(0,455,1773),back(385,455,1749),back(589.36,451.12,1717.74),
            back(692.59,454,1678.92),ankle]
    band('paint',ridge,belt)

    # Recessed outer lips of the slotted panel. The centre rises over
    # the pipes. Keep the joining diagonal out of the two octagonal cuts.
    upper = [back(127,356,1762),back(360.91,356.09,1738.59),
             back(551.3,353.79,1709.57),back(595.85,335.12,1688.19)]
    lower = [back(133,320,1753),back(177,281,1734),
             back(361,281,1718),back(529.25,288.85,1696.31),back(569.92,300.2,1690.72)]
    panel(belt[0],belt[1],upper[0])
    add('paint',belt[0],upper[0],mirror(upper[0]))
    panel(belt[1],upper[1],upper[0])
    band('paint',belt[1:4],upper[1:])
    across('paint',upper[0],lower[0])
    pair('trim',upper[0],upper[1],lower[1],lower[0])
    pair('trim',upper[1],lower[2],lower[1])
    band('trim',upper[1:],lower[2:])
    edge = [back(127,312,1765),back(178,248,1755),
            back(354,248,1738),back(545.64,260.67,1710.97),back(631.61,299.03,1691.7)]
    across('paint',lower[0],edge[0])
    band('paint',lower,edge)
    panel(upper[-1],belt[3],edge[4],lower[-1])
    panel(belt[3],ankle,edge[4])
    panel(edge[4],ankle,foot)
    bottom = [back(0,185,1750),back(117,183,1746),back(186,183,1734),
              back(354,183,1716),back(545,198,1688),foot]
    add('trim',mirror(edge[0]),edge[0],bottom[0])
    pair('trim',bottom[0],edge[0],bottom[1])
    band('trim',edge,bottom[1:])
    under = back(0,184,1622)
    for a,b in zip(bottom,bottom[1:]):
        pair('trim',a,b,rear_floor if a[0]>186 else under)
    pair('trim',bottom[3],rear_floor,under)
    add('trim',under,rear_floor,mirror(rear_floor))


def front_body(pair,add,across,band,cowl,door,waist,front,front_floor):
    def panel(*pts):
        pair('paint',*pts)
    def strip(tag,top,base):
        band(tag,top,base,True)

    foot,ankle,hip,arch,peak,back_edge = front[:6]
    # At the front axle the side of the wing is already turning down,
    # while its ridge is still above the main bonnet surface.
    valley = (409,822,1360)
    shoulder = (674,875,1360)
    outside = plane(cowl[2],door,shoulder)
    inside = plane(cowl[1],valley,shoulder)
    ridge = intersect(level(outside,600,1168),level(outside,700,1168),inside)
    fold = level(outside,763,1360)
    roll = (808,759,1360)
    over = level(plane(door,fold,roll),804,1168)
    root = level(plane(cowl[0],cowl[1],valley),197,1360)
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

    # The lamp is set well into the clamshell. The crease at x = 676
    # curves the outer arc towards the wheel and through the lower seam.
    def lamp(x,y):
        return x,y,1737-.394*(x-566)-.813*(y-577)-.14*max(0,x-676)
    def on_lamp(x,sheet):
        return intersect(lamp(x,720),lamp(x,850),sheet)
    B = lamp(560,832)
    # The supercharged car has a short, broad intake in the first
    # third of the clamshell, with a shallow ramp towards the windscreen.
    scoop = (183,833,1493)
    mouth = (222,781,1559)
    leading = (0,750,1725)
    valley_end = level(plane(valley,shoulder,B),387,1540)
    deck = (355,789,1665)
    across('paint',scoop,root)
    panel(root,scoop,mouth)
    panel(root,mouth,valley_end,valley)
    across('trim',mouth,scoop)
    add('paint',mirror(mouth),leading,mouth)
    panel(mouth,leading,deck,valley_end)

    a,b,c,d,e,f,g,h,i,j,k,l,m,n,o = [lamp(x,y) for x,y in [
        (498,683),(518,630),(546,596),(580,571),(624,563),(676,576),
        (716,592),(743,619),(751,665),(741,707),(716,756),(676,796),
        (619,821),(566,816),(510,787)]]
    pair('head',a,b,c,d,e,f,l,m,n,o)
    pair('head',f,g,h,i,j,k,l)
    A = on_lamp(455,plane(valley_end,deck,B))
    C = lamp(676,837)
    D,E = on_lamp(788,plane(shoulder,C,fold)),lamp(790,640)
    cheek,chin = lamp(408,598),lamp(448,562)
    inner,mid,rim = lamp(508,540),lamp(676,546),lamp(761,559)
    panel(A,cheek,a,o)
    panel(cheek,b,a)
    panel(cheek,chin,c,b)
    panel(chin,inner,c)
    panel(inner,d,c)
    panel(inner,e,d)
    panel(mid,f,e,inner)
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
    panel(valley_end,deck,A,B)
    panel(B,C,shoulder)
    panel(shoulder,C,D,fold)
    panel(fold,D,roll)
    panel(roll,D,arch)
    panel(arch,D,E)
    panel(arch,E,hip)
    panel(hip,E,rim)
    panel(deck,cheek,A)

    # The upper grille sits above the bumper, with two horizontal
    # bright ribs. The outer ends turn down on the inside of each lamp.
    outer = [(0,664,1779),(218,664,1780),(342,645,1776),cheek,chin,
             (437,525,1814),(394,499,1834),(0,499,1850)]
    opening = [(0,654,1795),(217,647,1792),(328,629,1790),
               (368,607,1792),(403,566,1805),(411,542,1816),
               (383,520,1830),(0,520,1841)]
    panel(leading,outer[0],outer[1],deck)
    panel(deck,outer[1],outer[2])
    panel(deck,outer[2],cheek)
    ridge = [(0,614,1808),(210,611,1805),opening[3]]
    step = [(0,601,1812),(210,598,1809),(379,594,1796)]
    slat = [(0,566,1826),(210,564,1823),opening[4]]
    footway = [(0,553,1830),(210,551,1827),(408,555,1811)]
    strip('surround',outer[:4],opening[:4])
    pair('surround',opening[3],step[2],outer[3])
    pair('surround',step[2],opening[4],outer[4],outer[3])
    pair('surround',opening[4],footway[2],outer[4])
    pair('surround',footway[2],opening[5],outer[5],outer[4])
    strip('surround',outer[5:],opening[5:])
    strip('trim',opening[:3],ridge)
    strip('surround',ridge,step)
    strip('trim',step,slat)
    strip('surround',slat,footway)
    strip('trim',footway[:2],[opening[-1],opening[-2]])
    pair('trim',footway[1],opening[-2],opening[5],footway[2])

    front_bumper(panel,pair,add,across,strip,outer,inner,mid,rim,hip,ankle,foot,front_floor)


def front_bumper(panel,pair,add,across,strip,outer,inner,mid,rim,hip,ankle,foot,front_floor):
    # The short snout has a wide painted shelf on each side of the
    # grille. It terminates at the front of the wheel-arch moulding.
    beam = [(0,465,1875.5),(266,465,1859),(432,464,1825.5),
            (599,469,1775.5),(703,479,1725.5),(749,490,1675.5)]
    panel(outer[7],beam[0],beam[1],outer[6])
    panel(outer[6],beam[1],beam[2],outer[5])
    panel(outer[5],beam[2],inner,outer[4])
    panel(inner,beam[2],beam[3])
    panel(inner,beam[3],mid)
    panel(mid,beam[3],beam[4])
    panel(mid,beam[4],beam[5],rim)
    panel(rim,beam[5],ankle)
    panel(rim,ankle,hip)

    # Swept lower intake and two separate round fog lamps. The opening
    # is wider and taller here than in the standard Cooper dimension plate.
    top = [(0,385,1869),(304,385,1848),(401,377,1824),(436,353,1814)]
    lower = [(0,254,1856),(304,254,1835),(385,263,1814),(433,277,1796)]
    top_in = [(0,367,1845),(388,361,1806)]
    low_in = [(0,272,1832),(388,276,1791)]
    strip('paint',beam[:3],top[:3])
    panel(beam[2],top[2],top[3])
    strip('trim',top[:2],top_in)
    pair('trim',top[1],top_in[1],top[2])
    pair('trim',top[2],top_in[1],top[3])
    strip('trim',top_in,low_in)
    pair('trim',top_in[1],low_in[1],lower[3],top[3])
    strip('trim',low_in,lower[:2])
    pair('trim',low_in[1],lower[1],lower[2],lower[3])

    def pad(x,y,lift=0):
        return x,y,1766-.428*(x-584)+.145*(y-354)+lift
    a,b,c,d,e,f = [pad(x,y) for x,y in [(495,414),(631,414),(661,354),
                                          (625,287),(514,283),(481,353)]]
    panel(a,f,e,d,c,b)
    pair('fog',*[pad(x,y,5) for x,y in [(626,354),(614,384),(584,396),
        (554,384),(542,354),(554,324),(584,312),(614,324)]])
    panel(beam[2],top[3],f,a)
    panel(beam[2],a,beam[3])
    panel(beam[3],a,b)
    panel(beam[3],b,beam[4])
    panel(beam[4],b,c)
    panel(top[3],lower[3],f)
    panel(f,lower[3],e)
    corner = (708,323,1696)
    panel(c,d,corner,beam[4])
    panel(beam[4],corner,beam[5])
    panel(beam[5],corner,ankle)
    panel(corner,foot,ankle)
    lip = [(0,211,1866),(304,211,1845),(400,211,1828),(531,220,1784),(651,239,1727)]
    strip('paint',lower[:3],lip[:3])
    panel(lower[2],lip[2],lip[3],lower[3])
    panel(lower[3],lip[3],e)
    panel(e,lip[3],lip[4],d)
    panel(d,lip[4],corner)
    panel(corner,lip[4],foot)
    inner_skirt,outer_skirt = (396,172,1717),(633,160,1670)
    add('trim',lip[0],mirror(inner_skirt),inner_skirt)
    pair('trim',lip[0],inner_skirt,lip[1])
    pair('trim',lip[1],inner_skirt,lip[2])
    pair('trim',lip[2],inner_skirt,lip[3])
    pair('trim',lip[3],inner_skirt,outer_skirt,lip[4])
    pair('trim',lip[4],outer_skirt,foot)
    pair('trim',outer_skirt,front_floor,foot)
    pair('trim',inner_skirt,front_floor,outer_skirt)
    across('trim',front_floor,inner_skirt)
