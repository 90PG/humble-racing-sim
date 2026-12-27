"""1998 Chaser Tourer V. Millimetres, axle midpoint at ground level, +Z forward.
Use the shared Blender shell validator and the DB8 folded panel construction.
"""
import json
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
    skin = Skin()
    paint, face, fan = skin.paint, skin.face, skin.fan
    axle = drawing.size[3]/2
    front_span,front_base = 386,234
    rear_span,rear_base = 364,280
    arch_step,arch_height = 5,355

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
        return front_side(z,h)+.073*(z-edge)

    def rear_side(z,h):
        return flank(z,h)+.094*(z-K[2])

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
    front = End(1,644,[(0,2158),(290,2145),(642,2075),(715,2016),(831,1877)],
                [-.215,-.215,-.234,-.142])
    tail = End(-1,770,[(0,2438),(305,2438),(637,2404),(748,2360),(818,2286)],[-.118]*4)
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

    nose_low = front.row(574,front_side)
    nose_low[2] = front.joint(2,581)
    nose_high = front.row(735,front_side)
    def edge(panel,x,z):
        return x,panel(x,None,z),z

    def meet(slope,at):
        def gap(h):
            x,_,z = at(h)
            return h-slope(x,None,z)
        return at(solve(gap,724))

    ridge = (590,858,1515)
    cowl = [(0,964,1008),(413,953,970),edge(plane(A,F,ridge,1),746,845)]
    f0,f1 = nose_high[:2]
    crease_tip = front.point(1,360,796)
    crest = (0,809,plane(f0,f1,crease_tip,2)(0,809,None))
    peak = (0,904,1665)
    h1 = plane(crest,crease_tip,peak,1)
    h2 = plane(cowl[0],cowl[1],peak,1)
    z = solve(lambda z:h1(412,None,z)-h2(412,None,z),1600)
    bend = edge(h1,412,z)
    # Turn the shoulder down along the marker corner.
    f3 = front.joint(3,741)
    f4 = front.corner(front_side,706)
    bonnet = plane(crease_tip,bend,f3,1)
    f2 = meet(bonnet,lambda h:front.joint(2,h))
    nose_high[2:] = [f2,f3,f4]

    paint(f0,f1,crease_tip,crest)
    paint(f1,f2,crease_tip)
    paint(crest,crease_tip,bend,peak)
    paint(peak,bend,cowl[1],cowl[0])
    paint(crease_tip,f2,f3,bend)
    paint(f3,ridge,bend)
    fan('paint',ridge,f3,f4,F)
    paint(ridge,F,A,cowl[2])
    paint(bend,ridge,cowl[1])
    paint(ridge,cowl[2],cowl[1])

    lens(front,'head',nose_low,nose_high,
         [[(333,581)],[],[(803,576),(825,581)],(583,578)],
         [[(357,661),(377,686),(403,701),(445,707)],[],
          [(775,704),(806,693),(826,670)],(709,704)])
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
    tail_low = tail.row(663,rear_side)
    tail_high = [r0,r1,r2,r3,R]

    lens(tail,'tail',tail_low,tail_high,
         [[(386,697)],[],[(779,704),(802,711)],(697,698)],
         [[(433,824),(448,861),(467,874)],[],
          [(772,842),(782,827),(785,756)],(873,858)],(rm,))

    def strip(top,bottom):
        for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
            paint(a,b,d,c)

    def band(sign,h,contour,rake,side):
        # Scale each successive rail at the corner so each quad stays planar.
        edge = End(sign,h,contour,[0]*(len(contour)-1)).corner(side,h)
        scale = (side(edge[2]+sign*rake,h+1)-edge[0])/edge[0]
        slopes = [rake-x*scale*(d2-d)/(x2-x) for (x,d),(x2,d2) in zip(contour,contour[1:])]
        return End(sign,h,contour,slopes)

    # The bumper projects beyond the lamps and starts turning further
    # outboard. Its last bevel is independent of the indicator wrap.
    intake = band(1,532,[(0,2220),(292,2213),(636,2151),(726,2086),
                         (800,1981),(835,1888)],.069,valance)
    shoulder = [intake.point(0,0,532),
                *(intake.joint(i,h) for i,h in enumerate([528,516,513,510],1)),
                intake.corner(valance,507)]
    # The ledge below the lamps rolls into the face of the bumper.
    ledge = [(x-.14*(h-y),h,z-.33*(h-y))
             for (x,y,z),h in zip(shoulder[1:-1],(561,571,565,568))]
    fan('paint',ledge[0],*nose_low[1::-1],shoulder[0],shoulder[1])
    for i in (1,2,3):
        a,b = ledge[i-1:i+1]
        fan('paint',a,nose_low[i],nose_low[i+1],b)
        paint(b,a,shoulder[i],shoulder[i+1])
    fan('paint',nose_low[-1],ledge[-1],shoulder[-2],shoulder[-1])
    chin = intake.row(292,valance)
    strip(shoulder,chin)
    return_edge = band(1,292,[(x,z) for x,h,z in chin],.74,valance)
    toe = [return_edge.point(0,0,282),
           *(return_edge.joint(i,h) for i,h in enumerate([281,273,262,255],1)),
           return_edge.corner(valance,250)]
    strip(chin,toe)
    bumper = band(-1,621,[(0,2495),(305,2495),(620,2456),(746,2425),
                          (806,2375)],.125,rear_side)
    rim = bumper.row(621,rear_side)
    paint(tail_low[0],tail_low[1],rim[1],rim[0])
    for a,b,c,d in zip(tail_low[1:],tail_low[2:],rim[1:],rim[2:]):
        fan('paint',a,b,d,c)
    lower = bumper.row(455,rear_side)
    strip(rim,lower)
    # Turn the bottom of the bumper inward along the diagonal running
    # from the outer corner to the bottom of the wheel opening.
    def rear_return(z,h):
        _,y0,z0 = lower[-1]
        line = y0+(y0-rear_base)*(z-z0)/(z0+axle+rear_span)
        return rear_side(z,h)+.16*(h-line)
    return_panel = band(-1,455,[(x,-z) for x,h,z in lower],.37,rear_return)
    heel = [return_panel.point(0,0,330),
            *(return_panel.joint(i,h) for i,h in enumerate([330,321,312],1)),
            return_panel.corner(rear_return,306)]
    strip(lower,heel)

    # The rocker turns under at 320 mm. The pinch line and the central
    # floor sit at separate heights, as in the side elevation.
    def arch(z,inner,span,fold_point,end):
        sign = 1 if z>0 else -1
        outer = front_side if z>0 else rear_side
        turn = sign*(fold_point[2]-z)
        def point(d,h):
            t = z+sign*d
            return (outer if d>turn else flank)(t,h),h,t
        apex = 678 if z>0 else 680
        lip = [point(span,end),point(span-arch_step,arch_height),point(span-27,457),
               point(span-68,545),point(240,599),point(153,649),
               point(54,apex),point(-54,apex),point(-153,647 if z>0 else 649),
               point(-240,596 if z>0 else 601)]
        trailing = [(-293,533),(-332,449),(-345,320)] if z>0 else [(-305,539),(-347,452),(-361,320)]
        lip.extend(point(d,h) for d,h in trailing)
        lip.append((lip[-1][0]-30,222,lip[-1][2]))
        a,b = (inner,end,lip[0][2]),(inner,158,lip[-1][2])
        u,v = (inner,715,a[2]),(inner,715,b[2])
        fan('trim',u,a,*lip[:7],v)
        fan('trim',v,b,*lip[:5:-1])
        face('trim',a,b,v,u)
        return lip,[lip[0],a,b]

    fw,ff = arch(axle,414,front_span,F,front_base)
    rw,rf = arch(-axle,570,rear_span,K,rear_base)
    paint(F,nose_high[-1],nose_low[-1],*fw[2:6])
    fan('paint',shoulder[-1],nose_low[-1],fw[2],fw[1])
    paint(shoulder[-1],chin[-1],toe[-1],*fw[:2])

    paint(F,K,*rw[4:12],*fw[11:4:-1])
    paint(*rw[11:13],*fw[12:10:-1])
    paint(K,R,tail_low[-1],rim[-1],lower[-1],*rw[:5])
    paint(lower[-1],heel[-1],rw[0])
    face('trim',fw[12],rw[12],rw[13],fw[13])
    # Fold each sill straight to the wheel well corners under the floor.
    face('trim',fw[13],rw[13],rf[2])
    face('trim',fw[13],rf[2],ff[2])
    p,q,r,s = [(0,v[1],v[2]) for v in (ff[1],ff[2],rf[2],rf[1])]
    fan('trim',ff[1],p,*toe,ff[0])
    face('trim',p,ff[1],ff[2],q)
    face('trim',q,ff[2],rf[2],r)
    face('trim',r,rf[2],rf[1],s)
    fan('trim',rf[1],s,*heel,rf[0])

    # The A- and C-pillars terminate on a narrower, chamfered roof.
    mount = [belt(788),pillar(699,954),belt(699)]
    paint(K,F,A,mount[0],mount[2],D)
    paint(K,R,r3,D)
    def roof_edge(z,panel):
        h = solve(lambda h:panel(pillar(z,h)[0],None,z)-h,1300)
        return pillar(z,h)
    height = drawing.size[2]
    peak_f,peak_r = (0,height,-4),(0,height-11,-815)
    p3 = (451,height-9,peak_f[2])
    p4 = edge(plane(peak_f,peak_r,p3,1),451,peak_r[2])
    a3 = pillar(peak_f[2],height-39)
    a4 = roof_edge(peak_r[2],plane(p3,p4,a3,1))
    screen_top = (0,1325,242)
    glass_top = (0,1322,-1176)
    # The brow turns into the pillar above the upper corner of the glass.
    # Keep the roof rail and the windscreen opening at distinct heights.
    a2 = pillar(221,1311)
    brow = [screen_top,(458,1303,227),(539,1286,256)]
    face('roof',peak_f,brow[0],brow[1])
    face('roof',peak_f,brow[1],p3)
    face('roof',p3,brow[1],brow[2])
    face('roof',p3,brow[2],a2)
    face('roof',p3,a2,a3)
    haunch = pillar(-949,1306)
    corner = (518,1290,-1107)
    middle = edge(plane(peak_r,p4,glass_top,1),435,-1141)
    a5 = roof_edge(-1105,plane(p4,a4,corner,1))
    lintel = [glass_top,middle,corner]
    face('roof',peak_r,glass_top,middle,p4)
    face('roof',p4,middle,corner)
    fan('roof',p4,corner,a5,haunch,a4)
    front_plane = plane(A,cowl[-1],a2,1)
    pillar_front = [edge(front_plane,730,791),edge(front_plane,713,706),
                    edge(front_plane,574,286)]
    back = [edge(deck,0,base[0]),edge(deck,305,base[0]),edge(deck,480,base[1]),
            edge(deck,618,base[2]),edge(deck,686,base[3])]

    rear_plane = plane(D,back[-1],a5,1)
    pillar_rear = [edge(rear_plane,663,-1450),edge(rear_plane,577,-1198)]

    paint(r0,r1,back[1],back[0])
    paint(r1,rm,back[2],back[1])

    paint(rm,r2,back[2])
    paint(r2,r3,*reversed(back[2:]))
    paint(r3,D,back[-1])
    window = [(694,928),(623,988),(421,1164),(208,1276),(92,1314),
              (-125,1324),(-403,1331),(-718,1320),(-847,1295),(-947,1243),
              (-1100,1120),(-1175,1004),(-1168,982)]
    w = [pillar(z,h) for z,h in window]
    face('frame',A,mount[0],mount[1],w[1],w[2],w[3],a2)
    face('frame',a2,*w[3:6],a3)
    face('frame',mount[1],mount[2],w[0],w[1])
    face('frame',a3,a4,haunch,a5,*w[9:4:-1])
    face('frame',a5,D,*w[12:8:-1])
    face('frame',D,mount[2],w[0],*w[:11:-1])
    face('frame',A,cowl[-1],*pillar_front,a2)
    face('frame',a2,pillar_front[-1],brow[-1])
    face('frame',D,back[-1],*pillar_rear,a5)
    face('frame',a5,pillar_rear[-1],lintel[-1])
    def crown(z,h):
        return pillar(z,h)[0]+14,h,z
    p,t = crown(105,1095),crown(-617,1128)
    fan('glass',p,t,*w[6::-1],*w[:11:-1],t)
    fan('glass',t,*w[6:])
    fan('glass',(0,1196,525),*cowl,*pillar_front,*reversed(brow))
    fan('glass',(0,1181,-1529),*back,*pillar_rear,*reversed(lintel))
    face('roof',peak_f,p3,p4,peak_r)
    face('roof',p3,a3,a4,p4)

    # The painted mirror flows into a low foot. A single pyramid makes
    # the glass look triangular in profile and exposes the mount head-on.
    mirror = [(x,h,525-.19*(x-812)) for x,h in
              [(798,925),(924,929),(951,941),(962,982),(951,1017),
               (931,1033),(830,1033),(804,1012)]]
    cap,outer,top = (811,967,650),(928,982,597),(870,1031,600)
    face('mirror',*mirror)
    fan('housing',outer,cap,*mirror[:6],top,cap)
    fan('housing',top,*mirror[5:],cap)
    stalk = [cap,mirror[-1],mirror[0]]
    for i,v in enumerate(stalk):
        j = (i+1)%3
        face('housing',v,stalk[j],mount[j])
        face('housing',v,mount[j],mount[i])

    # Trim follows the folds on the painted panels, clear lenses remain uninterrupted.
    front.insert(skin,'grille',[(0,577),(277,581),(335,713),(328,725),(0,730)])
    intake.insert(skin,'grille',[(0,313),(547,315),(568,322),(589,355),(0,354)])
    intake.insert(skin,'grille',[(0,378),(598,379),(626,422),(0,423)])
    intake.insert(skin,'grille',[(629,307),(733,309),(765,324),(784,389),(660,386)])
    intake.insert(skin,'accent',[(0,331),(165,331),(165,496),(0,496)],inset=2.46)
    tail.insert(skin,'accent',[(0,699),(165,699),(165,864),(0,864)],inset=3)

    # Tourer V, 1998 catalogue pp. 3/16. The blade rolls down into two
    # broad feet. The stop lens closes the middle of the trailing edge.
    def seat(x,z):
        return x,deck(x,None,z)+.25,z
    def across(a,b,tag='wing'):
        face(tag,a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),full=True)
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
        across(a,b)
        across(b,h)
        across(h,l)
        across(l,g)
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
    perimeter = [A,cowl[-1],*pillar_front,brow[-1],a2,a3,a4,haunch,a5,lintel[-1],
                 *reversed(pillar_rear),back[-1],D,*reversed(mount)]
    skin.stations = dict(front=nose_high,rear=tail_high,frontArch=fw,rearArch=rw,
                         cowl=cowl,brow=brow,lintel=lintel,back=back,rail=perimeter,
                         wingRear=wing_rear,wingFront=wing_front)
    skin.physics = dict(
        body=[metres((z,x,h)) for x,h,z in [rim[0],rim[2],rim[-1],K,F,shoulder[-1],shoulder[2],shoulder[0]]],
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
