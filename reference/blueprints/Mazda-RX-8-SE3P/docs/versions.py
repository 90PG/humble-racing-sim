"""Shared SE3P body configurations for Blender and assembly comparisons."""
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
# Native image rectangle, origin and px/m in the four *uncropped* views.
# Mazda Technical Review no. 21, p.39. Use the tyre contact line for ground
# and the midpoint between wheel centres for Z=0 on the side elevation.
drawing_2003 = {
    'front': ((0,9,127,98),64.1,90.6,90/1.770),
    'rear':  ((133,9,253,98),195.4,90.5,90/1.770),
    'side':  ((2,229,241,313),118.0,306.5,137/2.700),
    'top':   ((0,114,241,220),6.5+225.7*2180/4435,167.5,225.7/4.435),
}

# Geometry changes at the Mazdaspeed package and the 2008 front/rear revision.
# Within each shell the removable lamp option replaces only the duct infill.
profiles = {
    'rx8':    ('SE3P', 'RX-8 Type S 2003.04'),
    'rx8ms':  ('SE3P-MS', 'RX-8 Mazdaspeed Version II 2004.10'),
    'rx8s08': ('SE3P-S2', 'RX-8 Type S 2008.03'),
    'rx8rs':  ('SE3P-RS', 'RX-8 Type RS 2008.03'),
}
def version(car):
    for folder in sorted(root.parent.glob(root.name+'*')):
        path = folder/'vehicle.json'
        if not path.is_file():
            continue
        record = json.loads(path.read_text())
        if record['id'] == car:
            family = record['family']
            year,manual = family['year'],family['gearbox']=='6MT'
            late = year>=2008
            profile = 'rx8ms' if car=='rx8ms' else 'rx8' if not late else (
                'rx8rs' if car in ('rx8rs','rx8spirit') else 'rx8s08')
            fog = car!='rx8ms' and (manual or year in (2007,2011))
            color = next(c['hex'][1:] for c in record['paint']['options'] if c['press'])
            return folder,record,profile,fog,color
    raise ValueError('Unknown SE3P variant '+car)
