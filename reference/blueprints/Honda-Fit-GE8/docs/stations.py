"""2007 Fit RS FF 5MT. Honda G drawings for shared panels, RS bumpers from photos."""
code, key, version, color = 'GE8','fit08','2007 RS 5MT','c23a30'
reference = 'Honda 2007 G, common doors and greenhouse. 2011 Jazz rear. RS lower grille and bumpers.'
images = dict(front=(380,539,578/1.695), rear=(189,295,298/1.695),
              side=(755.5,549.5,849/2.500), top=(2015*1328/3900,369,1328/3.900))
size = 3920,1695,1525,2500,780
tracks = 1475,1460
side = 100,100,.056,.069,.081
sill, arch = 180,9
rocker = 253,15
crease = 855,-.083
belt = 963,-.083,788,.414
posts = 1275,None
quarter = [(1165,1010)]
# The grille is more upright than either flank of the headlamp.
nose = (568,[(0,0),(367,32),(650,199),(816,331)],[-.715,-1,-1],(763,948),(794,897))
bonnet = (0,913,1640)
head = ([[(418,654)],684,[(790,753)]],
        [[(457,726),(546,824)],901,[(710,912),(781,850)]])
chin = 239,-.29
bumper = .091,180
hatch = (890,[(0,1826),(420,1826),(640,1756),(792,1520)],
         [-.115,-.115,-.302],679,[998,998,1085],None)
pocket = 702,951,238,357,52
tail = ([[(491,740)],788,[(749,862),(773,930)]],
        [[(570,1045)],1062,[(695,1040),(768,970)]])
valance = (520,[(556,0)],.105,214)
# Lower hatch corner (half width, height, distance behind axle midpoint).
threshold = 444,558,1831
skirt_rise = .275
# RS rear insert (brow height, top and bottom half widths, depth station).
opening = 398,458,542,1853
corner_x = 743
cowl = [(0,974,1465),(400,971,1418),(710,958,1216)]
screen_foot = (0,988,1292)
back = [(0,1033,-1812),(400,1050,-1778)]
roof = [(0,1443,335),(0,1525,-260),(0,1517,-1005),(0,1473,-1395),(0,1428,-1610)]
roll = .063
rail = 199,(532,284),(529,-1580)
lintel = [(0,1385,-1560),(565,1360)]
sp_depth = 31
front_mid, rear_mid = (0,1259,803),(0,1222,-1692)
window = [(1200,893),(1170,941),(575,1248),(203,1393),(-270,1444),
          (-918,1431),(-1300,1380),(-1390,1349),(-1370,1193),(-1083,1109)]
window_mid = [(-170,1190)]
mirror = 1033,642,1010
trim = [('plate',1,[(165,365),(165,530)]),
        ('metal',2,[(380,961),(414,997)]),
        ('grille',0,[(0,609),(255,646),(374,724),(0,730)]),
        ('grille',1,[(0,251),(367,251),(515,294),(413,453),(0,453)]),
        ('grille',1,[(570,289),(751,303),(711,356),(524,367)])]
# GE/Jazz plan outline half-widths at the documented 23 stations (mm).
plan_widths = [[395,489,565,647,721,774,826,838,835,835],
               [835,835,844,844,847],
               [659,750,797,818,835,844,847,847]]
