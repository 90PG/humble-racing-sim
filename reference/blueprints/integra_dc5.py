"""Blender body construction for the JDM and AU/NZ DC5.

All versions share the wheelbase and passenger cell. AU/NZ Type R and
Type S use the corresponding Honda elevations and local market equipment.
Coordinates in mm about the axle midpoint (+X left, +Y up, +Z forward).
Run the applicable Honda-Integra-DC5*/docs/model.py with tools/blender-bg.py.
"""
import math
import json

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from blender_shell import End, Skin, scene_for, solve


class EarlyTypeRDrawing:
    # Origin (u, v) in the original EPS crops, then pixels per metre.
    images = dict(front=(837,963.5,1214/1.725), rear=(1030,1429.5,1804/1.725),
                  side=(1640.5,1192,1815/2.570), top=(2+2210*3188/4385,723,3188/4.385))
    nose = 2210


class TypeSDrawing:
    # Honda am_it0409050–053 cover the common facelift Type S body.
    # Ground line and centreline or axle midpoint in the unscaled EPS crops.
    images = dict(front=(812,968,1189/1.725), rear=(762.5,947,1181/1.725),
                  side=(1240.25,1019.5,1418.5/2.570), top=(2.5+2200*2522/4385,568.5,2522/4.385))
    nose = 2200
    tracks = 1485
    type_s = True
    paint = 'cc6936'
    market = 'JDM'


def plane(p,a,b,axis):
    """Intersect one coordinate axis with the plane through p, a and b."""
    u = tuple(x-y for x,y in zip(a,p))
    v = tuple(x-y for x,y in zip(b,p))
    n = [u[i-2]*v[i-1]-u[i-1]*v[i-2] for i in range(3)]
    def ordinate(x,h,z):
        return p[axis]-sum((c-d)*k for c,d,k in zip((x,h,z),p,n) if c is not None)/n[axis]
    return ordinate


def rear_valance(skin,skirt,heel,floor,facelift=False,type_s=False,*,outlet=None,is_grade=False,
                 lower_material='paint',landing=None):
    """Full-width lower valance, with a real exhaust relief on the right.

    The upper part of the sleeve passes through the arched opening. Its
    back joins both the reveal and the floor. No overlapping black discs.
    """
    def right(point):
        x,h,z = point
        return -x,h,z

    # Only this facet is pierced by the exhaust. Its opposite stays intact.
    for i,(a,b,c,d) in enumerate(zip(skirt,skirt[1:],heel,heel[1:])):
        skin.face(lower_material,a,b,d,c,full=i==1)
    corners = [landing] if landing else []
    skin.face('trim',floor,*corners,*reversed(heel),full=True)

    cx = -442 if type_s else -439 if facelift else -436
    end = -2150 if type_s else -2148 if facelift else -2142
    root = -2042
    if outlet:
        cx,end,root = outlet
    def ring(radius,z):
        return [(cx+radius*math.cos(k*math.pi/5),heel[0][1]+radius*math.sin(k*math.pi/5),z)
                for k in range(10)]

    # Return the cut to the undertray rather than tapering the pipe itself.
    # The S finisher has a smaller bore and a broad rolled lip (photo 028).
    if is_grade:
        # Honda Fact Book 2001.07 p. 07 specifies a 74 mm iS finisher.
        radius,bore,recess,clearance = 37,30,5,53
    elif type_s:
        radius,bore,recess,clearance = 45,30,6,74
    else:
        radius,bore,recess,clearance = 46,40.5,3,61
    throat = ring(bore,end+recess)
    outer,back = ring(radius,end),ring(radius,root)
    reveal = ring(clearance,root)[:6]
    plane_z = plane(skirt[1],skirt[2],heel[1],2)
    arch = [(x,h,plane_z(-x,h,None)) for x,h,z in reveal]
    skin.face(lower_material,right(skirt[1]),right(heel[1]),*arch,
              right(heel[2]),right(skirt[2]),full=True)
    for i,(a,b) in enumerate(zip(arch,arch[1:])):
        skin.face('trim',a,b,reveal[i+1],reveal[i],full=True)
        skin.face('trim',reveal[i],reveal[i+1],back[i+1],back[i],full=True)
    base = [*map(right,heel[:2]),arch[0],reveal[0],back[0],back[5],
            reveal[5],arch[5],*map(right,heel[2:])]
    skin.face('trim',floor,*base,*map(right,corners),full=True)
    skin.face('metal',*back[5:],back[0],full=True)
    for i,v in enumerate(outer):
        j=(i+1)%len(outer)
        skin.face('metal',v,outer[j],back[j],back[i],full=True)
        skin.face('metal',v,throat[i],throat[j],outer[j],full=True)
    skin.face('grille',*throat,full=True)


def inserts(skin,facelift,type_s,nose,tail,intake,bumper,aunz,is_grade):
    """The grille, ducts and rear moulding follow each fold of the shell."""
    def badge(end,outline,offset):
        skin.face('chrome' if type_s or is_grade else 'red',*((x,h,end.point(0,0,h)[2]+offset) for x,h in outline),full=True)
    if facelift:
        nose.insert(skin,'grille',[(0,657),(327,660),(269,620),(173,579),(76,557),(0,553)])
        intake.insert(skin,'grille',[(0,293),(345,293),(393,414),(0,410)])
        intake.insert(skin,'grille',[(438,298),(696,306),(669,355),(625,394),(592,411),(478,411)])
        # Only the centre of the original 46 mm moulding is dark. Taper
        # its ends into the lip, leaving the painted shoulder visible.
        bumper.insert(skin,'accent',[(0,410),(734,410),(720,423),(690,432),(0,432)])
        badge(nose,[(-39,638),(39,638),(34,577),(-34,577)],6)
        front,base,back = 2200,309,465
    else:
        nose.insert(skin,'grille',[(0,645),(251,652),(209,620),(132,598),(0,582)])
        if is_grade:
            # Standard lower apron in 078 and photo 008. The outboard
            # opening is narrower than the 2001 Type R cooling duct.
            intake.insert(skin,'grille',[(0,288),(333,288),(352,334),(362,390),(0,390)])
            intake.insert(skin,'grille',[(478,294),(507,292),(559,304),(595,326),
                                         (605,350),(601,370),(572,381),(510,390),(493,386),(482,342)])
        else:
            intake.insert(skin,'grille',[(0,289),(327,291),(348,319),(363,360),(367,402),(0,403)])
            intake.insert(skin,'grille',[(485,303),(513,300),(556,310),(590,331),
                                         (605,352),(604,374),(586,390),(554,398),(503,400),(487,384),(480,337)])
        badge(nose,[(-39,638),(39,638),(34,586),(-34,586)],6)
        front,base,back = 2210,322,444
    badge(tail,[(-36,844),(-31,793),(31,793),(36,844)],-4)
    # The local plates are wider and shallower. Keep both bumper rails fixed.
    w,r,h = (182,182,130) if aunz else (156,161,162)
    base += (162-h)/2
    back += (162-h)/2
    skin.face('accent',(-w,base,front),(w,base,front),(w,base+h,front),(-w,base+h,front),full=True)
    bumper.insert(skin,'accent',[(0,back),(r,back),(r,back+h),(0,back+h)],inset=3)


def low_spoiler(skin,deck,lip):
    """Type S lip from Honda 051–053. Fit a solid removable part to the
    unbroken hatch, with a 0.45 mm bedding gap to avoid coincident faces.
    Values are local to the common shell before the 10 mm ride-height offset.
    """
    last=None
    for x,front,rear,top in [(0,-2008,-2082,1029),(210,-2003,-2079,1030),
                             (400,-1985,-2066,1029),(575,-1935,-2030,1023),
                             (620,-1918,-1986,1011)]:
        p,q = next((p,q) for p,q in zip(lip,lip[1:]) if x<=q[0])
        edge = p[2]+(x-p[0])*(q[2]-p[2])/(q[0]-p[0])
        seat = max(edge+4,rear+16)
        a,b = deck(x,None,front)+.45,deck(x,None,seat)+.45
        section = [(x,a,front),(x,top-4,front+.61*(rear-front)),(x,top,rear),
                   (x,max(top-19,b+2),rear+5),(x,b,seat)]
        if last:
            for i,v in enumerate(section):
                j=(i+1)%len(section)
                skin.face('wing',last[i],last[j],section[j])
                skin.face('wing',last[i],section[j],v)
        last=section
    skin.face('wing',*last)


def high_spoiler(skin,deck,rm,r2,D,back):
    paint = skin.paint
    # Wing uprights start inside the actual lid panel. Their four-edge cutouts
    # are also the exact perimeters capped when a player removes the wing.
    def wing_corner(leading,outside,h):
        z = -1855-.79*(h-1221) if leading else -2010-.34*(h-1245)
        x = 592-.28*(h-1221) if outside else 536-.168*(h-1221)
        return x,h,z

    def support(leading,outside):
        def gap(h):
            x,_,z = wing_corner(leading,outside,h)
            return h-deck(x,None,z)
        return wing_corner(leading,outside,solve(gap,1000))

    foot = [support(True,False),support(True,True),support(False,True),support(False,False)]
    paint(rm,r2,foot[3],foot[0],*reversed(back))
    paint(r2,foot[3],foot[2])
    paint(r2,foot[2],foot[1],D)
    paint(D,foot[1],foot[0],back[-1])
    waist = [wing_corner(True,False,1190),wing_corner(False,False,1200)]
    blade = [wing_corner(True,False,1221),wing_corner(True,True,1221),
             wing_corner(False,True,1235),wing_corner(False,False,1235)]
    paint(foot[0],foot[1],blade[1],blade[0],waist[0])
    paint(foot[3],foot[2],blade[2],blade[3],waist[1])
    paint(foot[1],foot[2],blade[2],blade[1])
    paint(foot[0],foot[3],waist[1],waist[0])
    paint(*blade)
    spine = [waist[0],blade[0],blade[-1],waist[-1]]
    # A shallow sweep across the span, seen most clearly in the plan drawing.
    centre = [(0,1205,-1871),(0,1236,-1900),(0,1255,-2081),(0,1220,-2069)]
    for i,a in enumerate(spine):
        j = (i+1)%4
        paint(a,spine[j],centre[j])
        paint(a,centre[j],centre[i])


def glazed_roof(skin,brow,a2,a3,a4,peak_f,peak_r,forward):
    """Closed glass and seal in the existing roof planes. Honda AU 06YM p. 3.

    Split the aperture at each change of slope. The same boundary vertices
    belong to the paint, seal and glazing, with no solid roof under the pane.
    """
    centre = plane(peak_f,peak_r,a3,1)
    def edge(inset):
        result = []
        for x,z in [(0,103-inset),(352-inset,83-inset),(405-inset,40-inset),
                    (405-inset,-146),(405-inset,-350+inset),
                    (358-inset,-390+inset),(0,-402+inset)]:
            height = forward if z>=-146 else centre
            result.append((x,height(x,None,z),z))
        return result

    outside,inside = edge(0),edge(10)
    face = skin.face
    face('roof',*brow,outside[1],outside[0])
    face('roof',brow[-1],a2,a3,outside[3],outside[2],outside[1])
    face('roof',a3,a4,outside[5],outside[4],outside[3])
    face('roof',a4,peak_r,outside[6],outside[5])
    for a,b,c,d in zip(outside,outside[1:],inside,inside[1:]):
        face('trim',a,b,d,c)
    face('glass',peak_f,*inside[:4])
    face('glass',peak_f,*inside[3:])


def body(drawing):
    is_grade = drawing.id=='dc5is'
    type_s = getattr(drawing,'type_s',False)
    facelift = type_s or drawing.id=='dc5fl'
    aunz = getattr(drawing,'market','JDM')=='AU/NZ'
    skin = Skin()
    paint, face, fan = skin.paint, skin.face, skin.fan

    # The two major door facets meet along the rib above the wheel arches.
    # The front wing carries the maximum body width. Both ends then turn in.
    def crease(z):
        return 777-.034*z

    if facelift:
        nose = End(1,650, [(0,2053),(345,2026),(619,1924),(776,1690)], [-.94,-.94,-1.11])
        tail = End(-1,810, [(0,2075),(210,2075),(666,2014),(748,1804)], [-.07,-.07,.39])
    else:
        nose = End(1,650, [(0,2056),(345,2006.3),(597,1929.25),(780,1679)], [-.91,-.91,-1.06])
        tail = End(-1,810, [(0,2066),(210,2066),(662,2000),(758,1796)], [-.08,-.08,.24])

    fz = solve(lambda z: nose.point(2,862.5,crease(z))[2]-z)
    F = (862.5,crease(fz),fz)

    def flank(z,h):
        return 862.5+.005*(z-fz)+.043*(h-crease(z))

    def front_side(z,h):
        return flank(z,h)-(.144 if is_grade else .12 if facelift else .118)*(z-F[2])

    def rear_side(z,h):
        return flank(z,h)+(.157 if facelift else .102)*(z-K[2])

    def belt(z):
        h = 934-.048*z
        return flank(z,crease(z))-.602*(h-crease(z)),h,z

    def pillar(z,h):
        x,y,_ = belt(z)
        return x-.505*(h-y),h,z

    A,D = belt(896),belt(-1535)
    K = (flank(-1515,crease(-1515)),crease(-1515),-1515)
    # The centre of the hatch is almost level across its width. Give the
    # glass and trailing edge the same three planar sections, so neither
    # has a crease at the mirror seam. Heights exclude the Type S lift.
    if facelift:
        lip,glass,drop = (1006,1029,9) if type_s else (1019,1038,14)
        rear_base = (-1828,-1753,-1656)
    else:
        lip,glass,drop = 1006,1033,19
        rear_base = (-1848,-1789,-1702) if is_grade else (-1851,-1789,-1680)
    r0,r1 = tail.point(0,0,lip),tail.joint(1,lip)
    flat,_,lip_z = r1
    rise = (glass-lip)/(rear_base[0]-lip_z)
    deck_side = plane((400,lip-drop,lip_z),(400,glass-drop,rear_base[0]),D,1)

    def deck(x,h,z):
        if x>=400:
            return deck_side(x,h,z)
        return lip+rise*(z-lip_z)-drop*max(0,x-flat)/(400-flat)

    def hatch(x,z):
        return x,deck(x,None,z),z

    def deck_edge(at):
        def gap(h):
            x,_,z = at(h)
            return h-deck(x,None,z)
        return at(solve(gap,1000))

    rm = deck_edge(lambda h:tail.point(1,400,h))
    r2 = deck_edge(lambda h:tail.joint(2,h))
    quarter = plane(K,D,r2,1)
    def corner_gap(h):
        x,_,z = tail.corner(rear_side,h)
        return h-quarter(x,None,z)

    R = tail.corner(rear_side,solve(corner_gap,870))
    if facelift:
        nose_low = [nose.point(0,0,497.75),nose.joint(1,545),nose.point(1,445,534.5),nose.point(1,570,547),
                    nose.joint(2,580),nose.corner(front_side,592)]
        nose_high = [nose.point(0,0,661),nose.joint(1,667),nose.joint(2,770),F]
        # Retain the entire 2004 bumper, including its upper shoulder.
        shoulder_top = [(0,719,-2094.37),tail.joint(1,719.55),tail.point(1,587,711.8),tail.joint(2,704),
                        tail.point(2,712.7,730),tail.point(2,813,712.7),tail.corner(rear_side,696.9)]
        bumper_tip = (0,664,-2185)
        slope = plane(shoulder_top[0],shoulder_top[1],bumper_tip,2)
        h = solve(lambda h:slope(0,h,None)-tail.point(0,0,h)[2],725)
        tail_low = [tail.point(0,0,h),*shoulder_top[1:]]
        paint(shoulder_top[0],shoulder_top[1],tail_low[0])
    else:
        nose_low = [nose.point(0,0,528.48),nose.joint(1,510.42),nose.point(1,440,502.88),nose.point(1,545,519.54),
                    nose.joint(2,534.65),nose.corner(front_side,558.2)]
        nose_high = [nose.point(0,0,654),nose.joint(1,659),nose.joint(2,750),F]

        # The 2001 shoulder meets the two arches just under the 743 mm
        # lens line. The narrow folds at the outer lens fan out in plan.
        seam = 740
        tail_low = [tail.point(0,0,seam),tail.joint(1,seam),tail.joint(2,seam),
                    tail.point(2,652.8,742.5),tail.point(2,655.9,745),tail.point(2,779,738),
                    tail.corner(rear_side,706)]
    if is_grade:
        # The iS bumper rounds back earlier at the centre and turns in
        # under the lights. Keep the same lens surfaces and the two scallops.
        nose_low = [nose.point(0,0,546),nose.joint(1,518.05),nose.point(1,440,516.49),nose.point(1,545,526.84),
                    nose.joint(2,536.82),nose.corner(front_side,546.33)]
    tail_high = [r0,r1,r2,R]
    ridge = nose.point(2,686,780)
    cowl_edge = (706,plane(A,F,ridge,1)(706,None,972),972)

    def lamps(tag,low,high,joint,lo,hi,outer_lo,outer_hi,brow=(),cut=False):
        # Replace the paint in both planes. The lens and the metal continue
        # through exactly the same fold, including their common boundary.
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],lo[0],hi[0],high[1])
        face(tag,*lo,*reversed(hi))
        face(tag,*outer_lo,*reversed(outer_hi))
        corner = len(low)-(2 if tag=='tail' else 1)
        if not cut:
            paint(*low[1:joint+1],*reversed(lo))
        paint(*low[joint:corner+1],*reversed(outer_lo))
        crown = (rm,) if tag=='tail' else ()
        paint(high[1],*hi,high[2],*crown)
        paint(high[2],*outer_hi,high[3],*brow)
        paint(*low[corner:],high[3],outer_hi[-1],outer_lo[-1])

    f0,f1,f2,_ = nose_high
    if type_s:
        # Trace 050–052 separately. The covers on the S sit a little lower
        # relative to the hatch and the front fender than those in 054–056.
        a,b = nose.joint(2,586),nose.joint(2,750)
        lamps('head',nose_low,nose_high,4,
              [nose.point(1,374,577),nose.point(1,382,570),nose.point(1,510,571),a],
              [nose.point(1,405,630),nose.point(1,445,672),nose.point(1,490,700),
               nose.point(1,545,730),nose.point(1,588,740),b],
              [a,nose.point(2,775,605)],
              [b,nose.point(2,651,758),nose.point(2,688,760),nose.point(2,729,750),
               nose.point(2,756,710),nose.point(2,769,670)],[ridge])

        a,b = tail.joint(2,731),tail.joint(2,871)
        lamps('tail',tail_low,tail_high,3,
              [tail.point(1,244,742),tail.point(1,252,732),a],
              [tail.point(1,294,811),tail.point(1,336,843),tail.point(1,370,861),tail.point(1,436,868),b],
              [a,tail.point(2,755,736)],[b,tail.point(2,721,867),tail.point(2,735,859)])
    elif facelift:
        a,b = nose.joint(2,590),nose.joint(2,754)
        lamps('head',nose_low,nose_high,4,
              [nose.point(1,374,582),nose.point(1,382,570),nose.point(1,510,581),a],
              [nose.point(1,396,631),nose.point(1,438,673),nose.point(1,479,702),
               nose.point(1,532,730),nose.point(1,586,750),b],
              [a,nose.point(2,777,605)],
              [b,nose.point(2,651,765),nose.point(2,698,768),nose.point(2,731,754),
               nose.point(2,756,720),nose.point(2,772,672)],[ridge])

        a,b = tail.joint(2,736),tail.joint(2,883)
        lamps('tail',tail_low,tail_high,3,
              [tail.point(1,244,747),tail.point(1,252,736),a],
              [tail.point(1,286,811),tail.point(1,321,843),tail.point(1,370,867),tail.point(1,436,875),b],
              [a,tail.point(2,759,736)],[b,tail.point(2,724,873),tail.point(2,738,859)])
    else:
        # Trace the actual cover, including the two rounded drops below
        # each lamp. Keep the internal reflectors out of the silhouette.
        a,b = nose.joint(2,595),nose.joint(2,746)
        lamps('head',nose_low,nose_high,4,
              [nose.point(1,394,606),nose.point(1,401,594),nose.point(1,421,594),
               nose.point(1,440,566),nose.point(1,467,551),nose.point(1,498,548),
               nose.point(1,528,557),nose.point(1,545,571),nose.point(1,556,593),a],
              [nose.point(1,408,638),nose.point(1,437,665),nose.point(1,508,706),
               nose.point(1,552,730),b],
              [a,nose.point(2,616,569),nose.point(2,641,557),nose.point(2,665,555),
               nose.point(2,695,563),nose.point(2,718,584),nose.point(2,731,613),nose.point(2,778,617)],
              [b,nose.point(2,655,756),nose.point(2,702,750),nose.point(2,735,733),
               nose.point(2,751,710),nose.point(2,766,666)],[ridge])

    # Bumpers have their own plan sweeps, independent of the more raked glass.
    # Chamfers roll in under the rear rub strip and out again at the front lip.
    def strip(top,bottom):
        for a,b,c,d in zip(top,top[1:],bottom,bottom[1:]):
            paint(a,b,d,c)

    def tapered(sign,h,contour,rake,flank):
        # Scale each horizontal section inwards about its centre. In plan the
        # last facet is nearly parallel to the rear quarter. Translate their
        # seam with the flank to prevent a folded or vanishing lower corner.
        edge = End(sign,h,contour,[0]*(len(contour)-1)).corner(flank,h)
        scale = (flank(edge[2]+sign*rake,h+1)-edge[0])/edge[0]
        slopes = [rake-x*scale*(d2-d)/(x2-x) for (x,d),(x2,d2) in zip(contour,contour[1:])]
        return End(sign,h,contour,slopes)

    def valance(row,flank,rake,h,cutout=False):
        sign = 1 if row[0][2]>0 else -1
        contour = [(p[0],sign*p[2]) for p in row]
        band = tapered(sign,row[0][1],contour,rake,flank)
        bottom = band.row(h,flank)
        if not cutout:
            strip(row,bottom)
        return bottom

    def shoulder_band(sign,top,xs,start,side,rake):
        # Intersect each crease with the common horizontal bumper rail. The
        # strip from the lamps to the bumper is made entirely of planar quads.
        row = [start]
        h = start[1]
        for i,(p,q) in enumerate(zip(top,top[1:])):
            height = plane(p,q,row[-1],2)
            if i<len(xs):
                x = xs[i]
                z = height(x,h,None)
            else:
                z = solve(lambda z:height(side(z,h),h,None)-z,1770*sign)
                x = side(z,h)
            row.append((x,h,z))
        band = tapered(sign,h,[(x,sign*z) for x,y,z in row],rake,side)
        return band,row

    if facelift:
        intake,shoulder = shoulder_band(1,nose_low,[302,465,580,714],(0,484,2200),front_side,.085)
    elif is_grade:
        intake,shoulder = shoulder_band(1,nose_low,[80,480.25,552.21,701.81],(0,499,2210),front_side,.05)
    else:
        intake,shoulder = shoulder_band(1,nose_low,[214,460.5,549,683.4],(0,492,2210),front_side,.075)

    strip(nose_low,shoulder)
    chin = intake.row(278,front_side)
    strip(shoulder,chin)
    # No Type R under-spoiler, side sill extensions or rear underskirt on iS.
    toe_h,sill_h = (191,145) if is_grade else (182,148)
    chin_fold = valance(chin,front_side,.68 if is_grade else .32,230 if is_grade else 220)
    toe = valance(chin_fold,front_side,.19 if is_grade else -.155,toe_h)
    if facelift:
        bumper,rim = shoulder_band(-1,shoulder_top,[316,577,676,734,762],bumper_tip,rear_side,.09)
        strip(shoulder_top,rim)
    else:
        # At the centre, pass through the turn at Y=678, Z=-2152 in 075/076.
        bumper,rim = shoulder_band(-1,tail_low,[194,615,680,722,751],(0,661,-2175),rear_side,.105)
        paint(tail_low[0],tail_low[1],rim[1],rim[0])
        strip(tail_low[4:],rim[4:])

        # Turn the slope up under the lenses. Both rounded drops replace
        # paint on this facet and remain visible even in profile.
        def bevel(x):
            return x,710,tail.point(1,x,seam)[2]-.96*(seam-710)
        join,edge = bevel(395),bevel(658)
        fan('paint',edge,*tail_low[2:5],*rim[4:1:-1])
        paint(join,edge,rim[2],rim[1])
        slope = plane(join,edge,tail_low[1],2)

        def scallop(arc):
            lens = [(x,h,slope(x,h,None)) for x,h in arc]
            face('tail',*lens)
            return lens

        inner = scallop([(381,seam),(396,725),(417,715),(440,712),(463,715),(484,725),(499,seam)])
        outer = scallop([(542,seam),(557,727),(578,717),(602,712),(624,715),(641,723),(649,seam)])
        paint(rim[1],tail_low[1],join)
        paint(join,tail_low[1],*inner,*outer,tail_low[2],edge)
        a,b = tail.joint(2,745),tail.joint(2,870)
        tip = [tail.point(1,238,744),tail.point(1,372,743),inner[0]]
        bridge = [inner[-1],tail.point(1,505,743),tail.point(1,537,743),outer[0]]
        lamps('tail',tail_low,tail_high,2,[*tip,*bridge,outer[-1],a],
              [tail.point(1,279,807),tail.point(1,318,844),tail.point(1,351,860),
               tail.point(1,402,868),b],[a,tail.point(2,675,749),tail.point(2,777,742)],
              [b,tail.point(2,729,865),tail.point(2,750,850),tail.point(2,765,820)],cut=True)
        paint(tail_low[1],*tip)
        paint(*bridge)
        paint(tail_low[2],outer[-1],a)
    break_line = bumper.row(399,rear_side)
    strip(rim,break_line)
    # 081 shows a high, tightly rolled bottom below the plate on iS.
    # Keep the return painted and carry the outlet into the undertray.
    skirt = valance(break_line,rear_side,.40 if is_grade else .195,292 if is_grade else 338)
    outlet_h = 236 if is_grade else 250 if type_s else 260
    heel = valance(skirt,rear_side,.56 if is_grade else .08,outlet_h,cutout=True)

    # The middle panel is planar all the way between the arches, and the
    # corners turn in along F and K. Keep the arch tops short and level.
    def arch(z,inner,span,fold,end):
        sign = 1 if z>0 else -1
        outer = front_side if z>0 else rear_side
        def point(d,h):
            t = z+sign*d
            return (outer if d>sign*(fold[2]-z) else flank)(t,h),h,t
        lip = [point(span,end),point(span,361),point(span-20,468),
               point(span-65,554),point((fold[2]-z)*sign,650 if z>0 else 627),
               point(147,680),point(54,703),point(-54,703),point(-151,677),
               point(-240,627),point(-304,552),point(-349,458),point(-365,356),
               point(-365,239),point(-365,186)]
        lip.append((lip[-1][0]+(-14 if is_grade else 15),sill_h,lip[-1][2]))
        a,b = (inner,end,lip[0][2]),(inner,sill_h,lip[-1][2])
        u,v = (inner,738,a[2]),(inner,738,b[2])
        fan('trim',u,a,*lip[:7],v)
        fan('trim',v,b,*lip[:5:-1])
        face('trim',a,b,v,u)
        return lip,[lip[0],a,b,lip[-1]]

    front,front_floor = arch(1285,428,369,F,toe_h)
    rear,rear_floor = arch(-1285,582,363,K,outlet_h)
    paint(F,nose_low[-1],shoulder[-1],chin[-1],chin_fold[-1],toe[-1],*front[:5])
    paint(F,K,*rear[4:15],*front[14:3:-1])
    paint(K,R,tail_low[-1],rim[-1],break_line[-1],skirt[-1],heel[-1],*rear[:5])
    paint(front[14],rear[14],rear[15],front[15])
    # The floor clears the tyre at both full lock and the lowest ride height.
    p,q,r,s = (0,toe_h,1654),(0,sill_h,920),(0,sill_h,-920),(0,outlet_h,-1648)
    face('trim',*toe,*front_floor[:2],p)
    face('trim',p,front_floor[1],front_floor[2],q)
    face('trim',q,*front_floor[2:],*rear_floor[3:1:-1],r)
    face('trim',r,rear_floor[2],rear_floor[1],s)
    face('trim',s,rear_floor[1],rear_floor[0],heel[-1])
    rear_valance(skin,skirt,heel,s,facelift,type_s,is_grade=is_grade,
                 outlet=(-439,-2107,-1984) if is_grade else None)

    paint(K,R,r2,D)
    mount = [belt(862),pillar(807,936),belt(807)]
    paint(K,F,A,mount[0],mount[2],D)
    # Read the centre and 400 mm sections on each edition's plan view.
    if facelift:
        front_base,front_top = (1139,1102),(270,229)
        rear_top = (-846,-835)
    else:
        front_base,front_top = (1132,1094),(275,238)
        rear_top = (-837,-823)
    if is_grade:
        front_base,front_top = (1124,1087),(261,222)
        rear_top = (-841,-828)
    cowl = [(0,946,front_base[0]),(400,939,front_base[1]),cowl_edge]

    def roof_edge(z,panel):
        h = solve(lambda h:panel(pillar(z,h)[0],None,z)-h,1310)
        return pillar(z,h)

    # The roof peaks just behind the door midpoint. Intersect the side frame
    # with each roof plane so the rail and the pillars join without a step.
    peak_f,peak_r = (0,1385,-146),(0,1381,-462)
    a3 = pillar(-146,1354)
    a4 = roof_edge(-462,plane(peak_f,peak_r,a3,1))
    screen_top,glass_top = (0,1335,front_top[0]),(0,1331,rear_top[0])
    forward = plane(peak_f,a3,screen_top,1)
    aft = plane(peak_r,a4,glass_top,1)
    a2,a5 = roof_edge(184,forward),roof_edge(-774,aft)
    rail = [A,a2,a3,a4,a5,D]
    brow = [screen_top,(400,forward(400,None,front_top[1]),front_top[1]),(550,forward(550,None,195),195)]
    lintel = [glass_top,(400,aft(400,None,rear_top[1]),rear_top[1]),(518,aft(518,None,-800),-800)]
    back = [hatch(0,rear_base[0]),hatch(flat,rear_base[0]),hatch(400,rear_base[1]),
            hatch(543,rear_base[2]),hatch(585,-1555)]

    peak = (0,836,1688)
    h1 = plane(f0,f1,peak,1)
    h2 = plane(cowl[0],cowl[1],peak,1)
    z = solve(lambda z:h1(459,None,z)-h2(459,None,z),1620)
    bend = (459,h1(459,None,z),z)
    paint(f0,f1,bend,peak)
    paint(peak,bend,cowl[1],cowl[0])
    fan('paint',bend,f1,f2,ridge,cowl[2],cowl[1])
    paint(A,F,ridge,cowl[2])

    paint(r0,r1,back[1],back[0])
    paint(r1,rm,back[2],back[1])
    if type_s or is_grade:
        paint(rm,r2,D,*reversed(back[2:]))
        if type_s:
            low_spoiler(skin,deck,[r0,r1,rm,r2])
    else:
        high_spoiler(skin,deck,rm,r2,D,back[2:])

    # Continuous glass, with only the perimeter frame and the C-pillar painted.
    w = [pillar(z,h) for z,h in [
        (795,899),(766,934),(590,1049),(300,1203),(115,1272),(-90,1300),
        (-295,1307),(-489,1295),(-688,1259),(-914,1190),(-1070,1127),
        (-1114,1091),(-1068,1063),(-914,1015),(-705,986),(-302,958),(315,921)]]
    # Triangular mirror pad occupies a real opening in the A-pillar.
    face('frame',A,mount[0],mount[1],a2)
    face('frame',a2,mount[1],mount[2],w[1],*w[2:6],a3)
    face('frame',mount[2],w[0],w[1])
    face('frame',a3,a4,a5,*w[9:4:-1])
    face('frame',a5,D,*w[13:8:-1])
    face('frame',D,mount[2],w[0],*w[:12:-1])
    fan('frame',cowl[-1],A,a2,brow[-1])
    fan('frame',back[-1],D,a5,lintel[-1])
    def crown(z,h):
        return pillar(z,h)[0]+15,h,z
    p,t = crown(129,1096),crown(-540,1136)
    fan('glass',p,t,*w[6::-1],*w[:14:-1],t)
    fan('glass',t,*w[6:16])
    fan('glass',(0,1137,719),*cowl,*reversed(brow))
    fan('glass',(0,1186,-1353),*back,*reversed(lintel))
    if aunz and type_s:
        glazed_roof(skin,brow,a2,a3,a4,peak_f,peak_r,forward)
    else:
        face('roof',peak_f,*brow,a2,a3)
        face('roof',peak_f,a3,a4,peak_r)
    face('roof',peak_r,*lintel,a5,a4)

    # Body-colour mirror and a separate dark stalk connected to the jamb.
    mirror = [(x,h,510-.34*(x-812)) for x,h in
              [(812,937),(937,948),(975,964),(984,991),(977,1040),
               (949,1060),(849,1060),(826,1047)]]
    cap = (905,1009,637)
    face('mirror',*mirror)
    fan('housing',cap,*mirror)
    paint_mount = [cap,mirror[-1],mirror[0]]
    for i,v in enumerate(paint_mount):
        j = (i+1)%3
        face('trim',v,paint_mount[j],mount[j])
        face('trim',v,mount[j],mount[i])

    inserts(skin,facelift,type_s,nose,tail,intake,bumper,aunz,is_grade)

    # Wheel centres follow the tyres at assembly. Move the shell together
    # with the collision and lamp datums to the specified overall height.
    lift = getattr(drawing,'lift',15 if is_grade else 10 if type_s else 0)
    if lift:
        skin.vertices = {(x,h+lift,z):i for (x,h,z),i in skin.vertices.items()}
    def mounted(point):
        x,h,z = point
        return list(map(metres,(x,h+lift,z)))

    # The collision envelope and projected cabin polygons use the very same
    # stations as the model. Only the frame's outer edge enters the side area.
    def metres(v):
        return round(v/1000,6)

    def outline(points):
        return [[metres(z),metres(h+lift)] for x,h,z in points]

    perimeter = [A,cowl[-1],brow[-1],*rail[1:-1],lintel[-1],back[-1],D,*reversed(mount)]
    def station(p):
        x,h,z = p
        return list(map(metres,(z,x,h+lift)))

    shape = dict(
        body=[station(p) for p in [rim[0],rim[2],rim[-1],K,F,shoulder[-1],shoulder[3],shoulder[0]]],
        cabin=[list(map(metres,row)) for row in [(A[1]+lift,A[0],D[2],A[2],D[0],D[1]+lift),
               (peak_f[1]+lift,a3[0],a4[2],a3[2],a4[0],a4[1]+lift)]],
        windscreen=list(map(metres,[cowl[0][1]+lift,cowl[-1][0],cowl[0][2],peak_f[1]+lift,brow[-1][0],screen_top[2]])),
        roofline=outline(perimeter),sideGlass=outline(w),
        headCenter=mounted(nose.point(2,660,669)),
        frontIndicator=mounted(nose.point(2,730,650)),
        rearIndicator=mounted(tail.point(2,712,810)))
    return skin,shape


def blender_mesh(drawing,skin):
    colors = dict(paint='fbf5df',frame='fbf5df',roof='fbf5df',glass='34495b',trim='212832',
                  head='ffffff',tail='e32032',mirror='667785',housing='fbf5df',
                  grille='0b1016',accent='212832',red='ce2333',metal='939ea5')
    type_s = getattr(drawing,'type_s',False)
    if hasattr(drawing,'paint'):
        paint = drawing.paint
        colors.update(paint=paint,frame=paint,roof=paint,housing=paint,chrome='edf1f5',wing=paint)
    if 'chrome' in skin.groups:
        colors['chrome'] = 'edf1f5'
    if 'fog' in skin.groups:
        colors['fog'] = colors['head']
    mesh = bpy.data.meshes.new(drawing.code+' body')
    mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in skin.vertices],[],skin.faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,skin.groups,strict=True):
        if group!='glass' and len(poly.vertices)>3:
            points = [mesh.vertices[i].co for i in poly.vertices]
            assert max(abs((p-points[0]).dot(poly.normal)) for p in points)<.00001, (group,points)
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'

    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def surface(f):
        # The rear exhaust and its bore share the bumper's edges.
        return kind(f) not in ('accent','grille','red','chrome') or (
            kind(f)=='grille' and f.calc_center_median().y>0)
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
    bm.normal_update()
    # Fuse only truly planar centre pairs. Preserve every change in slope.
    joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts)
             and len(e.link_faces)==2 and kind(e.link_faces[0])==kind(e.link_faces[1])
             and e.calc_face_angle()<1e-4]
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    unused = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2
              and sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    bmesh.ops.dissolve_verts(bm,verts=unused)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    triangles = {}
    for f in bm.faces:
        group = kind(f)
        if not surface(f):
            centre = f.calc_center_median()
            # Door pull insets face sideways. All other decals face an end.
            axis = 0 if group=='accent' and abs(centre.y)<1.4 else 1
            if f.normal[axis]*centre[axis]<0:
                f.normal_flip()
        tri = [game(v) for v in f.verts]
        triangles.setdefault(group,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate face',group,tri)
        if group in ('head','fog','tail','mirror'):
            assert f.normal.y*(-1 if group in ('head','fog') else 1)>0, ('inverted',group,tri)
        if group=='metal' and abs(f.normal.y)<.01:
            centre = f.calc_center_median()
            x,h = getattr(drawing,'outlet',(-.442 if type_s else -.439 if drawing.id=='dc5fl' else -.436,.26))
            if hasattr(drawing,'outlets'):
                x,h = min(drawing.outlets,key=lambda p:abs(p[0]-centre.x))
            assert (centre.x-x)*f.normal.x+(centre.z-h)*f.normal.z>0, ('inverted outlet',tri)
        if group=='roof':
            assert f.normal.z>.75, ('folded roof',tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])

    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        assert not set(f.verts).isdisjoint(g.verts), ('intersection',kind(f),kind(g),
            [game(v) for v in f.verts],[game(v) for v in g.verts])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    bounds = [(min(v.co[i] for v in mesh.vertices),max(v.co[i] for v in mesh.vertices)) for i in range(3)]
    heights = (.158,1.395) if type_s else (.148,1.385)
    envelope = getattr(drawing,'envelope',[(-.984,.984),(-drawing.nose/1000,(4385-drawing.nose)/1000),heights])
    for (lo,hi),(target_min,target_max) in zip(bounds,envelope):
        assert max(abs(lo-target_min),abs(hi-target_max))<1e-6, ('envelope',bounds)
    assert max(abs(x) for tri in triangles['paint'] for x,h,z in tri)==getattr(drawing,'half_width',862.5)
    return mesh,triangles


def save_blend(drawing,mesh,scene,refs,out):
    type_s = getattr(drawing,'type_s',False)
    label = 'Integra • ' if type_s or drawing.id=='dc5is' else 'Integra Type R • '
    obj = bpy.data.objects.new(label+drawing.code+' • '+getattr(drawing,'market','JDM'),mesh)
    scene.collection.objects.link(obj)
    obj['wheelbase_mm'] = getattr(drawing,'wheelbase',2570)
    obj['axle_track_mm'] = getattr(drawing,'tracks',1490)
    obj['triangles'] = len(mesh.polygons)
    obj['reference'] = drawing.drawings
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.74)
            view.region_3d.view_distance = 5.7
            view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for photo in refs.objects:
        photo.data.filepath = '//../'+photo.name+'.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/drawing.blend))


def write_export(drawing,folder,out,triangles,shape):
    # Keep each triangle's winding and material. Convert Blender (X,Y,Z)
    # to local (X,Z,-Y). The runtime only averages normals inside each pane.
    (out/(drawing.id+'-mesh.json')).write_text(json.dumps(triangles,separators=(',',':'))+'\n')
    def array(values,stride):
        def number(v):
            return str(int(v)) if int(v)==v else str(v)
        rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'

    coords,groups = {},{}
    for group,tris in triangles.items():
        groups[group] = [coords.setdefault(tuple(p),len(coords)) for tri in tris for p in tri]
    lines = [f'// {drawing.title}。由 reference/blueprints/{folder.name}/docs/model.py 导出。\n'
             f"// 单位 mm，车头朝 +Z，前后轮心位于 ±{getattr(drawing,'wheelbase',2570)//2}。玻璃按共用顶点计算法线。\n"
             'export const '+drawing.id+'Mesh={\n  xyz:'+array([v for p in coords for v in p],15)]

    for group,indices in groups.items():
        lines.append('  '+group+':'+array(indices,24))
    module = ',\n'.join(lines)+'\n};\n'

    module += 'export const '+drawing.id+'Shape={\n  mesh:'+drawing.id+'Mesh,\n'
    module += ',\n'.join('  '+key+':'+json.dumps(value,separators=(',',':')) for key,value in shape.items())
    module += '\n};\n'
    (out/(drawing.id+'-mesh.mjs')).write_text(module)


def build(drawing,folder,out):
    out.mkdir(parents=True,exist_ok=True)
    scene,refs = scene_for(drawing,folder)
    skin,shape = body(drawing)
    mesh,triangles = blender_mesh(drawing,skin)
    save_blend(drawing,mesh,scene,refs,out)
    write_export(drawing,folder,out,triangles,shape)
