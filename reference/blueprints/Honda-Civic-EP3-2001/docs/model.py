"""Japanese EP3 Type R, 2001 and 2004. Coordinates (left, up, forward), mm.
Run via tools/blender-bg.py --factory-startup --python-exit-code 1 -P ... -- OUT
"""
from pathlib import Path
from types import SimpleNamespace
import sys

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root))
from blender_shell import Skin, End, build, solve, plane_height


def body(c):
    s = Skin(dict(sleeve='metal',bore='grille'))
    face = s.face
    fl = c.key == 'ep3fl'

    def strip(tag, a, b):
        for u, v, p, q in zip(a, a[1:], b, b[1:]):
            face(tag, u, v, p)
            face(tag, v, q, p)

    def bridge(tag, *rows):
        for a, b in zip(rows, rows[1:]):
            strip(tag, a, b)

    def opposite(point):
        x,y,z = point
        return -x,y,z

    # Flat centre panels span both sides. Their boundary stays shared
    # with the adjacent folds without adding a row of vertices at x=0.
    def span(tag,a,b):
        face(tag,opposite(a),a,b,opposite(b),full=True)

    def apron(rows):
        for a,b in zip(rows,rows[1:]):
            span('paint',a[1],b[1])
            strip('paint',a[1:],b[1:])

    def decal(end,tag,lower,upper,offset):
        def placed(p):
            x,y,z = end.point(0,*p)
            return x,y,z+end.sign*offset
        span(tag,placed(lower),placed(upper))

    # Keep the lens plane through (325,2093) and (648,1995) in plan.
    # Its intersection with the flat nose leaves the lens vertices intact.
    grille_edge = 648-(2110-1995)*(648-325)/(2093-1995)
    nose_plan = [(0,2110),(grille_edge,2110),(648,1995),(800,1857)]
    nose = End(1,490,nose_plan,[-1.02]*3)
    front = End(1,490,nose_plan,[.076 if fl else .08]*3)
    # From the side the tailgate is nearly upright. Only the outer
    # corner of each one-piece lens sweeps forward towards the roof.
    hatch_plan = [(0,1962),(356,1962),(736,1816),(798,1704)]
    hatch = End(-1,660,hatch_plan,[-.064,-.064,-.427])

    def row(end, heights):
        plan = nose_plan if end.sign==1 else hatch_plan
        return [end.point(i,x,y) for i,(x,_),y in zip([0,1,2,2],plan,heights,strict=True)]

    # Carry the shoulder and the side glazing to the hatch. The side window
    # and the C-pillar share a plane up to the edge of the rear screen.
    def shoulder(z):
        return 847.5, 783-.041*z, z

    def flank(z,y):
        return 847.5+.055*(y-shoulder(z)[1]),y,z

    def belt(z):
        return 791,885-.041*(z-910),z

    def window(z,y):
        # The upper side glass follows the taper in the plan view.
        # Keep the C-pillar on one plane from the quarter window back.
        door = min(1,max(0,(130-z)/835))
        quarter = min(1,max(0,(-705-z)/500))
        tilt = .564+.046*door+.074*quarter
        width,height,_ = belt(z)
        return width-tilt*(y-height),y,z

    def fender(z,y):
        width,height,_ = belt(z)
        outer,lower,_ = shoulder(z)
        return outer-(outer-width)*(y-lower)/(height-lower)

    front_low = row(nose,[490]*4)
    hood_height = solve(lambda y: fender(nose.point(2,800,y)[2],y)-800,819)
    hood = row(nose,[690,690,795,hood_height])
    # Use the Si apertures for both versions. Each lens has one finish
    # across the fold, without outlining a reflector or projector.
    lamp = (([(412,598),(432,574)],574,[(752,579),(775,586)]),
            ([(417,615),(491,705),(575,761)],775,[(728,780),(746,765)]))
    span('paint',front_low[1],hood[1])
    nose.surround(s,'head',front_low,hood,lamp,centre=False)
    # Intersect the bumper face with the plane through the wheel arch
    # foot and the next return. The lower corners then need no extra
    # support at the sill, and both triangles of each return are coplanar.
    def corner(base,above,foot,sweep):
        x,y,z = base[-1]
        x1,_,z1 = base[-2]
        u,h,v = above[-1]
        a,b,c = foot
        t = (b-y)/(h-y)
        line = (a-sweep*c-t*(u-sweep*v))/(1-t)
        k = (line-x+sweep*z)/(x1-x-sweep*(z1-z))
        base[-1] = x+k*(x1-x),y,z+k*(z1-z)

    # The arch ends at the valance behind the wheel, above the sill.
    front_foot,rear_foot = flank(1638,155),flank(-1638,242)
    front_sweep,rear_sweep = -.38,.29
    front_base = row(front,[160]*4)
    corner(front_base,front_low,front_foot,front_sweep)
    front_rows = [front_base,front_low]
    apron(front_rows)
    # The early car has a single oval mouth. The facelift has a squared
    # centre opening, separate brake ducts and a deeper grille.
    def grille(end,lower,upper,outer):
        decal(end,'grille',(grille_edge,lower),(grille_edge,upper),2)
        end.insert(s,'grille',[(grille_edge,lower),*outer,(grille_edge,upper)])

    if fl:
        grille(front,244,366,[(395,244),(445,357)])
        front.insert(s,'grille',[(472,262),(614,266),(641,320),(608,351),(485,355)])
        grille(nose,552,668,[(396,668)])
    else:
        grille(front,235,365,[(430,235),(508,252),(550,300),(544,339),(492,365)])
        grille(nose,567,671,[(394,671)])
    decal(front,'accent',(165,295),(165,443),3.5)
    decal(nose,'red',(50,581),(60,665),6)
    decal(hatch,'red',(33,900),(36,955),4)

    # Translate the same crease pattern down the bumper. A change in
    # fore/aft depth then gives a horizontal break, never a diagonal one.
    def bumper_row(y,depth):
        return [(x,y,hatch_plan[0][1]-d-depth) for x,d in hatch_plan]

    back_base = bumper_row(245,1996)
    back_step = bumper_row(552,2025)
    corner(back_base,back_step,rear_foot,rear_sweep)
    back_low = row(hatch,[hatch.height]*4)
    deck = [hatch.point(0,0,988),hatch.joint(1,988),hatch.joint(2,982)]
    deck.append(belt(solve(lambda z: hatch.point(2,*belt(z)[:2])[2]-z,-1580)))
    rear_rows = [back_base,back_step,back_low]
    # The Type R valance flares slightly below the bumper. Terminate
    # its crease in the plane of each corner without a diagonal break.
    hem = bumper_row(386,1987)[:3]
    def rake(a,b):
        return (a[2]-b[2])/(b[1]-a[1])
    folds = End(-1,back_step[1][1],[(x,-z) for x,_,z in back_step],
                [rake(hem[1],back_step[1])]*2+[rake(back_base[2],back_step[2])])
    hem[2] = folds.joint(2,hem[1][1])
    # Raise the central opening while keeping its corners on the apron.
    x,y,z = back_base[1]
    back_base[1] = (x,281,z-rake(back_base[1],hem[1])*(281-y))
    apron([back_step,back_low])
    apron([hem,back_step[:3]])
    span('paint',back_base[1],hem[1])
    s.paint(back_base[2],hem[2],back_step[2],back_step[3],back_base[3])
    # Cut only the right-hand apron. Its lower outboard edge also
    # belongs to the underside of the outer tip. Solve their intersection.
    bl,br = back_base[1:3]
    tl,tr = hem[1:3]
    apron_plane = [(x,z,y) for x,y,z in (bl,br,tl)]
    def notch(x,h):
        return -x,h,plane_height(*apron_plane,x,h)

    # Align the twin tips with the factory rear photos (see README).
    outlets = [(-396,268,-1992),(-480,268,-1980)]
    radius,wall,inset = 37,7,5
    x,y,z = outlets[-1]
    outer = radius-x
    inner = -outlets[0][0]-radius
    midpoint = (inner+outer)/2
    tray = (inner,y-23,-1882)
    socket_top = y+23
    slope = (tray[1]-y+radius)/(tray[2]-z)
    height = solve(lambda h: h-(y-radius)-slope*(notch(outer,h)[2]-z),232)
    # The two shoulders follow the pipe crowns; the cut is open below.
    notch_r = notch(outer+9,y+22)
    crown_l,crown_r,heel = notch(inner+24,y+55),notch(outer-21,y+55),notch(outer,height)
    face('paint',bl,br,tr,tl,full=True)
    face('paint',opposite(bl),crown_l,crown_r,notch_r,heel,opposite(br),
         opposite(tr),opposite(tl),full=True)
    # The single red combination lens turns forward on the same crease
    # as the surrounding metal. The glass starts just above its inner tip.
    tail = (([(519,701),(537,695)],695,[(749,697),(774,716)]),
            ([(564,762),(624,864),(658,943)],945,[(728,944),(749,935),(764,906)]))
    hatch.surround(s,'tail',back_low,deck,tail,centre=False)
    # The recessed plate sits 3 mm off a single plane below the brow.
    def panel(x,y,depth=0):
        x,y,z = hatch.point(0,x,y)
        return x,y,z+depth
    foot,lip = panel(258,681),panel(340,885)
    inner_lip = panel(316,856,39)
    span('paint',back_low[1],foot)
    s.paint(back_low[1],deck[1],lip,foot)
    span('paint',deck[1],lip)
    s.paint(foot,lip,inner_lip)
    span('paint',lip,inner_lip)
    span('paint',foot,inner_lip)
    def plate(h):
        return panel(165,h,39*(h-foot[1])/(inner_lip[1]-foot[1])-3)
    span('accent',plate(694),plate(842))

    # The sleeves share a centre edge and weld directly into the recess.
    # Each octagonal opening tapers into a dark recessed bore.
    sockets = [(u,socket_top,tray[2]) for u in (-inner,-midpoint,-outer)]
    bases = [opposite(tray),(-midpoint,tray[1],tray[2]),heel]
    bore_end = tray[2]-2

    def ring(centre,r):
        x,y,z = centre
        a,b = r,r*(2**.5-1)
        return [(x+u,y+v,z) for u,v in
                [(a,b),(b,a),(-b,a),(-a,b),(-a,-b),(-b,-a),(b,-a),(a,-b)]]

    def tube(tag,rim,end):
        for i in (0,4):
            a,b,c,d = rim[i:i+4]
            left,right = end[i//2:i//2+2]
            face(tag,end[i//2-1],left,a,rim[i-1],full=True)
            face(tag,left,a,b,full=True)
            face(tag,left,b,c,right,full=True)
            face(tag,right,c,d,full=True)

    for j,(x,y,z) in enumerate(outlets):
        lip = ring((x,y,z),radius)
        bore = ring((x,y,z+inset),radius-wall)
        for i in range(len(lip)):
            face('sleeve',lip[i-1],lip[i],bore[i],bore[i-1],full=True)
        tube('sleeve',lip,[sockets[j],sockets[j+1],bases[j+1],bases[j]])
        centre = (x,y,bore_end)
        for i in range(len(bore)):
            face('bore',centre,bore[i-1],bore[i],full=True)

    # Carry the bumper folds around to the arch. Both long edges of
    # each return have the same sweep.
    def quarter(rows,top,sweep,foot):
        edges = [r[-1] for r in rows]
        corners = [foot]
        for x,y,z in edges[1:]:
            u = solve(lambda u: flank(u,y)[0]-x-sweep*(u-z),z)
            corners.append(flank(u,y))
        s.paint(edges[0],edges[1],corners[1],corners[0])
        strip('paint',edges[1:],corners[1:])

        # Intersect the upper return with the shoulder line. All four
        # corners lie on one plane from the lamp to the side of the arch.
        x,y,z = edges[-1]
        dx,dy,dz = top
        rake = (dx-x-sweep*(dz-z))/(dy-y)
        end = shoulder(solve(lambda u: 847.5-x-sweep*(u-z)-rake*(shoulder(u)[1]-y),z))
        s.paint(edges[-1],corners[-1],end,top)
        return end,corners

    R,rear_turn = quarter(rear_rows,deck[-1],rear_sweep,rear_foot)
    F,front_turn = quarter(front_rows,hood[-1],front_sweep,front_foot)
    floor = (0,155,0)
    skirt = []
    liners = []
    for z in [-1285,1285]:
        profile = [(-353,rear_foot[1] if z < 0 else 155),(-350,384),(-289,546),(-162,654),(0,692),
                   (162,654),(289,546),(350,384),(353,155)]
        rim = [flank(z+d,y) for d,y in profile]
        # Each liner closes the nine-point lip against one inboard
        # support. Its lower corners are shared with the floor and apron.
        a,b = (tray,floor) if z < 0 else (floor,front_base[1])
        peak = (415,835,z+(140 if z>0 else -140))
        liners.append(peak)
        start,end = (3,6) if z>0 else (2,5)
        s.fan('trim',a,*rim[:start+1],peak)
        s.fan('trim',b,*reversed(rim[end:]),peak)
        s.fan('trim',peak,*rim[start:end+1])
        face('trim',a,peak,b)
        # The shoulder turns forward of the rear arch foot, and aft of
        # the front one. Tessellate each concave side panel in its plane.
        if z < 0:
            a,b = R,shoulder(z+375)
            s.paint(*rim[:5],a,*reversed(rear_turn))
            s.fan('paint',b,*rim[4:])
        else:
            a,b = shoulder(z-375),F
            s.fan('paint',a,*rim[:5])
            s.paint(*rim[4:],*front_turn,b)
        s.paint(a,rim[4],b)
        skirt.extend([rim[0],rim[-1]])
    d,e,f,g = skirt
    left,right = shoulder(-910),shoulder(910)
    sill = [(843,231,u[2]*.985) for u in (e,f)]
    bridge('paint',[e,f],sill,[left,right])
    for i,(u,v) in enumerate([(e,left),(f,right)]):
        s.paint(u,sill[i],v)

    # Close the cutout up to the sleeves, then join the wells to the floor.
    span('trim',bl,tray)
    s.fan('trim',tray,br,back_base[3],d)
    face('trim',tray,bl,br,full=True)
    u,mid,v = sockets
    face('trim',crown_l,crown_r,mid,full=True)
    face('trim',crown_l,mid,u,full=True)
    face('trim',crown_r,v,mid,full=True)
    face('trim',opposite(bl),crown_l,u,full=True)
    face('trim',notch_r,v,crown_r,full=True)
    face('trim',notch_r,heel,v,full=True)
    face('trim',opposite(tray),opposite(bl),u,full=True)
    face('trim',opposite(tray),bases[1],opposite(br),full=True)
    face('trim',bases[1],heel,opposite(br),full=True)
    s.fan('trim',front_base[1],*front_base[2:],g)
    face('trim',e,f,floor)
    for p in (tray,front_base[1]):
        face('trim',opposite(p),p,floor,full=True)

    # The three-door plan shows the glass behind both wipers. A short
    # centre span and two progressively steeper chords meet each A-pillar.
    peak = (0,816,1660)
    foot = (158,944,1091)
    bend = (482,plane_height(peak,hood[2],foot,482,1064),1064)
    cowl = [foot,bend,(685,932,1001),belt(910)]
    face('paint',opposite(hood[1]),hood[1],peak,full=True)
    face('paint',opposite(cowl[0]),cowl[0],peak,full=True)
    s.paint(peak,hood[1],hood[2])
    s.paint(peak,hood[2],bend,foot)
    s.fan('paint',hood[3],hood[2],*cowl[1:])
    s.paint(hood[-1],F,right,cowl[-1])
    A = cowl[-1]
    s.paint(deck[-1],R,left,right,A)

    # The roof crease and the upper window edge are distinct lines on
    # the plan. The crease pulls in more quickly behind the door.
    roof1 = [(188,1410,-103),(514,1384,-138),window(-143,1352)]
    # Intersect the A-pillar and the front roof panel at the glass corner.
    header,post = (196,1353,292),window(218,1299)
    def canopy(x):
        return plane_height(header,*roof1[:2],x,252)

    edge = solve(lambda x: canopy(x)-plane_height(*cowl[-2:],post,x,252),520)
    screen = [header,(edge,canopy(edge),252),post]
    summit = (246,1430,-699)
    roof2 = [summit,(502,plane_height(*roof1[:2],summit,502,-702),-702),window(-705,1367)]
    roof3 = [(476,1394,-1282),window(-1282,1346)]
    # Intersect each strip of the rear screen surround with the side
    # window plane so no diagonal across the C-pillar catches the light.
    def jamb(lower,inner,y):
        z = solve(lambda u: plane_height(*lower[-2:],inner,window(u,y)[0],u)-y,-1500)
        return window(z,y)

    back = [(491,1311,-1580)]
    back.append(jamb(deck,back[-1],1270))
    def rear_post(x,y):
        z = solve(lambda z: plane_height(*deck[-2:],back[0],x,z)-y,-1550)
        return x,y,z
    lintel = [rear_post(462,1355)]
    # A single flat end plate joins each outer corner of the wing to
    # the rear post. Solve its mounting point on the roof side seam.
    cap_top = (589,1317,-1677)
    x,y,z = rear_post(572,1204)
    cap_bottom = (x,y,z-4)
    def lift(p):
        return p[0],p[1]+.4,p[2]
    def wing_error(h):
        x,y,z = lift(jamb(back,lintel[0],h))
        return plane_height(lift(roof3[-1]),cap_top,cap_bottom,x,z)-y
    lintel.append(jamb(back,lintel[-1],solve(wing_error,1324)))
    span('glass',cowl[0],screen[0])
    face('glass',cowl[0],cowl[1],screen[0])
    strip('glass',cowl[1:3],screen[:2])
    span('glass',deck[1],back[0])
    face('glass',deck[1],back[0],deck[2])
    face('roof',*cowl[-2:],post,screen[1])
    strip('roof',deck[-2:],back)
    # Carry the wide centre strip from the glass to the spoiler. Each
    # outboard panel shares one plane from the header to the roof crease.
    for lo,hi in [(screen,roof1),(roof1,roof2)]:
        span('roof',lo[0],hi[0])
        face('roof',lo[0],lo[1],hi[1],hi[0])
        strip('roof',lo[1:],hi[1:])
    span('roof',roof2[0],roof3[0])
    face('roof',roof2[0],roof2[1],roof3[0])
    strip('roof',roof2[1:],roof3)
    span('roof',roof3[0],lintel[0])
    strip('roof',roof3,lintel)
    span('roof',lintel[0],back[0])
    strip('roof',lintel,back)
    boundary = [A,screen[-1],roof1[-1],roof2[-1],roof3[-1],lintel[-1],back[-1],deck[-1]]
    pane = [window(z,y) for z,y in [(838,898),(202,1236),(-174,1312),(-701,1320),
              (-1211,1299),(-1348,1221),(-1406,1128),(-1394,1072),(-1350,1049)]]
    # One more chord rounds the lower corner of the fixed quarter window.
    strip('frame',boundary,pane[:-1])
    face('frame',boundary[-1],pane[-2],pane[-1])
    # The bottom edge bows out at the door before curving into the quarter.
    waist = window(-568,965)
    s.fan('frame',waist,pane[-1],deck[-1],A,pane[0])
    pane.append(waist)
    face('glass',*pane)

    # One handle per flank, just below the shoulder on the door plane.
    def handle(z,y):
        x,h,u = flank(z,y)
        return x+3,h,u
    face('metal',handle(-372,742),handle(-362,772),handle(-193,765),handle(-203,735))
    # Painted mirror caps, dark pedestal and rear-facing reflective face.
    mirror = [(808,938,578),(960,951,624),(977,1039,624),(817,1050,579)]
    cap = [(798,973,682),(945,997,716)]
    strip('mirror',mirror[:2],mirror[3:1:-1])
    strip('housing',mirror[:2],cap)
    s.fan('housing',cap[1],mirror[1],mirror[2],mirror[3],cap[0])
    # Seat the mirror on the sloping glass.
    support = [(y,x,z) for x,y,z in (pane[0],pane[1],waist)]
    seat = plane_height(*support,949,656)+.5,949,656
    s.fan('trim',seat,mirror[0],cap[0],mirror[-1],mirror[0])

    # The roof spoiler has a broad, level centre. Both ends wrap down
    # around the top corners of the rear glass and thicken at the tips.
    start = [lift(p) for p in roof3]
    mount = [lift(p) for p in lintel]
    tip = [(164,1373,-1774),(470,1356,-1705),cap_top]
    lower = [(164,1342,-1769),(470,1313,-1698),cap_bottom]
    span('wing',start[0],mount[0])
    strip('wing',start,mount)
    for lead,edge in [(start,tip),(mount,lower)]:
        span('wing',lead[0],edge[0])
        face('wing',lead[0],edge[0],edge[1])
        strip('wing',lead,edge[1:])
    # The centre of the trailing edge is the high-mounted brake lamp.
    span('wingStop',tip[0],lower[0])
    strip('wing',tip,lower)
    face('wing',start[-1],mount[-1],lower[-1],tip[-1])

    def profile(points):
        return [[round(z/1000,6),round(y/1000,6)] for x,y,z in points]

    def light(end,i,x,y):
        z = end.point(i,x,y)[2]+2*end.sign
        return [x/1000,y/1000,round(z/1000,6)]

    def body_station(p):
        return [round(p[i]/1000,6) for i in (2,0,1)]

    def cabin_station(a,b):
        return [round(v/1000,6) for v in (a[1],a[0],b[2],a[2],b[0],b[1])]

    s.physics = dict(rimColor=0xf1eee3,paintRoughness=.48,headIntensity=.38,
        body=[body_station(p) for p in (back_step[1],R,F,front_low[1])],
        cabin=[cabin_station(A,deck[-1]),cabin_station(roof1[-1],roof3[-1])],
        windscreen=[v/1000 for v in (cowl[0][1],cowl[-2][0],cowl[0][2],
                                    roof2[0][1],screen[-2][0],screen[0][2])],
        roofline=profile(boundary),sideGlass=profile(pane),
        headCenter=light(nose,1,603,641),rearIndicator=light(hatch,1,681,760))
    # stations.json records the shared skin above the year-specific front skirt.
    s.stations = dict(cowl=cowl,screen=screen,hood=hood,deck=deck,back=back,rail=boundary,window=pane,
                      shoulder=[R,F],rearTurn=rear_turn,frontTurn=front_turn[-1],
                      rearApron=dict(top=back_low[1:],belt=back_step[1:],fold=hem[1:],bottom=back_base[1:]),
                      head=lamp,tail=tail,linerSupports=liners,
                      exhaust=dict(centres=outlets,radius=radius,wall=wall,inset=inset,end=bore_end),
                      spoiler=dict(leading=start,seat=mount,upper=tip,lower=lower),
                      roofCentre=[header,roof1[0],summit,roof3[0],lintel[0]],
                      roofCrease=[r[-2] for r in (screen,roof1,roof2,roof3,lintel)])
    return s


out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
modules = []
for year,key in [(2001,'ep3'),(2004,'ep3fl')]:
    c = SimpleNamespace(code='EP3-'+str(year),key=key,version=str(year),color='f3efe3',
        reference='Civic Si Service Manual 2-14, JDM Civic Type R '+str(year),
        views='EP3 three-door',size=(4135,1695,1430,2570,825),tracks=(1470,1470),sill=155,
        images=dict(front=(352,516,548/1.695),rear=(354,516,548/1.695),
                    side=(696,516,822/2.57),top=(690,326,1314/4.210)))
    modules.append(build(c,root/('Honda-Civic-'+c.code),out,body,'Civic Type R',600))
(out/'ep3-mesh.mjs').write_text('// Honda Civic Type R · generated by Honda-Civic-EP3-2001/docs/model.py\n'+'\n'.join(modules))
