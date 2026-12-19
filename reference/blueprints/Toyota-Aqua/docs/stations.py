"""NHP10 S, 2012, before the facelift. Millimetres from the wheelbase midpoint."""
code, key, version, color = 'NHP10','hybrid12','2012 S','42bed0'
name = 'Toyota Aqua'
views = 'NHP10 • JP side and plan • PH Prius c front and rear, exterior only'
reference = 'Five-door Aqua S. JDM tracks. The C pillar and belt run directly into the tall one-colour lamp.'
images = dict(side=(835.35,612,943.1/2.55),top=(44+1452*2085/3995,411.2,1452/3.995),
              front=(397,574,558/1.695),rear=(374,574,553/1.695))
size = 3995,1695,1445,2550,810
tracks = 1480,1475
sill = 225
flank = 356,441,245,602,668,.04,.152,.21
shoulder = 847,.078,116,760,.53
# The back of the frame is set by the rear glass corner.
posts = (1105,)
# Lower door crease, turning up towards the rear wheel.
swash = [(804,342),(-184,383),(-829,504)],104,14
lamps = (604,771),(610,1114)
front_signal = (697,478)
signal_size = 36,44
mirror = 1000,693,1008
nose = 2564,.429,.631,3806,1.67,1.215,378,.109
chin = 572,572,564,658
brow = 736,869,916
head = ([[(403,688),(478,691),(541,665)],688,[(753,706),(766,749)]],
        [[(442,732),(555,801)],839,[(704,893),(732,898),(768,839)]])
bumper = .163,.09,606,515
lip = 290,252,17
# The backlight, lamp shoulders and hatch meet at the two jambs.
back = [(0,1017,-1828),(400,1014,-1808),(590,1009,-1685)]
lintel = [(0,1282,-1596),(553,1232,-1546)]
gate = (0,605,-1808), (594,701,-1738)
plate_well = (276,899),(309,848,-1842),(291,839,-1758),(387,669)
# Outer contour only. Roof corner (x,y,z), shoulder (z,y), lower crease z,
# then the lower cut (z,y). The lower crease meets the backlight corner.
lens = (607,1232,-1524),(-1458,1042),-1496,(-1596,830)
lens_base = 784,766
valance = 551,316,.185
bumper_depths = (510,1875),(683,1807),1752,1.6
cowl = [(0,997,1205),(400,0,1169),(705,990,1050)]
roof = [(0,1370,364),(0,1445,-343),(0,1421,-942),(0,1385,-1340)]
roll = .053
rail = (329,)
rear_crease = -1140
wing = (0,1331,-1674),-1619,37
front_mid, front_outer = (0,1211,805),(390,1192,763)
rear_mid, rear_outer = (0,1148,-1731),(384,1138,-1709)
window = [(902,897),(986,932),(621,1135),(221,1313),(-330,1383),
          (-795,1342),(-1100,1279),(-1173,1240),(-1180,1205),(-1048,1096),(-896,1038)]
window_mid = (197,1130),(-775,1181)
trim = [('grille',0,[(0,577),(373,580),(332,636),(0,627)]),
        ('grille',1,[(0,298),(495,300),(436,415),(0,406)]),
        ('grille',1,[(632,326),(753,342),(761,444),(662,436)]),
        ('metal',1,[(662,436),(761,444),(688,542)])]

# Approximate camera fits for the orange S. Angles in degrees, target
# (0,720,0) mm, distance in mm, focal length and principal point in px
# on a 1280 x 960 copy. Keep these separate from the four drawing scales.
photo_cameras = {
    'front-quarter': (39.365,1.649,8203.282,1683.796,667.405,544.896),
    'side': (87.327,6.959,8806.162,1820.096,612.066,576.847),
    'rear-quarter': (138.356,6.978,9642.367,2014.166,598.968,580.455),
    'rear-above': (142.923,31.066,8690.914,1928.366,657.895,426.839),
    'front': (.352,5.417,9120.780,1831.595,583.409,588.854),
    'rear': (181.982,6.215,9709.597,2019.740,585.405,588.694),
}
photo_crops = {
    'perspective': [('front-quarter',(186,337,1046,788)), ('side',(136,333,1076,826)),
                    ('rear-quarter',(191,372,1067,832))],
    'c-pillar': [('rear-quarter',(565,405,847,667)), ('side',(773,391,1055,653)),
                 ('rear-above',(627,406,955,711))],
    'ends': [('front',(300,371,858,847)), ('rear',(300,368,843,831))],
}
