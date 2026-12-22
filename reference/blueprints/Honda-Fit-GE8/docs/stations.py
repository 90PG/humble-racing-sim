"""2007 Fit RS FF 5MT. Honda G drawings for shared panels, RS bumpers from photos."""
code, key, version, color = 'GE8','fit08','2007 RS 5MT','c23a30'
reference = 'Honda 2007 G, common doors and greenhouse. 2011 Jazz rear. RS lower grille and bumpers.'
images = dict(front=(380,539,578/1.695), rear=(189,295,298/1.695),
              side=(755.5,549.5,849/2.500), top=(2015*1328/3900,369,1328/3.900))
size = 3920,1695,1525,2500,780
tracks = 1475,1460
side = 100,100,.056,.027,.066
# Difference in half-width at the two arch crowns.
front_taper = 11.5
sill, arch = 180,9
rocker = 253,15
crease = 855,-.083
belt = 963,-.083,788,.414
posts = 1370,None
# The grille is more upright than either flank of the headlamp.
nose = (568,[(0,0),(390,46),(681,215),(814,346)],[-.735,-1,-1],(756,945),None)
bonnet = (278,911,1642)
head = ([[(418,654)],693,[(793,752)]],
        [[(457,726),(546,824)],920,[(714,897),(773,842)]])
chin = 239,-.29
bumper = .091,180
hatch = (890,[(0,1826),(420,1826),(640,1756),(792,1520)],
         [-.115,-.115,-.302],679,[998,998,1085],None)
pocket = 702,951,238,357,52
tail = ([[(491,740)],788,[(749,862),(773,930)]],
        [[(570,1045)],1062,[(695,1040),(768,970)]])
# The rear lamp plane fixes the depth at the 700 mm bumper corner.
valance = 520,700,.099,214
# Height and distance behind the axle midpoint at the foot of the hatch.
threshold = 558,1831
skirt_rise = .275
# RS insert, with its upper and lower half widths and the depth of the return.
opening = 398,394,469,20
cowl = [(302,970,1465),(689,973,1202)]
cowl_bend = 556,1365
screen_foot = (0,986,1295)
back = [(0,1033,-1812),(400,1050,-1778)]
roof = [(0,1450,325),(0,1525,-183),(0,1525,-1035),(0,1482,-1395),(0,1438,-1605)]
roll = .063
rear_lean = .186
# Intersect the straight A-pillar with the roof, then taper the rear frame.
rail = None,(549,289),(538,-1584)
lintel = [(0,1385,-1560),(540,1360)]
sp_depth = 31
front_mid, rear_mid = (0,1274,770),(0,1222,-1692)
# Two upper corners land on the folds of the window frame.
window = [(1200,893),(1170,941),(575,1237),(None,1393),(-271,1436),
          (None,1430),(-1300,1380),(-1403,1349),(-1380,1193),(-1083,1118)]
window_mid = [(-170,1190)]
mirror = 1030,698
mirror_glass = 33,.30,[(815,-52),(994,-40),(1013,39),(836,63)]
mirror_cap = (851,1031,763),(1001,1051,683)
# The corner with no fixed width follows the first fold of the nose.
trim = [('plate',1,[(165,365),(165,530)]),
        ('metal',2,[(380,961),(414,997)]),
        ('grille',0,[(0,608),(None,667),(374,724),(0,730)]),
        ('grille',1,[(0,251),(390,255),(515,294),(390,453),(0,453)]),
        ('grille',1,[(570,289),(751,303),(711,356),(524,367)])]
# GE/Jazz plan outline half-widths at the documented 23 stations (mm).
plan_widths = [[395,489,565,647,721,774,826,838,835,835],
               [835,835,844,844,847],
               [659,750,797,818,835,844,847,847]]
