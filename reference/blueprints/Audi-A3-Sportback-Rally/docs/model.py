"""Five-door A3 Sportback, forest-stage car from Pegasus 3.

Build the skin in mm, +Z to the nose, Y up, axle midpoint at Z = 0.
The four reference images are the 03/2024 five-door Sportback drawing.
Run through the project background launcher with an independent output folder.
"""
import json
import sys
from pathlib import Path
from math import pi,cos,sin
from types import SimpleNamespace
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[1]))
from blender_shell import scene_for

out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True, parents=True)
views = dict(side=(2014.64,1310.24,2272/2.635), front=(960,1318,1552/1.816),
             rear=(966,1318,1551/1.816), top=(91+3770*2223.5/4352,964,3770/4.352))
scene,refs = scene_for(SimpleNamespace(code='A3',views='03/24 Sportback • stock',images=views),
                       here/'a3-pa-2024')
groups = {}
X,Y,Z = (1,0,0),(0,1,0),(0,0,1)
B,D = (0,0,-1),(0,-1,0)

def reflect(p):
    return (-p[0],p[1],p[2])

def face(tag, direction, *pts, both=True):
    pts = list(dict.fromkeys(pts))
    axis = max(range(3),key=lambda k:abs(direction[k]))
    if len(pts)<=4:
        indices = [(0,i-1,i) for i in range(2,len(pts))]
    else:
        flat = [Vector([v for k,v in enumerate(p) if k!=axis]) for p in pts]
        indices = tessellate_polygon([flat])
    assert len(indices)==len(pts)-2 and indices,(tag,pts)
    for row in indices:
        tri = [pts[i] for i in row]
        a,b,c = map(Vector,tri)
        n = (b-a).cross(c-a)
        assert n.length>1 and abs(n.dot(Vector(direction)))>.01,(tag,tri)
        if n.dot(Vector(direction))<0:
            tri.reverse()
        groups.setdefault(tag,[]).append(tri)
        if both:
            groups[tag].append([reflect(p) for p in reversed(tri)])

def span(tag, direction, a, b):
    face(tag,direction,reflect(a),a,b,reflect(b),both=False)

def strip(tag, direction, a, b):
    for i in range(1,len(a)):
        face(tag,direction,a[i-1],a[i],b[i],b[i-1])

# Skin coordinates are in mm. The film car uses one continuous window on each
# side in the game. The broad C-pillar stands forward of the rear wing root.
def mix(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))

# The stock side-window surround follows the outer gasket on the 03/24 drawing.
# Shoulder and roof edge are different curves from the centreline of the roof.
rail=[(744,959,912),(591,1319,271),(564,1382,-104),(547,1399,-408),
      (540,1384,-865),(558,1336,-1317),(772,975,-1664)]
rear_corner=(624,1011,-1772)
window=[(777,924,835),(718,1095,621),(636,1288,244),(599,1347,-80),
        (584,1341,-679),(590,1280,-1140),(681,1082,-1358),(706,1020,-1389),
        (779,983,-231)]
# Use the other diagonal on the rear corner so the C-pillar does not fold over.
anchors=[0,1,3,4,5,6,7]
for i,(a,b) in enumerate(zip(anchors,anchors[1:])):
    rim=[rail[i],rail[i+1],*reversed(window[a:b+1])]
    if i==4:
        rim=rim[1:]+rim[:1]
    face('frame',X,*rim)
footing=window[0]
face('glass',X,*window)
front_mid=(0,976,1040)
front_top=(0,1337,345)
back_mid=(0,1013,-1920)
back_top=(0,1362,-1311)
sun_mid=(0,1247,538)
sun_edge=mix(rail[1],rail[0],.242)
face('glass',Z,front_mid,rail[0],sun_edge,sun_mid)
face('scoop',Z,sun_mid,sun_edge,rail[1],front_top)
# The rear screen begins under the short, painted lip, not at the roof break.
screen_center=(0,1269,-1565)
screen_edge=mix(rail[-2],rear_corner,.30)
face('frame',X,rail[-2],rail[-1],screen_edge)
face('frame',X,screen_edge,rail[-1],rear_corner)
face('roof',B,back_top,rail[-2],screen_edge,screen_center)
face('glass',B,back_mid,rear_corner,screen_edge,screen_center)
# Leave the centre of the roof white between the two red shoulder bands.
ridge=[(419,1404,58),(384,1426,-376),(405,1409,-760)]
strip('roofRed',Y,rail[2:5],ridge)
for a,b in zip(ridge,ridge[1:]):
    span('roof',Y,a,b)
for mid,i,j,k in [(front_top,1,2,0),(back_top,-2,-3,-1)]:
    face('roof',Y,mid,rail[i],ridge[k])
    face('roof',Y,rail[i],rail[j],ridge[k])
    face('roof',Y,mid,ridge[k],reflect(ridge[k]),both=False)
# Roof intake, lower edge just below roof level.
s,t,u=(212,1318,358),(206,1408,378),(178,1436,-185)
span('scoop',Z,s,t)
span('scoop',Y,t,u)
face('scoop',X,s,t,u)

# Keep the black grille, intakes and blank rally panels in the existing
# trim draw call. UV coordinates are in chart pixels, with a bottom-left origin.
mapped={}
def panel(direction,projection,*pts,both=True,signed=False):
    start=len(groups.get('trim',[]))
    face('trim',direction,*pts,both=both)
    for i in range(start,len(groups['trim'])):
        mapped[i]=[projection(abs(x) if both and not signed else x,y,z) for x,y,z in groups['trim'][i]]

# The narrow door skin steps in behind the open front fender. The back flare
# grows out of the rear door and terminates at a free, vertical trailing edge.
def cap_uv(x,y,z):
    return (382+(z-1120)/6,88+(x-944)*.59)
knee=(985,405,-861)
def arch(sign):
    def pt(z,h,x=985):
        return (x,h,z*sign)
    front=sign>0
    ends=[pt(861,161),pt(1753,158 if front else 216)]
    upper=[pt(861,839,938) if front else pt(1180,816,924),pt(1735 if front else 1753,727 if front else 793,919 if front else 932)]
    edge=[pt(1318+dz,h) for dz,h in [
        (-387,158),(-387,354),(-350,514),(-244,647),(-86,714),
        (86,714),(244,647),(350,514),(387,354),(387,158)]]
    if not front:
        edge[-1]=ends[1]
    corners=[pt(861,806) if front else pt(1124,783),pt(1720 if front else 1753,702 if front else 776)]
    extra=[] if front else [knee]
    face('paint',X,*edge,ends[1],corners[1],corners[0],*extra,ends[0])
    strip('paint',X,corners,upper)
    if front:
        # The red cap is flush with the angled shoulder of the flare.
        def cap(t,key):
            a,b=[mix(c,d,t) for c,d in (corners,upper)]
            x,y,z=mix(a,b,key)
            return (x,y+4,z)
        panel(Y,cap_uv,cap(.28,.7),cap(.89,.7),cap(.89,.07),cap(.28,.07))
    # One rectangular inner well spans the four clearance-critical corners.
    # Keep the outer arch rounder than the invisible inside of the liner.
    inner=[pt(1318+dz,h,535) for dz,h in
           [(-412,158),(-412,729),(412,729),(412,158)]]
    for i in range(1,len(edge)):
        _,a,b=edge[i-1]
        _,c,d=edge[i]
        idx=0 if i==1 else 1 if i<=5 else 2 if i<9 else 3
        face('trim',(0,648-a-c,2636*sign-b-d),edge[i-1],edge[i],inner[idx])
    for i,k in enumerate((1,5,8)):
        face('trim',[(0,0,sign),D,(0,0,-sign)][i],edge[k],inner[i],inner[i+1])
    return ends,upper,corners

(f0,f1),(ft,fn),(fb,fc)=arch(1)
(r0,r1),(rt,rn),(rb,rc)=arch(-1)
df,dr=(895,272,774),(895,272,-295)
tf,tr=(895,850,774),(895,916,-1144)
bf,br=(875,211,779),(875,211,-312)
sf,sr=f0,r0
lf,lr=(985,204,861),(985,204,-861)
# The rear door flares from the trailing diagonal of the grey stripe.
shoulder=(895,782,-672)
heel=(895,394,-389)
door=(df,tf,tr,shoulder,heel,dr)
face('paint',X,*door)
face('paint',X,df,dr,br,bf)
face('paint',X,sf,lf,lr,sr)
# Upper shelf and recessed duct. The lower shelf runs into the side skirt.
brow=(947,757,-739)
pit=(936,709,-979)
toe=(944,425,-794)
lip=(962,718,-1039)
outer=(968,426,-846)
ledge=(975,393,-490)
foot=(975,211,-461)

face('paint',X,tr,shoulder,rt)
face('paint',Y,shoulder,brow,rb,rt)
face('paint',X,brow,pit,lip,rb)
face('grille',X,pit,toe,outer,lip)
face('paint',X,lip,outer,knee,rb)
face('paint',X,shoulder,heel,ledge,brow)
face('paint',X,brow,ledge,toe,pit)
face('paint',X,ledge,knee,outer,toe)
face('paint',X,heel,dr,br,foot,ledge)
face('paint',X,ledge,foot,lr,knee)

face('paint',Y,bf,br,foot,lr,lf)
cut=(985,418,861)
face('grille',X,df,tf,fb,cut)
face('paint',X,df,cut,f0)
face('grille',X,tf,ft,fb)
face('paint',X,bf,df,f0)
face('paint',Z,bf,f0,lf)
face('frame',X,footing,window[-1],tr)
face('frame',X,window[-1],window[-2],tr)
face('frame',X,window[-2],rail[-1],tr)
face('paint',Y,footing,tf,tr)
face('paint',Y,footing,tf,ft)
face('paint',X,footing,rail[0],ft)
face('paint',Y,rail[-1],tr,rt)
peak=(846,871,-1678)
face('paint',Y,rail[-1],rt,peak)
face('paint',Y,peak,rt,rn)
face('trim',X,(535,158,1753),(535,729,1753),(535,729,-1753),(535,158,-1753))
span('trim',D,(535,158,1753),(535,158,-1753))

# A single masked layer on each door pair. Positions are expressed in
# millimetres, so re-colouring the body leaves the unprinted areas clear.
def door_uv(x,y,z):
    return (236+z/5,(130 if x>0 else 264)+(y-268)/5)
panel(X,door_uv,*[(899,y,z) for x,y,z in (df,tf,tr,shoulder,dr)],signed=True)

# The crown falls into the top edge of the lights. The outer hood crease
# lands on the lamp instead of terminating in the middle of the fender.
def hood(x,z,offset=0):
    return (x,976-(z-1040)*.119-max(z-1790,0)*.343+offset,z)
hf=hood(404,2120)
Q=(828,770,1676)
hb=hood(611,1112,13)
hm=hood(492,1790)
face('paint',Y,hb,front_mid,rail[0])
face('paint',Y,front_mid,hb,hm)
face('paint',Y,front_mid,hm,reflect(hm),both=False)
span('paint',Y,hm,hf)
hump=(776,900,1260)
face('paint',Y,rail[0],hb,hump)
face('paint',Y,hb,hm,hump)
face('paint',Y,hm,hf,Q)
face('paint',Y,ft,rail[0],hump)
face('paint',Y,ft,hump,fn)
# Each lamp is a single white lens with a stepped lower edge,
# narrow at the grille, broader above the downward outer corner.
G=hf
R=(825,557,1840)
H,I,J=(596,603,2024),(727,610,1928),(708,544,1960)
face('paint',Y,hump,hm,Q)
face('paint',Y,hump,Q,fn)
face('paint',Y,Q,R,fn)
face('head',Z,G,Q,I,H)
face('head',Z,Q,R,I)
face('head',Z,R,I,J)
K,L,M=(534,560,2156),(830,523,2005),(976,547,1850)
face('paint',Z,G,H,K)
face('paint',Z,H,I,J)
face('paint',Z,J,L,K,H)
face('paint',Z,J,R,M,L)
face('paint',Z,fn,R,M)
# Wider, shallow octagon. The white border separates the black hood gap
# from the plain dark intake.
A,C,E=(362,271,2199),(496,248,2195),(857,174,2065)
corner=(449,311,2190)
O=(974,234,1862)
thin=(379,713,2131)
span('trim',Z,hf,thin)
rim=[(357,665,2164),K,corner,A]
span('paint',Z,thin,rim[0])
face('paint',Z,thin,G,K,rim[0])
face('grille',Z,reflect(rim[0]),rim[0],A,reflect(A),both=False)
face('grille',Z,*rim)
face('paint',Z,K,corner,C)
face('paint',Z,corner,A,C)
# Red returns wrap around the bottom of the triangular side ducts.
V,W,U,T=(693,499,2076),(852,510,1998),(921,300,1904),(608,293,2110)
F,N=(584,486,2144),(829,220,2008)
face('paint',Z,K,L,W,V,F)
face('paint',Z,K,F,C)
face('red',Z,F,V,T,C)
face('red',Z,C,T,N,E)
face('red',Z,E,N,U)
face('grille',Z,V,W,U,N,T)
face('paint',Z,W,L,M,O,E,U)
face('paint',X,fc,M,O,f1)
face('paint',X,fn,M,fc)
af,cf,ef=(501,148,2223),(740,148,2140),(965,148,1830)
span('paint',Z,A,af)
face('paint',Z,A,C,af)
face('paint',Z,af,C,E,cf)
face('paint',Z,E,O,ef,cf)
face('paint',X,ef,O,f1)
span('trim',D,af,f1)
face('trim',D,af,cf,ef,f1)
face('trim',Z,
      (-480,175,2222),(480,175,2222),(480,230,2213),(-480,230,2213),both=False)
span('trim',Z,(539,133,2225),(539,148,2223))
# Four solid dark intakes, of two different widths, sit just ahead of the screen.
for x,z,w,l in [(209,1155,150,321),(451,1166,105,257)]:
    face('trim',Y,
          hood(x,z,4+x*.021),hood(x+w,z,4+(x+w)*.021),
          hood(x+w-16,z+l,5+(x+w)*.010),hood(x-10,z+l,5+x*.010))
# The paired black marks sit to the left of the red lozenge as seen head-on.
def hood_uv(x,y,z):
    return (453+x/8.5,134+(z-1480)/5)
for z0,z1 in ((1480,1790),(1790,1990)):
    panel(Y,hood_uv,hood(-433,z0,4),hood(433,z0,4),hood(433,z1,4),hood(-433,z1,4),both=False)
# Tailgate under the return lip, shoulders of the lamps and rear extractor.
# The short diagonal on the outer lens is visible on the side of the car.
a,b,c=(310,876,-2032),(628,896,-1962),(805,888,-1840)
e,f=(604,796,-1983),(839,791,-1810)
low=(773,763,-1895)
g,h,j=(469,626,-2050),(695,630,-2024),(885,625,-1904)
face('paint',Y,back_mid,rear_corner,b,a)
face('paint',Y,rail[-1],rear_corner,b)
face('paint',Y,back_mid,a,reflect(a),both=False)
face('paint',Y,rail[-1],peak,c,b)
face('tail',B,a,b,e)
face('tail',B,b,c,f,low,e)
face('tail',X,c,peak,f)
face('paint',Y,rn,peak,f)
fold=(395,842,-1994)
span('trim',B,a,fold)
face('paint',B,a,e,fold)
span('paint',B,fold,g)
face('paint',B,fold,e,h,g)
face('paint',B,e,low,f,j,h)
step=(524,568,-2120)
k,l,m=(524,420,-2120),(885,568,-1940),(885,252,-1940)
span('paint',B,g,step)
span('paint',B,step,k)
face('paint',B,g,h,j,l,step)
u=(883,759,-1820)
v=(889,221,-1822)
face('trim',B,rc,u,v,r1)
face('paint',Y,rn,f,u,rc)
face('paint',X,f,j,u)
face('paint',X,j,l,m,v,u)
# The vent and reflector share one sloping panel below the shoulder.
def bumper(x,y):
    return (x,y,-2120+(x-524)*180/361)
o=bumper(766,308)
face('paint',B,step,l,m,o,k)
face('paint',B,m,o,v)
def duct(x,y):
    return (x,y,bumper(x,y)[2]-4)
def vent_uv(x,y,z):
    return (378+(x-510)/4,5+(y-306)/4)
panel(B,vent_uv,duct(518,554),duct(880,554),duct(875,316),duct(518,403))
p,q=(524,393,-2119),(766,281,o[2]-1)
span('red',B,k,p)
face('red',B,k,o,q,p)
base=(519,153,-1867)
span('trim',B,p,base)
face('trim',B,p,q,base)
face('trim',X,base,q,v)
face('trim',X,q,o,v)
for x in (145,436,743):
    bottom=138 if x<700 else 148
    z=-2119 if x<700 else -1997
    a0,b0,c0=(x,bottom,z),(x,393 if x<700 else 288,z),(x,155,z+295)
    a1,b1=[(x+16,y,z) for _,y,z in [a0,b0]]
    face('trim',X,a1,b1,c0)
    face('trim',(-1,0,0),a0,b0,c0)
    face('trim',B,a0,b0,b1,a1)
# Centre tailpipe, with a silver lip in the trim chart.
panel(B,lambda x,y,z:(143+x*.22,99+(y-320)*.22),
      (-62,382,-2135),(62,382,-2135),(62,258,-2135),(-62,258,-2135),both=False)
# The tailgate slopes away from the edge of the hatch.
def hatch(x,y):
    return (x,y,-2054+(y-626)*56/216)
def hatch_uv(x,y,z):
    return (272+x/4,4+(y-620)/4)
panel(B,hatch_uv,hatch(-390,842),hatch(390,842),hatch(390,626),hatch(-390,626),both=False)

# Two airfoil sections. The second deck continues down and around
# the fins at its two tips. All of these faces belong to one removable part.
def deck(edges):
    a,b,c=edges
    span('wing',Y,a,b)
    span('wing',B,b,c)
    span('wing',D,c,a)
bottom=[(618,1092,-1666),(618,1248,-2142),(618,1167,-2142)]
deck(bottom)
end=[(708,1358,-1760),(708,1482,-2196),(708,1414,-2196)]
deck(end)
for step,directions in [
    ([(826,1287,-1792),(834,1392,-2196),(774,1379,-2196)],[(1,1,0),B,(-1,-1,0)]),
    ([(796,1095,-1855),(813,1174,-2094),(754,1210,-2123)],[X,B,(-1,0,0)]),
    ([bottom[0],bottom[2],bottom[1]],[(1,-1,0),B,(-1,1,0)])]:
    for i,normal in enumerate(directions):
        j=(i+1)%3
        face('wing',normal,end[i],end[j],step[j],step[i])
    end=step
# The return shares its last three edges with the lower airfoil.
# Tapered side mounts. Each central vane rises from the lower wing to the
# underside of the upper wing and leaves the rear window visible in between.
def blade(x,w,profile):
    a,b,c=[(x,y,z) for y,z in profile]
    d=(x-w,b[1],b[2])
    face('wing',X,a,b,c)
    face('wing',(-1,0,0),a,d,c)
    face('wing',Z,a,b,d)
    face('wing',B,c,b,d)
blade(620,50,[(1064,-1519),(1384,-1869),(1187,-2118)])
blade(221,33,[(1130,-1800),(1390,-1920),(1166,-2030)])

# Tall, slim mirrors with their rear face pointing down the car.
ma,mb,mc=(944,905,498),(944,1059,489),(978,1040,589)
md,me,mf=(1012,905,498),(1012,1059,489),(979,923,589)
face('mirror',B,ma,mb,me,md)
face('housing',Y,mb,mc,me)
face('housing',D,ma,mf,md)
face('housing',X,md,me,mc,mf)
face('housing',(-1,0,0),ma,mb,mc,mf)
post=(790,922,589)
face('housing',B,ma,mix(ma,mb,.29),post)
face('housing',Z,mf,mix(ma,mb,.29),post)

# Colour chart in the same trim draw as the wheel liners. None marks bare
# paint. A solid white corner multiplies uncharted meshes in the traffic batch.
width,height=512,400
colors=[0x212832,0x0a1017,0x202a34,0x38434c,0x55616b,0x171d27,
        0xc5cbd0,0x367b82,0x131921,0x6e7478,0x949da4,0x343b45,
        0xffffff,None,0xe31e32,0x474f5e,0x13161f,0x9c1b2a,0xe5e8eb]
clear,scarlet,slate,ink=13,14,15,16
def detail(x,y):
    if x<5 and y<6:
        return 12
    if 126<=x<161 and 79<=y<119:
        r=(x+.5-143)**2+(y+.5-99)**2
        return 1 if r<9**2 else 9 if r<11**2 else clear
    return 0
pixels=[[detail(x,y) if x<174 and y<123 else clear for x in range(width)] for y in range(height)]

def stamp(project,index,*points):
    points=[project(x,y) for x,y in points]
    for v in range(int(min(p[1] for p in points)),1+int(max(p[1] for p in points))):
        hits=[]
        for (x,y),(r,s) in zip(points,points[1:]+points[:1]):
            if (y<=v+.5)!=(s<=v+.5):
                hits.append(round(x+(v+.5-y)*(r-x)/(s-y)))
        hits.sort()
        for i,j in zip(hits[::2],hits[1::2]):
            pixels[v][i:j]=[index]*(j-i)
# Measured separately on the two doors. The two dark shapes have the same
# reading order on either flank. Only the diagonal band is mirrored.
for side in (1,-1):
    def flank(z,y):
        return door_uv(side,y,z)
    stamp(flank,slate,(-757,905),(-253,887),(88,370),(-340,343),(-381,392))
    stamp(flank,scarlet,(-581,807),(-73,793),(258,374),(333,265),(-168,262),(-243,363))
    stamp(flank,8,(248,835),(813,808),(813,649),(248,670))
    if side>0:
        stamp(flank,ink,(346,623),(186,543),(121,589),(154,503),(80,446),(187,471),(247,414),(241,527))
        stamp(flank,ink,(93,576),(-39,520),(-96,567),(-72,477),(0,399),(-5,472))
    else:
        stamp(flank,ink,(-74,644),(91,563),(149,607),(117,530),(190,452),(77,486),(29,434),(43,530))
        stamp(flank,ink,(179,596),(318,533),(377,573),(335,486),(257,407),(275,496))
def cap_mark(z,x):
    return cap_uv(x,0,z)
stamp(cap_mark,slate,(1152,941),(1258,941),(1326,985),(1216,985))
stamp(cap_mark,scarlet,(1258,941),(1511,941),(1583,985),(1326,985))
def bonnet(x,z):
    return hood_uv(x,0,z)
stamp(bonnet,slate,(62,1480),(338,1480),(31,1879),(-245,1879))
stamp(bonnet,scarlet,(13,1529),(265,1529),(-55,1958),(-312,1958))
stamp(bonnet,ink,(-367,1503),(-235,1566),(-165,1523),(-202,1596),(-139,1642),(-237,1623),(-291,1676),(-277,1605))
stamp(bonnet,ink,(-169,1526),(-57,1564),(6,1527),(-28,1609),(-109,1660),(-84,1591))
def boot(x,y):
    return hatch_uv(x,y,0)
stamp(boot,slate,(-274,847),(-50,845),(119,665),(-103,657))
stamp(boot,scarlet,(-202,816),(14,811),(189,626),(-45,626))
stamp(boot,ink,(320,836),(179,778),(128,814),(153,763),(98,706),(168,731),(213,696),(202,751))
stamp(boot,ink,(117,823),(-4,779),(-49,806),(-30,734),(43,684),(28,759))
def vent(x,y):
    return vent_uv(x,y,0)
stamp(vent,17,(521,540),(830,546),(860,516),(555,510))
stamp(vent,1,(704,497),(842,497),(868,377),(855,339),(805,334),(659,431))
rows,seen,rgba=[],{},[]
for y in range(height):
    scan=tuple(pixels[y])
    assert len(scan)==width
    if rows and scan==prev:
        rows[-1][0]=y+1
    elif scan in seen:
        rows.append([y+1,seen[scan]])
    else:
        line=[y+1]
        for x,n in enumerate(scan):
            if x==width-1 or n!=scan[x+1]:
                line.extend((x+1,n))
        rows.append(line)
        seen[scan]=y
    prev=scan
    for idx in scan:
        rgb=colors[idx]
        if rgb is None:
            rgba.extend((0,0,0,0))
            continue
        rgba.extend(((rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255,1))
plain=[166,110]
uvfaces=[[i]+[round(x,3) for p in uv for x in p] for i,uv in mapped.items()]
chart=dict(size=[width,height],plain=plain,colors=colors,rows=rows,faces=uvfaces)
(out/'detail.json').write_text(json.dumps(chart))

def map_trim(mesh):
    layer=mesh.uv_layers.new(name='Rally trim')
    for poly in mesh.polygons:
        for i,(u,v) in zip(poly.loop_indices,mapped.get(poly.index,[plain]*3)):
            assert 0<u<width and 0<v<height,(u,v)
            layer.data[i].uv=(u/width,v/height)
    image=bpy.data.images.new('A3 • Rally trim',width=width,height=height,alpha=True)
    image.pixels.foreach_set(rgba)
    image.update()
    image.pack()
    mat=mesh.materials[0]
    if mat.node_tree is None:
        mat.use_nodes=True
    graph=mat.node_tree
    tex=graph.nodes.new('ShaderNodeTexImage')
    tex.image=image
    tex.location=(-510,160)
    graph.nodes.active=tex
    graph.links.new(tex.outputs[0],graph.nodes['Principled BSDF'].inputs['Base Color'])

    graph.links.new(tex.outputs['Alpha'],graph.nodes['Principled BSDF'].inputs['Alpha'])

# Preserve material boundaries, glass normals and the exact Blender triangle order on export.
colors=dict(paint='f2f4f7',frame='f2f4f7',roof='f2f4f7',glass='34495b',head='ffffff',tail='e32032',
            wing='212832',trim='212832',grille='0b1016',housing='212832',mirror='667785',
            red='e31e32',roofRed='e31e32',scoop='212832')
def material(tag,hexcolor):
    m=bpy.data.materials.new(tag)
    m.diffuse_color=[(v/255)**2.2 for v in bytes.fromhex(hexcolor)]+[1]
    m.roughness=.24 if tag=='glass' else .42
    return m

coords,parts,normals={},{},{}
for tag,tris in groups.items():
    verts={}
    faces=[[verts.setdefault(p,len(verts)) for p in tri] for tri in tris]
    mesh=bpy.data.meshes.new(tag)
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in verts],[],faces)
    mesh.update()
    assert not mesh.validate()
    obj=bpy.data.objects.new(tag,mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(material(tag,colors[tag]))
    if tag=='trim':
        map_trim(mesh)
    indices=parts[tag]=[]
    for poly in mesh.polygons:
        assert poly.area>1e-7,(tag,poly.index)
        poly.use_smooth=tag=='glass'
        for idx in poly.vertices:
            x,z,y=mesh.vertices[idx].co
            p=tuple(round(t*1000,3) for t in (x,y,-z))
            vertex=coords.setdefault(p,len(coords))
            indices.append(vertex)
            if tag=='glass':
                nx,nz,ny=mesh.vertices[idx].normal
                normals[vertex]=[round(t,6) for t in (nx,ny,-nz)]
counts={k:len(v)//3 for k,v in parts.items()}
print('A3 shell',sum(counts.values()),counts)
assert sum(counts.values())<=640
# Verify shared winding on all exterior panels, including light/paint seams.
edges=set()
for name in ('paint','trim','grille','frame','roof','roofRed','glass','head','tail','red','wing'):
    for tri in groups[name]:
        for edge in zip(tri,tri[1:]+tri[:1]):
            assert edge not in edges,(name,edge)
            edges.add(edge)
# The returned endplates close the two wing skins. All vane edges are paired.
wing_edges=[e for t in groups['wing'] for e in zip(t,t[1:]+t[:1])]
assert len(set(wing_edges))==len(wing_edges)
assert set(wing_edges)=={(b,a) for a,b in wing_edges}
assert set(normals)==set(parts['glass'])
assert max(x for x,y,z in coords)==1012
assert max(abs(x) for tri in groups['paint'] for x,y,z in tri)==985
# Wheels are for Blender inspection only. The game fits its own moving wheels.
wheels=bpy.data.collections.new('Wheel guides • 205/65 R15')
scene.collection.children.link(wheels)
tyre=material('tyre','20242a')
alloy=material('rim','282c33')
disc=material('disc','454b54')
for side in [-1,1]:
    for z in [-1.318,1.318]:
        def cylinder(rad,width,x,mat):
            bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=rad,depth=width,
                location=(side*x,-z,.32375),rotation=(0,pi/2,0))
            ob=bpy.context.object
            ob.data.materials.append(mat)
            wheels.objects.link(ob)
            scene.collection.objects.unlink(ob)
        cylinder(.32375,.205,.87,tyre)
        cylinder(.209,.009,.975,alloy)
        cylinder(.184,.005,.981,disc)
        cylinder(.062,.008,.987,alloy)
        for i in range(15):
            angle=2*pi*i/15
            bpy.ops.mesh.primitive_cube_add(size=1,location=(side*.989,-z+.124*cos(angle),.32375+.124*sin(angle)))
            ob=bpy.context.object
            ob.scale=(.011,.151,.014)
            ob.rotation_euler.x=angle
            ob.data.materials.append(alloy)
            wheels.objects.link(ob)
            scene.collection.objects.unlink(ob)
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.shading.color_type='TEXTURE'
        v.shading.show_object_outline=False
        v.overlay.show_cursor=False
        v.overlay.show_floor=False
        v.overlay.show_axis_x=v.overlay.show_axis_y=False
        v.region_3d.view_location=(0,0,.75)
        v.region_3d.view_distance=5.6
        v.region_3d.view_rotation=Vector((6,-7,2.8)).to_track_quat('Z','Y')
# A ready-to-render workbench view, without adding geometry to the export.
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.color_type='TEXTURE'
scene.display.shading.light='STUDIO'
scene.display.shading.show_object_outline=False
scene.view_settings.view_transform='Standard'
scene.view_settings.exposure=.38
scene.render.resolution_x=1600
scene.render.resolution_y=880
scene.render.resolution_percentage=100
scene.render.film_transparent=True
cameras=bpy.data.collections.new('Review cameras')
scene.collection.children.link(cameras)
def view(name,position,lens,aim=.74):
    camera=bpy.data.objects.new(name,bpy.data.cameras.new(name))
    cameras.objects.link(camera)
    camera.location=position
    camera.rotation_euler=(Vector((0,0,aim))-camera.location).to_track_quat('-Z','Y').to_euler()
    if lens:
        camera.data.lens=lens
    else:
        camera.data.type='ORTHO'
        camera.data.ortho_scale=4.94
    camera.hide_set(True)
    return camera
scene.camera=view('A3 • Front quarter',(6.66,-5.85,2.64),58,.711)
view('A3 • Stock side',(6,0,.74),None)
view('A3 • Rear quarter',(5.8,6.9,1.82),60)
scene['wheelbase_mm']=2636
scene['track_mm']=1740
scene['body_triangles']=sum(counts.values())
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
for ob in refs.objects:
    ob.data.filepath='//a3-pa-2024/'+ob.name+'.png'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'A3-Rally.blend'))
(out/'draft.json').write_text(json.dumps(groups))
def js(data):
    return json.dumps(data,separators=(',',':'))
def outline(path):
    return js([[z/1000,y/1000] for x,y,z in path])
# Follow the rear screen return and sill back to the A-pillar foot.
frame_outline=[footing,*rail[:-1],rear_corner,rail[-1],tr]
lines=['// Audi A3 Sportback • reference/blueprints/Audi-A3-Sportback-Rally/docs/model.py • mm',
       'export const a3Mesh={']
for key,values in {'xyz':[int(v) if v.is_integer() else v for pt in coords for v in pt],**parts}.items():
    lines.append('  '+key+':[')
    for start in range(0,len(values),18):
        lines.append('    '+js(values[start:start+18])[1:-1]+',')
    lines.append('  ],')
lines+=['  glassNormals:'+js(normals),'};']
lines+=['// Cut-out graphics on trim triangles, palette runs with exclusive row/column ends.',
        'export const a3Trim={','  size:'+js(chart['size'])+',plain:'+js(plain)+',',
        '  colors:'+js(chart['colors'])+',']
for key in ('rows','faces'):
    lines.append('  '+key+':[')
    lines.extend('    '+js(data)+',' for data in chart[key])
    lines.append('  ],')
lines+=['};',
        'export const a3Roofline='+outline(frame_outline)+';',
        'export const a3SideGlass='+outline(window)+';']
(out/'a3-rally-mesh.mjs').write_text('\n'.join(lines)+'\n')
