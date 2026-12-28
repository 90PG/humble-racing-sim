"""R56 JCW aerodynamic kit, with black arches and brake ducts, in mm."""
from r_series import back, mirror


def skirt(pair,front,rear,front_in,rear_in):
    # A groove with a short trailing inlet runs between the wheeltubs.
    top = [(807,278,703),(802,278,-516),(807,278,-698)]
    low = [(819,219,703),(820,219,-578),(819,219,-719)]
    pair('paint',front_in,low[0],top[0],front)
    pair('paint',front,top[0],top[1])
    pair('paint',front,top[1],rear)
    pair('paint',rear,top[1],top[2])
    pair('paint',rear,top[2],low[2],rear_in)
    pair('paint',top[0],low[0],low[1],top[1])
    lip = [(787,264,-578),(793,233,-613),(797,233,-689),(795,264,-673)]
    edge = [top[1],low[1],low[2],top[2]]
    for i,outer in enumerate(edge):
        pair('paint',edge[i-1],outer,lip[i],lip[i-1])
    pair('trim',*lip)
    pair('trim',front_in,rear_in,low[1],low[0])
    pair('trim',rear_in,low[2],low[1])


def apron(pair,add,across,strip,belt,ankle,foot,front_floor):
    def panel(*pts):
        pair('paint',*pts)

    # Brake cooling air enters either side of the intercooler inlet.
    # The vertical separator turns into a deeper slot on each side.
    top = [(0,412,1893),(318,412,1873),(440,409,1845),(476,383,1825)]
    base = [(0,238,1893),(318,238,1873),(423,246,1846),(471,288,1818)]
    core = [(0,381,1857),(312,381,1837)]
    floor = [(0,262,1851),(312,262,1831)]
    strip('paint',belt[:3],top[:3])
    panel(belt[2],top[2],top[3],belt[3])
    strip('trim',top[:2],core)
    strip('trim',core,floor)
    strip('trim',floor,base[:2])
    blade = [(361,393,1863),(361,251,1863)]
    duct = [(386,372,1808),(386,272,1806),(431,291,1785),(435,369,1787)]
    pair('trim',top[1],core[1],blade[0])
    pair('trim',core[1],floor[1],blade[1],blade[0])
    pair('trim',floor[1],base[1],blade[1])
    pair('trim',top[1],blade[0],top[2])
    pair('trim',blade[1],base[1],base[2])
    rim = [blade[0],blade[1],base[2],base[3],top[3],top[2]]
    pair('trim',rim[0],rim[1],duct[1],duct[0])
    pair('trim',rim[1],rim[2],duct[1])
    pair('trim',rim[2],rim[3],duct[2],duct[1])
    pair('trim',rim[3],rim[4],duct[3],duct[2])
    pair('trim',rim[4],rim[5],duct[3])
    pair('trim',rim[5],rim[0],duct[0],duct[3])
    pair('trim',*duct)

    # Squared-off fog apertures, not a pair of lamps on a flat bumper.
    def wall(x,y,lift=0):
        return x,y,1748-.663*(x-600)+.061*(y-390)+lift
    a,b,c,d,e,f = mouth = [wall(x,y,15) for x,y in [
        (541,443),(504,361),(531,274),(665,296),(692,371),(673,446)]]
    inner = [wall(x,y,-16) for x,y in [
        (556,427),(529,357),(551,301),(648,315),(670,374),(659,427)]]
    strip('trim',inner+inner[:1],mouth+[a])
    pair('trim',*inner)
    pair('fog',*[wall(x,y,-11) for x,y in [(656,374),(643,407),(609,421),
        (576,407),(562,374),(576,341),(609,327),(643,341)]])
    panel(belt[3],top[3],b,a)
    panel(belt[3],a,f,belt[4])
    panel(top[3],base[3],b)
    panel(b,base[3],c)
    panel(belt[4],f,belt[5])
    panel(belt[5],f,e)
    corner = (719,321,1697)
    panel(e,d,corner,belt[5])
    panel(belt[5],corner,belt[6])
    panel(belt[6],corner,ankle)
    panel(corner,foot,ankle)
    lip = [(0,212,1910),(318,212,1890),(434,219,1855),
           (538,224,1817),(659,247,1733)]
    strip('paint',base[:3],lip[:3])
    panel(base[2],lip[2],lip[3],base[3])
    panel(base[3],lip[3],c)
    panel(c,lip[3],lip[4],d)
    panel(d,lip[4],corner)
    panel(corner,lip[4],foot)
    splitter = [(0,175,1914),(318,175,1895),(440,180,1860),
                (548,185,1823),(676,195,1740)]
    strip('trim',lip,splitter)
    pair('trim',lip[4],splitter[4],foot)
    inner_skirt,outer_skirt = (399,173,1731),(643,166,1681)
    add('trim',splitter[0],mirror(inner_skirt),inner_skirt)
    pair('trim',splitter[0],inner_skirt,splitter[1])
    pair('trim',splitter[1],inner_skirt,splitter[2])
    pair('trim',splitter[2],inner_skirt,splitter[3])
    pair('trim',splitter[3],inner_skirt,outer_skirt,splitter[4])
    pair('trim',splitter[4],outer_skirt,foot)
    pair('trim',outer_skirt,front_floor,foot)
    pair('trim',inner_skirt,front_floor,outer_skirt)
    across('trim',front_floor,inner_skirt)


def valance(pair,add,band,belt,ankle,foot,rear_floor):
    def panel(*pts):
        pair('paint',*pts)

    # The shallow centre vent is distinct from the deeper outboard
    # pockets. The painted bar continues under all three openings.
    top = [back(0,433,1782),back(374,433,1760),back(411,409,1750)]
    base = [back(0,380,1779),back(374,380,1757),back(411,401,1750)]
    upper = [back(0,421,1763),back(374,421,1741)]
    lower = [back(0,392,1759),back(374,392,1737)]
    band('paint',belt[:2],top[:2])
    panel(belt[1],top[2],top[1])
    band('trim',top[:2],upper)
    band('trim',upper,lower)
    band('trim',lower,base[:2])
    pair('trim',top[1],top[2],upper[1])
    pair('trim',upper[1],top[2],base[2],lower[1])
    pair('trim',lower[1],base[2],base[1])
    mouth = [back(475,443,1753),back(630,445,1714),back(665,404,1697),
             back(641,308,1701),back(502,300,1741),back(464,344,1750)]
    def well(x,y):
        return back(x,y,1715-.302*(x-501)+.055*(y-355))
    pocket = [well(x,y) for x,y in [(500,425),(618,425),(637,396),
              (622,328),(511,326),(489,352)]]
    a,b,c,d,e,f = mouth
    band('trim',mouth+[a],pocket+pocket[:1])
    pair('trim',*pocket)
    panel(top[2],belt[1],a)
    panel(a,belt[1],belt[2])
    panel(a,belt[2],b)
    panel(b,belt[2],belt[3],c)
    panel(c,belt[3],ankle)
    panel(c,ankle,d)
    panel(d,ankle,foot)
    panel(top[2],a,f,base[2])
    panel(base[1],base[2],f)
    edge = [back(0,339,1788),back(140,339,1788),back(199,256,1770),
            back(393,256,1750),back(528,260,1727),back(640,267,1699)]
    panel(base[0],base[1],edge[1],edge[0])
    panel(edge[1],base[1],edge[2])
    panel(base[1],edge[3],edge[2])
    panel(base[1],f,edge[3])
    panel(f,e,edge[3])
    panel(e,edge[4],edge[3])
    panel(e,d,edge[5],edge[4])
    panel(d,foot,edge[5])
    # Fold crosses both outlet centres at y = 199 + |x|.
    bottom = [back(0,199,1751),back(119,180,1733),back(191,189,1730),
              back(393,195,1709),back(528,201,1683),back(648,211,1651)]
    pair('trim',edge[0],edge[1],bottom[0])
    pair('trim',bottom[0],edge[1],bottom[1])
    band('trim',edge[1:],bottom[1:])
    pair('trim',edge[5],foot,bottom[5])
    pair('trim',bottom[5],foot,rear_floor)
    under = back(0,181,1647)
    for a,b in zip(bottom,bottom[1:]):
        pair('trim',a,b,rear_floor if a[0]>191 else under)
    pair('trim',bottom[3],rear_floor,under)
    add('trim',under,rear_floor,mirror(rear_floor))
