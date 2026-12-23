"""Check the archived gt93 assemblies against native drawing coordinates.

Run with Python 3, NumPy and Shapely 2. Pass an assembly JSON in millimetres
to measure another revision, or --check ASSEMBLY to check the viewer snapshot.
"""

from pathlib import Path
import argparse
import base64
import gzip
import json
import re

import numpy as np
import shapely
from shapely.geometry import Polygon, LineString
from shapely import union_all

folder = Path(__file__).resolve().parent
marks = json.loads((folder / "landmarks.json").read_text())
views = dict(
    side=(639, 369, 709 / 2550),
    front=(317, 401, 517 / 1810),
    rear=(338, 402, 517 / 1810),
    top=(12 + 1264 * 2240 / 4520, 285, 1264 / 4520),
)


def project(pts, view):
    x, y, z = np.array(pts).T
    h, v = {'front': (x, -y), 'side': (-z, -y), 'rear': (-x, -y), 'top': (-z, x)}[view]
    u0, v0, s = views[view]
    return np.stack([h * s + u0, v * s + v0], axis=1)


def select(data, part):
    if part == 'shellWithLip':
        # The black lip closes the front of the arch on the same edge as
        # the paint. Exclude the hidden wheel-well walls and the floor.
        lip = [t for t in data['trim'] if all(z >= 1653 and h < 300 for x, h, z in t)]
        return select(data, 'shell') + lip
    if part == 'shell':
        return [f for k in ('paint', 'roof', 'frame', 'glass', 'head', 'tail') for f in data[k]]
    if part in ('windscreen', 'rearGlass', 'sideGlass'):
        # Identify the four separate panes by connected vertices. Only the
        # windscreen and hatch touch the centreline.
        found = []
        rem = list(data['glass'])
        while rem:
            group = [rem.pop()]
            used = set(map(tuple, group[0]))
            n = 0
            while n < len(group):
                n = len(group)
                for tri in rem[:]:
                    if not used.isdisjoint(map(tuple, tri)):
                        used.update(map(tuple, tri))
                        group.append(tri)
                        rem.remove(tri)
            name = (
                'sideGlass'
                if all(v[0] for v in used)
                else 'windscreen' if sum(v[2] for v in used) > 0 else 'rearGlass'
            )
            if name == part:
                found.extend(group)
        return found
    if part == 'mirrors':
        return data['housing'] + data['mirror']
    if part == 'tailHousing':
        # The dark surrounds share the grille material with the plate and
        # the intakes. Isolate both complete housings in body coordinates.
        return [t for t in data['grille'] if all(h > 700 and z < -1850 for x, h, z in t)]
    return data[part]


def get(data, view, part):
    # Project the named part as a whole, without relying on paint contrast.
    a = select(data, part)
    if not a:
        return Polygon()
    points = project(np.array(a).reshape(-1, 3), view).reshape(-1, 3, 2)
    polys = [
        Polygon(t)
        for t in points
        if abs((t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[1, 1] - t[0, 1]) * (t[2, 0] - t[0, 0]))
        > 1e-6
    ]
    # Close only sub-pixel cracks caused by rounding on export.
    outline = union_all(polys).buffer(0.003, quad_segs=1).buffer(-0.003, quad_segs=1)
    if view == 'top' and part == 'tailHousing':
        # The drawing shows the stock wing in front of the lamp's upper edge.
        outline = outline.difference(get(data, view, 'wing'))
    return outline


def records(data):
    cache = {}
    for mark in marks:
        view, part = mark['view'], mark['part']
        if (view, part) not in cache:
            cache[view, part] = get(data, view, part).boundary
        points = mark['points']
        if view in ('front', 'rear', 'top') and mark.get('mirror', True):
            u, v, _ = views[view]
            reflected = [(2 * u - x, y) if view != 'top' else (x, 2 * v - y) for x, y in points]
            points = list(dict.fromkeys(map(tuple, points + reflected)))
        distances = shapely.distance(shapely.points(points), cache[view, part])
        assert np.isfinite(distances).all(), mark['region']
        yield view, mark['region'], distances.mean(), distances.max(), points[distances.argmax()]


def window_profiles(data):
    """Compare the returns within their marked side-view ranges, in source pixels."""
    for mark in marks:
        if mark['view'] != 'side' or mark['region'] not in ('quarter glass', 'hatch side'):
            continue
        ref = Polygon(mark['points'])
        left, _, right, _ = ref.bounds
        actual = get(data, 'side', mark['part']).intersection(shapely.box(left, 0, right, 400))
        iou = actual.intersection(ref).area / actual.union(ref).area
        yield mark['region'], iou


def lamp_plan(data):
    """Compare the visible plan area in both directions, at native scale."""
    housing = get(data, 'top', 'tailHousing')
    lenses = get(data, 'top', 'tail')
    wing = get(data, 'top', 'wing')
    _, centre, _ = views['top']
    for mark in marks:
        if mark['view'] != 'top' or mark['part'] != 'tailHousing':
            continue
        reference = Polygon(mark['points'])
        upper = reference.centroid.y < centre
        half = shapely.box(0, 0 if upper else centre, 1288, centre if upper else 561)
        case = housing.intersection(half)
        lights = lenses.intersection(half)
        iou = reference.intersection(case).area / reference.union(case).area
        visible = lights.difference(wing)
        inside = visible.intersection(reference).area / lights.area
        yield mark['region'], iou, inside, visible.area / lights.area


# Plan body limits on both sides, excluding wheels and mirrors. Both rows
# are directly sampled from top.png. Avoid the mirrors and the steep tips.
stations = [
    (34, 141, 430),
    (57, 112, 460),
    (75, 91, 481),
    (107, 66, 504),
    (150, 49, 522),
    (210, 32, 540),
    (284, 26, 547),
    (380, 24, 548),
    (480, 25, 545),
    (605, 30, 538),
    (710, 32, 535),
    (837, 28, 537),
    (906, 23, 542),
    (993, 20, 544),
    (1082, 23, 541),
    (1117, 34, 531),
    (1149, 46, 518),
    (1180, 58, 505),
    (1210, 70, 492),
    (1230, 78, 483),
    (1245, 90, 472),
    (1255, 104, 461),
]


def cross_sections(data):
    outline = get(data, 'top', 'shell')
    _, centre, scale = views['top']
    for u, a, b in stations:
        section = outline.intersection(LineString([(u, 0), (u, 560)]))
        _, y, _, z = section.bounds
        assert not section.is_empty, u
        yield u, (centre - a) / scale, (b - centre) / scale, (centre - y) / scale, (z - centre) / scale


def flank_sections(data):
    """Read the same fixed sections as the viewer, across paint only."""
    outline = get(data, 'top', 'paint')
    u0, _, scale = views['top']
    for z in (1550, 916, 550, 0, -600, -960, -1123, -1600):
        u = u0 - z * scale
        section = outline.intersection(LineString([(u, 0), (u, 560)]))
        assert not section.is_empty, z
        _, lo, _, hi = section.bounds
        yield z, (hi - lo) / scale


def archived():
    page = (folder.parent / 'checks/model-compare.html').read_text()
    payload = re.search(
        r'<script id="snapshot" type="application/octet-stream">([^<]+)</script>', page
    )[1]
    bodies = json.loads(gzip.decompress(base64.b64decode(payload)))[:-1]  # last entry is wheels
    labels = [
        'original', 'before tail repair', 'before window repair', 'before nose repair',
        'before arch repair', 'before door repair', 'current',
    ]
    if len(bodies) != len(labels):
        raise ValueError('Unexpected number of archived Supra revisions')
    for title, body in zip(labels, bodies):
        # The archived non-indexed shell arrays are in micrometres.
        assert all('indices' not in mesh for mesh in body)
        data = {m['part']: (np.array(m['position']).reshape(-1, 3, 3) / 1000).tolist() for m in body}
        yield title, data


def check_snapshot(assembly):
    """Both exports round the assembled vertices to micrometres, in face order."""
    expected = dict(archived())['current']
    actual = {k: v for k, v in assembly.items() if k != 'rim' and not k.startswith('wheel')}
    if actual.keys() != expected.keys():
        raise SystemExit(f'Different body groups: {sorted(actual.keys() ^ expected.keys())}')
    changed = [k for k in expected if expected[k] != actual[k]]
    if changed:
        raise SystemExit(f'Viewer does not match the supplied assembly: {", ".join(changed)}')
    print(f'Viewer matches the supplied assembly ({sum(map(len, actual.values()))} body triangles).')


def report(label, data):
    print(label, '   mean and maximum distance to projected outlines (px), worst point (u,v)')
    for view, name, mean, worst, point in records(data):
        print(f'{view:5} {name:18} {mean:6.2f} {worst:5.1f}   {point}')
    print('side     window outline IoU over the marked longitudinal interval')
    for name, iou in window_profiles(data):
        print(f'{name:24} {iou:6.1%}')
    glass = get(data, 'side', 'rearGlass')
    for u in [935, 990, 1046, 1094]:
        section = glass.intersection(LineString([(u, 0), (u, 400)]))
        print(f'hatch u={u:4}   projected height {section.length:5.1f} px')
    print('plan     housing IoU / lens area visible inside trace / lens area clear of wing')
    for name, iou, inside, visible in lamp_plan(data):
        print(f'{name:24} {iou:6.1%} {inside:6.1%} {visible:6.1%}')
    print('flank    distance forward of axle midpoint / body width (mm)')
    for z, width in flank_sections(data):
        print(f'{z:+6}   {width:7.1f}')
    print('plan     drawing half-widths (mm) / shell half-widths (mm) / difference (mm)')
    for u, left, right, model_l, model_r in cross_sections(data):
        print(
            f'{u:4}    {left:6.1f} {right:6.1f}   {model_l:6.1f} {model_r:6.1f}    '
            f'{model_l-left:+6.1f} {model_r-right:+6.1f}'
        )


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', type=Path, metavar='ASSEMBLY', help='compare the current viewer body with gt93.json')
    parser.add_argument('files', type=Path, nargs='*', help='assembly files to measure')
    args = parser.parse_args()
    if args.check:
        check_snapshot(json.loads(args.check.read_text()))
    if args.files:
        for file in args.files:
            report(str(file), json.loads(file.read_text()))
    elif not args.check:
        for label, data in archived():
            report(label, data)
