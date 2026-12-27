"""1995 JDM BCNR33. A round-shouldered coupe with integral outer wing stays."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(folder.parent))
from skyline_coupe import Body, between, export, metres


def canopy(s):
    # The long glasshouse has a rounded rear corner, with much less
    # kick-up at the sill than the subsequent, shorter BNR34.
    def pillar(z,y):
        return 745-.47*(y-905)-.008*(z-120),y,z
    foot = [(0,983,920),(421.1,974.4,899.1),(647.3,947.7,816.2),pillar(724,905)]
    header = [(0,1301,304),(357,1293,266),(514,1280,214),pillar(157,1282)]
    wind = [foot,[(0,1147,630),(391,1136,579),(582,1117,523),pillar(430,1111)],header]
    roof = [header]
    for z,y in [(150,1346),(5,1360),(-425,1360),(-676,1358),(-875,1339)]:
        roof.append([(0,y,z),(459,y-12,z),pillar(z,y-36)])
    edge = [(0,1315,-1002),(335,1308,-985),(523,1283,-921),pillar(-904,1290)]
    roof.append(edge)
    sill = [(0,1090,-1671),(381,1083,-1654),(592,1059,-1537),pillar(-1446,1020)]
    back = [edge,[(0,1209,-1350),(359,1199,-1325),(552,1175,-1236),pillar(-1186,1157)],sill]
    waist = [foot[-1],pillar(651,886),pillar(145,901),pillar(-516,919),pillar(-1051,957),sill[-1]]
    upper = [pillar(z,h) for z,h in [
        (639,913),(445,1053),(257,1179),(145,1249),(69,1274),(-35,1285),
        (-210,1292),(-389,1292),(-521,1278),(-661,1243),(-798,1190),
        (-926,1114),(-1064,1021),(-1087,998)]]
    lower = [pillar(z,h) for z,h in [
        (-1071,984),(-918,973),(-566,952),(-317,941),(232,926),(558,914)]]
    s.cabin(wind,roof,back,waist,upper,lower)
    return foot,waist,sill


def wheelhouse(s,front):
    # The rear lip is nearly circular. At the front the lip starts lower
    # and opens wider at ground level for steering travel.
    if front:
        z,inside = s.axle,422
        arc = [(394,341),(373,487),(317,596),(232,678),(121,720)]
        fore,aft,peak = 149,174,734
        def width(d,y):
            return 888-.012*abs(d)-.105*max(-d-234,0)-.047*max(0,515-y)
    else:
        z,inside = -s.axle,530
        arc = [(371,337),(355,459),(305,572),(223,654),(118,702)]
        fore,aft,peak = 174,248,719
        def width(d,y):
            return 890-.096*max(0,abs(d)-144)-.07*max(0,508-y)
    path = [(arc[0][0],fore),*arc,(0,peak),*[(-u,y) for u,y in arc[::-1]],(-arc[0][0],aft)]
    lip,roll = [],[]
    for d,y in path:
        x = width(d,y)
        lip.append((x,y,z+d))
        roll.append((x-9,y+.071*max(0,y-339),z+1.064*d))
    return roll,[roll[0],lip[0],lip[-1],roll[-1]],s.well(lip,roll,inside)


def side(s,waist,front,rear):
    # One high, arched shoulder running from the headlight to the lamp
    # cut-out. The rear blister merges with the door by the trailing shut.
    rail = [(847.8,733.2,1826.8),(854.7,817.8,1636.3),(848.1,870.9,1358.9),(822,905.1,1003.5),
            (791.3,884.9,724),(799.5,866.4,651),(792.2,883.1,145),(791.2,900.2,-516),
            (810.2,925.4,-1051),(807.5,978.9,-1446),(788,983,-1745),(750,977,-1962),(720,971,-2148)]
    ridge = [(878,734,1651),(876.7,781,1360),(879.1,732,1053),(854.3,742,835),
             (846,761,145),(846.1,777,-571),(882,787,-1016),(890,790,-1420),
             (874,790,-1700),(809,786,-1950),(734,779,-2181)]
    s.panel('paint',[*rail[:4],*reversed(ridge[:3])])
    s.panel('paint',[*rail[3:7],*reversed(ridge[2:5])])
    s.door(ridge[4],ridge[5],rail[7],rail[6],
           [(-306,806),(-484,810),(-484,844),(-322,842)])
    # The top of each rear wing folds twice, with a broad planar section
    # over the wheel and a narrower return to the base of the glass.
    brow = [(819.1,891.7,-667),(851.1,897,-1051),(844,950,-1420),
            (828,950,-1700),(776,929,-1950),(726,920,-2181)]
    s.face('paint',rail[7],ridge[5],brow[0])
    s.strip('paint',ridge[5:],brow)
    s.strip('paint',brow,rail[7:])
    s.strip('paint',waist[:2],rail[4:6])
    base = [waist[1],waist[2],rail[6],rail[5]]
    post = [between(between(base[3],base[2],u),between(base[0],base[1],u),v)
            for u,v in [(.23,.12),(.41,.12),(.41,.9),(.23,.9)]]
    s.panel('paint',base,holes=[post])
    s.mirror(post,965,945,425)
    s.strip('paint',waist[2:],rail[6:10])
    # Run the shallow door moulding through the rear wheel at ~400 mm.
    # The rocker blade is separate from the crease, well below it.
    a = [front[-1],(827,204,899),(847,259,899),(818,286,899),
         (840,375,899),(845,391,899),ridge[3]]
    b = [rear[0],(827,204,-928),(847,259,-928),(818,286,-928),
         (868,407,-928),(873,423,-928),ridge[6]]
    crease = (844,417,-565)
    onset = (818,286,-565)
    s.strip('paint',a[:3],b[:3])
    s.panel('paint',[a[2],b[2],b[3],onset,a[3]])
    s.quad('paint',a[3],onset,crease,a[4])
    s.quad('paint',onset,b[3],b[4],crease)
    s.face('paint',a[4],a[5],crease)
    s.face('paint',b[4],b[5],crease)
    s.panel('paint',[a[5],crease,*reversed(ridge[3:6])])
    s.quad('paint',crease,b[5],ridge[6],ridge[5])
    s.panel('paint',[*a,ridge[2],*front[9:-1]])
    s.panel('paint',[*b,*reversed(rear[1:5])])
    s.panel('paint',[*ridge[:3],*reversed(front[3:10])])
    s.panel('paint',[*ridge[6:9],*reversed(rear[4:10])])
    return rail,ridge,brow


def nose(s,rail,ridge,arch,cowl):
    # The lower blade projects in front of the recessed bumper pan.
    toe = [(0,149,2284),(407,149,2241),(708,149,2108),(849,149,1814)]
    chin = [(0,166,2279),(407,166,2239),(708,166,2106),(849,166,1814)]
    lip = [(0,238,2203),(422,238,2177),(718,238,2050),(850,238,1793)]
    s.strip('trim',toe,chin)
    # Side brake-cooling slots below the corner intakes. The lower front
    # edge slopes back from the splitter, well below the moulded bumper.
    s.quad('trim',chin[0],chin[1],lip[1],lip[0])
    s.quad('trim',chin[2],chin[3],lip[3],lip[2])
    def slot(u,v):
        return between(between(chin[1],chin[2],u),between(lip[1],lip[2],u),v)
    slot_edge = [slot(.075,.045),slot(.897,.045),slot(.95,.87),slot(.1,.87)]
    s.panel('trim',[chin[1],chin[2],lip[2],lip[1]],(0,1),[slot_edge])
    s.quad('duct',*slot_edge)
    low = [(0,243,2229),(397,243,2195),(704,243,2068),(850,243,1808)]
    s.strip('trim',lip,low)
    bar = [(165,424,2285),(379,424,2262),(739,424,2091),(858,424,1809)]
    high = [(0,542,2309),(201,542,2300),(446,542,2250),(575,542,2200),(664,542,2150),
            (776,542,2049),(862,542,1810)]
    # Deep central intercooler pocket. The cheeks turn away on either side.
    # The unlettered 330 x 165 mm plate drops into the mouth. It shares
    # both upper corners with the bumper and the lower edge with the recess.
    plate = [(0,292,2271),(165,292,2271),(165,457,2301),(0,457,2301)]
    s.quad('bright',*plate)
    s.face('trim',plate[1],bar[0],plate[2])
    mouth = [low[0],low[1],(393,393,2251),bar[1],bar[0],plate[1],plate[0]]
    inside = [(x,y,z-43) for x,y,z in mouth]
    s.strip('trim',mouth,inside)
    s.panel('duct',inside,(0,1))
    a,b,c,d = low[1],low[2],bar[1],bar[2]
    def port(u,v):
        return between(between(a,b,u),between(c,d,u),v)
    s.opening([a,b,d,c,mouth[2]],[port(.19,.16),port(.89,.16),port(.93,.7),port(.83,.85),
                                 port(.22,.85),port(.16,.72)],'duct',26)
    # The flasher is recessed into the side duct, beside the centre intake.
    x,y,z = port(.78,.48)
    s.physics['frontIndicator'] = metres((x,y,z-26))
    s.strip('paint',low[2:],bar[2:])
    s.panel('paint',[plate[3],plate[2],*bar,*high[::-1]],(0,1))
    # The white lens tapers at the outside and curls around the corner of
    # the fender. Its inner edge sits beside the trapezoidal centre grille.
    base = [(0,549,2264),(282,549,2238),(536,549,2170),(735,549,2051),(829,549,1890)]
    top = [(0,647,2234),(282,647,2203),(536,673,2135),(735,676,2020),(829,680,1880)]
    s.panel('paint',[*high,*base[::-1]],(0,2))
    s.headlamp(base[1:],top[1:],[(297,552),(471,554),(677,555),(811,559)],
               [(297,570),(335,633),(415,651),(547,656),(662,650),(733,635),
                (786,621),(811,594)])
    p,q = (0,555,2263),(252,555,2232)
    r,t = (0,631,2226),(278,631,2200)
    s.quad('paint',base[0],base[1],q,p)
    s.quad('paint',base[1],top[1],t,q)
    s.quad('paint',top[1],top[0],r,t)
    s.quad('duct',p,q,t,r)
    # Broad bonnet, slightly peaked at the rails that run into the cowl.
    hood = [[(0,747,2153),(333,745,2116.9),(617.4,730.8,1955.7),rail[0]],
            [(0,848,1920),(368,842.2,1888.2),(680.9,817.3,1730.6),rail[1]],
            [(0,923,1500),(421,917.9,1455.1),(714.6,881.6,1373),rail[2]],
            [(0,962,1050),(439.7,956.3,1007.6),(735.3,923.5,884.3),rail[3]]]
    s.panel('paint',[*top[:4],*hood[0][2::-1]],(0,2))
    roll = (784,698,1938)
    s.quad('paint',roll,rail[0],hood[0][2],top[3])
    s.quad('paint',roll,top[3],top[4],rail[0])
    s.paint_flats(*hood,cowl)
    s.face('paint',rail[3],rail[4],cowl[-1])
    s.panel('paint',[toe[-1],chin[-1],lip[-1],low[-1],bar[-1],high[-1],*arch[2::-1]])
    s.panel('paint',[high[-1],base[-1],top[-1],rail[0],ridge[0],arch[3],arch[2]])
    return toe


def spoiler(s,back,rail,top):
    # The two moulded end plates *are* the wing supports on the R33.
    # A single web wraps around each end of the adjustable centre blade.
    # Preserve the fall of the boot under both feet, including when the
    # stays are removed. The lid drops 39 mm towards the lamp panel.
    def lid(x,z):
        return x,1052+(z+1770)*39/444-x*10/579,z
    deck = [lid(0,-1770),lid(579,-1770)]
    s.panel('paint',[*back[:3],*deck[::-1]],(0,2))
    s.panel('paint',[back[2],back[3],rail[0],rail[1],deck[1]],(0,2))
    foot = [lid(548,-1801),lid(620,-1784),lid(651,-2148),lid(573,-2148)]
    s.panel('paint',[*deck,*rail[1:],*top[::-1]],(0,2),[foot])
    inside = [foot[0],foot[3],(593,1184,-2225),(593,1208,-2211),
              (593,1189,-2014),(593,1169,-1950)]
    out = [foot[1],foot[2],(663,1184,-2225),(655,1208,-2211),
           (650,1189,-2014),(642,1169,-1950)]
    s.strip('paint',inside[1:]+inside[:1],out[1:]+out[:1])
    def blade(x,y):
        return [(x,y-18,-2013),(x,y,-2194),(x,y-18,-2190),(x,y-42,-2018)]
    wing = [blade(0,1183),blade(413,1184),blade(593,1187)]
    s.panel('paint',inside,holes=[wing[-1]])
    s.panel('paint',out)
    for a,b in zip(wing,wing[1:]):
        s.tube('paint',a,b)


def tail(s,rail,ridge,brow,arch,back):
    # The pair of near-equal round lamps sits above one dark garnish.
    base = [(0,699,-2298),(316,699,-2282),(515,699,-2261),(706,699,-2240)]
    top = [(0,1013,-2214),(316,1008,-2204.75),(515,1005,-2184.5),(706,979,-2170)]
    s.quad('paint',base[0],base[1],top[1],top[0])
    s.lamps(base[1:],top[1:],[(431,777,65),(594,783,68)])
    spoiler(s,back,rail[9:],top)
    # Pair the garnish and the bumper by crease, not by nearest vertex.
    # Each pair of transverse edges has the same sweep in plan view.
    strip = [(0,640,-2304),(370,640,-2294.56),(650,640,-2266.99),(706,640,-2241.36)]
    s.strip('trim',base[:3],strip[:3])
    # The short return around the corner starts below the outer lamp.
    # Keep the signal on the broad flat, clear of that return.
    s.quad('trim',base[3],strip[3],strip[2],base[2])
    a,b = [between(p,strip[2],.5) for p in base[2:]]
    s.physics['rearIndicator'] = metres(between(a,b,(612.5-a[0])/(b[0]-a[0])))
    bar = [(0,563,-2366),(196,563,-2361),(521,563,-2329),(698,563,-2248),(768,563,-2088)]
    low = [(x,498,z+4) for x,y,z in bar]
    foot = [(x,341,z+51) for x,y,z in bar]
    s.paint_flats(strip,bar[:4])
    s.face('paint',strip[-1],bar[3],bar[4])
    s.paint_flats(bar,low)
    s.paint_flats(low[1:],foot[1:])
    outer = [(0,355,-2319.19),(164,355,-2315.01),(164,491,-2355.72),(0,491,-2359.9)]
    inset = [(x,y,z+27) for x,y,z in outer]
    s.strip('paint',outer,inset)
    s.quad('duct',*inset)
    s.quad('paint',low[0],low[1],outer[2],outer[3])
    s.quad('paint',low[1],foot[1],outer[1],outer[2])
    s.quad('paint',foot[0],foot[1],outer[1],outer[0])
    lip = [(0,224,-2205),(196,221,-2200),(521,221,-2168),(698,292,-2152.08),(750,279,-2021.31)]
    s.quad('trim',foot[0],foot[1],lip[1],lip[0])
    s.outlets(lip[1:3],foot[1:3])
    s.paint_flats(foot[2:],lip[2:])
    s.panel('paint',[top[-1],base[-1],strip[-1],ridge[-1],brow[-1],rail[-1]],(0,1))
    s.panel('paint',[*ridge[8:],strip[-1],bar[-1],low[-1],foot[-1],lip[-1],*arch[:8:-1]])
    return lip


def construct(c):
    s = Body(c)
    cowl,waist,back = canopy(s)
    front,f,fi = wheelhouse(s,True)
    rear,r,ri = wheelhouse(s,False)
    rail,ridge,brow = side(s,waist,front,rear)
    chin = nose(s,rail,ridge,front,cowl)
    skirt = tail(s,rail,ridge,brow,rear,back)
    s.floor([*chin,*f[:2]],fi,[*f[2:],*r[:2]],ri,[*skirt,*reversed(r[2:])])
    s.physics['body'] = list(map(metres,[
        (-2366,196,563),(-2248,698,640),(-1950,809,783),(-1700,874,790),
        (-1360,890,790),(-1016,882,787),(-571,846,777),(724,848,743),
        (1053,878,732),(1360,888,772),(1651,884,754),(1836,854,682),
        (2041,779,542),(2250,446,542),(2309,201,542)]))
    return s


if __name__=='__main__':
    export(folder,Path(sys.argv[sys.argv.index('--')+1]).resolve(),construct)
