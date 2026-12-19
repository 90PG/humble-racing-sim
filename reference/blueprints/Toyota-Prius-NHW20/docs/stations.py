"""NHW20 S, September 2003. Nurie CAD NHW20_DXF, original four-view sheet."""
code, key, version, color = 'NHW20','nhw20','2003 S','89adbf'
name = 'Toyota Prius II'
views = 'NHW20 • Japanese CAD, September 2003'
reference = 'NHW20 five-door. Centre the side drawing on the wheelbase. Front overhang 890 mm.'
images = dict(side=(940,678,399.40655),front=(440,678,403.46529),
              rear=(440,678,401.80786),top=(940,438,397.71387))
size = 4445,1725,1490,2700,890
tracks = 1505,1480
sill = 188
# Opening radius, haunch heights and taper towards the two bumper corners.
flank = 367,450,254,613,684,.045,.164,.18
shoulder = 914,.052,64,785,.374
posts = 1130,-1510
lamps = (625,745),(656,941)
mirror = 1024,733,1006
# Inner and swept wing planes. Chin and bonnet intersect these separately.
nose = 2865,.395,.885,3920,1.12,1.68,399,.103
chin = 591,599,643,670
brow = 703,864,(763,925)
head = ([[(497,640),(660,650)],663,[(755,671),(767,729)]],
        [[(494,678),(522,739)],817,[(616,889),(725,897),(756,868),(767,796)]])
bumper = 537,sill,.085,518,638,739,202
hatch = 2492,.32,.315,3942,1.75,.881,548,.096
tail_base = 692
deck = 1101,1081,1133,(706,1087)
tail = ([[(562,714)],719,[(747,721),(758,754)]],
        [[(578,1062)],1101,[(652,1076),(703,1004),(744,872)]])
valance = 526,249,.133,556,692,736,141
# Divider below the main backlight. Vertical glass between divider and garnish.
strip = 978
back = [(0,1207,-1891),(400,1188,-1863),(567,1158,-1839)]
wing = 'paint',[(0,1184,-2096),(545,1148,-1998)],40
cowl = [(0,1008,1432),(400,0,1394),(700,995,1301)]
roof = [(0,1412,430),(0,1490,-265),(0,1465,-805),(0,1416,-1139)]
roll = .052
rail = 382,(584,403),(553,-1116)
quarter = -1574,1170
front_mid, rear_mid = (0,1253,929),(0,1337,-1510)
window = [(1015,939),(1031,980),(688,1171),(347,1324),(-228,1421),
          (-825,1374),(-1221,1299),(-1465,1205),(-1454,1167),(-1240,1058)]
window_mid = (300,1129),(-742,1197)
trim = [('grille',0,[(0,609),(412,638),(460,688),(0,675)]),
        ('grille',1,[(0,300),(574,300),(581,338),(556,433),(0,423)]),
        ('accent',2,[(0,734),(160,734),(160,883),(0,883)])]
