"""1999 GT-R V-spec, BNR34. DXF stations relative to the two axles, mm."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(folder.parent))
from skyline_coupe import Body, between, export, metres


def canopy(s):
    # The outer rail follows 18483B. Across the car the roof turns down
    # more sharply beyond the 460 mm station, separate from the glass.
    def side(z,h):
        return 760-.486*(h-894)-.017*(z-680),h,z
    cowl = [(0,944,862),(394.4,937.7,826.2),(698.8,931.8,774.3),side(742,915)]
    lip = [(0,1297,248),(346,1291,220),(520,1284,157),side(118,1289)]
    wind = [cowl,[(0,1128,550),(363,1119,513),(580,1110,467),side(421,1120)],lip]
    roof = [lip]
    for z,h in [(101,1333),(-260,1360),(-512,1360),(-760,1342),(-906,1315)]:
        roof.append([(0,h,z),(461,h-10,z),side(z,h-23)])
    header = [(0,1290,-970),(346,1284,-970),(520,1276,-970),side(-970,1245)]
    roof.append(header)
    glass = [(0,1017,-1656),(374,1017,-1628),(615,1009,-1530),side(-1455,999)]
    back = [header,[(0,1159,-1300),(360,1152,-1290),(569,1141,-1235),side(-1212,1123)],glass]
    waist = [cowl[-1],side(610,887),side(70,887),side(-580,916),side(-1016,949),glass[-1]]
    upper = [side(z,h) for z,h in [
        (614,904),(460,1017),(148,1211),(76,1243),(-7,1258),(-186,1269),
        (-485,1276),(-592,1272),(-677,1252),(-795,1184),(-987,1037),(-1001,1013)]]
    lower = [side(z,h) for z,h in [
        (-980,992),(-871,975),(-570,944),(-150,922),(305,907),(524,903)]]
    s.cabin(wind,roof,back,waist,upper,lower)
    return cowl,waist,glass


def arch(s,front):
    # The original 696 mm arch crown needs clearance for the largest
    # replacement tyre with 40 mm drop. Keep the CAD shoulder above it.
    if front:
        z,inner = s.axle,427
        half = [(385,338),(367,493),(310,587),(222,685),(116,719)]
        peak = 731
        toe,heel = 136,158
        def face(d,h):
            return 882-.06*max(0,500-h)-.32*max(0,-d-280)-max(0,4-abs(d-200)*.037)
    else:
        z,inner = -s.axle,534
        half = [(363,343),(346,469),(295,570),(217,647),(114,700)]
        peak = 716
        toe,heel = 158,225
        def face(d,h):
            return 892.5-.061*max(0,536-h)-.105*max(0,-d-203)
    path = [(half[0][0],toe),*half,(0,peak),*[(-d,h) for d,h in half[::-1]],(-half[0][0],heel)]
    lip,brow = [],[]
    for d,h in path:
        x = face(d,h)
        lip.append((x,h,z+d))
        brow.append((x-8,h+.064*max(0,h-338),z+d*1.059))
    return brow,[brow[0],lip[0],lip[-1],brow[-1]],s.well(lip,brow,inner)


def flank(s,waist,fw,rw):
    # The rear shoulder builds from the back of the door, then runs through
    # the lamp corner. Both edges of the flare come from DXF entity 18483C.
    high = [(852.7,724,-625),(871.2,751,-816),(870.4,792,-1166),
            (860.8,821,-1650),(835.1,829,-1910),(805,823,-2146)]
    low = [(855,719,-625),(883,725,-816),(892.5,743,-1166),
           (882,774,-1650),(849,798,-1910),(805,823,-2146)]
    s.strip('paint',high,low)
    # Long front fender into a near-horizontal door crease. The sill kicks
    # inwards at the pinch weld, underneath the horizontal rubbing strip.
    crown = [(815,752.5,1809.2),(852.9,777.8,1691.8),(861.9,850.5,1305.4),(838.8,899.7,982.9),
             (834.2,863.1,742),(834.8,844.4,610),(834.5,850.1,70),(821.5,885.2,-580),
             (829.1,908.4,-1016),(812,958.5,-1455),(772.2,995,-1890),(766,982,-2142.2)]
    door = [(861,755,910),(856.3,739,742),(855.3,729,610),(857.6,721,70),(850.8,721,-580)]
    s.strip('paint',door[:4],crown[3:7])
    s.door(door[3],door[4],crown[7],crown[6],
           [(-276,808),(-499,808),(-503,841),(-271,841)])
    # Mirror pedestal sits below the forward corner of the window, cast
    # into the upper door pressing. It never splits the window opening.
    s.strip('paint',crown[4:6],waist[:2])
    panel = [waist[1],waist[2],crown[6],crown[5]]
    seat = [between(between(panel[3],panel[2],u),between(panel[0],panel[1],u),v)
            for u,v in [(.22,.38),(.36,.38),(.36,.9),(.22,.9)]]
    s.panel('paint',panel,holes=[seat])
    s.mirror(seat,963,976,426)
    s.strip('paint',crown[6:10],waist[2:])
    s.panel('paint',[door[-1],*high[:2],crown[7]])
    s.strip('paint',high[1:],crown[7:])
    # The upper fender surface meets the door without a diagonal bridge
    # over the front arch. Keep the last return separate from the skirt.
    s.panel('paint',[*crown[:2],*reversed(fw[2:5])])
    s.panel('paint',[*crown[1:4],door[0],*reversed(fw[4:10])])
    a,b = fw[-1],rw[0]
    left = [a,(837,206,905),(845,268,905),(833,295,905),(850,504,905),(855,517,905),door[0]]
    right = [b,(844,206,-896),(852,268,-896),(849,295,-896),(876,528,-896),(881,542,-896)]
    press = [(845,268,-575),(833,295,-575),(846,524,-575),(851,538,-575)]
    s.panel('paint',[a,b,right[1],left[1]])
    s.panel('paint',[left[1],right[1],right[2],press[0],left[2]])
    s.strip('paint',left[2:6],press)
    s.strip('paint',press,right[2:])
    s.panel('paint',[left[5],press[-1],*door[::-1]])
    s.panel('paint',[press[-1],right[5],low[1],low[0],high[0],door[-1]])
    s.panel('paint',[*left,*fw[9:-1]])
    s.panel('paint',[*right,*low[1:4],*reversed(rw[1:9])])
    return crown,low


def front(s,cowl,crown,arch):
    # The thin air dam steps forward of the bumper rail. The three lower
    # openings have a common floor but different depths and outer returns.
    toe = [(0,136,2234),(348,136,2199),(714,136,2017),(824,136,1801)]
    lip = [(0,177,2241),(348,177,2206),(714,177,2024),(824,177,1808)]
    sill = [(0,295,2241),(328,295,2209),(397,296,2178),(708,296,2025),(772,296,1957),(824,287,1808)]
    s.strip('trim',toe,lip)
    # The narrow slots on the V-spec air dam sit below the recessed
    # corner ducts. Keep their complete painted divider in the front view.
    s.panel('paint',[lip[0],lip[1],sill[2],sill[1],sill[0]],(0,1))
    def slot(u,v):
        return between(between(lip[1],lip[2],u),between(sill[2],sill[3],u),v)
    s.opening([lip[1],lip[2],sill[3],sill[2]],
              [slot(.16,.12),slot(.91,.12),slot(.95,.62),slot(.18,.62)],'duct')
    s.panel('paint',[lip[2],lip[3],*sill[5:2:-1]],(0,1))
    belt = [(0,506,2262.5),(322,506,2224),(488,506,2156),(700,506,2052),(776,506,1976),(826,506,1810)]
    brow = [(0,532,2205),(322,534,2179),(488,534,2124),(700,534,2030),(776,534,1964),(826,534,1811)]
    edge = (232,505,2250)
    s.panel('paint',[belt[0],edge,belt[1],brow[1],brow[0]],(0,1))
    s.strip('paint',belt[1:],brow[1:])
    center = [sill[0],sill[1],belt[1],belt[0]]
    well = [(x,y,z-32) for x,y,z in center]
    s.strip('trim',center[:3],well[:3])
    s.panel('trim',[center[2],edge,center[3],well[3],well[2]],(0,2))
    s.quad('duct',*well)
    # The bumper rolls past the signal and lower duct in two distinct flats.
    a,b,c,d = sill[2],sill[3],belt[2],belt[3]
    def port(u,v):
        return between(between(a,b,u),between(c,d,u),v)
    cut = [port(0,.62),port(1,.62)]
    s.panel('paint',[sill[1],a,cut[0],c,belt[1]],(0,1))
    s.panel('paint',[b,sill[4],belt[4],d,cut[1]],(0,1))
    s.quad('paint',sill[4],sill[5],belt[5],belt[4])
    s.opening([a,b,cut[1],cut[0]],[port(.07,.11),port(.94,.11),port(.94,.52),port(.01,.52)],'duct',22)
    s.opening([*cut,d,c],[port(.37,.665),port(.92,.665),port(.92,.96),port(.37,.96)],'duct')
    s.physics['frontIndicator'] = metres(port(.68,.815))
    # In the drawing the bottom and upper edges have a different sweep.
    base = [(0,556,2186),(355,556,2154),(541,556,2098),(691,566,2034),(789,572,1929)]
    top = [(0,711,2151),(355,711,2119),(541,737,2067),(691,752,2003),(789,750,1898)]
    s.strip('paint',brow[:4],base[:4])
    s.panel('paint',[*brow[3:],base[4],base[3]],(0,1))
    s.headlamp(base[1:],top[1:],[(381,576),(487,581),(692,590),(750,599),(758,611)],
               [(381,615),(399,700),(464,714),(692,737),(735,722),(754,689),(758,654)])
    # The top intake has a deeper lower reveal, and a painted bridge
    # separates it from the rectangular intercooler opening.
    p,q = (0,566,2185),(328,566,2150)
    r,t = (0,677,2160),(316,673,2129)
    s.quad('paint',base[0],base[1],q,p)
    s.quad('paint',q,base[1],top[1],t)
    s.quad('paint',r,t,top[1],top[0])
    s.quad('duct',p,q,t,r)
    hood = [[(0,784,2000),(413.9,788.2,1946.2),(639.9,768.9,1832.9),crown[0]],
            [(0,855,1700),(470,856.9,1651.3),(677.6,813.4,1640.7),crown[1]],
            [(0,919,1300),(541.9,918.7,1259.3),(710.3,880,1267.9),crown[2]],
            [(0,955,984),(572.6,950.2,980.3),(687.3,940,868.6),crown[3]]]
    s.panel('paint',[*top,*reversed(hood[0])],(0,2))
    s.paint_flats(*hood,cowl)
    s.face('paint',crown[3],cowl[-1],crown[4])
    # Wrap the outermost point of the lens back to the arch.
    s.panel('paint',[toe[-1],lip[-1],sill[-1],belt[-1],brow[-1],*arch[2::-1]])
    s.panel('paint',[brow[-1],base[-1],top[-1],crown[0],arch[2]])
    return toe


def trunk(s,glass,shoulder,top):
    # Two short uprights meet the underside of the adjustable blade.
    ledge = [(0,1017,-1656),(374,1017,-1628),(615,1009,-1530)]
    assert ledge==glass[:3]
    deck = [(0,1015,-1825),(662,1015,-1825)]
    s.panel('paint',[*ledge,*deck[::-1]],(0,2))
    s.panel('paint',[glass[2],glass[3],*shoulder[:2],deck[-1]],(0,2))
    footprint = [(370,1015,-1904),(465,1015,-1904),(479,1015,-2139),(361,1015,-2139)]
    def section(x,front,back,h):
        return [(x,h-21,front),(x,h,back),(x,h-17,back+6),(x,h-43,front+9)]
    blade = [section(0,-1948,-2199,1191),section(385,-1941,-2190,1190),
             section(455,-1935,-2188,1189),section(681,-1940,-2180,1187)]
    plate = [(681,h,z) for z,h in [(-1913,1182),(-2183,1228),(-2210,1219),
                                   (-2184,1150),(-2148,1122),(-1979,1118),(-1911,1150)]]
    # A single turnover continues onto the outer lamp bezel. Keep this
    # rake separate from the almost level surface under the two uprights.
    s.panel('paint',[deck[-1],*shoulder[1:],top[-1],top[-2]],(0,2))
    s.wing([*deck,*top[-2::-1]],footprint,blade,plate,15)


def rear(s,glass,crown,low,arch):
    # Match the sweep of the four transverse flats under the tail lenses.
    # The lamp surround is narrower than the bumper at the outer corners.
    base = [(0,691,-2282),(333,691,-2276.02),(534,691,-2253.56),(760,691,-2190.71)]
    top = [(0,1014,-2234),(333,1014,-2228.02),(534,1014,-2205.56),(760,983,-2147.31)]
    s.quad('paint',base[0],base[1],top[1],top[0])
    centres = s.lamps(base[1:],top[1:],[(449,815,74),(639,840,98)])
    s.physics['rearIndicator'] = metres(centres[0])
    trunk(s,glass,crown[-3:],top)
    rub = [(0,552,-2337.5),(195,552,-2334),(535,552,-2296),(704,552,-2249),(787,552,-2201)]
    belt = [(x,640,z+36.5) for x,y,z in rub]
    foot = [(x,375,z+32) for x,y,z in rub]
    s.paint_flats(base,belt[:4])
    s.face('paint',base[-1],belt[3],belt[4])
    s.paint_flats(belt,rub)
    s.paint_flats(rub[1:],foot[1:])
    opening = [(0,382,-2306.77),(172,382,-2303.68),(172,540,-2332.24),(0,540,-2335.33)]
    recess = [(x,y,z+31) for x,y,z in opening]
    s.quad('paint',foot[0],foot[1],opening[1],opening[0])
    s.quad('paint',foot[1],rub[1],opening[2],opening[1])
    s.quad('paint',rub[0],rub[1],opening[2],opening[3])
    s.strip('paint',opening,recess)
    s.quad('duct',*recess)
    # The V-spec diffuser wraps up to the twin exhaust pocket.
    lip = [(0,148,-2203),(195,154,-2199),(535,154,-2161),(704,210,-2140.1),(787,243,-2107.47)]
    s.quad('trim',foot[0],foot[1],lip[1],lip[0])
    s.outlets(lip[1:3],foot[1:3])
    s.paint_flats(foot[2:],lip[2:])
    s.panel('paint',[top[-1],base[-1],belt[-1],low[-1],crown[-1]],(0,1))
    s.panel('paint',[low[3],low[4],low[5],belt[-1],rub[-1],foot[-1],lip[-1],*arch[:7:-1]])
    return lip


def construct(c):
    s = Body(c)
    cowl,waist,back = canopy(s)
    fw,f,fi = arch(s,True)
    rw,r,ri = arch(s,False)
    crown,low = flank(s,waist,fw,rw)
    chin = front(s,cowl,crown,fw)
    tail = rear(s,back,crown,low,rw)
    s.floor([*chin,*f[:2]],fi,[*f[2:],*r[:2]],ri,[*tail,*reversed(r[2:])])
    s.physics['body'] = list(map(metres,[
        (-2337.5,195,552),(-2201,787,691),(-1910,848,829),(-1332.5,892.5,953),
        (-816,883,913),(-580,853,874),(610,859,846),(981,861,876),(1304,882,845),
        (1692,882,802),(1850,819,765),(2040,705,534),(2262.5,232,485)]))
    return s


if __name__=='__main__':
    export(folder,Path(sys.argv[sys.argv.index('--')+1]).resolve(),construct)
