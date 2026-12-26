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
    views = reference = '1998 Toyota Chaser p.21 • Avante G common shell, pp.3/16 Tourer V'
    # Uniform scales only. The origin is midway between axles at ground level.
    images = json.loads((folder/'docs/calibration.json').read_text())['drawings']


def body(drawing):
    skin = Skin()
    paint, face, fan = skin.paint, skin.face, skin.fan
    axle = drawing.size[3]/2

    def crease(z):
        return 785-.022*z

    def flank(z,h):
        return 877.5+.064*(h-crease(z))

    def front_side(z,h):
        return flank(z,h)-.11*(z-F[2])

    def rear_side(z,h):
        return flank(z,h)+.085*(z-K[2])

    def belt(z):
        h = 943-.022*z
        return 877.5-.645*(h-crease(z)),h,z

    def pillar(z,h):
        x,y,_ = belt(z)
        return x-.555*(h-y),h,z

    F = (877.5,crease(axle+240),axle+240)
    K = (877.5,crease(-axle-240),-axle-240)
    A,D = belt(855),belt(-1605)
    # The outer lens turns before the lower bumper. Ends are specified at
    # lens centre height, with a separate vertical rake at each end.
    front = End(1,644,[(0,2155),(290,2145),(619,2083),(741,2010),(838,1891)],[-.254]*4)
    tail = End(-1,770,[(0,2438),(305,2438),(641,2396),(755,2360),(818,2282)],[-.118]*4)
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
    nose_high = front.row(724,front_side)
    def edge(panel,x,z):
        return x,panel(x,None,z),z

    def meet(slope,at):
        def gap(h):
            x,_,z = at(h)
            return h-slope(x,None,z)
        return at(solve(gap,724))

    cowl = [(0,962,1015),(416,959,968),(718,946,846)]
    fender = plane(A,F,cowl[-1],1)
    f0,f1 = nose_high[:2]
    crest = (0,804,2102)
    shoulder_plane = plane(f0,f1,crest,1)
    crease_tip = meet(shoulder_plane,lambda h:front.point(1,360,h))
    peak = (0,894,1656)
    h1 = plane(crest,crease_tip,peak,1)
    h2 = plane(cowl[0],cowl[1],peak,1)
    z = solve(lambda z:h1(412,None,z)-h2(412,None,z),1600)
    bend = edge(h1,412,z)
    # Intersect each lamp rail with the panel above it, preserving the
    # uninterrupted fender plane from the lamp corner to the A-pillar.
    f3 = meet(fender,lambda h:front.joint(3,h))
    f4 = meet(fender,lambda h:front.corner(front_side,h))
    bonnet = plane(crease_tip,bend,f3,1)
    f2 = meet(bonnet,lambda h:front.joint(2,h))
    nose_high[2:] = [f2,f3,f4]

    # The bonnet crease ends exactly where all three planes meet.
    apron = plane(bend,cowl[1],cowl[2],1)
    def seam(z):
        x = solve(lambda x:fender(x,None,z)-apron(x,None,z),610)
        return edge(fender,x,z)
    def gap(z):
        x,h,_ = seam(z)
        return h-bonnet(x,None,z)
    ridge = seam(solve(gap,1580))
    paint(f0,f1,crease_tip,crest)
    paint(f1,f2,crease_tip)
    paint(crest,crease_tip,bend,peak)
    paint(peak,bend,cowl[1],cowl[0])
    paint(crease_tip,f2,f3,ridge,bend)
    paint(f3,f4,F,A,cowl[2],ridge)
    paint(bend,ridge,cowl[2],cowl[1])

    lens(front,'head',nose_low,nose_high,
         [[(338,575),(349,571)],[],[(807,574),(821,578),(829,590)],(570,572)],
         [[(352,649),(375,687),(397,700)],[(692,699)],
          [(812,696),(826,691),(832,679)],(702,698)])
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
    tail_low = tail.row(645,rear_side)
    tail_high = [r0,r1,r2,r3,R]

    lens(tail,'tail',tail_low,tail_high,
         [[(374,706),(381,696),(412,692)],[(727,695)],
          [(793,699),(800,704),(805,711)],(693,695)],
         [[(435,819),(459,865),(472,872)],[(711,864),(745,856)],
          [(789,833),(803,815),(806,796)],(869,846)],(rm,))

    def strip(top,bottom):
        for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
            paint(a,b,d,c)

    def band(sign,h,contour,rake,side):
        # Scale each successive rail at the corner so each quad stays planar.
        edge = End(sign,h,contour,[0]*(len(contour)-1)).corner(side,h)
        scale = (side(edge[2]+sign*rake,h+1)-edge[0])/edge[0]
        slopes = [rake-x*scale*(d2-d)/(x2-x) for (x,d),(x2,d2) in zip(contour,contour[1:])]
        return End(sign,h,contour,slopes)

    def fold(row,side,rake,h):
        sign = 1 if row[0][2]>0 else -1
        profile = band(sign,row[0][1],[(x,sign*z) for x,y,z in row],rake,side)
        bottom = profile.row(h,side)
        strip(row,bottom)
        return bottom

    def fascia(row,side,d,h,rake):
        # The upper bumper follows the lamp sill on a parallel fold. The
        # succeeding vertical faces have their own rake, with no twisted quads.
        sign = 1 if row[0][2]>0 else -1
        upper = fold(row,side,(d-sign*row[0][2])/(h-row[0][1]),h)
        return upper,band(sign,h,[(x,sign*z) for x,y,z in upper],rake,side)

    shoulder,intake = fascia(nose_low,front_side,2220,532,.086)
    chin = intake.row(280,front_side)
    strip(shoulder,chin)
    toe = fold(chin,front_side,.39,258)
    rim,bumper = fascia(tail_low,rear_side,2495,591,.053)
    lower = bumper.row(402,rear_side)
    strip(rim,lower)
    heel = fold(lower,rear_side,.58,313)

    # The rocker turns under at 320 mm. The pinch line and the central
    # floor sit at separate heights, as in the side elevation.
    def arch(z,inner,span,fold_point,end):
        sign = 1 if z>0 else -1
        outer = front_side if z>0 else rear_side
        turn = sign*(fold_point[2]-z)
        def point(d,h):
            t = z+sign*d
            return (outer if d>turn else flank)(t,h),h,t
        apex = 686 if z>0 else 680
        lip = [point(span,end),point(span,355),point(span-15,457),
               point(span-58,551),point(turn,610),point(153,657),
               point(55,apex),point(-55,apex),point(-153,657),point(-240,610),
               point(-305,539),point(-347,452),point(-361,320)]
        lip.append((lip[-1][0]-30,222,lip[-1][2]))
        a,b = (inner,end,lip[0][2]),(inner,158,lip[-1][2])
        u,v = (inner,715,a[2]),(inner,715,b[2])
        fan('trim',u,a,*lip[:7],v)
        fan('trim',v,b,*lip[:5:-1])
        face('trim',a,b,v,u)
        return lip,[lip[0],a,b]

    fw,ff = arch(axle,414,363,F,207)
    rw,rf = arch(-axle,570,361,K,274)
    paint(F,nose_high[-1],nose_low[-1],shoulder[-1],chin[-1],toe[-1],*fw[:5])

    paint(F,K,*rw[4:12],*fw[11:3:-1])
    paint(*rw[11:13],*fw[12:10:-1])
    paint(K,R,tail_low[-1],rim[-1],lower[-1],heel[-1],*rw[:5])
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
    mount = [belt(785),pillar(709,987),belt(709)]
    paint(K,F,A,mount[0],mount[2],D)
    paint(K,R,r3,D)
    def roof_edge(z,panel):
        h = solve(lambda h:panel(pillar(z,h)[0],None,z)-h,1300)
        return pillar(z,h)
    height = drawing.size[2]
    peak_f,peak_r = (0,height,-92),(0,height-4,-811)
    p3 = (449,height-9,peak_f[2])
    p4 = edge(plane(peak_f,peak_r,p3,1),449,peak_r[2])
    a3 = pillar(peak_f[2],height-43)
    a4 = roof_edge(peak_r[2],plane(p3,p4,a3,1))
    screen_top = (0,1337,229)
    glass_top = (0,1327,-1176)
    def header(peak,p,rail,centre,mid,cap,outer):
        middle = edge(plane(peak,p,centre,1),435,mid)
        fold = plane(p,rail,cap,1)
        tip = roof_edge(outer,fold)
        face('roof',peak,centre,middle,p)
        face('roof',p,middle,cap)
        face('roof',p,cap,tip,rail)
        return [centre,middle,cap],tip
    brow,a2 = header(peak_f,p3,a3,screen_top,226,(515,1312,219),209)
    lintel,a5 = header(peak_r,p4,a4,glass_top,-1141,(515,1308,-1119),-1125)
    front_plane = plane(A,cowl[-1],a2,1)
    pillar_front = [edge(front_plane,687,744),edge(front_plane,541,275)]
    back = [edge(deck,0,base[0]),edge(deck,305,base[0]),edge(deck,480,base[1]),
            edge(deck,618,base[2]),edge(deck,686,base[3])]

    rear_plane = plane(D,back[-1],a5,1)
    pillar_rear = [edge(rear_plane,656,-1446),edge(rear_plane,540,-1180)]

    paint(r0,r1,back[1],back[0])
    paint(r1,rm,back[2],back[1])

    paint(rm,r2,back[2])
    paint(r2,r3,*reversed(back[2:]))
    paint(r3,D,back[-1])
    window = [(699,936),(623,1001),(450,1150),(219,1276),(90,1310),
              (-123,1336),(-412,1339),(-723,1328),(-863,1300),(-964,1242),
              (-1100,1122),(-1176,993),(-1164,982),(-932,971),(-260,956)]
    w = [pillar(z,h) for z,h in window]
    face('frame',A,mount[0],mount[1],w[1],w[2],w[3],a2)
    face('frame',a2,*w[3:6],a3)
    face('frame',mount[1],mount[2],w[0],w[1])
    face('frame',a3,a4,a5,*w[9:4:-1])
    face('frame',a5,D,*w[12:8:-1])
    face('frame',D,mount[2],w[0],*w[:11:-1])
    face('frame',A,cowl[-1],*pillar_front,a2)
    face('frame',a2,pillar_front[-1],brow[-1])
    face('frame',D,back[-1],*pillar_rear,a5)
    face('frame',a5,pillar_rear[-1],lintel[-1])
    def crown(z,h):
        return pillar(z,h)[0]+14,h,z
    p,t = crown(105,1095),crown(-617,1128)
    fan('glass',p,t,*w[6::-1],*w[:13:-1],t)
    fan('glass',t,*w[6:15])
    fan('glass',(0,1152,621),*cowl,*pillar_front,*reversed(brow))
    fan('glass',(0,1185,-1532),*back,*pillar_rear,*reversed(lintel))
    face('roof',peak_f,p3,p4,peak_r)
    face('roof',p3,a3,a4,p4)

    mirror = [(x,h,514-.32*(x-812)) for x,h in
              [(786,956),(924,962),(953,974),(964,1011),(955,1054),
               (930,1075),(823,1075),(794,1051)]]
    cap = (881,1016,604)
    face('mirror',*mirror)
    fan('housing',cap,*mirror)
    stalk = [cap,mirror[-1],mirror[0]]
    for i,v in enumerate(stalk):
        j = (i+1)%3
        face('trim',v,stalk[j],mount[j])
        face('trim',v,mount[j],mount[i])

    # Trim follows the folds on the painted panels, clear lenses remain uninterrupted.
    front.insert(skin,'grille',[(0,568),(270,568),(320,696),(313,706),(0,706)])
    intake.insert(skin,'grille',[(0,291),(548,291),(568,297),(589,337),(0,337)])
    intake.insert(skin,'grille',[(0,354),(595,354),(623,411),(0,411)])
    intake.insert(skin,'grille',[(634,294),(737,298),(766,316),(792,388),(670,387)])
    intake.insert(skin,'accent',[(0,337),(165,337),(165,502),(0,502)],inset=2.46)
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
    perimeter = [A,cowl[-1],*pillar_front,brow[-1],a2,a3,a4,a5,lintel[-1],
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
        headCenter=metres(front.point(1,557,638)),
        frontIndicator=metres(front.point(3,804,638)),
        rearIndicator=metres(tail.point(3,790,788)))
    return skin


if __name__ == '__main__':
    out = Path(sys.argv[sys.argv.index('--')+1])
    out.mkdir(exist_ok=True,parents=True)
    module = build(Drawing,folder,out,body,'Toyota Chaser',limit=800)
    (out/'jzx100-mesh.mjs').write_text('// Toyota Chaser • reference/blueprints/Toyota-Chaser-JZX100/model.py\n'+module)
