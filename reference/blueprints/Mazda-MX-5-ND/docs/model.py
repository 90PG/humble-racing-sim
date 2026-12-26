"""Mazda MX-5 ND. For animation, run roof-motion.mjs in the same output directory first.
Run via tools/blender-bg.py with -- <export directory>.
All control points use game axes in millimetres. Only the windscreen is smooth.
"""
import json
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parent))
from blender_shell import Skin, End, scene_for, plane_height, solve

views = dict(front=(291.5,364,468/1.735), rear=(287.5,371,468/1.735),
             side=(560.5,389,623/2.310),
             top=(42.376+1910*1719.236/3915,449.096,1719.236/3.915))


# Each roof sits below a different deck opening. The deeper RF pocket
# only extends between the wheelhouses to clear both rear tyres.
def roof_bay(skin,shelf,c,arch,front,rear,floor,back=()):
    def other(p):
        return -p[0],p[1],p[2]
    def span(a,b):
        skin.face('trim',a,b,other(b),other(a),full=True)
    span(shelf,front)
    skin.face('trim',shelf,c,front)
    skin.face('paint',front,c,arch)
    skin.face('paint',front,arch,rear)
    a = [(x,h,front[2]) for x,h in floor]
    b = [(x,h,rear[2]) for x,h in floor]
    for u,v,w,y in zip([front]+a,a,[rear]+b,b):
        skin.face('trim',u,v,y,w)
    for lip,row in [(front,a),(rear,b)]:
        centre = [*map(other,reversed(back)),*back] if lip==rear else []
        row_edge = row[:2]
        skin.face('trim',other(lip),*centre,lip,*row_edge,*[other(p) for p in reversed(row_edge)],full=True)
        if len(row)>2:
            span(row[1],row[2])
    span(a[-1],b[-1])


def build(facelift,rf=None):
    """Draw the sheet metal once, with separate bumper inserts for MY24."""
    skin = Skin()
    face, paint, fan = skin.face, skin.paint, skin.fan

    def strip(tag, a, b, loop=False):
        assert len(a)==len(b)
        for i in range(0 if loop else 1, len(a)):
            face(tag,a[i-1],a[i],b[i],b[i-1])

    def bridge(tag,a,b):
        assert len(a)==len(b)
        for i in range(1,len(a)):
            face(tag,a[i-1],a[i],b[i])
            face(tag,a[i-1],b[i],b[i-1])

    def reflect(p):
        return -p[0],p[1],p[2]

    def full(tag, *p):
        face(tag,*p,full=True)

    def panel_depth(p,q,r):
        """Depth z(x,h) of one sheet of metal, in game coordinates."""
        x,y,z = p
        dx,dy,dz = (v-u for u,v in zip(p,q))
        ex,ey,ez = (v-u for u,v in zip(p,r))
        det = dx*ey-dy*ex
        slope = (dz*ey-dy*ez)/det
        rake = (dx*ez-dz*ex)/det
        return lambda a,b: z+(a-x)*slope+(b-y)*rake

    def point(panel,x,h):
        return x,h,panel(x,h)

    def meeting(panel,line,guess):
        """Intersection with a straight segment on the adjoining facet."""
        def distance(t):
            x,y,z = line(t)
            return panel(x,y)-z
        return line(solve(distance,guess))

    # Above the bumper crease each lamp is a cutout, sharing all its edge
    # vertices and the rake of its painted surround. Coordinates are measured
    # on front/rear elevations, then constrained by the two plan views.
    def head(x,h):
        return x,h,1780-.64*(x-400)-1.334*(h-575)

    def surround(border,pane,joins):
        for i,(a,b) in enumerate(zip(joins,joins[1:]+[len(pane)])):
            paint(border[i],*pane[a:b],pane[b%len(pane)],border[(i+1)%len(border)])

    headlights = [head(*p) for p in [(395,570),(548,549),(654,547),(714,572),
                                     (751,639),(622,653),(502,620)]]
    face('head',*headlights)
    hood = [head(*p) for p in [(432,500),(692,500),(804,649),(609,701),(338,615)]]
    surround(hood,headlights,[0,2,4,5,6])
    h0,h1,h2,h3,h4 = hood

    # UK 2016 pp. 8–9: the round lens is almost upright in profile.
    # Sample its exposed arc in the tilted lens plane. Its outer chord
    # meets the light guide, which sweeps forward in two flatter sections.
    cx,cy,cz = 430,716,-1852
    yaw,pitch = map(math.radians,(11,6))
    junction = 35
    radius = 75
    sweep = math.tan(yaw)/math.cos(pitch)
    chord = cx+radius*math.cos(yaw)*math.cos(math.radians(junction))

    def bend_x(h):
        return 600-.22*(h-cy)

    def tail(x,h):
        z = cz+sweep*(x-cx)+math.tan(pitch)*(h-cy)
        z += (1-sweep)*max(x-chord,0)+.35*max(x-bend_x(h),0)
        return x,h,z

    def lens_point(degrees):
        a = math.radians(degrees)
        u,v = radius*math.cos(a),radius*math.sin(a)
        return tail(cx+math.cos(yaw)*u,cy+math.cos(pitch)*v-math.sin(yaw)*math.sin(pitch)*u)

    def bend(h):
        return tail(bend_x(h),h)

    rim = [lens_point(a) for a in (junction,72,108,137,165,195,223,252,288,360-junction)]
    face('tail',*rim)
    lower,knee,tip,upper_lens = bend(670),tail(656,672),tail(682,705),bend(744)
    face('tail',rim[-1],lower,upper_lens,rim[0])
    brow = tail(630,734)
    face('tail',lower,knee,tip,brow,upper_lens)

    inner = tail(361,753)
    t0,t1 = tail(350,700),tail(chord,665)
    t3 = tail(690,711)

    front = End(1,500,[(0,1910),(138,1910),(432,h0[2]),(692,h1[2]),(798,1571.46)],[.132]*4)

    # Separate the plan of the bumper from that of the lid. The top edge
    # curves down around the fender. Project each new station onto its
    # panel, so triangulation cannot add a diagonal reflection.
    rear = End(-1,527,[(501,1923),(597,1850),(703,1706),(787,1573)],[.203]*3)
    crown = [(0,636,-2005),(225,633,-1994.8)]
    shoulder = (297.8,574.8,-1981.08)
    centre_panel = panel_depth(*crown,shoulder)
    rear_corner = rear.point(0,501,524.15)
    fascia = panel_depth(crown[1],shoulder,rear_corner)
    mid = [point(centre_panel,0,536),shoulder,point(fascia,418,530),rear_corner,
           rear.point(1,597,520.06),rear.point(2,703,516.49),rear.point(2,794,510.88)]
    crown.extend([point(fascia,428.3,613.3),point(fascia,533.1,607.6)])
    flank = []
    previous = crown[-1]
    for i,(x,h) in enumerate([(597.7,570.7),(703,554.4),(799,530)],3):
        panel = panel_depth(mid[i],mid[i+1],previous)
        previous = point(panel,x,h)
        flank.append(previous)
    paint(crown[0],crown[1],mid[1],mid[0])
    paint(crown[1],crown[2],crown[3],mid[3],mid[2],mid[1])
    strip('paint',crown[3:]+flank,mid[3:])

    def row(end,xs,h):
        return [end.point(max(0,i-1),x,h) for i,x in enumerate(xs)]
    nose = row(front,[0,138,432,692,798],500)
    chin = row(front,[0,138,432,692,798],173)

    rim_low = [(0,307,-1925),(316,307,-1921),(418,293,-1894),
               rear.point(0,501,284),rear.point(1,597,269),
               rear.point(2,703,266),rear.point(2,756,220)]
    base = [(0,229,-1894),(316,230,-1881),(418,226,-1854),
            (497,224,-1808),(597,219,-1734),(700,203,-1603),(748,198,-1550)]
    bridge('trim',base[:4],rim_low[:4])
    bridge('paint',base[3:],rim_low[3:])
    strip('paint',rim_low[3:],mid[3:])

    # Plate opening, with a sloping outer return and a recessed back.
    opening = [point(centre_panel,0,496),point(centre_panel,225,496),(284,477,-1957),(374,360,-1918)]
    well = [(0,480,-1912),(217,480,-1912),(264,463,-1912),
            (344,354,-1912),(316,316,-1912),(0,316,-1912)]
    paint(*mid[:2],opening[1],opening[0])
    fan('paint',mid[2],mid[1],opening[1],opening[2],opening[3],rim_low[2],rim_low[3],mid[3])
    paint(opening[3],rim_low[1],rim_low[2])
    bridge('paint',opening+[rim_low[1],rim_low[0]],well)
    paint(*well)

    # Continuous central facets on the nose.
    full('paint',reflect(chin[1]),chin[1],nose[1],reflect(nose[1]))
    strip('paint',chin[1:],nose[1:])
    def panel(tag,end,index,points):
        def vertex(x,y):
            return x,y,end.point(index,x,y)[2]+end.sign*3
        full(tag,*(vertex(x,y) for x,y in points))
    panel('grille',front,0,[(-138,246),(138,246),(138,476),(-138,476)])
    front.insert(skin,'grille',[(138,246),(342,279),(432,412),(423,459),(138,476)],3)
    # DRL switches from the lower fascia to the main lamp for ND3. Retain
    # the dark recess without adding a second light or drawing a lamp core.
    slot = [(598,385),(687,344),(690,300)] if facelift else [
        (565,388),(646,374),(691,292),(639,315)]
    front.insert(skin,'grille',slot,3)
    if facelift:
        # Small, one-sided radar cover. Stay on one facet of the grille.
        full('accent',*(front.point(1,x,y)[:2]+(front.point(1,x,y)[2]+7,)
                        for x,y in [(252,324),(349,324),(349,405),(252,405)]))
    full('accent',*((x,y,-1920) for x,y in [(-165,319),(165,319),(165,478),(-165,478)]))
    rear.insert(skin,'grille',[(539,403),(606,376),(682,302),(662,281),(623,306)],3)

    # The nose folds at the tip of the headlamp.
    lip = (0,650,1760)
    full('paint',reflect(nose[1]),nose[1],lip)
    fan('paint',lip,nose[1],h0,h4)

    # The lid folds out into the bumper at the height of the lens.
    slope = panel_depth(crown[1],crown[2],inner)
    # In profile the painted lip obscures just the foot of the round lens.
    outer_lip = (505.5,666,-1868.5)
    corner_panel = panel_depth(crown[2],crown[3],outer_lip)
    crease = point(slope,225,758)
    fold = point(panel_depth(*crown[:2],crease),0,759)
    lid = (0,846,fold[2]+4)
    rake = (lid[2]-fold[2])/(lid[1]-fold[1])
    # One uninterrupted lid between two longitudinal folds. Intersect
    # the three top planes with the upright lip and the lens surround
    # so the trailing edge follows the body without bending the lamps.
    shoulder = rf.shoulder if rf else (616,922,-1317)
    hip = rf.hip if rf else (679.4659,884,-1450)
    belt = (842,754.971,-1407)
    centre = panel_depth(reflect(shoulder),shoulder,lid)
    lip_end = meeting(centre,lambda h:(crease[0],h,crease[2]+(h-crease[1])*rake),847)
    lid_edge = rf.lid_edge(lip_end) if rf else [shoulder]
    aft = lid_edge[-1]
    side = panel_depth(shoulder,hip,lip_end)
    flank_panel = panel_depth(t3,belt,hip)
    corner = meeting(side,lambda h:point(flank_panel,524,h),866)
    t4 = meeting(side,lambda h:tail(chord,h),820)
    t5 = meeting(side,lambda h:tail(420,h),832)
    paint(t4,*rim[:3],t5)
    paint(t5,*rim[2:4],inner)
    paint(lid,lip_end,crease,fold)
    paint(lip_end,t5,inner)
    paint(lip_end,inner,crease)
    paint(inner,*rim[3:6],t0)
    paint(fold,crease,crown[1],crown[0])

    # The painted pocket ends above the bumper crown. Its lower arc
    # crosses the seam between the central sheet and the corner panel.
    # Keep one flat return per edge, all the way back to the lens plane.
    join = solve(lambda x:slope(x,634)-corner_panel(x,634),402)
    pocket = [point(slope,344,708),point(slope,351,679),point(slope,369,653),
              point(slope,join,634),point(corner_panel,452,634),point(corner_panel,493.5,645)]
    border = [t0]
    for i,(line,guess) in enumerate([
            (lambda x:tail(x,682),356),(lambda x:tail(x,664),370),
            (lambda h:tail(406,h),642),(lambda h:tail(456,h),641)]):
        wall = panel_depth(pocket[i],pocket[i+1],border[-1])
        border.append(meeting(wall,line,guess))
    _,heel,corner_in,seat,edge = border

    # Intersect both walls with the lens plane to keep each return flat.
    last_wall = panel_depth(*pocket[-2:],edge)
    def wall_edge(x):
        return meeting(last_wall,lambda h:tail(x,h),646)
    corner_out = meeting(panel_depth(t1,outer_lip,pocket[-1]),wall_edge,472)
    border.append(corner_out)
    paint(t0,*rim[5:7],corner_in,heel)
    paint(corner_in,*rim[6:8],seat)
    paint(seat,*rim[7:9],edge)
    paint(edge,*rim[8:],t1,corner_out)
    paint(crease,inner,*pocket[:4],crown[2],crown[1])
    paint(inner,t0,pocket[0])
    strip('paint',border,pocket)
    paint(corner_out,t1,outer_lip,pocket[-1])
    paint(crown[2],*pocket[3:],outer_lip,crown[3])

    turn = meeting(panel_depth(outer_lip,crown[3],flank[0]),bend,664)
    t2 = meeting(panel_depth(turn,flank[0],flank[1]),lambda h:tail(694,h),651)
    paint(t1,rim[-1],lower,turn)
    paint(turn,lower,knee,tip,t2)
    paint(t2,tip,t3)
    paint(t1,turn,outer_lip)
    strip('paint',[outer_lip,turn,t2],[crown[3],flank[0],flank[1]])

    # Apertures clear both turned 17-inch tyres under 40 mm compression.
    # A short crown supports the shoulder in side view. The flat side of
    # each arch narrows in towards the sill, with a separate rocker plane.
    def wheel(sign):
        def arch(x,h,d):
            return (x,h,sign*(1155+d))
        foot = 173 if sign==1 else 205
        edge = [arch(*p) for p in [
            (797,151,-360),(826,367,-360),(852,574,-286),
            (867.5,679,-118),(867.5,679,118),(852,574,286),
            (829,367,360),(806,foot,360)]]
        # The inner face lies inboard of the tyre at full lock. A wider
        # rectangular crown keeps the walls clear of the steering envelope.
        inner = [arch(409,h,d) for h,d in [(151,-360),(737,-360),(616 if sign==1 else 690,360),(foot,360)]]
        face('trim',*inner)
        # The front hood slopes down. Start the crown at the higher
        # rear corner or the diagonal would dip into a turned tyre.
        crown = 4 if sign==1 else 3
        fan('trim',inner[1],inner[0],*edge[:crown+1],inner[2])
        fan('trim',inner[2],*edge[crown:],inner[3])
        return edge,inner

    f,fw = wheel(1)
    r,rw = wheel(-1)
    # End caps close around the lip, avoiding a separate bumper box.
    def end_side(bottom, upper, edge, outer, tip):
        fan('paint',upper,bottom,edge[7],edge[6],edge[5],tip,outer)
    end_side(chin[4],nose[4],f,h1,h2)
    fan('paint',r[6],r[7],base[-1],rim_low[-1],mid[-1],flank[-1],r[5])
    fan('paint',r[5],flank[-1],flank[-2],t2)

    # Hood centre is lower than the flanks. The long shoulder facet over
    # each axle runs past the top of the opening without a diagonal seam.
    fc = (707,831,1196)
    fr = (823,771,1170)
    mid = (0,790,1385)
    cowl = [(0,850.95,510.9108),(410.4324,843.2238,459.7411),(681.4885,826.0585,287.4065)]
    groove = (534,plane_height(mid,cowl[0],cowl[1],534,1250),1250)
    cap = (720,864,656)
    fan('paint',h4,h3,groove,mid,lip)
    paint(h3,fc,groove)
    paint(h3,h2,fc)
    paint(h2,fr,fc)
    paint(h2,f[5],f[4])
    fan('paint',fr,h2,f[4],f[3])
    paint(mid,groove,cowl[1],cowl[0])
    fan('paint',groove,fc,cap,cowl[2],cowl[1])

    # Door sill, undercut below the waist and the rise towards the deck.
    d0,d1,d2 = (837,699,545),(864,697,-460),(858.5,769,-810)
    a,b,c = (733.0967,827.7356,269.5592),(734,828,-550),(713.7159,862,-803)
    fan('paint',cap,fc,fr,d0,a,cowl[2])
    fan('paint',d0,fr,f[3],f[2],f[1])
    paint(a,d0,d1)
    paint(a,d1,b)
    paint(b,d1,d2)
    paint(b,d2,c)
    sill0,sill1 = (834,271,720),(846.95,313,-711)
    fan('paint',sill0,f[0],f[1],d0,d1,sill1)
    fan('paint',sill1,d1,d2,r[1],r[0])
    paint(sill0,sill1,r[0],f[0])

    # The hood of the folded top drops between the two fenders. Leave a
    # broad, planar mounting patch for both optional wings.
    haunch = (653,918,-1150)
    upper = meeting(panel_depth(t3,corner,t4),bend,770)
    # Extend the crown past both ends of the flat wheel opening. The
    # shoulder rises from the door, then falls gently towards the lamp.
    # Keep the flank on one plane with a 1:8 inward rake.
    def crest(edge,z,a,b):
        x,y,_ = edge
        # Intersect the raked flank with the upper panel, so neither
        # panel picks up a diagonal crease when triangulated.
        h = plane_height(haunch,a,b,x,z)
        slope = plane_height(haunch,a,b,x+1,z)-h
        inset = (h-y)/(8+slope)
        return x-inset,y+8*inset,z
    lead = crest(r[3],-980,c,d2)
    trail = crest(r[4],-1300,lead,belt)
    fan('paint',haunch,c,d2,lead,trail,belt,hip)
    fan('paint',belt,t2,r[5],r[4],trail)
    paint(trail,r[4],r[3],lead)
    fan('paint',d2,lead,r[3],r[2],r[1])
    paint(t3,tip,brow,upper_lens,upper)
    paint(upper,upper_lens,rim[0],t4)
    paint(t3,t2,belt)
    paint(t3,belt,hip,corner)
    paint(corner,t3,upper,t4)
    full('paint',reflect(shoulder),shoulder,lip_end,lid,reflect(lip_end))
    # The RF lid wraps around the two buttresses, all on one side plane.
    paint(*lid_edge,hip,corner,t4,t5,lip_end)
    paint(hip,haunch,aft)
    # Flat belly, with separate closing panels in front of and behind the
    # wheel wells. The central strip does not rise into the tyre envelope.
    for edge,inner,end in ((f,fw,chin),(r,rw,base)):
        fan('trim',inner[3],edge[7],*reversed(end if edge is r else end[1:]))
        if edge is r:
            full('trim',end[0],inner[3],reflect(inner[3]))
        else:
            full('trim',reflect(end[1]),end[1],inner[3],reflect(inner[3]))
        full('trim',reflect(inner[0]),inner[0],inner[3],reflect(inner[3]))
    full('trim',f[0],r[0],rw[0],reflect(rw[0]),reflect(r[0]),reflect(f[0]),reflect(fw[0]),fw[0])

    # Close the tub against the hood, drop the door trims into the open
    # footwell, and keep the shelf over the fuel tank behind the roll hoops.
    dash = (606,798,142)
    shelf = (584,870,-773)
    floor_f, floor_r = (572,347,116),(572,347,-792)
    if rf:
        rf.well(skin,shelf,c,haunch,lid_edge)
    else:
        roof_bay(skin,shelf,c,haunch,(616,891,-974),aft,[(616,788)])
    fan('trim',b,a,dash,floor_f,floor_r,shelf,c)
    for u,v in ((dash,floor_f),(floor_f,floor_r),(floor_r,shelf)):
        full('trim',u,v,reflect(v),reflect(u))

    # Bucket back, integral headrest and open trapezoidal roll hoop. Two
    # distinct silhouettes in profile. Their feet enter the dark tub.
    def chair(z,h,w,depth):
        return [(300-w,h,z),(300+w,h,z),(300+w,h,z-depth),(300-w,h,z-depth)]
    low = chair(-532,342,239,121)
    rest = chair(-732,1127,95,69)
    strip('seat',low,rest,True)
    face('seat',*rest)

    def hoop(x,h,w):
        z = -836 - .16*(h-842)
        drop = 53 if h>1000 else 0
        return [(x,h,z-54),(x,h,z),(x+w,h-drop,z+.16*drop)]
    bars = [hoop(149,840,58),hoop(202,1128,43),hoop(433,1128,-43),hoop(493,840,-58)]
    for a1,a2 in zip(bars,bars[1:]):
        strip('bar',a1,a2)

    # The single transparent pane has a curved centre and two flat angular
    # pillars. Sweep the header at both edges to match the plan and profile.
    bot = [(0,858.9489,492.9469),(396.892,850.3333,446.0353),(655.2976,835.4852,276.3323)]
    top = [(0,1169.7236,-79.7049),(415.1007,1154.6129,-99.9316),(520.2443,1134.7463,-127.3964)]
    outer = [(0,1210,-122.8676),(433.3904,1191.466,-141.0304),(572.6918,1153.6891,-167.0947),a]
    inner = [*top,bot[2]]
    trailing = [(0,1184.0127,-188.9775),(439.4132,1167.0251,-202.8036),(563.9285,1139.1242,-210.5028),(708.3928,839.1265,178.8699)]
    strip('frame',cowl,bot)
    strip('frame',outer,inner)
    strip('frame',outer,trailing)
    strip('frame',trailing,inner)
    face('frame',a,bot[2],cowl[2])
    fan('trim',dash,a,trailing[-1],bot[2],bot[1],bot[0])
    full('trim',reflect(dash),dash,bot[0])
    strip('glass',bot,top)

    # Black mirrors at 1918 mm total width. The inboard root is embedded
    # in the shoulder just behind the A-pillar, away from the clear pane.
    mirror = [(x,h,10-.5*(x-775)+.12*(h-808)) for x,h in [(775,808),(949,820),(959,922),(815,938)]]
    shell = [(831,829,122),(930,876,52),(843,926,94)]
    mount = (762,767,88)
    face('mirror',*mirror)
    fan('housing',mount,mirror[3],mirror[0],mirror[1],shell[0],mirror[3])
    fan('housing',shell[1],shell[0],mirror[1],mirror[2],shell[2],shell[0])
    face('housing',shell[0],shell[2],mirror[3])
    face('housing',mirror[3],shell[2],mirror[2])
    return skin,lid_edge


def export(code,facelift,out,rf):
    title = 'Mazda ND • RF' if rf else 'Mazda ND • Soft top'
    scene,refs = scene_for(SimpleNamespace(code=code,views=title,images=rf.views if rf else views),
                           rf.root if rf else root)
    skin,lid_edge = build(facelift,rf)
    colors = dict(paint='ca2433',frame='22272b',trim='212832',glass='34495b',seat='333942',
                  bar='1b2329',head='ffffff',tail='e32032',grille='0b1016',accent='212832',
                  housing='1c2126',mirror='667785')
    # The transparent pane meets the aperture without welding to the two
    # sides of the header. This leaves the sheet metal a closed solid.
    points = list(skin.vertices)
    seam = {}
    for group,face in zip(skin.groups,skin.faces,strict=True):
        if group=='glass':
            for j,i in enumerate(face):
                if i not in seam:
                    seam[i] = len(points)
                    points.append(points[i])
                face[j] = seam[i]
    mesh = bpy.data.meshes.new('Roadster '+code)
    mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in points],[],skin.faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,skin.groups,strict=True):
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'
        if not poly.use_smooth and len(poly.vertices)>3:
            verts = [mesh.vertices[i].co for i in poly.vertices]
            err = max(abs((p-verts[0]).dot(poly.normal)) for p in verts)
            assert err<=.00001, ('non-planar',group,poly.index,err,verts)

    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def solid(f):
        return kind(f) not in ('glass','grille','accent','bar','seat')
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if solid(f) or kind(f) in ('seat','bar')])
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    groups = {}
    normals = {}
    for f in bm.faces:
        tag = kind(f)
        if tag in ('grille','accent') and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        if tag=='glass' and f.normal.z<0:
            f.normal_flip()
        tri = [game(v) for v in f.verts]
        groups.setdefault(tag,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate',tag,tri)
        if tag in ('head','tail','mirror','glass'):
            assert f.normal.y*(-1 if tag in ('head','glass') else 1)>0, ('reversed',tag,tri)
        if tag=='glass':
            for p in tri:
                normals[p] = normals.get(p,Vector())+f.normal*f.calc_area()
    for e in bm.edges:
        # The lens meets its surround on the same plane, also where
        # the light guide turns toward the fender.
        if any(kind(f) in ('head','tail') for f in e.link_faces) and any(
                kind(f)=='paint' for f in e.link_faces):
            assert e.link_faces[0].normal.dot(e.link_faces[1].normal)>.99999, (
                'tilted lamp border', [game(v) for v in e.verts])
        if any(solid(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam',[game(v) for v in e.verts])
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            a,b = sorted([kind(f),kind(g)])
            if (a,b) in [('housing','paint'),('seat','trim'),('bar','trim')]:
                contacts.add((a,f.calc_center_median().x>0))
            else:
                # The transparent pane has a second set of vertices along
                # the aperture. No other disconnected surfaces may touch.
                assert 'glass' in (a,b) and set(map(game,f.verts)) & set(map(game,g.verts)), (
                    'intersection',a,b,[game(v) for v in f.verts],[game(v) for v in g.verts])
    assert contacts=={(k,side) for k in ('housing','seat','bar') for side in (False,True)}, contacts
    print(code,len(bm.faces),{key:len(v) for key,v in groups.items()})
    assert max(abs(x) for tri in groups['paint'] for x,h,z in tri)==867.5
    assert max(abs(x) for x,h,z in points)==959
    assert (min(z for x,h,z in points),max(z for x,h,z in points))==(-2005,1910)
    # Height is measured to the raised top. The bare windscreen sits lower.
    assert max(h for x,h,z in points)==1210
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    for p,n in normals.items():
        n.normalize()
    corners = [(0,0,0)]*len(mesh.loops)
    for poly in mesh.polygons:
        if poly.use_smooth:
            for i in poly.loop_indices:
                corners[i] = normals[game(mesh.vertices[mesh.loops[i].vertex_index])]
    mesh.normals_split_custom_set(corners)
    obj = bpy.data.objects.new('Mazda MX-5 '+('ND3' if facelift else 'ND1 / ND2'),mesh)
    scene.collection.objects.link(obj)
    obj['wheelbase_mm'] = 2310
    obj['track_mm'] = [1495,1505]
    obj['triangles'] = len(mesh.polygons)
    if rf:
        obj.name += ' RF'
        rf.assemble(scene,out,lid_edge)
    elif (out.parent/'nd-cloth.json').is_file():
        sys.path.insert(0,str(root/'docs'))
        import cloth_animation
        cloth_animation.assemble(scene,out.parent/'nd-cloth.json')
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.67)
            view.region_3d.view_distance = 5.3
            view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for ref in refs.objects:
        path = '//../'+ref.name+'.png'
        ref.data.filepath_raw = path
        for packed in ref.data.packed_files:
            packed.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)
    (out/(code+'.json')).write_text(json.dumps(groups,separators=(',',':')))
    return groups,{p:[round(t,6) for t in (n.x,n.z,-n.y)] for p,n in normals.items()}


def module(rf=None):
    code = 'ndrf' if rf else 'nd'
    out = Path(sys.argv[sys.argv.index('--')+1]).resolve()/code
    out.mkdir(parents=True,exist_ok=True)
    late,normals = export(code,True,out,rf)
    early,other = export(code+'12',False,out,rf)
    assert normals==other
    def array(values,stride):
        items = [str(int(v)) if int(v)==v else str(v) for v in values]
        rows = [','.join(items[i:i+stride]) for i in range(0,len(items),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'

    coords = {}
    def part(tag,faces):
        indices = [coords.setdefault(p,len(coords)) for tri in faces for p in tri]
        return '  '+tag+':'+array(indices,24)
    full = [part(k,v) for k,v in late.items()]
    changes = [part(k,v) for k,v in early.items() if late[k]!=v]
    assert len(changes)==2
    full.insert(0,'  xyz:'+array([v for p in coords for v in p],15))
    rows = [f'{coords[p]}:'+json.dumps(n,separators=(',',':')) for p,n in normals.items()]
    full.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
    model = 'Mazda-MX-5-ND-RF' if rf else 'Mazda-MX-5-ND'
    name = 'ndRF' if rf else 'nd'
    (out/('nd-rf-mesh.mjs' if rf else 'nd-mesh.mjs')).write_text(
        f'// Mazda MX-5 {"RF" if rf else "软顶"}。由 reference/blueprints/{model}/docs/model.py 导出。\n'
        '// 单位 mm，车头 +Z，两轴 Z = ±1155。ND1/ND2 与 ND3 共用主体、风挡及座舱。\n'
        'export const '+name+'Mesh={\n'+',\n'.join(full)+'\n};\n\n'
        'export const '+name+'EarlyMesh={\n  ...'+name+'Mesh,\n'+',\n'.join(changes)+'\n};\n')
    (out/'views.json').write_text(json.dumps(rf.views if rf else views))
    (out/'glass-normals.json').write_text(json.dumps([[normals[p] for p in tri] for tri in late['glass']]))


if __name__=='__main__':
    module()
