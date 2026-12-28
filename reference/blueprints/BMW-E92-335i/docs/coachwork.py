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
    ('e92','M3'):    ((778.991,754,-2055),(786.753,791,-2017),(791.819,842,-1985),(787,866,-1996),(730,889,-2111)),
    ('e93','M3'):    ((776.249,753,-2065),(783.621,796,-2027),(788.118,844,-1998),(787,874,-1994),(727,902,-2050)),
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
    bottom = [(0,671,-2347-a),(364,671,-2336-a),(443,681,-2318-a),
              (x-14,base,-2300-a)]
    coupe = not (m or late or cab)
    step = (x,low,-2297-a)
    corner = (x+54,high,-2261-a)
    top = [(0,981-19*m-12*cab,-2347-a),(342,974-14*m-10*cab,-2320-a),
           (501,956-10*m-6*cab,-2296-a),(586,939-8*m,-2269-a)]
    lip,tip,turn,point,shoulder = RETURNS[body.code[:3], 'LCI' if late else 'M3' if m else 'early']
    outer = [(x-14,base,-2300-a),(615,base,-2227-a),
             (696 if late else 683,base,-2141-a),
             (762 if late else 745,base+3,lip[2]-34),lip]
    rise = [corner,(691 if late else 657,high-1,-2165-a),shoulder,point]
    # Shoulder, rounded rolled edge and vertical rear pressing. The centre
    # is nearly vertical below the rolled edge (BMW side path 682).
    drop = 12 if cab else 0
    deck = [(0,1017-drop,-2321+a),(342,1010-drop,-2299+a),
            (505,1001-drop,-2268+a),(586,993-drop,-2245+a),
            (655,981-drop,-2151),(705,974-drop,-2050),
            (750,955-drop,-1950)]
    if m and not cab:
        # The detachable factory lip lands over a finished painted surface.
        deck[:5] = [(x,h,-z) for (x,_,_),h,z in
                    zip(deck,[1006,1004,996,985,975],[2363,2357,2342,2329,2237])]
        top = [(x,y,z-4) for (x,y,_),(_,_,z) in zip(top,deck)]
    elif m:
        deck = [(x,y-5,z) for x,y,z in deck]
    # Only the side return needs a station between bumper and lamp.
    side_return = (body.rx+5,666,body.rz+39)
    if cab:
        # Run the shoulder directly to the moving cover, keeping the
        # original opening clear for the folded shells and lift cylinders.
        k = 954.953 if m else 960.606 if late else 957.218
        deck[4:] = [(650,k,-2140),(702,1016,-1927)]
        if not (m or late):
            side_return = (790,666,-2046)
    if coupe:
        outer[1:4] = [(624,750,-2236),(698,751,-2163),(754,754,-2086)]
        side_return = (809.319,666,-2046)
        # One uninterrupted flank from the outer lamp to the wheel opening.
        lip = outer[-1] = (777,766,-2046)
        tip = lip
        turn = (769.864,846,-1986)
        corner = (593,916,-2230.776)
        outer[0] = bottom[3] = (491,750,-2289.006)
        step = (504,788,-2279.260)
        rise = [corner,(687.956,916.844,-2147.942),(722.164,898,-2069),(758,878,-1987)]
        top[1:] = [(342,974,-2309.699),(600,953,-2223.246)]
        # Intersection of the three planes at the shoulder. The outer
        # strip runs directly to the C-pillar without a mid-span fan.
        deck[1] = (342,1010,-2297.524)
        bottom[1:3] = [(364,671,-2343.889),(443,681,-2315.15)]
        deck[2:] = [(620,987,-2204.495),
                    (634.438,975.777,-2192.338),(741.719,915.921,-1946.810)]
    elif not m:
        # Use a single plane from the top of the lens to the rolled lip.
        # The joint to the movable lid has to lie on the same plane as
        # the fixed quarter, otherwise its diagonal catches a hard glint.
        if late:
            bottom[3] = outer[0] = (510,749,-2299)
            outer[1:4] = [(597,744,-2248),(672,742,-2121),(775,753,-2080)]
            step = (520,795 if cab else 797,-2295)
            corner = (574,924,-2261)
            rise[2] = (754,911,-2100) if cab else (748,908,-2110)
            peak = (687,926)
        else:
            # Longer shoulder on the open pre-LCI E93.
            outer[3] = (757,747,-2081)
            rise[2] = (718,914,-2061)
            peak = (651,919)
        def pressing(x,y):
            return x,y,corner[2]+(.60 if late else .90)*(x-corner[0])+.345*(y-corner[1])
        rise[0:2] = [corner,pressing(*peak)]
        top[2:] = [(501,957-6*cab,-2280),pressing(586,946)]
        deck[3:5] = [pressing(*p[:2]) for p in deck[3:5]]
    crown = bumper[-1]
    if m:
        # Loading shelf behind the crown, returning under the outer lens.
        side_return = (784,652,-2047)
        sill = [(0,656,-2351),(364,656,-2340),(455,660,-2317),
                (610,660,-2250),(691,657,-2165),(754,650,-2076),side_return]
        body.strip('paint',bumper,sill)
        bumper = sill
    # Span the apron directly to the lamp and the moving lid perimeter.
    body.strip('paint',bumper[:3],bottom[:3])
    body.face('paint',bumper[2],outer[0],bottom[2])
    body.strip('paint',bumper[2:6],outer[:4])
    body.face('paint',bumper[5],bumper[6],side_return,outer[4],outer[3])
    body.face('tail',outer[0],outer[1],rise[1],corner,step)
    body.face('tail',outer[1],outer[2],rise[2],rise[1])
    body.face('tail',outer[2],outer[3],outer[4],tip,rise[3],rise[2])
    if coupe:
        body.face('paint',corner,top[-1],deck[2],deck[3],rise[1])
    else:
        body.face('paint',corner,top[-1],deck[4],rise[1])
        body.face('paint',top[-1],deck[3],deck[4])
    if coupe:
        body.face('paint',*rise[1:],deck[-1],deck[3])
    elif cab:
        # Follow the kink in the lens instead of triangulating over it.
        if late:
            body.face('paint',rise[1],rise[2],deck[4])
            body.face('paint',rise[2],rise[3],deck[4])
        else:
            body.face('paint',*rise[1:],deck[4])
        body.face('paint',rise[-1],deck[-1],deck[4])
    else:
        body.strip('paint',rise[1:],deck[4:])
    body.lamp_turn = turn

    first = len(body.faces)
    # The recess has a shallow lip at the top, a broad lower chamfer and
    # sloping cheeks, ending before the short inboard lamp.
    lip = [(0,875-6*m,-2345-a),(336,872-6*m,-2321-a)]
    if coupe:
        lip[1] = (336,872,-2325.852)
    inner = [(0,722,-2282-a),(260,722,-2282-a),(296,862-6*m,-2282-a),(0,862-6*m,-2282-a)]
    body.face('paint',bottom[0],bottom[1],inner[1],inner[0])
    body.face('paint',bottom[1],lip[1],inner[2],inner[1])
    body.face('paint',inner[2],lip[1],lip[0],inner[3])
    body.face('paint',*inner)
    body.face('metal',(0,736,-2286-a),(251,736,-2286-a),
              (251,853-6*m,-2286-a),(0,853-6*m,-2286-a),outward=(0,0,-1))
    toe = (357,low+6,-2322-a)
    nose = (378+5*m,high-48,-2312-a)
    elbow = (431,high-9,-2297-a)
    if coupe:
        # Common plane around the inboard lens and the plate shoulder.
        toe = (357,794,-2329.341)
        elbow = (415,903,-2294.215)
        nose = (385,873,-2308.743)
    elif late:
        toe = (368,803 if cab else 806,-2322)
        nose = (397,892,-2302)
        elbow = (436,915,-2289)
    elif cab and not m:
        nose = (385,874,-2312)
        elbow = (434,901,-2299)
    body.face('paint',lip[1],nose,toe,bottom[1])
    body.face('paint',bottom[1],toe,step,bottom[3],bottom[2])
    tangent = (362 if late else 351+5*m,low+25,-2322-a)
    if coupe:
        tangent = (351,810,-2329.211)
    lower = (379,low,-2322.55 if coupe else -2318-a)
    if late:
        lower = (381,798 if cab else 802,-2320)
    body.face('tail',toe,lower,step,corner,elbow,nose,tangent)
    body.split(toe,step,lower)
    body.split(nose,toe,tangent)
    body.face('paint',lip[0],lip[1],top[1],top[0])
    if coupe:
        body.face('paint',lip[1],nose,elbow,corner,top[2],top[1])
    else:
        body.face('paint',lip[1],nose,elbow,top[2],top[1])
        body.face('paint',elbow,corner,top[3],top[2])
    body.strip('paint',top,deck[:len(top)])
    body.module.update(range(first,len(body.faces)))
    body.deck = deck
    body.rear_side = [floor,apron,crown,side_return,
                      outer[-1],tip,rise[-1],deck[-1]]


def deck_skin(body,back):
    # The boot sides follow the C-pillar return, staying distinct from the
    # shoulders of the quarters. Keep the front of the E93 cover wide
    # enough to pass the stacked shells.
    edge = body.deck
    outer = edge[-1] if body.open else (607,1026,-1900)
    if body.code in ('e92325i','e92335i'):
        outer = (628,1026,-1899.539)
    join = 2 if len(edge)==5 else 3
    first = len(body.faces)
    body.face('paint',edge[0],edge[1],back[1],back[0])
    body.face('paint',*edge[1:join+1],outer,back[1])
    body.face('paint',back[1],outer,back[-1])
    body.module.update(range(first,len(body.faces)))
    if body.open:
        body.face('paint',*edge[join:])
        return
    if body.code in ('e92325i','e92335i'):
        body.face('paint',outer,*edge[join:])
        body.face('paint',outer,edge[-1],back[-1])
        return
    body.face('paint',outer,edge[3],edge[4])
    body.face('paint',outer,edge[4],edge[5])
    body.face('paint',outer,edge[5],edge[6],back[-1])
