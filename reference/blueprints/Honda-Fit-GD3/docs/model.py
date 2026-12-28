"""Fit GD3, GE8 RS, GK5 RS and GS4 HOME. Blender 5.2, no game runtime needed.

python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P docs/model.py -- OUT
Each stations.py describes a different shell, in mm (left, up, forward).
The reference origin is on the road halfway between the axles.
"""
from pathlib import Path
import runpy
import sys
import tempfile
from types import SimpleNamespace

sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from blender_shell import Skin, End, solve, plane_height, build


def plate_pocket(skin, hatch, low, high, spec):
    """Cut a trapezoidal recess into the hatch. The plate sits inside the return."""
    bottom, top, lower, upper, depth = spec
    def point(x, y, offset=0):
        a,b,z = hatch.point(0,x,y)
        return a,b,z+offset

    def across(group, a, b):
        skin.face(group,a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),full=True)

    foot, brow = point(lower,bottom), point(upper,top)
    # The reveal is parallel to the two sloping outer edges.
    slope = (upper-lower)/(top-bottom)
    base = point(lower-38+18*slope,bottom+18,depth)
    lip = point(upper-38-14*slope,top-14,depth)
    skin.paint(low[0],low[1],foot,point(0,bottom))
    skin.paint(low[1],high[1],brow,foot)
    skin.paint(high[0],high[1],brow,point(0,top))
    skin.paint(foot,brow,lip,base)
    for a,b in [(foot,base),(brow,lip)]:
        skin.face('paint',a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),point(0,a[1]),full=True)
    across('paint',base,lip)
    mid = (bottom+top)/2
    across('accent',point(165,mid-82,depth-3),point(165,mid+82,depth-3))


def skirt_point(c, edge):
    """Intersect a bumper edge with the sloping floor behind the rear wheel."""
    base_y = c.valance[3]
    def gap(h):
        z = edge(h)[2]
        return h-base_y+c.skirt_rise*(z+c.size[3]/2+350)
    return edge(solve(gap,base_y))


def gd_bumper(skin, low, step, heel, threshold):
    """The flat hatch bottom fits into a shallow step in the bumper."""
    sill, (x,h) = threshold
    # Keep the painted corner on the plane through the top of the bumper
    # and both ends of its lower crease, including the outer end of the lip.
    z = solve(lambda z: plane_height(low[1],step[1],step[2],x,z)-h)
    lip = x,h,z
    for a,b in [(low[1],sill),(sill,lip),(lip,step[1])]:
        skin.face('paint',a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),full=True)
    skin.paint(low[1],sill,lip)
    skin.paint(low[1],lip,step[1],step[2],low[2])
    skin.paint(low[2],low[3],step[3],step[2])
    for i in range(3):
        skin.paint(step[i],step[i+1],heel[i+1],heel[i])


def ge_bumper(skin, c, hatch, below, deck, rear, step, heel, flank, F, R):
    """Join the GE8 lamp, hatch ledge, painted bumper and recessed RS insert."""
    face,paint,fan = skin.face,skin.paint,skin.fan
    B = deck[-1]

    # The lamp tip sits above the door crease. Keep its painted border
    # on the hatch plane all the way to B, then join the two door planes.
    def side_crease(h):
        x,_,z = hatch.corner(flank,h)
        return h-plane_height(F,R,B,x,z)
    turn = hatch.corner(flank,solve(side_crease,R[1]))
    hatch.surround(skin,'tail',below[:3]+[step[-1]],deck,c.tail,centre=False)
    paint(step[-1],turn,B)
    paint(R,turn,B)

    # The lower hatch edge, lip and bumper share the two folds under
    # the tail lamp. The ledge tapers out where they meet the side.
    h,d = c.threshold
    a,b = below[2],step[2]
    end = tuple(v+(w-v)*(h-a[1])/(b[1]-a[1]) for v,w in zip(a,b))
    lip_corner = (end[0]+(end[2]+d)/hatch.panels[1][2],h,-d)
    for a,b in [(below[1],lip_corner),(lip_corner,step[1])]:
        face('paint',a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),full=True)
    paint(below[1],below[2],end,lip_corner)
    paint(lip_corner,end,step[2],step[1])
    paint(below[2],end,step[2],step[3])

    # Recess the dark panel between the two painted bumper corners.
    h,inner,outer,depth = c.opening
    cap = rear.point(1,inner,h)
    recess = inner,h-6,cap[2]+depth
    def foot(x,offset):
        return skirt_point(c,lambda y: (x,y,rear.point(1,x,y)[2]+offset))
    heel[1] = foot(outer,0)
    heel[0] = foot(outer-22,depth)
    for group,a,b in [('paint',step[1],cap),('paint',cap,recess),('trim',recess,heel[0])]:
        face(group,a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),full=True)
    fan('paint',cap,heel[1],heel[0],recess)
    paint(step[1],step[2],heel[2],heel[1],cap)
    # The rolled corner meets the arch above the floor.
    roll = rear.row(c.return_height,flank)[-1]
    paint(step[2],step[3],roll,heel[2])
    return turn,roll


def gd_lamp(skin, hatch, upper, low, high, spec, glass_height, flank):
    """The GD backlight ends at the pointed inner corner of the lamp."""
    base, waist, cap, seal_x = spec
    inside = hatch.point(1,*base[0])
    foot = hatch.joint(2,base[1])
    turn, side = [hatch.point(2,*p) for p in base[2:]]
    h = hatch.height
    knee = hatch.point(1,waist[0],h)
    fold = hatch.joint(2,h)
    tip = hatch.point(2,waist[1],h)
    outer = hatch.corner(flank,h)
    peak = upper.point(1,*cap[0])
    ridge = upper.joint(2,cap[1])
    brow, corner = [upper.point(2,*p) for p in cap[2:]]
    # Continue the same two planes from the lamp to the glass seal. The
    # fold runs into the bottom of the glass, not across the painted ledge.
    seal = upper.point(1,seal_x,glass_height)
    back = [upper.point(0,0,glass_height),upper.joint(1,glass_height),seal,high[2]]
    skin.face('tail',inside,foot,fold,knee)
    skin.face('tail',foot,turn,side,tip,fold)
    skin.face('tail',knee,fold,ridge,peak)
    skin.face('tail',fold,tip,corner,brow,ridge)
    skin.paint(low[1],inside,knee,high[1])
    skin.paint(low[1],inside,foot,low[2])
    skin.paint(low[2],foot,turn,side,tip,outer,low[3])
    skin.paint(outer,tip,corner,brow,ridge,high[2],high[3])
    skin.paint(high[1],knee,peak,ridge,high[2],seal,back[1])
    return outer,back


def rs_lamp(skin, hatch, upper, low, high, spec):
    """At the belt fold the lamp becomes a narrow reflector beside the glass."""
    base, waist, cap, seal_x = spec
    h = hatch.height
    inside = hatch.point(1,*base[0])
    foot = hatch.joint(2,base[1])
    outside = hatch.point(2,*base[2])
    jamb, elbow = [hatch.point(1,x,h) for x in waist[:2]]
    fold = hatch.joint(2,h)
    tip, shoulder = [hatch.point(2,x,h) for x in waist[2:]]
    inner_top = upper.point(1,*cap[0])
    top_fold = upper.joint(2,cap[1])
    outer_top,bend = [upper.point(2,*p) for p in cap[2:]]
    skin.face('tail',inside,foot,fold,elbow)
    skin.face('tail',foot,outside,tip,fold)
    skin.face('tail',elbow,fold,top_fold,inner_top)
    skin.face('tail',fold,tip,bend,outer_top,top_fold)
    skin.paint(low[1],inside,elbow,jamb,high[1])
    skin.paint(low[1],inside,foot,low[2])
    skin.paint(low[2],foot,outside,low[3])
    skin.paint(low[3],outside,tip,shoulder)
    seal = upper.point(1,seal_x,high[2][1])
    skin.paint(jamb,elbow,inner_top,top_fold,high[2],seal)
    skin.paint(shoulder,tip,bend,outer_top,top_fold,high[2],high[3])
    return shoulder,jamb,seal


def early_bonnet(skin, c, nose, low, flank, F, R, A):
    """GD and GE have a two-slope bonnet and an exposed wiper tray."""
    paint, face, fan = skin.paint, skin.face, skin.fan
    brow, outer = c.nose[-2:]
    c1,c2 = c.cowl
    p0 = nose.point(0,0,brow[0])
    p2 = nose.joint(2,brow[1])

    # Carry the door shoulder to the outer tip of the lamp. Meet the
    # front arch on the same fold, with no diagonal across the wing.
    def shoulder_height(x,z):
        return plane_height(F,R,A,x,z)
    def meet_shoulder(h):
        x,_,z = nose.corner(flank,h)
        return h-shoulder_height(x,z)
    cheek = nose.corner(flank,solve(meet_shoulder,F[1]))
    def wing_tip(h):
        x = solve(lambda x: h-shoulder_height(x,nose.point(2,x,h)[2]),A[0])
        return nose.point(2,x,h)
    if outer is None:
        def fender(h):
            x,_,z = wing_tip(h)
            return h-plane_height(p2,A,c2,x,z)
        outer = solve(fender,A[1])
    p3 = wing_tip(outer)

    # A flat centre strip bridges both slopes of the hood. Its
    # leading corners meet the change of plane on either side of the grille.
    crown = c.bonnet
    def opposite(p):
        return -p[0],p[1],p[2]
    def meet_bonnet(h):
        x,_,z = nose.joint(1,h)
        return h-plane_height(p0,crown,opposite(crown),x,z)
    p1 = nose.joint(1,solve(meet_bonnet,brow[0]))
    face('paint',p0,p1,crown,opposite(crown),opposite(p1),full=True)
    face('paint',crown,c1,opposite(c1),opposite(crown),full=True)
    scuttle = [c1]
    if hasattr(c,'cowl_bend'):
        x,z = c.cowl_bend
        scuttle.append((x,plane_height(p2,c1,c2,x,z),z))
    scuttle.append(c2)
    fan('paint',p2,p1,crown,c1)
    paint(p2,*scuttle)

    hood = [p0,p1,p2,p3]
    if c.code=='GD3':
        paint(p2,p3,c2)
        paint(A,p3,c2)
        nose.surround(skin,'head',low,hood,c.head)
        paint(low[3],cheek,p3)
    else:
        paint(p2,p3,A,c2)
        nose.surround(skin,'head',low[:3]+[cheek],hood,c.head)
        paint(low[2],low[3],cheek)
    paint(F,low[3],cheek)
    paint(F,cheek,p3,A)

    # Both edges of the tray meet the same corner against the A-pillar.
    face('trim',c.screen_foot,c1,opposite(c1),full=True)
    fan('trim',c.screen_foot,*scuttle)
    return hood,[c.screen_foot,c2]


def ge_window(c, pillar, rail, edge_z, B):
    """Set out the GE side glass and rails on three intersecting frame planes."""
    brow,peak,after,root,_ = c.roof
    # Keep the door belt straight. Tuck in the rail over the rear seats,
    # pivoting the rear frame about the foot of the quarter window.
    end_z,end_y = c.window[-1]
    def rear_frame(z,h):
        base = B[1]+(end_y-B[1])*(z-B[2])/(end_z-B[2])
        return pillar(z,h)[0]-c.rear_lean*(h-base),h,z
    r3 = rail(peak,after,after[2],rear_frame)
    r4 = rail(after,root,root[2],rear_frame)
    slope = (r3[0]-pillar(r3[2],r3[1])[0])/(r3[2]-edge_z)
    def rail_frame(z,h):
        return pillar(z,h)[0]+slope*(z-edge_z),h,z
    r2 = rail(brow,peak,peak[2],rail_frame)

    h = c.window[5][1]
    join = solve(lambda z: rear_frame(z,h)[0]-rail_frame(z,h)[0])
    w = [pillar(*p) for p in c.window[:3]]
    w.extend([pillar(edge_z,c.window[3][1]),rail_frame(*c.window[4]),rear_frame(join,h)])
    w.extend(rear_frame(*p) for p in c.window[6:])
    return r2,r3,r4,w


def body(c):
    skin = Skin()
    paint, face, fan = skin.paint, skin.face, skin.fan
    length, width, height, wb, nose_length = c.size
    half = wb/2
    front_z, rear_z = half+nose_length, length-half-nose_length
    fx, rx, lean, front_cut, back_cut = c.side
    front_arch, rear_arch = half+fx, -half-rx
    # The GE belt narrows toward the hatch. Keep its door on one plane
    # by solving the crease height from the width at each station.
    def belt_x(z):
        return c.belt[2]+getattr(c,'belt_sweep',0)*(z-c.posts[0])
    shoulder_slope = (c.belt[0]-c.crease[0])/(width/2-belt_x(rear_arch))
    def taper(z):
        return getattr(c,'front_taper',0)*(z-rear_arch)/(front_arch-rear_arch)
    def crease(z):
        return c.crease[0]+c.crease[1]*z + (taper(z)+belt_x(z)-belt_x(rear_arch))*shoulder_slope

    tuck = getattr(c,'door_inset',0)
    def flank(z,h):
        # Narrower doors meet the flare at the inner arch crown.
        inset = tuck*max(0,min(1,(front_arch-z)/(fx+rx),(z-rear_arch)/(fx+rx)))
        x = width/2 - inset - taper(z) + lean*(h-crease(z))
        return x - front_cut*max(z-front_arch,0) + back_cut*min(z-rear_arch,0)

    def side(z,h):
        return flank(z,h),h,z

    def belt(z):
        return c.belt[0]+c.belt[1]*z

    def pillar(z,h):
        return belt_x(z)-c.belt[3]*(h-belt(z)),h,z

    front_post,rear_post = c.posts
    A = pillar(front_post,belt(front_post))
    level,plan,rakes,bottom,upper,high_x = c.hatch
    hatch = End(-1,level,plan,rakes)
    below = hatch.row(bottom,flank)
    upright = End(-1,level,plan,c.upright) if hasattr(c,'upright') else hatch
    if rear_post is None:
        # GD and GE end the door crease on the lamp pressing. The shared
        # corner also fixes the bottom of the rear pillar in side view.
        z = solve(lambda z: upright.point(2,belt_x(z),belt(z))[2]-z,-1470)
        B = corner = pillar(z,belt(z))
    else:
        B = pillar(rear_post,belt(rear_post))
        if high_x is None:
            high_x = upright.corner(lambda z,h: pillar(z,h)[0],upper[3])[0]
        corner = upright.point(2,high_x,upper[3])
    deck = [hatch.point(0,0,upper[0]),hatch.joint(1,upper[1]),upright.joint(2,upper[2]),corner]
    F,R = [side(z,crease(z)) for z in (front_arch,rear_arch)]
    # Cut a triangular mounting pad into the shoulder. Its upper edge is
    # shared with the window frame, the other two edges with the door.
    my,mz = c.mirror[:2]
    seat_front,seat_rear = [pillar(z,belt(z)) for z in (mz+48,mz-48)]
    if hasattr(c,'belt_sweep'):
        seat_base = (belt_x(mz)+30/shoulder_slope,belt(mz)-30,mz)
    else:
        t = 30/(belt(front_arch)-crease(front_arch))
        seat_base = (A[0]+t*(F[0]-tuck-A[0]),belt(mz)-30,mz)
    front_door,rear_door = F,R
    if tuck:
        front_door,rear_door = [side(z,crease(z)) for z in (half-rx,-half+fx)]
        paint(F,A,front_door)
        paint(R,B,rear_door)
    paint(front_door,rear_door,B,seat_rear,seat_base,seat_front,A)

    # The two headlamp planes continue down to the bumper. The lower
    # panels use the same plan at the break, avoiding diagonal transition faces.
    chest, inset, rake, brow_y, outer = c.nose
    pitch,base_y = c.bumper
    plan = [(x,front_z-d) for x,d in inset]
    nose = End(1,chest,plan,rake if isinstance(rake,list) else [rake]*3)
    front = End(1,chest,plan,[pitch]*3)
    low = nose.row(chest,flank)
    rows = [low]
    if hasattr(c,'chin'):
        # GD rolls under the intake. The GE RS lip kicks forward again.
        h,slope = c.chin
        rows.append(front.row(h,flank))
        edge = [(x,z+pitch*(h-chest)) for x,z in plan]
        lip = End(1,h,edge,[slope]*3).row(base_y,flank)
    else:
        lip = front.row(base_y,flank)
    rows.append(lip)
    for row,next_row in zip(rows,rows[1:]):
        for i in range(3):
            paint(row[i],row[i+1],next_row[i+1],next_row[i])

    # Intersect the bonnet with each headlamp panel before cutting out
    # the lens. Each lamp then shares its edges with the surrounding paint.
    if hasattr(c,'bonnet'):
        hood,cowl = early_bonnet(skin,c,nose,low,flank,F,R,A)
    else:
        c0,(cx,_,cz),c2 = c.cowl
        p0 = nose.point(0,0,brow_y[0])
        p2 = nose.joint(2,brow_y[1])
        p3 = nose.point(2,*outer)
        if c.code=='GS4':
            # The front of the hood pitches down from the lamp shoulder.
            crown = (0,plane_height(c0,c2,p2,0,p2[2]),p2[2])
            c1 = (cx,plane_height(c0,c2,p2,cx,cz),cz)
            paint(crown,p2,c2,c1,c0)
            hood_back = [crown]
        else:
            crown = c0
            c1 = (cx,plane_height(p0,p2,c0,cx,cz),cz)
            paint(p2,c2,c1)
            hood_back = [c1,c0]

        def brow_offset(h):
            x,_,z = nose.joint(1,h)
            return h-plane_height(p0,p2,crown,x,z)
        p1 = nose.joint(1,solve(brow_offset,brow_y[0]))
        paint(p0,p1,p2,*hood_back)
        hood = [p0,p1,p2,p3]
        paint(p2,p3,c2)
        nose.surround(skin,'head',low,hood,c.head)
        cowl = [c0,c1,c2]

    plate_pocket(skin,hatch,below,deck,c.pocket)
    if c.code=='GD3':
        shoulder,back = gd_lamp(skin,hatch,upright,below,deck,c.tail,c.glass_height,flank)
    elif c.code=='GK5':
        back = c.back
        shoulder,jamb,seal = rs_lamp(skin,hatch,upright,below,deck,c.tail)
    else:
        back = c.back
        if c.code!='GE8':
            hatch.surround(skin,'tail',below,deck,c.tail,centre=False)

    y,profile,rake,base_y = c.valance
    if c.code=='GE8':
        # The outer lamp pressing and the side of the bumper share a fold.
        profile = [(x,rear_z+hatch.point(2,x,y)[2]) for x in (profile,width/2)]
    # Match the fold below the plate to the lamp plane.
    x2,d2 = profile[0]
    profile = [(0,0),(x2+d2/hatch.panels[1][2],0),*profile]
    rear = End(-1,y,[(x,rear_z-d) for x,d in profile],[rake]*(len(profile)-1))
    step,heel = [rear.row(h,flank) for h in (y,base_y)]
    if hasattr(c,'skirt_rise'):
        # The insert defines its own two innermost points.
        if c.code=='GE8':
            heel = heel[:3]  # The outboard vertex belongs to the roll.
        start = 2 if c.code=='GE8' else 0
        for i in range(start,len(heel)):
            heel[i] = skirt_point(c,lambda h: rear.row(h,flank)[i])
    rear_corner = below[-1]
    if c.code=='GD3':
        gd_bumper(skin,below,step,heel,c.threshold)
    elif c.code=='GE8':
        rear_corner,bumper_roll = ge_bumper(skin,c,hatch,below,deck,rear,step,heel,flank,F,R)
    else:
        for i in range(4):
            paint(step[i],step[i+1],heel[i+1],heel[i])
            if i<2:
                paint(below[i],below[i+1],step[i+1],step[i])
            else:
                paint(below[i],step[i],step[i+1])
                if i==2:
                    paint(below[i],below[i+1],step[i+1])
    # Horizontal sill, open arches, recessed wheel tubs. A 40 mm body drop
    # and a steered 215 section must both fit behind the front opening.
    def arch(z,inner):
        foot = lip[-1][1] if z>0 else base_y
        h0,h1 = (foot,c.sill) if z>0 else (c.sill,foot)
        # Both arches share the upper edge of the sill. The GD rear crown sits lower.
        d = c.arch if z>0 else getattr(c,'rear_crown',c.arch)
        offsets = [350,344,251,fx,-rx,-251,-344,-350]
        heights = [h0,437+c.arch,595+d,668+d,668+d,595+d,437+c.arch,h1]
        ring = [side(z+k,h) for k,h in zip(offsets,heights)]
        if z<0 and hasattr(c,'return_width'):
            ring[-1] = (c.return_width,h1,z-350)
        a,b = (inner,h0,z+350),(inner,h1,z-350)
        u,v = (inner,730,z+350),(inner,730,z-350)
        fan('trim',u,a,*ring[:4],v)
        fan('trim',v,b,*ring[:2:-1])
        face('trim',a,b,v,u)
        return ring,[ring[0],a,b,ring[-1]]

    f,pf = arch(half,432)
    r,pr = arch(-half,583)
    paint(F,*(row[-1] for row in rows),*f[:4])
    if c.code=='GK5':
        # The deep lower pressing runs diagonally from the front sill to
        # the rear arch. Both bevel edges are parallel in side elevation.
        def groove(t):
            x,h,z = (a+t*(b-a) for a,b in zip(f[7],r[1]))
            return x-17,h-48,z
        tip,heel_end = groove(.27),groove(.88)
        paint(front_door,rear_door,*r[3:0:-1],*f[:3:-1])
        paint(f[7],r[1],heel_end,tip)
        fan('paint',r[0],f[7],tip,heel_end,r[1])
    elif hasattr(c,'rocker'):
        # The low RS skirt and the shallow GD sill have different returns.
        h,offset = c.rocker
        def lip_edge(p):
            z = p[2]
            return flank(z,h)+offset,h,z
        front_edge,back_edge = lip_edge(f[7]),lip_edge(r[0])
        paint(front_door,rear_door,*r[3:0:-1],*f[6:3:-1])
        paint(f[6],r[1],back_edge,front_edge)
        paint(front_edge,back_edge,r[0],f[7])
        paint(r[1],back_edge,r[0])
        paint(f[6],front_edge,f[7])
    else:
        paint(front_door,rear_door,*r[3::-1],*f[:3:-1])
    paint(F,front_door,f[4],f[3])
    paint(R,rear_door,r[3],r[4])
    if c.code=='GE8':
        paint(R,rear_corner,step[-1],bumper_roll,r[6],r[5],r[4])
        fan('paint',bumper_roll,r[6],r[7],heel[-1])
    else:
        paint(R,rear_corner,step[-1],heel[-1],*r[:3:-1])
    # One continuous front floor under the engine and sills. The rear
    # floor rises to the bumper between the two wheel tubs.
    def floor(*points):
        face('trim',*points,*[(-x,h,z) for x,h,z in reversed(points)],full=True)
    floor(*lip,pf[0],pf[1],pf[2],pf[3],pr[0],pr[1])
    floor(pr[1],pr[2])
    floor(*heel,pr[3],pr[2])
    if not hasattr(c,'bonnet'):
        paint(F,low[-1],p3)
        paint(F,p3,A)
        paint(A,p3,c2)

    # Match the corner of the rear window to the upper lamp surround.
    D = deck[3]
    if c.code=='GD3':
        paint(deck[1],deck[0],back[0],back[1])
    else:
        fan('paint',deck[1],deck[0],back[0],back[1])
    if hasattr(c,'upright'):
        fan('paint',shoulder,below[-1],R,B,D)
    if c.code=='GK5':
        # The RS lamp climbs beside the backlight, up to the upper seal.
        # Close the jamb alongside the glass instead of running a ledge
        # through it from the bottom of the hatch.
        paint(deck[1],back[1],back[2])
        paint(deck[1],back[2],jamb)
        paint(jamb,back[2],seal)
    elif c.code in ('GE8','GS4'):
        # The lower corner of the backlight reaches past the lamp fold.
        if c.code=='GS4':
            fan('paint',R,below[-1],D,B)
        paint(deck[1],deck[2],back[1])
        paint(back[1],deck[2],back[2])
        paint(back[2],deck[2],D)

    # Roof panels continue over the hatch to the actual lip, then return to
    # the upper glass seal. The RS spoiler is part of the same closed solid.
    brow, peak, after, root, fly = c.roof
    def roof(a,b,x,z):
        return x, a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])-c.roll*x, z
    def rail(a,b,z,post=pillar):
        h = solve(lambda y: roof(a,b,post(z,y)[0],z)[1]-y)
        return post(z,h)

    front_top = [brow,roof(brow,peak,*c.rail[1])]
    edge_z = c.rail[0]
    if edge_z is None:
        # Intersect the roof rail with the plane of the windscreen frame.
        def pillar_edge(z):
            x,h,_ = rail(brow,peak,z)
            return h-plane_height(A,cowl[-1],front_top[1],x,z)
        edge_z = solve(pillar_edge,200)
    r1 = rail(brow,peak,edge_z)
    if hasattr(c,'rear_lean'):
        r2,r3,r4,w = ge_window(c,pillar,rail,edge_z,B)
    else:
        r2 = rail(brow,peak,peak[2])
        r3 = rail(peak,after,after[2])
        r4 = rail(after,root,root[2])
    lip_top = [fly,roof(root,fly,*c.rail[2])]
    lintel = c.lintel
    if rear_post is None:
        # The rear quarter is one pressing from upper seal to lamp tip.
        x,h = lintel[-1]
        z = solve(lambda z: plane_height(D,r4,back[-1],x,z)-h,-1550)
        lintel = [lintel[0],(x,h,z)]
    lip_under = [(x,h-c.sp_depth,z+4) for x,h,z in lip_top]
    face('roof',peak,*front_top,r1,r2)
    face('roof',peak,r2,r3,after)
    if hasattr(c,'aerial'):
        base,tip = c.aerial
        foot = [roof(after,root,x,z) for x,z in base]
        face('roof',after,r3,r4,root,*reversed(foot))
        fan('roof',(0,height,tip),*foot)
    elif c.code=='GS4':
        # HOME has a 1540 mm roof antenna above the 1515 mm roof panel.
        tip = (0,height,-1288)
        fin = [roof(after,root,x,z) for x,z in [(0,-1120),(33,-1288),(0,root[2])]]
        face('roof',after,r3,r4,*reversed(fin))
        fan('roof',tip,*fin)
    else:
        face('roof',after,r3,r4,root)
    face('roof',root,*lip_top,r4)
    face('roof',*lip_top,*reversed(lip_under))
    face('roof',r4,lip_top[-1],lip_under[-1])
    fan('trim',lintel[0],*lip_under,lintel[-1])
    face('roof' if c.code=='GE8' else 'trim',r4,lip_under[-1],lintel[-1])
    fan('glass',c.front_mid,*cowl,*reversed(front_top))
    if c.code=='GD3':
        fan('glass',lintel[0],*back[:2],lintel[-1])
        fan('glass',lintel[-1],*back[1:])
    else:
        fan('glass',c.rear_mid,*back,*reversed(lintel))
    if c.rail[0] is None:
        face('frame',cowl[-1],A,r1,front_top[-1])
    else:
        fan('frame',cowl[-1],A,r1,front_top[-1])
    if c.code=='GK5':
        paint(seal,back[-1],lintel[-1])
        paint(seal,deck[2],lintel[-1])
        # Keep the long diagonal aligned with the outer C-pillar fold.
        paint(deck[2],lintel[-1],r4)
        paint(deck[2],r4,D)
    elif rear_post is None:
        face('frame',back[-1],D,r4,lintel[-1])
    else:
        fan('frame',back[-1],D,r4,lintel[-1])
    if rear_post is not None:
        face('frame',D,r4,B)
    if hasattr(c,'rear_lean'):
        face('frame',A,r1,*w[3::-1])
        face('frame',r1,r2,r3,*w[5:2:-1])
        face('frame',r3,r4,B,*w[:4:-1])
    else:
        w = [pillar(z,y) for z,y in c.window]
        face('frame',A,r1,r2,*w[3::-1])
        face('frame',r2,r3,r4,*w[5:2:-1])
        face('frame',r4,B,*w[:4:-1])
    face('frame',B,seat_rear,seat_front,A,w[0],w[-1])

    def glass_mid(z,h):
        return pillar(z,h)[0]+21,h,z
    if not c.window_mid:
        # The GE quarter light lies on the rear frame plane. Use the
        # belt corner to span the door glass and keep the curved sill.
        face('glass',w[-1],*w[:4])
        fan('glass',w[-1],*w[3:6])
        face('glass',*w[5:])
    elif len(c.window_mid)==1:
        fan('glass',glass_mid(*c.window_mid[0]),*w,w[0])
    else:
        u,v = [glass_mid(*pt) for pt in c.window_mid]
        fan('glass',u,v,*w[4::-1],v)
        face('glass',v,w[0],w[-1])
        fan('glass',v,*w[4:])

    # Mirror glass and cap share their perimeter. Seat the short black stem
    # on the outer door panel just below the front quarter light.
    if hasattr(c,'mirror_glass'):
        setback,sweep,outline = c.mirror_glass
        mirror = [(x,my+dh,mz-setback-sweep*(x-815)) for x,dh in outline]
        cap,outer_cap = c.mirror_cap
        face('mirror',*mirror)
        fan('housing',outer_cap,cap,*mirror[1:],cap)
        face('housing',mirror[3],cap,mirror[0])
    else:
        reach = c.mirror[2]
        mirror = [(x,my+dh,mz-.52*(x-818)) for x,dh in
                  [(815,-45),(reach-14,-37),(reach,31),(reach-71,72),(819,68)]]
        cap = (906,my+16,mz+98)
        face('mirror',*mirror)
        fan('housing',cap,*mirror[1:],mirror[0])
    # Close the short stalk onto shared vertices without penetrating the glass.
    for p,q,a,b in [(seat_front,seat_base,cap,mirror[1]),
                    (seat_base,seat_rear,mirror[1],mirror[0]),
                    (seat_rear,seat_front,mirror[0],cap)]:
        face('trim',p,q,a)
        face('trim',q,a,b)
    # Plates bridge the centre fold. The rear blade and diffuser sit on
    # flat centre panels, so neither needs an extra split at the mirror line.
    for group,plane,contour in c.trim:
        panel = [nose,front,hatch,rear][plane]
        if group in ('metal','plate','diffuser') and len(contour)==2:
            tag,offset = {'plate':('accent',2.6),'metal':('metal',-2),
                          'diffuser':('grille',-2)}[group]
            a,b = [(x,y,panel.point(0,0,y)[2]+offset) for x,y in contour]
            face(tag,a,b,(-b[0],*b[1:]),(-a[0],*a[1:]),full=True)
        else:
            outline = [(panel.joint(1,h)[0] if x is None else x,h) for x,h in contour]
            panel.insert(skin,group,outline)

    def profile(points):
        return [[round(z/1000,6),round(h/1000,6)] for x,h,z in points]
    outer = [A,cowl[-1],front_top[-1],r1,r2,r3,r4]
    if c.code!='GK5':
        outer.extend([lintel[-1],back[-1]])
    outer.append(D)
    if rear_post is not None:
        outer.append(B)
    def metres(row):
        return [round(v/1000,6) for v in row]
    def section(p):
        x,h,z = p
        return metres((z,x,h))
    skin.physics = dict(
        body=[section(p) for p in (step[0],R,F,low[0])],
        cabin=[metres((A[1],A[0],B[2],A[2],B[0],B[1])),
               metres((peak[1],r2[0],after[2],peak[2],r3[0],after[1]))],
        windscreen=metres((cowl[0][1],cowl[-1][0],cowl[0][2],height,front_top[1][0],brow[2])),
        roofline=profile(outer),sideGlass=profile(w))
    skin.stations = dict(front=front_z,rear=rear_z,lo=low,hood=hood,deck=deck,below=below,
                         step=step,rail=[r1,r2,r3,r4],A=A,B=B,foot=[seat_front,seat_base,seat_rear],wing=lip_top)
    return skin


args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = Path(args[0]).resolve() if args else Path(tempfile.mkdtemp(prefix='fit-'))
out.mkdir(parents=True,exist_ok=True)
base = Path(__file__).resolve().parents[2]
source = '// Blender • reference/blueprints/Honda-Fit-GD3/docs/model.py • mm, +Z forward, Y up.\n'
for code in ('GD3','GE8','GK5','GS4'):
    folder = base / ('Honda-Fit-'+code)
    script = folder/'docs/stations.py'
    assert script.is_file(), ('missing station file', script)
    spec = SimpleNamespace(**{k:v for k,v in runpy.run_path(str(script)).items() if not k.startswith('_')})
    source += '\n// '+code+' '+spec.version+'\n'+build(spec,folder,out,body,'Honda Fit',500)
(out/'fit-mesh.mjs').write_text(source)
