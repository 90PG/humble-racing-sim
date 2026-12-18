"""Run with blender -b -t 2 -P reference/blueprints/Cessna-172S/model.py."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
white,blue,teal,glass,tire,alloy,orange,red,green=range(9)
palette=[0xf3f2ec,0x12335a,0x0e9fa6,0x254658,0x161b21,0x939fa4,0xff8420,0xff281c,0x00bf76]
materials=[]
for color in palette:
    m=bpy.data.materials.new(hex(color))
    m.diffuse_color=[((color>>i & 255)/255)**2.2 for i in [16,8,0]]+[1]
    materials.append(m)

# Coordinates in metres, +Z forward, Y up. Convert to Blender Z up.
parts={}
def face(points,c):
    if c is None: return
    vertices,polys,colors=parts.setdefault(group,({},[],[]))
    ids=[]
    for x,y,z in points:
        p=tuple(round(v,5) for v in (x,-z,y))
        ids.append(vertices.setdefault(p,len(vertices)))
    polys.append(ids)
    colors.append(c)

def loft(rings,paint,cap=None):
    n=len(rings[0])
    for k,(a,b) in enumerate(zip(rings,rings[1:])):
        for i in range(n):
            j=(i+1)%n
            face([a[i],a[j],b[j],b[i]],paint(k,i) if callable(paint) else paint)
    if cap is not None:
        face(rings[0][::-1],cap)
        face(rings[-1],cap)

def bar(a,b,r,c,n=4,closed=False):
    a,b=Vector(a),Vector(b)
    d=(b-a).normalized()
    u=d.orthogonal().normalized()*r
    v=d.cross(u)
    rings=[[p+u*math.cos(i*math.tau/n)+v*math.sin(i*math.tau/n) for i in range(n)] for p in (a,b)]
    loft(rings,c)
    if closed: face(rings[-1],c)
    if closed is True: face(rings[0][::-1],c)

# Digitised from side.png, with the main axle at u=292. Use the drawing's
# horizontal scale on both axes. Explicit dimensions override the sketch.
def Z(u):return (292-u)*8.28/753-.35
def Y(v):return (275-v)*8.28/753
group='Airframe'
# u, half beam (m), underside, belt, roof. The tail cone ends at the
# bottom of the rudder, well forward of the rearmost fin tip.
stations=[
    (747,.036,206,199,191),(690,.084,219,200,182),
    (642,.141,221,186,148),(482,.35,226,174,154),(429,.442,227,168,153),
    (391,.489,228,164,132),(370,.506,229,163,123),
    (329,.535,229,162,118),(322,.541,229,161,117),
    (251,.556,227,152,109),(237,.55,226,149,107),
    (220,.539,224,146,116),(186,.515,220,137,133),
    (161,.503,217,143,133),(132,.47,210,145,134),
    (101,.431,198,146,137),(90,.387,183,156,140)]
def section(u,w,b,s,t):
    # Rake the side posts. The front window ends short of the cowling.
    top_shift={251:10,237:11,322:4,329:4,391:-12}.get(u,0)
    right=[(.66*w,t,top_shift),(.9*w,t+(s-t)*.20,top_shift),
           (w,s,0),(w,s+(b-s)*.2,0),(.98*w,s+(b-s)*.29,0),
           (.85*w,b-(b-s)*.13,0),(.51*w,b,0)]
    return [(sign*x,Y(y),Z(u+du)) for sign,points in ((1,right),(-1,reversed(right))) for x,y,du in points]
def livery(k,i):
    if stations[k][0] in (429,391,237,220) and i in (0,12,13):return glass
    if stations[k][0] in (391,370,322,237,220) and i in (1,11):return glass
    if i in (2,10):return blue
    if i in (3,9):return teal
    return white
loft([section(*s) for s in stations],livery,white)

# Tip and root chords traced independently. Keep the bottom of the wing
# above the window while blending the centre section into the cabin roof.
def wing(s,stations):
    profile=[(0,0),(.055,.44),(.21,.66),(.46,.55),(.738,.264),(.738,-.144),(.38,-.34),(.08,-.28)]
    rings=[[(s*x,y+t*h,z-d*u) for u,t in profile] for x,y,z,d,h in stations]
    loft(rings,lambda k,i:blue if k==len(rings)-2 else white)
    face(rings[-1],blue)

for s in [-1,1]:
    wing(s,[(0,1.85,.465,1.64,.202),(2.56,1.875,.465,1.64,.195),
            (5.30,1.945,.326,1.13,.153),(5.46,1.93,.29,1.02,.087)])
    # Span-stations and elevator hinge from top.png. Inboard trailing edge
    # is relieved either side of the rudder, then tapers towards the tip.
    def plan(pixel):return Z(51)-(pixel-51)*11/752
    def stabilizer(x,front,back,h):
        return [(s*x,.90+y*h,plan(u)) for u,y in [(front,0),(front+7,.6),(back,.19),(back,-.2),(front+7,-.4)]]
    rows=[stabilizer(0,482,532,.095),stabilizer(1.51,501,532,.071)]
    loft(rows,white)
    face(rows[-1],white)
    rows=[stabilizer(1.51,501,519,.071),stabilizer(1.57,502,519,.071),
          stabilizer(1.68,505,519,.06),stabilizer(1.7272,509,519,.036)]
    loft(rows,lambda k,i:blue if k==2 else white)
    face(rows[-1],blue)
    group='Elevator'
    def elevator(x,u):
        return [(s*x,.9+y,plan(a)) for a,y in [(532.5,.017),(u,.006),(u,-.006),(532.5,-.018)]]
    rows=[elevator(.082,542),elevator(.22,569)]
    # Balance horns move with the elevator, ahead of its hinge.
    tips=[elevator(1.51,557.86)]
    def horn(x,u):
        return [(s*x,.9+y,plan(a)) for a,y in [(519.5,.024),(u,.006),(u,-.006),(519.5,-.018)]]
    loft([horn(1.515,557.8),horn(1.61,557),horn(1.7272,554)],white,white)
    if s==1:
        loft(rows+tips,white,white)
    else:
        # AMM 06, starboard trim tab. Cut out its recess in the elevator.
        loft(rows+[elevator(.348,567.9)],white,white)
        loft([elevator(.348,558.4),elevator(1.212,551)],white,white)
        loft([elevator(1.212,560.44)]+tips,white,white)
        group='ElevatorTab'
        def tab(x,u):
            return [(-x,.9+y,plan(u+d)) for d,y in [(0,.005),(9,.004),(9,-.004),(0,-.005)]]
        loft([tab(.352,558.8),tab(1.208,551.46)],white,white)
    group='Airframe'
    # VOR aerials on the fin. Port is +X when the nose points down +Z.
    bar((0,2.485,plan(556)),(s*.424,2.485,plan(592)),.013,alloy)
    bar((s*5.427,1.94,.085),(s*5.49,1.94,.085),.039,white,4,'end')
    # Separate trailing edges. +X is port as seen from the cockpit.
    def trailing(x,y,z,d,h):
        return [(s*x,y+t*h,z-d*u) for u,t in [(.742,.26),(1,0),(.742,-.14)]]
    group='Flap'
    loft([trailing(.54,1.855,.465,1.64,.201),trailing(2.55,1.875,.465,1.64,.195)],white,white)
    group='PortAileron' if s==1 else 'StarboardAileron'
    loft([trailing(2.565,1.875,.465,1.64,.195),trailing(5.30,1.945,.326,1.13,.153)],white,white)
    group='Airframe'
    bar((s*.47,Y(216),Z(226)),(s*2.55,1.845,Z(260)),.046,white)
    bar((s*.40,Y(211),Z(307)),(s*1.27635,.195,-.35),.065,white)
    bar((s*.55,1.20,-.39),(s*.55,1.20,-.25),.019,alloy)
    bar((s*5.42,1.93,.23),(s*5.50,1.93,.23),.042,red if s==1 else green,4,'end')
    bar((s*.237,1.264,1.861),(s*.237,1.264,1.89),.094,tire,5,'end')
    bar((s*.49,Y(134),Z(186)),(s*.48,Y(112),Z(244)),.023,white)

# POH section 7, port leading-edge dual lamps, heated pitot, static port.
for x in (3.06,3.245):
    bar((x,1.895,.426),(x,1.895,.461),.084,tire,5,'end')
    bar((x,1.895,.46),(x,1.895,.469),.063,white,5,'end')
bar((2.06,1.852,.105),(2.06,1.62,.115),.018,alloy)
bar((2.06,1.62,.085),(2.06,1.62,.32),.014,alloy,4,True)
bar((.478,.984,1.04),(.505,.984,1.04),.014,alloy,4,'end')
def fin(profile,w,c):
    sides=[[(x,y,z) for z,y in profile] for x in [-w,w]]
    if c==white:loft(sides,c,c)
    else:
        for side in sides:face(side,c)
# Keep the published 8 ft 11 in maximum height at the beacon. Only the
# exposed fin rises above the traced cone, with the rudder swept aft.
# Sloping rudder hinge through (-4.78,.91) and (-5.56,2.59).
fin([(Z(599),Y(154)),(Z(642),Y(147)),(Z(733),2.635),(-5.36,2.608),(-5.32,2.515),(-5.495,2.44),
     (-4.78,.91),(Z(640),Y(189))],.046,white)
fin([(Z(644),Y(148)),(Z(734),2.62),(-5.35,2.594),(-5.31,2.518),(-5.48,2.44)],.048,blue)
fin([(Z(654),Y(148)),(-5.46,2.39),(-5.41,2.28)],.05,teal)
group='Rudder'
fin([(-4.79,.91),(-5.507,2.44),(-5.334,2.514),(-5.376,2.607),(-5.93,2.55),(Z(747),Y(206)),(Z(692),Y(216))],.042,white)
fin([(-5.516,2.445),(-5.345,2.516),(-5.38,2.6),(-5.90,2.54),(-5.84,2.36),(-5.51,2.45)],.044,blue)
fin([(-5.49,2.39),(-5.81,2.30),(-5.76,2.16),(-5.44,2.28)],.044,teal)
bar((0,2.505,-5.876),(0,2.505,Z(51)-8.28),.026,white,4,'end')
# Ground-adjustable rudder tab and trailing lamp.
fin([(-5.125,.89),(-5.22,1.12),(-5.265,1.12),(-5.17,.89)],.043,alloy)
group='Airframe'
bar((0,2.60,Z(745)),(0,2.72,Z(745)),.045,red,6,'end')
bar((0,.75,Z(162)),(0,.16,1.301),.047,alloy)
bar((0,1.894,-.60),(0,2.20,-.91),.014,alloy)
bar((0,1.28,Z(450)),(0,1.53,Z(462)),.011,alloy)
# Propeller diameter 76 in, vertical tip clearance 11.25 in.
# Apparent disc inclination estimated from POH side drawing (90,66)
# and (69,236). This visual alignment does not alter the thrust vector.
tilt=math.atan2(21,170)
sn,cs=math.sin(tilt),math.cos(tilt)
R=.9652
# POH Fig. 1-1 note 3 overrides the illustrated vertical station.
hub=11.25*.0254+R*cs
az=Z(79.5)
def shaft(x,y,z):
    return (x,hub+y*cs+z*sn,az-y*sn+z*cs)
def circle(r,d):
    return [shaft(r*math.cos(i*math.pi/4),r*math.sin(i*math.pi/4),d) for i in range(8)]
# McCauley MAG L-2 JHA hub thickness and spacer length, inches.
back=-3.438*.0254/2
loft([circle(.084,back-3.5*.0254),circle(.084,back)],alloy)
group='Spinner'
spinner=[circle(.158,-.115),circle(.121,.047),circle(.052,.209)]
loft(spinner,blue)
face(spinner[0][::-1],blue)
for i in range(8):face([spinner[-1][i],spinner[-1][(i+1)%8],shaft(0,0,(Z(51)-az)/cs)],blue)
for s in [-1,0,1]:
    x,y,z=1.27635*s,.195 if s else .16,-.35 if s else 1.301
    group='Wheels' if s else 'NoseWheel'
    def rim(dx,r):
        return [(x+dx,y+r*math.cos(i*math.pi/4),z+r*math.sin(i*math.pi/4)) for i in range(8)]
    loft([rim(-.065,y),rim(.065,y)],tire,tire)
    for sign in [-1,1]:
        face(rim(sign*.068,y*.55)[::sign],alloy)
    group='Fairings' if s else 'NoseFairing'
    def fair(d,w,h):
        return [(x+u*w,y+.084+v*h,z+d) for u,v in [(.7,1),(1,.32),(.83,-.65),(-.83,-.65),(-1,.32),(-.7,1)]]
    fairing=([fair(-.505,.073,.079),fair(-.19,.13,.148),fair(.155,.126,.14),fair(.345,.08,.083)] if s else
             [fair(-.53,.056,.072),fair(-.17,.125,.158),fair(.16,.124,.138),fair(.29,.057,.033)])
    loft(fairing,
         lambda k,i:blue if i in (1,3) else white,white)
group='Propeller'
# Two fixed-pitch blades. At the top, the leading edge moves towards -X
# and sits forward (+Z). Opposite blade is rotated 180 degrees, not mirrored.
for s in (-1,1):
    def blade(r,chord,deg,thick):
        angle=math.radians(deg)
        ca,sa=math.cos(angle),math.sin(angle)
        return [shaft(s*(d*ca+n*sa),s*r,-d*sa+n*ca) for d,n in
                [(-chord*.5,0),(-chord*.23,thick),(.5*chord,0),(-chord*.23,-.6*thick)]]
    rings=[blade(.095,.060,38,.026),blade(.24,.119,36,.021),
           blade(.49,.145,26,.015),blade(.7,.132,19,.011),
           blade(.87,.108,15,.008),blade(.943,.085,14,.006),blade(.96,.046,14,.004)]
    loft(rings,lambda k,i:orange if k>=4 else tire)
    for i in range(4):
        face([rings[-1][i],rings[-1][(i+1)%4],shaft(0,s*R,0)],orange)

# Preserve the editable polygon mesh. Export Blender's actual triangulation.
data={}
for name,(coords,polys,colors) in parts.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(list(coords),[],polys)
    assert not mesh.validate(),name
    for m in materials:mesh.materials.append(m)
    for f,c in zip(mesh.polygons,colors):
        f.material_index=c
        f.use_smooth=False
    bpy.context.collection.objects.link(bpy.data.objects.new(name,mesh))
    mesh.calc_loop_triangles()
    assert min(t.area for t in mesh.loop_triangles)>1e-9
    print(name,len(mesh.loop_triangles))
    data[name]=[[round(v*100000) for p in mesh.vertices for v in (p.co.x,p.co.z,-p.co.y)],
                [[t.material_index,*t.vertices] for t in mesh.loop_triangles]]
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'172S.blend'),compress=True)
out=root.parents[2]/'src/data/nz-172.js'
out.write_text('// Generated by reference/blueprints/Cessna-172S/model.py. Units 10 µm.\nconst NZ172_MESH='+json.dumps([palette,data],separators=(',',':'))+';\nconst NZ172_SHAFT='+json.dumps([hub,az,tilt])+';\n')
