"""Shared calibration for the Blender empties and game assembly overlays."""
variants = {
    'BMW-E46-M3': ('M3', False, 'E46M3'),
    'BMW-E46-M3-Cabriolet': ('M3Cabriolet', False, 'E46M3Cab'),
    'BMW-E46-330Ci-Cabriolet': ('Cabriolet', True, 'E46330CiCab'),
    'BMW-E46-330Ci': ('Coupe', False, 'E46330Ci'),
    'BMW-E46-330Cd': ('Coupe', True, 'E46330Cd'),
    'BMW-E46-325i-Sedan': ('Sedan', False, 'E46325i'),
    'BMW-E46-330i-Sedan': ('Sedan', True, 'E46330i'),
    'BMW-E46-325i-Touring': ('Touring', False, 'E46325iT'),
    'BMW-E46-330i-Touring': ('Touring', True, 'E46330iT'),
    'BMW-E46-325ti-Compact': ('Compact', False, 'E46325ti'),
    'BMW-E46-325tiLCI-Compact': ('Compact', True, 'E46325tiLCI'),
}

# length, body width, height and front overhang in millimetres.
dimensions = {
    'M3': (4492,1780,1372,778),
    # Open height is measured to the header. Closed height is 1372 mm.
    'M3Cabriolet': (4492,1780,1320,778),
    'Cabriolet': (4488,1757,1320,768),
    'Coupe': (4488,1757,1369,768),
    'Sedan': (4471,1739,1415,735),
    'Touring': (4478,1739,1409,735),
    'Compact': (4262,1751,1408,757),
}

# Side: hub midpoint and span. Front/rear: centre and width without
# mirrors. Top: front edge and overall length. See the model README.
stations = {
    'M3': ((488.5,317,619),(228,318,406),(229,351,407),(2,221,1023)),
    'M3Cabriolet': ((497,334,625),(228,335,408),(232,351,406),(3,222,1029)),
    'Cabriolet': ((799,604,1014),(412,547,654),(412,576,655),(18,370,1684)),
    'Sedan': ((512.5,367,681),(256,367,435),(255,366,435),(13,246,1093)),
    'Touring': ((507,368,670),(249,368,433),(249,360,435),(17,246,1089)),
    'Compact': ((457,316,568),(217,316,364),(218,310,365),(11,211,889)),
    '330Ci': ((485.5,325,563),(239,325,374),(217,330,368),(13,211,944)),
    '330Cd': ((471.5,339,559),(237,324,370),(229,326,367),(2,190,851)),
}

def axle_span(body):
    return 2731 if body.startswith('M3') else 2725

def view_scales(folder):
    body,late,code=variants[folder.name]
    length,width,_,nose=dimensions[body]
    side,front,rear,top=stations[code[3:] if body=='Coupe' else body]
    for name,(x,y,span),dimension in (
            ('front',front,width),('rear',rear,width),('side',side,axle_span(body)),('top',top,length)):
        scale=span/dimension
        if name=='top':
            x+=(axle_span(body)/2+nose)*scale
        yield name,x,y,scale
