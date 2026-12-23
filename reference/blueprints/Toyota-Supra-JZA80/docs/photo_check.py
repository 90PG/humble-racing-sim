"""Compare the assembled JZA80 nose to fixed, full-frame photos.

Use Python 3, NumPy and Shapely 2. Photo indices are one-based. All points
and the camera fit use the full field at 960 pixels wide. Sides are named
from the driver's seat. No registration, recropping or refitting takes place.
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely

from measure import archived, folder, select


def photo_fits():
    html = (folder.parent / 'checks/model-compare.html').read_text()
    photos, _ = json.JSONDecoder().raw_decode(html.split('const photos=', 1)[1].lstrip())
    shown, _ = json.JSONDecoder().raw_decode(html.split('const photoMarks=', 1)[1].lstrip())
    if shown != json.loads((folder / 'photo-landmarks.json').read_text()):
        raise ValueError('Photo traces in model-compare.html differ from photo-landmarks.json')
    return [photo['fit'] for photo in photos]


def project(triangles, fit):
    """Match the viewer camera. Larger reciprocal depth is nearer."""
    yaw, tilt, roll, distance, scale, x, y, cx, cy = fit
    a, b, r = np.radians([yaw, tilt, roll])
    sa, sb, sr = np.sin([a, b, r])
    ca, cb, cr = np.cos([a, b, r])
    right = np.array([ca, 0, -sa])
    up = np.array([-sa * sb, cb, -ca * sb])
    eye = np.array([sa * cb, sb, ca * cb])
    axes = np.stack([right * cr - up * sr, up * cr + right * sr, eye])
    u, v, z = (np.asarray(triangles).reshape(-1, 3) - [0, 635, 0]).dot(axes.T).T
    q = distance / (distance - z)
    points = [cx + (scale * u + x - cx) * q, cy + (y - cy - scale * v) * q, q]
    return np.stack(points, axis=-1).reshape(-1, 3, 3)


def surface(group, tri):
    x = tri[:, 0]
    if group == 'head':
        return 'headlamp', 'left' if x.mean() > 0 else 'right'
    if group == 'grille' and tri[:, 2].min() > 1500:
        if abs(x).max() < 500:
            return 'intake', 'centre'
        return 'intake', 'left' if x.mean() > 0 else 'right'
    return None


def visible_iou(tris, labels, label, trace, samples=3):
    """Sample the union of the target and its trace, clipping it to visible faces."""
    wanted = np.array([name == label for name in labels])
    corners = np.vstack((tris[wanted, :, :2].reshape(-1, 2), trace))
    lo, hi = np.floor(corners.min(axis=0)) - 1, np.ceil(corners.max(axis=0)) + 1
    width, height = ((hi - lo) * samples).astype(int)
    z = np.full((height, width), -np.inf)
    mask = np.zeros_like(z, dtype=bool)
    grid = (tris[:, :, :2] - lo) * samples - 0.5
    for screen, q, target in zip(grid, tris[:, :, 2], wanted):
        left, top = np.ceil(np.maximum(0, screen.min(axis=0))).astype(int)
        right, bottom = np.floor(np.minimum([width - 1, height - 1], screen.max(axis=0))).astype(int)
        if left > right or top > bottom:
            continue
        (ux, uy), (vx, vy) = screen[1:] - screen[0]
        det = ux * vy - uy * vx
        if det >= -1e-7:  # clockwise in the image faces away
            continue
        region = np.s_[top : bottom + 1, left : right + 1]
        x = np.arange(left, right + 1) - screen[0, 0]
        y = np.arange(top, bottom + 1)[:, None] - screen[0, 1]
        u, v = (x * vy - y * vx) / det, (y * ux - x * uy) / det
        depth = q[0] + u * (q[1] - q[0]) + v * (q[2] - q[0])
        keep = (u >= -1e-8) & (v >= -1e-8) & (u + v <= 1.00000001) & (depth > z[region])
        z[region][keep] = depth[keep]
        mask[region][keep] = target
    polygon = shapely.Polygon((np.asarray(trace) - lo) * samples)
    assert polygon.is_valid and polygon.area > 0
    ref = shapely.contains_xy(polygon, np.arange(width) + 0.5, np.arange(height)[:, None] + 0.5)
    return (mask & ref).sum() / (mask | ref).sum()


def measure(data, marks, fits):
    # Wheels, mirrors and optional wings are outside all the nose outlines.
    body, labels = [], []
    for group in ('paint', 'roof', 'frame', 'glass', 'head', 'trim', 'grille'):
        for tri in np.array(data[group]):
            body.append(tri)
            labels.append(surface(group, tri))
    views = {}
    for mark in marks:
        photo, part, points = mark['photo'], mark['part'], mark['points']
        fit = fits[photo - 1]
        if part == 'bonnet':
            # Nearest outline distance includes steep and nearly horizontal sections.
            xy = project(select(data, 'shell'), fit)[:, :, :2]
            boundary = shapely.union_all(shapely.polygons(xy), grid_size=0.001).boundary
            errors = shapely.distance(shapely.points(points), boundary)
            yield photo, part, '', errors.mean(), errors.max(), points[errors.argmax()]
        else:
            if photo not in views:
                views[photo] = project(body, fit)
            label = part, mark['side']
            iou = visible_iou(views[photo], labels, label, points)
            yield photo, *label, iou, None, None


def report(title, data):
    print(title)
    values = defaultdict(list)
    marks = json.loads((folder / 'photo-landmarks.json').read_text())
    for n, part, side, value, worst, point in measure(data, marks, photo_fits()):
        if worst is None:
            print(f'{n:02} {part:9} {side:6} IoU {value:6.2%}')
        else:
            print(f'{n:02} {part:9} mean {value:.2f} px, max {worst:.2f} px at {point}')
        values[part].append(value)
    for key, rows in values.items():
        fmt = f'{np.mean(rows):.2f} px' if key == 'bonnet' else f'{np.mean(rows):.2%}'
        print(f'{key:9} mean for {len(rows):2} outlines {fmt}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('files', type=Path, nargs='*', help='assembled meshes in mm')
    args = parser.parse_args()
    if args.files:
        for file in args.files:
            report(str(file), json.loads(file.read_text()))
    else:
        for title, data in archived():
            if title in ('before nose repair', 'current'):
                report(title, data)
