"""RF panels, measured on the two views on p. 12 and Mazda Technical Review 34, Fig. 2.
Distances are millimetres from the axle midpoint. D is aft, so Z = -D.
"""
from collections import defaultdict
from math import atan2, degrees, radians, sin, cos, hypot, sqrt

header = [(0,1210,-122.8676),(433.3904,1191.466,-141.0304),(572.6918,1153.6891,-167.0947)]
pillar = (563.9285,1139.1242,-210.5028)
divider = (708.3928,839.1265,178.8699)
base = (733.0967,827.7356,269.5592)
belt = (734,828,-550)
door_end = (713.7159,862,-803)


def shift(points,dy=0,dz=0):
    return [(x,h+dy,z+dz) for x,h,z in points]


def section(d,h):
    # Parallel transverse edges make each strip planar. The side elevations
    # give the longitudinal camber. The shoulders come from the rear view.
    return [(0,h,-d),(162,h,-d),(456,h-16,-d),(542,h-36,-d),(584,h-83,-d)]


class Panels:
    def __init__(self):
        self.parts = defaultdict(lambda: defaultdict(list))

    def face(self,part,tag,*row):
        for sign in (1,-1):
            half = [(sign*x,y,z) for x,y,z in row]
            for a,b in zip(half[1:],half[2:]):
                tri = [half[0],a,b] if sign==1 else [half[0],b,a]
                if len(set(tri))==3:
                    self.parts[part][tag].append(tri)

    def strip(self,part,tag,a,b):
        assert len(a)==len(b)
        for i in range(len(a)-1):
            self.face(part,tag,a[i],a[i+1],b[i+1],b[i])

    def skin(self,part,tag,*rows):
        for a,b in zip(rows,rows[1:]):
            self.strip(part,tag,a,b)


def make(front,rim,haunch):
    panels = Panels()
    f,s,skin = panels.face,panels.strip,panels.skin
    # The painted skin runs all the way to the windscreen header.
    bow = section(216,1227)
    for i in (0,1):
        a,b,c = bow[i*2:i*2+3]
        f('front','roof',header[i],header[i+1],c,b)
        f('front','roof',header[i],b,a)
    apex = section(414,1245)
    mid = section(617,1235.5)
    crown = section(747,1218)
    # The panels butt together along identical edges. Only the side
    # rails carry black trim. There are no transverse strips on the skin.
    skin('front','roof',bow,apex,mid)
    s('middle','roof',mid,crown)

    # The little rear quarter is a gloss black applique. Only the glass
    # ahead of the B pillar slides into the door (Technical Review Fig. 9).
    foot = tuple(a+.58*(b-a) for a,b in zip(belt,door_end))
    top = (588,1142,-725)
    waist = (617,1083,-711)
    support = crown[-1]
    rail = [header[-1],bow[-1],apex[-1],mid[-1],top]
    window = [pillar,(585,1134,-225),(586,1149,-414),(586,1140,-617),(593,1126,-710)]
    s('front','seal',rail[:4],window[:4])
    s('middle','seal',rail[3:],window[3:])
    f('middle','seal',mid[-1],crown[-1],top)
    f('deck','seal',waist,foot,door_end,support,top)
    f('deck','seal',window[-1],waist,top)
    f('fixed','seal',divider,base,belt)
    f('doors','glass',divider,belt,foot,waist,*reversed(window))

    # The flying buttresses, header across the back window, and painted
    # deck travel together. The back window has a separate carriage.
    # One shoulder over each buttress. The header ends at the junction
    # of the shoulder and its narrow return above the backlight.
    arch = [(0,1168.9753,-923.7913),(162,1168.9753,-923.7913),(443.814,1153.3034,-925)]
    s('deck','paint',crown[:3],arch)
    cut = [(0,1147,-970),(162,1147,-970),(442,1132,-970)]
    s('deck','paint',arch,cut)
    shoulder,notch,bend,heel,tip,rear = rim

    # Keep the gloss quarter and its painted surround on the same plane.
    # The upper corner continues the slope of the removable roof rail.
    def garnish(h,d):
        x,y,_ = support
        return (round(x+(y-h)*(door_end[0]-x)/(y-door_end[1]),4),h,-d)
    ear = garnish(1075.4948,954)
    nose_base = garnish(911,1049.6476)
    dark = [support,ear,garnish(927,916),garnish(873,834),door_end]
    f('deck','black',*reversed(dark))
    f('deck','paint',crown[2],crown[3],arch[2])
    f('deck','paint',ear,crown[3],support)
    # Three planar folds meet the tip. Do not fan the header vertices
    # down to it, as the diagonals would break the long reflection.
    f('deck','paint',arch[2],crown[3],ear,tip)
    f('deck','paint',cut[2],arch[2],tip,heel)
    f('deck','paint',nose_base,*dark[1:])
    f('deck','paint',ear,nose_base,haunch,tip)
    f('deck','paint',haunch,rear,tip)
    f('deck','seal',door_end,front,nose_base)
    f('deck','seal',nose_base,front,haunch)
    # The low central deck runs from the rear window to the boot seam.
    # Carry its lateral folds out to the inner toes of the buttresses.
    def at(d):
        return (d-1070)/(-shoulder[2]-1070)
    def deck(x,d):
        return x,round(956+(shoulder[1]-956)*at(d),4),-d
    x,h,z = notch
    crease = 162+(shoulder[0]-162)*at(-z)
    slope = (h-deck(0,-z)[1])/(x-crease)
    sill = [deck(0,1070),deck(162,1070),(400,round(956+(400-162)*slope,4),-1070)]
    f('deck','paint',cut[-1],heel,bend,notch,sill[-1])
    # Leave the outboard slot free for the front roof drive.
    inner_wall=(562,891,-974)
    f('deck','seal',inner_wall,sill[-1],notch,bend,heel)
    f('deck','seal',cut[-1],sill[-1],inner_wall)
    # Projected housing, not lens dimensions: 408 mm wide and 69 mm deep.
    # Keep the little swept returns painted. Only the rear lens lights up.
    base_lip = [deck(0,1298.5),deck(132,1301)]
    brake = [(x,947.6,-1358) for x in (0,144)]
    lamp = [deck(x,1367.5) for x in (0,162)]
    arc,toe = deck(180,1325),deck(204,1365.5)
    cap = (181,943.5,-1360)
    s('deck','paint',sill[:2],base_lip)
    s('deck','paint',base_lip,brake)
    s('deck','stop',brake,lamp)
    s('deck','paint',lamp,[(0,*shoulder[1:]),shoulder])
    f('deck','paint',sill[1],toe,arc,base_lip[1])
    f('deck','paint',brake[1],base_lip[1],arc,cap,lamp[1])
    f('deck','paint',cap,arc,toe,lamp[1])
    f('deck','paint',lamp[1],toe,shoulder)
    f('deck','paint',sill[1],sill[2],notch,toe)
    f('deck','paint',toe,notch,shoulder)
    s('deck','seal',sill,shift(sill,-24))
    inner = [(0,1134,-974),(161,1134,-974),(430,1120,-974)]
    low = [(0,966,-1064),(161,966,-1064),(377,950,-1058)]
    s('back','seal',cut,inner)
    s('back','seal',low,sill)
    f('back','seal',cut[2],inner[2],low[2],sill[2])
    s('back','glass',inner,low)
    # A sliding trim panel covers the glass slot above the stored stack.
    s('insert','seal',[(0,897,-976),(419,897,-976)],[(0,905,-1092),(419,905,-1092)])
    return panels.parts


# D,H and X rotation at equal steps of the stroke. The centre of the front
# carrier is 20 mm above the windscreen seal. Estimated from Fig. 2,
# Mazda UK's side view and the available space between rollover tubes,
# wheelhouses and boot. The glass rides below the two aluminium panels.
guides = {
    'front': [
        (122.8676,1230,0),(170,1332,-7),(275,1400,-11),(421,1469,-16),
        # Keep the trailing edge pitched down until it clears the lid lip.
        (546,1482,-25),(671,1422,-37),(821,1296,-31),(965,1155,-31),(986,878,0)],
    'middle': [
        (617,1235.5,0),(644,1227,-8),(702,1253,-16),(806,1253,-23),
        (928,1238,-30),(1010,1160,-38),(1098,1009,-27),(1175,923,-12),(1224,853,0)],
    'back': [
        (970,1147,0),(985,1123,4),(1010,1073,12),(1054,1010,23),
        (1086,935,36),(1106,868,47),(1123,815,57),(1088,789,62),(1050,777,63)],
}

# Two unequal parallel-axis arms carry each side of the rear canopy.
# Solve the second pivot on its circle to preserve both link lengths.
anchors = ((1020,915),(1165,922))
pivots = ((1324,853),(1447,855))
# Balance clearance to the folding front panel and the leading edge of
# the optional GTC-200 blade. Both gaps are about 10 mm at closest approach.
swing = 0.808


def ease(x):
    f = min(1,max(0,x))
    return f*f*(3-2*f)


def rear_link(t):
    (d,h),(e,k) = anchors
    (u,v),(w,y) = pivots
    angle = -swing*t
    a = u+(d-u)*cos(angle)-(h-v)*sin(angle)
    b = v+(d-u)*sin(angle)+(h-v)*cos(angle)
    x,z = w-a,y-b
    length = hypot(x,z)
    width = hypot(e-d,k-h)
    dist = (length**2+width**2-(e-w)**2-(k-y)**2)/(2*length)
    bend = sqrt(width**2-dist**2)
    phi = atan2(z*dist+x*bend,x*dist-z*bend)-atan2(k-h,e-d)
    return a,b,degrees(phi)


def interpolate(rows,t):
    u = t*(len(rows)-1)
    i = min(len(rows)-2,int(u))
    f = u-i
    a,b,c,d = rows[max(0,i-1)],rows[i],rows[i+1],rows[min(len(rows)-1,i+2)]
    return tuple(v+.5*f*((w-u)+f*(2*u-5*v+4*w-x+f*(3*(v-w)+x-u)))
                 for u,v,w,x in zip(a,b,c,d))


def motions(seconds):
    # Fig. 4. Start the front assembly just before full rear-roof lift.
    fold = ease((seconds-2.9)/6.3)
    up = ease(seconds/3.4)-ease((seconds-8.65)/3.85)
    window = ease(seconds/.45)-ease((seconds-12.50)/.5)
    d,h,ang = rear_link(up)
    insert = 118*(1-ease((seconds-10.4)/1.9))
    return {**{name:interpolate(keys,fold) for name,keys in guides.items()},
            'deck':(d,h,ang),'doors':(0,-40*window,0),
            'insert':(d+insert*cos(radians(ang)),h+insert*sin(radians(ang)),ang)}


def pivot(name):
    if name in ('deck','insert'):
        return anchors[0]
    return guides[name][0][:2] if name in guides else (0,0)


def transform(name,value):
    d,h = pivot(name)
    a,b,deg = value
    k = radians(deg)
    return a-d*cos(k)+h*sin(k),b-h*cos(k)-d*sin(k),k


def glass_down(point):
    # The bottom edge stays within the belt moulding. The front corner
    # follows the rake of the A pillar as the glass drops 40 mm.
    x,h,z = point
    if h<1000:
        return point
    # Apply the same outward travel and A-pillar rake on both sides.
    if x<0:
        u,v,w = glass_down((-x,h,z))
        return -u,v,w
    if point==pillar:
        return tuple(a+(b-a)*40/(h-divider[1]) for a,b in zip(point,divider))
    return x+17.6,h-40,z


def indexed(groups):
    coords = {}
    triangles = {tag:[coords.setdefault(p,len(coords)) for tri in faces for p in tri]
                 for tag,faces in groups.items()}
    return list(coords),triangles


# Simplified side linkages. Their lengths stay fixed, including when
# folded below the rear deck. The main and secondary arms use two planes.
# The shorter crank puts the elbow above the wheelhouse while the longer
# upper link tips the front panel into the undercut beneath the boot lid.
drive = ((1008,936),(590,1145),(734,1139),(185,287),(98,98))
arm_x = (611,595,584)


def elbow(a,b,left,right):
    x,y = b[0]-a[0],b[1]-a[1]
    length = hypot(x,y)
    k = (length**2+left**2-right**2)/(2*length)
    z = sqrt(left**2-k**2)
    return a[0]+(x*k+y*z)/length,a[1]+(y*k-x*z)/length


def arms(pose):
    def point(name,p):
        d,h,a = transform(name,pose[name])
        x,y = p
        return d+cos(a)*x-sin(a)*y,h+sin(a)*x+cos(a)*y
    for pivot,anchor in zip(pivots,anchors):
        yield arm_x[0],pivot,point('deck',anchor)
    base,front,middle,main,short = drive
    f,m = point('front',front),point('middle',middle)
    for x,a,b,lengths in [(arm_x[1],base,f,main),(arm_x[2],f,m,short)]:
        joint = elbow(a,b,*lengths)
        yield x,a,joint
        yield arm_x[2],joint,b
