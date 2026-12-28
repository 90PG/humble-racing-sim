"""Coupe and convertible panel details. X across, Y up, Z forward, in mm."""


def kidneys(body, lens, brow):
    # 2009 coupe p. 24, 2011 coupe and M3 elevations. The LCI has a taller
    # outer corner. The pre-LCI/M3 rim instead tapers into the bonnet edge.
    if body.lci:
        rim = [(9,669),(23,700),(68,717),(185,721),(331,712),(359,666),
               (329,586),(248,544),(54,539),(12,572)]
        opening = [(21,661),(33,691),(71,703),(186,707),(322,699),(345,660),
                   (317,598),(244,564),(58,558),(23,585)]
    else:
        # The bumper and bonnet end slightly lower on the V8.
        drop = 10 if body.m else 0
        rim = [(5,633),(26,699),(168,714),(326,701),(348,687),
               (329,608),(258,549),(181,539),(72,539),(14,573)]
        opening = [(21,634),(34,683),(164,700),(306,691),(326,680),
                   (308,610),(242,565),(168,557),(65,559),(37,574)]
        rim,opening = [[(x,y-drop) for x,y in row] for row in (rim,opening)]
    _,base,z = lens[0]
    pitch = (brow[0][2]-z)/(brow[0][1]-base)
    rake = (lens[1][2]-z)/lens[1][0]
    def skin(mat,points,offset):
        body.face(mat,*[(x,y,z+rake*x+pitch*(y-base)+offset) for x,y in points],
                  outward=(0,0,1))
    skin('metal',rim,5)
    skin('grille',opening,8)


# Intersections of the side returns with the frontmost edge of each
# taillight in the rear elevation. From the bottom to the shoulder,
# going up the outside corner, in body-local mm.
RETURNS = {
    ('e92','early'): ((769,767,-2057),(767,797,-2025),(761,848,-1983),(750,875,-1985),(722,901,-2060)),
    ('e93','early'): ((768.716,767,-2057),(772.361,799,-2026),(772.599,862,-1988),(769,889,-1984),(718,913,-2061)),
    ('e92','LCI'):   ((787.672,762,-2039),(790.622,790,-2011),(791.753,844,-1979),(786,872,-1993),(754,902,-2080)),
    ('e93','LCI'):   ((783.138,763,-2056),(786.631,794,-2024),(788.018,848,-1990),(786,880,-1983),(756,909,-2054)),
    ('e92','M3'):    ((778.991,754,-2076.46),(792.17,791,-2017),(798.77,842,-1985),(795.85,866,-1996),(730,889,-2111)),
    ('e93','M3'):    ((776.249,753,-2073.93),(786.55,796,-2027),(792.13,844,-1998),(792.05,874,-1994),(727,902,-2050)),
}


# Height of the straight lower edge and three points along the radius.
LID = {
    ('e92','early'): (672,((425,677),(456,694),(477,716))),
    ('e93','early'): (666,((425,673),(456,690),(477,716))),
    ('e92','LCI'):   (675,((425,680),(464,696),(484,716))),
    ('e93','LCI'):   (673,((425,679),(464,696),(484,716))),
    ('e92','M3'):    (666,((425,671),(456,685),(480,716))),
    ('e93','M3'):    (666,((425,671),(456,685),(480,716))),
}


# Four points along the shelf from the lid to the flank, then two
# shared points on the lower lens edge. The first two panels below
# the lamp lie in one plane, turning towards the flank at a2–bend.
SHELF = {
    ('e92','early'): ((494.08, 670.03, -2314.96),(541.63, 679.56, -2284.57),(687.84, 673.66, -2199.9),
                     (790, 630, -2093),(624.42, 750.16, -2217.83),(698.77, 751.02, -2173.82)),
    ('e92','LCI'): ((494.73, 673.0, -2315.03),(538.94, 680.36, -2284.972),(689.07, 676.64, -2188.17),
                     (793, 630, -2093),(609.98, 744.11, -2227.139),(696.68, 745.09, -2170.662)),
    ('e92','M3'): ((492.97, 664.03, -2324.91),(535.962, 675.594, -2287.842),(674.16, 670.409, -2180.611),
                     (780, 629, -2084),(623.57, 740.13, -2200.774),(694.14, 739.93, -2145.328)),
    ('e93','early'): ((494.17, 664.08, -2315.0),(539.9, 674.76, -2282.63),(683.03, 671.83, -2188.77),
                     (794, 625, -2100),(622.93, 746.07, -2212.88),(698.75, 746.21, -2162.83)),
    ('e93','LCI'): ((494.44, 671.02, -2315.03),(542.93, 678.63, -2282.6),(688.01, 675.08, -2188.94),
                     (791, 630, -2093),(611.08, 744.1, -2229.84),(698.36, 745.06, -2173.1)),
    ('e93','M3'): ((492.06, 664.02, -2324.85),(539.753, 675.949, -2287.482),(672.105, 670.176, -2191.047),
                     (780, 629, -2084),(624.58, 740.11, -2212.993),(694.92, 739.95, -2161.199)),
}


def boot(body, bumper, floor, apron):
    """Lid, inner lamps and fixed quarters use one continuous aperture.
    The E93 rear module rotates as one piece, including the plate.
    """
    m,late,cab = body.m,body.lci,body.open
    # The inner lens stops above the lower step. The oblique cut runs
    # from the lower lens step to the character line.
    a = 8*m
    base = 748 if late else 740 if m else 746 if cab else 749
    low = 796 if late else 783 if m else 785 if cab else 788
    high = 923 if late else 910 if m else 916
    x = 520 if late else 510 if m else 504
    variant = 'LCI' if late else 'M3' if m else 'early'
    lip,tip,turn,point,shoulder = RETURNS[body.code[:3],variant]
    inner_edge = (x-14,base)
    a0,a1,a2,side_return,heel,bend = SHELF[body.code[:3],variant]
    outer = [None,heel,bend,lip]
    if variant == 'early' and not cab:
        # One uninterrupted flank from the outer lamp to the wheel opening.
        lip = outer[-1] = (777,766,-2046)
        tip = lip
        turn = (769.864,846,-1986)
        inner_edge = (491,750)
        point = (758,878,-1987)
    if not cab:
        # All fixed-roof E92s share the same lid above the plate. The
        # outer end of the roll intersects the lamp return at x = 593.
        # Keep the four corners of each bevel on one plane.
        top = [(0,981-a,-2347),(342,974-a,-2309.699),(593,966.174-a,-2228.842)]
        deck = [(0,1017-a,-2321),(342,1010-a,-2283.699),
                (620,987-a,-2204.495),(634.438,975.777-a,-2192.338),
                (741.719,915.921-a,-1946.81)]
        # The taller LCI lens meets the same two planes under the roll.
        if late:
            corner = (593,923,-2230.506)
            rise = [corner,(702.486,925,-2134.959),(737.309,903,-2075),point]
        else:
            corner = (593,916-a,-2230.776)
            rise = [corner,(687.956,916.844-a,-2147.942),(722.164,898-a,-2069),point]
    else:
        corner = (x+54,high,-2261-a)
        top = [(0,969-19*m,-2347-a),(342,964-14*m,-2320-a),
               (586,939-8*m,-2269-a)]
        rise = [corner,(691 if late else 657,high-1,-2165-a),shoulder,point]
        # Shoulder, rounded rolled edge and vertical rear pressing. The centre
        # is nearly vertical below the rolled edge (BMW side path 682).
        # Run the shoulder directly to the moving cover, keeping the
        # original opening clear for the folded shells and lift cylinders.
        drop = 12+5*m
        k = 954.953 if m else 960.606 if late else 957.218
        deck = [(0,1017-drop,-2321+a),(342,1010-drop,-2299+a),
                (505,1001-drop,-2268+a),(586,993-drop,-2245+a),
                (650,k,-2140),(702,1016,-1927)]
        # Use a single plane from the top of the lens to the rolled lip.
        # The joint to the movable lid has to lie on the same plane as
        # the fixed quarter, otherwise its diagonal catches a hard glint.
        if m:
            peak = (657,909)
        elif late:
            corner = (574,924,-2261)
            rise[2] = (754,911,-2100)
            peak = (687,926)
        else:
            # Longer shoulder on the open pre-LCI E93.
            rise[2] = (718,914,-2061)
            peak = (651,919)
        # Match the two edges of the centre roll, including the stop lens.
        deck[1] = (342,deck[1][1],deck[0][2]+top[1][2]-top[0][2])
        # Intersect the quarter with the vertical face and the roll.
        # On both sides of the seam the top edge must be a straight line.
        rake = .60 if late else .90
        def pressing(u,h):
            return u,h,corner[2]+rake*(u-corner[0])+.345*(h-corner[1])
        rise[1] = pressing(*peak)
        across = (corner[2]-top[1][2])/(corner[0]-342)
        def meet(p,h):
            u = 342+(p[2]-pressing(342,h)[2])/(rake-across)
            return pressing(u,h)
        top[-1] = meet(top[1],946-8*m)
        roll_pitch = (deck[1][2]-top[1][2])/(deck[1][1]-top[1][1])
        h = deck[3][1]
        roll_z = top[-1][2]+roll_pitch*(h-top[-1][1])
        run = (top[-1][2]-top[1][2]-roll_pitch*(top[-1][1]-top[1][1]))/(top[-1][0]-342)
        u = top[-1][0]+(roll_z-pressing(top[-1][0],h)[2])/(rake-run)
        deck[3] = pressing(u,h)
        deck[4] = pressing(*deck[4][:2])
    # The lid pressing is common to the two body styles. Keep the lower
    # corners and inner lens on the same plane as the plate surround.
    lip = [(0,875-6*m,-2345-a*cab)]
    lip.append((336,lip[0][1],lip[0][2]+(top[1][2]-top[0][2])*336/342))
    # Sampled in the rear elevation from the axle datum. The outer end
    # of each arc is the actual lamp vertex, shared with the fixed wing.
    sill,arc_xy = LID[body.code[:3],variant]
    slope = (lip[1][2]+2336+a+28*.21)/(lip[1][1]-sill)
    def cheek(u,h):
        return (u,h,-2336-a+.21*(u-364)+slope*(h-sill))
    # Match the lid edge to the crown in plan. The centre lands directly
    # on the projecting bumper, with no intervening strip.
    crown = bumper[-1]
    bow = bumper[1][2]-bumper[0][2]
    rim = cheek(364,sill)
    bottom = [(0,sill,rim[2]-bow),rim]
    arc = [rim,*(cheek(*pt) for pt in arc_xy),cheek(*inner_edge)]
    outer[0] = arc[-1]
    step = cheek(x,(795 if cab else 797) if late else low)
    # The top of the bumper falls away from the quarter-panel seam,
    # then flattens towards the sharp outer edge. Each pair gives the
    # fraction of plan travel and height drop at the bend. Shorten the
    # inboard run around the corner so the highlight follows the flank.
    sweep = (727,a2[1]-6,a2[2]+44)
    ledge = [a0,a1,a2,sweep,crown]
    profile = [(.30,.60),(.30,.60),(.29,.60),(.26,.61),(.19,.54),(.23,.59)]
    shelf = []
    for (x,y,z),(u,h,w),(run,drop) in zip(bottom+ledge[:-1],bumper[:-1],profile):
        shelf.append((x+run*(u-x),y+drop*(h-y),z+run*(w-z)))
    shelf.append(crown)
    body.strip('paint',bumper,shelf)
    body.strip('paint',shelf[:2],bottom)
    body.face('paint',shelf[1],shelf[2],a0,rim)
    body.fan('paint',a0,arc)
    body.strip('paint',shelf[2:],ledge)
    body.strip('paint',ledge[:3],outer[:3])
    body.face('paint',a2,sweep,outer[3],bend)
    body.face('paint',sweep,crown,outer[3])
    body.face('tail',outer[0],outer[1],rise[1],corner,step)
    body.face('tail',outer[1],outer[2],rise[2],rise[1])
    body.face('tail',outer[2],outer[3],tip,rise[3],rise[2])
    if not cab:
        body.face('paint',corner,top[-1],deck[2],deck[3],rise[1])
        body.face('paint',*rise[1:],deck[-1],deck[3])
    else:
        body.face('paint',corner,top[-1],deck[4],rise[1])
        body.face('paint',top[-1],deck[3],deck[4])
        # Follow the kink in the lens instead of triangulating over it.
        if late:
            body.face('paint',rise[1],rise[2],deck[4])
            body.face('paint',rise[2],rise[3],deck[4])
        else:
            body.face('paint',*rise[1:],deck[4])
        body.face('paint',rise[-1],deck[-1],deck[4])
    body.lamp_turn = turn

    first = len(body.faces)
    # The recess has a shallow lip at the top, a broad lower chamfer and
    # sloping cheeks, ending before the short inboard lamp.
    opening = [(0,695,rim[2]-bow+1),(284,695,rim[2]-bow*80/364+1),lip[1],lip[0]]
    inner = [(0,722,-2282-a),(266,722,-2282-a),
             (296,862-6*m,-2282-a),(0,862-6*m,-2282-a)]
    body.strip('paint',bottom,opening[:2])
    body.face('paint',rim,opening[1],lip[1])
    body.strip('paint',opening,inner)
    body.face('paint',*inner)
    body.face('metal',(0,736,-2286-a),(251,736,-2286-a),
              (251,853-6*m,-2286-a),(0,853-6*m,-2286-a),outward=(0,0,-1))
    toe = cheek(357,low+6)
    nose = cheek(378+5*m,high-48)
    elbow = (431,high-9)
    tangent = cheek(351+5*m,low+25)
    lower = cheek(379,low)
    if late:
        toe = cheek(368,803 if cab else 806)
        nose = cheek(397,892)
        elbow = (436,915)
        tangent = cheek(362,low+25)
        lower = cheek(381,798 if cab else 802)
    elif not cab:
        nose = cheek(385,873-a)
        tangent = cheek(351,810-a)
        elbow = (415,903-a)
    elif not m:
        nose = cheek(385,874)
        elbow = (434,901)
    u,h = elbow
    if not cab:
        # Keep the lamp elbow on the plane from the roll to the corner.
        t = (u-top[1][0])/(corner[0]-top[1][0])
        pitch = (top[-1][2]-corner[2])/(top[-1][1]-corner[1])
        level = top[1][1]+t*(corner[1]-top[1][1])
        elbow = (u,h,top[1][2]+t*(corner[2]-top[1][2])+pitch*(h-level))
    else:
        elbow = (u,h,lip[1][2]+(u-336)*(corner[2]-lip[1][2])/(corner[0]-336))
    body.face('paint',lip[1],nose,toe,rim)
    body.face('paint',rim,toe,step,*reversed(arc[1:]))
    body.face('tail',toe,lower,step,corner,elbow,nose,tangent)
    body.split(toe,step,lower)
    body.split(nose,toe,tangent)
    body.face('paint',lip[0],lip[1],top[1],top[0])
    # One broad panel above the inner lamp, up to the rolled edge.
    body.face('paint',lip[1],nose,elbow,corner,top[-1],top[1])
    if cab:
        del deck[2]
    roll = deck[1:3]
    body.face('paint',top[1],top[-1],*reversed(roll))
    if cab:
        # The convertible carries the lamp in the rolled edge of the
        # moving lid. Split the actual skin at both ends of the lens.
        def end(row,width):
            return tuple(a+(b-a)*width/342 for a,b in zip(*row[:2]))
        lower,upper = end(top,205),end(deck,188)
        body.split(top[0],top[1],lower)
        body.face('stop',top[0],lower,upper,deck[0])
        body.face('paint',lower,top[1],deck[1],upper)
        body.stop_edge = upper
    else:
        body.strip('paint',top[:2],deck[:2])
    body.module.update(range(first,len(body.faces)))
    body.deck = deck
    body.rear_side = [floor,apron,crown,side_return,
                      outer[-1],tip,rise[-1],deck[-1]]


def deck_skin(body,back):
    # The boot sides follow the C-pillar return, staying distinct from the
    # shoulders of the quarters. Keep the front of the E93 cover wide
    # enough to pass the stacked shells.
    edge = body.deck
    outer = edge[-1] if body.open else (628,1026,-1899.539)
    join = 2
    first = len(body.faces)
    if body.open:
        body.face('paint',edge[0],body.stop_edge,edge[1],back[1],back[0])
    else:
        body.face('paint',edge[0],edge[1],back[1],back[0])
    roll = edge[1:join+1]
    body.face('paint',*roll,outer,back[1])
    body.face('paint',back[1],outer,back[-1])
    body.module.update(range(first,len(body.faces)))
    if body.open:
        body.face('paint',*edge[join:])
        return
    body.face('paint',outer,*edge[join:])
    body.face('paint',outer,edge[-1],back[-1])
