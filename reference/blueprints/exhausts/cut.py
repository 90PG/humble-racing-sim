"""Bake bumper and sill openings. Requires Shapely >= 2.1 with GEOS >= 3.10."""
import json
import math
import subprocess
from collections import defaultdict
from pathlib import Path

import shapely as geo

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[2] / 'src/js/simulation/vehicle-dynamics/exhaust-cuts.mjs'
ROUND = [(math.cos(i*math.pi/5), math.sin(i*math.pi/5)) for i in range(10)]
OCTAGON = [(math.cos(i*math.pi/4), math.sin(i*math.pi/4)) for i in range(8)]
BOX = [(1,.65),(.84,1),(-.84,1),(-1,.65),(-1,-.65),(-.84,-1),(.84,-1),(1,-.65)]
SKIN = {'paint', 'trim', 'surround'}


def opening(name, tip, tips):
    # Leave a continuous bridge between closely spaced pairs.
    x, y = tip['x'], tip['y']
    # Clear the FD2 seam at -461 and leave a 6 mm bridge between R53 outlets.
    gap = 7 if name in ('fd2','r53','r53jcw') else 8
    for other in tips:
        if other is not tip:
            space = abs(x-other['x']) - tip['rx'] - other['rx']
            gap = min(gap, (space-2)/2)
    assert gap > 0
    wide = tip['style'] == 'trapezoid'
    profile = BOX if wide or tip['style']=='box' else ROUND
    if tip.get('segments') == 8 and tip['style'] == 'round':
        profile = OCTAGON
    rx, ry = tip['rx']+gap, tip['ry']+gap
    if tip['style']=='side':
        x = -tip['depth'] * (1 if x>0 else -1)
    return geo.Polygon([(x + (.88*u*rx-math.copysign(17,x)*v if wide else u*rx), y+v*ry)
                        for u,v in profile])


def panel(face, side):
    # Rotate Viper sills into the same local frame as the rear valances.
    a,b,c = [(side*z,y,-side*x) if side else (x,y,z) for x,y,z in face]
    dx,dy,dz = [n-m for m,n in zip(a,b)]
    ex,ey,ez = [n-m for m,n in zip(a,c)]
    area = dx*ey-dy*ex
    if area >= -1e-7:
        return None, None

    def project(x,y):
        z = a[2]+((x-a[0])*(dz*ey-dy*ez)+(y-a[1])*(dx*ez-dz*ex))/area
        return (-side*z,y,side*x) if side else (x,y,z)
    return geo.Polygon([p[:2] for p in (a,b,c)]), project


def bake(name, parts, tips):
    holes = [opening(name,t,tips) for t in tips]
    points, cuts = {}, defaultdict(dict)
    edges = [defaultdict(dict) for _ in tips]
    depths = [0]*len(tips)

    def vertex(p):
        key = tuple(round(float(v),5) for v in p)
        return points.setdefault(key,len(points))

    for tag,faces in parts.items():
        for index,face in enumerate(faces):
            if min(p[1] for p in face)>550:
                continue
            side = 0
            if name=='vipervx':
                side = 1 if face[0][0]>0 else -1
            elif min(p[2] for p in face)>-1500:
                continue
            tri, project = panel(face,side)
            if tri is None:
                continue
            remainder = tri
            for n,(tip,hole) in enumerate(zip(tips,holes)):
                if side and side*tip['x']<0:
                    continue
                if not tri.intersects(hole):
                    continue
                overlap = tri.intersection(hole)
                if overlap.area < 1e-7:
                    continue
                def depth(p):
                    return abs(tip['x'])-side*p[0] if side else tip['depth']+p[2]
                distances = [depth(project(x,y)) for x,y in geo.get_coordinates(overlap)]
                # Ignore internal bulkheads behind the socket.
                if max(distances)>400:
                    continue
                remainder = remainder.difference(hole)
                if tag not in SKIN:
                    continue
                depths[n] = max(depths[n],max(distances))
                # Preserve every panel crease that crosses the cut. Each
                # segment can have more than two stations on a folded bumper.
                outline = list(hole.exterior.coords)
                for k,(a,b) in enumerate(zip(outline,outline[1:])):
                    line = geo.LineString([a,b])
                    for x,y in geo.get_coordinates(line.intersection(tri)):
                        pos = round(line.project(geo.Point(x,y),normalized=True),8)
                        p = vertex(project(x,y))
                        assert edges[n][k].setdefault(pos,p)==p,(name,tag,index,n,k,pos,list(points)[edges[n][k][pos]],list(points)[p])
            if remainder is tri:
                continue
            patch = []
            for piece in geo.get_parts(geo.constrained_delaunay_triangles(remainder)):
                if piece.area<1e-8:
                    continue
                arc = piece.exterior
                xy = list(arc.coords)[:3]
                if arc.is_ccw:
                    xy.reverse()
                patch.extend(vertex(project(x,y)) for x,y in xy)
            assert patch, (name,tag,index)
            cuts[tag][index] = patch

    sockets = []
    for tip,hole,border,d in zip(tips,holes,edges,depths):
        rim = []
        for k in range(len(hole.exterior.coords)-1):
            path = border[k]
            assert 0 in path and 1 in path,(name,k,path)
            rim.append([path[key] for key in sorted(path)])
        assert all(row[-1]==rim[(i+1)%len(rim)][0] for i,row in enumerate(rim))
        # The Viper's rear wheel liner limits the space behind the sill.
        minimum = 55 if tip['style']=='side' else 85
        sockets.append([max(minimum,math.ceil(d)+18),rim])
    return dict(xyz=[v for p in points for v in p],cuts=cuts,sockets=sockets)


def write_cuts(data):
    # One generated mesh patch per vehicle. The JS module only links the files.
    folders = {}
    for record in HERE.parent.glob('*/vehicle*.json'):
        vehicle = json.loads(record.read_text())
        folders[vehicle['id']] = record.with_name(record.name.replace('vehicle', 'exhaust-cuts'))
    links = ['// Generated by reference/blueprints/exhausts/cut.py (mm).']
    for name, patch in data.items():
        path = folders[name]
        path.write_text(json.dumps(patch, separators=(',', ':')) + '\n')
        relative = path.relative_to(HERE.parents[2]).as_posix()
        links.append(f"import {name} from '../../../../{relative}' with {{type:'json'}};")
    OUTPUT.write_text('\n'.join(links) + '\nexport default {' + ','.join(data) + '};\n')


if __name__=='__main__':
    data = json.loads(subprocess.check_output(['node', HERE/'source.mjs']))
    write_cuts({name: bake(name, **row) for name, row in data.items()})
