"""Mazda RX-8 SE3P. Run via tools/blender-bg.py -P model.py -- output [body ID].
Coordinates in millimetres: X right in front elevation, Y up, Z forward.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parent))
from versions import profiles,version,drawing_2003

args = sys.argv[sys.argv.index('--')+1:]
car = args[1] if len(args)>1 else 'rx8'
code,label = profiles[car]
folder,record,_,_,finish = version(car)
out = Path(args[0]).resolve()/car
out.mkdir(parents=True,exist_ok=True)
mazdaspeed = car=='rx8ms'
rs = car=='rx8rs'
facelift = car=='rx8s08' or rs
axle,height = 1350,1340
length = round(record['spec']['bodyLength']*1000)
front = 2190 if facelift else 2180
rear = length-front
q = math.pi/2
views = []
for name,rotation,location in [
    ('front',(q,0,0),(0,2.6,0)), ('rear',(q,0,2*q),(0,-2.6,0)),
    ('side',(q,0,q),(-1.2,0,0)), ('top',(0,0,q),(0,0,-.05))
]:
    (x,y,_,_),u,v,scale = drawing_2003[name]
    views.append((name,u-x,v-y,scale,rotation,location))
if facelift:
    # 0310.pdf p.1, MediaBox, 7 px/pt. Do not include the front plate
    # bracket in the 4470 mm bumper-to-bumper dimension.
    views = [
        ('front',458.42,660.82,790.18/1.770,(q,0,0),(0,2.6,0)),
        ('rear',458.42,646.88,795.84/1.770,(q,0,2*q),(0,-2.6,0)),
        ('side',1017.18,632.82,1207.66/2.700,(q,0,q),(-1.2,0,0)),
        ('top',38.76+1992.24*front/length,435.5,1992.24/4.470,(0,0,q),(0,0,-.05))
    ]


def reference_planes(scene):
    refs = bpy.data.collections.new(label+' • Reference')
    scene.collection.children.link(refs)
    for name,u,v,scale,angles,location in views:
        pic = bpy.data.images.load(str(folder/(name+'.png')))
        w,h = pic.size
        ref = bpy.data.objects.new(name, None)
        refs.objects.link(ref)
        ref.empty_display_type = 'IMAGE'
        ref.data = pic
        ref.location = location
        ref.rotation_euler = angles
        ref.empty_image_offset = (-u/w, v/h-1)
        ref.empty_display_size = max(w,h)/scale
        ref.empty_image_depth = 'BACK'
        ref.empty_image_side = 'FRONT'
        ref.show_empty_image_perspective = False
        ref.show_empty_image_only_axis_aligned = True
        ref.hide_render = ref.hide_select = True
        ref.color[3] = .62
    return refs


def flatten_panels(vertices,faces,materials,anchors):
    """Enforce coplanarity on the control cage, before triangulation.
    A nonplanar quad spans a tetrahedron. Project the signed volumes to
    zero with a least-norm correction shared by all incident panels.
    """
    original = np.asarray(list(vertices),dtype=float)
    panels = [ids for ids,tag in zip(faces,materials)
              if len(ids)==4 and tag in ('paint','head','tail','roof','frame')
              and np.all(original[ids,0]>=0)]
    points = original.copy()
    mobility = np.ones_like(points)
    for i,(x,y,z) in enumerate(original):
        if (x,y,z) in anchors or x>=878 or z in (front,-rear) or y==height:
            mobility[i]=0
        if x==0:
            mobility[i,0]=0
        if x>=848 and abs(z)>900:
            mobility[i]*=.75
    index = np.arange(len(panels))[:,None,None]
    columns = 3*np.array(panels)[...,None]+np.arange(3)
    jac = np.zeros((len(panels),points.size))
    for _ in range(10):
        a,b,c,d = points[panels].transpose(1,0,2)
        u,v,w = b-a,c-a,d-a
        gb,gc,gd = np.cross(v,w),np.cross(w,u),np.cross(u,v)
        gradient = np.stack((-(gb+gc+gd),gb,gc,gd),axis=1)
        jac[index,columns] = gradient*mobility[panels]
        error = np.einsum('ij,ij->i',gd,w)
        scale = np.maximum(np.linalg.norm(jac,axis=1),1)
        jac /= scale[:,None]
        weight = np.linalg.solve(jac@jac.T+1e-9*np.eye(len(jac)),error/scale)
        delta = (jac.T@weight).reshape(points.shape)*mobility
        points -= delta
        if np.max(np.abs(delta))<1e-6:
            break
    # Fail if the solver drifts outside the drawing's pick uncertainty
    # or a panel still has depth across its diagonal after rounding.
    drift = np.linalg.norm(original-points,axis=1)
    i = int(drift.argmax())
    assert drift[i] < 25, ('panel drift',original[i],points[i])
    a,b,c,d = np.round(points[panels],3).transpose(1,0,2)
    normal = np.cross(b-a,c-a)
    height_error = np.abs(np.einsum('ij,ij->i',normal,d-a))/np.linalg.norm(normal,axis=1)
    assert np.max(height_error)<.02, ('warped panel',np.max(height_error))
    result = {}
    for i,v in enumerate(original):
        b = points[vertices[abs(v[0]),v[1],v[2]]]
        result[tuple(v)] = tuple(np.round(b*([-1,1,1] if v[0]<0 else [1,1,1]),3))
    return result


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 125 if facelift else 150
    vertices, faces, materials = {}, [], []
    def face(group, *points, sides=(1,-1)):
        for side in sides:
            ids = []
            for x,y,z in points:
                p = tuple(round(a,3) for a in (x*side,y,z))
                if not ids or vertices.get(p) != ids[-1]:
                    ids.append(vertices.setdefault(p,len(vertices)))
            if ids[0] == ids[-1]:
                ids.pop()
            if len(ids) >= 3:
                assert len(set(ids)) == len(ids), points
                faces.append(ids)
                materials.append(group)

    def fan(group, pole, *chain):
        for a,b in zip(chain,chain[1:]):
            face(group,pole,a,b)

    def paint(*p):
        face('paint',*p)
    def strip(group,a,b):
        assert len(a)==len(b)
        for i in range(len(a)-1):
            face(group,a[i],a[i+1],b[i+1],b[i])

    def turn(a,b,c,d):
        # Two facets meeting on the ridge a-c at a change of section.
        paint(a,b,c)
        paint(a,c,d)

    def loop(points):
        return points+[points[0]]

    def bridge(tag,a,b):
        strip(tag,loop(a),loop(b))

    def band(tag,*rows):
        for a,b in zip(rows,rows[1:]):
            strip(tag,a,b)

    # Stations run from the bumper to the door on both axles. The return
    # rolls out to the lip, then in over the shoulder of the pontoon.
    marker = []
    def arch(sign):
        def row(data):
            return [(x,h,sign*(axle+d)) for x,h,d in data]
        lip = row([
            (815,196,382),(855,339,382),(870,467,360),(879,570,302),
            (883,651,220),(885,701,117),(885,719,0),
            (885,701,-117),(883,651,-220),(878,570,-302),
            (869,467,-360),(850,339,-382),(808,207,-382)])
        # Reserve the inner shoulder swept by a 235 tyre at full lock,
        # including the 40 mm lowering setting. Keep the rear cut lower.
        if sign>0:
            rise = [0,0,4,11,12,11,10,11,12,11,4,0,0]
            spread = [0,0,4,8,11,6,0,-6,-11,-8,-4,0,0]
            lip = [(x,h+dy,z+dz) for (x,h,z),dy,dz in zip(lip,rise,spread)]
        roll = row([
            (805,196,417),(844,338,417),(864,477,393),(870,593,330),
            (873,687,240),(873,744,127),(873,764,0),
            (873,744,-127),(873,687,-240),(869,593,-330),
            (857,477,-393),(827,332,-417),(803,208,-417)])
        edge = row([
            (790,196,447),(820,330,450),(825,495,436),(829,616,360),
            (815,736,257),(792,808,143),(792,847,0),
            (786,828,-162),(796,758,-301),(809,651,-420),
            (803,484,-482),(782,309,-510),(770,210,-510)])
        if sign<0:
            edge = row([
                (764,230,493),(783,360,493),(795,512,473),(807,625,409),
                (816,717,282),(820,779,159),(812,801,0),
                (807,778,-159),(813,719,-288),(820,618,-397),
                (812,484,-460),(782,309,-493),(770,210,-493)])
            # In plan the wing already tapers over the back half of the
            # opening. Tuck the trailing edge in without moving the axle.
            lip[:4] = row([(792,219,382),(832,339,382),(851,467,360),(868,570,302)])
            roll[:5] = row([(784,223,417),(813,338,417),(833,477,393),
                            (852,593,330),(863,687,240)])
        # The taller rear tyre on the 19-inch option and the full steering
        # travel in the workshop manual require extra room at the crown.
        lift = 5 if facelift else 3 if sign>0 else 0
        if lift:
            lip = [(x,h+dh,z) for (x,h,z),dh in zip(lip,[0,0,1,2,lift,lift,lift,lift,lift,2,1,0,0])]
        if facelift:
            # Trailing outer lip and corner are visibly fuller in plan.
            if sign>0:
                edge[:3] = row([(807,196,447),(828,329,450),(837,506,436)])
                edge[9] = (801,645,937)  # return above the swept exit
            else:
                edge[:3] = row([(789,236,493),(808,358,493),(811,513,473)])
            edge[-2:] = row([(817,310,-493),(831 if rs else 805,184 if rs else 218,-493)])
        if not facelift and not mazdaspeed:
            edge[-1] = row([(805,208,-499)])[0]
        if mazdaspeed:
            edge[0] = row([(786,164,447)])[0] if sign>0 else row([(759,180,493)])[0]
            edge[-1] = row([(821,155,-493)])[0]
        # Retain the crown highlight. The roll fades into the lower arch,
        # so the returns and the sill no longer end in three thin strips.
        roll[:4] = edge[:4]
        roll[-3:] = edge[-3:]
        if sign>0 and not facelift:
            marker.extend((edge[2:4],lip[2:4]))
        if (facelift or mazdaspeed) and sign<0:
            edge[4] = (826,711,-1637)
            if facelift:
                edge[0] = roll[0] = (776,236,-1841)
        strip('paint',lip[:4],roll[:4])
        turn(lip[3],lip[4],roll[4],roll[3])
        strip('paint',lip[4:11],roll[4:11])
        strip('paint',roll,edge)
        for i in (10,11):
            turn(lip[i],edge[i],edge[i+1],lip[i+1])

        # The inboard liner only needs the tangent points. Allow for the
        # chord at the crown while preserving every exposed lip station.
        support = [0,1,3,5,7,9,11,12]
        inner = [(427,lip[i][1]+(24 if 3<=i<=9 else 0),lip[i][2]) for i in support]
        for j,(a,b) in enumerate(zip(support,support[1:])):
            face('trim',lip[a],lip[a+1],inner[j+1],inner[j])
            if b>a+1:
                face('trim',lip[a+1],lip[b],inner[j+1])
        face('trim',*inner)
        return edge,[edge[0],lip[0],inner[0],inner[-1],lip[-1],edge[-1]]

    f,ff = arch(1)
    r,rr = arch(-1)
    # Each long door facet is ruled from the front to the rear. One
    # sweeping belt line passes through the handle and above the rear arch.
    A,B,D = (773,862,711),(773,923,-730),(749,955,-1584)
    if facelift:
        A,B,D = (773,871,711),(773,944,-730),(749,982,-1584)
    def door(z):
        t = (711-z)/1441
        if rs:
            return [(851,164,z),(875,244,z),(815,293,z),(824,503,z),
                    (824,701+73*t,z),(818,751+73*t,z),(773,871+73*t,z)]
        if mazdaspeed:
            return [(832,155,z),(852,226,z),(795,296,z),(816,487,z),
                    (816,701+61*t,z),(810,751+61*t,z),(773,862+61*t,z)]
        if facelift:
            return [(794,225,z),(834,270,z),(815,293,z),(824,503,z),
                    (824,701+73*t,z),(818,751+73*t,z),(773,871+73*t,z)]
        return [(816,207,z),(861,259,z),(785,301,z),(816,487,z),
                (816,701+61*t,z),(810,751+61*t,z),(773,862+61*t,z)]

    front_door,back_door = door(A[2]),door(B[2])
    strip('paint',front_door[:5],back_door[:5])
    strip('paint',front_door[5:],back_door[5:])
    # The front door grip lies just forward of the shut line at Z=-430.
    def grip(z,h):
        return (824 if facelift else 816)-.12*h,701+(73 if facelift else 61)*(711-z)/1441+h,z
    handle = [grip(z,h) for z,h in [(-145,9),(-329,9),(-329,41),(-145,41)]]
    bridge('paint',[front_door[4],back_door[4],back_door[5],front_door[5]],handle)
    face('trim',*handle)
    if facelift:
        # A swept triangular exit replaces the vertical gill for 2008.
        # Its upper return carries the bright repeater.
        top = (817,699,958)
        point = (805,619,891)
        back_tip = (821,701,760)
        inboard = (816,679,887)
        paint(f[11],front_door[1],front_door[2])
        turn(f[11],front_door[2],front_door[3],f[10])
        turn(f[10],front_door[3],point,f[9])
        paint(f[9],point,top)
        face('grille',top,point,inboard)
        face('grille',point,inboard,back_tip)
        face('surround',top,inboard,back_tip)
        turn(point,front_door[3],front_door[4],back_tip)
        paint(f[9],top,f[8])
        paint(top,back_tip,f[8])
        paint(f[8],back_tip,front_door[4])
    else:
        # The slit runs back as it descends. Its curved edge follows the
        # trailing side of the front flare, not the centre of the door.
        slot = [(777,310,810),(799,474,826),(801,645,850)]
        strip('grille',f[9:12],slot[::-1])
        strip('paint',slot,[front_door[i] for i in (2,3,4)])
        paint(f[9],slot[2],front_door[4])
        paint(f[11],slot[0],front_door[2],front_door[1])
    turn(front_door[1],front_door[0],f[12],f[11])
    if not facelift:
        paint(f[8],f[9],front_door[4])
    paint(f[8],front_door[4],front_door[5])
    turn(f[8],front_door[5],A,f[7])
    # Back rocker has the same kick-up, without an outlet.
    turn(r[12],r[11],back_door[1],back_door[0])
    paint(r[11],back_door[1],back_door[2])
    strip('paint',r[9:12],back_door[2:5][::-1])
    turn(r[8],r[9],back_door[4],back_door[5])
    turn(back_door[5],B,r[7],r[8])

    # The floor retreats under the sill. Its edges meet both wheel tubs.
    floor_f,floor_r = (628,sill,711),(628,sill,-730)
    face('trim',floor_f,front_door[0],back_door[0],floor_r)
    face('trim',floor_f,front_door[0],f[-1])
    face('trim',floor_r,back_door[0],r[-1])
    for floor,edge in [(floor_f,ff),(floor_r,rr)]:
        fan('trim',floor,*edge[3:])
    face('trim',floor_f,floor_r,rr[3],ff[3])

    def base(row,edge):
        center = (0,sill,edge[2][2])
        fan('trim',center,*row,*edge[:3])
        return center
    # The lower nose is widest above the air dam. Keep its plan sweep
    # distinct from both the back-swept lights and the leading bonnet seam.
    if facelift or mazdaspeed:
        # The intercooler-sized openings of the MS kit are nearly square.
        # The facelift wraps its ducts around the corners below the headlamps.
        if mazdaspeed:
            lip = [(0,156,2167),(300,153,2135),(450,151,2075),
                   (619,150,2008),(767,152,1895),f[0]]
            sill_top = [(0,243,2160),(308,237,2115),(452,224,2056),
                        (626,223,1980),(776,222,1871),f[1]]
            mouth = [(0,253,2148),(319,253,2104),(366,272,2092),
                     (424,467,2090),(412,493,2095),(262,502,2145),(0,507,front)]
            duct = [(492,246,2028),(631,247,1972),(741,252,1889),
                    (753,435,1892),(642,447,1972),(491,451,2053)]
            strip('paint',lip,sill_top)
        else:
            lip = [(0,189,2142),(272,187,2115),(456,188,2090),
                   (647,191,1989),(788,194,1881),f[0]]
            sill_top = [(0,277,2174),(295,277,2139),(455,284,2080),
                        (635,288,1985),(785,295,1880),f[1]]
            mouth = [(0,302,2157),(276,330,2119),(351,365,2112),
                     (463,522,2099),(451,555,2108),(267,552,2163),(0,551,front)]
            duct = [(440,322,2070),(628,308,1985),(769,321,1882),
                    (824,542,1807),(668,537,1998),(530,480,2075)]
            if rs:
                # Separated flat blade on either side of the swept black chin.
                splitter = [(0,206,2170),(308,210,2135),(466,217,2107),
                            (654,218,2012),(801,221,1894),f[0]]
                strip('trim',lip[:3],splitter[:3])
                strip('trim',splitter[:3],sill_top[:3])
                strip('trim',lip[2:],splitter[2:])
                strip('paint',splitter[2:],sill_top[2:])
            else:
                strip('paint',lip,sill_top)
        base_f = base(lip[:-1],ff)
        recess = [(x*.968,410+(y-410)*.90,z-48) for x,y,z in mouth]
        strip('trim',mouth,recess)
        strip('grille',recess[:4],recess[3:][::-1])
        strip('paint',sill_top[:3],mouth[:3])
        throat = [(x-9,394+(y-394)*.84,z-32) for x,y,z in duct]
        if mazdaspeed:
            bridge('trim',duct,throat)
            strip('grille',throat[:3],throat[3:][::-1])
        else:
            # A shallow white bar, at the top of the duct. Non-fog trims use
            # the same planar fill in the grille finish.
            a,b,c,d,e,g = throat
            def between(a,b,t):
                return tuple(x+(y-x)*t for x,y in zip(a,b))
            l,m,n = between(g,a,.24),between(e,b,.27),between(d,c,.26)
            strip('trim',duct[:3],throat[:3])
            strip('trim',duct[3:],throat[3:])
            for i,j,p in [(2,3,n),(0,5,l)]:
                face('trim',duct[i],throat[i],p)
                face('trim',duct[i],duct[j],throat[j],p)
            strip('grille',[a,b,c],[l,m,n])
            strip('fog',[l,m,n],[g,e,d])
        strip('paint',sill_top[2:5],duct[:3])
        turn(duct[0],sill_top[2],mouth[2],mouth[3])
        paint(duct[0],mouth[3],duct[-1])
        paint(duct[2],sill_top[4],f[1])
        turn(duct[2],f[1],f[2],duct[3])
    else:
        # 2003 bumper. The narrow upper grille sits above a separate,
        # much wider cooling slot. Both ends of the chin turn up into it.
        lip = [(0,184,2112),(303,185,2077),(527,193,2018),
               (652,196,1954),(764,196,1831),f[0]]
        sill_top = [(0,276,2162),(243,282,2125),(424,289,2071),
                    (558,300,2019),(746,303,1877),f[1]]
        strip('paint',lip[2:],sill_top[2:])
        chin = [(0,253,2134),(302,253,2098),(452,241,2041)]
        strip('grille',lip[:3],chin)
        paint(chin[2],lip[2],sill_top[2])
        strip('paint',chin,sill_top[:3])
        base_f = base(lip[:-1],ff)
        mouth = [(0,296,2160),(181,311,2138),(263,338,2118),
                 (334,477,2133),(321,511,2143),(209,516,2168),(0,518,front)]
        recess = [(x*.952,416+(y-416)*.86,z-39) for x,y,z in mouth]
        strip('trim',mouth,recess)
        strip('grille',recess[:4],recess[3:][::-1])
        strip('paint',sill_top[:3],mouth[:3])

        duct = [(407,316,2084),(550,323,2020),(691,350,1939),
                (724,446,1900),(564,429,2044),(449,412,2094)]
        throat = [(x-7,384+(y-384)*.84,z-30) for x,y,z in duct]
        bridge('trim',duct,throat)
        # The small round fog lamp is in the inboard end of each duct.
        face('grille',throat[1],throat[2],throat[3],throat[4])
        def fog_point(angle):
            dx,dy = 34*math.cos(angle),34*math.sin(angle)
            return 481+dx,365+dy,2041-.47*dx+.16*dy
        fog = [fog_point(i*math.pi/3) for i in range(6)]
        surround = [throat[4],throat[5],throat[0],throat[1]]
        for i,(a,b) in enumerate([(1,2),(2,4),(4,5),(5,7)]):
            fan('grille',surround[i],*[(fog+fog)[j] for j in range(a,b+1)],surround[(i+1)%4])
        face('fog',*fog)
        strip('paint',sill_top[2:5],duct[:3])
        turn(duct[0],sill_top[2],mouth[2],mouth[3])
        paint(duct[0],mouth[3],duct[-1])
        paint(duct[2],sill_top[4],f[1])
        paint(duct[2],f[1],f[2],duct[3])

    # Outer boundary of one swept lens. Consecutive sections share their
    # edges with the bonnet and the fender, including at the outer point.
    if facelift:
        # Series II: the outboard marker is now inside the longer headlamp.
        lower = [(440,596,2076),(563,609,1920),(711,630,1815),
                 (801,651,1740),(821,748,1648)]
        upper = [lower[0],(499,688,1912),(643,734,1802),
                 (768,759,1688),lower[4]]
    else:
        # The early lens has a round outer corner, a high, nearly level
        # brow and a low inner tip pointing towards the centre grille.
        lower = [(430,589,2022),(565,600,1909),(683,612,1828),
                 (749,631,1767),(782,714,1675)]
        upper = [lower[0],(509,687,1924),(628,711,1832),
                 (739,728,1732),lower[4]]
    strip('head',lower,upper)
    brow = ([(0,684,2110),(303,679,2043),(391,672,1998)] if facelift else
            [(0,663,2075),(277,658,2034),(410,658,1988)])
    strip('paint',mouth[4:][::-1],brow)
    turn(brow[2],upper[1],lower[0],mouth[4])
    paint(mouth[4],lower[0],mouth[3])
    paint(mouth[3],lower[0],duct[5])
    turn(duct[5],duct[4],lower[1],lower[0])
    turn(duct[4],duct[3],lower[2],lower[1])
    paint(duct[3],lower[2],lower[3])
    paint(duct[3],lower[3],f[2])
    turn(f[2],lower[3],lower[4],f[3])

    # The central rise forms the rotor-shaped ridge visible in plan.
    cowl = [(0,887,987),(291,878,953),(493,859,879),(692,850,732)]
    if facelift:
        cowl = [(0,912,1006),(291,901,971),(493,886,890),(692,866,732)]
    prow = [(0,763,1762),(219,755,1742),(447,741,1708),(588,724,1612)]
    paint(brow[0],brow[1],prow[1],prow[0])
    paint(brow[1],brow[2],prow[2],prow[1])
    turn(brow[2],upper[1],upper[2],prow[2])
    turn(prow[2],upper[2],upper[3],prow[3])
    crest = (708,762,1617)
    paint(prow[3],upper[3],crest)
    turn(upper[4],f[4],crest,upper[3])
    paint(upper[4],f[3],f[4])

    # Low valley between the hood and the arch crown.
    middle = [(0,840,1350),(231,825,1350),(436,810,1350),(643,787,1350)]
    point = (0,804,1595)
    paint(prow[0],point,prow[1])
    paint(point,prow[1],middle[1])
    paint(point,middle[1],middle[0])
    # Carry the trough along the inside of the wing back to the A-pillar.
    aft = [(0,868,1154),(263,857,1154),(464,840,1154),(711,798,1154)]
    strip('paint',prow[1:],middle[1:])
    band('paint',middle,aft,cowl)
    paint(prow[3],crest,f[5],middle[3])
    paint(crest,f[4],f[5])
    paint(middle[3],f[5],f[6])
    paint(middle[3],f[6],f[7],aft[3])
    turn(aft[3],f[7],A,cowl[3])
    # The lower surround and both sleeves are part of this shell. The
    # eight edges of the hole continue into the pipe, with no cap behind it.
    tip = record['exhaust']['tips'][0]
    def valance(x,y):
        if facelift:
            return x,y,-2150+.35*(x-500)-.14*(y-400)
        return x,y,-2168+.32*(x-500)-.31*(y-436)

    def ring(offset,depth):
        points = []
        for i in range(8):
            x = tip['x']+(tip['rx']+offset)*math.cos(math.pi*i/4)
            y = tip['y']+(tip['ry']+offset)*math.sin(math.pi*i/4)
            points.append(valance(x,y) if depth is None else (x,y,depth-tip['depth']))
        return points

    tube,bore,stop = ring(0,0),ring(-5,8),ring(-5,102)
    if facelift:
        rim = [valance(x,y) for x,y in [(741,301),(712,397),(651,435),(528,394),
                                         (494,313),(485,249),(613,216),(724,228)]]
        root = ring(0,None)
        # The red reflector has a short flat top and an almost horizontal
        # underside. It shares the top edge of the recess with the paint.
        for i in (0,3,4,5,6,7):
            j = (i+1)%8
            face('trim',rim[i],rim[j],root[j],root[i])
        shoulder = valance(554,433)
        face('red',rim[1],rim[2],shoulder,rim[3])
        face('trim',rim[1],rim[3],root[2])
        for i in (1,3):
            face('trim',rim[i],root[2],root[i])
    else:
        # Continuous Series I valance. The aluminium tips sit within dark
        # trapezoidal wells, separated from the centre vent by raked ribs.
        rim = [valance(x,y) for x,y in [(737,350),(705,424),(625,453),(539,449),
                                         (504,349),(462,240),(614,253),(733,275)]]
        well = [valance(x,y) for x,y in [
            (708,345),(682,404),(623,426),(562,419),
            (534,350),(506,271),(613,279),(703,300)]]
        pocket = [(x,y,z+24) for x,y,z in well]
        root = ring(0,104)
        bridge('grilleSide',rim,pocket)
        bridge('grille',pocket,root)
    # A shadowed sleeve with a polished rolled lip. Only the annulus
    # catches the light when viewed obliquely from the quarter panel.
    bridge('trim',root,tube)
    bridge('metal',tube,bore)
    bridge('grille',bore,stop)
    face('grille',*stop)
    if facelift:
        # Two isolated exhaust pockets flank a painted apron, below a
        # sloped number plate recess. Only the undertray spans both pipes.
        lower_rear = [(0,212,-2134),(300,216,-2121),rim[5],rim[6],rim[7]]
        haunch = [(752,229,-2026),(778,340,-2007),(785,479,-2008)]
        panel = [(0,462,-2257),(276,462,-2240),rim[3],rim[2],rim[1]]
        kick = [(0,299,-2197),(302,306,-2184),rim[4]]
        strip('trim',lower_rear[:3],kick)
        strip('paint',kick,panel[:3])
    else:
        lower_rear = [(0,231,-2127),(391,239,-2104),rim[5],rim[6],rim[7]]
        haunch = [(750,254,-1998),(768,357,-2001),(770,483,-2019)]
        if mazdaspeed:
            haunch = [(753,166,-2009),(776,324,-2005),(771,468,-1990)]
        panel = [(0,430,-2224),(268,432,-2204),rim[3],rim[2],rim[1]]
        # Body of the deep horizontal vent. Its lower lip rolls up at the
        # exhaust dividers. The Japanese centre insert is dark.
        beam = [(0,373,-2174),(61,370,-2172),(460,365,-2125),rim[4]]
        trough = [(0,266,-2122),(392,274,-2105),(435,294,-2098)]
        face('trim',panel[0],panel[1],beam[1],beam[0])
        face('trim',panel[1],beam[1],beam[2],panel[2])
        face('grilleSide',panel[2],beam[2],rim[4])
        face('grilleSide',beam[0],beam[1],trough[0])
        face('grille',beam[1],beam[2],trough[1],trough[0])
        face('grille',trough[1],beam[2],trough[2])
        strip('trim',lower_rear[:3],trough)
        face('grilleSide',trough[2],rim[5],rim[4],beam[2])
    base_r = base(lower_rear+haunch[:1],rr)
    face('trim',base_f,ff[2],ff[3],rr[3],rr[2],base_r)
    if facelift:
        plate = [(0,648,-rear),(354,648,-2254)]
        opening = [*panel[:2],plate[1],plate[0]]
    else:
        plate = [(0,623,-rear),(310,623,-2232)]
        opening = [(0,463,-2238),(264,463,-2218),plate[1],plate[0]]
    if not facelift:
        strip('paint',panel[:2],opening[:2])
    inset = [(x*.94,539+(h-539)*.95,z+45) for x,h,z in opening]
    strip('paint',opening,inset)
    face('grille',*inset)
    corner = [*plate,(510,623,-2179),(640,623,-2132),(730,623,-2062),(772,623,-1950),r[3]]
    if facelift:
        corner = [*plate,(510,650,-2206),(645,651,-2142),(742,655,-2050),(791,663,-1947),r[3]]
    if not facelift:
        paint(panel[1],opening[1],plate[1])
    paint(panel[1],panel[2],corner[2],corner[1])
    if facelift:
        turn(panel[2],shoulder,corner[3],corner[2])
        paint(shoulder,panel[3],corner[3])
    else:
        turn(panel[2],panel[3],corner[3],corner[2])
    paint(panel[3],panel[4],corner[3])
    paint(panel[4],corner[3],corner[4])
    strip('paint',haunch,r[:3])
    paint(haunch[2],r[2],r[3],corner[5])
    paint(haunch[2],corner[4],corner[5])
    if mazdaspeed:
        # MS rear apron turns forward just below the exhaust cutout.
        edge = (722,173,-2115)
        return_lip = (762,178,-2039)
        face('trim',rim[7],edge,return_lip,haunch[0])
        paint(rim[0],haunch[1],return_lip,edge)
        paint(haunch[1],haunch[0],return_lip)
        paint(rim[0],edge,rim[7])
    else:
        turn(rim[0],haunch[1],haunch[0],rim[7])
    turn(rim[0],rim[1],haunch[2],haunch[1])
    paint(rim[1],corner[4],haunch[2])
    ledge = [(0,667,-2247),(315,667,-2224),(507,667,-2175),
             (639,667,-2125),(729,667,-2055),(771,667,-1947),(805,667,-1798)]
    seam = [(0,704,-2197),(370,704,-2178),(460,704,-2161),
            (610,704,-2110),(707,704,-2030),(766,704,-1924)]
    if facelift:
        ledge = [(0,692,-2272),(339,692,-2248),(508,692,-2197),
                 (645,692,-2134),(741,692,-2040),(789,694,-1939),(813,694,-1794)]
        seam = [(0,716,-2205),(370,716,-2196),(450,716,-2184),
                (595,716,-2145),(710,720,-2082),(766,722,-1941)]
    strip('paint',corner,ledge)
    strip('paint',ledge[:2],seam[:2])
    paint(ledge[1],seam[1],seam[2])
    strip('paint',ledge[1:4],seam[2:5])
    paint(ledge[4],seam[4],ledge[3])
    paint(ledge[4],ledge[5],seam[5],seam[4])
    paint(r[3],ledge[6],r[4])
    return_edge = (795,713,-1797)
    paint(ledge[5],seam[5],return_edge,ledge[6])
    paint(ledge[6],return_edge,r[4])

    # Boot lid and lamp wrap. The outer lamp ends short of the rear arch.
    low = [(376,760,-2149),(464,761,-2139),(611,765,-2087),
           (700,786,-1983),(743,835,-1876)]
    high = [(413,877,-2138),(461,906,-2122),(610,917,-2071),
            (699,911,-1950),(740,882,-1838)]
    if facelift:
        low = [(371,768,-2183),(431,770,-2179),(556,771,-2149),
               (680,785,-2063),(743,836,-1884)]
        # Both LED carriers lean forward at 1:12. Keeping this slope
        # constant makes each ring planar through Blender triangulation.
        edges = [(x,h,z+(h-y)/12) for (x,y,z),h in zip(low[1:4],(904,929,925))]
        high = [(399,858,-2172), *edges, (741,884,-1846)]
        # Two round LED lamps share a dark carrier on each side. Inset the
        # octagons in the two centre facets so each lens is a closed cutout.
        strip('trim',low[:2],high[:2])
        strip('trim',low[3:],high[3:])
        for j in (1,2):
            a,b,c,d = low[j],low[j+1],high[j+1],high[j]
            ring = []
            for n in range(8):
                q = (n+4.5)*math.pi/4
                u,v = .5+.479*math.cos(q),.504+.391*math.sin(q)
                ring.append(tuple((1-v)*((1-u)*s+u*t)+v*((1-u)*x+u*y)
                                  for s,t,x,y in zip(a,b,d,c)))
            # Starting just above/below the four diagonals keeps the infill
            # entirely outside the illuminated area.
            for k,p in enumerate([a,b,c,d]):
                i = 2*k
                face('trim',p,ring[i],ring[i+1])
                face('trim',p,[b,c,d,a][k],ring[(i+2)%8],ring[i+1])
            xyz = np.round(ring,3)
            normals = np.cross(xyz[2]-xyz[0],xyz[4]-xyz[0])
            assert np.max(np.abs((xyz-xyz[0]) @ normals))/np.linalg.norm(normals)<.005
            face('tail',*ring)
    else:
        strip('tail',low[:4],high[:4])
        face('tail',low[3],low[4],high[3])
        face('tail',high[3],low[4],high[4])
    strip('paint',seam[1:4],low[:3])
    turn(seam[3],seam[4],low[3],low[2])
    turn(seam[4],seam[5],low[4],low[3])
    deck = [(0,976,-2143),(354,965,-2126),(537,956,-2078),
            (666,945,-2009),(724,932,-1923)]
    if facelift:
        deck = [(0,999,-2165),(354,987,-2144),(539,974,-2108),
                (666,966,-2042),(731,945,-1918)]
    paint(seam[0],seam[1],low[0],(0,740,-2184))
    paint((0,740,-2184),low[0],high[0],(0,840,-2170))
    paint((0,840,-2170),high[0],deck[1],deck[0])
    paint(deck[1],high[0],high[1])
    strip('paint',high[1:3],deck[1:3])
    turn(deck[2],deck[3],high[3],high[2])
    turn(deck[3],deck[4],high[4],high[3])
    waist = (777,873,-1774)
    paint(return_edge,seam[5],low[4])
    turn(low[4],high[4],waist,return_edge)
    paint(waist,high[4],deck[4])

    # The shoulder continues above the wheel opening into the rear corner.
    rear_belt = [(804,838,-1080),(798,850,-1350),(787,862,-1590)]
    strip('paint',r[7:4:-1],rear_belt)
    paint(r[5],rear_belt[2],r[4])
    turn(waist,return_edge,r[4],rear_belt[2])
    paint(rear_belt[2],waist,deck[4])
    paint(B,r[7],rear_belt[0])
    paint(B,rear_belt[0],rear_belt[1],D)
    paint(D,rear_belt[1],rear_belt[2])
    paint(D,rear_belt[2],deck[4])
    back = [(0,999,-1772),(338,994,-1745),(525,982,-1680),(620,971,-1575)]
    if facelift:
        back = [(0,1023,-1772),(338,1019,-1745),(525,1007,-1680),(620,990,-1575)]
    strip('paint',back,deck[:4])
    paint(D,back[-1],deck[3],deck[4])
    # The roof crown has a broad plateau. The side-window return is
    # nearly upright above the short rear door. No pillar crosses the pane.
    wind = [(0,1096,576),(329,1088,536),(508,1075,456),(632,1052,369)]
    header = [(0,1264,182),(319,1257,155),(466,1244,118),(562,1223,51)]
    apex = [(0,1320,-98),(320,1314,-98),(495,1295,-98),(577,1269,-98)]
    crown = [(0,1340,-434),(329,1334,-434),(506,1315,-434),(590,1289,-434)]
    rail = [(0,1336,-790),(331,1330,-790),(507,1311,-790),(590,1285,-790)]
    header_r = [(0,1289,-1198),(330,1283,-1184),(491,1268,-1142),(562,1246,-1060)]
    screen = [(0,1150,-1505),(335,1144,-1477),(507,1132,-1419),(591,1114,-1325)]
    if facelift:
        wind = [(0,1093,569),(329,1087,522),(508,1071,441),(632,1047,365)]
        header = [(0,1274,156),(319,1268,132),(466,1253,85),(562,1226,19)]
        apex = [(0,1325,-134),(320,1319,-134),(495,1300,-134),(577,1274,-134)]
    band('glass',cowl,wind,header)
    band('roof',header,apex,crown,rail,header_r)
    band('glass',header_r,screen,back)
    outline = [A,cowl[-1],wind[-1],header[-1],apex[-1],crown[-1],rail[-1],
               header_r[-1],screen[-1],back[-1],D,B]
    w = [(762,882,627),(731,951,516),(678,1064,318),(633,1160,101),
         (612,1220,-111),(607,1251,-417),(612,1244,-722),
         (627,1219,-899),(652,1183,-1001),(693,1090,-1030),
         (744,968,-995),(757,942,-864)]
    if facelift:
        w = [(762,886,659),(731,966,511),(678,1078,303),(633,1170,82),
             (612,1228,-119),(607,1254,-417),(612,1239,-722),
             (627,1215,-881),(652,1180,-981),(695,1084,-930),
             (741,990,-831),(756,973,-728)]
    strip('frame',outline[1:10],w[1:10])
    face('frame',outline[1],w[1],w[0])
    face('frame',outline[1],w[0],A)
    face('frame',outline[9],w[9],D)
    face('frame',D,w[9],w[10])
    strip('frame',[D,B,A],[w[10],w[11],w[0]])
    # Sweep from the sill up to the bow. Interior stations keep reflections
    # on the long quarter window continuous without a join at the doors.
    mid = [w[2],(684,1085,-115),(688,1089,-417),(694,1093,-722),w[9]]
    # At the scuttle the bow of the window is slightly concave in
    # elevation. Run the diagonals to the interior instead of clipping it.
    face('glass',w[0],w[1],mid[1])
    face('glass',w[1],w[2],mid[1])
    strip('glass',[w[0],w[11],w[11],w[10]],mid[1:])
    strip('glass',mid,[*w[3:7],w[8]])
    face('glass',w[6],w[7],w[8])

    # Painted shell, reflective face and a short black base seated
    # directly in the door. The leading edge is narrower than the glass.
    mirror = [(x,h,317-.36*(x-821)) for x,h in
              [(816,935),(840,916),(933,920),(958,943),(947,1000),(830,1005)]]
    if facelift:
        mirror = [(x,h,297-.34*(x-821)) for x,h in
                  [(788,968),(814,936),(917,943),(940,963),(937,1036),(792,1033)]]
    cap = [(889+.74*(x-889),968+.74*(h-968),411+.74*(z-292)) for x,h,z in mirror]
    if facelift:
        cap = [(863+.84*(x-863),990+.85*(h-990),411+.74*(z-270)) for x,h,z in mirror]
    face('mirror',*mirror)
    face('housing',*cap)
    strip('housing',mirror[1:]+[mirror[0]],cap[1:]+[cap[0]])
    foot = [(766,855,483),(774,828,469),(774,828,373),(766,855,359)]
    if facelift:
        foot = [(767,865,483),(774,841,469),(774,841,373),(767,865,359)]
    bridge('trim',[cap[0],cap[1],mirror[1],mirror[0]],foot)
    face('trim',*foot)

    # Swept airfoil with an arch under the blade. The inboard and outboard
    # faces of each stand continue directly into the leading/trailing edges.
    # A closed lower pad reaches just below the trunk surface, so the deck
    # remains entirely painted after the complete wing is removed.
    seats = set()
    if rs or mazdaspeed:
        if mazdaspeed:
            stations = [(0,1138,2066,2246),(506,1113,2025,2193),
                        (534,1106,2023,2188),(746,1055,1952,2077)]
            pad = [(472,946,-1918),(526,944,-1918),(526,942,-2043),(472,946,-2043)]
            thickness = 21
        else:
            stations = [(0,1094,2030,2182),(542,1061,1962,2112),
                        (652,1021,1928,2065),(676,1008,1920,2040)]
            pad = [(496,948,-1844),(626,937,-1874),(626,936,-2007),(535,944,-2043)]
            thickness = 17
        def section(x,y,z1,z2):
            return [(x,y-10,-z1),(x,y,-z2),(x,y-thickness,-z2),(x,y-10-thickness,-z1)]
        centre,left,right,end = [section(*p) for p in stations]
        bridge('wing',centre,left)
        if mazdaspeed:
            bridge('wing',right,end)
            face('wing',*end)
        else:
            face('wing',*right)
        strip('wing',[left[3],*left[:3]],[right[3],*right[:3]])
        bridge('wing',[left[3],right[3],right[2],left[2]],pad)
        face('wing',*pad)
        seats = {tuple(map(abs,p)) for p in pad}

    colors = dict(red='e31e32',wing=finish,paint=finish, frame=finish, roof=finish, housing=finish,
                  fog='e6eaed', surround='adb6bc',
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', grilleSide='3c3c42', accent='212832', metal='939ea5')
    mesh = bpy.data.meshes.new(code+' • '+label)
    anchors = front_door+back_door+rim+handle+[f[6],lower[0],lower[4],low[0],low[4],high[4]]
    if mazdaspeed:
        anchors += lip[:-1]
    if facelift:
        anchors += low[1:4]+high[1:4]
    positions = flatten_panels(vertices,faces,materials,{tuple(round(n,3) for n in v) for v in anchors})
    outline,w = ([positions[p] for p in row] for row in (outline,w))
    vertices = {p:i for i,p in enumerate(positions.values())}
    # Cut the repeater into one shoulder facet, using its solved plane.
    if marker:
        (a,b),(c,d) = [[np.array(positions[p]) for p in row] for row in marker]
        for side in (1,-1):
            ids = {vertices[(x*side,y,z)] for x,y,z in (a,b,c,d)}
            index = next(j for j,f in enumerate(faces) if set(f)==ids)
            assert materials[index]=='paint'
            faces.pop(index)
            materials.pop(index)
        def point(p,q,h):
            return p+(q-p)*((h-p[1])/(q[1]-p[1]))
        lo = [point(a,b,545),point(c,d,558)]
        hi = [point(a,b,568),point(c,d,581)]
        def inset(left,right):
            return [left+.10*(right-left),right+.12*(left-right)]
        lo,hi = inset(*lo),inset(*hi)
        bridge('paint',[a,c,d,b],[*lo,*hi[::-1]])
        face('surround',*lo,*hi[::-1])
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,materials):
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'
    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.normal_update()
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bm.normal_update()
    # Fit one quadratic per pane, in its own tangent plane. Using the slope
    # of the same surface at every vertex avoids kinks in reflected lines at
    # long diagonals. Keep the actual curvature in the mesh, including at
    # the outer windscreen stations. Never mix glass with a pillar or roof.
    def pane_normals(faces):
        points = sorted({game(v) for f in faces for v in f.verts})
        normal = np.sum([np.array(f.normal)*f.calc_area() for f in faces],axis=0)
        axis = np.array([normal[0],normal[2],-normal[1]]) / np.linalg.norm(normal)
        across = np.cross([0,1,0],axis)
        across /= np.linalg.norm(across)
        basis = np.array([across,np.cross(axis,across),axis])
        u,v,h = ((points-np.mean(points,axis=0)) @ basis.T).T
        system = np.column_stack((u*u,u*v,v*v,u,v,np.ones_like(u)))
        a,b,c,d,e,_ = np.linalg.lstsq(system,h,rcond=None)[0]
        normals = np.column_stack((-(2*a*u+b*v+d),-(b*u+2*c*v+e),np.ones_like(u))) @ basis
        normals /= np.linalg.norm(normals,axis=1,keepdims=True)
        normals[abs(normals)<1e-9] = 0
        return dict(zip(points,normals))

    glass_normals = {}
    side_panes = set()
    pending = {f for f in bm.faces if kind(f)=='glass'}
    while pending:
        pane = [pending.pop()]
        for f in pane:
            for edge in f.edges:
                for other in edge.link_faces:
                    if other in pending:
                        pending.remove(other)
                        pane.append(other)
        # A side pane never crosses the centreline. Check the signed
        # area of every triangle, including the tapered front corner.
        if min(abs(v.co.x) for f in pane for v in f.verts)>0:
            side_panes.update(pane)
        glass_normals.update(pane_normals(pane))

    triangles = {}
    for f in bm.faces:
        group = kind(f)
        tri = [game(v) for v in f.verts]
        triangles.setdefault(group,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate face',group,tri)
        if group in ('head','tail','mirror'):
            assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
        if group=='roof':
            assert f.normal.z>0, ('folded roof',tri)
        if f in side_panes:
            assert f.normal.x*f.verts[0].co.x>0, ('folded side glass',tri)
        if group=='frame':
            assert f.normal.z>0, ('folded window frame',tri)
    for e in bm.edges:
        assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])

    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    seated = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            if {kind(f),kind(g)}=={'wing','paint'}:
                stand = f if kind(f)=='wing' else g
                assert any(tuple(map(abs,game(v))) in seats for v in stand.verts), 'blade into deck'
                seated.add(stand.calc_center_median().x>0)
                continue
            base = f if kind(f)=='trim' else g
            assert 'trim' in (kind(f),kind(g)) and {kind(f),kind(g)} & {'paint','frame'} and any(
                tuple(map(abs,game(v))) in foot for v in base.verts), (
                'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            contacts.add(base.calc_center_median().x>0)
    assert len(seated)==(2 if seats else 0), 'detached spoiler'
    assert len(contacts)==2, 'detached mirror'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert len(bm.faces)<=1500, code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==885
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    # Blender stores custom normals per face corner, including at the shared
    # glass/frame seam. Zero leaves Blender's flat normal on the other parts.
    corner_normals = [(0,0,0)] * len(mesh.loops)
    for poly in mesh.polygons:
        if poly.material_index == mesh.materials.find('glass'):
            for i in poly.loop_indices:
                point = game(mesh.vertices[mesh.loops[i].vertex_index])
                x,y,z = glass_normals[point]
                corner_normals[i] = (x,-z,y)
    mesh.normals_split_custom_set(corner_normals)
    low = [min(v.co[axis] for v in mesh.vertices) for axis in range(3)]
    high = [max(v.co[axis] for v in mesh.vertices) for axis in range(3)]

    assert abs(high[0]-low[0]-(1.880 if facelift else 1.916))<1e-6
    assert abs(high[1]-low[1]-length/1000)<1e-6, (low,high)
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-height/1000)<1e-6
    obj = bpy.data.objects.new('Mazda '+label,mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2*axle
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.77)
            view.region_3d.view_distance = 6
            view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    # Keep the scene portable when it is moved from the export folder into docs/.
    for ref in refs.objects:
        path = '//../'+ref.name+'.png'
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)

    (out/'draft.json').write_text(json.dumps(triangles))
    return triangles,glass_normals,outline,w


groups,normals,outline,window = build()


def export():
    def number(v):
        return str(int(v)) if v==int(v) else str(v)

    def array(values,stride):
        rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'

    def profile(points):
        return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))

    coords = {}
    lines = []
    for tag,faces in groups.items():
        indices = [coords.setdefault(p,len(coords)) for tri in faces for p in tri]
        lines.append('  '+tag+':'+array(indices,24))
    lines.insert(0,'  xyz:'+array([v for p in coords for v in p],15))
    rows = [f'{coords[p]}:'+json.dumps(normals[p].round(6).tolist(),separators=(',',':'))
            for p in coords if p in normals]
    lines.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
    (out/(car+'-mesh.mjs')).write_text(
        '// 日规 Mazda '+label+'。由 reference/blueprints/Mazda-RX-8-SE3P/docs/model.py 导出。\n'
        '// 顶点单位 mm，车头 +Z，前后轴 Z = ±'+str(axle)+'。车顶和侧窗轮廓单位 m。\n'
        'export const '+car+'Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const '+car+'Roofline='+profile(outline)+';\n'
        'export const '+car+'SideGlass='+profile(window)+';\n')


export()
