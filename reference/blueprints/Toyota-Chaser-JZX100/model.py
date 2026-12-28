"""1998 Chaser Tourer V. Millimetres, axle midpoint at ground level, +Z forward.
Use the shared Blender shell validator and the DB8 folded panel construction.
"""
import json
import math
from pathlib import Path
import sys

folder = Path(__file__).resolve().parent
sys.path.insert(0, str(folder.parent))
from blender_shell import End, Skin, build, solve
from integra_dc5 import plane


class Drawing:
    code, key, version = 'JZX100', 'jzx100', '1998 Tourer V'
    size = (4715,1755,1400,2730,855)
    tracks = [1485,1490]
    sill, color = 158,'eae6da'
    views = reference = '1998 Toyota Chaser pp.16/17/21 • common shell, pp.3/16 Tourer V'
    # Uniform scales only. The origin is midway between axles at ground level.
    images = json.loads((folder/'docs/calibration.json').read_text())['drawings']


def body(drawing):
    skin = Skin({'barrel':'metal','bore':'grille','handle':'accent'})
    paint, face, fan = skin.paint, skin.face, skin.fan
    axle = drawing.size[3]/2
    front_span,front_base = 386,234
    rear_span,rear_base = 364,280
    arch_step,arch_height = 27,457

    def crease(z):
        return 765-.014*z

    def flank(z,h):
        return 877.5+.054*(h-crease(z))

    def front_side(z,h):
        return flank(z,h)-.107*(z-F[2])

    def valance(z,h):
        # The front bumper wraps outside the fender and tapers into the
        # leading edge of the wheel opening at both lower arch stations.
        edge = axle+front_span-(h-front_base)*arch_step/(arch_height-front_base)
        return front_side(z,h)+.060*(z-edge)

    def rear_side(z,h):
        return flank(z,h)+.093*(z-K[2])

    def belt(z):
        h = 930-.029*z
        return 877.5-.59*(h-crease(z)),h,z

    def pillar(z,h):
        x,y,_ = belt(z)
        return x-.53*(h-y),h,z

    F = (877.5,crease(axle+153),axle+153)
    K = (877.5,crease(-axle-240),-axle-240)
    A,D = belt(843),belt(-1605)
    # The outer lens turns before the lower bumper. Ends are specified at
    # lens centre height, with a separate vertical rake at each end.
    front = End(1,644,[(0,2152.664),(325,2132.762),(653,2070),(721,2008),(831,1874)],
                [-0.157,-0.157,-0.17,-0.126])
    tail = End(-1,770,[(0,2438),(305,2438),(637,2404),(748,2360),(818,2286)],[-.118]*4)
    def lens(end,tag,low,high,lower,upper,lip_edge=()):
        if tag=='head':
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

    def band(sign,h,contour,rake,side):
        # Scale each successive rail at the corner so each quad stays planar.
        edge = End(sign,h,contour,[0]*(len(contour)-1)).corner(side,h)
        scale = (side(edge[2]+sign*rake,h+1)-edge[0])/edge[0]
        slopes = [rake-x*scale*(d2-d)/(x2-x) for (x,d),(x2,d2) in zip(contour,contour[1:])]
        return End(sign,h,contour,slopes)

    def intersection(at,panel):
        # Intersect the lamp seams with the upper bumper facets. Each
        # ledge from the centreline to the first turn is one plane.
        def gap(h):
            x,_,z = at(h)
            return h-panel(x,None,z)
        return at(solve(gap,600))

    intake = band(1,532,[(0,2220),(632,2161),(796,2003),(841,1864)],.069,valance)
    shoulder = [intake.point(0,0,532),intake.joint(1,522),intake.joint(2,515),
                intake.corner(valance,508)]
    ledge = [(x,h,z-.44*(h-y)) for (x,y,z),h in zip(shoulder,(561,565))]
    elbow = front.joint(2,573)
    turn = front.corner(front_side,571)
    shelf = plane(ledge[0],ledge[1],elbow,1)
    bevel = plane(ledge[1],elbow,turn,1)
    # Intersect the lamp shelf and the bumper return at the end of
    # the top crease. This keeps the entire outer return in one plane.
    outer_return = plane(*shoulder[2:],turn,0)
    middle_return = plane(*shoulder[1:3],ledge[1],0)
    def crease_end(h):
        z = solve(lambda z:outer_return(None,h,z)-middle_return(None,h,z),1985)
        return outer_return(None,h,z),h,z
    ledge.append(intersection(crease_end,bevel))
    nose_low = [intersection(lambda h:front.point(0,0,h),shelf),
                intersection(lambda h:front.joint(1,h),shelf),elbow,
                intersection(lambda h:front.joint(3,h),bevel),turn]
    nose_high = front.row(735,front_side)
    def edge(panel,x,z):
        return x,panel(x,None,z),z

    # The broad bonnet turns down at the grille. The pressed ribs run
    # outwards to the cowl, with only ~20 mm of relief across each rib.
    # Intersections of the fitted planes are kept to sub-mm precision.
    cowl = [(0,964,1008),(557,951,933),(744.88991,918.49632,845)]
    nose_high[0] = front.point(0,0,736)
    f0,f1 = nose_high[:2]
    f2 = front.joint(2,732.349791)
    f3 = front.joint(3,738.272308)
    f4 = front.corner(front_side,690.910618)
    nose_high[2:] = [f2,f3,f4]
    roll = [(0,786.843935,2114.938821),(344.388463,777.011887,2098.03273),
            (378.462892,756.099998,2099.75604)]
    crown = [(0,832.122551,1987.767852),(377.11976,817.822098,1979.180542),
             (416.933769,797.751435,1972.559072)]
    hood = [(0,903.062446,1594.132281),(469.581013,888.529075,1565.276853),
            (519.173524,866.111849,1548.255099)]
    crown.append(edge(plane(roll[2],f2,crown[2],1),700.979034,1910.061231))
    hood.append(edge(plane(crown[2],crown[3],hood[2],1),629.791836,1573.273909))
    def strip(top,bottom):
        for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
            paint(a,b,d,c)

    paint(f0,f1,roll[1],roll[0])
    paint(f1,f2,roll[2],roll[1])
    strip(roll,crown)
    paint(roll[2],f2,crown[3],crown[2])
    paint(f2,f3,crown[3])
    strip(crown,hood)
    strip(hood[:2],cowl)
    paint(hood[1],hood[2],cowl[1])
    paint(hood[2],cowl[2],cowl[1])
    paint(hood[2],hood[3],cowl[2])
    # Finish the upper fender behind the axle. The old diagonal across
    # this panel reflected a triangle of sky directly above the arch.
    sf = (841.346323,825.060544,1288.680079)
    paint(crown[3],f3,f4,F,sf)
    paint(crown[3],sf,A,cowl[2],hood[3])

    lens(front,'head',nose_low,nose_high,
         [[(332,579)],[],[(826,579)],(582,580)],
         [[(352,659),(386,692),(425,709)],[],
          [(798,698),(825,668)],(712,707)])
    # The rear edge falls away from the centre of the trunk.
    lip = 979
    r0,r1 = tail.point(0,0,lip),tail.joint(1,lip)
    base = (-1860,-1803,-1738,-1620)
    rise = (1035-lip)/(base[0]-r0[2])
    deck_side = plane((480,lip-5,r0[2]),(480,1030,base[0]),(755,958,-2342),1)
    def deck(x,h,z):
        if x>=480:
            return deck_side(x,None,z)
        return lip+rise*(z-r0[2])-5*max(0,x-305)/175

    def deck_edge(at):
        def gap(h):
            x,_,z = at(h)
            return h-deck(x,None,z)
        return at(solve(gap,980))

    rm = deck_edge(lambda h:tail.point(1,480,h))
    r2 = deck_edge(lambda h:tail.joint(2,h))
    r3 = deck_edge(lambda h:tail.joint(3,h))
    quarter = plane(K,D,r3,1)
    def corner_gap(h):
        x,_,z = tail.corner(rear_side,h)
        return h-quarter(x,None,z)
    R = tail.corner(rear_side,solve(corner_gap,910))
    bumper = band(-1,625,[(0,2495),(626,2456),(748,2419),(815,2340)],.096,rear_side)
    rim = bumper.row(625,rear_side)
    # A level sill under the number plate turns up under the lamps.
    tail_low = [tail.point(0,0,648),tail.joint(1,648)]
    shelf = plane(*tail_low,rim[0],1)
    rim[1] = intersection(lambda h:bumper.joint(1,h),shelf)
    rim[2] = bumper.joint(2,640)
    tail_low.append(intersection(lambda h:tail.joint(2,h),shelf))
    tail_low.append(intersection(lambda h:tail.joint(3,h),plane(*rim[1:3],tail_low[2],1)))
    tail_low.append(intersection(lambda h:tail.corner(rear_side,h),plane(*rim[2:],tail_low[3],1)))
    tail_high = [r0,r1,r2,r3,R]

    lens(tail,'tail',tail_low,tail_high,
         [[(393,694)],[],[(802,707)],(694,697)],
         [[(436,848),(466,874)],[],[(776,839)],(875,870)],(rm,))

    # The plate sits in a pressed tray, below the spoiler and between
    # the lamps. Its sloping walls replace the centre of the tail skin.
    def opposite(a):
        return (-a[0],*a[1:])
    def across(a,b,tag='paint'):
        face(tag,a,b,opposite(b),opposite(a),full=True)
    def plate_point(x,h,depth):
        _,_,z = tail.point(0,x,h)
        return x,h,z+depth
    lo,hi = plate_point(201,678,0),plate_point(215,884,0)
    floor_lo,floor_hi = plate_point(180,691,43),plate_point(180,861,52)
    floor_hi = (plane(lo,hi,floor_lo,0)(None,*floor_hi[1:]),*floor_hi[1:])
    face('paint',tail_low[0],tail_low[1],lo,opposite(lo),opposite(tail_low[1]),full=True)
    paint(tail_low[1],lo,hi,r1)
    face('paint',hi,r1,r0,opposite(r1),opposite(hi),full=True)
    across(lo,floor_lo)
    paint(lo,hi,floor_hi,floor_lo)
    across(floor_hi,hi)
    across(floor_lo,floor_hi)
    across(plate_point(165,693,40),plate_point(165,858,49),'accent')

    # A broad centre panel carries the two stacked air slots. The fog
    # lamps face outwards, ahead of the steeper return to the wheel arch.
    strip(shoulder,ledge)
    paint(ledge[0],*nose_low[:3],ledge[1])
    paint(ledge[1],*nose_low[2:],ledge[2])
    paint(turn,ledge[-1],shoulder[-2],shoulder[-1])
    chin = intake.row(296,valance)
    strip(shoulder,chin)
    return_edge = band(1,296,[(x,z) for x,h,z in chin],.82,valance)
    toe = [return_edge.point(0,0,269),return_edge.joint(1,265),return_edge.joint(2,260),
           return_edge.corner(valance,258)]
    strip(chin,toe)

    # The rear bar has a bulging upper face, an undercut, then a short
    # outward lip. End each crease at the same return to the wheel well.
    paint(rim[0],*tail_low[:3],rim[1])
    strip(tail_low[2:],rim[1:])
    lower = bumper.row(475,rear_side)
    strip(rim,lower)
    def rear_return(z,h):
        _,y0,z0 = lower[-1]
        line = y0+(y0-rear_base)*(z-z0)/(z0+axle+rear_span)
        return rear_side(z,h)+.14*(h-line)
    def fold(row,rake):
        return band(-1,row[0][1],[(x,-z) for x,h,z in row],rake,rear_return)
    tuck = fold(lower,.64).row(404,rear_return)
    strip(lower,tuck)
    # The lip catches a narrow highlight just below the concave fold.
    # Turn it under at the last crease, including the two outside facets.
    bead = fold(tuck,-.46).row(359,rear_return)
    strip(tuck,bead)
    rollover = fold(bead,.52)
    heel = [rollover.point(0,0,315),rollover.joint(1,312),rollover.joint(2,310),
            rollover.corner(rear_return,307)]
    strip(bead,heel)

    # The rocker turns under at 320 mm. The pinch line and the central
    # floor sit at separate heights, as in the side elevation.
    def arch(z,span,fold_point,end):
        sign = 1 if z>0 else -1
        outer = front_side if z>0 else rear_side
        turn = sign*(fold_point[2]-z)
        def point(d,h):
            t = z+sign*d
            return (outer if d>turn else flank)(t,h),h,t
        apex = 688 if z>0 else 681
        lip = [point(span,end),point(span-arch_step,arch_height),
               point(span-68,545),point(240,599),point(153,649),
               point(54,apex),point(-54,apex),point(-153,647 if z>0 else 649),
               point(-227,607 if z>0 else 609)]
        trailing = [(-273,559),(-307,516),(-351,320)] if z>0 else [(-264,583),(-303,540),(-361,320)]
        lip.append(point(*trailing[0]))
        lip.extend((x,h,z+sign*d) for (d,h),x in zip(trailing[1:],(873,825)))
        return lip

    def liner(lip,inner):
        end = lip[0][1]
        lip.append((lip[-1][0]-30,222,lip[-1][2]))
        a,b = (inner,end,lip[0][2]),(inner,158,lip[-1][2])
        u,v = (inner,715,a[2]),(inner,715,b[2])
        fan('trim',u,a,*lip[:6],v)
        fan('trim',v,b,*lip[:4:-1])
        face('trim',a,b,v,u)
        return [lip[0],a,b]

    fw = arch(axle,front_span,F,front_base)
    rw = arch(-axle,rear_span,K,rear_base)
    # Match the shallow, body-colour door moulding to the rising
    # bumper line. Carry its lower edge back to the rear wheel opening.
    for i in (10,11):
        _,h,z = rw[i]
        rw[i] = plane(fw[i-1],rw[i-1],fw[i],0)(None,h,z),h,z
    ff,rf = liner(fw,414),liner(rw,570)
    paint(F,nose_high[-1],nose_low[-1],*fw[1:5])
    paint(shoulder[-1],nose_low[-1],fw[1])
    paint(shoulder[-1],chin[-1],toe[-1],*fw[:2])

    # The belt and the tops of both arch openings share one flank.
    paint(F,K,*rw[3:10],*reversed(fw[4:10]))
    strip(rw[9:12],fw[9:12])
    paint(K,R,tail_low[-1],rim[-1],lower[-1],*rw[:4])
    paint(lower[-1],tuck[-1],bead[-1],heel[-1],rw[0])
    face('trim',fw[-2],rw[-2],rw[-1],fw[-1])
    # Fold each sill straight to the wheel well corners under the floor.
    face('trim',fw[-1],rw[-1],rf[2])
    face('trim',fw[-1],rf[2],ff[2])
    p,q,r,s = [(0,v[1],v[2]) for v in (ff[1],ff[2],rf[2],rf[1])]
    fan('trim',ff[1],p,*toe,ff[0])
    face('trim',p,ff[1],ff[2],q)
    face('trim',q,ff[2],rf[2],r)
    face('trim',r,rf[2],rf[1],s)
    face('trim',rf[1],s,heel[0])
    fan('trim',rf[1],*heel[2:],rf[0])
    face('trim',rf[1],heel[0],heel[1],full=True)
    face('trim',rf[1],heel[1],heel[2],full=True)

    # The single outlet is below the right rear corner. Replace the two
    # floor facets above the silencer, sharing the opening with the sleeve.
    tip, = json.loads((folder/'vehicle.json').read_text())['exhaust']['tips']
    def ring(scale,offset):
        return [(tip['x']+tip['rx']*scale*math.cos(i*math.pi/4),
                 tip['y']+tip['ry']*scale*math.sin(i*math.pi/4),
                 offset-tip['depth']) for i in range(8)]
    root,mouth,throat = ring(1,134),ring(1,0),ring(.86,4)
    for i in range(8):
        j=(i+1)%8
        face('barrel',root[i],root[j],mouth[j],mouth[i],full=True)
        face('barrel',mouth[i],mouth[j],throat[j],throat[i],full=True)
    # The rolled mouth and sleeve are octagonal. The inner walls
    # taper into a recessed four-sided chamber below the floor.
    end = ring(.86,98)[1::2]
    for i,a in enumerate(end):
        b = end[(i+1)%4]
        left,mid,right = [throat[(i*2+j)%8] for j in (1,2,3)]
        face('bore',left,mid,a,full=True)
        face('bore',a,mid,b,full=True)
        face('bore',b,mid,right,full=True)
    face('bore',*end,full=True)
    floor = opposite(rf[1])
    center,inner,outer = map(opposite,heel[:3])
    def lining(anchor,*rim):
        for a,b in zip(rim,rim[1:]):
            face('trim',anchor,a,b,full=True)
    lining(center,inner,root[2],floor)
    lining(inner,root[2],root[3],root[4],outer)
    lining(floor,outer,*root[4:],*root[:3])

    # The front of the mirror foot shares the root of the A-pillar.
    mount = [A,pillar(699,954),belt(699)]
    # One shoulder facet, one plane below the windows, one rear
    # quarter. Their common vertex follows the trunk and the window rail.
    shoulder_plane = plane(K,F,sf,0)
    upper_plane = plane(A,D,sf,0)
    def crease_point(z):
        h = solve(lambda h:shoulder_plane(None,h,z)-upper_plane(None,h,z),870)
        return shoulder_plane(None,h,z),h,z
    def gap(z):
        x,h,z = crease_point(z)
        return quarter(x,None,z)-h
    sk = crease_point(solve(gap,-1335))
    paint(K,F,sf,sk)
    paint(sk,sf,A,mount[2],D)
    paint(R,K,sk,D,r3)

    # A narrow shadow under each body-colour pull. Both are completely
    # on the shoulder facet below the unbroken glass, on each side.
    def pull(z,level):
        corners = []
        for offset,dy in [(-52,0),(52,0),(59,17),(-59,17)]:
            at = z+offset
            h = crease(at)+level+dy
            corners.append((shoulder_plane(None,h,at)+2,h,at))
        face('handle',*corners)
        return corners
    pulls = [pull(-123,6),pull(-1141,12)]

    def roof_edge(z,panel):
        h = solve(lambda h:panel(pillar(z,h)[0],None,z)-h,1300)
        return pillar(z,h)
    height = drawing.size[2]
    peak_f,peak_r = (0,height,-4),(0,height-7,-815)
    # The brow turns into the pillar above the upper corner of the glass.
    screen_top = (0,1326,236)
    glass_top = (0,1322,-1176)
    a2 = pillar(214.4647,1303.94025)
    brow = [screen_top,(458,1309,235)]
    p3 = (450,1392,plane(peak_f,*brow,2)(450,1392,None))
    p4 = edge(plane(peak_f,peak_r,p3,1),p3[0],peak_r[2])
    header = plane(p3,brow[1],a2,1)
    front_plane = plane(A,cowl[-1],a2,1)
    corner_z = solve(lambda z:header(539,None,z)-front_plane(539,None,z),260)
    brow.append(edge(header,539,corner_z))
    a3 = roof_edge(30,header)
    a4 = roof_edge(peak_r[2],plane(p3,p4,a3,1))
    face('roof',peak_f,brow[0],brow[1],p3)
    face('roof',p3,brow[1],brow[2],a2,a3)
    corner = (518,1290,-1107)
    roof_center = plane(peak_r,p4,glass_top,1)
    roof_side = plane(p4,a4,corner,1)
    mid_x = solve(lambda x:roof_center(x,None,-1141)-roof_side(x,None,-1141),400)
    middle = edge(roof_center,mid_x,-1141)
    a5 = roof_edge(-1105,roof_side)
    lintel = [glass_top,middle,corner]
    face('roof',peak_r,glass_top,middle,p4)
    face('roof',p4,middle,corner,a5,a4)
    pillar_front = [edge(front_plane,720,740),edge(front_plane,574,286)]
    back = [edge(deck,0,base[0]),edge(deck,305,base[0]),edge(deck,480,base[1]),
            edge(deck,618,base[2]),edge(deck,686,base[3])]

    rear_plane = plane(D,back[-1],a5,1)
    pillar_rear = [edge(rear_plane,617,-1280)]

    paint(r0,r1,back[1],back[0])
    paint(r1,rm,back[2],back[1])

    paint(rm,r2,back[2])
    paint(r2,r3,*reversed(back[2:]))
    paint(r3,D,back[-1])
    window = [(694,928),(421,1164),(208,1276),(92,1314),
              (-405,1335),(-718,1323),(-852,1296),(-950,1244),
              (-1106,1123),(-1201,982)]
    w = [pillar(z,h) for z,h in window]
    face('frame',A,mount[1],w[1],w[2],a2)
    face('frame',a2,*w[2:4],a3)
    face('frame',mount[1],mount[2],w[0],w[1])
    face('frame',a3,a4,a5,*w[7:2:-1])
    face('frame',a5,D,*w[:6:-1])
    face('frame',D,mount[2],w[0],w[-1])
    face('frame',A,cowl[-1],*pillar_front,brow[-1],a2)
    face('frame',D,back[-1],*pillar_rear,a5)
    face('frame',a5,pillar_rear[-1],lintel[-1])
    x,h,z = pillar(-240,1110)
    side_centre = (x+14,h,z)
    fan('glass',side_centre,*w,w[0])
    # Convex strips along the pillars and a shallow longitudinal bow.
    # Keep the centre of each screen clear of long rays to every corner.
    front_mid,rear_mid = (0,1201,525),(0,1184,-1529)
    face('glass',cowl[0],front_mid,brow[2])
    face('glass',cowl[0],cowl[1],brow[2])
    face('glass',front_mid,brow[0],brow[1])
    face('glass',front_mid,brow[1],brow[2])
    face('glass',cowl[1],cowl[2],pillar_front[0])
    face('glass',cowl[1],*pillar_front)
    face('glass',cowl[1],pillar_front[1],brow[2])
    face('glass',back[0],back[1],rear_mid)
    face('glass',rear_mid,back[1],middle)
    face('glass',rear_mid,middle,glass_top)
    face('glass',middle,back[1],back[2])
    face('glass',middle,back[2],back[3])
    face('glass',middle,back[3],pillar_rear[0])
    face('glass',back[3],back[4],pillar_rear[0])
    face('glass',middle,corner,pillar_rear[0])

    def glass_normals(triangles):
        from mathutils import Vector
        # The two side panes retain their area-weighted normals. The
        # centre point is shared by every triangle of a side pane only.
        directions, windscreens = {}, [set(),set()]
        for tri in triangles:
            if any(p[2]==side_centre[2] for p in tri):
                u,v,q = map(Vector,tri)
                normal = (v-u).cross(q-u)
                for p in tri:
                    directions.setdefault(p,Vector((0,0,0)))
                    directions[p] += normal
            else:
                windscreens[int(tri[0][2]<0)].update(tri)
        # Fit the transverse bow through the rim points, holding the
        # three centreline stations fixed. Use the slope at each vertex
        # so the reflected highlight crosses the triangulation smoothly.
        for points,sign,low,mid,top in [(windscreens[0],1,cowl[0],front_mid,screen_top),
                                        (windscreens[1],-1,back[0],rear_mid,glass_top)]:
            axis = Vector(top)-Vector(low)
            length = axis.length
            axis.normalize()
            normal = Vector((0,-sign*axis.z,sign*axis.y))
            def sample(p):
                offset = Vector(p)-Vector(low)
                return offset.dot(axis)/length,offset.dot(normal)
            t,h = sample(mid)
            rise = h/(t*(1-t))
            samples = [(p,*sample(p)) for p in sorted(points)]
            curve = sum(p[0]**2*(h-rise*t*(1-t)) for p,t,h in samples)/sum(p[0]**4 for p in points)
            assert rise>0 and curve<0, 'inward windscreen'
            for p,t,_ in samples:
                directions[p] = normal-axis*(rise*(1-2*t)/length)-Vector((2*curve*p[0],0,0))
        return {p:[round(u,6) for u in n.normalized()] for p,n in directions.items()}
    skin.glass_normals = glass_normals
    face('roof',peak_f,p3,p4,peak_r)
    face('roof',p3,a3,a4,p4)

    # Keep the low foot and a hexagonal mirror with two shell vertices.
    mirror = [(x,h,525-.19*(x-812)) for x,h in
              [(798,925),(947,937),(962,982),(941,1031),(830,1033),(804,1012)]]
    cap,outer = (811,967,650),(928,982,597)
    face('mirror',*mirror)
    fan('housing',outer,cap,*mirror,cap)
    stalk = [cap,mirror[-1],mirror[0]]
    for i,v in enumerate(stalk):
        j = (i+1)%3
        face('housing',v,stalk[j],mount[j])
        face('housing',v,mount[j],mount[i])

    # Trim follows the folds on the painted panels, clear lenses remain uninterrupted.
    front.insert(skin,'grille',[(0,572),(275,578),(325,700),(318,724),(0,729)])
    intake.insert(skin,'grille',[(0,315),(556,315),(590,354),(0,354)])
    intake.insert(skin,'grille',[(0,376),(602,376),(625,421),(0,421)])
    intake.insert(skin,'grille',[(636,307),(774,310),(785,387),(656,386)])
    intake.insert(skin,'fog',[(654,317),(765,321),(773,376),(669,376)],inset=4)
    # The plate bridges the very shallow centre fold.
    across((165,332,2209),(165,497,2220),'accent')

    # Tourer V, 1998 catalogue pp. 3/16. The blade rolls down into two
    # broad feet. The stop lens closes the middle of the trailing edge.
    def seat(x,z):
        return x,deck(x,None,z)+.25,z
    def bridge():
        # Rear rim, from the centre lamp around the end and back underneath.
        a,b,c = (191,1072,-2453),(225,1085,-2445),(467,1072,-2429)
        tip = (589,1049,-2398)
        curl = (652,1013,-2370)
        d,e = seat(648,-2353),seat(526,-2360)
        f,g = (478,1039,-2412),(177,1050,-2447)
        # The leading edge returns to the deck ahead of the trailing edge.
        h,i = (193,1076,-2314),(462,1059,-2302)
        j,k = seat(677,-2192),seat(548,-2276)
        l = (489,1046,-2296)
        across(a,g,'wingStop')
        across(a,b,'wing')
        across(b,h,'wing')
        across(h,l,'wing')
        across(l,g,'wing')
        face('wing',a,b,c)
        fan('wing',f,g,a,c,tip,curl,d,e)
        fan('wing',l,h,i,j,k)
        face('wing',b,c,i)
        face('wing',b,i,h)
        face('wing',c,tip,i)
        face('wing',tip,curl,i)
        face('wing',curl,j,i)
        face('wing',curl,d,j)
        face('wing',g,f,l)
        face('wing',l,f,k)
        face('wing',k,f,e)
        face('wing',d,e,k,j)
        return [a,b,c,tip,curl,d,e,f,g], [h,i,j,k,l]
    wing_rear,wing_front = bridge()

    def metres(values):
        return [round(v/1000,6) for v in values]
    def outline(points):
        return [metres((z,h)) for x,h,z in points]
    perimeter = [A,cowl[-1],*pillar_front,brow[-1],a2,a3,a4,a5,lintel[-1],
                 *reversed(pillar_rear),back[-1],D,*reversed(mount[1:])]
    skin.stations = dict(front=nose_high,rear=tail_high,frontArch=fw,rearArch=rw,
                         frontBumper=shoulder,frontLedge=ledge,frontLip=toe,
                         rearBumper=rim,rearFold=lower,
                         rearTuck=tuck,rearBead=bead,rearLip=heel,plateTray=[lo,hi,floor_hi,floor_lo],
                         outlet=mouth,throat=throat,bore=end,
                         handles=pulls,sideGlass=w,shoulder=[F,sf,sk,K],
                         bonnetRoll=roll,bonnetCrown=crown,bonnetMid=hood,
                         headBase=nose_low,tailBase=tail_low,
                         cowl=cowl,brow=brow,lintel=lintel,back=back,rail=perimeter,
                         glassCentres=[front_mid,side_centre,rear_mid],
                         wingRear=wing_rear,wingFront=wing_front)
    skin.physics = dict(
        body=[metres((z,x,h)) for x,h,z in [rim[0],rim[2],rim[-1],K,F,shoulder[-1],shoulder[1],shoulder[0]]],
        cabin=[metres(row) for row in [(A[1],A[0],D[2],A[2],D[0],D[1]),
               (height,a3[0],a4[2],a3[2],a4[0],a4[1])]],
        windscreen=metres([cowl[0][1],cowl[-1][0],cowl[0][2],height,brow[-1][0],screen_top[2]]),
        roofline=outline(perimeter),sideGlass=outline(w),
        headCenter=metres(front.point(1,557,635)),
        frontIndicator=metres(front.point(3,804,630)),
        rearIndicator=metres(tail.point(3,790,788)))
    return skin


if __name__ == '__main__':
    out = Path(sys.argv[sys.argv.index('--')+1])
    out.mkdir(exist_ok=True,parents=True)
    module = build(Drawing,folder,out,body,'Toyota Chaser',limit=800)
    (out/'jzx100-mesh.mjs').write_text('// Toyota Chaser • reference/blueprints/Toyota-Chaser-JZX100/model.py\n'+module)
