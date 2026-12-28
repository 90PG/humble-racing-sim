"""BMW US sales books. Rectangles & stations are in PDF points, top left origin."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
# Only the E92 335i / 335d pair shares the exterior, including exhaust
# recesses. The three 330i models are facelift cars with different panels.
LCI = ('e91330i', 'e92330i', 'e93330i')
TRIMS = {
    'e90m3': 'e90m3',
    'e91325i': 'e91325i', 'e91330i': 'e91330i', 'e91335i': 'e91335i',
    'e92325i': 'e92325i', 'e92330i': 'e92330i', 'e92335i': 'e92335i',
    'e92335d': 'e92335i', 'e92m3': 'e92m3',
    'e93325i': 'e93325i', 'e93330i': 'e93330i', 'e93335i': 'e93335i',
    'e93m3': 'e93m3',
}

def directory(code):
    return ROOT / ('BMW-' + code[:3].upper() + '-' + code[3:].replace('m','M'))

def drawing(code):
    return code if code.endswith('m3') or code in LCI else code[:3]

def photo_name(code, view):
    # The sales books show US cars. Keep the donor visible even when the
    # photo is reached from an EU trim's own directory.
    kind = drawing(code)
    source = {'e91330i':'2009-E91-328i', 'e92330i':'2011-E92-335i',
              'e93330i':'2011-E93-328i', 'e91':'2007-E91-328i-328xi', 'e92':'2009-E92-335i',
              'e93':'2009-E93-328i-335i'}.get(kind, '2009-'+kind[:3].upper()+'-M3')
    return f'{view}-quarter-{source}.jpg'

# Length, width, height to roof or open header, front overhang in mm.
# E91 height includes the two longitudinal rails. All stations are relative
# to the axle midpoint. Positive X = left side, positive Z = forwards.
DIMS = {
    'e90m3': (4580,1817,1447,805),
    'e91325i': (4520,1817,1442,755),
    'e91330i': (4527,1817,1442,755),
    'e91335i': (4520,1817,1442,755),
    'e92325i': (4580,1782,1395,771),
    'e92330i': (4612,1782,1395,790),
    'e92335i': (4580,1782,1375,771),
    'e92m3': (4615,1804,1418,805),
    'e93325i': (4580,1782,1350,771),
    'e93330i': (4612,1782,1350,790),
    'e93335i': (4580,1782,1350,771),
    'e93m3': (4615,1804,1360,805),
}

BOOKS = {
    'e91': ('3SeriesWagon_2007',16,4,4,3),
    'e92': ('3SeriesCoupe_2009',24,6,2,3),
    'e93': ('3SeriesConvertible_2009',26,6,6,5),
    'e91330i': ('3SeriesWagon_2009',28,6,3,1),
    'e92330i': ('3SeriesCoupe_2011',33,8,5,10),
    'e93330i': ('3SeriesConvertible_v1_2011',32,6,2,5),
    'e92m3': ('M3_2009',31,9,2,4),
    'e90m3': ('M3_2009',31,9,11,9),
    'e93m3': ('M3_2009',31,9,18,19),
}
# Each view specifies (clip, centre or nose u, ground or centre v, span).
# Use the distance between wheel centres for the side view, the full length
# in plan, and body width excluding mirrors for the two elevations.
VIEWS = {
 'e91': {
  'front': ((126,123,327,288),219.65,250.58,146.2),
  'rear':  ((338,123,527,288),430.6,250.58,146.3),
  'side':  ((126,310,528,490),316.435,444.79,223.65),
  'top':   ((126,490,528,664),141.9,579.75,366.3),
 },
 'e92': {
  'front': ((52,313,197,445),122.75,410.46,102.9),
  'rear':  ((52,451,197,589),122,543.92,101),
  'side':  ((206,313,496,445),342.535,409.64,157.39),
  'top':   ((205,451,496,589),213.3,513.8,272),
 },
 'e93': {
  'front': ((52,304,197,435),123.4,399.63,102.8),
  'rear':  ((52,467,197,606),123.25,567.96,101.8),
  'side':  ((206,304,496,435),342.285,397.76,157.47),
  'top':   ((205,467,496,606),214.1,535,270.7),
 },
 'e91330i': {
  'front': ((61,270,198,390),127.3,360.81,94.71),
  'rear':  ((61,423,198,550),129.4,519.74,97.15),
  'side':  ((212,271,488,391),345.14,360.25,148.76),
  'top':   ((212,421,488,550),228.7,484.16,244.1),
 },
 'e92330i': {
  'front': ((461,254,573,342),514.3,319.29,76.16),
  'rear':  ((461,344,573,438),514.4,413.86,76.37),
  'side':  ((575,254,801,342),682.645,319.55,121.2),
  'top':   ((575,344,801,438),587.4,391.7,202.65),
 },
 'e93330i': {
  'front': ((618,248,768,376),690.25,342.49,99.68),
  'rear':  ((618,408,768,545),689.86,514.61,99.92),
  'side':  ((770,248,1066,376),909.77,342.53,158.62),
  'top':   ((770,408,1066,548),784,483.32,265.1),
 },
 'e92m3': {
  'front': ((165,120,262,201),210.1,179.95,62.8),
  'rear':  ((165,203,262,287),211.1,266.9,62.7),
  'side':  ((275,120,460,201),363.48,179.54,95.82),
  'top':   ((275,203,460,287),287.3,243.5,160.7),
 },
 'e90m3': {
  'front': ((165,296,262,379),211.0,355.83,62.8),
  'rear':  ((165,379,262,462),210.7,442.78,62.7),
  'side':  ((275,296,460,379),363.84,357.10,96.42),
  'top':   ((275,379,460,462),287.6,419.7,159.5),
 },
 'e93m3': {
  'front': ((165,473,262,557),209.85,535.35,62.8),
  'rear':  ((165,557,262,641),210.85,622.30,62.6),
  'side':  ((275,473,460,557),363.235,535.38,95.81),
  'top':   ((275,557,460,641),287.1,600.6,160.6),
 },
}

def calibrations(code):
    kind = drawing(code)
    scale = BOOKS[kind][2]
    length,width,_,nose = DIMS[TRIMS[code]]
    base = 2761 if kind.endswith('m3') else 2760
    for name, (box,u,v,d) in VIEWS[kind].items():
        span = base if name == 'side' else length if name == 'top' else width
        if name == 'top':
            u += (nose + base / 2) * d / length
        yield name, (u-box[0])*scale, (v-box[1])*scale, scale*d/span
