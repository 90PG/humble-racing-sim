"""E-DC2 / E-DB8 Type R, Japan, 96 spec.R and 98 spec.R.

Axle midpoint at ground level, mm, +Z forward. The 1995 Fact Book has
separate plans and elevations for the coupe and the four-door hardtop.
Use the 98 ride height as the body datum. The 96 cars sit 10 mm lower.
"""
from blender_shell import End, Skin, scene_for, solve
from integra_dc5 import blender_mesh, plane, rear_valance, save_blend, write_export


def wing(skin, deck, inner, outer, pillar, back, db):
    """The end of the aerofoil turns down into a swept, splayed pylon."""
    paint = skin.paint
    offset = 119 if db else 0
    def foot(x,z):
        z -= offset
        return x,deck(x,None,z),z
    a,b,c,d = (foot(592,-1762),foot(685,-1740),
               foot(667,-1962),foot(549,-1940))
    paint(inner,outer,d,a,*reversed(back))
    paint(outer,d,c)
    paint(outer,c,pillar)
    paint(pillar,c,b)
    paint(pillar,b,back[-1])
    paint(back[-1],b,a)

    # X and Y at the pressure and suction surfaces, followed by the
    # leading / trailing edges in plan. The four door has a higher crown.
    lift = 41 if db else 0
    def section(x,h,t,y,fore,aft):
        return [(x,h+lift-7,fore-offset),(x,h+lift,aft-offset),
                (t,y+lift,aft+13-offset),(t,y+lift-4,fore+6-offset)]
    rows = [
        section(0,1199,0,1163,-1955,-2082),
        section(331,1190,326,1154,-1933,-2077),
        section(422,1180,415,1142,-1915,-2063),
        section(479,1161,464,1122,-1889,-2041),
        section(522,1133,493,1093,-1857,-2020),
        section(563,1098,514,1052,-1820,-1998),
        [b,c,d,a]
    ]
    for start,end in zip(rows,rows[1:]):
        for i in range(4):
            j = (i+1)%4
            paint(start[i],end[i],end[j])
            paint(start[i],end[j],start[j])


def body(drawing):
    skin = Skin()
    paint, face, fan = skin.paint, skin.face, skin.fan
    db = drawing.code=='E-DB8'
    early = drawing.early
    drop = 10 if early else 0
    axle = drawing.wheelbase/2
    nose, rear = drawing.nose, drawing.rear
    # Keep all front stations fixed to the front axle.
    delta = axle-1285
    def crease(z):
        return 740-.019*z

    def flank(z,h):
        return 847.5+.042*(h-crease(z))

    def front_side(z,h):
        return flank(z,h)-.086*(z-F[2])

    def rear_side(z,h):
        return flank(z,h)+.059*(z-K[2])

    shoulder_slope = .49 if db else .536
    def belt(z):
        h = 886-.061*z
        return flank(z,crease(z))-shoulder_slope*(h-crease(z)),h,z

    def pillar(z,h):
        x,y,_ = belt(z)
        return x-(.558 if db else .556)*(h-y),h,z

    F = (847.5,crease(axle+240),axle+240)
    K = (847.5,crease(-axle-237),-axle-237)
    A,D = belt(820+delta),belt(-1525 if db else -1410)
    # Each lens replaces the sheet metal across three planes. The JDM
    # headlamp extends to the grille. The sedan has shorter rear lenses.
    front = End(1,620,[(x,z+delta) for x,z in [(0,2097),(205,2086),(542,2025),
                (734,1920),(812,1712)]],[-.44]*4)
    tail = End(-1,770,[(0,rear-103),(172,rear-103),(570,rear-125),
               (748,rear-176),(818,rear-357)],[-.086]*4)
    def lens(end,tag,low,high,lower,upper,lip_edge=()):
        paint(low[0],low[1],high[1],high[0])
        join = []
        for i in range(1,4):
            lo,hi = [[end.point(i,x,h) for x,h in line[i-1]] for line in (lower,upper)]
            if join:
                lo.insert(0,join[0])
                hi.insert(0,join[1])
            else:
                paint(low[1],lo[0],hi[0],high[1])
            if i<3:
                join = [end.joint(i+1,h) for h in (lower[-1][i-1],upper[-1][i-1])]
                lo.append(join[0])
                hi.append(join[1])
            else:
                paint(low[-1],lo[-1],hi[-1],high[-1])
            face(tag,*lo,*reversed(hi))
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1],*(lip_edge if i==1 else ()))

    nose_low = front.row(555,front_side)
    nose_high = front.row(702,front_side)
    lens(front,'head',nose_low,nose_high,
         [[(240,592),(260,589),(425,589)],[],[(785,592),(798,599),(800,609)],(589,591)],
         [[(260,628),(287,664),(309,677),(383,686)],[(634,695),(712,692)],
          [(770,681),(784,671),(795,650)],(694,691)])
    # Rear screen and tail lip share a flat central portion. The trunk is
    # substantially longer on the DB8 even after allowing for the wheelbase.
    lip = 1008 if db else 989
    r0,r1 = tail.point(0,0,lip),tail.joint(1,lip)
    z0 = r0[2]
    base = (-1820,-1780,-1680,-1542) if db else (-1784,-1742,-1632,-1482)
    shelf = 1055 if db else 1033
    rise = (shelf-lip)/(base[0]-z0)
    # Break at the outboard edge of the wing foot. Continuing the
    # C-pillar slope across the lid would bury the outside lamp corners.
    deck_side = plane((400,lip-8,z0),(400,shelf-8,base[0]),(748,lip-68,z0),1)
    def deck(x,h,z):
        if x>=400:
            return deck_side(x,h,z)
        return lip+rise*(z-z0)-8*max(0,x-172)/228

    def deck_edge(at):
        def gap(h):
            x,_,z = at(h)
            return h-deck(x,None,z)
        return at(solve(gap,980))

    rm = deck_edge(lambda h:tail.point(1,400,h))
    r2 = deck_edge(lambda h:tail.joint(2,h))
    r3 = deck_edge(lambda h:tail.joint(3,h))
    quarter = plane(K,D,r3,1)
    def corner_gap(h):
        x,_,z = tail.corner(rear_side,h)
        return h-quarter(x,None,z)
    R = tail.corner(rear_side,solve(corner_gap,910))
    tail_low = tail.row(642,rear_side)
    tail_high = [r0,r1,r2,r3,R]
    # Add the extra 400 mm crease on the lid to the lamp surround.
    x = 207 if db else 175
    lens(tail,'tail',tail_low,tail_high,
         [[(x,766),(x+5,752),(x+22,744),(x+48,740)],[(689,740),(727,742)],
          [(770,741),(782,744),(788,754)],(740,741)],
         [[(x+1,813),(x+10,839),(x+29,855),(x+64,865)],[(665,869),(716,860)],
          [(752,842),(768,830),(782,806)],(870,851)],(rm,))

    def strip(top,bottom):
        for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
            paint(a,b,d,c)

    def band(sign,h,contour,rake,side):
        # Scale each successive rail at the corner so each quad stays planar.
        edge = End(sign,h,contour,[0]*(len(contour)-1)).corner(side,h)
        scale = (side(edge[2]+sign*rake,h+1)-edge[0])/edge[0]
        slopes = [rake-x*scale*(d2-d)/(x2-x) for (x,d),(x2,d2) in zip(contour,contour[1:])]
        return End(sign,h,contour,slopes)

    def fold(row,side,rake,h,cut=False):
        sign = 1 if row[0][2]>0 else -1
        profile = band(sign,row[0][1],[(x,sign*z) for x,y,z in row],rake,side)
        bottom = profile.row(h,side)
        if not cut:
            strip(row,bottom)
        return bottom

    def bevel(top,bottom):
        # A narrow change in plane separates each lens belt from its bumper.
        for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
            paint(a,b,c)
            paint(c,b,d)

    intake = band(1,528,[(x,nose-d) for x,d in [(0,0),(220,11),(560,63),
                  (727,174),(792,310)]],.074,front_side)
    shoulder = intake.row(528,front_side)
    bevel(nose_low,shoulder)
    chin = intake.row(302,front_side)
    strip(shoulder,chin)
    chin_fold = fold(chin,front_side,.72,277)
    lip_top = fold(chin_fold,front_side,-.68,258)
    toe = [(0,249,nose-17),(217,247,nose-28),(537,227,nose-80),
           (717,212,nose-190),(front_side(nose-355,209),209,nose-355)]
    bevel(lip_top,toe)
    bumper = band(-1,598,[(0,rear),(228,rear-3),(578,rear-36),(731,rear-103),
                  (810,rear-280)],.083,rear_side)
    rim = bumper.row(598,rear_side)
    bevel(tail_low,rim)
    lower = bumper.row(378 if early else 370,rear_side)
    # Cut and return the plate well into the bumper. On the 98 the sides
    # open into the two slots, crossing the first fold of the valance.
    def cut(x,h):
        return bumper.point(0,x,h)
    if early:
        opening = [cut(0,567),cut(198,567),cut(216,549),cut(216,417),cut(201,397),cut(0,397)]
        paint(*rim[:2],lower[1],lower[0],*reversed(opening))
        strip(rim[1:],lower[1:])
    else:
        opening = [cut(0,555),cut(169,555),cut(185,542),cut(185,422),bumper.joint(1,422),
                   bumper.point(1,395,422),bumper.point(1,421,413),bumper.point(1,453,377),
                   bumper.joint(1,377),cut(0,377)]
        paint(*rim[:2],*reversed(opening[:5]))
        paint(lower[1],lower[0],opening[-1],opening[-2])
        paint(*rim[1:3],lower[2],lower[1],*reversed(opening[4:-1]))
        strip(rim[2:],lower[2:])
    recess = [(x*.96,h*.94+27,-rear+63) for x,h,z in opening]
    for a,b,c,d in zip(opening,opening[1:],recess,recess[1:]):
        paint(a,b,d)
        paint(a,d,c)
    face('trim',*recess)
    y = 403 if early else 386
    face('accent',*((x,y+v,-rear+56) for x,v in [(-165,0),(165,0),(165,155),(-165,155)]),full=True)
    # On the early bumper the lower edge rises above the exhaust,
    # exposing the dark undertray between the two turned-down corners.
    # The 98 has a lower painted centre below the two recessed slots.
    skirt = fold(lower,rear_side,.92 if early else .54,348)
    outlet_h = 285
    heel = fold(skirt,rear_side,1.19 if early else .34,outlet_h,True)
    outer_z = skirt[-1][2]+38
    corner = (rear_side(outer_z,329),329,outer_z)
    apex = (716,272,-rear+196)
    inner = (634,310,-rear+132) if early else (641,282,-rear+131)
    outer = (758,288,-rear+256)
    if not early:
        paint(skirt[2],heel[2],inner)
    paint(skirt[2],inner,skirt[3])
    paint(skirt[3],inner,apex)
    paint(skirt[3],apex,outer)
    paint(skirt[3],outer,skirt[4])
    paint(skirt[4],outer,corner)

    def arch(z,inner,span,fold_point,end):
        sign = 1 if z>0 else -1
        outer = front_side if z>0 else rear_side
        turn = sign*(fold_point[2]-z)
        def point(d,h):
            t = z+sign*d
            return (outer if d>turn else flank)(t,h),h,t
        lip = [point(span,end),point(span,346),point(span-17,447),
               point(span-62,538),point(turn,591),point(153,642),
               point(55,665),point(-55,665),point(-153,642),point(-240,591),
               point(-299,522),point(-340,436),point(-353,342),point(-353,255),
               point(-353,227)]
        lip.append((lip[-1][0]+5,207,lip[-1][2]))
        a,b = (inner,end,lip[0][2]),(inner,165,lip[-1][2])
        u,v = (inner,715,a[2]),(inner,715,b[2])
        fan('trim',u,a,*lip[:7],v)
        fan('trim',v,b,*lip[:5:-1])
        face('trim',a,b,v,u)
        return lip,[lip[0],a,b,lip[-1]]

    fw,ff = arch(axle,425,355,F,209)
    rw,rf = arch(-axle,571,353,K,outlet_h)
    paint(F,nose_high[-1],nose_low[-1],shoulder[-1],chin[-1],chin_fold[-1],lip_top[-1],toe[-1],*fw[:5])
    # A shallow ridge below the door pulls catches the light along
    # both doors. End it at the wheel lips without a cut in the liner.
    paint(F,K,*rw[4:12],*fw[11:3:-1])
    def rib(p):
        _,h,z = p
        z -= 33 if z>0 else -33
        return flank(z,h-32)+6,h-32,z
    a,b = rib(fw[11]),rib(rw[11])
    paint(fw[11],rw[11],b,a)
    paint(a,b,rw[12],fw[12])
    paint(fw[11],a,fw[12])
    paint(rw[11],b,rw[12])
    paint(*rw[12:15],*fw[14:11:-1])
    paint(K,R,tail_low[-1],rim[-1],lower[-1],skirt[-1],corner,*rw[:5])
    paint(fw[14],rw[14],rw[15],fw[15])
    p,q,r,s = [(0,v[1],v[2]) for v in (ff[1],ff[2],rf[2],rf[1])]
    fan('trim',ff[1],p,*toe,ff[0])
    face('trim',p,ff[1],ff[2],q)
    face('trim',q,ff[2],rf[2],r)
    paint(ff[2],ff[3],rf[3])
    paint(ff[2],rf[3],rf[2])
    face('trim',r,rf[2],rf[1],s)
    fan('trim',corner,s,rf[1],rf[0])
    edge_row = [skirt[2]] if early else []
    landing = (571,outlet_h,-rear+251)
    fan('trim',heel[2],*edge_row,inner,apex,outer,corner,landing)
    face('trim',corner,landing,s)
    rear_valance(skin,skirt[:3],heel[:3],s,outlet=(-395,-rear+58,-rear+183),
                 lower_material='trim' if early else 'paint',landing=landing)

    # Keep the long cant rail of the hardtop distinct from the short,
    # falling rear quarter of the fastback.
    mount = [belt(716+delta),pillar(625+delta,928),belt(645+delta)]
    paint(K,F,A,mount[0],mount[2],D)
    paint(K,R,r3,D)
    height = drawing.height+drop
    # Independent features of the end elevations: the transverse crown
    # and the upper edges of the two panes. Distances below the apex in mm.
    # Add the longitudinal fall to each transverse slope. This leaves each
    # roof panel planar, even where a swept glass edge clips its ends.
    camber = [(0,0),(158,2.75),(285,10),(420,22),(470,30 if db else 27.5)]
    rail_slope = .21 if db else .111
    inset,depth = (20,7) if db else (13,9)
    def section(z,fall,sweep=(0,0,0,0,0,0),slope=0):
        points = [(x,height-fall-dy-slope*dz,z+dz)
                  for (x,dy),dz in zip(camber,sweep[:-1],strict=True)]
        # Cut the outboard panel at the actual side of the cabin.
        dz = sweep[-1]
        def error(h):
            x = pillar(z+dz,h)[0]
            return height-fall-camber[-1][1]-rail_slope*(x-camber[-1][0])-slope*dz-h
        x,h,d = pillar(z+dz,solve(error,1300))
        # Chamfer the sharp intersection. The offsets are constant so the
        # strip stays planar between each pair of longitudinal stations.
        return [*points,(x-inset,h+rail_slope*inset,d),pillar(d,h-depth)]

    front_z,back_z = 168+delta,-1028 if db else -814
    foremost,rearmost = -15+delta,-845 if db else -650
    # The last offset on each header meets the rail, beyond the glass.
    # Follow the sweep back to that point so the pillars face outwards.
    front_sweep = (0,-3,-11,-35,-50,-96 if db else -156)
    back_sweep = (0,3,9,18,32,94 if db else 119)
    front_fall,back_fall = 61,37
    panels = [
        section(front_z,front_fall,front_sweep,(front_fall-19)/(front_z-foremost)),
        section(foremost,19),
        section(-255 if db else -222,0),
        section(-615 if db else -455,2),
        section(rearmost,15),
        section(back_z,back_fall,back_sweep,(back_fall-15)/(back_z-rearmost))
    ]
    brow,lintel = panels[0][:-2],panels[-1][:-2]
    front_corner,back_corner = panels[0][-2],panels[-1][-2]
    screen_top = brow[0]
    rail = [row[-1] for row in panels]
    a2,forward_rail,a3,a4,aft_rail,a5 = rail
    def edge(panel,x,z):
        return x,panel(x,None,z),z
    def windscreen(x,z):
        # Quadratic transverse camber. The measured centreline drops
        # about 9 mm below the chord halfway down the windscreen.
        t = (920-z)/(920-168)
        curve = .00021 if db else .000202
        h = 957+(screen_top[1]-957)*t-36*t*(1-t)-curve*x*x
        return x,h,z+delta
    pillar_front = [windscreen(x,z) for x,z in
                    [(691,643),(666,527),(625,380),(587,248),(551,169),(519,125)]]
    pillar_back = ([(645,1092,-1441),(614,1174,-1260),(571,1241,-1106),(531,1272,-1029)] if db else
                   [(633,1050,-1361),(612,1109,-1160),(565,1197,-951),(529,1238,-835)])
    # A recessed scuttle between the bonnet and the clear screen.
    cowl = [(0,926,1033+delta),(400,923,993+delta),(618,920,916+delta),(708,916,823+delta)]
    screen = [windscreen(x,z) for x,z in [(0,920),(400,879),(618,805),(703,758)]]
    for a,b,c,d in zip(cowl,cowl[1:],screen,screen[1:]):
        face('trim',a,b,d)
        face('trim',a,d,c)
    back = [edge(deck,0,base[0]),edge(deck,172,base[0]),edge(deck,400,base[1]),
            edge(deck,566,base[2]),edge(deck,610,base[3])]

    # Carry the same break between the steep leading bevel and the
    # long bonnet across all three facets. Every strip is planar.
    f0,f1,f2,f3,f4 = nose_high
    def bonnet(i,point):
        fore = plane(nose_high[i],nose_high[i+1],point,1)
        aft = plane(cowl[i],cowl[i+1],point,1)
        def seam(x):
            z = solve(lambda z:fore(x,None,z)-aft(x,None,z),1620+delta)
            return edge(fore,x,z)
        return seam
    peak = (0,826,1630+delta)
    bend = bonnet(0,peak)(400)
    ridge = bonnet(1,bend)(560)
    outboard = bonnet(2,ridge)
    fender = plane(f3,F,cowl[-1],1)
    def clearance(x):
        _,y,z = outboard(x)
        return y-fender(x,None,z)
    line = [peak,bend,ridge,outboard(solve(clearance,680))]
    strip(nose_high[:4],line)
    strip(line,cowl)
    paint(f3,f4,F)
    paint(A,F,cowl[-1])
    paint(f3,F,cowl[-1],line[-1])

    paint(r0,r1,back[1],back[0])
    paint(r1,rm,back[2],back[1])
    # The pylon sits outboard of the second tail fold.
    paint(rm,r2,back[2])
    wing(skin,deck,r2,r3,D,back[2:],db)
    if db:
        window = [(607,881),(583,942),(470,1028),(209,1181),(61,1250),(-142,1287),
                  (-392,1294),(-709,1286),(-865,1270),(-979,1238),(-1130,1155),
                  (-1231,1057),(-1211,1010),(-1048,996),(-774,970),(-306,942),(295,906)]
    else:
        window = [(596,881),(574,935),(458,1004),(203,1143),(46,1223),(-133,1255),
                  (-330,1264),(-514,1256),(-670,1234),(-841,1176),(-1062,1064),
                  (-1142,1010),(-1101,989),(-978,975),(-689,952),(-274,930),(275,902)]
    w = [pillar(z,h) for z,h in window]
    face('frame',A,mount[0],mount[1],a2)
    face('frame',a2,mount[1],mount[2],w[1],*w[2:6],a3,forward_rail)
    face('frame',mount[2],w[0],w[1])
    face('frame',a3,a4,aft_rail,a5,*w[9:4:-1])
    face('frame',a5,D,*w[13:8:-1])
    face('frame',D,mount[2],w[0],*w[:12:-1])
    face('frame',A,cowl[-1],screen[-1])
    face('frame',A,screen[-1],pillar_front[0])
    face('frame',A,*pillar_front[:2])
    fan('frame',a2,A,*pillar_front[1:],brow[-1],front_corner)
    face('frame',D,back[-1],pillar_back[0])
    face('frame',D,*pillar_back[:2])
    fan('frame',a5,D,*pillar_back[1:],lintel[-1],back_corner)
    def crown(z,h):
        return pillar(z,h)[0]+11,h,z
    p,t = crown(105,1061),crown(-617,1116)
    fan('glass',p,t,*w[6::-1],*w[:14:-1],t)
    fan('glass',t,*w[6:16])
    # Bow each transverse section from the measured centreline towards
    # the pillars. Long triangles meeting at a single central vertex made
    # the reflected light converge to a star in the middle of the pane.
    def glazing(rows):
        for row,new in zip(rows,rows[1:]):
            if len(new)>len(row):
                face('glass',row[0],new[0],new[1])
                new = new[1:]
            elif len(row)>len(new):
                face('glass',row[0],row[1],new[0])
                row = row[1:]
            for a,b,c,d in zip(row,row[1:],new,new[1:]):
                face('glass',a,b,d,c)

    front_rows = [screen]
    for (x,_,d),z in zip(pillar_front,[782,650,487,339,252,199],strict=True):
        front_rows.append([windscreen(x*u,z+(d-delta-z)*u*u) for u in (0,.58,.86,1)])
    glazing([*front_rows,brow])
    centre = ([(1120,-1675),(1202,-1457),(1274,-1250),(1309,-1110)] if db else
              [(1081,-1640),(1160,-1380),(1236,-1090),(1272,-938)])
    rear_rows = [back]
    for (x,y,d),(h,z) in zip(pillar_back,centre,strict=True):
        rear_rows.append([(x*u,h+(y-h)*u*u,z+(d-z)*u*u) for u in (0,.58,.86,1)])
    glazing([*rear_rows,lintel])
    for row,new in zip(panels,panels[1:]):
        for a,b,c,d in zip(row,row[1:],new,new[1:]):
            face('roof',a,b,d,c)

    # The mirror seen from behind is a broad polygon. Split the front
    # casing over a ridge, and wrap only the short inboard edge in black.
    mh = 34 if db else 0
    mirror = [(x,h+mh,482-delta-.28*(x-796)) for x,h in
              [(789,891),(856,889),(935,900),(961,918),(968,948),
               (964,980),(945,1009),(908,1019),(815,1019),(787,1002)]]
    cap = (874,965+mh,589-delta)
    face('mirror',*mirror)
    fan('housing',cap,*mirror)
    stalk = [cap,mirror[-1],mirror[0]]
    for i,v in enumerate(stalk):
        j = (i+1)%3
        face('trim',v,stalk[j],mount[j])
        face('trim',v,mount[j],mount[i])

    # The pull recesses follow the plane of the door under the glass.
    for z in ([-91,-1108] if db else [-312]):
        h = (810 if db else 807)-.052*z
        def handle(d,y):
            z0,h0 = z+d,h+y
            return 848.4-shoulder_slope*(h0-crease(z0)),h0,z0
        face('accent',*(handle(d,y)
              for d,y in [(-80,0),(-65,14),(58,14),(80,4),(65,-12),(-64,-12)]))
    front.insert(skin,'grille',[(0,643),(204,643),(185,613),(152,607),(0,607)])
    intake.insert(skin,'grille',[(0,311),(413,311),(428,317),(443,373),(0,373)])
    intake.insert(skin,'grille',[(0,391),(447,391),(452,458),(442,468),(0,468)])
    intake.insert(skin,'grille',[(507,313),(579,313),(610,324),(635,368),
                                (651,438),(646,458),(626,468),(520,468)])
    for end,h,width,depth in [(front,676,32,45),(tail,891 if db else 872,32,50)]:
        face('red',*((x,y,end.point(0,0,y)[2]+end.sign*4) for x,y in
             [(-width,h+depth/2),(width,h+depth/2),(width-4,h-depth/2),(-width+4,h-depth/2)]),full=True)
        # One planar silver H, lifted just clear of the red enamel.
        face('chrome',*((x,h+y,end.point(0,0,h+y)[2]+end.sign*5.6) for x,y in [
             (-22,17),(-15,17),(-10,3),(10,3),(15,17),(22,17),
             (17,-17),(10,-17),(9,-4),(-9,-4),(-10,-17),(-17,-17)]),full=True)
    face('accent',(-165,333,nose),(165,333,nose),(165,483,nose),(-165,483,nose),full=True)

    # Both versions use the same roof pressings. Locate the entire skin
    # and all attachment points together relative to their own ground line.
    if drop:
        skin.vertices = {(x,h-drop,z):k for (x,h,z),k in skin.vertices.items()}
    def mounted(point):
        x,h,z = point
        return metres((x,h-drop,z))
    def metres(values):
        return [round(v/1000,6) for v in values]
    def outline(points):
        return [metres((z,h-drop)) for x,h,z in points]
    perimeter = [A,cowl[-1],screen[-1],*pillar_front,brow[-1],front_corner,
                 *rail,back_corner,lintel[-1],*reversed(pillar_back),back[-1],D,*reversed(mount)]
    shape = dict(
        body=[metres((z,x,h-drop)) for x,h,z in [rim[0],rim[2],rim[-1],K,F,shoulder[-1],shoulder[2],shoulder[0]]],
        cabin=[metres(row) for row in [(A[1]-drop,A[0],D[2],A[2],D[0],D[1]-drop),
               (height-drop,a3[0],a4[2],a3[2],a4[0],a4[1]-drop)]],
        windscreen=metres([screen[0][1]-drop,screen[-1][0],screen[0][2],height-drop,brow[-1][0],screen_top[2]]),
        roofline=outline(perimeter),sideGlass=outline(w),
        headCenter=mounted(front.point(2,616,629)),
        frontIndicator=mounted(front.point(3,760,630)),
        rearIndicator=mounted(tail.point(3,764,794)))
    return skin,shape


def build(drawing,folder,out):
    out.mkdir(parents=True,exist_ok=True)
    scene,refs = scene_for(drawing,folder)
    skin,shape = body(drawing)
    mesh,triangles = blender_mesh(drawing,skin)
    save_blend(drawing,mesh,scene,refs,out)
    write_export(drawing,folder,out,triangles,shape)
