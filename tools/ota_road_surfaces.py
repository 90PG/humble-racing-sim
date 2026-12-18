"""Match Ota carriageways and bridge decks to existing road centre lines."""
import xml.etree.ElementTree as ET

import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.strtree import STRtree


def shapes(path, projection, east, north, query):
    root = ET.parse(path).getroot()
    for element in root.findall(query):
        rings = []
        for boundary in list(element):
            coordinates = boundary.findtext('.//{*}posList')
            if not coordinates:
                continue
            xyz = np.fromstring(coordinates, sep=' ').reshape(-1, 3)
            x, y = projection.transform(xyz[:, 1], xyz[:, 0])
            rings.append(np.c_[x-east, north-y, xyz[:, 2]])
        if rings:
            polygon = Polygon(rings[0], rings[1:])
            if polygon.is_valid and polygon.area > .1:
                yield polygon


def bridge_decks(model, project, east, north):
    decks, planes = [], []
    for path in sorted((model.parent / 'brid').glob('*.gml')):
        for polygon in shapes(path, project, east, north, './/{*}OuterFloorSurface//{*}Polygon'):
            xyz = np.asarray(polygon.exterior.coords)[:-1]
            origin = xyz[:, :2].mean(axis=0)
            matrix = np.c_[xyz[:, :2]-origin, np.ones(len(xyz))]
            coeff = np.linalg.lstsq(matrix, xyz[:, 2], rcond=None)[0]
            if np.max(np.abs(matrix @ coeff-xyz[:, 2])) < .25 and np.linalg.norm(coeff[:2]) < .14:
                decks.append(polygon)
                planes.append((origin, coeff))
    return decks, planes


def correct_widths(model, project, east, north, roads):
    # LOD1 includes sidewalks: its extent can cap, but cannot set, carriageway width.
    outlines, carriageways = [], []
    for path in sorted(model.glob('*.gml')):
        outlines.extend(shapes(path, project, east, north, './/{*}Road/{*}lod1MultiSurface//{*}Polygon'))
        carriageways.extend(shapes(path, project, east, north,
            './/{*}TrafficArea[{*}function="1000"]/{*}lod2MultiSurface//{*}Polygon'))
    trees = [STRtree(carriageways), STRtree(outlines)]
    bounds = box(*LineString([p.centroid.coords[0] for p in outlines]).bounds).buffer(100)
    changed = 0
    for row in roads:
        if row[3] or row[5] or row[6] < 1:
            continue
        xy = np.asarray(row[7]).reshape(-1, 4)[:, :2]
        if not bounds.covers(Point(xy[0])):
            continue
        line = LineString(xy)
        if line.length < 12:
            continue
        widths = []
        for f in (.2, .35, .5, .65, .8):
            d = f*line.length
            center = line.interpolate(d)
            dx, dy = np.subtract(line.interpolate(d+1).coords[0],line.interpolate(d-1).coords[0])
            normal = np.array([-dy, dx])*25/max(.001,np.hypot(dx,dy))
            at = np.array(center.coords[0])
            cut = LineString([at-normal, at+normal])
            for tree, polygons, cap in zip(trees, (carriageways, outlines), (False, True)):
                hits = tree.query(center, predicate='within')
                if len(hits) != 1:
                    continue
                section = polygons[hits[0]].intersection(cut)
                if section.geom_type != 'LineString':
                    continue
                a, b = (center.distance(Point(pt[:2])) for pt in (section.coords[0],section.coords[-1]))
                if min(a,b) < .65*max(a,b):
                    continue
                widths.append(min(row[2],a+b) if cap else a+b)
                break
        if len(widths) >= 4 and max(widths)-min(widths) <= 1.2:
            width = round(float(np.median(widths)),1)
            if max(2.6,2.4*row[6],.65*row[2]) <= width <= 1.4*row[2] and abs(width-row[2]) >= .4:
                row[2] = width
                changed += 1
    return changed


def interpolate_haneda_gaps(profiles):
    """Bridge ends were joined after fitting. Interpolate across low-confidence
    samples between the final, shared junction height and the next observation."""
    for way in ('820461488', '1039517361'):
        points = profiles.get(way, [])
        observed = [i for i, p in enumerate(points) if p[3] == 1]
        for a, b in zip(observed, observed[1:]):
            if b == a + 1:
                continue
            xy = np.array([p[:2] for p in points[a:b+1]])
            distances = np.r_[0., np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]
            if not 0 < distances[-1] <= 60:
                continue
            for i in range(a+1, b):
                f = distances[i-a]/distances[-1]
                points[i][2] = round((1-f)*points[a][2]+f*points[b][2], 2)
