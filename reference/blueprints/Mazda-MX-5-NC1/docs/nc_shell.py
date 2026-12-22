"""NC soft-top, folded. Original half-section construction in game mm.

X = car left, H = height from the road, Z = distance forward of mid-wheelbase.
Use model.py in Blender to build the scenes. Never read back a game mesh here.
"""
from blender_shell import Skin, End, plane_height, solve


COAMING=(723,836,377)
REAR_EDGE=(727,865,-645)
DOOR=(826,721,753)
# The open side drawing puts the leading glass at Z=395 at H=1000.
# Keep the wiper recess behind the rear edge of the bonnet in plan.
COWL=(222,886,604)
BONNET=(140,838,1297)


def bonnet_height(x,z):
    return plane_height(COWL,COAMING,BONNET,x,z)


GUTTER=(430,bonnet_height(430,564),564)


def intersect(at,level=bonnet_height):
    """Where a crease parametrised by height reaches a sheet of metal."""
    def error(h):
        x,_,z=at(h)
        return h-level(x,z)
    return at(solve(error,740))


def depth(a,b,c,x,h):
    return plane_height(*[(w,z,y) for w,y,z in (a,b,c)],x,h)


def other(p):
    return -p[0],p[1],p[2]


def span(s, tag, a, b):
    """One continuous, planar panel spanning the centreline."""
    s.face(tag,a,b,other(b),other(a),full=True)


def strip(s, tag, a, b, order):
    """Join two ordered polylines. Set the direction of every crease explicitly."""
    i = j = 0
    for step in order:
        u,v = a[i],b[j]
        if step == 'a':
            i += 1
            s.face(tag,u,v,a[i])
        else:
            j += 1
            s.face(tag,u,v,b[j])
    assert i == len(a)-1 and j == len(b)-1, (a,b,order)


def across(a,b,c,h,z):
    return plane_height(*[(y,x,t) for x,y,t in (a,b,c)],h,z),h,z


def front(s, v):
    # The swept eyebrows turn behind the separate, much more upright lower bumper.
    early = v == 1
    contour = ([(0,1945),(218,1928),(554,1828),(747,1600.64)] if early else
               [(0,1970),(295,1955),(590,1828),(767,1633.3)])
    top = End(1,535,contour,[-.93,-.875,-.613] if early else [-1.09,-1.079,-1.19])
    low = [top.point(0,0,535), top.joint(1,535), top.joint(2,535), top.point(2,contour[-1][0],535)]
    # The bonnet has a narrow crown, one long panel on each side and
    # one apron across the nose. Meet the lamp bends at their intersections.
    shoulder=intersect(lambda h:top.joint(2,h))
    corner=intersect(lambda h:top.point(2,723,h))
    def apron(x,z):
        return plane_height(BONNET,other(BONNET),shoulder,x,z)
    brow=intersect(lambda h:top.joint(1,h),apron)
    high = [intersect(lambda h:top.point(0,0,h),apron),brow,shoulder,corner]
    # From the inside tip to the outside return, intersecting the same two
    # sheets as the paint. The NC1's rounder inside tip stands further upright.
    lens = ([([(300,614),(339,578)],598,[(636,612),(687,644)]),
             ([(304,649),(383,709)],727,[(657,723),(688,696)])] if early else
            [([(311,574),(408,571)],594,[(643,619),(696,652)]),
             ([(311,574),(395,691)],727,[(654,727),(694,692)])])
    top.surround(s,'head',low,high,lens)
    slope = {1:[.224,.224,.255], 2:[.268,.268,.30], 3:[.13,.13,.221]}[v]
    lower = End(1,535,contour,slope)
    h,k,l = {1:(175,183,193),2:(185,202,187),3:(178,178,182)}[v]
    bottom = [lower.point(0,0,h),lower.joint(1,k),lower.joint(2,l),
              lower.point(2,{1:697,2:744,3:754}[v],189)]
    for i in range(3):
        s.paint(*low[i:i+2],bottom[i+1],bottom[i])
    # Outer and lower edges were read independently. The smile on NC2 wraps
    # into a pointed pocket. The last bumper has a wider bar and a short chin.
    if early:
        mouth = [(0,479),(313,478),(374,449),(384,383),(348,324),(270,303),(0,297)]
        fog = [(504,391),(538,449),(604,449),(638,391),(604,330),(538,330)]
        lower.insert(s,'grille',[(0,255),(425,255),(360,208),(0,204)])
    elif v == 2:
        mouth = [(0,524),(393,519),(445,483),(418,403),(354,314),(219,271),(0,250)]
        fog = [(471,285),(522,402),(609,464),(742,502),(718,375),(681,306),(595,284)]
    else:
        mouth = [(0,388),(387,388),(327,306),(165,257),(0,243)]
        fog = [(563,330),(598,435),(581,454),(644,480),(710,467),(745,353),(707,318)]
        lower.insert(s,'accent',[(0,512),(422,490),(387,388),(0,388)])
        lower.insert(s,'grille',[(303,180),(342,202),(538,202),(540,184)])
    lower.insert(s,'grille',mouth)
    lower.insert(s,'grille',fog)
    return high,low[-1],bottom


def rear(s,v,deck,wing,lip):
    # Horizontal capsule on two facets. Facelift lens has a squarer outboard end.
    early = v == 1
    lamp = End(-1,720,[(0,1958),(303,1959),(548,1912),(708,1716)],[-.052,-.052,-.10])
    low = [lamp.point(0,0,615),lamp.joint(1,615),lamp.joint(2,600)]
    # The inner edge of the lid is a single plane. Its two side panels
    # meet the tips of the lamps and the crest of the wheel arches.
    def height(a,b,c,point):
        return point(solve(lambda y: y-plane_height(a,b,c,point(y)[0],point(y)[2]),830))
    centre=lamp.joint(1,848)
    bend=height(deck,other(deck),centre,lambda y:lamp.joint(2,y))
    outside=height(wing,deck,bend,lambda y:lamp.point(2,707,y))
    high = [lamp.point(0,0,848),centre,bend,outside]

    # The wing from the arch to the outside of the lamp is one plane.
    # The crease at its lower edge follows the bumper seam.
    top=lip[-1]
    def corner_error(x):
        p=lamp.point(2,x,657)
        return across(top,wing,outside,p[1],p[2])[0]-x
    corner=lamp.point(2,solve(corner_error,780),657)
    upper=across(top,wing,outside,594,-1420)
    low.append(corner)
    s.paint(top,upper,corner,outside,wing)
    lens = [([(356,719),(394,641)],641,[(667 if early else 676,641),(700,711)]),
            ([(356,719),(394,802)],795,[(666 if early else 674,792),(700,711)])]
    lamp.surround(s,'tail',low,high,lens,centre=False)
    span(s,'paint',low[1],high[1])
    def plate(h):
        return 165,h,lamp.point(0,303,h)[2]-2
    span(s,'plate',plate(632),plate(788))
    # The bumper projects behind the deck, then tucks underneath the valance.
    tip=(0,539,-2050)
    def turn(x,z,a,b,c):
        return x,plane_height(a,b,c,x,z),z
    inner=turn(418 if early else 380,-2026,low[1],other(low[1]),tip)
    outer=turn(613 if early else 621,-1925,low[1],low[2],inner)
    s.paint(tip,inner,low[1])
    s.face('paint',tip,low[1],other(low[1]),full=True)
    s.paint(low[1],low[2],outer,inner)
    s.paint(low[2],low[3],outer)
    # The bumper corner rises to meet the tail's outer return. Solve each
    # joint in both adjacent planes so light moves across the entire band.
    start=(426,368 if early else 410,-1988 if early else -1999)
    joint=(0,start[1],depth(tip,inner,start,0,start[1]))
    waist=(837.5,389,-1506)
    end=across(upper,corner,waist,439,-1598)
    s.paint(upper,waist,end,corner)
    px=solve(lambda x: depth(inner,outer,start,x,327)-depth(outer,low[-1],end,x,327),630)
    curve=(px,327,depth(inner,outer,start,px,327))
    s.paint(tip,inner,start,joint)
    s.paint(inner,outer,curve,start)
    s.paint(outer,low[-1],end,curve)
    valance=(532,245,-1872)
    x=solve(lambda x:depth(outer,low[-1],end,x,257)-depth(start,curve,valance,x,257),660)
    last=(x,257,depth(start,curve,valance,x,257))
    bottom=[(0,245,depth(joint,start,valance,0,245)),valance,last]
    s.face('paint' if early else 'trim',joint,start,valance,bottom[0])
    s.paint(start,curve,last,valance)
    s.paint(curve,end,last)
    foot=across(waist,end,last,194,-1539)
    s.paint(waist,foot,last,end)
    lip.extend([upper,waist,foot])
    return high[1:],bottom


def arch(sign,v,inner,front=None):
    # Opening and wheelhouse. A flat inner wall and two deep upper returns
    # leave the required turning envelope intact, including the 40 mm drop.
    def point(w,h,t):
        return w,h,sign*(1165+t)
    front_axle=sign==1
    lip=[point(804,166 if front_axle else 197.96,-366),point(860,447,-346),
         point(858,568,-271),point(859 if front_axle else 860,674,-116)]
    lip.append(point(858,671,116) if front_axle else point(860,674,137))
    if front_axle:
        # The arch runs all the way to the base of the A-pillar.
        lip[3]=(859,plane_height(inner,COAMING,lip[4],859,1049),1049)
    lip[2]=across(inner,lip[1],lip[3],568,sign*894)
    if front_axle:
        high,corner,base=front
        if v==1:
            # The shorter nose turns in later and more sharply.
            f=point(847,565,264)
            lip.extend([f,point(824,415,345),point(780,194,360)])
        else:
            f=across(lip[4],high,corner,565,1429)
            lip.extend([f,across(f,corner,base,415,1510),across(f,corner,base,194,1525)])
    return lip


def liner(s,lip,sign):
    x=432 if sign==1 else 608
    a,b,c,d=[(x if h>135 else 0,h,sign*(1165+t)) for h,t in [(135,-366),(704,-366),(704,387),(135,387)]]
    s.face('trim',a,b,c,d)
    strip(s,'trim',lip,[a,b,c,d],'abaabaaaba')
    return a,d


def body(v):
    s = Skin()
    # Three separate nose profiles, one scuttle and tail hard point set.
    front_top,front_corner,front_base=front(s,v)
    lo,hi = (852,444,704),(852,472.16,-704)
    belt = DOOR
    # Intersect the sloping shoulder and door planes at the rear quarter.
    def shoulder(x):
        return plane_height(belt,COAMING,REAR_EDGE,x,-741)
    w=solve(lambda x: shoulder(x)-plane_height(lo,belt,hi,x,-741),852)
    up=(w,shoulder(w),-741)
    f=arch(1,v,belt,(front_top[-1],front_corner,front_base[-1]))
    r=arch(-1,v,up)

    # Each arch crest is one planar strip where it climbs from the door.
    def front_wing(h,z):
        return across(f[3],f[4],belt,h,z)
    def rear_wing(h,z):
        return across(r[3],r[4],up,h,z)
    def beside_lamp(h):
        z=solve(lambda z: front_wing(h,z)[0]-across(f[5],front_top[-1],front_corner,h,z)[0],1310)
        return front_wing(h,z)
    tip=intersect(beside_lamp)
    r_peak=rear_wing(834,-1080)
    shelf=(582,950,-1350)
    def deck_height(h):
        p=rear_wing(h,-1319)
        return plane_height(REAR_EDGE,r_peak,shelf,p[0],p[2])-h
    haunch=[up,r_peak,rear_wing(solve(deck_height,844),-1319)]
    tail_top,tail_base=rear(s,v,shelf,haunch[2],r)
    fi,fo=liner(s,f,1)
    ri,ro=liner(s,r,-1)

    # Bottom closing panels share their edge with each wheelhouse.
    for lip,a,b,end in [(f,fi,fo,front_base),(r,ri,ro,tail_base)]:
        s.fan('trim',b,lip[-1],*end[::-1])
    s.face('trim',f[0],fi,ri)
    s.face('trim',f[0],ri,r[0])

    # Door waist between the two separate flares. The facelift gains a
    # protruding sill, just below the recess in the doors.
    if v!=1:
        a,b=(799,260,633),(799,285.32,-633)
        s.paint(f[0],a,b,r[0])
        s.paint(a,lo,hi,b)
        s.paint(f[0],a,lo)
        s.paint(r[0],b,hi)
    else:
        s.paint(f[0],lo,hi,r[0])
    s.paint(lo,belt,up,hi)

    strip(s,'paint',f[:4],[lo,belt],'abaa')
    s.paint(belt,f[3],f[4],tip,COAMING)
    strip(s,'paint',f[4:],[tip,front_top[-1],front_corner,front_base[-1]],'abbaab')
    strip(s,'paint',r[:5],[hi,*haunch],'abaabab')
    # Folded roof sits on the flat shelf behind the two hoops. The front
    # edge of the coaming follows the bottom bow of the glass.
    c,d = COAMING,REAR_EDGE
    deck = shelf
    s.paint(belt,c,d,up)
    strip(s,'paint',[up,haunch[1],haunch[2],tail_top[2]],[d,deck,tail_top[1]],'ababa')
    s.paint(deck,*tail_top[:2])
    span(s,'paint',deck,tail_top[0])

    # Keep the whole painted sweep from the screen to the outer lens flat.
    nose,cowl,mid=BONNET,COWL,GUTTER
    span(s,'paint',nose,cowl)
    s.paint(cowl,mid,c,tip,front_top[3],front_top[2],nose)
    s.paint(front_top[0],front_top[1],front_top[2],nose)
    s.face('paint',front_top[0],nose,other(nose),full=True)

    dash = (628,822,241)
    back = (654,875,-785)
    seat_rear = (550,454,-716)
    s.fan('trim',dash,c,mid,cowl)
    span(s,'trim',dash,cowl)
    s.paint(c,d,back)
    s.face('trim',back,d,deck)
    span(s,'trim',deck,back)
    s.face('trim',dash,c,back)
    s.face('trim',dash,back,seat_rear)
    span(s,'trim',seat_rear,dash)
    span(s,'trim',seat_rear,back)
    return s


def mirrors():
    s=Skin()
    # A single faceted shell per side, including the tapered foot. Mirror
    # faces lean in plan so that they remain visible from the driver's seat.
    rim=[(786,855),(912,823),(968,886),(930,949),(804,945)]
    edge=[(x,h,56-.425*(x-795)) for x,h in rim]
    cap=(884,905,165)
    # The mounting edge sits 1 mm inside the shoulder, along its slope.
    def foot(x,z):
        return x,plane_height(COAMING,REAR_EDGE,DOOR,x,z)-1,z
    seat,heel=foot(758,122),foot(785,77)
    s.face('mirror',*edge)
    s.fan('housing',cap,*edge[1:],seat,heel,edge[1])
    s.fan('housing',edge[0],edge[4],seat,heel,edge[1])
    return s


def cabin():
    s=Skin()
    # Seat backs taper up to the integrated head restraints. The bottom
    # edge rests on the tub floor. The hoops have a silver front and black rear.
    pairs=[[(300+sign*w,h,z) for w,h,z in [(189,530,-521),(112,1084,-649),(104,1084,-747)]] for sign in (-1,1)]
    for tri in pairs:
        s.face('seat',*tri)
    for i in range(3):
        strip(s,'seat',*[[row[i],row[(i+1)%3]] for row in pairs],'ab')
    def hoop(direction,w,h,offset,dy):
        x=301+direction*w
        return (x,h,-796),(x-direction*offset,h-dy,-810),(x,h,-881)
    rows=[hoop(-1,168,873,62,0),hoop(-1,117,1137,48,50),
          hoop(1,117,1137,48,50),hoop(1,168,873,62,0)]
    for a,b in zip(rows,rows[1:]):
        for i in range(3):
            strip(s,'metal' if i==0 else 'seat',[a[i],a[(i+1)%3]],[b[i],b[(i+1)%3]],'ab')
    return s


def screen():
    s=Skin()
    # Three rails, exterior leading edge, glass border, and the trailing
    # edge of the pillar. The glass is the only smoothly shaded panel.
    outer=[COAMING,(582,1167,-12),(506,1229,-47),(0,1245,-42)]
    def along(a,b,z):
        return tuple(p+(q-p)*(z-a[2])/(b[2]-a[2]) for p,q in zip(a,b))
    inner=[(665,854,373)]
    back=[along(COAMING,REAR_EDGE,285)]
    for j,(x,h,z) in enumerate([(537,1140,-90),(471,1189,-128),(0,1207,None)]):
        a,b=outer[j:j+2]
        c,d=inner[-1],back[-1]
        e=(x,h,depth(a,b,c,x,h))
        inner.append(e)
        # Intersect the outside and inside pillar panels at the trailing rail.
        if z is None:
            y=solve(lambda y: depth(a,b,d,0,y)-depth(c,e,d,0,y),1220)
            back.append((0,y,depth(a,b,d,0,y)))
        else:
            y=solve(lambda y: across(a,b,d,y,z)[0]-across(c,e,d,y,z)[0],1160)
            back.append(across(a,b,d,y,z))
        s.face('frame',a,b,e,c)
        s.face('frame',a,b,back[-1],d)
        s.face('lining',c,e,back[-1],d)
    base=[inner[0],GUTTER,COWL]
    # Keep the last diagonal on the same side of the glass as the A-pillar.
    # Crossing from the outer gutter to the centre puts a crease in reflections.
    strip(s,'glass',base,inner,'babab')
    s.face('glass',COWL,other(COWL),inner[-1],full=True)
    s.face('lining',base[0],outer[0],base[1])
    s.face('lining',inner[0],outer[0],back[0])
    # The fixed quarterlights share their bottom edge with the door cap.
    top=along(back[0],back[1],103)
    foot=along(COAMING,REAR_EDGE,94)
    s.face('quarter',back[0],top,foot)
    s.face('divider',foot,top,along(COAMING,REAR_EDGE,68))
    return s
