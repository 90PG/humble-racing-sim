"""Render Blender drafts or the two stock game assemblies against the CP9A manuals."""
from pathlib import Path
import json
import sys
from functools import partial

import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from mesh_checks import camera, orthographic, photo_pair, render, rotating_light, sheet, widths


def extract(folder, c):
    # PDF crops are coordinates on the manual at 108 dpi. Render at 432 dpi.
    import pymupdf
    with pymupdf.open(next(folder.glob('source-N*.pdf'))) as document:
        page = document[c['page'] - 1]
        for view, rect in c['crops'].items():
            crop = pymupdf.Rect(rect) / 1.5
            page.get_pixmap(matrix=pymupdf.Matrix(6, 6),clip=crop).save(folder / (view + '.png'))


def check(series, work, draft):
    folder = root / ('Mitsubishi-Lancer-Evo-' + series)
    c = json.loads((folder / 'docs/stations.json').read_text())
    if '--extract' in sys.argv:
        extract(folder, c)
        return
    key = c['key']
    file = work / key / (c['code'] + '.json') if draft else work / (key + '.json')
    data = json.loads(file.read_text())
    glass = None
    if not draft:
        normals = json.loads((work / (key + '-normals.json')).read_text())
        glass = np.asarray(data['glass']), np.asarray(normals)
        assert glass[0].shape == glass[1].shape
    draw = partial(render,glass=glass)
    dest = work / key if draft else folder / 'checks'
    dest.mkdir(exist_ok=True)
    paint = c['color']
    front = [50,100,150,200,250,300,400,500,600,750]
    rear = [100,180,250,300,400,500,650,800]
    stations = [2145-d for d in front] + [1000,500,0,-500,-1000] + [d-2205 for d in rear]
    print(c['code'], 'half widths (mm)', [round(float(x),1) for x in widths(data,stations)], flush=True)
    crops = dict(front=(236,805,228,-2220,770), rear=(565,1100,269,1575,681))
    orthographic(data, draw, folder, dest, c['images'], paint, crops, dict.fromkeys(c['images'], 1))
    views = []
    for angle in (38,-38,142,-142,69,116):
        light = (.6 if angle>0 else -.6,.9,.55 if abs(angle)<90 else -.55)
        views.append(draw(data,camera(angle,12),(1100,580),550,474,.226,paint,light)[0])
    sheet(views,640,348).save(dest/'model-quarters.png')
    if not draft:
        rotating_light(data,draw,dest,paint,426,.20)
        pairs = []
        for shot, pose in c['photos'].items():
            # Mitsubishi's low rear view of the V shows the silver GSR.
            color = 'bcc2c9' if series == 'V' and shot == 'rear-quarter' else paint
            pairs.extend(photo_pair(data,folder/'photos'/(shot+'.jpg'),pose,600,color,glass))
        sheet(pairs,800,534).save(dest/'model-comparison.png')


if __name__ == '__main__':
    for generation in ('V', 'VI'):
        check(generation, Path(sys.argv[1]), '--draft' in sys.argv)
