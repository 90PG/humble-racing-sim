"""Build the four Makara surface adjustments from LINZ LAS class 2 returns.
Run from repository root. See reference/makara-peak/survey.md for filenames.
"""
import base64
import json
import sys
from pathlib import Path

import laspy
import numpy as np
import pyproj
import rasterio
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

folder = Path(sys.argv[1] if len(sys.argv) > 1 else '.map-cache/real')
tiles = Path('.map-cache/makara')
model = json.loads(Path('src/data/nz-makara.js').read_text().split('const NZ_MAKARA=')[1].strip().rstrip(';'))
project = pyproj.Transformer.from_crs('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m', 2193, always_xy=True)
# Clip reference, inspected seconds, maximum extra outside rise (m).
# These are visual constraints on the trail style, not surveyed lip heights.
settings = {
    '985.0': ('GbO2gQZyevo', [12, 74], .30),
    '557.0': ('LLagovmjHac', [10, 59], .32),
    '980.0': ('IwuGBtehpoQ', [13, 68], .26),
    '36452.0': ('CzqKe0uzgy4', [14, 46], .045),
}
paths = {}
for t in model['routes']:
    if t['id'] not in settings:
        continue
    delta = np.frombuffer(base64.b64decode(t['delta']), dtype='<i2').reshape(-1, 3)
    points = np.vstack([t['origin'], delta]).cumsum(0) / 100
    x, y = project.transform(points[:, 0], -points[:, 2])
    paths[t['id']] = np.column_stack([x, y, points[:, 1]])
assert paths.keys() == settings.keys()
corridor = cKDTree(np.vstack(list(paths.values()))[:, :2])


def ground(files):
    parts = []
    for tile in files:
        with laspy.open(folder / (tile + '.laz')) as laz:
            for chunk in laz.chunk_iterator(1000000):
                bare = chunk[chunk.classification == 2]
                pts = np.column_stack([bare.x, bare.y, bare.z])
                parts.append(pts[corridor.query(pts[:, :2], distance_upper_bound=7)[0] < 7])
    xyz = np.vstack(parts)
    return cKDTree(xyz[:, :2]), xyz


surveys = [ground(['1925','2025','2125','2126','2226']),
           ground(['041011','042010','042011','043011'])]
rasters = [rasterio.open(tiles / ('BQ31_10000_' + s + '.tiff')) for s in ['0203','0303']]


def dem(q):
    # Bilinear interpolation at pixel centres across the BQ31 sheet boundary.
    out = np.zeros(len(q))
    for dx in [-.5, .5]:
        for dy in [-.5, .5]:
            offset = np.floor(q + [dx, dy]) + .5
            w = (1 - abs(offset - q)).prod(axis=1)
            for r in rasters:
                sel = (offset[:, 1] > r.bounds.bottom) & (offset[:, 1] < r.bounds.top)
                out[sel] += w[sel] * np.array([v[0] for v in r.sample(offset[sel])])
    assert np.all((out > 0) & (out < 500))
    return out


def fit(point, normal):
    # Weighted local plane over at most 3.6 m. Require ground on both sides
    # and reject outliers, poorly constrained fits and steep discontinuities.
    for k, (tree, xyz) in enumerate(surveys):
        rows = xyz[tree.query_ball_point(point[:2], 1.8)] - point
        if len(rows) < 6:
            continue
        across = rows[:, :2] @ normal
        along = rows[:, :2] @ [-normal[1], normal[0]]
        if min(across) > -.45 or max(across) < .45:
            continue
        w = np.exp(-.5 * (across**2 + along**2))
        mat = np.column_stack([np.ones(len(rows)), across, along])
        for _ in range(2):
            coef = np.linalg.lstsq(mat * w[:, None], rows[:, 2] * w, rcond=None)[0]
            residual = abs(mat @ coef - rows[:, 2])
            w = w / np.maximum(1, residual / .12)
        if np.median(residual) < .16 and np.linalg.cond(mat * w[:, None]) < 6:
            return [coef[0], coef[1], k + 1]
    return [0, 0, 0]


def build(key, p):
    video, seconds, cap = settings[key]
    xy = p[:, :2]
    tangent = np.gradient(xy, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    # Positive side in the game is left of the rider in NZTM.
    normal = np.column_stack([-tangent[:, 1], tangent[:, 0]])
    cloud_z, cloud_cross, source = np.array([fit(q,n) for q,n in zip(p,normal)]).T
    left, centre, right = [dem(xy + normal * s) for s in [1, 0, -1]]
    cross = (left - right) / 2
    valid = (source > 0) & (abs(cloud_cross - cross) < .22)
    # Old surveys predate the rebuild and Gnarleys. Only use them for
    # supporting hillside slope there. Do not copy their centre elevations.
    offset = np.zeros(len(p))
    if key in ('557.0','980.0'):
        agree = valid & (abs(cloud_z) < .4) & (abs(centre - p[:,2] - cloud_z) < .18)
        # Restore only short wavelength relief confirmed in both epochs.
        raw = np.where(agree, .6*cloud_z + .4*(centre-p[:,2]), 0)
        offset = np.clip(gaussian_filter1d(raw, .85) - gaussian_filter1d(raw, 2.8), -.13, .13)
    slope = gaussian_filter1d(np.where(valid, .45*cloud_cross + .55*cross, cross), 1.3)
    # Relative to the local plane, a trough has raised edges. Positive
    # relief supports a berm estimate only in conjunction with a bend.
    trough = gaussian_filter1d((left + right)/2 - centre, 1.15)
    rows = np.column_stack([np.clip(slope,-.65,.65), np.clip(trough,0,.25), offset])
    counts = [int(sum(valid & (source == i))) for i in [1,2]]
    print(key, len(p), counts, 'height range', offset.min(), offset.max())
    return dict(video=video, seconds=seconds, cap=cap, accepted=counts,
                start=np.round(p[0,:2],2).tolist(), mm=np.rint(rows*1000).astype(int).tolist())


result = {key: build(key,p) for key,p in paths.items()}
out = Path('src/js/world/terrain/makara-survey.mjs')
out.write_text('// Generated by tools/makara/survey.py. LINZ / OpenTopography, CC BY 4.0.\n'
               'export const survey={\n' + ',\n'.join('  '+json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in result.items()) + '\n};\n')
