"""1989 JDM SiR pair. Run through tools/blender-bg.py with -- OUT.
Coordinates in mm, X left, Y up, Z forward from the midpoint of the axles.
"""
import json
import sys
from pathlib import Path
from types import SimpleNamespace

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
from blender_shell import Skin, End, build, solve, plane_height

def body(c):
    cr = c.key == 'ef8'
    s = Skin(dict(sleeve='metal',bore='grille',reflector='red'))
    face, paint = s.face, s.paint
    length,width,height,wb,overhang = c.size
    half,axle = width/2,wb/2
    front = axle+overhang
    rear = length-front
    end = axle+146
    def strip(tag,a,b,flat=False,full=False):
        for p,q,r,t in zip(a[:-1],a[1:],b[:-1],b[1:],strict=True):
            if flat:
                face(tag,p,q,t,r,full=full)
            else:
                face(tag,p,q,r,full=full)
                face(tag,q,t,r,full=full)

    # The door and both arch returns meet along vertical folds.
    def crease(z):
        return (694 if cr else 720)-.022*z
    def flank(z,h):
        return half-.057*(crease(z)-h)-(.11 if cr else .086 if z>0 else 0)*max(0,abs(z)-end)
    def side(z,h):
        return flank(z,h),h,z
    def belt(z):
        return (797 if cr else 833)-.022*z
    def pillar(z,h):
        return 789-.445*(h-belt(z)),h,z
    F,R = (side(z,crease(z)) for z in (end,-end))
    A,B = (pillar(z,belt(z)) for z in ((700,-1340) if cr else (787,-1480)))

    # The VTEC bonnet and short rectangular lights have a steeper sweep
    # than the front valance. Each lens shares the two surrounding plates.
    low = 482 if cr else 515
    nose = End(1,low,[(0,front-48),(285,front-61),(657,front-141),
                     (800,front-(345 if cr else 337))],[-.54]*3)
    lower = nose.row(low,flank)
    hood = nose.row(low+158,flank)
    cowl = ([(0,827,922),(480,816,862),(737,798,696)] if cr else
            [(0,882,1009),(480,870,951),(737,846,783)])
    # Intersect the headlamp planes with a single bonnet plane. Its two
    # plan-view breaks must not turn into diagonal specular edges.
    hood[0] = nose.point(0,0,low+176)
    for i in (1,2):
        def gap(y):
            x,_,z = nose.joint(i,y)
            return plane_height(hood[0],*cowl[:2],x,z)-y
        hood[i] = nose.joint(i,solve(gap,low+158))
    lamp = (([(318,low+38),(340,low+19)],low+18,[(779,low+26)]),
            ([(362,low+107),(392,low+137)],low+140,[(771,low+128)]))
    nose.surround(s,'head',lower,hood,lamp)
    # Each three-door has a different hatch, lamp width and bumper top.
    # Use one welded centre reflector. Its face does not light up when braking.
    base,lo,hi,joint = (554,637,765,334) if cr else (605,667,796,365)
    centre_depth = rear-(82 if cr else 94)
    tail = End(-1,lo,[(0,centre_depth),(joint,centre_depth),(690 if cr else 716,rear-(112 if cr else 130)),
                      (761 if cr else 790,rear-(251 if cr else 330))],[-.11]*3)
    if not cr:
        # Keep the top edge fixed and limit the flare of
        # the lower flank in side view, down to the bumper.
        x,d,sweep,rake = tail.panels[2]
        slope = .02
        tail.panels[2] = (x,d+(hi-lo)*(rake-slope),sweep,slope)
    bottom,foot,deck = [tail.row(y,flank) for y in (base,lo,hi)]
    if not cr:
        # Carry the door crease to its intersection with the lamp return.
        # The upper and lower quarter panels continue on the door planes.
        def upper_flank(z,h):
            return half-(half-789)*(h-crease(z))/(belt(z)-crease(z))
        z = solve(lambda z:tail.point(2,half,crease(z))[2]-z,-1430)
        R = side(z,crease(z))
        deck[3] = tail.corner(upper_flank,hi)
    strip('paint',bottom,foot,True)
    face('reflector',foot[0],foot[1],deck[1],deck[0])
    face('tail',foot[1],foot[2],deck[2],*([tail.point(1,510,hi)] if cr else []),deck[1])
    corner = 762 if cr else 795
    tip = [tail.point(2,corner-d,h) for d,h in [(0,lo+5),(12 if cr else 7,hi-19),(34 if cr else 41,hi)]]
    face('tail',foot[2],*tip,deck[2])
    paint(foot[2],tip[0],foot[3])
    paint(foot[3],*tip,deck[3],*(() if cr else (R,)))
    lens = [foot[1:3],tip,deck[1:3]]
    # Continuous thin red moulding on the Civic. The CR-X has black rubber.
    # The black valance terminates above the twin outlets on both cars.
    def bumper(sign,d,top,stations):
        rows = [top]
        for y,inset,tag in stations:
            depth = d-inset
            plan = ([(0,depth),(505 if cr else 464,depth-25),(700,depth-103),(815,depth-(274 if cr else 240))]
                    if sign>0 else [(0,depth),(575,depth),(735,depth-40),(818,depth-205)] if cr
                    else [(0,depth),(645,depth),(780,depth-57),(818,depth-213)])
            plate = End(sign,y,plan,[0]*3)
            row = plate.row(y,flank)
            # Successive parallel bumper sections make planar strips. Reuse
            # the straight centreline instead of triangulating each half.
            if sign<0 and len(rows)==1:
                face(tag,top[0],top[1],row[1],row[0])
                strip(tag,top[1:],row[1:])
            else:
                strip(tag,rows[-1],row,flat=len(rows)>1)
            rows.append(row)
        return rows
    line = 'trim' if cr else 'reflector'
    f1,f2 = (476,441) if cr else (483,474)
    chin_edge = 350 if cr else 237
    chin_inset = 5+40*(f2-chin_edge)/(f2-182) if cr else 28
    chin = bumper(1,front,lower,[(f1,0,'paint'),(f2,5,line),(chin_edge,chin_inset,'paint'),(182,45,'trim')])
    h1,h2,skirt = (547,512,378) if cr else (564,555,356)
    heel = bumper(-1,rear,bottom,[(h1,0,'paint'),(h2,3,line),(skirt,34,'paint'),(304,56,'trim')])
    apron = End(1,chin_edge,[(x,z) for x,h,z in chin[3]],[(chin_inset-5)/(f2-chin_edge)]*3)
    apron.insert(s,'grille',[(0,263),(351,263),(389,f2-15),(0,f2-15)])
    apron.insert(s,'accent',[(499,f2-97),(696,f2-97),(696,f2-23),(499,f2-23)])
    # Flat pressed number plates, tangent to the middle of their brackets.
    def plate(end,center):
        face('accent',*((x,center+dh,end.point(0,0,center+dh)[2]+end.sign*3)
             for x,dh in [(-165,-82),(165,-82),(165,82),(-165,82)]),full=True)
    plate(apron,355 if cr else 365)
    plate(End(-1,skirt,[(0,rear-34),(575,rear-34)],[31/(h2-skirt)]),411 if cr else 435)

    # Cut the wheel openings right through to the liners. The inner wall
    # clears the inboard corner of the widest allowed tyre at full lock.
    def arch(z,inner):
        door = [(350,182),(350,353),(277,559)] if cr else [(350,182),(350,236),(340,414),(269,559)]
        nose_edge = [(350,182),(350,chin_edge),(277,559)] if cr else [(350,182),(340,414),(269,559)]
        # Continue both rear bumper folds over the side, ending at the opening.
        rear_edge = ([(-276,540),(-295,505),(-350,372),(-350,304)] if cr else
                     [(-276,543),(-281,534),(-350,354),(-350,304)])
        path = (door if z<0 else nose_edge)+[(146,642),(0,668),(-146,642)]
        path += rear_edge if z<0 else [(-d,h) for d,h in reversed(door)]
        arc = [side(z+d,h) for d,h in path]
        a,b = (inner,182,z+350),(inner,(224 if cr else 212) if z<0 else 182,z-350)
        u,v = (inner,680,z+350),(inner,680,z-350)
        peak = path.index((0,668))
        s.fan('trim',u,a,*arc[:peak+1],v)
        s.fan('trim',v,b,*arc[:peak-1:-1])
        face('trim',a,b,v,u)
        return arc,[arc[0],a,b,arc[-1]]
    f,ff = arch(axle,430)
    r,rr = arch(-axle,580)
    if cr:
        paint(F,hood[-1],*(row[-1] for row in chin[:-1]),*f[1:4])
        face('trim',chin[-2][-1],chin[-1][-1],*f[:2])
    else:
        paint(F,hood[-1],*(row[-1] for row in chin),*f[:4])
    paint(F,R,*r[-5:0:-1],*f[-2:2:-1])
    face('trim',r[1],r[0],f[-1],f[-2])
    paint(R,*([deck[-1]] if cr else []),foot[-1],bottom[-1],heel[1][-1],r[-4],r[-5])
    for i,tag in enumerate([line,'paint','trim'],1):
        face(tag,heel[i][-1],heel[i+1][-1],r[i-4],r[i-5])
    face('trim',*chin[-1],*ff,*rr[:2],(0,182,-axle+350))
    floor = (0,rr[2][1],rr[2][2])
    face('trim',(0,182,-axle+350),*rr[1:3],floor)
    s.fan('trim',rr[2],rr[3],*reversed(heel[-1][1:]))
    exhaust(s,c,[floor,rr[2]],heel[-1][:2])
    paint(F,R,B,A)
    # One rub strip and a single recessed handle per door. The upper door
    # tapers inwards, so locate the handle on that plane rather than the sill.
    def inlay(tag,z0,z1,h,radius,upper=False):
        mid = (z0+z1)/2
        for sign in (1,-1):
            points = []
            for z,dh in [(z0,-radius),(z1,-radius),(z1,radius),(z0,radius)]:
                y = h+dh-.022*(mid if upper else z)
                # A lateral insert has a purely lateral plan-view normal.
                x = 789+(half-789)*(belt(mid)-y)/(belt(mid)-crease(mid)) if upper else flank(mid,h+radius)
                points.append((sign*round(x+2,3),y,z))
            face(tag,*points[::sign],full=True)
    length_strip = axle-307
    inlay('accent' if cr else 'red',length_strip,-length_strip,501 if cr else 492,17 if cr else 5)
    handle = -350 if cr else -268
    inlay('accent',handle+77,handle-77,753 if cr else 755,17,True)

    # The outer wing has its own crease beyond the broad centre plate.
    paint(*hood[:3],cowl[1],cowl[0])
    paint(cowl[1],hood[2],cowl[2])
    paint(hood[2],hood[3],cowl[2])
    paint(hood[3],F,cowl[2])
    paint(F,A,cowl[2])
    # The CR-X roof breaks just behind the occupants. On the three-door
    # the roof carries through to a short visor at the top of the hatch.
    centres = ([(0,1219,126),(0,height,-206),(0,1242,-682)] if cr else
               [(0,1294,203),(0,height,-128),(0,1330,-810),(0,1315,-1340)])
    def roof_edge(p):
        _,y,z = p
        return pillar(z,solve(lambda h:h+.051*pillar(z,h)[0]-y,1200))
    rails = [roof_edge(p) for p in centres]
    brow = [centres[0],(527,centres[0][1]-23,centres[0][2]-23)]
    face('glass',*cowl,*reversed(brow))
    face('frame',A,cowl[-1],brow[-1])
    face('frame',A,brow[-1],rails[0])
    # The front crease sits just aft of the header at the outside corners.
    face('roof',centres[0],centres[1],brow[-1])
    face('roof',brow[-1],centres[1],rails[1])
    face('roof',brow[-1],rails[1],rails[0])
    strip('roof',centres[1:],rails[1:],True)

    if cr:
        # The lip is an arched wing on three feet. Join its front edge to
        # the long glass, leaving two openings all the way through to the sky.
        header = [centres[-1],(535,1204,-710)]
        face('roof',centres[-1],rails[-1],header[-1])
        def rib(z):
            profile = [(0,1069),(462,1069),(537,992),(418,992),
                       (386,1028),(15,1028),(15,992),(0,992)]
            return [(x,y,z) for x,y in profile]
        leading,lip = rib(-1608),rib(-1714)
        face('paint',*leading)
        face('paint',*lip)
        for i in (0,1,3,4,5):
            face('paint',leading[i],leading[i+1],lip[i+1],lip[i])
        back,shelf = [[r[i] for i in (7,6,3,2)] for r in (leading,lip)]
        paint(back[1],back[2],shelf[2],shelf[1])
        # Glazed centre panel below the wing, with fixed black end panels.
        edge = tail.point(1,510,hi)
        ledge = [(0,981,-1716),(537,981,-1716)]
        paint(*shelf,*reversed(ledge))
        face('glass',*ledge,edge,deck[1],deck[0])
        face('trim',ledge[-1],edge,deck[2])
        D = (700,911,-1580)
        face('frame',back[-1],shelf[-1],D)
        paint(D,shelf[-1],ledge[-1])
        paint(D,ledge[-1],deck[2])
        # The SiR high mount is seen through the top of the auxiliary pane.
        face('stop',(-93,932,-1725),(93,932,-1725),(93,956,-1722),(-93,956,-1722),full=True)
        outline = [shelf[-1]]
    else:
        # The roof visor overhangs a recessed backlight. Parallel breaks
        # across the lower seal, badge panel and lenses keep the transverse
        # plate planar under moving lights, also on the two return facets.
        header = [(0,1255,-1420),(501,1235,-1419)]
        lip = [(0,1321,-1434),(480,1309,-1406),(540,1235,-1440)]
        # Taper the visor to one shared tip at the pillar.
        under = [(x,h-14,z+6) for x,h,z in lip[:2]] + [lip[-1]]
        strip('roof',[centres[-1],rails[-1]],lip[:2])
        face('roof',rails[-1],lip[1],lip[2])
        strip('roof',lip[:2],under[:2],True)
        face('roof',lip[1],lip[2],under[1])
        strip('trim',under[:2],header)
        face('trim',header[-1],under[1],under[2])
        surround = (537,1204,-1466)
        face('trim',under[-1],header[-1],surround)
        face('roof',under[-1],surround,rails[-1])
        # A separate, switchable stop lamp follows the underside of the visor.
        face('stop',(0,1286,-1430),(176,1282,-1420),(176,1302,-1421),(0,1306,-1431))
        # The light opening, the bottom of the dark surround and the
        # lamp top project to three distinct lines on the white SiR II.
        # Flare the lower seal towards the pillar along the lamp plane.
        # The two corners project to the same column in the SiR II rear view.
        slope = (deck[2][2]-deck[1][2])/(deck[2][0]-joint)
        def hatch_row(h,z,x):
            return [(0,h,z),(joint,h,z),(x,h,z+(x-joint)*slope)]
        back = hatch_row(911,-1775,680)
        # Intersect the hatch with the shoulder plane so the pillar and
        # the strip above the wraparound lens share one surface normal.
        D = pillar(-1602,935)
        def shoulder_error(x):
            _,h,z = hatch_row(859,-1828,x)[-1]
            return plane_height(D,deck[2],tip[-1],x,z)-h
        seal = hatch_row(859,-1828,solve(shoulder_error,710))
        strip('trim',back,seal,True)
        strip('paint',seal,deck[:3],True)
        face('frame',D,back[-1],seal[-1])
        face('frame',D,seal[-1],deck[2])
        # The centre follows the pillar with a shallow transverse bow into
        # the lower seal. Each station continues to the outer pillar.
        upper = [(0,1080,-1614),(602,1080,-1596)]
        crown = (0,1200,-1484)
        heel_glass = (0,980,-1712)
        face('trim',header[-1],surround,upper[-1])
        s.fan('glass',crown,*header,upper[1],upper[0])
        s.fan('glass',heel_glass,*back,*reversed(upper))
        face('frame',rails[-1],surround,upper[-1])
        face('frame',rails[-1],upper[-1],D)
        face('frame',D,upper[-1],back[-1])
        outline = [seal[-1],deck[2]]
    post = header[-1] if cr else surround
    if cr:
        face('glass',*back,*reversed(header))
        face('frame',rails[-1],post,back[-1])
        face('frame',rails[-1],back[-1],D)
    paint(D,deck[2],tip[-1])
    paint(D,tip[-1],deck[3])
    paint(R,B,D)
    paint(R,D,deck[3])
    window = ([(590,809),(69,1140),(-126,1199),(-364,1202),(-631,1172),
               (-1260,985),(-1382,935),(-1367,891),(-1241,869)] if cr else
              [(721,835),(221,1207),(-32,1255),(-256,1266),(-844,1263),
               (-1200,1250),(-1305,1200),(-1518,965),(-1495,922),(-1425,902)])
    w = [pillar(z,h) for z,h in window]
    rim = [A,*rails,D,B]
    joins = [0,1,2,4,6,8] if cr else [0,1,2,4,6,7,9]
    for a,b,i,j in zip(rim,rim[1:],joins,joins[1:]):
        if cr and b==D:
            face('frame',a,b,w[i+1])
            face('frame',b,w[j],w[i+1])
            face('frame',a,w[i+1],w[i])
        elif cr and a==D:
            face('frame',a,b,w[i+1])
            face('frame',a,w[i+1],w[i])
            face('frame',b,w[j],w[i+1])
        else:
            face('frame',a,b,*reversed(w[i:j+1]))
    face('frame',B,A,w[0],w[-1])
    x,y,z = pillar(-330,1010 if cr else 1065)
    s.fan('glass',(x+13,y,z),*w,w[0])
    # Paint the cap with the body. The dark foot ends on the lower frame,
    # under the glass opening. Keep the reflecting surface in a single plane.
    z,h,reach = (398,843,946) if cr else (473,856,925)
    mirror = [(x,y,z+(x-790)*.225) for x,y in
              [(790,h),(reach,h+7),(reach-9,h+127),(782,h+135)]]
    anchor = (565,797) if cr else (669,826)
    mount = pillar(*anchor)
    # The broad painted face runs down to the foot. A single plane avoids
    # four opposing highlights on what should read as one mirror cap.
    slope = [(x,z,y) for x,y,z in (mirror[2],mirror[3],mount)]
    cap = (reach-18,h+28,plane_height(*slope,reach-18,h+28))
    face('mirror',*mirror)
    face('housing',mirror[3],mirror[2],cap,mount)
    face('housing',mirror[1],cap,mirror[2])
    s.fan('trim',mirror[0],mirror[1],cap,mount,mirror[3])

    def profile(points):
        return [[round(z/1000,6),round(y/1000,6)] for x,y,z in points]
    def light(end,x,y):
        return [x/1000,y/1000,round((end.point(1,x,y)[2]+end.sign*2)/1000,6)]
    outline = [A,cowl[-1],brow[-1],*rails,post,*([] if cr else [upper[-1]]),back[-1],*outline,D,B]
    s.physics = dict(rimColor=0xbdbfc1,roofMatchesPaint=True,paintRoughness=.46,
        body=[[-rear/1000,.575,base/1000],[-end/1000,half/1000,R[1]/1000],
              [end/1000,half/1000,F[1]/1000],[front/1000,chin[1][1][0]/1000,low/1000]],
        cabin=[[A[1]/1000,.789,D[2]/1000,A[2]/1000,D[0]/1000,D[1]/1000],
               [height/1000,.576,rails[-1][2]/1000,rails[0][2]/1000,.56,rails[-1][1]/1000]],
        roofline=profile(outline),sideGlass=profile(w),
        windscreen=[cowl[0][1]/1000,.737,cowl[0][2]/1000,height/1000,.527,brow[0][2]/1000],
        headCenter=light(nose,547,low+76),rearIndicator=light(tail,657 if cr else 635,(lo+hi)/2))
    for key in ("body","cabin","windscreen"):
        s.physics[key] = [[round(v,6) for v in row] if isinstance(row,list) else round(row,6) for row in s.physics[key]]
    s.stations = dict(images=c.images,roof=centres,cowl=cowl,brow=brow,header=header,back=back,
                      lip=lip,sill=shelf if cr else seal,window=w,head=lamp,tail=lens,front=chin,rear=heel,arches=[f,r],
                      rearWindow=[ledge,[deck[0],deck[1],edge]] if cr else [header,[crown],upper,[heel_glass],back],
                      rearPanel=[shelf,ledge] if cr else [seal,deck[:3]],rearBand=[deck,foot],rearApron=bottom,
                      mirror=mirror,mirrorBase=mount)
    return s

def exhaust(s,c,low,high):
    """Two openings in the left apron. Both walls and the inset end are welded."""
    s.face('trim',*((-x,h,z) for x,h,z in [low[0],low[1],high[1],high[0]]),full=True)
    def panel(x,h):
        return x,h,low[0][2]+(high[0][2]-low[0][2])*(h-low[0][1])/(high[0][1]-low[0][1])
    # The flat undertray has one cutout with a common web between the
    # two barrels. Preserve all six facets on both sides of each visible rim.
    def bridge(tag,a,b):
        for i in range(6):
            s.face(tag,a[i-1],a[i],b[i],full=True)
            s.face(tag,a[i-1],b[i],b[i-1],full=True)
    cuts = []
    mid = sum(t['x'] for t in c.tips)/2
    for tip in c.tips:
        x,h,depth,r = (tip[k] for k in ('x','y','depth','rx'))
        def ring(radius,z):
            a = radius+2
            return [(x+u,h+v,z) for u,v in
                    [(-a,0),(-a/2,-radius),(a/2,-radius),(a,0),(a/2,radius),(-a/2,radius)]]
        left,right = (x-r-4,mid) if x<mid else (mid,x+r+4)
        cut = [panel(left,h-r-2),panel(right,h-r-2),panel(right,h+r+2),panel(left,h+r+2)]
        cuts.append(cut)
        outside,inside = ring(r,-depth),ring(r-6,4-depth)
        # Taper the unseen last section of the black bore to a closed end.
        stop = [(x+u,h+v,85-depth) for u,v in [(-21,12),(0,-24),(21,12)]]
        bridge('trim',[cut[i] for i in (0,0,1,1,2,3)],outside)
        bridge('sleeve',outside,inside)
        bridge('bore',inside,[stop[i] for i in (0,1,1,2,2,0)])
        s.face('bore',*stop,full=True)
    a,b = cuts
    for corners,path in [([low[0],low[1]],[b[1],b[0],a[0]]),
                         ([high[0],high[1]],[b[2],b[3],a[3]]),
                         ([low[0],high[0]],[a[3],a[0]]),
                         ([low[1],high[1]],[b[2],b[1]])]:
        s.face('trim',*corners,*path,full=True)

out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
for code,name,size,tracks,images in [
    ('EF8','CR-X',(3800,1675,1270,2300,810),(1440,1455),
     dict(front=(87,109.5,146/1.675),rear=(100,121.5,169/1.675),
          side=(153.5,119.5,175/2.3),top=(2+1910*297/3755,74,297/3.755))),
    ('EF9','Civic',(3995,1680,1335,2500,794),(1440,1445),
     dict(front=(94,118,142/1.68),rear=(99.5,126.5,151/1.68),
          side=(177,127,189/2.5),top=(1+2030*296/3965,71.5,296/3.965)))]:
    folder = root/('Honda-'+name+'-'+code)
    vehicle = json.loads((folder/'vehicle.json').read_text())
    paint = next(p for p in vehicle['paint']['options'] if p['press'])
    c = SimpleNamespace(code=code,key=code.lower(),version='SiR 1989',color=paint['hex'][1:],sill=182,
                        size=size,tracks=tracks,images=images,views='1987 '+name+' three-door',
                        reference='Honda Fact Book 1987.09, CarSensor September 1989',
                        tips=vehicle['exhaust']['tips'])
    js = build(c,folder,out,body,name,600)
    (out/(c.key+'-mesh.mjs')).write_text('// Generated by reference/blueprints/civic_ef.py\n'+js)
