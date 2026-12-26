"""Japanese EP3 Type R, 2001 and 2004. Coordinates (left, up, forward), mm.
Run via tools/blender-bg.py --factory-startup --python-exit-code 1 -P ... -- OUT
"""
from pathlib import Path
from types import SimpleNamespace
import sys

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root))
from blender_shell import Skin, End, build


def body(c):
    s = Skin()
    face = s.face
    fl = c.key == 'ep3fl'

    def strip(tag, a, b):
        for u, v, p, q in zip(a, a[1:], b, b[1:]):
            face(tag, u, v, p)
            face(tag, v, q, p)

    def bridge(tag, *rows):
        for a, b in zip(rows, rows[1:]):
            strip(tag, a, b)

    # The upper and lower bumpers share the lens seat. Actual lens faces
    # close the skin. All graphics are clipped to the folds of their carrier.
    nose_plan = [(0,2110),(325,2093),(648,1995),(800,1845)]
    nose = End(1,490,nose_plan,[-.76]*3)
    front = End(1,490,nose_plan,[.08]*3)
    hatch = End(-1, 640, [(0,1952),(390,1941),(678,1878),(798,1765)], [-.24]*3)
    rear = End(-1, 530, [(0,2025),(390,2008),(678,1942),(798,1815)], [.23]*3)

    def row(end, heights):
        outer = 800 if end.sign==1 else 798
        xs = [p[0] for p in end.panels]+[outer]
        return [end.point(i,x,y) for i,x,y in zip([0,1,2,2],xs,heights,strict=True)]

    front_low = row(nose,[490]*4)
    hood = row(nose,[661,670,789,797])
    # Single white lens per side. Capture the altered lower edge and
    # tapered inner corner of the projector assembly without painted bulbs.
    if fl:
        lamp = (([(383,529),(419,506)],514,[(759,522),(780,557)]),
                ([(427,571),(537,675)],733,[(741,765),(783,760)]))
    else:
        lamp = (([(409,524),(443,518)],526,[(766,535),(775,555)]),
                ([(430,565),(547,688)],744,[(724,762),(772,761)]))
    nose.surround(s,'head',front_low,hood,lamp)
    front_base = [(0,160,2073),(325,160,2056),(648,160,1958),(789,160,1800)]
    front_lip = [(0,209,2095),(325,209,2078),(648,209,1997 if fl else 1976),(806,209,1835)]
    chin = row(front,[232]*4)
    bridge('paint',front_base,front_lip,chin,front_low)
    # The early car has a single oval mouth. The facelift has a squared
    # centre opening, separate brake ducts and a deeper grille.
    if fl:
        front.insert(s,'grille',[(0,244),(375,244),(418,266),(445,357),(0,366)])
        front.insert(s,'grille',[(478,265),(540,255),(621,270),(637,319),(608,351),(485,355),(465,318)])
        nose.insert(s,'grille',[(0,508),(260,519),(311,552),(385,644),(0,646)])
    else:
        front.insert(s,'grille',[(0,235),(430,235),(508,252),(550,300),(544,339),(492,365),(0,365)])
        nose.insert(s,'grille',[(0,530),(246,537),(309,560),(382,639),(0,639)])
    front.insert(s,'accent',[(0,295),(165,295),(165,443),(0,443)],3.5)
    nose.insert(s,'red',[(0,538),(43,542),(52,622),(0,622)],6)
    hatch.insert(s,'red',[(0,900),(33,901),(36,954),(0,955)],4)
    back_base = [(0,241,-1926),(390,241,-1909),(678,218,-1841),(783,212,-1747)]
    back_lip = [(0,312,-1964),(390,312,-1947),(678,292,-1894),(802,288,-1777)]
    rear_fold = row(rear,[359,359,353,348])
    back_step = row(rear,[530]*4)
    back_low = row(hatch,[640]*4)
    deck = row(hatch,[995,988,971,967])
    strip('trim',back_base[:2],back_lip[:2])
    strip('paint',back_base[1:],back_lip[1:])
    bridge('paint',back_lip,rear_fold,back_step,back_low)
    # Both revisions use a single red silhouette per combination lamp.
    # The facelift's round reflector is inside that same lens.
    tail = (
        ([(513,661),(555,657)],664,[(762,669),(783,688)]),
        ([(641,933)],938,[(759,938),(783,915)])) if fl else (
        ([(511,663),(555,657)],664,[(762,669),(783,688)]),
        ([(645,920)],929,[(755,929),(785,912)]))
    hatch.surround(s,'tail',back_low,deck,tail,centre=False)
    # Recessed plate panel. Keep the centre seam aligned across the
    # sill and brow as well as the return behind the registration plate.
    def panel(x,y,depth=0):
        x,y,z = hatch.point(0,x,y)
        return x,y,z+depth
    foot,lip = panel(258,668),panel(353,885)
    inner_foot,inner_lip = panel(229,681,39),panel(316,856,39)
    s.paint(back_low[0],back_low[1],foot,panel(0,668))
    s.paint(back_low[1],deck[1],lip,foot)
    s.paint(deck[0],deck[1],lip,panel(0,885))
    s.paint(foot,lip,inner_lip)
    s.paint(foot,inner_lip,inner_foot)
    for a,b in [(foot,inner_foot),(lip,inner_lip)]:
        s.paint(panel(0,a[1]),a,b,panel(0,b[1],39))
    s.paint(panel(0,681,39),inner_foot,inner_lip,panel(0,856,39))
    face('accent',panel(0,694,36),panel(165,694,36),panel(165,842,36),panel(0,842,36))
    # The single pair of exhaust outlets sits on the right of the car.
    for x in (-573,-488):
        for tag,r,offset in [('metal',39,0),('grille',31,-2)]:
            ring = []
            for u,v in [(1,0),(.7,.7),(0,1),(-.7,.7),(-1,0),(-.7,-.7),(0,-1),(.7,-.7)]:
                ring.append((x+u*r,254+v*r,-1947+offset))
            face(tag,*ring,full=True)
    # Planar wheel arch ribbons. The wheel wells go inboard to 420 mm
    # for the swept envelope of a steered 215 section at -40 mm ride height.
    def shoulder(z):
        return 847.5, 783-.041*z, z

    def flank(z,y):
        return 847.5+.055*(y-shoulder(z)[1]),y,z

    def floor(p):
        return 420,155,p[2]

    F, R = shoulder(1660), shoulder(-1660)
    skirt = []
    for z in [-1285,1285]:
        arc = [(z+d,y) for d,y in [(-353,155),(-353,335),(-323,477),(-246,588),
                                    (-137,661),(0,689),(137,661),(246,588),(323,477),(353,335),(353,155)]]
        rim = [flank(u,y) for u,y in arc]
        inner = [(420,y,u) for u,y in arc]
        strip('trim',rim,inner)
        face('trim',*inner)
        a,b = shoulder(z-375),shoulder(z+375)
        s.fan('paint',a,*rim[:6])
        s.fan('paint',b,*rim[5:])
        s.paint(a,rim[5],b)
        skirt.extend([rim[0],rim[-1]])
    d,e,f,g = skirt
    left,right = shoulder(-910),shoulder(910)
    # Fold the long sill out, then tuck it in to meet the underfloor.
    sill_a = [(839,166,u[2]*.99) for u in (e,f)]
    sill_b = [(838,232,u[2]*.99) for u in (e,f)]
    sill_c = [(821,268,u[2]*.98) for u in (e,f)]
    bridge('paint',[e,f],sill_a,sill_b,sill_c,[left,right])
    for i,(u,v) in enumerate([(e,left),(f,right)]):
        s.fan('paint',u,sill_a[i],sill_b[i],sill_c[i],v)

    # The bumper sides, liner bottom and centre floor meet at the sill.
    for end,base,corner,outer in [(R,d,back_base,[back_lip,rear_fold,back_step,back_low,deck]),
                                  (F,g,front_base,[front_lip,chin,front_low,hood])]:
        s.fan('paint',end,base,corner[-1],*[a[-1] for a in outer])
        centre = (0,155,base[2])
        s.fan('trim',floor(base),base,*reversed(corner),centre)
    face('trim',e,f,floor(f),floor(e))
    face('trim',floor(d),floor(e),floor(f),floor(g),(0,155,g[2]),(0,155,d[2]))

    # Sweep the bonnet to the foot of the steeply raked, single-volume cabin.
    cowl = [(0,922,1150),(352,919,1126),(712,904,990),(785,877,910)]
    crown = [(0,812,1660),(350,811,1620),(678,826,1470),(808,803,1390)]
    bridge('paint',hood,crown,cowl)
    s.fan('paint',crown[-1],hood[-1],F,right,cowl[-1])
    A = cowl[-1]
    B = (780,962,-1515)
    s.paint(deck[-1],R,B)
    s.paint(B,R,left)
    s.paint(B,left,right)
    s.paint(B,right,A)
    # Roof crown, cant rails, screen edges and rear hatch glass.
    screen = [(0,1323,332),(333,1312,310),(561,1293,259),(617,1280,243)]
    roof1 = [(0,1416,-93),(330,1402,-100),(566,1376,-138),(602,1350,-143)]
    roof2 = [(0,1430,-699),(332,1417,-699),(568,1387,-702),(602,1364,-705)]
    roof3 = [(0,1407,-1285),(332,1396,-1282),(560,1373,-1282),(600,1346,-1282)]
    lintel = [(0,1363,-1540),(336,1358,-1535),(562,1335,-1515),(619,1307,-1470)]
    back = [(0,1328,-1578),(336,1321,-1573),(595,1295,-1534),(636,1270,-1507)]
    for lo,hi in [(cowl,screen),(deck,back)]:
        strip('glass',lo[:3],hi[:3])
        strip('roof',lo[2:],hi[2:])
    bridge('roof',screen,roof1,roof2,roof3,lintel,back)
    boundary = [A,screen[-1],roof1[-1],roof2[-1],roof3[-1],lintel[-1],back[-1],deck[-1],B]
    def window(z,y):
        return 781-.374*(y-913+.041*z),y,z
    pane = [window(z,y) for z,y in [(838,898),(202,1236),(-174,1312),(-701,1320),
              (-1220,1301),(-1297,1277),(-1373,1189),(-1419,1073),(-1355,1034)]]
    strip('frame',boundary+[A],pane+[pane[0]])
    face('glass',*pane)

    # One handle per flank, just below the shoulder on the door plane.
    def handle(z,y):
        x,h,u = flank(z,y)
        return x+3,h,u
    handle_loop = [handle(-380,756),handle(-362,772),handle(-204,765),
                   handle(-188,750),handle(-207,734),handle(-360,740)]
    face('metal',*handle_loop)
    # Painted mirror caps, dark pedestal and rear-facing reflective face.
    mirror = [(808,938,578),(960,951,624),(977,1039,624),(817,1050,579)]
    cap = [(798,947,682),(936,953,716),(948,1028,716),(810,1036,682)]
    strip('mirror',mirror[:2],mirror[3:1:-1])
    strip('housing',mirror,cap)
    strip('housing',cap[:2],cap[3:1:-1])
    # Tapered base seated on the side glass plane. Close both the
    # pedestal and cap along the same four-point opening.
    seat = [window(624,918),window(723,912),window(706,950),window(629,960)]
    seat = [(x+1,y,z) for x,y,z in seat]
    strip('trim',seat[:2],seat[3:1:-1])
    rim = [mirror[0],cap[0],cap[-1],mirror[-1]]
    strip('trim',seat+[seat[0]],rim+[rim[0]])
    # Roof spoiler, a tapered blade resting along the rear header.
    base = [(x,y+.2,z) for x,y,z in lintel]
    top = [(0,1400,-1540),(336,1395,-1535),(562,1383,-1515),(619,1362,-1470)]
    tip = [(0,1391,-1818),(336,1386,-1810),(555,1374,-1793),(646,1360,-1756)]
    return_edge = [(0,1352,-1810),(336,1348,-1802),(555,1333,-1785),(646,1300,-1748)]
    bridge('wing',base,top,tip,return_edge,base)
    strip('wing',[base[-1],top[-1]],[return_edge[-1],tip[-1]])

    def profile(points):
        return [[round(z/1000,6),round(y/1000,6)] for x,y,z in points]
    s.physics = dict(rimColor=0xf1eee3,paintRoughness=.48,headIntensity=.38,
        body=[[-2.025,.39,.53],[-1.66,.8475,.851],[1.66,.8475,.715],[2.11,.325,.49]],
        cabin=[[.877,.785,-1.515,.91,.780,.962],[1.35,.602,-1.282,-.143,.6,1.346]],
        windscreen=[.922,.712,1.15,1.43,.561,.332],
        roofline=profile(boundary),sideGlass=profile(pane),
        headCenter=[.603,.616,1.914894],rearIndicator=[.681,.711,-1.860135])
    s.stations = dict(cowl=cowl,hood=hood,deck=deck,rail=boundary,window=pane)
    return s


out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
modules = []
for year,key in [(2001,'ep3'),(2004,'ep3fl')]:
    c = SimpleNamespace(code='EP3-'+str(year),key=key,version=str(year),color='f3efe3',
        reference='Civic Si Service Manual 2-14, JDM Civic Type R '+str(year),
        views='EP3 three-door',size=(4135,1695,1430,2570,825),tracks=(1470,1470),sill=155,
        images=dict(front=(352,516,548/1.695),rear=(354,516,548/1.695),
                    side=(696,516,822/2.57),top=(690,320,1314/4.210)))
    modules.append(build(c,root/('Honda-Civic-'+c.code),out,body,'Civic Type R',900))
(out/'ep3-mesh.mjs').write_text('// Honda Civic Type R · generated by Honda-Civic-EP3-2001/docs/model.py\n'+'\n'.join(modules))
