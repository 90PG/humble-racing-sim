"""2004 Fit 1.5W FF 5MT. Honda's June 2004 dimensioned elevations."""
code, key, version, color = 'GD3','fit01','2004 1.5W 5MT','7fa08e'
reference = '2004 Honda Fit 1.5W. Honda front, side and plan. Shared GD hatch rear.'
images = dict(front=(607.5,843,970/1.675), rear=(220.5,411,401/1.675),
              side=(1143.5,916,1405/2.450), top=(1+1940*2179/3845,539,2179/3.845))
size = 3845,1675,1525,2450,715
tracks = 1440,1430
side = 100,100,.043,.101,.086
sill, arch, rear_crown = 180,-20,-30
rocker = 274,-14
# Continue the door shoulder to the lamp fold at 912 mm.
crease = 793.178,-.067
belt = 893,-.067,783,.425
posts = 1140,None
# The side elevation rolls over the grille before reaching the lamp shoulder.
nose = (535,[(0,0),(405,32),(659,122),(800,304)],[-.665,-.975,-.975],(663,870),(778,827))
bonnet = (0,837,1590)
head = ([[(449,592)],595,[(742,613),(764,666)]],
        [[(476,655)],851,[(693,854),(749,802),(772,709)]])
chin = 245,.53
bumper = .092,sill
# Lower hatch stays upright. The upper half of the lamp rakes forward
# with the garnish, leaving just a painted seam against the rear glass.
hatch = (912,[(0,1850),(366,1850),(680,1722),(792,1526)],
         [.060,-.047,-.075],642,[912,912,1071],None)
upright = [-.40,-.624,-.862]
pocket = 686,892,267,348,54
tail = ([(530,700),719,(748,738),(767,789)],(585,768),
        [(650,1058),1063,(694,1045),(734,1003)],604)
# Bottom corner of the hatch and the outer edge of the bumper ledge.
threshold = (402,574,-1843),(438,557)
valance = (496,[(722,95),(810,249)],.235,284)
cowl = [(0,940,1312),(400,934,1261),(684,932,1115)]
screen_foot = (0,933,1220)
glass_height = 1004
roof = [(0,1400,363),(0,1525,-337),(0,1509,-986),(0,1476,-1425),(0,1460,-1583)]
roll = .091
rail = 233,(534,311),(550,-1547)
# Factory 1.5W roof spoiler. The 1.5A rear reference has the plain hatch.
lintel = [(0,1403,-1542),(590,1369)]
sp_depth = 45
front_mid = (0,1202,750)
window = [(977,870),(915,935),(515,1193),(174,1347),(-345,1392),
          (-915,1374),(-1300,1335),(-1379,1304),(-1361,1163),(-1290,1093),(-1090,1018)]
window_mid = [(-260,1154)]
mirror = 972,665,950
trim = [('plate',1,[(165,315),(165,480)]),
        ('grille',0,[(0,540),(310,574),(390,636),(0,636)]),
        ('grille',1,[(0,251),(405,261),(502,298),(521,387),(0,387)])]
# Reference half-widths at nose, middle and tail stations (mm), traced from the GD plan.
plan_widths = [[455,592,670,729,765,788,818,831,832,836],
               [837,837,837,830,835],
               [723,771,790,803,822,829,836,835]]
