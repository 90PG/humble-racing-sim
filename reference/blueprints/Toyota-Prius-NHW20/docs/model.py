"""2003/2009 Prius and 2011 Aqua. Build in Blender before use in the simulator.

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


def aqua_tailgate(shell, c, back, lower):
    # Use full-width planes for the lift handle, undercut and plate recess.
    centre, middle, corner = back
    # One plane across the outer skin, with a return to the lamp on
    # either side. The pull handle overhangs the top of the plate.
    def skin(x,h):
        return x,h,plane_height(*[(i,z,y) for i,y,z in (centre,middle,lower[0])],x,h)
    a,handle,inner,b = c.plate_well
    top,base,corner_low = skin(*a),skin(*b),skin(445,609)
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


def body(c):
    aqua = c.code=='NHP10'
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

    def flank(z,h):
        return width/2+lean*(h-crease(z))-front_cut*max(z-arch_end,0)-rear_cut*max(-arch_end-z,0)

    def side(z,h):
        return flank(z,h),h,z

    def belt(z):
        return crease(z)+gap

    def pillar(z,h):
        return waist-roll*(h-belt(z)),h,z

    A,B = [pillar(z,belt(z)) for z in c.posts]
    D = pillar(*c.quarter)
    rear_crease = -1350 if aqua else -arch_end
    F,R = [side(z,crease(z)) for z in (arch_end,rear_crease)]
    haunch = side(-arch_end,658) if aqua else R
    # Mirror mounting pad cut into the sloped shoulder. This shares edges
    # with the side frame and the door and cannot drift with a paint change.
    my,mz,reach = c.mirror
    sf,sr = [pillar(z,belt(z)) for z in (mz+45,mz-45)]
    foot = (waist+(width/2-waist)*32/gap,belt(mz)-32,mz)
    paint(F,R,B,sr,foot,sf,A)

    # Intersect the bonnet and bumper separately with the lamps. Both
    # sides of every lens perimeter lie on the same plane as its neighbour.
    nose = lamp_planes(1,c.nose)
    h0,h1,h2,h3 = c.chin
    lo = [nose.point(0,0,h0),nose.joint(1,h1),nose.joint(2,h2),nose.corner(flank,h3)]
    y,fold,tip = c.brow
    p0,p2 = nose.point(0,0,y),nose.joint(2,fold)
    c0,(cx,_,cz),c2 = c.cowl
    p3 = wing_corner(nose,tip,F,A,c2) if aqua else nose.point(2,*tip)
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
    if aqua:
        paint(F,p3,c2,A)
    else:
        paint(F,p3,A)
        paint(A,p3,c2)

    hatch = lamp_planes(-1,c.hatch)
    below = hatch.row(c.tail_base,flank)
    y0,y1,y2,last = c.deck
    rear_tip = wing_corner(hatch,last,R,B,D) if aqua else hatch.point(2,*last)
    jamb = hatch.joint(1,c.back_y if aqua else c.strip)
    deck = [hatch.point(0,0,y0),hatch.joint(1,y1),hatch.joint(2,y2),rear_tip]
    if aqua:
        d0,d1 = c.hatch_centre
        deck[0] = (0,y0,-d0)
        middle = (400,c.back_y,-d1)
        below[0] = (0,609,-1807)
        below[1] = hatch.joint(1,756)
        back = [deck[0],middle,jamb]
        gate_corner = aqua_tailgate(shell,c,back,below)
    hatch.surround(shell,'tail',below,deck,c.tail,centre=False,border=[jamb])
    paint(haunch,below[3],deck[3])
    if haunch!=R:
        paint(R,haunch,deck[3])
    if aqua:
        paint(R,deck[3],D,B)
    else:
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
        lip = sign>0 and aqua
        centre = (0,depth-3 if lip else depth)
        kicked = sign<0 and aqua
        if kicked:
            # The Aqua bumper steps out below a rising tailgate shut line.
            inner,middle = (inner_x,c.bumper_depths[0]),(middle_x,c.bumper_depths[1])
        else:
            inner = extend(above[0],above[1],centre,inner_x)
            middle = extend(above[1],above[2],inner,middle_x)
        corner = (corner_x,depth-corner_inset)
        end = extend(above[2],above[3],corner,corner_x+100)
        planes = End(sign,level,[centre,inner,middle,corner,end],[pitch]*4)
        top,bottom = [planes.row(h,flank) for h in (level,base_y)]
        if lip:
            # Beneath the lower grille the centre of the chin turns back
            # out. Let the outer intake surround meet that crease directly.
            a,b = planes.row(c.lip,flank)[:2]
            bottom[0] = (0,base_y,depth)
            bottom[1] = (b[0],base_y,depth+b[2]-a[2])
            paint(*top[:2],b,a)
            paint(a,b,bottom[1],bottom[0])
            paint(top[1],top[2],bottom[2],b)
            paint(b,bottom[2],bottom[1])
            face('metal',(-165,407,depth),(165,407,depth),(165,572,depth),(-165,572,depth),full=True)
        for i in range(2 if lip else 0,4):
            paint(top[i],top[i+1],bottom[i+1],bottom[i])
        if kicked:
            paint(above[0],gate_corner,top[0])
            paint(gate_corner,top[0],top[1])
            fan('paint',top[1],gate_corner,above[1],above[2],top[2])
        else:
            paint(*above[:2],top[1],top[0])
            paint(*above[1:3],top[2],top[1])
        paint(above[2],top[2],top[3])
        paint(*above[2:],top[4],top[3])
        return planes, top, bottom
    apron,nose_rim,lip = bumper(1,front,c.bumper,lo)
    valance,tail_rim,heel = bumper(-1,rear,c.valance,below)

    # Both wheel wells are open at the bottom. Keep clearance for the full
    # steering sweep and 40 mm shortening of the springs on optional tyres.
    def arch(z,inner):
        h0,h1 = (lip[-1][1],c.sill) if z>0 else (c.sill,heel[-1][1])
        offsets = [radius,radius-8,knee,92,-92,-knee,8-radius,-radius]
        heights = [h0,arc_y,spring,crown,crown,spring,arc_y,h1]
        ring = [side(z+k,h) for k,h in zip(offsets,heights)]
        a,b = (inner,h0,z+radius),(inner,h1,z-radius)
        u,v = (inner,750,z+radius),(inner,750,z-radius)
        fan('trim',u,a,*ring[:4],v)
        fan('trim',v,b,*ring[:2:-1])
        face('trim',a,b,v,u)
        return ring,[ring[0],a,b,ring[-1]]

    f,pf = arch(axle,403)
    r,pr = arch(-axle,565)
    paint(F,lo[-1],nose_rim[-1],lip[-1],*f[:3])
    if aqua:
        # Keep the door skin planar. The fold below it catches light along
        # the sill and turns upward into the leading edge of the rear arch.
        start,end,(z,h,dx) = c.swash
        s,t = side(*start),side(*end)
        ridge = (flank(z,h)+dx,h,z)
        paint(F,R,haunch,*r[5:1:-1],t,s,*f[6:1:-1])
        paint(f[6],s,f[7])
        paint(r[2],r[1],ridge)
        paint(r[2],ridge,t)
        paint(t,ridge,s)
        paint(s,ridge,f[7])
        paint(f[7],ridge,r[0])
        paint(r[0],ridge,r[1])
    else:
        paint(F,R,haunch,*r[5::-1],*f[:1:-1])
    paint(haunch,below[-1],tail_rim[-1],heel[-1],*r[:4:-1])

    def floor(*row):
        face('trim',*row,*[(-x,h,z) for x,h,z in reversed(row)],full=True)
    floor(*lip,*pf,*pr[:2])
    floor(pr[1],pr[2])
    floor(*heel,pr[3],pr[2])

    # The rails are actual intersections of each crown panel with the side
    # window plane. This avoids a twisted quadrilateral above either door.
    brow, peak, after, root = c.roof
    def roof(a,b,x,z):
        return x,a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])-c.roll*x,z
    def rail(a,b,z):
        return pillar(z,solve(lambda h: roof(a,b,pillar(z,h)[0],z)[1]-h))
    r1 = rail(brow,peak,c.rail[0])
    r2 = rail(brow,peak,peak[2])
    r3 = rail(peak,after,after[2])
    r4 = rail(after,root,root[2])
    front_top = [brow,roof(brow,peak,*c.rail[1])]
    face('roof',peak,*front_top,r1,r2)
    face('roof',peak,r2,r3,after)
    if aqua:
        # Aqua: the roof projects beyond the backlight. The long blades
        # beside the glass start immediately below the painted roof lip.
        face('roof',after,r3,r4,root)
        fly,corner,depth = c.wing
        lip_top = [fly,roof(root,fly,*corner)]
        under = [(x,h-depth,z+5) for x,h,z in lip_top]
        face('roof',root,*lip_top,r4)
        face('roof',lip_top[0],lip_top[1],under[1],under[0])
        face('roof',r4,lip_top[-1],under[-1])
        lintel = c.lintel
        fan('trim',lintel[0],*under,lintel[-1])
        face('trim',r4,under[-1],lintel[-1])
        # The hatch centre stops at the window; the lamp wings continue up.
        paint(deck[1],lintel[1],back[2])
        fan('paint',r4,lintel[1],deck[1],deck[2],deck[3],D)
    else:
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
        under = [(x,h-depth,z+5) for x,h,z in lip_top]
        fan(wing,lip_top[0],*back,lip_top[1])
        face(wing,lip_top[0],lip_top[1],under[1],under[0])
        fan('trim',deck[0],*under,deck[1])
        face(wing,lip_top[1],under[1],deck[2])
        face('paint',deck[1],under[1],deck[2])
        face('paint',back[-1],lip_top[1],deck[2])
        fan('paint',back[-1],lintel[-1],r4,D,deck[3],deck[2])

    # Two interior points on each side window allow continuous reflection
    # across the two doors. No B-pillar or quarter-light divider is drawn.
    fan('glass',c.front_mid,*cowl,*reversed(front_top))
    fan('glass',c.rear_mid,*back,*reversed(lintel))
    fan('frame',cowl[-1],A,r1,front_top[-1])
    w = [pillar(z,h) for z,h in c.window]
    face('frame',A,r1,r2,*w[3::-1])
    face('frame',r2,r3,r4,*w[5:2:-1])
    face('frame',r4,D,B,*w[9:4:-1])
    face('frame',B,sr,sf,A,w[0],w[-1])
    u,v = [(pillar(z,h)[0]+19,h,z) for z,h in c.window_mid]
    fan('glass',u,v,*w[4::-1],v)
    face('glass',v,w[0],w[-1])
    fan('glass',v,*w[4:])

    mirror = [(x,my+dh,mz-.46*(x-815)) for x,dh in
              [(813,-53),(reach-20,-45),(reach,32),(reach-62,75),(824,66)]]
    cap = (902,my+14,mz+79)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:],mirror[0])
    for p,q,a,b in [(sf,foot,cap,mirror[1]),(foot,sr,mirror[1],mirror[0]),(sr,sf,mirror[0],cap)]:
        face('trim',p,q,a)
        face('trim',q,a,b)
    for group, plane, outline in c.trim:
        [nose,apron,hatch,valance][plane].insert(shell,group,outline)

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
        headCenter=emitter(nose,c.lamps[0]),rearIndicator=emitter(hatch,c.lamps[1]),
        body=[metres((z,x,h)) for x,h,z in (tail_rim[0],R,F,nose_limit)],
        cabin=[metres((A[1],A[0],B[2],A[2],B[0],B[1])),
               metres((height,r2[0],after[2],peak[2],r3[0],after[1]))],
        windscreen=metres((cowl[0][1],cowl[2][0],cowl[0][2],height,front_top[1][0],brow[2])),
        roofline=profile([A,cowl[-1],front_top[-1],r1,r2,r3,r4,D,B]),sideGlass=profile(w))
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
    source += '\n// '+spec.code+' '+spec.version+'\n'+build(spec,folder,out,body,spec.name)
(out/'toyota-hybrid-mesh.mjs').write_text(source)
