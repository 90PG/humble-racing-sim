"""Overlay the assembled car on Audi's March 2024 five-door side drawing.

Usage: python3 profile-check.py /tmp/a3-game.json [previous-assembly.json]
Requires numpy, scipy and PyMuPDF. The optional second input replaces the
comparison baseline. Without it the archived projected lines are reused.
"""
from collections import Counter
import json
from pathlib import Path
import sys

import numpy as np
import pymupdf
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'checks' / 'profiles.js'
SCALE = 2272 / 2635  # pixels per mm in side.png
ORIGIN = (2014.64, 1310.24)


def stock_lines():
    with pymupdf.open(HERE / 'a3-pa-2024/source-a3-pa-sportback.pdf') as doc:
        for i, layer in enumerate(doc.layer_ui_configs()):
            if layer['text'] != 'A3 NF vorne':
                doc.set_layer_ui_config(i, action=2)
        strokes = doc[0].get_drawings()

    def segment(stroke, first=0, end=None):
        t = np.linspace(0, 1, 201)[:, None]
        samples = []
        for op, *ctrl in strokes[stroke]['items'][first:end]:
            # The archived 8 px/pt side view starts at (60,317) PDF points.
            pts = (ORIGIN - (np.asarray(ctrl) - [60, 317]) * 8) / SCALE
            if op == 'c':
                a, b, c, d = pts
                points = a*(1-t)**3 + 3*b*(1-t)**2*t + 3*c*(1-t)*t**2 + d*t**3
            else:
                assert op == 'l'
                points = pts[0]*(1-t) + pts[1]*t
            samples.append(points)
        return np.vstack(samples)

    # PDF subpaths for this exact sheet. The mirror hides ~148 mm of the sill.
    surround = segment(653, 3, 19)
    surround = surround[(surround[:, 1] > 920) & (surround[:, 0] <= 831)]
    toe = segment(652)
    assert np.linalg.norm(surround[0] - [830, 920]) < 2, 'Check PDF path IDs'
    assert np.linalg.norm(toe[0] - [609, 936]) < 2
    bridge = np.linspace(surround[-1], toe[0], 152)
    # The roof and rear screen are separated by the stock spoiler.
    upper = dict(hood=segment(690, 12, 20), front=segment(670, 0, 1),
                 roof=segment(670, 1, 8), back=segment(670, 18, 19))
    return dict(window=surround, toe=toe, bridge=bridge, **upper)


def glass_loop(mesh):
    # In this export windscreen and rear glass triangles touch the centre.
    edges = Counter()
    for tri in mesh['glass']:
        if min(v[0] for v in tri) > 0:
            pts = [(z, y) for _, y, z in tri]
            edges.update(tuple(sorted(pair)) for pair in zip(pts, pts[1:] + pts[:1]))
    rim = {e for e in edges if edges[e] == 1}
    loop = [max(max(e) for e in rim)]
    while rim:
        e = next(pair for pair in rim if loop[-1] in pair)
        rim.remove(e)
        loop.append(e[1] if e[0] == loop[-1] else e[0])
    assert loop[-1] == loop[0]
    return np.array(loop)


def envelope(mesh, z):
    # Keep the windscreen's dark sun strip. Exclude the raised intake, wing,
    # mirror, tyres and interior. Intersect triangle edges in side projection.
    y = np.full(z.shape, -np.inf)
    for group in ('roof', 'roofRed', 'glass', 'scoop', 'paint', 'frame', 'trim'):
        for tri in mesh[group]:
            if group == 'scoop' and all(p[0] != 0 for p in tri):
                continue
            for v, w in zip(tri, tri[1:] + tri[:1]):
                a, b = sorted((v, w), key=lambda p: p[2])
                if b[2] - a[2] < .01 or min(a[1], b[1]) < 510:
                    continue
                h = np.interp(z, [a[2], b[2]], [a[1], b[1]], left=-np.inf, right=-np.inf)
                y = np.maximum(y, h)
    assert np.isfinite(y).all()
    return np.column_stack([z, y])


def project(path):
    mesh = json.loads(Path(path).read_text())
    return dict(window=glass_loop(mesh), upper=envelope(mesh, np.arange(-1921., 2129.)))


def reduce_line(v, tolerance=.05):
    # Preserve the plotted shape to within 0.05 mm without embedding the mesh.
    a, b = v[0], v[-1]
    r = b - a
    t = np.clip((v-a) @ r / max(.001, r@r), 0, 1)
    err = np.linalg.norm(v-a-np.outer(t, r), axis=1)
    i = np.argmax(err)
    if err[i] <= tolerance:
        return v[[0, -1]]
    return np.vstack((reduce_line(v[:i+1])[:-1], reduce_line(v[i:])))


def compact(lines):
    return {k: reduce_line(v).round(3).tolist() for k, v in lines.items()}


def score(ref, model):
    # Both directions. This catches e.g. an overly long corner in the model.
    outline = np.vstack([ref['window'], ref['bridge'], ref['toe']])
    loop = model['window']
    curve = np.vstack([np.linspace(a, b, 2 + int(np.linalg.norm(a-b)))
                       for a, b in zip(loop, loop[1:])])
    result = dict(window=max(cKDTree(a).query(b)[0].max()
                             for a, b in ((curve, outline), (outline, curve))))
    for k in ['hood', 'front', 'roof', 'back']:
        z, y = ref[k].T
        result[k] = np.abs(np.interp(z, *model['upper'].T) - y).max()
    return {k: round(float(v), 1) for k, v in result.items()}


if __name__ == '__main__':
    prefix = 'const profiles = '
    stock = stock_lines()
    if len(sys.argv) > 2:
        old = compact(project(sys.argv[2]))
    else:
        old = json.loads(OUT.read_text().removeprefix(prefix))['old']
    current = compact(project(sys.argv[1]))
    scores = {k: score(stock, {key: np.array(v) for key, v in lines.items()})
              for k, lines in [('old', old), ('now', current)]}
    print(scores)
    doc = dict(scale=SCALE, origin=ORIGIN, stock=compact(stock), old=old,
               now=current, scores=scores)
    OUT.write_text(prefix + json.dumps(doc, separators=(',', ':')) + '\n')
