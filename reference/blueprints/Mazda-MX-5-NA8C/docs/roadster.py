"""NA6CE / NA8C, NB1 / NB2. Rear clips, door hardware and NB front assemblies.
Run with tools/blender-bg.py --factory-startup --python-exit-code 1 --python <this file>.
All dimensions in mm, +X left, +Y up, +Z forward from the axle midpoint.
"""
import json
from math import cos, sin, pi
from pathlib import Path
from types import SimpleNamespace
import sys
import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[1]
sys.path[:0] = [str(here), str(root)]
from blender_shell import Skin, scene_for
from roadster_panels import X, Y, Z, W, plane, meet, distance, mirror, bridge, opening, lens, export


def rear_wing(nb):
    # Each guide is (half width, longitudinal coordinate, depth of shoulder).
    # The last two coincide with the side plane through the rear wheel.
    if nb:
        axle, half, belt, taper = 1135, 840, 702, .093
        station, high, crown, slope = -1516, 884.184, 866, .11
        bevel = [(0,0), (.445,.061), (.894,.51), (1,1)]
        foot, sill = 563, 217
        stop = -2025 + 76 + (belt-foot)*.14
        guides = [(0,stop,69), (323,stop,69), (521,stop+26,73),
                  (626,stop+69,86), (702,stop+137,113)]
        rakes = [.14,.14,.125,.085,.04]
        weights = [1,1,1.009,1.023,1.064]
        waist = half + slope*(station+axle)
        joint, fall = -1640, 0
    else:
        axle, half, belt, taper = 1132.5, 837.5, 706, -.165
        station, high, crown, slope = -1544, 858, 826, .28
        bevel = [(0,0), (.40,.08), (.84,.52), (1,1)]
        foot, sill = 530, 248
        stop = -2003.5 + 69 + (belt-foot)*.158
        guides = [(0,stop,62), (256,stop,62), (439,stop+28,53.5),
                  (553,stop+96,40), (630,stop+150,71.6)]
        rakes = [.158,.158,.093,.058,.042]
        weights = [1,1,1.039,1.069,1.145]
        # At the back of the arch the widest section is at the shelf
        # under the lamp. Recede towards the boot lid above that crease.
        waist = 787 + taper*(belt-foot) + (station+axle+335)*slope
        joint, fall = -1648, .122

    pitch = (high-crown)/(station-stop)
    deck = Y - high*W - pitch*(Z-station*W)
    guides.append((waist+slope*(joint-station), joint, high+pitch*(joint-station)-belt))
    side = X - waist*W - slope*(Z-station*W) - taper*(Y-belt*W)

    planes = []
    for a,b,rake,weight in zip(guides, guides[1:], rakes, weights):
        normal = X*(b[1]-a[1]) - Z*(b[0]-a[0])
        n = normal/np.linalg.norm(normal) + rake*Y
        planes.append(weight*(n-distance(n, (a[0],belt,a[1]))*W))
    planes.append(side)

    # Transport the three side bevels around the boot. The local depth is
    # linear on each panel. Adding a multiple of the joint plane preserves
    # its value on that joint, so every bevel meets the next in a straight
    # line and each four-sided patch is planar, including the last return.
    cuts = [a-b for a,b in zip(planes,planes[1:])] + [Z-station*W]
    # On NA the lid falls towards the wings on either side of the
    # centre panel. Its crease lies on the first cut through the shoulder.
    outer = deck + fall*cuts[0]/cuts[0][0]
    decks = [deck] + [outer]*(len(planes)-1)
    # The side bevels run inward by 1.04 mm per mm of drop. Solve the
    # sloping lid and the inner edge of the shoulder at the same time.
    belt_plane = side + taper*(Y-belt*W)
    depth = [(Y - outer + fall*belt_plane - belt*W)/(1-1.04*fall)]
    for i in reversed(range(len(planes)-1)):
        joint = cuts[i]
        u,d,h = guides[i]
        p = (u,belt,d)
        k = (h-distance(depth[0], p))/distance(joint, p)
        depth.insert(0, depth[0]+k*joint)
    rows = []
    for u,v in bevel:
        k = (1-u)*1.04 + taper*(1-v)
        rows.append([meet(face+k*r, surface+(v-1.04*fall*u)*r, cut)
                     for face,r,cut,surface in zip(planes,depth,cuts,decks)])
    bottom = [meet(face,Y-foot*W,cut) for face,cut in zip(planes,cuts)]
    deck_end = meet(deck,cuts[0],cuts[-1]) if not nb else None
    if nb:
        base = np.array([waist+taper*(sill-belt), sill, station])
    else:
        # The lower return resumes the door taper below the lamp shelf.
        side = side+(taper-.08)*(Y-foot*W)
        base = meet(side,Z-station*W,Y-sill*W)
    return rows, bottom, side, base, deck_end


def boot(skin, nb, rows, deck_end):
    # The outer two folds turn gradually into the quarter panel. Do not
    # triangulate across the corner from a single point on the inner lid.
    lid = rows[0]
    if nb:
        skin.face('paint', *lid, *map(mirror,reversed(lid)), full=True)
    else:
        skin.paint(*lid,deck_end)
        bridge(skin,lid[0],deck_end)
    for i,(a,b) in enumerate(zip(rows, rows[1:])):
        for j in range(1,len(a)):
            skin.paint(a[j-1], a[j], b[j], b[j-1])
        if i < 2:
            bridge(skin,a[0],b[0])
    # A short separate brake light in the turned edge of the lid.
    y = 818 if nb else 775
    radius = 77 if nb else 81
    a,b = rows[2][0],rows[3][0]
    def point(u,h):
        return np.array([u,h,a[2]+(b[2]-a[2])*(h-a[1])/(b[1]-a[1])])
    rim = [point(radius,y+9),point(radius,y-9)]
    opening(skin,a,b,rim)
    skin.face('tail', *rim, *map(mirror,reversed(rim)), full=True)


def number_plate(skin, nb, a, b):
    # The central recess terminates at the bumper shelf. NB has a wider
    # mouth tapering towards the lower corners and a deeper upper return.
    if nb:
        corners = [(279,757), (290,748), (274,589), (250,569)]
        centre, depth = 663, -1864
    else:
        corners = [(193,732), (204,724), (201,556), (187,539)]
        centre, depth = 635, -1867
    edge = [np.array([u,h,a[2]+(h-a[1])*(b[2]-a[2])/(b[1]-a[1])]) for u,h in corners]
    opening(skin,a,b,edge)
    # Project towards one point so that the rearmost plane can be vertical
    # without twisting any of the side walls.
    focus = np.array([0,centre,depth+1150])
    back = [p+(focus-p)*((depth-p[2])/(focus[2]-p[2])) for p in edge]
    bridge(skin,edge[0],back[0])
    bridge(skin,edge[-1],back[-1])
    for i in range(1,len(edge)):
        skin.paint(edge[i-1],edge[i],back[i],back[i-1])
    plate = [np.array([165,centre+h,depth]) for h in (82.5,-82.5)]
    bridge(skin,back[0],plate[0])
    bridge(skin,back[-1],plate[-1])
    skin.paint(*back, *reversed(plate))
    bridge(skin,*plate,group='grille')


def lights(skin, nb, top, bottom):
    # The width of each lamp is taken from the rear drawing. The upper
    # line and the amount of wrap into the quarter follow the RS/V photos.
    if nb:
        upper = [(383,709),(397,736),(424,752),(457,763),(646,771),(693,760),(727,735),(742,699)]
        lower = [(383,657),(395,631),(425,613),(460,606),(670,604),(711,615),(735,640),(742,671)]
    else:
        upper = [(348,669),(360,700),(384,722),(419,731),(608,728),(647,711),(674,682),(681,657)]
        lower = [(348,644),(361,613),(392,586),(607,584),(649,596),(674,616),(681,639)]
    lens(skin,top,bottom,upper,lower,'tail')


def bumper(nb, seat, side, base):
    # Rear overhang in plan (half width, distance inwards). The bumper
    # sweeps back later than the lamps, then rejoins the same side plane.
    if nb:
        rear = -2025
        stations = [(563,16),(534,0),(385,11),(330,32),(296,64)]
        plan = [(0,0),(147,0),(421,29),(599,91),(699,190),(755,308)]
        scale = [1,1,.95,.94,1.08]
    else:
        rear = -2003.5
        stations = [(530,22),(478,0),(405,8),(338,49),(265,114)]
        plan = [(0,0),(153,0),(378,29),(602,101),(674,182),(747,353)]
        scale = [1,1,1.08,1.28,1.636]
    planes = []
    for (u,d),(v,e) in zip(plan,plan[1:]):
        planes.append((X-u*W)*((e-d)/(v-u)) + (rear+d)*W - Z)
    turn = -distance(planes[-1],seat[-2])/stations[0][1]
    last,depth = stations[-1]
    # Lift the outer returns above the centre of the apron. The outboard
    # lower edge remains on a plane through the heel of the wheel arch.
    inset, rise = (0,0) if nb else (46,.113)
    base[0] -= inset
    pitch = (base[1]-last-rise*(base[0]-plan[1][0]))/(base[2]-rear-depth)
    floor = Y-last*W-rise*(X-plan[1][0]*W)-pitch*(Z-(rear+depth)*W)
    rows = []
    for i,(h,d) in enumerate(stations):
        section = [face+d*k*W for face,k in zip(planes,scale)]
        if i == 0:
            section[-1] = planes[-1]+d*turn*W
        # Intersect the bottom row with the inclined undertray, including
        # the part either side of the single tailpipe.
        if i == len(stations)-1:
            height = stations[i-1][0]
            section = [a+(b[3]-a[3])/(h-height)*(Y-height*W)
                       for a,b in zip(upper,section)]
            level = floor
        else:
            level = Y-h*W
        outside = side
        if not nb and h < 405:
            outside = side - (Y-405*W)*(inset/(405-base[1]))
        cuts = [a-b for a,b in zip(section,section[1:])]+[outside]
        row = [meet(a,b,level) for a,b in zip(section,cuts)]
        assert all(p[0]<q[0] for p,q in zip(row,row[1:]))
        rows.append(row)
        upper = section
    assert np.linalg.norm(seat[-2]-rows[0][-1]) < .001
    return rear,rows


def tailpipe(skin, nb, rear, rows, base):
    # Keep the existing ten-sided right outlet, 3 mm lip and recessed bore.
    if nb:
        x,y,radius,bore,gap,tip,root = -512,257,40,34.5,65,112,270
    else:
        x,y,radius,bore,gap,tip,root = -505,267,32,27,56,96,211
    upper,lower = rows[-2:]
    a,c = upper[1:3]
    b,d = lower[1:3]
    start = lower[0]
    root_y = start[1]+(base[1]-start[1])*(rear+root-start[2])/(base[2]-start[2])
    def ring(r,depth,h=y):
        return [np.array([x+r*cos(i*pi/5), h+r*sin(i*pi/5), rear+depth]) for i in range(10)]
    mouth,throat = ring(radius,tip),ring(bore,tip+3)
    back,reveal = ring(radius,root,root_y),ring(gap,root,root_y)[:6]
    normal = np.cross(c-a,b-a)
    gradient = -normal[1]/normal[2]
    arch = []
    for i,(u,h,_) in enumerate(reveal):
        p = b+(d-b)*((-u-b[0])/(d[0]-b[0]))
        height = p[1] if i in (0,5) else h+y-root_y
        arch.append(np.array([u,height,p[2]+(height-p[1])*gradient]))
    skin.face('paint',a,c,d,b,full=True)
    skin.face('paint',mirror(a),mirror(b),*arch,mirror(d),mirror(c),full=True)
    # Only the two returns outside the pipe are painted. Even at road
    # level, the sloping floor must read separately from the bumper.
    skin.paint(*lower[2:],base)
    if nb:
        skin.face('floor',mirror(b),arch[0],reveal[0],back[0],back[5],reveal[5],arch[-1],
                  mirror(d),mirror(base),base,d,b,start,mirror(start),full=True)
    else:
        bridge(skin,start,base,'floor')
        skin.face('floor',start,b,d,base,full=True)
        # The sloping outer returns meet a flat centre section. Keep the
        # pipe cut-out on its own side of that crease.
        inner,near,far,heel = map(mirror,(start,b,d,base))
        skin.face('floor',inner,near,arch[0],full=True)
        skin.face('floor',inner,arch[0],reveal[0],full=True)
        skin.face('floor',inner,reveal[0],heel,full=True)
        rim = [reveal[0],back[0],back[5],reveal[5],arch[-1],far]
        for left,right in zip(rim,rim[1:]):
            skin.face('floor',heel,left,right,full=True)
    for i in range(5):
        skin.face('trim',arch[i],reveal[i],reveal[i+1],arch[i+1],full=True)
        skin.face('trim',reveal[i],back[i],back[i+1],reveal[i+1],full=True)
    for i in range(10):
        j = (i+1)%10
        skin.face('metal',mouth[i],mouth[j],back[j],back[i],full=True)
        skin.face('metal',mouth[i],throat[i],throat[j],mouth[j],full=True)
    skin.face('trim',*throat,full=True)
    skin.face('metal',*back[5:],back[0],full=True)


def rear_clip(nb):
    skin = Skin()
    rows,seat,side,base,deck_end = rear_wing(nb)
    boot(skin,nb,rows,deck_end)
    number_plate(skin,nb,rows[-1][0],seat[0])
    lights(skin,nb,rows[-1][:-1],seat[:-1])
    rear,apron = bumper(nb,seat,side,base)
    # One continuous horizontal shelf, ending on each side of the lamp.
    skin.face('paint',*seat[:-1],*reversed(apron[0][:-1]),
              *map(mirror,apron[0][:-1]),*map(mirror,reversed(seat[:-1])),full=True)
    if nb:
        skin.paint(*rows[-1][-2:],base,*[r[-1] for r in reversed(apron)])
    else:
        turn = meet(side,Y-405*W,Z-base[2]*W)
        skin.paint(*rows[-1][-2:],seat[-1],seat[-2])
        skin.paint(seat[-1],turn,*[r[-1] for r in reversed(apron[:3])])
        skin.paint(turn,base,*[r[-1] for r in reversed(apron[2:])])
    for i,(a,b) in enumerate(zip(apron,apron[1:])):
        bridge(skin,a[0],b[0])
        for j in range(1,len(a)):
            if i != len(apron)-2 or j != 2:
                skin.paint(a[j-1],a[j],b[j],b[j-1])
    # The rear reflector is on the return below the bumper seam.
    z,h = (-1600,479) if nb else (-1604,465)
    w,h2 = (55,16) if nb else (62,20)
    outline = [(-w,0),(-w+11,h2),(w-11,h2),(w,0),(w-11,-h2),(-w+11,-h2)]
    patch = [meet(side-1.6*W,Y-(h+y)*W,Z-(z+d)*W) for d,y in outline]
    skin.face('reflector',*patch)
    tailpipe(skin,nb,rear,apron,base)
    fit = None if nb else na_join(rows,seat,apron,base,deck_end,rear)
    return skin,fit


def na_join(rows, seat, apron, base, deck_end, rear):
    """Intersect the shared NA rear panels with the wheel opening."""
    prev,edge = rows[0][-2:]
    x,h,z = edge
    width,belt,_ = rows[-1][-1]
    side = (width-rows[-1][-2][0])/(z-rows[-1][-2][2])
    inset = 837.5 + .08*(belt-706) - width
    slope = (h-prev[1])/(z-prev[2])
    fall = (deck_end[1]-h)/(x-deck_end[0])
    grade = slope+fall*(x-prev[0])/(z-prev[2])
    def metres(*values):
        return [round(float(v)/1000,8) for v in values]

    # Shared outer plane of the wheel opening. Its crown follows the
    # factory tyre in the renderer. The shoulder above and the lamp
    # shelf behind meet it at one three-way junction.
    wing = np.array([837.5,706,-1132.5])
    rake,sweep = .10,.14
    rim = X - rake*Y - sweep*Z
    rim -= distance(rim,wing)*W
    lip = meet(rim,Y-598*W,Z+1294*W)

    run = -1467.5-z
    ridge = deck_end[0]+(grade*(-1132.5-z)-(865-deck_end[1]))/fall
    shoulder = np.array([width+run*side,belt,-1467.5])
    shelf = seat[-1]

    def below(d,y):
        return np.array([shelf[0]+side*(d-z)+.08*(y-shelf[1]),y,d])

    front = below(z+122,shelf[1])
    turn = below(shoulder[2],405)
    bend = below(z,405)
    foot = base+(-1488.525-z)*(side*X[:3]+Z[:3])
    upper = plane(wing,shoulder,front)
    # At the back of the opening the upper return tucks in before
    # the bumper. Break at the height of the lamp shelf and carry
    # its edge to the liner without folding the upper panel across it.
    arc = front+(-1372-front[2])*(.014*X[:3]+Z[:3])
    lower = plane(lip,arc,front)
    joint = meet(rim,upper,lower)
    assert turn[2] < front[2] < arc[2] < joint[2] < lip[2] < wing[2]
    assert lip[1] < joint[1] < belt
    # Do not let the highlight reverse at the back of the opening.
    assert shelf[0] < front[0] < arc[0] < lip[0] < joint[0] < wing[0]
    anchors = dict(joint=joint,lip=lip,arc=arc,turn=turn,foot=foot,
                   start=front,shelf=shelf,bend=bend,base=base)
    quarter = {name:metres(*v) for name,v in anchors.items()}
    # Keep the traffic signal on the same outer lamp facet as the lens.
    lamp = plane(rows[-1][-3],rows[-1][-2],seat[-3])
    signal = meet(lamp,X-640*W,Y-660*W)
    return dict(deckCrown=metres(ridge,865),deckEnd=metres(*deck_end[:2]),
                rearIndicator=metres(*signal),
                quarter=quarter,rimSlope=[rake,sweep],
                sections=[metres(z,h,belt,inset),metres(-1467.5,h+run*slope,belt,inset-run*side)],
                rows=[metres(row[0][1],row[0][2]-rear) for row in [*rows,seat,*apron]])


def pulls(scene,nb):
    # The pull sits on the outer shoulder strip between the two rear
    # stations of the door. Replace that strip, including the finger cup.
    skin = Skin()
    if nb:
        stations = [(-600,843),(-190,837)]
        width,level,u,v = 814.884,690,.894,.51
        centre,height = -420,726
        contour = [(-78,0),(-69,28),(31,26),(67,8),
                   (78,-15),(65,-28),(-60,-28),(-78,-18)]
    else:
        stations = [(-590,797),(-130,785)]
        width,level,u,v = 816.62,670,.84,.52
        centre,height = -472,696
        contour = [(-64,0),(-50,20),(49,20),(64,0),(50,-20),(-51,-20)]

    def point(z,y):
        return np.array([width-(y-level)*1.04*(1-u)/(1-v),y,z])
    (a,b),(c,d) = [(point(z,h-(h-level)*v),point(z,level)) for z,h in stations]
    edge = [point(centre+z,height+y) for z,y in contour]
    skin.paint(a,*edge[:4],c)
    lower = 5 if nb else 4
    skin.paint(c,*edge[3:lower+1],d)
    skin.paint(d,*edge[lower:lower+2],b)
    skin.paint(b,*edge[lower+1:],edge[0],a)
    pivot = point(centre,height-7)
    cup = [pivot+.72*(p-pivot)-[13,0,0] for p in edge]
    lever = 'paint' if nb else 'metal'
    for i in range(len(edge)):
        skin.face(lever,edge[i-1],edge[i],cup[i],cup[i-1])
    skin.face(lever,*cup[:4])
    skin.face('trim',cup[0],*cup[3:])
    panel = [a,b,c,d]
    return export(scene,'nbPull' if nb else 'naPull',skin,panel+list(map(mirror,panel)),axis='out')


def mirrors(scene,nb):
    # Rear glass and shell share an oval rim. The lower inboard facet
    # continues to the door pad, with no separate, floating support.
    if nb:
        centre,level,back = 841,895,-57
        loop = [(-86,-15),(-79,30),(-39,52),(54,50),
                (88,29),(93,-11),(66,-41),(-51,-44)]
        offset = [-48,-61,16]
    else:
        centre,level,back = 838,853,21
        loop = [(-77,-46),(-84,10),(-56,52),(-4,65),(49,52),
                (79,22),(77,-18),(29,-46),(-49,-58)]
    rear = [np.array([centre+x,level+h,back-.35*x+.08*h]) for x,h in loop]
    if nb:
        focus = np.array([centre-17,level+10,back+273])
        front = [p+.314*(focus-p) for p in rear]
    else:
        # Alternate straight bands with the corners of the oval. Each
        # cap edge runs parallel to its corresponding edge on the glass.
        cap = [(-47,-24),(-52,16),(4,30),(40,-6),(-8,-34)]
        points = [np.array([centre+x,level+h,back+84-.35*x+.08*h]) for x,h in cap]
        front = [points[i] for i in [0,1,1,2,2,3,3,4,4]]
    skin = Skin()
    skin.face('trim',*rear)
    skin.paint(*front)
    for i in range(1,len(rear)):
        skin.paint(rear[i-1],rear[i],front[i],front[i-1])
    neck = [rear[0],rear[-1],front[-1],front[0]]
    if nb:
        p = np.mean(neck,axis=0)
        mount = [p+.76*(v-p)+offset for v in neck]
    else:
        # Cut the tapered post on x + y = 1515 mm, just inside the
        # sloping door. The common apex keeps all four sides planar.
        apex = np.array([709,696,82])
        mount = [apex+(v-apex)*(1515-sum(apex[:2]))/sum((v-apex)[:2]) for v in neck]
    for i in range(4):
        skin.paint(neck[i-1],neck[i],mount[i],mount[i-1])
    return export(scene,'nbMirror' if nb else 'naMirror',skin,mount+list(map(mirror,mount)),axis='glass')


def build(nb):
    code = 'NB1' if nb else 'NA8C'
    folder = root/('Mazda-MX-5-'+code)
    images = (dict(side=(321,213,366/2.27),front=(156,215,271/1.68),
                   rear=(161,219,271/1.68),top=(326.75,161,638/3.96)) if nb else
              dict(side=(281.5,172,321/2.265),front=(131,169,236/1.675),
                   rear=(139,183,236/1.675),top=(284.35,133,556/3.955)))
    scene,refs = scene_for(SimpleNamespace(code=code,images=images,views='open RS / V Special'),folder)
    name = 'nbRear' if nb else 'naRear'
    skin,fit = rear_clip(nb)
    data = export(scene,name,skin,-1516 if nb else -1544)
    if fit:
        data += 'export const naRearFit='+json.dumps(fit,separators=(',',':'))+';\n'
    data += pulls(scene,nb)+mirrors(scene,nb)
    if nb:
        sys.path.insert(0,str(folder/"docs"))
        import nb_front
        data += nb_front.build(scene)
    import bpy
    bpy.context.preferences.filepaths.save_version = 0
    for image in refs.objects:
        image.data.pack()
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'docs'/(code+'-body.blend')),compress=True)
    return data


if __name__ == '__main__':
    text = '// Generated by reference/blueprints/Mazda-MX-5-NA8C/docs/roadster.py\n'
    for is_nb in (False,True):
        text += build(is_nb)
    out = root.parents[1]/'src/js/simulation/vehicle-dynamics'
    (out/'early-roadster-mesh.mjs').write_text(text)
