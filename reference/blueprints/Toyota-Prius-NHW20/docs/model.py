"""2003/2009 Prius and 2012 Aqua. Build in Blender before use in the simulator.

blender -b --factory-startup --python-exit-code 1 -P docs/model.py -- OUT
Coordinates in each stations.py are (left, up, forward), in mm, origin on
the road at the midpoint of the wheelbase. See the three adjacent READMEs.
"""
from pathlib import Path
import runpy
import sys
from types import SimpleNamespace

base = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(base))
from blender_shell import Skin, End, build, solve, plane_height


def lamp_planes(sign, panels):
    # Two swept lamp facets and a central apron. d = d0 - sweep*x - rake*y.
    # Panel intersections, not Z offsets, define all the shared edges.
    inner, slope, pitch, outer, wrap, rake, start, centre_sweep = panels
    join = (outer-inner)/(wrap-slope)
    corners = [(0,inner+(centre_sweep-slope)*start), (start,inner-slope*start),
               (join,inner-slope*join), (join+100,inner-slope*join-wrap*100)]
    return End(sign,0,corners,[-pitch,-pitch,-rake])


def wing_corner(lamp, height, a, b, c):
    # Intersect the lamp's outer fold with the fender plane. The cowl
    # and the pillar then meet the shoulder without a diagonal crease.
    def error(x):
        p = lamp.point(2,x,height)
        return plane_height(a,b,c,x,p[2])-height
    return lamp.point(2,solve(error),height)


def across(a,b,d):
    # Side plane x(y,z). Frame, paint and lens can share one flat facet.
    pts = [(y,x,z) for x,y,z in (a,b,d)]
    return lambda z,y: (plane_height(*pts,y,z),y,z)


def aqua_lamps(shell, c, rear, pillar, post, haunch):
    """Carry the C pillar and both shoulder folds into a single red lens."""
    paint, face = shell.paint, shell.face
    tip, upper, lower, foot = c.lens
    top, jamb, base = c.lintel[-1], c.back[-1], c.gate[-1]

    elbow = post(*upper)
    belt = across(pillar,rear,elbow)
    # The rear-facing facets turn inward with the window above the belt
    # and follow the much steeper tailgate below it.
    sweep = (tip[2]-top[2])/(tip[0]-top[0])
    def panel(x,y):
        u,v,w = top if y>jamb[1] else base
        pitch = (w-jamb[2]-sweep*(u-jamb[0]))/(v-jamb[1])
        return x,y,jamb[2]+sweep*(x-jamb[0])+pitch*(y-jamb[1])

    def meet(side,y):
        z = solve(lambda z: panel(side(z,y)[0],y)[2]-z)
        return side(z,y)

    # Continue the upper crease through the lens until it meets the rear.
    def crease(t):
        return tuple(a+t*(b-a) for a,b in zip(pillar,elbow))
    def error(t):
        x,y,z = crease(t)
        return panel(x,y)[2]-z
    crown = crease(solve(error))
    edge = meet(belt,jamb[1])
    # One corner joins the lower crease and the base of the backlight.
    # Solve the height at the traced Z instead of leaving a sliver here.
    rise = (edge[1]-rear[1])/(edge[2]-rear[2])
    waist = belt(lower,rear[1]+(lower-rear[2])*rise)
    flank = across(rear,waist,haunch)
    toe = flank(*foot)
    heel,corner = [meet(flank,h) for h in c.lens_base]
    # A 5 mm return along the hatch opening, including the tip under the
    # roof. All perimeter edges are cut into the skin, not laid over it.
    high = meet(post,tip[1]-5)
    start = panel(top[0]+5,high[1])
    middle = panel(jamb[0]+5,jamb[1])
    end = panel(base[0]+5,base[1]+12)
    paint(top,tip,high,start,middle,jamb)
    paint(jamb,middle,end,heel,corner,base)
    paint(pillar,tip,high,elbow)
    paint(pillar,elbow,waist,rear)
    paint(rear,waist,toe,heel,corner,haunch)
    face('tail',start,high,crown,edge,middle)
    face('tail',middle,edge,heel,end)
    face('tail',high,elbow,crown)
    face('tail',elbow,waist,edge,crown)
    face('tail',waist,toe,heel,edge)
    return panel(*c.lamps[1]),corner


def aqua_tailgate(shell, c):
    centre, middle, corner = c.back
    lower = c.gate
    # One plane across the outer skin, with a return to the lamp on
    # either side. The pull handle overhangs the top of the plate.
    def skin(x,h):
        return x,h,plane_height(*[(i,z,y) for i,y,z in (centre,middle,lower[0])],x,h)
    a,handle,inner,b = c.plate_well
    top,base,corner_low = skin(*a),skin(*b),skin(420,609)
    paint = shell.paint
    def reflected(p):
        return -p[0],p[1],p[2]
    paint(centre,middle,corner_low,base,top)
    paint(middle,corner,corner_low)
    paint(corner,lower[1],corner_low)
    paint(top,handle,base)
    paint(handle,base,inner)
    paint(base,corner_low,lower[0])
    shell.face('paint',centre,top,reflected(top),full=True)
    for p,q in ((top,handle),(handle,inner),(inner,base)):
        shell.face('paint',p,q,reflected(q),reflected(p),full=True)
    shell.face('paint',lower[0],base,reflected(base),full=True)
    def plate(h):
        d = inner[2]+(base[2]-inner[2])*(h-inner[1])/(base[1]-inner[1])
        return 165,h,d-2
    a,b = plate(681),plate(833)
    shell.face('metal',a,b,reflected(b),reflected(a),full=True)
    return corner_low


def aqua_front_bumper(shell, c, nose, lo, flank, front):
    paint = shell.paint
    # Extend the two headlamp planes down to the actual leading edge
    # of the bumper. The turn of the intake starts below the lamps.
    pitch, rake, x, h = c.bumper
    step = nose.point(1,x,h)
    corner = nose.corner(flank,lo[2][1])
    top = [*lo[:2],step,lo[2],corner]
    paint(lo[1],step,lo[2])
    paint(lo[2],corner,lo[3])
    level = top[0][1]
    contour = [(x,z-rake*(y-level)) for x,y,z in top]
    planes = End(1,level,contour,[pitch,rake,rake,rake])
    bottom = planes.row(c.sill,flank)
    inner,outer,inset = c.lip
    a,b = planes.row(inner,flank)[:2]
    ledge = [(x,outer,front+z-a[2]) for x,y,z in (a,b)]
    bottom[:2] = [(x,c.sill,z-inset) for x,y,z in ledge]
    paint(*top[:2],b,a)
    paint(a,b,*reversed(ledge))
    paint(*ledge,bottom[1],bottom[0])
    paint(top[1],top[2],bottom[2],b)
    shell.fan('paint',bottom[2],b,ledge[1],bottom[1])
    for i in (2,3):
        paint(top[i],top[i+1],bottom[i+1],bottom[i])
    def plate(x,h):
        return x,h,planes.point(0,0,h)[2]+6
    shell.face('metal',plate(-165,371),plate(165,371),plate(165,536),plate(-165,536),full=True)
    return planes,top,bottom


def aqua_rear_bumper(shell, c, below, gate_corner, shoulder, flank, rear):
    paint = shell.paint
    _,jamb,heel_edge,haunch = below
    # Rise from the loading sill into the rear quarter. Intersect the
    # two planes below the lamp with the raked bumper before cutting
    # the last corner. No separate triangular cap over the rear arch.
    level, base_y, pitch = c.valance
    inner, middle, depth, sweep = c.bumper_depths
    centre = (0,rear)
    start = (0,level,-rear)
    side = across(shoulder,heel_edge,haunch)
    def intersect(point,plane):
        def error(y):
            x,h,z = point(y)
            return h-plane_height(*plane,x,z)
        return point(solve(error))
    def joint(x,d):
        return lambda y: (x,y,-d-pitch*(y-level))
    step = intersect(joint(*inner),(below[0],gate_corner,start))
    bevel = step,jamb,heel_edge
    fold = intersect(joint(*middle),bevel)
    outer = intersect(lambda y: side(-depth-pitch*(y-level),y),bevel)
    corner = (outer[0],depth)
    end = (corner[0]+100,depth-100*sweep)
    planes = End(-1,level,[centre,inner,middle,corner,end],[pitch]*4)
    last = intersect(lambda y: planes.corner(flank,y),(shoulder,heel_edge,haunch))
    top = [start,step,fold,outer,last]
    bottom = planes.row(base_y,flank)
    for i in range(4):
        paint(top[i],top[i+1],bottom[i+1],bottom[i])
    paint(below[0],gate_corner,step,start)
    paint(gate_corner,step,jamb)
    paint(*bevel,outer,fold)
    paint(heel_edge,outer,last,haunch)
    return planes,top,bottom


def body(c):
    aqua = c.code=='NHP10'
    zvw30 = c.code=='ZVW30'
    shell = Skin()
    paint, face, fan = shell.paint, shell.face, shell.fan
    length, width, height, wb, front_overhang = c.size
    axle = wb/2
    front, rear = axle+front_overhang, length-axle-front_overhang
    radius, arc_y, knee, spring, crown, lean, front_cut, rear_cut = c.flank
    arch_end = axle+knee
    shoulder, slope, gap, waist, roll = c.shoulder

    def crease(z):
        return shoulder-slope*z

    nose = lamp_planes(1,c.nose)
    front_crease = arch_end
    if zvw30:
        # Start the fender taper where the lamp plane meets the shoulder.
        front_crease = solve(lambda z: nose.point(2,width/2,crease(z))[2]-z)

    def flank(z,h):
        return width/2+lean*(h-crease(z))-front_cut*max(z-front_crease,0)-rear_cut*max(-arch_end-z,0)

    def side(z,h):
        return flank(z,h),h,z

    def belt(z):
        return crease(z)+gap

    def pillar(z,h):
        return waist-roll*(h-belt(z)),h,z

    brow, peak, after, root = c.roof
    def roof(a,b,x,z):
        return x,a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])-c.roll*x,z
    def rail(a,b,z,plane=pillar):
        return plane(z,solve(lambda h: roof(a,b,plane(z,h)[0],z)[1]-h))
    r1 = rail(brow,peak,c.rail[0])
    r2 = rail(brow,peak,peak[2])
    r3 = rail(peak,after,after[2])
    w = [pillar(*p) for p in c.window]
    A = pillar(c.posts[0],belt(c.posts[0]))
    rear_crease = c.rear_crease if aqua else -arch_end
    F,R = [side(z,crease(z)) for z in (front_crease,rear_crease)]
    if aqua:
        # The window interrupts the crease. Carry the upper edge to
        # the spoiler and the lower one into the shoulder of the lamp.
        _,h,z = w[6]
        edge_slope = (w[-2][1]-h)/(w[-2][2]-z)
        bz = solve(lambda p: belt(p)-h-edge_slope*(p-z))
        B = pillar(bz,belt(bz))
        tip = c.lens[0]
        post = across(B,w[6],tip)
        w[7:9] = [post(*p) for p in c.window[7:9]]
        strip = across(r3,w[6],tip)
        r4 = rail(after,root,root[2],strip)
        D = w[6]
    else:
        r4 = rail(after,root,root[2])
        hatch = lamp_planes(-1,c.hatch)
        y0,y1,y2,last = c.deck
        tip = hatch.joint(2,y2)
        if zvw30:
            # The roof rail, shoulder and lamp tip define one C-pillar panel.
            post = across(r4,R,tip)
            bz = solve(lambda z: post(z,belt(z))[0]-waist)
            B = D = pillar(bz,belt(bz))
        else:
            B = pillar(c.posts[1],belt(c.posts[1]))
            D = pillar(*c.quarter)
    haunch = side(-arch_end,spring) if aqua else R
    # Mirror mounting pad cut into the sloped shoulder. This shares edges
    # with the side frame and the door and cannot drift with a paint change.
    my,mz,reach = c.mirror
    sf,sr = [pillar(z,belt(z)) for z in (mz+45,mz-45)]
    drop = 19 if aqua else 32
    foot = (waist+(width/2-waist)*drop/gap,belt(mz)-drop,mz)
    paint(F,R,B,sr,foot,sf,A)

    # Intersect the bonnet and bumper separately with the lamps. Both
    # sides of every lens perimeter lie on the same plane as its neighbour.
    h0,h1,h2,h3 = c.chin
    lo = [nose.point(0,0,h0),nose.joint(1,h1),nose.joint(2,h2),nose.corner(flank,h3)]
    y,fold,head_tip = c.brow
    p0,p2 = nose.point(0,0,y),nose.joint(2,fold)
    c0,(cx,_,cz),c2 = c.cowl
    flat_wing = aqua or zvw30
    p3 = wing_corner(nose,head_tip,F,A,c2) if flat_wing else nose.point(2,*head_tip)
    crest = (0,plane_height(c0,c2,p2,0,p2[2]),p2[2])
    c1 = (cx,plane_height(c0,c2,p2,cx,cz),cz)
    # A single large hood panel across the grille. Keep its triangulation
    # invisible even where the leading edge changes sweep.
    def brow_error(h):
        x,_,z = nose.joint(1,h)
        return h-plane_height(p0,p2,crest,x,z)
    p1 = nose.joint(1,solve(brow_error,y))
    hood, cowl = [p0,p1,p2,p3],[c0,c1,c2]
    nose.surround(shell,'head',lo,hood,c.head)
    paint(p0,p1,p2,crest)
    paint(crest,p2,c2,c1,c0)
    paint(p2,c2,p3)
    paint(lo[3],p3,F)
    if flat_wing:
        paint(F,p3,c2,A)
    else:
        paint(F,p3,A)
        paint(A,p3,c2)

    if aqua:
        back, lintel = c.back, c.lintel
        signal, heel_edge = aqua_lamps(shell,c,R,B,post,haunch)
        gate_corner = aqua_tailgate(shell,c)
        below = [*c.gate,heel_edge,haunch]
        deck = [*back,c.lens[0]]
    else:
        below = hatch.row(c.tail_base,flank)
        jamb = hatch.joint(1,c.strip)
        if zvw30:
            # Continue the rear pillar onto the outer fold of the tail lamp.
            h = solve(lambda y: post(hatch.point(2,last,y)[2],y)[0]-last)
            last = last,h
        deck = [hatch.point(0,0,y0),hatch.joint(1,y1),tip,hatch.point(2,*last)]
        hatch.surround(shell,'tail',below,deck,c.tail,centre=False,border=[jamb])
        paint(R,below[3],deck[3])
        if not zvw30:
            paint(R,deck[3],B)

    def bumper(sign, depth, config, above):
        # A less swept plan at the widest part of each bumper. The final
        # corner ends exactly on the same plane as the end of the wheel arch.
        level, base_y, pitch, inner_x, middle_x, corner_x, corner_inset = config
        def extend(a,b,start,x):
            # Match the bevel to a whole lamp-base edge. Intersect this
            # plane with the bumper instead of splitting a twisted quad.
            p,q = [(i,sign*z,y) for i,y,z in (a,b)]
            return x,plane_height(p,q,(*start,level),x,level)
        centre = (0,depth)
        inner = extend(above[0],above[1],centre,inner_x)
        middle = extend(above[1],above[2],inner,middle_x)
        corner = (corner_x,depth-corner_inset)
        end = extend(above[2],above[3],corner,corner_x+100)
        planes = End(sign,level,[centre,inner,middle,corner,end],[pitch]*4)
        top,bottom = [planes.row(h,flank) for h in (level,base_y)]
        for i in range(4):
            paint(top[i],top[i+1],bottom[i+1],bottom[i])
        paint(*above[:2],top[1],top[0])
        paint(*above[1:3],top[2],top[1])
        paint(above[2],top[2],top[3])
        paint(*above[2:],top[4],top[3])
        return planes, top, bottom

    if aqua:
        apron,nose_rim,lip = aqua_front_bumper(shell,c,nose,lo,flank,front)
        valance,tail_rim,heel = aqua_rear_bumper(shell,c,below,gate_corner,R,flank,rear)
    else:
        apron,nose_rim,lip = bumper(1,front,c.bumper,lo)
        valance,tail_rim,heel = bumper(-1,rear,c.valance,below)

    # Both wheel wells are open at the bottom. Keep clearance for the full
    # steering sweep and 40 mm shortening of the springs on optional tyres.
    # Split the arch edge at the taper so both adjacent panels stay flat.
    split = []
    if front_crease != arch_end:
        t = (arch_end-front_crease)/(knee-92)
        split = [side(front_crease,spring+t*(crown-spring))]
    def arch(z,inner,sill_end=None):
        h0,h1 = (lip[-1][1],c.sill) if z>0 else (c.sill,heel[-1][1])
        offsets = [radius,radius-8,knee,92,-92,-knee,8-radius,-radius]
        heights = [h0,arc_y,spring,crown,crown,spring,arc_y,h1]
        ring = [side(z+k,h) for k,h in zip(offsets,heights)]
        if sill_end is not None:
            ring[0] = sill_end
        a,b = (inner,h0,z+radius),(inner,h1,z-radius)
        u,v = (inner,750,z+radius),(inner,750,z-radius)
        fan('trim',u,a,*ring[:3],*(split if z>0 else []),ring[3],v)
        fan('trim',v,b,*ring[:2:-1])
        face('trim',a,b,v,u)
        return ring,[ring[0],a,b,ring[-1]]

    f,pf = arch(axle,403)
    sill_end = None
    if aqua:
        # The two runs of the lower door fold have a common depth. Intersect
        # the lower panels with the sill, so each run reflects as one piece.
        line, rise, depth = c.swash
        s,t,u = [side(z,h+rise) for z,h in line]
        a,b,d = [(flank(z,h)+depth,h,z) for z,h in line]
        def along_sill(left,right,end,z):
            pts = [(h,x,d) for x,h,d in (left,right,end)]
            return plane_height(*pts,c.sill,z),c.sill,z
        v = along_sill(a,b,f[7],b[2])
        sill_end = along_sill(b,d,v,radius-axle)
    r,pr = arch(-axle,565,sill_end)
    paint(F,lo[-1],nose_rim[-1],lip[-1],*f[:3],*split)
    if aqua:
        paint(F,R,*r[5:1:-1],u,t,s,*f[6:1:-1])
        paint(s,a,b,t)
        paint(t,b,d,u)
        paint(f[6],s,a)
        paint(f[6],a,f[7])
        paint(f[7],a,b,v)
        paint(v,b,d,r[0])
        paint(r[2],u,d)
        paint(r[2],d,r[1])
        paint(r[1],d,r[0])
        paint(tail_rim[-1],heel[-1],*r[:4:-1])
    else:
        paint(F,R,haunch,*r[5::-1],*f[:2:-1],*(split or [f[2]]))
        paint(haunch,below[-1],tail_rim[-1],heel[-1],*r[:4:-1])

    def floor(*row):
        face('trim',*row,*[(-x,h,z) for x,h,z in reversed(row)],full=True)
    floor(*lip,*pf,*([v] if aqua else []),*pr[:2])
    floor(pr[1],pr[2])
    floor(*heel,pr[3],pr[2])

    front_top = [brow,r1 if flat_wing else roof(brow,peak,*c.rail[1])]
    front_posts = [r1] if flat_wing else [front_top[-1],r1]
    face('roof',peak,brow,*front_posts,r2)
    face('roof',peak,r2,r3,after)
    if aqua:
        # Aqua: the roof projects beyond the backlight. The long blades
        # beside the glass start immediately below the painted roof lip.
        face('roof',after,r3,r4,root)
        fly,corner,depth = c.wing
        lip_top = [fly,rail(root,fly,corner,strip)]
        under = [(x,h-depth,z+5) for x,h,z in lip_top]
        face('roof',root,*lip_top,r4)
        # The spoiler side is one hard facet down to the top of the lamp.
        h = under[-1][1]
        rim = [(x,z,y) for x,y,z in (*lip_top,under[0])]
        x = solve(lambda x: x-strip(plane_height(*rim,x,h),h)[0])
        under[-1] = x,h,plane_height(*rim,x,h)
        face('roof',*lip_top,*reversed(under))
        face('roof',r4,lip_top[-1],under[-1],c.lens[0])
        fan('trim',lintel[0],*under,lintel[-1])
        face('roof',under[-1],lintel[-1],c.lens[0])
    else:
        if not zvw30:
            paint(B,D,deck[3])
        # Prius: upper backlight, projecting divider and an independently
        # glazed vertical strip. The blade is part of the watertight hatch.
        back = c.back
        lintel = [root,roof(after,root,*c.rail[2])]
        face('roof',after,r3,r4,lintel[-1],root)
        lower = [hatch.point(0,0,c.strip),jamb]
        paint(*below[:2],*reversed(lower))
        face('glass',*lower,deck[1],deck[0])
        wing,lip_top,depth = c.wing
        if zvw30:
            # The upper face of the divider runs through the lamp tip.
            # Intersect it with both painted panels beside the rear glass.
            def blade(x,z):
                return x,plane_height(c.back[0],c.wing[1][0],tip,x,z),z
            back = [blade(x,z) for x,_,z in back]
            lip_top = [blade(x,z) for x,_,z in lip_top]
            def edge(z):
                x = solve(lambda x: post(z,blade(x,z)[1])[0]-x)
                return blade(x,z)
            def offset(z):
                x,h,_ = edge(z)
                return h-plane_height(r4,lintel[-1],back[-1],x,z)
            corner = edge(solve(offset))
            paint(r4,lintel[-1],back[-1],corner)
            paint(r4,corner,tip,deck[3],R,B)
            face(wing,back[-1],corner,tip,lip_top[1])
        under = [(x,h-depth,z+5) for x,h,z in lip_top]
        fan(wing,lip_top[0],*back,lip_top[1])
        face(wing,lip_top[0],lip_top[1],under[1],under[0])
        fan('trim',deck[0],*under,deck[1])
        face(wing,lip_top[1],under[1],deck[2])
        face(wing,deck[1],under[1],deck[2])
        if not zvw30:
            paint(back[-1],lip_top[1],deck[2])
            fan('paint',back[-1],lintel[-1],r4,D,deck[3],deck[2])

    # Two interior points on each side window allow continuous reflection
    # across the two doors. No B-pillar or quarter-light divider is drawn.
    if aqua:
        # Keep some crown in front of both seats and across the rear
        # window. A fan from just the centre dimples the outboard glass.
        for bottom,top,mid,outer in ((cowl,front_top,c.front_mid,c.front_outer),
                                     (back,lintel,c.rear_mid,c.rear_outer)):
            fan('glass',outer,mid,*bottom,*reversed(top),mid)
    else:
        fan('glass',c.front_mid,*cowl,*reversed(front_top))
        fan('glass',c.rear_mid,*back,*reversed(lintel))
    if flat_wing:
        face('frame',cowl[-1],A,r1)
    else:
        fan('frame',cowl[-1],A,r1,front_top[-1])
    face('frame',A,r1,r2,*w[3::-1])
    if aqua:
        face('frame',r2,r3,*w[6:2:-1])
        face('frame',r3,r4,tip,w[6])
        face('frame',tip,B,*w[-2:5:-1])
        face('frame',B,sr,sf,A,w[0],w[-1],w[-2])
        rear_posts = [r4,tip,B]
    else:
        rear_posts = [r4,B] if zvw30 else [r4,D,B]
        face('frame',r2,r3,r4,*w[5:2:-1])
        face('frame',*rear_posts,*w[9:4:-1])
        face('frame',B,sr,sf,A,w[0],w[-1])
    u,v = [(pillar(z,h)[0]+19,h,z) for z,h in c.window_mid]
    fan('glass',u,v,*w[4::-1],v)
    face('glass',v,w[0],w[-1])
    if aqua:
        fan('glass',v,*w[4:7],*w[-2:])
        face('glass',*w[6:-1])
    else:
        fan('glass',v,*w[4:])

    mirror = [(x,my+dh,mz-.46*(x-815)) for x,dh in
              [(813,-53),(reach-20,-45),(reach,32),(reach-62,75),(824,66)]]
    cap = (900,my-26,mz+82) if aqua else (902,my+14,mz+79)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:],mirror[0])
    for p,q,a,b in [(sf,foot,cap,mirror[1]),(foot,sr,mirror[1],mirror[0]),(sr,sf,mirror[0],cap)]:
        face('trim',p,q,a)
        face('trim',q,a,b)
    for group, plane, outline in c.trim:
        end = (nose,apron)[plane] if plane < 2 else (hatch,valance)[plane-2]
        end.insert(shell,group,outline)

    def metres(row):
        return [round(v/1000,6) for v in row]
    def profile(points):
        return [metres((z,h)) for x,h,z in points]
    def emitter(end,xy):
        x,h = xy
        i = 1 if x<end.joint(2,h)[0] else 2
        return metres(end.point(i,x,h))
    # Use the outer reach at bumper height even if the lip projects a few mm.
    nose_limit = (0,nose_rim[0][1],front)
    shell.physics = dict(
        headCenter=emitter(nose,c.lamps[0]),rearIndicator=metres(signal) if aqua else emitter(hatch,c.lamps[1]),
        body=[metres((z,x,h)) for x,h,z in (tail_rim[0],R,F,nose_limit)],
        cabin=[metres((A[1],A[0],B[2],A[2],B[0],B[1])),
               metres((height,r2[0],after[2],peak[2],r3[0],after[1]))],
        windscreen=metres((cowl[0][1],cowl[2][0],cowl[0][2],height,front_top[1][0],brow[2])),
        roofline=profile([A,cowl[-1],*front_posts,r2,r3,*rear_posts]),sideGlass=profile(w))
    if aqua:
        x,h,z = apron.point(2,*c.front_signal)
        shell.physics['frontIndicator'] = metres((x,h,z+2))
        shell.physics['indicatorSize'] = metres(c.signal_size)
    shell.stations = dict(nose=nose_rim,chin=lo,hood=hood,cowl=cowl,deck=deck,below=below,step=tail_rim,
                          rail=[r1,r2,r3,r4],A=A,B=B,D=D,back=back,lintel=lintel,wing=lip_top)
    return shell


out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
source = '// Blender • reference/blueprints/Toyota-Prius-NHW20/docs/model.py • mm, +Z forward, Y up.\n'
for directory in ('Toyota-Prius-NHW20','Toyota-Prius-ZVW30','Toyota-Aqua'):
    folder = base / directory
    data = runpy.run_path(str(folder/'docs/stations.py'))
    spec = SimpleNamespace(**{k:v for k,v in data.items() if not k.startswith('_')})
    drawings = folder/'docs/cad' if (folder/'docs/cad').is_dir() else folder
    source += '\n// '+spec.code+' '+spec.version+'\n'+build(spec,drawings,out,body,spec.name)
(out/'toyota-hybrid-mesh.mjs').write_text(source)
