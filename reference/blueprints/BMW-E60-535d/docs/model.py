"""E60 LCI saloons. Coordinates are (left, up, forward) in mm from mid-wheelbase.
Run through tools/blender-bg.py with an independent output directory. The single
source builds the two body shells, each against its own four orthographic drawings.
"""
from math import cos, sin, pi
from pathlib import Path
import json
import sys
from types import SimpleNamespace

base = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(base))
from blender_shell import Skin, End, build_mesh, js_array, plane_height, solve


def config(m5):
    folder = base / ('BMW-E60-M5' if m5 else 'BMW-E60-535d')
    record = json.loads((folder / 'vehicle.json').read_text())
    spec = record['spec']
    length, width, height, wheelbase, front = ((4855, 1846, 1469, 2889, 857) if m5 else
                                               (4841, 1846, 1468, 2888, 852))
    nose = wheelbase/2 + front
    # Pixel origins and px/m. Front and rear exclude mirror housings.
    images = (dict(front=(587,675,632/1.846), rear=(597.5,601,634/1.846),
                   side=(876,676.5,990/2.889), top=(91+nose*1666/length,405,1666/4.855))
              if m5 else
              dict(front=(422.5,560,612/1.846), rear=(424,575.5,612/1.846),
                   side=(862.5,559.5,930/2.888), top=(125+nose*1563/length,400,1563/4.841)))
    assert abs(spec['bodyLength']*1000-length) < .001 and spec['wheelbase']*1000 == wheelbase
    return SimpleNamespace(folder=folder, m5=m5, size=(length,width,height,wheelbase,front),
                           images=images, tracks=[round(t*1000) for t in spec['axleTracks']],
                           code=record['id'], key=record['id'], version='ECE 03/2007',
                           axle=wheelbase/2, nose=nose, aft=length-nose, height=height,
                           sill=175 if m5 else 188, tips=record['exhaust']['tips'],
                           color=record['paint']['options'][0]['hex'][1:],
                           views='E60 LCI • 4 elevations', reference='Outlines 6789' if m5 else 'Outlines 6705')


def mix(a,b,t):
    return tuple(u+(v-u)*t for u,v in zip(a,b))


def move(p,dx=0,dy=0,dz=0):
    x,y,z = p
    return x+dx,y+dy,z+dz


def plane_x(points,h,z):
    return plane_height(*[(y,x,d) for x,y,d in points],h,z)


def plane_z(points,x,y):
    return plane_height(*[(u,d,h) for u,h,d in points],x,y)


class Panels(Skin):
    def __init__(self):
        # These are welded surfaces. The common exporter treats plain
        # "metal" and "grille" as decals and excludes them from manifold checks.
        super().__init__({'metal':'chrome','duct':'grille','bezel':'metal'})
        self.stations = {}

    def band(self, a, b, tag='paint', *, full=False, flip=False):
        """Paired section lines. An intentional change of rake is a hard edge."""
        for p,q,r,s in zip(a[:-1],a[1:],b[:-1],b[1:],strict=True):
            if flip:
                self.face(tag,p,q,r,full=full)
                self.face(tag,r,q,s,full=full)
            else:
                self.face(tag,p,q,s,full=full)
                self.face(tag,p,s,r,full=full)

    def link(self, a, b, steps, tag='paint', *, full=False):
        """Triangulate between two differently sampled boundaries, in order."""
        i = j = 0
        for step in steps:
            if step == 'a':
                self.face(tag,a[i],a[i+1],b[j],full=full)
                i += 1
            elif step == 'b':
                self.face(tag,a[i],b[j+1],b[j],full=full)
                j += 1
            else:
                assert step in '/\\'
                self.band(a[i:i+2],b[j:j+2],tag,full=full,flip=step=='/')
                i += 1
                j += 1
        assert (i,j) == (len(a)-1,len(b)-1), (i,j,len(a),len(b))

    def ring(self, a, b, tag='paint', *, full=False):
        self.band([*a,a[0]],[*b,b[0]],tag,full=full)


def glasshouse(s,c):
    """The side aperture turns forwards again at the foot of the C pillar.
    Each screen bows longitudinally as well as across the car. Only glass
    uses averaged normals, with no shared vertices between the four panes.
    """
    cowl = [(0,1018,1013),(359,1014,988),(608,1002,918),(739,982,800)]
    wmid = [(0,1226,638),(322,1221,615),(540,1212,557),(656,1194,467)]
    # The central roof facets are pitched longitudinally; a straight bevel
    # turns down on each side. Calculate the two curved window headers on
    # these same planes, so light never picks out the triangulation.
    centre = [(0,1394,279),(0,1451,-4),(0,1468,-511),(0,1457,-984),(0,1402,-1320)]
    def crown(i,x,z):
        _,h,origin = centre[i]
        _,v,end = centre[1 if i==0 else i-1]
        return x,h+(v-h)*(z-origin)/(end-origin)-.023*x,z
    def bevel(i,x,z,row,neighbor):
        point = crown(i,x,z)
        t = (z-row[2])/(neighbor[2]-row[2])
        return move(point,dy=-.31*(x-mix(row,neighbor,t)[0]))
    shoulder = [crown(i,x,z) for i,(x,z) in enumerate([(477,220),(507,-4),(519,-511),
                                                       (511,-984),(485,-1284)])]
    outer = [bevel(i,x,z,shoulder[i],shoulder[1 if i==0 else i-1])
             for i,(x,z) in enumerate([(568,157),(580,-4),(584,-511),(580,-984),(566,-1256)])]
    roof = [[a,b,d] for a,b,d in zip(centre,shoulder,outer)]
    # Keep the 1 mm difference in published height at the crown only.
    # Both windscreens, the gutters and the entire window aperture are shared.
    roof[2][0] = (0,c.height,-511)
    roof[0].insert(1,crown(0,283,260))
    roof[-1].insert(1,crown(-1,302,-1311))
    header = roof[0]
    # One flat C-pillar between the two glazing boundaries. The shoulder
    # changes direction at the window foot, never halfway across the pillar.
    def pillar(h,z):
        return 788-.45*(h-1037)+(155-.45*45)*(z+1267)/581,h,z
    rmid = [(0,1258,-1677),(329,1254,-1659),(521,1247,-1617),pillar(1233,-1570)]
    base = [(0,1101,-1990),(360,1098,-1957),(554,1089,-1892),(633,1082,-1848)]
    # Meet the rear header and both side-window edges on the same two
    # planes. The diagonal through each strip then disappears in raking light.
    bend = pillar(1242,-1267)
    rear = outer[4],rmid[-1],bend
    def edge(x):
        return bevel(3,x,-984,shoulder[3],shoulder[2])
    x = solve(lambda x:plane_x(rear,edge(x)[1],-984)-x,590)
    roof[3][-1] = edge(x)
    mid = roof[2][-1],roof[3][-1],(620,1394,-510)
    def on_post(h,z):
        return plane_x(rear,h,z),h,z
    z = solve(lambda z:plane_x(rear,1355,z)-plane_x(mid,1355,z),-1015)
    for a,b in [(cowl,wmid),(wmid,header),(roof[-1],rmid),(rmid,base)]:
        s.band(a,b,'glass')
    s.link(header,roof[1],'a//','roof')
    s.band(roof[1],roof[2],'roof')
    s.band(roof[2],roof[3],'roof')
    s.link(roof[4],roof[3],'a//','roof')

    top = [(791,975,684),(715,1155,402),(656,1305,152),(634,1352,30),
           (620,1384,-190),mid[2],on_post(1355,z),
           on_post(1319,-1144),bend,pillar(1196,-1323),pillar(1148,-1338)]
    low = [top[0],(802,994,104),(804,1013,-510),(799,1025,-867),
           pillar(1037,-1267),pillar(1100,-1323),top[-1]]
    s.link(top,low,'a/aa/a////','glass')
    A = (805,962,739)
    C = (749,1032,-1800)
    rail = [A,cowl[-1],wmid[-1],*[r[-1] for r in roof],rmid[-1],base[-1],C]
    kink = (798,plane_height(base[-1],low[-3],C,798,-1342),-1342)
    belt = [A,(811,984,-175),(809,1018,-1030),kink,C]
    # Match the A- and C-post folds independently of the glazing samples.
    s.link(rail[:7],top[:7],'a//b///','frame')
    s.link(rail[6:-1],top[6:],'\\\\b/','frame')
    s.link(belt[:-1],low[:-2],'/b//','frame')
    s.face('frame',base[-1],top[-1],low[-2],low[-3])
    s.face('frame',base[-1],low[-3],kink,C)
    def profile(points):
        return [[round(z/1000,6),round(y/1000,6)] for x,y,z in points]
    s.physics = dict(cabin=[[.962,.805,-1.8,.739,.749,1.032],
                            [c.height/1000,.584,-1.256,.157,.566,1.372]],
                     windscreen=[1.018,.739,1.013,c.height/1000,.568,.157],
                     roofline=profile(rail+list(reversed(belt[1:-1]))),
                     sideGlass=profile(top+list(reversed(low[1:-1]))))
    s.stations.update(cowl=cowl,header=header,roof=roof,screen=base,rail=rail,belt=belt)
    return cowl,base,belt


def door_section(c,z):
    # The lower return is deeper on the M side skirt. The door's main
    # crease rises continuously towards the outside corner of the rear lamps.
    tip = 1148 if z>0 else z
    height = 895 - .057*tip
    return [(863,c.sill,z),(898,211,z),(909 if c.m5 else 894,258 if c.m5 else 305,z),
            (888,316,z),(906,519,z),(906-.014*(height-519),height,tip),(886,height+22,tip)]


# Common LCI body datums. Neither bumper determines a light or door height.
# The outboard headlamp facet continues to the shoulder of the opening.
HEAD_CORNER = [(797,682,1931),(832,820,1745),(910.5,678,1670)]
GRILLE_RAKE = -.45


def wheel_flare(front_height=None):
    if front_height is not None:
        return [(0,571,1049),(0,750,1200),HEAD_CORNER[-1],
                (plane_x(HEAD_CORNER,front_height,1852),front_height,1852)]
    return [(0,558,-1042),(917,749,-1190),(904,748,-1698),(894,535,-1846)]


def wheel_opening(s,c,sign,inside,outside,spine,flare):
    """Sweep from the door to the bumper. Both wheel-centre stations use
    the real axle offset. The liner follows the lip all the way to the floor."""
    front = sign>0
    half_width = 910.5 if front and not c.m5 else 923
    # Keep a common wheel opening despite the 1 mm wheelbase difference.
    # The four wheels themselves use the exact per-car axle positions.
    z0 = sign*1444
    half = [(389,0),(389,405),(365,513),(308,605),(226,678),(124,723),(0,738)]
    insets = ([54,29,10,7,3,0,0,0,0,0,0,29,54] if front else
              [54,29,12,8,2,0,0,0,4,12,14,29,54])
    lip = []
    for i,((u,y),inset) in enumerate(zip(half+half[-2::-1],insets,strict=True)):
        offset = -u if i<6 else u
        h = (inside if i==0 else outside)[0][1] if y==0 else y
        lip.append((half_width-inset,h,z0+sign*offset))

    def on(panel,point):
        _,y,z = point
        return plane_x(panel,y,z),y,z

    if front:
        # Two planes run directly to the crown of the arch. Move the
        # flare out on the M, keeping the hood and lamp seats identical.
        rear = [spine[1],spine[2],lip[5]]
        flare[1] = on(rear,flare[1])
        lip[6] = on(rear,lip[6])
        # The last lamp plane owns three consecutive arch vertices.
        # There is no strip of filler triangles between light and wheel.
        lip[8] = HEAD_CORNER[-1]
        lip[7] = on([spine[2],spine[3],lip[8]],lip[7])
        lip[9:11] = [on(HEAD_CORNER,v) for v in lip[9:11]]
    flare[0] = on([flare[1],*inside[4:6]],flare[0])
    s.stations['frontFlare' if front else 'rearFlare'] = flare
    s.link(lip[2:6],flare[:2],'a\\a')
    s.link(inside[:-1],[*lip[:3],flare[0]],'aa//\\')
    s.paint(inside[-2],flare[0],flare[1])
    if front:
        s.paint(*lip[8:11],flare[-1])
        s.link(outside[:-1],lip[::-1][:3],'a/b')
        s.band([inside[-2],flare[1]],spine[:2])
        s.paint(flare[1],lip[5],lip[6],spine[2],spine[1])
        s.paint(lip[6],lip[7],spine[2])
        s.paint(lip[7],lip[8],spine[3],spine[2])
    else:
        s.link(lip[7:-2],flare[2:],'aa\\')
        s.link(outside[:-1],[*lip[::-1][:3],flare[-1]],'a/b\\' if len(outside)==5 else '/b\\')
        s.paint(outside[-2],flare[-1],flare[-2])
        shoulder = [inside[-2],flare[1],*lip[5:8],flare[2],outside[-2]]
        s.link(shoulder,spine,'\\a/a\\\\')
    # The M5 needs extra headroom at full steering lock and -40 mm ride height.
    # Lift its inboard edge without changing any of the exterior arch samples.
    mid = 418 if front else 591
    height = 848 if front and c.m5 else 786
    liner = [(mid,143,z0-sign*409),(mid,height,z0-sign*409),
             (mid,height,z0+sign*409),(mid,184 if front else 203,z0+sign*409)]
    s.link(lip,liner,'a/aaaa/aaa/a','trim')
    s.face('trim',*liner)
    s.stations['frontArch' if front else 'rearArch'] = lip
    return [inside[0],lip[0],liner[0],liner[-1],lip[-1],outside[0]]


def flanks(s,c,belt):
    reach = 1024
    front = door_section(c,reach)
    rear = door_section(c,-reach)
    s.stations.update(doorFront=front[3:],doorRear=rear[3:])
    s.band(front[:5],rear[:5])
    s.band(front[5:],rear[5:])
    def side(z,y,depth=0):
        return (906-.014*(y-519)-depth,y,z)
    # Flush trim on the same door and wing plane. The E60 M5 carries two
    # narrow chrome rails across the vent. Mirror the winding with the panel.
    s.paint(front[4],*rear[4:6],front[5])
    def overlay(tag,line,offset):
        poly = [side(z,h,offset+.002*(z-925)) for z,h in line]
        for sign in (1,-1):
            pts = [(sign*x,h,z) for x,h,z in poly]
            s.face(tag,*(pts if sign>0 else pts[::-1]),full=True)
    if c.m5:
        overlay('grille',[(1100,773),(872,779),(842,806),(866,835),
                          (1100,829),(1136,806)],-3)
        for h in (791,812):
            overlay('metal',[(1113,h),(864,h+6),(864,h+13),(1113,h+7)],-5)
    z,y = 1002,683
    overlay('metal',[(z-20,y-24),(z-116,y-14),(z-119,y-1),(z-12,y)],-3)
    a,b,d = belt[:3]
    mirrors(s,c,front[-1],a,b)
    s.band([front[-1],rear[-1]],[b,d],flip=True)
    return front,rear


def surround(s,tag,bottom,top,lower,upper,*,border=(),pillar=None):
    """Cut a lens into every touched fold. Each edge has a painted neighbour."""
    # Include the first turn of the eyebrow so this edge clears the grille.
    reach = 1 if border else 0
    inner = bottom[1],lower[0][0],*upper[0][:reach+1],top[1]
    s.paint(*dict.fromkeys(inner),*border)
    for i,(a,b) in enumerate(zip(lower,upper,strict=True),1):
        s.face(tag,*a,*reversed(b))
        base = [pillar] if i==1 and pillar else []
        s.paint(bottom[i],*a,bottom[i+1],*base)
        s.paint(top[i],*b[reach if i==1 else 0:],top[i+1])
    s.paint(bottom[-1],top[-1],upper[-1][-1],lower[-1][-1])


def kidneys(s,end,low,high):
    """A flush opening on the two existing nose planes. Its outboard edge
    wraps back towards the headlight and remains visible in side elevation."""
    foot = end.joint(1,577)
    brow = end.joint(1,725)
    inside = [end.point(0,x,h) for x,h in [(7,627),(27,581),(85,564),(173,564)]]
    top = [end.point(0,x,h) for x,h in [(151,736),(48,730),(13,705)]]
    outer = [end.point(1,x,h) for x,h in [(309,606),(347,667),(337,711)]]
    s.face('duct',*inside,foot,brow,*top)
    s.face('duct',foot,*outer,brow)
    s.paint(low[0],low[1],foot,*reversed(inside))
    s.paint(high[1],high[0],*reversed(top),brow)
    s.paint(high[0],low[0],inside[0],top[-1])
    s.stations['kidney'] = [*inside,foot,*outer,brow,*top]
    return [brow,*reversed(outer),foot]


def fold(first,reference,plan):
    result = [first]
    for a,b,(x,z) in zip(reference,reference[1:],plan):
        result.append((x,plane_height(result[-1],a,b,x,z),z))
    return result


def head_panel(s,c):
    """One pair of headlight cut-outs and kidneys for both saloons."""
    # Carry the last lamp plane right up to the wheel opening. There is
    # no intermediate patch or folded triangle ahead of the wheel.
    pivot,tip,knee = HEAD_CORNER
    outer_z = plane_z(HEAD_CORNER,839,682)
    rake = plane_z(HEAD_CORNER,797,683)-pivot[2]
    # The grille turns towards each lamp at x=274. Intersect this shared
    # set of planes with each bumper at its own published front overhang.
    depth = 2235
    end = End(1,682,[(0,depth),(274,depth),(600,2122),(742,2009),(797,1931),(839,outer_z)],
              [GRILLE_RAKE,-.35,-.55,-.715,rake])
    h = end.height+(c.nose-depth)/GRILLE_RAKE
    lo = [(0,h,c.nose),*[end.joint(i,h) for i in range(1,5)],knee]
    pillar = end.point(1,473 if c.m5 else 557,h)
    hi = [end.point(0,0,750),*[end.joint(i,y) for i,y in enumerate((743,746,772),1)]]
    leading = fold((0,868,1915),hi,[(439,1919),(620,1871),(720,1833)])
    # Keep the small patch over the lamp coplanar with the hood corner.
    outer = end.point(4,839,842)
    def height_error(h):
        x,_,z = end.joint(4,h)
        return plane_height(leading[-1],hi[3],outer,x,z)-h
    hi.extend([end.joint(4,solve(height_error,770)),outer])
    p = end.point
    a = p(1,437,608)
    b,d,f = end.joint(2,600),end.joint(3,617),end.joint(4,680)
    u,v,w = end.joint(2,721),end.joint(3,741),end.joint(4,765)
    lower = [[a,b],[b,p(2,691,594),d],
             [d,p(3,775,638),f],[f,p(4,803,708),p(4,825,755),tip]]
    upper = [[a,p(1,459,657),p(1,502,706),u],[u,v],[v,w],[w,tip]]
    border = kidneys(s,end,lo,hi)
    surround(s,'head',lo,hi,lower,upper,border=border,pillar=pillar)
    s.stations.update(headLow=lo,headHigh=hi,headTip=tip)
    return lo,hi,leading,pillar


def front_apron(s,c,lo,flare,pillar):
    """LCI fog lamps in the long air dam versus the M's three deep ducts."""
    z = c.nose-(21 if c.m5 else 33)
    nose = lo[:2]
    h = lo[0][1]
    # Meet the crease under the lamps directly. No intermediate strip
    # between the opening and the top of the bumper.
    rim = [(0,h,z),pillar,*lo[2:5],flare[-1]]
    cut = lo[2][0]
    apron = End(1,rim[0][1],[(x,d) for x,y,d in rim],[.082]*5)
    bottom = 234 if c.m5 else 227
    edge = [apron.point(max(0,i-1),x,bottom) for i,(x,y,d) in enumerate(rim)]
    edge[-1] = (873 if c.m5 else 863,bottom,c.axle+422)
    foot = parallel(edge,(0,196 if c.m5 else 186,edge[0][2]-16),
                    [edge[1][0]-4,657,edge[3][0]-8,edge[4][0]-10,edge[-1][0]-13])
    foot = [foot[i] for i in (0,1,3,5)]
    s.paint(lo[-2],flare[-1],lo[-1])
    s.link(foot,edge,'/b/b/')
    s.band(edge[3:],rim[3:])

    def point(i,p,d=0):
        return move(apron.point(i,*p),dz=-d)
    if c.m5:
        outline = [(0,267),(342,283),(449,390),(409,411),(0,417)]
    else:
        outline = [(0,262),(519,265),(553,373),(0,376)]
    # A continuous painted face from the grille to the air intake.
    # Intersect the outer cheek with the intake lip to preserve each
    # model's overhang without a second horizontal step or a centre ridge.
    y = outline[-1][1]
    lip = apron.point(1,nose[1][0],y)
    mouth = [apron.point(1,x,y) for x,y in outline[1:-1]]
    y = outline[0][1]
    mouth.insert(0,(0,y,plane_z([*edge[:2],mouth[0]],0,y)))
    mouth.extend([lip,(0,lip[1],lip[2])])
    s.paint(*nose,*mouth[-2:])
    s.paint(nose[1],rim[1],mouth[-3],lip)
    s.paint(rim[1],edge[1],*mouth[1:-2])
    s.paint(edge[0],edge[1],mouth[1],mouth[0])
    back = [point(0,(x,h),39 if c.m5 else 24) for x,h,d in mouth]
    s.band(mouth,back,'trim')
    s.face('duct',*back)
    if not c.m5:
        s.face('metal',*(point(0,p,16) for p in [(0,307),(520,307),(522,316),(0,316)]))
    # The two outer facets share the same crease as the headlamp. There is no
    # splitter through the side openings at this change of depth.
    shape = ([(488,282),(617,289),(cut,298),(719,322),(758,361),(772,411),
              (cut,403)]
             if c.m5 else
             [(561,265),(631,270),(cut,278),(695,294),(715,326),(725,354),
              (710,373),(cut,373),(566,373)])
    last = 6 if c.m5 else 7
    for i,ids in [(1,[0,1,2,*range(last,len(shape))]),(2,range(2,last+1))]:
        r = [point(i,shape[j]) for j in ids]
        b = [move(v,dz=-37) for v in r]
        k = 2 if i==1 else 3
        s.paint(edge[i],*r[:k+1],edge[i+1])
        s.paint(rim[i+1],*r[k+1:],rim[i])
        if i==1:
            s.paint(edge[i],rim[i],r[-1],r[0])
            s.band(r[:3],b[:3],'trim')
            s.band(r[3:]+r[:1],b[3:]+b[:1],'trim')
        else:
            s.paint(edge[i+1],rim[i+1],r[4],r[3])
            s.band(r,b,'trim')
        s.face('duct',*b)
    if not c.m5:
        fog = [point(1,(630+30*cos(k*pi/4),322+35*sin(k*pi/4)),16) for k in range(8)]
        s.face('metal',*fog)
    s.stations.update(nose=nose,airDam=rim[1:],chin=foot)
    return [foot[-1],edge[-1],rim[-1]],foot


def bonnet(s,c,door,cowl,belt):
    low,high,leading,pillar = head_panel(s,c)
    flare = wheel_flare(low[0][1])
    end,foot = front_apron(s,c,low,flare,pillar)
    # From the leading arch to the outer lens, one continuous plane.
    end.append((869,824,plane_z(HEAD_CORNER,869,824)))
    s.paint(end[-1],low[-1],high[-1])
    middle = fold((0,953,1496),[*cowl,belt[0]],[(514,1464),(649,1424),(756,1418),(831,1418)])
    spine = [door[-1],(884,851,1235),(887,840,1445),end[-1]]
    lower = wheel_opening(s,c,1,door,end,spine,flare)
    s.band(high[:4],leading)
    s.paint(*high[3:],leading[-1])
    s.band([*leading,high[-1]],middle)
    s.band(middle,[*cowl,belt[0]])
    s.link([belt[0],middle[-1],high[-1]],spine,'\\b\\')
    s.stations.update(hood=middle,hoodEdge=leading,frontSpine=spine)
    return lower,foot


def tail_panel(s,flank):
    """Cut around the lid under the inboard corners of the tail lights.
    The end of the lid is the actual crease in the painted surface.
    There is no separate trim, backing strip or line at this boundary.
    """
    up = 27
    # The boundary between lid and light leans out to meet the brow.
    slope = (485-446)/(860-742)
    joint = 485+slope*(955-860)
    sweep = .058
    depth = 2460-sweep*joint
    # A single sheet runs around the corner of the lens, through the
    # outer bumper face and up to the shoulder in front of the lamp.
    h = 955+up
    z = plane_z(flank,798,h)
    rake = -2197-plane_z(flank,778,h+1)
    end = End(-1,h,[(0,2460),(joint,depth),(630,depth-.23*(630-joint)),
                    (734,2308),(778,2197),(798,-z)],
              [-.025,-.025+slope*(.23-sweep),-.13,-.30,rake])
    def side(y,z):
        return plane_x(flank,y,z),y,z
    def outer(i,x,y):
        return end.point(i,x,y+up)
    def seam(i,y):
        return end.joint(i,y+up)
    def p(x,h):
        return outer(0,x,h)
    hi = [end.point(0,0,1067),*[end.joint(i,h) for i,h in enumerate([1064,1050,1035,1019],1)],
          side(1004,-2010)]
    a,b,d,e = seam(1,742),seam(2,742),seam(3,762),seam(4,815)
    u,v,w,x = outer(1,489,860),seam(2,928),seam(3,951),seam(4,961)
    tip = side(966+up,-2054)
    lower = [[a,b],[b,outer(2,700,745),d],[d,outer(3,764,779),e],
             [e,side(871+up,-2108),tip]]
    upper = [[u,outer(1,505,892),outer(1,545,910),v],[v,w],[w,x],[x,tip]]
    lo = [a,b,seam(3,742),seam(4,742),flank[2]]
    surround(s,'tail',[None,*lo],hi,lower,upper)
    lid = [p(0,654),p(287,654),p(365,666),p(417,697),a]
    opening = [p(x,y) for x,y in [(0,690),(260,690),(323,709),(377,864),(0,864)]]
    back = [move(q,dx=-q[0]*.1,dy=(728+up-q[1])*.132,dz=52) for q in opening]
    s.paint(*lid[:2],opening[1],opening[0])
    s.paint(*lid[1:],hi[1],*opening[3:0:-1])
    s.paint(*hi[:2],*opening[3:])
    s.band(opening,back)
    s.paint(*back)
    s.face('grille',*[move(p(x,h),dz=46) for x,h in [(0,710),(260,710),(260,835),(0,835)]])
    s.stations.update(lid=lid,rearLow=lo,rearHigh=hi,tailTip=tip)
    return lo,lid,hi


def tailpipe(s,tip,box,mirrored):
    """Octagonal outlet with a straight barrel, turned lip and deep bore."""
    x,y,d,r = [tip[k] for k in ('x','y','depth','rx')]
    def ring(radius,offset):
        return [(x+cos(i*pi/4)*radius,y+sin(i*pi/4)*radius,offset-d) for i in range(8)]
    # The hidden root tapers into a four-sided socket in the dark inset.
    # Keep all eight sides at the lip and through the mouth of the bore.
    root,lip,throat = ring(r+3,139)[1::2],ring(r,0),ring(r-5,4)
    # Only the dark end of the bore closes to a smaller four-sided cut.
    stop = ring(r-8,107)[1::2]
    full = not mirrored
    s.link([*box,box[0]],[*root,root[0]],'///'+('a/a' if len(box)>4 else '/'),
           'trim',full=full)
    s.link([*root,root[0]],[*lip[1:],*lip[:2]],'b/b/b/b/','trim',full=full)
    s.ring(lip,throat,'bezel',full=full)
    s.link([*stop,stop[0]],[*throat[1:],*throat[:2]],'b/b/b/b/','duct',full=full)
    s.face('duct',*stop,full=full)
    if not mirrored:
        a,b,d,e = [(-px,h,z) for px,h,z in box]
        s.band([a,b],[e,d],full=True)


def parallel(row,start,widths):
    """Each new edge is parallel to its counterpart across the panel.
    Thus both triangles in the panel have precisely the same normal."""
    out = [start]
    for a,b,x in zip(row,row[1:],widths):
        old = out[-1]
        t = (x-old[0])/(b[0]-a[0])
        out.append(tuple(v+(q-p)*t for p,q,v in zip(a,b,old)))
    return out


def rear_apron(s,c,low,lid,flank):
    """Only the boot has a step. Below the lamps the surface slopes
    continuously outwards, across two bends and around to the rear wings."""
    z = c.aft
    end = flank[2]
    _,h,edge = end
    def slope(row,i):
        p,q = row[i:i+2]
        return (q[2]-p[2])/(q[0]-p[0])
    def line(x,p,k):
        return p[2]+(x-p[0])*k
    # Match the lamp facets around the rear corners in plan. Each transverse
    # strip has parallel edges, giving the same highlight on both triangles.
    rim = parallel(lid,(0,h,-z),[337])
    rim.append((457,h,line(457,rim[0],slope(lid,0))))
    rim.append((655,h,line(655,rim[-1],slope(low,0))))
    turn = (plane_x(flank,h,-z+312),h,-z+312)
    left,right = slope(low,1),slope(low,2)
    x = solve(lambda x:line(x,rim[-1],left)-line(x,turn,right),755)
    rim.extend([(x,h,line(x,rim[-1],left)),turn])
    d = -z+461
    rim.extend([(plane_x(flank,h,d),h,d),end])
    top = (plane_x(flank,977,-1816),977,-1816)
    # Extend the outer plane of the lamp down to the bumper corner.
    # The two intermediate folds die into it without a triangle of glare.
    def course(row,start,widths):
        p = parallel(row,start,widths)
        level = start[1]
        def shift(x):
            return line(x,p[-1],left)-plane_z([*low[2:4],turn],x,level)
        x = solve(shift,753)
        return [*p,(x,level,line(x,p[-1],left))]
    roll = course(rim,(0,h+41,-z+24),[309,457,663])
    arc = course(low,(436,low[0][1]-45,line(436,low[0],slope(low,0))-19),[684])
    # Three flat facets meet where the boot cut rolls up to the lens.
    # Place that vertex at the planes' intersection rather than hiding
    # a diagonal in either the shelf or the painted corner.
    def junction(x):
        def outer(y):
            return plane_z([*roll[1:3],arc[0]],x,y)
        y = solve(lambda y:outer(y)-plane_z([*lid[1:3],roll[1]],x,y),h+55)
        return x,y,outer(y)
    def depth_error(x):
        _,y,d = junction(x)
        return plane_z([*lid[2:4],arc[0]],x,y)-d
    corner = junction(solve(depth_error,390))
    s.band(lid[:2],roll[:2])
    s.band(lid[1:4],[roll[1],corner,arc[0]])
    s.paint(lid[3],low[0],arc[0])
    s.paint(corner,roll[1],roll[2],arc[0])
    s.band(low[:3],arc)
    s.band(arc,roll[2:])
    s.band(roll,rim[:5])
    s.paint(low[2],arc[-1],turn,low[3])
    s.paint(arc[-1],roll[-1],turn)
    s.paint(roll[-1],rim[4],turn)
    s.paint(low[-2],turn,rim[-2])
    s.paint(low[-2],rim[-2],end)
    s.stations.update(rearRoll=roll,rearArc=arc)
    t,u = c.tips[:2]
    mid = (t['x']+u['x'])/2
    y0,y1 = t['y']-53,t['y']+66
    x1,x2 = t['x']-64,u['x']+68
    if c.m5:
        # The two scoops are tucked behind the flared cheek that follows the
        # central grille. Their lower shelves turn out over the twin outlets.
        crease = parallel(rim[2:],(427,506,-z+39),[641,761,805,837,882])
        crease[-1]=(882,496,edge)
        s.band(rim[2:],crease)
        def midplane(x,y):
            return x,y,line(x,rim[0],slope(rim,0))+(h-y)*.101
        inner = midplane(335,462)
        corner = midplane(369,495)
        throat = midplane(298,389)
        s.paint(*rim[:2],inner,throat,midplane(0,389))
        s.band(rim[1:3],[corner,crease[0]])
        s.paint(rim[1],inner,corner)
        floor = [(0,280,-2464),(222,283,-2450),(353,290,-2432)]
        mouth = [(0,298,-2485),(214,301,-2472),(256,320,-2485),throat,midplane(0,389)]
        # Sweep the bottom corners of the centre duct up towards the pipes.
        s.link(floor,mouth[:3],'//')
        s.paint(floor[2],mouth[2],throat)
        back = [move(p,dz=48) for p in mouth]
        s.band(mouth,back,'trim')
        s.fan('duct',back[0],*back[1:])
        # One plane for the back of the scoop, parallel to the upper
        # crease. Roll its last facet into the same edge as the bumper side.
        def scoop(x,y,dz=0):
            k = (crease[1][2]-crease[0][2])/(crease[1][0]-crease[0][0])
            return x,y,crease[0][2]+k*(x-crease[0][0])-.17*(y-506)+dz
        ridge = [scoop(376,462,49),scoop(425,479,49),scoop(638,479,49)]
        s.band([inner,corner,*crease[:2]],[ridge[0],ridge[1],*ridge[1:]])
        outside = [(x2,y0,-2369),(745,249,-2271),(792,243,-2165),(825,239,-2052),(860,237,edge)]
        ridge.extend([move(mix(crease[2],outside[1],27/257),dx=-10,dz=17),
                      move(mix(crease[3],outside[2],27/263),dx=-6,dz=3)])
        s.band(crease[1:5],[*ridge[2:],crease[4]])
        recess = [scoop(342,398,49),scoop(548,398,49),scoop(623,398,49),
                  mix(ridge[3],outside[1],(479-398)/(479-249))]
        s.band(ridge[:4],recess)
        upper = [scoop(x1,y1,6),scoop(mid,y1,6),scoop(565,y1,6),
                 scoop(597,351,12),scoop(x2,321,19)]
        s.paint(throat,inner,ridge[0])
        s.paint(throat,ridge[0],recess[0])
        s.paint(floor[2],throat,upper[0])
        s.link([throat,*upper],[throat,*recess[:3]],'/a/a\\')
        s.paint(upper[-1],outside[0],recess[2])
        s.band(recess[2:],outside[:2])
        s.paint(ridge[3],ridge[4],recess[-1])
        s.paint(recess[-1],ridge[4],outside[1])
        s.paint(ridge[4],outside[1],outside[2])
        s.band([ridge[4],*crease[4:]],outside[2:])
        lower = [floor[-1],(mid,y0,-2409),outside[0]]
        foot = [*floor,lower[1],*outside]
        exterior = [outside[-1],crease[-1],rim[-1],top]
    else:
        crease = parallel(rim,(0,451,-z+12),[306,481,659,755,803,835,879])
        crease[-1]=(879,421,edge)
        s.band(rim,crease)
        inset = parallel(crease,(0,384,-z+72),[310,486,662,751,799,829,874])
        inset[-1]=(874,332,edge)
        s.band(crease,inset)
        lip = [(0,y1,-z+42),(x1,y1,-z+63),(mid,y1,-z+74),(x2,y1,-z+101),(692,y1,-z+149)]
        s.link(lip,inset[:5],'////')
        foot = [(0,y0,-z+109),(x1,y0,-z+130),(mid,y0,-z+142),(x2,y0,-z+170),
                (700,247,-z+214),(745,221,-z+267),(813,203,-z+435),(858,196,edge)]
        s.band(lip[:2],foot[:2])
        s.band(lip[3:],[foot[3],foot[4]])
        s.paint(lip[4],foot[4],inset[4])
        s.band(inset[4:],foot[4:])
        upper,lower = lip[1:4],foot[1:4]
        exterior = [foot[-1],inset[-1],crease[-1],rim[-1],top]
    for j,tip in enumerate([t,u]):
        box = [upper[j+1],upper[j],lower[j],lower[j+1]]
        if j==1: box.extend(upper[3:][::-1])
        tailpipe(s,tip,box,c.m5)
    s.stations.update(heel=foot,rearBumper=rim)
    return exterior,foot


def boot(s,c,door,glass,belt):
    shoulder = (876,975,-1675)
    flank = [(778,982,-2197),shoulder,(887,623,-1864)]
    lo,lid,hi = tail_panel(s,flank)
    end,foot = rear_apron(s,c,lo,lid,flank)
    s.paint(end[-1],lo[-1],hi[-1])
    spine = [door[-1],(887,971,-1220),(888,973,-1444),shoulder,end[-1]]
    lower = wheel_opening(s,c,-1,door,end,spine,wheel_flare())
    # One continuous upper shoulder leads into the lamp brow.
    s.link(belt[2:],spine,'/b/b')
    s.paint(belt[-1],end[-1],hi[-1])
    s.link([*glass,belt[-1]],hi,'/\\/b/')
    if c.m5:
        # Separate, body-coloured trailing lip. The deck remains closed when
        # the player removes it. The mount follows the last 55 mm of the lid.
        stations = []
        for p,q,t in zip(hi[:3],[glass[0],glass[1],glass[1]],[25,23,11]):
            a,b = move(mix(p,q,.16),dy=.45),move(mix(p,q,.03),dy=.45)
            stations.append([a,b,move(b,dy=t,dz=-13)])
        for a,b in zip(stations,stations[1:]):
            s.ring(a,b,'wing')
        s.face('wing',*stations[-1])
    s.stations.update(rearSpine=spine)
    return lower,foot


def mirrors(s,c,shoulder,front,belt):
    # Homothetic cross sections produce flat mirror casings. Leave the inner
    # lower facet open for the integral stalk.
    if c.m5:
        profile = [(858,978),(961,998),(1018.5,1046),(979,1102),
                   (830,1108),(824,1031)]
    else:
        profile = [(855,954),(954,946),(1015,962),(1002,1033),
                   (970,1071),(829,1061),(820,998)]
    def back(x,y,dz=0):
        return x,y,527-.445*(x-820)+dz
    outer = [back(x,h) for x,h in profile]
    cap = [back(902+.692*(x-902),1030+.692*(h-1030),105) for x,h in profile]
    s.face('mirror',*outer)
    s.band(outer,cap,'housing')
    s.face('housing',*cap)
    def support(y,z):
        def yz(p): return p[1],p[0],p[2]
        return plane_height(yz(shoulder),yz(front),yz(belt),y,z),y,z
    # A through opening in the painted triangle just below the A-pillar.
    root = [support(952,497),support(928,497),support(924,592),support(949,592)]
    s.paint(front,belt,root[0],root[-1])
    s.paint(belt,shoulder,root[1],root[0])
    s.paint(shoulder,root[2],root[1])
    s.paint(shoulder,front,root[3],root[2])
    s.ring(root,[outer[-1],outer[0],cap[0],cap[-1]],'housing' if c.m5 else 'trim')
    s.stations['mirror'] = outer


def floor(s,front,rear):
    # Span the full width between liner walls, without a redundant seam
    # down the middle. Keep the steering envelope open below all four wells.
    def span(p):
        x,h,z = p
        return [(-x,h,z),p]
    for lower,foot in (front,rear):
        sill,lip,inside,outside,corner,end = lower
        s.band(span(inside),span(outside),'trim',full=True)
        s.face('trim',*span(outside),foot[0],full=True)
        s.fan('trim',outside,corner,end,*foot[-2::-1])
        s.face('trim',inside,lip,sill)
    a,b = front[0],rear[0]
    s.band(span(a[2]),span(b[2]),'trim',full=True)
    s.band([a[2],a[0]],[b[2],b[0]],'trim')


def body(c):
    skin = Panels()
    cowl,screen,belt = glasshouse(skin,c)
    front,rear = flanks(skin,c,belt)
    chin = bonnet(skin,c,front,cowl,belt)
    heel = boot(skin,c,rear,screen,belt)
    floor(skin,chin,heel)
    skin.physics['body'] = [
        [-c.aft/1000,0,1.056],[-2.415,.718,1.023],[-1.921,.872,.97],
        [-1.444,.923,.987],[-1.03,.906,1.018],[.739,.906,.95],
        [1.444,.923 if c.m5 else .9105,.817],[1.875,.89 if c.m5 else .878,.786],
        [2.051,.798,.741],[c.nose/1000,0,.511]]
    return skin


def family_module(cars,out):
    """Store each shared panel once. The renderer still sees ordinary
    per-car xyz and material indices, with the same winding as Blender."""
    def block(name,triangles,coords,inherit=()):
        start = len(coords)
        groups = {}
        for tag,tri in triangles:
            groups.setdefault(tag,[]).extend(coords.setdefault(p,len(coords)) for p in tri)
        xyz = [v for p,i in coords.items() if i>=start for v in p]
        arrays = dict(xyz=xyz,**groups)
        rows = ['...e60'] if inherit else []
        for tag,values in arrays.items():
            base = 'e60.'+tag if tag in inherit else None
            rows.append(tag+':'+js_array(values,15 if tag=='xyz' else 24,base))
        return name+'={\n  '+',\n  '.join(rows)+'\n};\n',arrays.keys()

    shells = []
    for c in cars:
        groups,physics = build_mesh(c,c.folder,out,body,'BMW E60',limit=1500)
        # Rotate to a stable first vertex, never reverse winding.
        triangles = [(tag,min((a,b,c),(b,c,a),(c,a,b)))
                     for tag,tris in groups.items() for a,b,c in tris]
        assert len(triangles)==len(set(triangles)), 'Duplicate triangles'
        shells.append((triangles,physics))
    (a,first),(b,second) = shells
    shared = set(a).intersection(b)
    for tag in ('head','tail','frame','glass'):
        assert {tri for k,tri in a if k==tag}=={tri for k,tri in b if k==tag}, tag
    coords = {}
    module,keys = block('const e60',(face for face in a if face in shared),coords)
    common = {k:v for k,v in first.items() if second[k]==v}
    def fields(values):
        return ',\n  '.join(k+':'+json.dumps(v,separators=(',',':')) for k,v in values.items())
    module += 'const saloon={\n  archLiners:true,\n  '+fields(common)+'\n};\n'
    print('Shared E60 triangles:',len(shared))
    for c,(triangles,physics) in zip(cars,shells,strict=True):
        variant = (face for face in triangles if face not in shared)
        name = 'export const '+c.key
        module += block(name+'Mesh',variant,coords.copy(),keys)[0]
        module += name+'Shape={\n  ...saloon,mesh:'+c.key+'Mesh,sill:'+str(c.sill/1000)+',\n  '
        module += fields({k:v for k,v in physics.items() if k not in common})+'\n};\n'
    return module


if __name__ == '__main__':
    out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    mesh = '// E60 LCI · reference/blueprints/BMW-E60-535d/docs/model.py · mm\n'
    mesh += family_module([config(False),config(True)],out)
    (out/'e60-mesh.mjs').write_text(mesh)
