"""Rebuild the calibrated views from local source files. See ../README.md."""
from math import pi, cos, sin, radians, sqrt
from pathlib import Path
from shutil import which
from subprocess import check_output

import numpy as np
import pymupdf as pdf

base = Path(__file__).resolve().parents[2]


def cad_views(code, archive):
    """Read only the primitive entities used by these two Japanese DXF sheets."""
    tool = which('7zz') or which('7z')
    extract = [tool,'e','-so'] if tool else ['bsdtar','-xOf']
    data = check_output([*extract,archive,code+'_DXF.dxf'])
    rows = data.decode('cp932', errors='replace').splitlines()
    entities = []
    for tag, value in zip(rows[::2], rows[1::2]):
        tag = int(tag)
        if tag == 0:
            entities.append((value, {}))
        elif tag in (10, 20, 11, 21, 40, 50, 51):
            entities[-1][1][tag] = float(value)
    lines = []
    for kind, e in entities:
        if kind == 'POLYLINE':
            lines.append([])
        elif kind == 'VERTEX':
            lines[-1].append((e[10], e[20]))
        elif kind == 'LINE':
            lines.append([(e[10], e[20]), (e[11], e[21])])
        elif kind in ('ARC', 'CIRCLE'):
            a, b, r = e.get(50, 0), e.get(51, 360), e[40]
            if b < a:
                b += 360
            n = 2 + int((b-a)/180*pi*sqrt(r/.4))
            lines.append([(e[10]+r*cos(t), e[20]+r*sin(t))
                          for t in np.linspace(radians(a), radians(b), n)])
    views = dict(front=[], rear=[], side=[], top=[])
    for line in lines:
        x, y = line[0]
        view = 'front' if x < 14000 else 'rear' if x > 20000 else 'top' if y > 14500 else 'side'
        views[view].append(line)
    return views


def prius(code, axle_midpoint, length, nose):
    root = base/('Toyota-Prius-'+code)
    # The original ZVW30 folder also holds crops from Outlines 13382.
    dest = root/'docs/cad' if code=='ZVW30' else root
    dest.mkdir(exist_ok=True)
    for name, lines in cad_views(code, root/('source-'+code+'.lzh')).items():
        points = np.vstack(lines)
        lo, hi = points.min(0), points.max(0)
        mid = (lo+hi)/2
        # Native aspect ratio, 0.4 pixels per drawing unit. The scales for
        # real-world dimensions in stations.py are measured independently.
        if name == 'side':
            x, y = axle_midpoint
        elif name == 'top':
            x, y = lo[0]+nose*(hi[0]-lo[0])/length, mid[1]
        else:
            x, y = mid[0], lo[1]
        u = 940 if name in ('side', 'top') else 440
        v = 438 if name == 'top' else 678
        left, top = x-u/.4, y+v/.4
        with pdf.open() as doc:
            page = doc.new_page(width=2*u, height=876 if name == 'top' else 718)
            shape = page.new_shape()
            for line in lines:
                shape.draw_polyline([((x-left)*.4, (top-y)*.4) for x, y in line])
            shape.finish(color=(.10, .12, .14), width=1.35, lineCap=1, lineJoin=1)
            shape.commit()
            page.get_pixmap().save(dest/(name+'.png'))


def aqua():
    root = base/'Toyota-Aqua'
    # PDF page number (1-based), crop rectangle in points, uniform scale.
    for name, source, page, box, scale in [
        ('front', 'priusc-ph', 2, (540, 476, 598, 519), 14),
        ('rear', 'priusc-ph', 2, (707, 476, 762, 519), 14),
        ('side', 'aqua', 11, (80, 278, 278, 357), 8),
        ('top', 'aqua', 16, (115, 79, 501, 285), 4),
    ]:
        with pdf.open(root/('source-'+source+'.pdf')) as doc:
            image = doc[page-1].get_pixmap(matrix=pdf.Matrix(scale, scale), clip=box)
            image.save(root/(name+'.png'))


if __name__ == '__main__':
    prius('NHW20', (16875.9715, 11456.795), 4445, 2240)
    prius('ZVW30', (16864.625, 11407.073), 4460, 2250)
    aqua()
