"""Honda Civic Type R (6BA-FL5, Japan, September 2022).

Build a closed, mirrored body in Blender. Control points use the game's
millimetres: X across, Y up, Z forward, with the axles at +/-1367.5.
Run through tools/blender-bg.py with -- <separate output directory>.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parent))
from blender_shell import End, Skin, plane_height, scene_for, solve


class FL5:
    code = "FL5"
    views = "Honda 2022 p.46 • Dimensions FL5 rear"
    images = dict(front=(343.5, 450.5, 561/1.890), rear=(417, 563, 700/1.890),
                  side=(736, 460.5, 814/2.735), top=(22+1366*2307.5/4595, 335, 1366/4.595))


def strip(skin, group, a, b):
    """Match two corresponding profiles, keeping the diagonals mirrored."""
    for p, q, r, s in zip(a[:-1], a[1:], b[:-1], b[1:], strict=True):
        skin.face(group, p, q, s)
        skin.face(group, p, s, r)


def lamps(skin, tag, low, high, lower, upper):
    # Each lens *replaces* metal and shares the exact outer edges with it.
    # The three facets have different sweep angles in plan view.
    skin.paint(low[0], low[1], high[1], high[0])
    skin.paint(low[1], lower[0][0], upper[0][0], high[1])
    for i, (a, b) in enumerate(zip(lower, upper), 1):
        skin.face(tag, *a, *reversed(b))
        skin.paint(low[i], *a, low[i+1])
        skin.paint(high[i], *b, high[i+1])
    skin.paint(low[-1], high[-1], upper[-1][-1], lower[-1][-1])


# The leading fender reaches the bumper corner (891,521,1870.04)
# and the upper arch station (931.3,705,1522.5) on the same plane.
def front_fender(h,z):
    return 891+.08*(521-h)+.15831*(1870.04-z),h,z


def fascia(skin, front):
    """Upper panels, projecting bumper, splitter and rising rear diffuser."""
    if front:
        # Honda 044: continue the outer facet of the lens housing into the
        # front fender. The visible seam crosses one plane of bodywork.
        turn = [(front_fender(670,z)[0],z) for z in (1860,1660)]
        end = End(1, 670, [(0,2253),(370,2182),(645,2047),*turn],
                  [-.025,-.19,-.19,-.08/.15831])
        # Honda 043/044: turn into the bonnet at the upper edge of the
        # lens. Leave only the narrow painted return outside the glass.
        lo, hi, edge = (517,521), (686,686,723,746,779), front_fender(779,1574)[0]
        a, b = end.joint(2,606), end.joint(2,720)
        c, d = end.joint(3,628), end.joint(3,743)
        point, tip = end.point, front_fender(720,1668)
        lower = [[point(1,422,626),point(1,459,581),a], [a,c], [c,front_fender(639,1800),tip]]
        upper = [[point(1,441,663),point(1,490,699),b], [b,d], [d,front_fender(755,1733),tip]]
        # The bumper corner is well forward of the swept-back lens tip.
        rim = End(1, 497, [(0,2307.5),(495,2274),(645,2168),(810,2025),(891,1868)], [.085]*4)
        bottom = (218,218,222,230,224)
        base = [(0,178,2305),(495,178,2274),(645,178,2168),(810,178,2025),(891,178,1868)]
    else:
        # Honda 042/046/047: the lens rounds off at the shoulder. The lower
        # edge turns up at the bumper seam, well before the tip. Raking
        # the outer panel keeps the end almost vertical from behind while
        # letting it taper towards the rear wheel in side view.
        end = End(-1, 867, [(0,2180),(376,2170),(659,2114),(737,2055.929),(837,1680)],
                  [-.04,-.04,-.04,-.90])
        lo, hi, edge = (770,778), (990,989,979,951,894), 844
        a, b = end.joint(2,798), end.joint(2,954)
        c, d = end.joint(3,794), end.joint(3,940)
        point, tip = end.point, end.point(3,837,884)
        lower = [[point(1,414,854),a], [a,c], [c,point(3,814,800),point(3,835,875),tip]]
        upper = [[point(1,442,961),b], [b,d], [d,point(3,833,891),tip]]
        rim = End(-1, 574, [(0,2287.5),(376,2278),(659,2227),(807,2101),(881,1846)], [.085]*4)
        bottom = (410,410,270,249,225)
        base = [(0,198,-2195),(376,198,-2185.5),(659,198,-2162),(807,198,-2002),(881,198,-1826)]

    def row(surface, heights, width):
        return [surface.point(0,0,heights[0]), *[surface.joint(i,heights[i]) for i in (1,2,3)],
                surface.point(3,width,heights[4])]

    # Intersect both raked profiles with a common return. Every broad
    # bumper panel below the lamps stays planar, including its diagonal.
    # The last two rear stations carry the shoulder from the lower lamp
    # corner to the wheel opening. Match the normals on either side of
    # each panel diagonal, including the vertical return below the crease.
    heights = [497,499,510,534,521] if front else [574,574,574,586,570.748]
    mid = row(rim,heights,base[-1][0])
    low = [end.point(0,0,lo[0])]
    for i in range(3):
        start = np.array(mid[i])
        normal = np.cross(mid[i+1]-start,low[-1]-start)
        def error(h):
            return normal.dot(end.joint(i+1,h)-start)
        low.append(end.joint(i+1,solve(error,low[-1][1])))
    # At the front the ledge tapers to a point at the outer corner.
    low.append(mid[-1] if front else end.point(3,820.104,lo[1]))
    high = row(end,hi,edge)
    lamps(skin,'head' if front else 'tail',low,high,lower,upper)
    foot = row(rim,bottom,base[-1][0])
    strip(skin,'paint',low,mid)
    if front:
        strip(skin,'paint',mid,foot)
        strip(skin,'trim',foot,base)
        end.insert(skin,'grille',[(0,668),(336,675),(490,699),(441,663),(422,626),
                                  (459,581),(310,549),(0,529)],1.5)
        skin.face('red',(-54,659,2255.275),(54,659,2255.275),
                  (48,567,2257.575),(-48,567,2257.575),full=True)
        # Carry the bottom of the main intake into the side air curtain.
        # A single contour avoids a split in the black surround at the turn.
        rim.insert(skin,'grille',[(0,480),(418,480),(495,449),(621,270),
                                  (810,282),(843,279),(849,292),(818,503),
                                  (820,520),(825,526),(832,510),(875,278),
                                  (872,261),(855,246),(830,236),(645,230),(0,230)],1.25)
    else:
        # Carry the level diffuser lip beyond the outer fin before the
        # shoulder rolls down. Both colours share the same cut in the shell.
        edge = [foot[1],rim.point(1,485,410),rim.point(1,515,402),
                rim.point(1,532,390),rim.point(1,630,278),foot[2]]
        strip(skin,'paint',mid[:2],foot[:2])
        skin.paint(mid[1],mid[2],*reversed(edge))
        skin.fan('trim',base[1],*edge,base[2])
        # The sill below the opening turns forward with the bumper skin.
        foot[3] = (807,249,-2021)
        strip(skin,'trim',foot[2:],base[2:])
        end.insert(skin,'grille',[(0,960),(430,960),(420,934),(0,934)],3)
        skin.face('red',(-48,899,-2184),(48,899,-2184),(42,827,-2186.88),(-42,827,-2186.88),full=True)
        bumper_vent(skin,mid[2:],foot[2:])
        # Rear plate on the sloping centre of the tailgate below the lamps.
        def plate(x,h):
            def depth(p,q):
                return p[2]+(q[2]-p[2])*(h-p[1])/(q[1]-p[1])
            return x,h,depth(mid[0],low[0])-9.5*x/376-4
        skin.face('accent',plate(0,607),plate(166,607),plate(166,758),plate(0,758))
        base = exhaust(skin,base,foot)
    return high, low[-1], mid[-1], foot[-1], base


def bumper_vent(skin,upper,lower):
    """Recess the tall reflector surround where the bumper rolls forward."""
    a,b,c = upper
    d,e,f = lower
    lip = [(785.5,580,-2119.1),(806,579,-2101.9),(812,554,-2074),(827,368,-1993),
           (823,344,-1996.5),(797.5,344,-2024.3),(785.5,370,-2039),(772,551,-2117.7)]
    p,q,r,s,t,u,v,w = lip
    skin.fan('paint',b,a,p,q,c)
    skin.fan('paint',c,q,r,s,f)
    skin.paint(f,s,t)
    skin.fan('paint',e,f,t,u,d)
    skin.fan('paint',d,u,v,w,a)
    skin.paint(a,w,p)
    # Keep the eight corners at the mouth. Opposite bevels converge on
    # the four corners of a smaller inset rectangle at the back.
    inner = []
    for i in (1,3,5,7):
        x,h,z = (np.array(lip[i])+lip[(i+1)%8])/2
        inner.append((x-9,h,z+6))
    for i,p in enumerate(inner):
        a,b,c = lip[2*i:2*i+2]+[lip[(2*i+2)%8]]
        skin.fan('vent',p,inner[i-1],a,b,c)
    skin.fan('vent',inner[0],*inner[1:])


def exhaust(skin,base,foot):
    """Continuous diffuser pocket with three axial, hollow exhaust tips."""
    z0 = base[0][2]
    def depth(x,y):
        return z0+(foot[0][2]-z0)*(y-198)/(foot[0][1]-198)+9.5*x/376

    # Cut back the central part of the floor. The pocket shares its roof,
    # flanks and back plate with the diffuser and is open underneath.
    back = -2110
    width = 205
    roof = 355
    def surround(x,y):
        return (x,y,depth(x,y))
    def mount(x,y):
        return (x,y,back)
    corner = surround(width,198)
    shoulder = surround(width,roof)
    crown = surround(0,roof)
    skin.face('trim',foot[0],foot[1],base[1],corner,shoulder,crown)
    skin.face('trim',corner,shoulder,mount(width,roof),mount(width,198))
    skin.face('trim',crown,shoulder,mount(width,roof),mount(0,roof))
    floor = [mount(0,198),mount(width,198),corner,*base[1:]]

    # Honda 012 and 067. Centre-to-side outer diameter ratio about 1.28.
    # Weld the barrels into the back plate. A turned-in lip narrows into
    # a dark bore, with the blind end well behind the visible rim.
    def outlet(x,radius,inner,z):
        def ring(r,t):
            return [(x+r*math.sin(i*math.pi/6),257+r*math.cos(i*math.pi/6),t)
                    for i in range(13 if x else 7)]
        root = ring(radius,back)
        mouth = ring(radius,z)
        lip = ring(radius-3,z)
        throat = ring(inner,z+14)
        end = ring(inner,back+18)[::3]
        strip(skin,'metal',root,mouth)
        strip(skin,'chrome',mouth,lip)
        strip(skin,'metal',lip,throat)
        # Only the blind end tapers. Keep the twelve-sided throat and
        # full depth along the horizontal and vertical diameters.
        for i,(a,b) in enumerate(zip(end,end[1:])):
            p,q,r,t = throat[3*i:3*i+4]
            skin.fan('bore',a,p,q,r,b)
            skin.face('bore',b,r,t)
        skin.face('bore',*end)
        return root
    centre = outlet(0,58,42,-2245)
    side = outlet(125,45.5,31,-2238)
    # Bridge the two tube roots directly on the flat mounting plate.
    # Continue the top and bottom edges to the corners without dividers.
    strip(skin,'trim',centre,side[12:5:-1])
    a,b = mount(width,roof),mount(width,198)
    skin.face('trim',*side[:7],b,a)
    skin.face('trim',centre[0],side[0],a,mount(0,roof))
    skin.face('trim',centre[6],side[6],b,mount(0,198))

    # Bright leading edges with dark side faces returning to the panel.
    for x in [222,366]:
        a,b = (x-4,221,-2266),(x-4,391,-2276)
        c,d = (x+4,221,-2266),(x+4,391,-2276)
        skin.face('fin',a,b,d,c)
        for p,q in [(a,b),(d,c)]:
            def root(v):
                return v[0],v[1],depth(v[0],v[1])-.5
            skin.face('accent',p,q,root(q),root(p))
    return floor


def flank(z,h):
    # The doors are 90 mm narrower than the fender lips. Flat between the
    # two waists, with one more crease where each haunch starts to flare.
    u = abs(z)
    w = 895+42*min(1,max(0,(u-790)/295.5)) - (.225 if z>0 else .18)*max(0,u-1649.5)
    return w+.043*(h-865+.018*z), h, z


def arch(skin, sign, top, foot, door):
    z = sign*1367.5
    sill = 178 if sign==1 else 198
    # Inner and outer edges of the painted lip. The central three stations
    # leave room for the 265 mm front tyre at full lock and a 40 mm drop.
    def section(d,h):
        t = z+sign*d
        return 945-max(0,d-250)*(.210 if sign==1 else .15)+.031*(h-701),h,t
    shape = [(399,sill),(397,330),(354,481),(257,602),(139,672),(0,701),
             (-139,672),(-257,602),(-354,481),(-397,330),(-399,155)]
    outer = [(435,sill),(390,493),(282,626),(155,705),(0,737),
             (-155,705),(-282,626),(-390,493),(-435,155)]
    if sign==1:
        # The front opening starts farther back than the rear opening.
        shape[:5] = [(382,sill),(377,330),(335,481),(244,594),(135,667)]
        outer[:3] = [(417,sill),(373,493),(270,619)]
    lip = [section(d,h) for d,h in shape]
    rim = [flank(z+sign*d,h) for d,h in outer]
    if sign==1:
        # The leading shoulder runs on the last plane of the headlamp
        # surround. Keep the raised edge of the arch outside that plane.
        rim[0] = (901,*rim[0][1:])
        for i in (1,2):
            rim[i] = front_fender(*rim[i][1:])
        for i,x in enumerate((914,919.5,928.5,935)):
            lip[i] = (x,*lip[i][1:])
    else:
        rim[1] = (899.054,*rim[1][1:])
        rim[3] = (941,724,-1540)
    shoulder = shoulders(skin,sign,top,foot,door,rim)
    skin.fan('paint',lip[1],lip[0],rim[0],rim[1],lip[2])
    if sign>0:
        strip(skin,'paint',rim[1:-1],lip[2:-2])
    else:
        # Continue the panel below the lamp to the opening, with the
        # diagonal following the crease instead of cutting across it.
        strip(skin,'paint',rim[1:3],lip[2:4])
        skin.paint(rim[2],rim[3],lip[3])
        skin.paint(rim[3],lip[4],lip[3])
        strip(skin,'paint',rim[3:-1],lip[4:-2])
    skin.fan('paint',lip[-2],lip[-3],rim[-2],rim[-1],lip[-1])
    # Taper outward from the rectangular inner wall to the shaped outer lip.
    liner = [(420 if sign>0 else 465,y,z+sign*d) for d,y in
             [(399,sill),(399,719),(-399,719),(-399,155)]]
    skin.fan('trim',liner[1],liner[0],*lip[:6])
    skin.face('trim',liner[1],lip[5],liner[2])
    skin.fan('trim',liner[2],*lip[5:],liner[3])
    skin.face('trim',*liner)
    return shoulder,rim,[rim[0],lip[0],liner[0],liner[-1],lip[-1],rim[8]]


def shoulders(skin,sign,top,foot,door,rim):
    """Run one uninterrupted fold from the lamp surround towards the door."""
    paint = skin.paint
    if sign>0:
        # The foremost panel shares the plane of the headlamp.
        corner = (897,839.5,1418.5)
        edge = front_fender(783,1520)
        paint(foot,top,edge,rim[3],rim[2])
        paint(top,corner,edge)
        x,z = 921,1085.5
    else:
        # Run the entire return below the lamp into the wheel lip. A
        # separate apex here makes a pyramid visible from the rear quarter.
        edge = rim[3]
        h,z = 852,-1630
        corner = (solve(lambda w:plane_height(foot,rim[2],edge,w,z)-h,860),h,z)
        paint(top,door,corner)
        paint(top,corner,foot)
        paint(foot,corner,edge,rim[2])
        x,z = 911,-1085.5
    lead = (x,plane_height(corner,door,edge,x,z),z)
    paint(corner,door,lead,edge)
    # Keep the wheel's crown in the same plane as the adjacent arch.
    x,h,t = rim[4]
    other = rim[3] if sign>0 else rim[5]
    rim[4] = (solve(lambda w:plane_height(edge,other,lead,w,t)-h,x),h,t)
    if sign>0:
        paint(edge,rim[3],rim[4],lead)
        paint(lead,rim[4],rim[5])
    else:
        paint(lead,*rim[3:6])
    paint(lead,rim[5],rim[6])
    paint(lead,rim[6],door)
    return corner if sign>0 else top


def flanks(skin, nose, tail):
    paint, fan, face = skin.paint, skin.fan, skin.face
    floor = []
    ends = []
    for sign,cap in [(1,nose),(-1,tail)]:
        high,q,m,k,base = cap
        p = high[-1]
        c = flank(sign*790,865-.018*sign*790)
        shoulder,rim,well = arch(skin,sign,p,q,c)
        # Wrap the bumper into the arch below the last lamp station.
        paint(base[-1],k,rim[0])
        paint(k,rim[1],rim[0])
        if sign>0:
            paint(k,m,rim[1])
            paint(m,q,rim[1])
            paint(q,rim[2],rim[1])
        else:
            paint(k,m,rim[2],rim[1])
            paint(m,q,rim[2])
        # Tuck the door bottoms in at the rocker. The projecting black
        # lower strip carries straight through to the back of the opening.
        knee = flank(sign*790,308-.035*sign*790)
        fold = (knee[0]-18,238,sign*790)
        toe = (895,208,sign*790)
        bottom = (896,155,sign*790)
        paint(c,knee,rim[7],rim[6])
        paint(rim[7],knee,fold)
        paint(rim[7],fold,rim[8])
        paint(fold,toe,rim[8])
        face('trim',rim[8],toe,bottom)
        floor.append((base,well,bottom))
        ends.append([shoulder,c,knee,fold,toe,bottom])
    f,r = ends
    strip(skin,'paint',f[1:5],r[1:5])
    face('trim',f[4],r[4],r[5],f[5])
    # Black fender outlet behind the front arch.
    def duct(t,h):
        x,y,z = flank(t,h)
        return x+4,y,z
    face('accent',duct(985,503),duct(918,502),duct(823,301),duct(842,297))
    # The low point of the floor is at the centre, clear of both wheel wells.
    for base,well,bottom in floor:
        face('trim',*base,*well[:3])
        face('trim',*well[3:],bottom)
        fan('trim',well[2],base[0],(0,125,well[3][2]),well[3])
    i,j = (well[3] for base,well,bottom in floor)
    face('trim',i,f[-1],r[-1],j)
    fan('trim',i,j,(0,125,j[2]),(0,125,i[2]))
    return f[:2],r[:2]


def pillar(z,h):
    x = 800-.445*(h-950)-.055*max(z-280,0)-.105*max(-z-680,0)
    return x,h,z


def cabin(skin):
    """One curved pane per side. Rails turn in above the rear haunches."""
    face,fan = skin.face,skin.fan
    belt = [pillar(z,921-.018*z) for z in (870,280,-680,-1660)]
    a,b,c,d = belt
    rail = [pillar(z,h) for z,h in [(280,1302),(-90,1358),(-377,1368),(-680,1357),(-1170,1290)]]
    top = [(0,h,z) for z,h in [(370,1304),(-70,1390),(-377,1405),(-680,1391),(-1300,1306)]]
    # A narrow bevel separates the roof from the side rail, tapering into
    # the two screen corners. The peak of the roof is behind the axle midpoint.
    bevel = [rail[0],(548,1376,-90),(544,1392,-377),(542,1382,-680),(515,1298,-1225)]
    wind = [top[0],(369,1303,320),rail[0]]
    rear = [top[-1],(339,1300,-1288),bevel[-1]]
    fan('roof',bevel[1],top[1],*wind)
    strip(skin,'roof',top[1:-1],bevel[1:-1])
    fan('roof',bevel[-2],top[-2],*rear)
    strip(skin,'roof',bevel,rail)

    outline = [pillar(z,h) for z,h in [
        (791,939),(482,1157),(280,1268),(78,1323),(-242,1341),(-483,1333),(-680,1317),
        (-963,1273),(-1240,1198),(-1445,1128),(-1492,1050),(-1361,1009),(-1210,967),
        (-680,960),(280,952)]]
    w = outline
    face('frame',a,rail[0],w[2],w[1],w[0],w[-1],b)
    face('frame',b,w[-1],w[-2],c)
    face('frame',*rail[:4],*w[6:1:-1])
    face('frame',c,w[-2],w[-3],w[-4],w[-5],d)
    # The black garnish continues the roof arc past the actual quarter
    # glass. Its lower edge is almost level before the C-pillar turns down.
    tip = pillar(-1676,1048)
    # The dark insert is the skin itself, welded to the glass and pillar.
    face('trim',w[9],tip,w[10])
    face('frame',d,w[10],tip)
    face('frame',tip,*w[9:5:-1],*rail[3:])
    # The centre of each side pane bows just outside the plane of the rail.
    def bowed(z,h):
        return pillar(z,h)[0]+17,h,z
    p,q,r = bowed(328,1033),bowed(-265,1132),bowed(-983,1071)
    fan('glass',p,w[14],*w[:3],q,w[14])
    fan('glass',q,*w[2:7],r,w[13],w[14])
    fan('glass',r,*w[6:14])

    cowl = [(0,933,1190),(415,938.52,1150),(738,917,886)]
    middle = [(0,1150,778),(392,1144,721),(646,1114,593)]
    strip(skin,'glass',cowl,middle)
    strip(skin,'glass',middle,wind)
    fan('frame',a,cowl[-1],middle[-1],rail[0])
    # The top and bottom corners of the rear glass turn forward in plan.
    hatch = [(0,1003,-2080),(416,1010,-2043),(556,1030,-1920)]
    halfway = [(0,1175,-1690),(383,1172,-1667),(550,1171,-1568)]
    strip(skin,'glass',rear,halfway)
    strip(skin,'glass',halfway,hatch)
    fan('frame',tip,rail[-1],bevel[-1],halfway[-1],hatch[-1],d)
    skin.outline = [a,cowl[-1],middle[-1],*rail,bevel[-1],halfway[-1],hatch[-1],*belt[:0:-1]]
    skin.window = w
    return belt,cowl,hatch


def upper(skin,front,rear,f,r):
    belt,cowl,hatch = cabin(skin)
    a,b,c,d = belt
    paint,fan,face = skin.paint,skin.fan,skin.face
    # Keep the angular highlights over the wheel openings separate from
    # the long crease at the top of the doors.
    strip(skin,'paint',[f[1],r[1]],[b,c])
    fan('paint',a,*f,b)
    fan('paint',d,*r,c)

    # The high central hood runs into a shallow, reverse-facing cooling vent.
    # Its centre section is one plane across the full width.
    p0,p1,p2,p3,p4 = front
    def bonnet(x,z):
        return x,933-.138*(z-1190),z
    h0,h1,h2 = bonnet(0,1965),bonnet(385,1965),bonnet(499,1430)
    h3 = cowl[1]
    # Carry the change in slope over the lens in four planar strips.
    # Their upper corners follow the crown instead of radiating from
    # one point beside the vent. Both ends of every fold share a normal
    # across the triangulation of each strip.
    lead = (0,752,2178)
    def rise(a,b,c,x,z):
        return x,plane_height(a,b,c,x,z),z
    x = 280
    z = solve(lambda t:plane_height(p0,p1,lead,x,t)-plane_height(lead,h0,h1,x,t),2089)
    corner = rise(p0,p1,lead,x,z)
    turn = rise(p1,p2,corner,510,2004)
    crest = rise(p2,p3,turn,749,1836)
    shoulder = rise(p3,p4,crest,761,1585)
    strip(skin,'paint',front,[lead,corner,turn,crest,shoulder])
    paint(lead,corner,h1,h0)
    fan('paint',h1,corner,turn,crest,shoulder,h2)
    paint(h0,h1,h2,h3,cowl[0])
    paint(h2,shoulder,cowl[-1])
    paint(h2,cowl[-1],cowl[1])
    paint(shoulder,p4,f[0])
    paint(shoulder,f[0],a)
    paint(shoulder,a,cowl[2])
    def scoop(x,z):
        return x,bonnet(x,z)[1]+5,z
    # Both panels are planar across the centreline, including their shared edge.
    face('grille',scoop(0,1940),scoop(276,1928),scoop(324,1896),scoop(332,1836),
         scoop(-332,1836),scoop(-324,1896),scoop(-276,1928),full=True)
    face('accent',scoop(-332,1836),scoop(332,1836),scoop(336,1810),scoop(-336,1810),full=True)

    # The liftback has a short upward flick above the transverse lamp strip.
    # Leave it complete under the removable wing.
    edge = [(0,1014,-2188),(376,1012,-2165),(638,998,-2115)]
    strip(skin,'paint',hatch,edge)
    strip(skin,'paint',edge,rear[:3])
    shelf = (666,1023,-1874)
    fan('paint',shelf,d,hatch[2],edge[2],rear[2],rear[3],rear[4],d)



def mirrors(skin):
    # The short black base seats below the glass, on the painted shoulder.
    face,fan = skin.face,skin.fan
    foot = (817,878,605)
    rim = [(x,h,518-.31*(x-840)) for x,h in
           [(839,916),(1003,924),(1044,978),(1032,1015),(939,1053),(849,1031)]]
    crown = (925,986,694)
    face('mirror',*rim)
    fan('housing',crown,*rim[1:])
    fan('housing',foot,crown,rim[-1],rim[0],rim[1],crown)


def shell():
    skin = Skin()
    n,t = fascia(skin,True),fascia(skin,False)
    f,r = flanks(skin,n,t)
    upper(skin,n[0],t[0],f,r)
    mirrors(skin)
    wing(skin)
    return skin

def wing(skin):
    """Join the arched blade and both open die-cast stands into one part."""
    tree = BVHTree.FromPolygons(list(skin.vertices),[f for f,t in zip(skin.faces,skin.groups)
                                if t in ('paint','frame')])
    def seat(x,z):
        hit = tree.ray_cast(Vector((x,1500,z)),Vector((0,-1,0)))[0]
        assert hit and 990<hit.y<1130, ('wing seat',x,z,hit)
        return x,hit.y-4,z
    def section(x,profile):
        return [(x,y,z) for y,z in profile]
    def join(a,b,closed=True):
        strip(skin,'wing',a+[a[0]] if closed else a,b+[b[0]] if closed else b)
    centre = section(0,[(1218,-1940),(1234,-2206),(1250,-2210)])
    bend = section(478,[(1196,-1904),(1202,-2163),(1228,-2178)])
    ends = [section(x,[(1153,-1800),(1177,-2120),(1206,-2155),(1187,-1928)]) for x in (603,632)]
    # The short overhang curls down outside each support.
    tip = section(666,[(1151,-1760),(1103,-1890),(1110,-2028),(1190,-2114),(1187,-1972)])
    join(centre,bend)
    join(bend+[bend[0]],ends[0])
    join(ends[0][1:]+ends[0][:1],ends[1][1:]+ends[1][:1],False)
    join([ends[1][0],*ends[1]],tip)
    skin.face('wing',*tip)
    # One trapezoidal opening through each support. The inside top edge
    # is the underside of the wing. Close the two sides around the gap.
    cross, holes = [], []
    for a,b,*_ in ends:
        x = a[0]
        outer = [a,seat(x,-1788),seat(x,-1947),b]
        inner = [(x,1141,-1836),(x,1089,-1824),(x,1058,-1929),(x,1154,-2055)]
        join(outer,inner)
        cross.append(outer)
        holes.append(inner)
    join(*cross,False)
    join(*holes)


COLORS = dict(paint='f3efe3',roof='f3efe3',frame='f3efe3',glass='35495c',
              trim='20252e',head='ffffff',tail='eb2030',wing='1c2027',
              housing='1c2027',mirror='778b9b',grille='0b1016',red='e31e32',
              accent='20252e',metal='939ea5',fin='939ea5',chrome='edf1f5',bore='0b1016',vent='0b1016')
# Only applied trim has independent normals. The bores, lips and walls
# are welded into the shell and pass the same manifold checks as the body.
DETAIL = {'grille','accent','red','fin'}
GAME_MATERIAL = {'bore':'grille','vent':'grille','fin':'metal'}


def game(v):
    return tuple(round(a*1000,3) for a in (v.co.x,v.co.z,-v.co.y))


def build(skin):
    """Keep the hard borders, smooth only panes, validate the assembled seams."""
    mesh = bpy.data.meshes.new("FL5 • 2022.09")
    mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in skin.vertices],[],skin.faces)
    mesh.update()
    for tag,hex_rgb in COLORS.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(v/255)**2.2 for v in bytes.fromhex(hex_rgb)]+[1.]
        mesh.materials.append(mat)
    for poly,tag in zip(mesh.polygons,skin.groups,strict=True):
        poly.material_index = mesh.materials.find(tag)
        poly.use_smooth = tag=='glass'
        if len(poly.vertices)>3:
            points = [mesh.vertices[j] for j in poly.vertices]
            error = max(abs((v.co-points[0].co).dot(poly.normal)) for v in points)
            assert error<1e-5, ('non-planar panel',tag,error,[game(v) for v in points])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    def group(f):
        return mesh.materials[f.material_index].name
    def skin_face(f):
        return group(f) not in DETAIL
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if skin_face(f)])
    bm.normal_update()
    # Preserve all folds. Only weld a mirror seam if the two halves are coplanar.
    joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts) and e.is_manifold
             and group(e.link_faces[0])==group(e.link_faces[1]) and e.calc_face_angle()<.00001]
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    redundant = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2
                 and sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    bmesh.ops.dissolve_verts(bm,verts=redundant)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='EAR_CLIP')
    bm.normal_update()
    for e in bm.edges:
        if any(skin_face(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open edge',[game(v) for v in e.verts],
                                                      [group(f) for f in e.link_faces])
    parts = {}
    for f in bm.faces:
        tag = group(f)
        tri = [game(v) for v in f.verts]
        if tag in DETAIL:
            # The upper hood outlet and side recesses have different outward
            # directions from the badges and lower air inlets.
            x,h,z = np.mean(tri,axis=0)
            if tag=='accent' and z<-2180 and h<400:
                pivot = 222 if abs(x)<300 else 366
                dot = f.normal.x*(x-math.copysign(pivot,x))
            elif 700<z<1200:
                dot = f.normal.x*x
            else:
                dot = f.normal.z if z>1750 and h>760 else -f.normal.y*z
            if dot<0:
                f.normal_flip()
                tri = [game(v) for v in f.verts]
        assert f.calc_area()>1e-7, ('degenerate',tag,tri)
        if tag=='bore' and all(abs(p[2]+2092)<.001 for p in tri):
            assert f.normal.y>.999, ('reversed pipe end',tri)
        if tag=='chrome':
            assert f.normal.y>.999, ('reversed exhaust lip',tri)
        if tag in ('head','tail','mirror'):
            assert f.normal.y*(-1 if tag=='head' else 1)>0, ('reversed',tag,tri)
        if tag in ('roof','frame'):
            assert f.normal.z>0, ('folded',tag,tri)
        parts.setdefault(GAME_MATERIAL.get(tag,tag),[]).append(tri)
    print('FL5',len(bm.faces),{tag:len(f) for tag,f in parts.items()})
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    seated = {'wing':set(),'housing':set()}
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        a,b = bm.faces[i],bm.faces[j]
        if not set(a.verts).isdisjoint(b.verts):
            continue
        if group(a) in seated:
            a,b = b,a
        if group(a) in ('paint','frame') and group(b) in seated:
            seated[group(b)].add(b.calc_center_median().x>0)
            continue
        raise AssertionError(('intersection',group(a),group(b),[game(v) for v in a.verts],[game(v) for v in b.verts]))
    assert all(len(sides)==2 for sides in seated.values()), ('detached part',seated)
    paint_x,_,paint_z = zip(*(p for tri in parts['paint'] for p in tri))
    assert (min(paint_x),max(paint_x))==(-945,945)
    assert (min(paint_z),max(paint_z))==(-2287.5,2307.5)
    assert max(h for tri in parts['roof'] for x,h,z in tri)==1405
    _,yy,zz = zip(*(game(v) for v in bm.verts))
    assert (min(zz),max(zz),min(yy))==(-2287.5,2307.5,125), (min(zz),max(zz),min(yy))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return mesh,parts


def save_scene(mesh,scene,refs,out):
    obj = bpy.data.objects.new('Civic Type R FL5 • Japan • 2022',mesh)
    scene.collection.objects.link(obj)
    obj['wheelbase_mm'] = 2735
    obj['track_mm'] = [1625,1615]
    obj['tyre'] = '265/30ZR19 93Y • 9.5J'
    obj['triangles'] = len(mesh.polygons)
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.72)
            view.region_3d.view_distance = 5.8
            view.region_3d.view_rotation = Vector((7,-8,3)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for ref in refs.objects:
        rel = '//../'+ref.name+'.png'
        ref.data.filepath_raw = rel
        for embedded in ref.data.packed_files:
            embedded.filepath = rel
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'FL5.blend'),relative_remap=False)


def write_module(parts,skin,out):
    def num(x):
        return str(int(x)) if int(x)==x else str(x)
    def array(values,n):
        rows = [','.join(map(num,values[i:i+n])) for i in range(0,len(values),n)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'
    def profile(row):
        return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in row],separators=(',',':'))
    coords,lines = {},[]
    for tag,tris in parts.items():
        indices = [coords.setdefault(p,len(coords)) for tri in tris for p in tri]
        lines.append('  '+tag+':'+array(indices,24))
    lines.insert(0,'  xyz:'+array([v for p in coords for v in p],15))
    (out/'fl5-mesh.mjs').write_text(
        '// 2022 Honda Civic Type R • 6BA-FL5. Generated by reference/blueprints/Honda-Civic-FL5/docs/model.py.\n'
        '// Millimetres, +Z forward, +Y up. Roofline and window outlines in metres.\n'
        'export const fl5Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const fl5Roofline='+profile(skin.outline)+';\n'
        'export const fl5SideGlass='+profile(skin.window)+';\n')


if __name__=='__main__':
    output = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    output.mkdir(parents=True,exist_ok=True)
    scene,refs = scene_for(FL5,root)
    skin = shell()
    mesh,parts = build(skin)
    save_scene(mesh,scene,refs,output)
    (output/'draft.json').write_text(json.dumps(parts,separators=(',',':')))
    (output/'views.json').write_text(json.dumps(FL5.images))
    write_module(parts,skin,output)
