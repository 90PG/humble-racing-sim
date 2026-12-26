"""NA6CE / NA8C, NB1 / NB2. Rear clips, door hardware and NB front assemblies.
Run with tools/blender-bg.py --factory-startup --python-exit-code 1 --python <this file>.
All dimensions in mm, +X left, +Y up, +Z forward from the axle midpoint.
"""
from math import cos, sin, pi
from pathlib import Path
from types import SimpleNamespace
import sys
import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[1]
sys.path[:0] = [str(here), str(root)]
from blender_shell import Skin, scene_for
from roadster_panels import X, Y, Z, W, meet, distance, mirror, bridge, opening, lens, export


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
    else:
        axle, half, belt, taper = 1132.5, 837.5, 690, .08
        station, high, crown, slope = -1544, 840, 803, .131
        bevel = [(0,0), (.40,.08), (.84,.52), (1,1)]
        foot, sill = 514, 247
        stop = -2003.5 + 69 + (belt-foot)*.158
        guides = [(0,stop,58), (256,stop,58), (481,stop+22,62),
                  (605,stop+66,76), (699,stop+144,102)]
        rakes = [.158,.158,.14,.08,.01]
        weights = [1,1,1.011,1.028,1.075]

    pitch = (high-crown)/(station-stop)
    deck = Y - high*W - pitch*(Z-station*W)
    waist = half + slope*(station+axle)
    guides.append((half+slope*(-1640+axle), -1640, high-pitch*(1640+station)-belt))
    side = X - waist*W - slope*(Z-station*W) - taper*(Y-belt*W)
    base = np.array([waist+taper*(sill-belt), sill, station])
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
    depth = [Y - deck - belt*W]
    for i in reversed(range(len(planes)-1)):
        joint = planes[i]-planes[i+1]
        u,d,h = guides[i]
        p = (u,belt,d)
        k = (h-distance(depth[0], p))/distance(joint, p)
        depth.insert(0, depth[0]+k*joint)
    cuts = [a-b for a,b in zip(planes,planes[1:])] + [Z-station*W]
    rows = []
    for u,v in bevel:
        k = (1-u)*1.04 + taper*(1-v)
        rows.append([meet(face+k*r, deck+v*r, cut)
                     for face,r,cut in zip(planes,depth,cuts)])
    bottom = [meet(face,Y-foot*W,cut) for face,cut in zip(planes,cuts)]
    return rows, bottom, side, base


def boot(skin, nb, rows):
    # The outer two folds turn gradually into the quarter panel. Do not
    # triangulate across the corner from a single point on the inner lid.
    lid = rows[0]
    skin.face('paint', *lid, *map(mirror,reversed(lid)), full=True)
    for i,(a,b) in enumerate(zip(rows, rows[1:])):
        for j in range(1,len(a)):
            skin.paint(a[j-1], a[j], b[j], b[j-1])
        if i < 2:
            bridge(skin,a[0],b[0])
    # A short separate brake light in the turned edge of the lid.
    y = 818 if nb else 760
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
        corners = [(193,716), (204,708), (201,540), (187,523)]
        centre, depth = 619, -1867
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
        upper = [(348,652),(360,683),(384,705),(419,715),(618,713),(659,701),(685,675),(698,642)]
        lower = [(348,626),(360,595),(384,574),(419,565),(632,566),(664,577),(686,600),(698,619)]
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
        stations = [(514,31),(464,0),(395,7),(319,45),(247,107)]
        plan = [(0,0),(153,0),(398,25),(591,77),(694,175),(753,306)]
        scale = [1,1,.97,.94,1.08]
    planes = []
    for (u,d),(v,e) in zip(plan,plan[1:]):
        planes.append((X-u*W)*((e-d)/(v-u)) + (rear+d)*W - Z)
    turn = -distance(planes[-1],seat[-2])/stations[0][1]
    last,depth = stations[-1]
    slope = (base[1]-last)/(base[2]-rear-depth)
    floor = Y-base[1]*W-slope*(Z-base[2]*W)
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
        cuts = [a-b for a,b in zip(section,section[1:])]+[side]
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
        x,y,radius,bore,gap,tip,root = -505,259,32,27,56,96,211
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
    skin.face('floor',mirror(b),arch[0],reveal[0],back[0],back[5],reveal[5],arch[-1],
              mirror(lower[2]),mirror(base),base,*reversed(lower[:3]),mirror(start),full=True)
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
    rows,seat,side,base = rear_wing(nb)
    boot(skin,nb,rows)
    number_plate(skin,nb,rows[-1][0],seat[0])
    lights(skin,nb,rows[-1][:-1],seat[:-1])
    rear,apron = bumper(nb,seat,side,base)
    # One continuous horizontal shelf, ending on each side of the lamp.
    skin.face('paint',*seat[:-1],*reversed(apron[0][:-1]),
              *map(mirror,apron[0][:-1]),*map(mirror,reversed(seat[:-1])),full=True)
    skin.paint(*rows[-1][-2:],base,*[r[-1] for r in reversed(apron)])
    for i,(a,b) in enumerate(zip(apron,apron[1:])):
        bridge(skin,a[0],b[0])
        for j in range(1,len(a)):
            if i != len(apron)-2 or j != 2:
                skin.paint(a[j-1],a[j],b[j],b[j-1])
    # The rear reflector is on the return below the bumper seam.
    z,h = (-1600,479) if nb else (-1609,435)
    outline = [(-55,0),(-44,16),(44,16),(55,0),(44,-16),(-44,-16)]
    patch = [meet(side-1.6*W,Y-(h+y)*W,Z-(z+d)*W) for d,y in outline]
    skin.face('reflector',*patch)
    tailpipe(skin,nb,rear,apron,base)
    return skin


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
        stations = [(-590,778),(-130,765)]
        width,level,u,v = 816.3,650,.84,.52
        centre,height = -486,673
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
        centre,level,back = 836,851,53
        loop = [(-83,-13),(-75,27),(-43,47),(44,49),
                (79,29),(83,-3),(55,-39),(-49,-42)]
        offset = [-41,-80,14]
    rear = [np.array([centre+x,level+h,back-.35*x+.08*h]) for x,h in loop]
    focus = np.array([centre-17,level+10,back+273])
    front = [p+.314*(focus-p) for p in rear]
    skin = Skin()
    skin.face('trim',*rear)
    skin.paint(*front)
    for i in range(1,8):
        skin.paint(rear[i-1],rear[i],front[i],front[i-1])
    neck = [rear[0],rear[-1],front[-1],front[0]]
    p = np.mean(neck,axis=0)
    mount = [p+.76*(v-p)+offset for v in neck]
    for i in range(4):
        skin.face('paint' if nb else 'trim',neck[i-1],neck[i],mount[i],mount[i-1])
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
    data = export(scene,name,rear_clip(nb),-1516 if nb else -1544)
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
