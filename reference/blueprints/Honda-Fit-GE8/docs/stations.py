"""2007 Fit RS FF 5MT. Honda G drawings for shared panels, RS bumpers from photos."""
code, key, version, color = 'GE8','fit08','2007 RS 5MT','c23a30'
reference = 'Honda 2007 G, common doors and greenhouse. 2011 Jazz rear. RS lower grille and bumpers.'
images = dict(front=(380,539,578/1.695), rear=(189,295,298/1.695),
              side=(755.5,549.5,849/2.500), top=(2015*1328/3900,369,1328/3.900))
size = 3920,1695,1525,2500,780
tracks = 1475,1460
side = 100,100,.132,.004,.057
# Difference in half-width at the two arch crowns.
front_taper = 18.5
sill, arch = 180,9
rocker = 253,7
crease = 702,-.070
belt = 957,-.070,788,.427
belt_sweep = .012
posts = 1345,None
# The grille is more upright than either flank of the headlamp.
nose = (603,[(0,0),(390,44),(745,263),(814,344)],[-.903,-1.195,-1.29],(756,965),None)
bonnet = (278,911,1642)
head = ([[(417,660)],708,[(794,731)]],
        [[(522,785)],938,[(717,921),(768,850)]])
chin = 239,-.29
bumper = .091,180
hatch = (890,[(0,1826),(420,1826),(617,1752),(760,1517)],
         [-.115,-.115,-.45],679,[1000,1000,1101],None)
pocket = 702,951,238,357,52
tail = ([[(484,754)],792,[(707,860),(760,952)]],
        [[(548,1022)],1057,[(649,1081),(751,999)]])
# The rear lamp plane fixes the depth at the 707 mm bumper corner.
# Roll height and half-width at the trailing foot of the rear wheel arch.
return_height, return_width = 465,703
valance = 520,707,.099,256
# Height and distance behind the axle midpoint at the foot of the hatch.
threshold = 558,1831
skirt_rise = .09
# RS insert, with its upper and lower half widths and the depth of the return.
opening = 398,394,469,20
cowl = [(302,970,1465),(689,973,1202)]
cowl_bend = 556,1365
screen_foot = (0,986,1295)
# The outer seal meets the D-pillar above the forward tip of the light.
back = [(0,1034,-1815),(466,1078,-1768),(657,1099,-1642)]
roof = [(0,1450,325),(0,1525,-183),(0,1525,-1035),(0,1479,-1421),(0,1443,-1585)]
roll = .063
rear_lean = .086
# Intersect the straight A-pillar with the roof, then taper the rear frame.
rail = None,(549,289),(431,-1576)
lintel = [(0,1408,-1572),(534,1397)]
sp_depth = 23
front_mid, rear_mid = (0,1274,770),(0,1258,-1708)
# Two upper corners land on the folds of the window frame.
window = [(1200,893),(1170,941),(575,1237),(None,1393),(-271,1436),
          (None,1430),(-1290,1386),(-1409,1360),(-1390,1202),(-1083,1118)]
glass_bow = 3
window_mid = [(-170,1190)]
mirror = 1030,698
mirror_glass = 33,.30,[(815,-52),(994,-40),(1013,39),(836,63)]
mirror_cap = (851,1031,763),(1001,1051,683)
# The corner with no fixed width follows the first fold of the nose.
trim = [('plate',1,[(165,365),(165,530)]),
        ('metal',2,[(380,961),(414,997)]),
        ('grille',0,[(0,612),(None,667),(374,724),(0,730)]),
        ('grille',1,[(0,251),(390,255),(515,294),(390,453),(0,453)]),
        ('grille',1,[(570,289),(751,303),(711,356),(524,367)])]
# GE/Jazz plan outline half-widths at the documented 23 stations (mm).
plan_widths = [[395,489,565,647,721,774,826,838,835,835],
               [835,835,844,844,847],
               [659,750,797,818,835,844,847,847]]
