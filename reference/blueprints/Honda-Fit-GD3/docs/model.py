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


def body(c):
    skin = Skin()
    paint, face, fan = skin.paint, skin.face, skin.fan
    length, width, height, wb, nose_length = c.size
    half = wb/2
    front_z, rear_z = half+nose_length, length-half-nose_length
    fx, rx, lean, front_cut, back_cut = c.side
    front_arch, rear_arch = half+fx, -half-rx
    def crease(z):
        return c.crease[0]+c.crease[1]*z

    tuck = getattr(c,'door_inset',0)
    def flank(z,h):
        # Narrower doors meet the flare at the inner arch crown.
        inset = tuck*max(0,min(1,(front_arch-z)/(fx+rx),(z-rear_arch)/(fx+rx)))
        return width/2 - inset + lean*(h-crease(z)) - front_cut*max(z-front_arch,0) + back_cut*min(z-rear_arch,0)

    def side(z,h):
        return flank(z,h),h,z

    def belt(z):
        return c.belt[0]+c.belt[1]*z

    def pillar(z,h):
        return c.belt[2]-c.belt[3]*(h-belt(z)),h,z

    A,B = [pillar(z,belt(z)) for z in c.posts]
    F,R = [side(z,crease(z)) for z in (front_arch,rear_arch)]
    # Cut a triangular mounting pad into the shoulder. Its upper edge is
    # shared with the window frame, the other two edges with the door.
    my,mz,reach = c.mirror
    seat_front,seat_rear = [pillar(z,belt(z)) for z in (mz+48,mz-48)]
    t = 30/(belt(mz)-crease(mz))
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
    nose = End(1,chest,plan,[rake]*3)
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

    # Intersect the hood with each headlamp panel before cutting out the
    # lens. The grille, brow and windshield thus share a few flat panels.
    c0,(cx,_,cz),c2 = c.cowl
    p0 = nose.point(0,0,brow_y[0])
    p2 = nose.joint(2,brow_y[1])
    p3 = nose.point(2,*outer)
    if c.code in ('GD3','GS4'):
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
    cowl = [c0,c1,c2]

    def brow_offset(h):
        x,_,z = nose.joint(1,h)
        return h-plane_height(p0,p2,crown,x,z)
    p1 = nose.joint(1,solve(brow_offset,brow_y[0]))
    hood = [p0,p1,p2,p3]
    paint(p0,p1,p2,*hood_back)
    paint(p2,p3,c2)
    nose.surround(skin,'head',low,hood,c.head)

    level,plan,rakes,bottom,upper,high_x = c.hatch
    hatch = End(-1,level,plan,rakes)
    below = hatch.row(bottom,flank)
    # Only the GK5 lens continues onto a second pair of planes above the belt.
    upright = End(-1,level,plan,c.upright) if c.code=='GK5' else hatch
    if high_x is None:
        # Continue the side window frame all the way to the lamp. An
        # independently rounded X here leaves a bright triangular facet.
        high_x = upright.corner(lambda z,h: pillar(z,h)[0],upper[3])[0]
    deck = [hatch.point(0,0,upper[0]),hatch.joint(1,upper[1]),upright.joint(2,upper[2]),
            upright.point(2,high_x,upper[3])]
    recessed = hasattr(c,'pocket')
    if recessed:
        plate_pocket(skin,hatch,below,deck,c.pocket)
    if c.code=='GK5':
        shoulder,jamb,seal = rs_lamp(skin,hatch,upright,below,deck,c.tail)
    else:
        hatch.surround(skin,'tail',below,deck,c.tail,centre=not recessed)
    y,profile,rake,base_y = c.valance
    # Match the fold below the plate to the lamp plane. The centre and
    # adjacent slopes then stay flat when light grazes the bumper.
    if recessed:
        x2,d2 = profile[0]
        profile = [(0,0),(x2+d2/hatch.panels[1][2],0),*profile]
    rear = End(-1,y,[(x,rear_z-d) for x,d in profile],[rake]*4)
    step,heel = [rear.row(h,flank) for h in (y,base_y)]
    for i in range(4):
        paint(step[i],step[i+1],heel[i+1],heel[i])
        if recessed and i<2:
            paint(below[i],below[i+1],step[i+1],step[i])
        else:
            paint(below[i],step[i],step[i+1])
            if i<3:
                paint(below[i],below[i+1],step[i+1])
    # Horizontal sill, open arches, recessed wheel tubs. A 40 mm body drop
    # and a steered 215 section must both fit behind the front opening.
    def arch(z,inner):
        foot = lip[-1][1] if z>0 else heel[-1][1]
        h0,h1 = (foot,c.sill) if z>0 else (c.sill,foot)
        d = c.arch
        offsets = [350,344,251,fx,-rx,-251,-344,-350]
        heights = [h0,437+d,595+d,668+d,668+d,595+d,437+d,h1]
        ring = [side(z+k,h) for k,h in zip(offsets,heights)]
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
    paint(R,below[-1],step[-1],heel[-1],*r[:3:-1])
    # One continuous front floor under the engine and sills. The rear
    # floor rises to the bumper between the two wheel tubs.
    def floor(*points):
        face('trim',*points,*[(-x,h,z) for x,h,z in reversed(points)],full=True)
    floor(*lip,pf[0],pf[1],pf[2],pf[3],pr[0],pr[1])
    floor(pr[1],pr[2])
    floor(*heel,pr[3],pr[2])
    paint(F,low[-1],hood[-1])
    if not recessed:
        paint(R,below[-1],deck[-1])
    paint(F,p3,A)
    paint(A,p3,c2)

    # Match the corner of the rear window to the upper lamp surround.
    back = c.back
    D = getattr(c,'post_base',deck[3])
    fan('paint',deck[1],deck[0],back[0],back[1])

    if c.code=='GK5':
        # The RS lamp climbs beside the backlight, up to the upper seal.
        # Close the jamb alongside the glass instead of running a ledge
        # through it from the bottom of the hatch.
        fan('paint',shoulder,below[-1],R,B,D)
        paint(deck[1],back[1],back[2])
        paint(deck[1],back[2],jamb)
        paint(jamb,back[2],seal)
    else:
        if recessed:
            fan('paint',R,below[-1],deck[3],B)
        else:
            paint(R,deck[3],B)
        paint(deck[1],deck[2],back[1])
        paint(back[1],deck[2],back[2])
        paint(back[2],deck[2],D)
        if not recessed:
            paint(deck[2],deck[3],D)
            paint(B,deck[3],D)

    # Roof panels continue over the hatch to the actual lip, then return to
    # the upper glass seal. The RS spoiler is part of the same closed solid.
    brow, peak, after, root, fly = c.roof
    def roof(a,b,x,z):
        return x, a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])-c.roll*x, z
    def rail(a,b,z):
        h = solve(lambda y: roof(a,b,pillar(z,y)[0],z)[1]-y)
        return pillar(z,h)

    r1 = rail(brow,peak,c.rail[0])
    r2 = rail(brow,peak,peak[2])
    r3 = rail(peak,after,after[2])
    r4 = rail(after,root,root[2])
    front_top = [brow,roof(brow,peak,*c.rail[1])]
    lip_top = [fly,roof(root,fly,*c.rail[2])]
    lip_under = [(x,h-c.sp_depth,z+4) for x,h,z in lip_top]
    lintel = c.lintel
    face('roof',peak,*front_top,r1,r2)
    face('roof',peak,r2,r3,after)
    if c.code=='GS4':
        # HOME has a 1540 mm roof antenna above the 1515 mm roof panel.
        tip = (0,height,-1288)
        fin = [roof(after,root,x,z) for x,z in [(0,-1120),(33,-1288),(0,root[2])]]
        face('roof',after,r3,r4,*reversed(fin))
        fan('roof',tip,*fin)
    else:
        face('roof',after,r3,r4,root)
    face('roof',root,*lip_top,r4)
    face('roof',lip_top[0],lip_top[1],lip_under[1],lip_under[0])
    face('roof',r4,lip_top[-1],lip_under[-1])
    fan('trim',lintel[0],*lip_under,lintel[-1])
    face('trim',r4,lip_under[-1],lintel[-1])
    fan('glass',c.front_mid,*cowl,*reversed(front_top))
    fan('glass',c.rear_mid,*back,*reversed(lintel))
    fan('frame',cowl[-1],A,r1,front_top[-1])
    if c.code=='GK5':
        paint(seal,back[-1],lintel[-1])
        paint(seal,deck[2],lintel[-1])
        paint(deck[2],lintel[-1],D)
        paint(D,lintel[-1],r4)
    else:
        fan('frame',back[-1],D,r4,lintel[-1])
    face('frame',D,r4,B)
    w = [pillar(z,y) for z,y in c.window]
    face('frame',A,r1,r2,*w[3::-1])
    face('frame',r2,r3,r4,*w[5:2:-1])
    face('frame',r4,B,*w[9:4:-1])
    face('frame',B,seat_rear,seat_front,A,w[0],w[-1])

    def glass_mid(z,h):
        return pillar(z,h)[0]+21,h,z
    u,v = [glass_mid(*pt) for pt in c.window_mid]
    fan('glass',u,v,*w[4::-1],v)
    face('glass',v,w[0],w[-1])
    fan('glass',v,*w[4:])

    # Mirror glass and cap share their perimeter. Seat the short black stem
    # on the outer door panel just below the front quarter light.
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
            panel.insert(skin,group,contour)

    def profile(points):
        return [[round(z/1000,6),round(h/1000,6)] for x,h,z in points]
    outer = [A,cowl[-1],front_top[-1],r1,r2,r3,r4]
    if c.code!='GK5':
        outer.extend([lintel[-1],back[-1]])
    outer.extend([D,B])
    def metres(row):
        return [round(v/1000,6) for v in row]
    def section(p):
        x,h,z = p
        return metres((z,x,h))
    skin.physics = dict(
        body=[section(p) for p in (step[0],R,F,low[0])],
        cabin=[metres((A[1],A[0],B[2],A[2],B[0],B[1])),
               metres((peak[1],r2[0],after[2],peak[2],r3[0],after[1]))],
        windscreen=metres((cowl[0][1],cowl[2][0],cowl[0][2],height,front_top[1][0],brow[2])),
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
