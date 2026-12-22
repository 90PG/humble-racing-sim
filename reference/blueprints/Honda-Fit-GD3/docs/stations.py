"""2004 Fit 1.5W FF 5MT. Honda's June 2004 dimensioned elevations."""
code, key, version, color = 'GD3','fit01','2004 1.5W 5MT','7fa08e'
reference = '2004 Honda Fit 1.5W. Honda front, side and plan. Shared GD hatch rear.'
images = dict(front=(607.5,843,970/1.675), rear=(220.5,411,401/1.675),
              side=(1143.5,916,1405/2.450), top=(1+1940*2179/3845,539,2179/3.845))
size = 3845,1675,1525,2450,715
tracks = 1440,1430
side = 100,100,.043,.117,.086
sill, arch, rear_crown = 180,-17,-43
rocker = 274,-14
# Continue the door shoulder to the lamp fold at 912 mm.
crease = 793.178,-.067
belt = 893,-.067,783,.425
posts = 1160,None
# The side elevation rolls over the grille before reaching the lamp shoulder.
nose = (535,[(0,0),(301,0),(641,117),(794,294)],[-.690,-.888,-1.166],(661,833),846)
bonnet = (267,835,1598)
head = ([[(441,600)],599,[(763,626),(772,691)]],
        [[(462,674)],749,[(616,805),(695,838)]])
chin = 246,.245
bumper = .052,sill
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
valance = (488,[(722,95),(810,249)],.208,211)
skirt_rise = .223
cowl = [(308,937,1312),(684,932,1115)]
screen_foot = (0,933,1227)
glass_height = 1004
roof = [(0,1404,348),(0,1475,-158),(0,1469,-958),(0,1425,-1427),(0,1417,-1593)]
roll = .038
# Narrow aerial foot on the roof panel and the tip projected behind it.
aerial = [(0,-1136),(9,-1146),(0,-1158)],-1187
# Meet the windscreen frame at the roof rail, with one flat A-pillar.
rail = None,(534,311),(550,-1552)
# Factory 1.5W roof spoiler. The 1.5A rear reference has the plain hatch.
lintel = [(0,1384,-1542),(593,1359)]
sp_depth = 34
front_mid = (0,1223,700)
window = [(977,870),(915,935),(515,1193),(174,1347),(-345,1392),
          (-915,1374),(-1300,1335),(-1384,1302),(-1372,1161),(-1305,1094),(-1090,1018)]
window_mid = [(-260,1154)]
mirror = 970,631
# Glass setback at x=815, sweep, outline and the two points on the cap.
mirror_glass = 41,.31,[(801,-43),(939,-38),(951,48),(806,64)]
mirror_cap = (816,977,721),(927,995,642)
trim = [('plate',1,[(165,315),(165,480)]),
        ('grille',0,[(0,540),(310,574),(429,645),(0,645)]),
        ('grille',1,[(0,251),(301,258),(502,298),(521,387),(0,387)])]
# Reference half-widths at nose, middle and tail stations (mm), traced from the GD plan.
plan_widths = [[455,592,670,729,765,788,818,831,832,836],
               [837,837,837,830,835],
               [723,771,790,803,822,829,836,835]]
