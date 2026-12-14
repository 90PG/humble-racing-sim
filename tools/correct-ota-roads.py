"""Bake measured Ota road profiles into the Tokyo pack.

Run with .map-cache/venv/bin/python tools/correct-ota-roads.py.
Requires numpy, scipy, shapely, pyproj and laspy. Source models stay in the
ignored reference cache. Heights are absolute metres in the source datum.
"""
import gzip
import json
import math
from pathlib import Path
import xml.etree.ElementTree as ET

import laspy
import numpy as np
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely.geometry import Point, Polygon
from shapely.strtree import STRtree

from ota_road_surfaces import bridge_decks, correct_widths, interpolate_haneda_gaps
from pack_codec import decode_pack, write_pack

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.map-cache/japan-road-reference'
PACK = ROOT / 'maps/jp-tokyo.gz'
NS = {'t': 'http://www.opengis.net/citygml/transportation/2.0',
      'g': 'http://www.opengis.net/gml'}


def sample_centerline(vertices):
    points = [vertices[0]]
    for a, b in zip(vertices[:-1], vertices[1:]):
        steps = max(1, math.ceil(np.linalg.norm(b[:2]-a[:2])/6))
        for j in range(1, steps+1):
            point = a+(b-a)*j/steps
            point[3] = b[3] if j == steps else 0
            points.append(point)
    return np.array(points)


def main():
    registry = json.loads((ROOT / 'tools/japan-prefectures.json').read_text())['projection']
    project = Transformer.from_crs(4326, registry['proj'], always_xy=True)
    east, north = project.transform(*registry['origin'])
    to_las = Transformer.from_crs(registry['proj'], 6677, always_xy=True)
    polygons, planes = [], []
    model = CACHE / 'national-road-models/plateau-13111-ota-ku-2025/udx/tran'
    for path in sorted(model.glob('*.gml')):
        # LOD1 footprints contain placeholder zero elevations.
        if b'lod3MultiSurface' not in path.read_bytes():
            continue
        root = ET.parse(path).getroot()
        for area in root.findall('.//t:TrafficArea', NS):
            if area.findtext('t:function', namespaces=NS) != '1000':
                continue
            for polygon in area.findall('.//t:lod3MultiSurface//g:Polygon', NS):
                text = polygon.findtext('g:exterior/g:LinearRing/g:posList', namespaces=NS)
                if not text:
                    continue
                xyz = np.fromstring(text, sep=' ').reshape(-1, 3)[:-1]
                x, y = project.transform(xyz[:, 1], xyz[:, 0])
                xy = np.c_[x-east, north-y]
                shape = Polygon(xy)
                if not shape.is_valid or shape.area < .01:
                    continue
                origin = xy.mean(axis=0)
                coefficients = np.linalg.lstsq(np.c_[xy-origin, np.ones(len(xy))], xyz[:, 2], rcond=None)[0]
                if np.max(np.abs(np.c_[xy-origin, np.ones(len(xy))] @ coefficients-xyz[:, 2])) > .15:
                    continue
                polygons.append(shape)
                planes.append((origin, coefficients))
    surface_tree = STRtree(polygons)
    decks, deck_planes = bridge_decks(model, project, east, north)
    deck_tree = STRtree(decks)
    clouds = []
    for path in sorted((CACHE / 'tokyo-pointcloud').glob('*.las')):
        cloud = laspy.read(path)
        xy = np.c_[cloud.x, cloud.y]
        clouds.append((cKDTree(xy), np.asarray(cloud.z), xy.min(axis=0), xy.max(axis=0)))

    counts = {'plateau': 0, 'lidar': 0, 'bridge': 0}

    def measure(x, z, structure):
        point = Point(x, z)
        if structure == 1:
            values = [float(np.r_[np.array([x,z])-deck_planes[i][0],1] @ deck_planes[i][1])
                      for i in deck_tree.query(point, predicate='within')]
            if values and max(values)-min(values) < .4:
                counts['bridge'] += 1
                return float(np.median(values))
        values = []
        for index in (surface_tree.query(point) if structure == 0 else []):
            if polygons[index].covers(point):
                origin, plane = planes[index]
                values.append(float(np.r_[np.array([x, z])-origin, 1] @ plane))
        if values and max(values)-min(values) < .4:
            counts['plateau'] += 1
            return float(np.median(values))
        lx, ly = to_las.transform(x+east, north-z)
        for tree, heights, low, high in clouds:
            if not (low[0]+3 < lx < high[0]-3 and low[1]+3 < ly < high[1]-3):
                continue
            indices = tree.query_ball_point([lx, ly], 1.5)
            if len(indices) < 20:
                continue
            q25, median, q75 = np.percentile(heights[indices], [25, 50, 75])
            if q75-q25 <= .45:
                counts['lidar'] += 1
                return float(median)
        return math.nan

    data = decode_pack(gzip.decompress(PACK.read_bytes()))
    profiles, sampled, junctions = {}, {}, {}
    for row in data['roads']:
        if row[3] < 0:
            continue
        vertices = np.array(row[7]).reshape(-1, 4)
        # Only roads near a measured source need dense matching.
        lx, ly = to_las.transform(vertices[:, 0]+east, north-vertices[:, 1])
        cloud_hit = any(np.max(lx) >= low[0] and np.min(lx) <= high[0] and
                        np.max(ly) >= low[1] and np.min(ly) <= high[1]
                        for _, _, low, high in clouds)
        road_bounds = Polygon.from_bounds(
            vertices[:, 0].min()-2, vertices[:, 1].min()-2,
            vertices[:, 0].max()+2, vertices[:, 1].max()+2)
        polygon_hit = len(surface_tree.query(road_bounds)) or (row[3] == 1 and len(deck_tree.query(road_bounds)))
        if not cloud_hit and not polygon_hit:
            continue
        points = sample_centerline(vertices)
        heights = np.array([measure(x, z, row[3]) for x, z in points[:, :2]])
        distance = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points[:, :2], axis=0), axis=1))]
        # A vehicle, an upper deck or an occluded patch must not create a spike.
        for i in np.flatnonzero(np.isfinite(heights)):
            neighbours = np.flatnonzero((np.abs(distance-distance[i]) <= 24) & np.isfinite(heights))
            if len(neighbours) >= 4:
                expected = np.median(heights[neighbours])
                if abs(heights[i]-expected) > 1.4:
                    heights[i] = np.nan
        valid = np.flatnonzero(np.isfinite(heights))
        if len(valid) < 3:
            continue
        # Reject discontinuities at overpasses, then interpolate short occlusions.
        bad = set()
        for a, b in zip(valid[:-1], valid[1:]):
            if abs(heights[b]-heights[a]) > .15*(distance[b]-distance[a])+.25:
                bad.add(a if heights[a] > heights[b] else b)
        for i in bad:
            heights[i] = np.nan
        valid = np.flatnonzero(np.isfinite(heights))
        if len(valid) < 3:
            continue
        height = np.interp(distance, distance[valid], heights[valid])
        nearest = np.min(np.abs(distance[:, None]-distance[valid]), axis=1)
        weight = np.clip(1-nearest/60, 0, 1)
        sampled[row[0]] = (points, height, weight, distance)
        for i in np.flatnonzero((points[:, 3] != 0) & (weight == 1)):
            junctions.setdefault(int(points[i, 3]), []).append(float(height[i]))

    # Use one measured height for every arm of each connected OSM node.
    shared = {key: float(np.median(values)) for key, values in junctions.items()}
    for row in data['roads']:
        vertices = np.array(row[7]).reshape(-1, 4)
        if row[0] not in sampled:
            if not any(int(key) in shared for key in vertices[:, 3] if key):
                continue
            points = sample_centerline(vertices)
            distance = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points[:, :2], axis=0), axis=1))]
            sampled[row[0]] = (points, np.zeros(len(points)), np.zeros(len(points)), distance)
        points, height, weight, distance = sampled[row[0]]
        for i, key in enumerate(points[:, 3]):
            if int(key) not in shared:
                continue
            blend = np.clip(1-np.abs(distance-distance[i])/60, 0, 1)
            missing = blend > weight
            height[missing] = shared[int(key)]
            weight[missing] = blend[missing]
            height[i], weight[i] = shared[int(key)], 1
        if np.max(weight) == 0:
            continue
        profiles[str(row[0])] = [[round(float(p[0]), 2), round(float(p[1]), 2),
                                 round(float(h), 2), round(float(w), 3)]
                                for p, h, w in zip(points, height, weight)]
    # Restore original widths before re-running the matching step.
    originals = data.get('otaOriginalWidths', {})
    for row in data['roads']:
        row[2] = originals.get(str(row[0]), row[2])
    before_widths = [row[2] for row in data['roads']]
    changed = correct_widths(model, project, east, north, data['roads'])
    data['otaOriginalWidths'] = {str(r[0]):w for r,w in zip(data['roads'],before_widths) if r[2]!=w}
    interpolate_haneda_gaps(profiles)
    data['measuredRoadProfiles'] = profiles
    data['measuredRoadSources'] = ['PLATEAU Ota 2025 road LOD3 carriageway',
                                   'Tokyo 2024 point cloud 09LD4983 / 09LD4993']
    backup = CACHE / 'ota-road-correction/jp-tokyo.before.gz'
    backup.parent.mkdir(parents=True, exist_ok=True)
    if not backup.exists():
        backup.write_bytes(PACK.read_bytes())
    temporary = PACK.with_suffix('.correcting')
    size = write_pack(temporary, data, block=8000)
    checked = decode_pack(gzip.decompress(temporary.read_bytes()))
    assert checked['measuredRoadProfiles'] == profiles
    temporary.replace(PACK)
    report = {'ways': len(profiles), 'profilePoints': sum(map(len, profiles.values())),
              'sourceSamples': counts, 'lod3Polygons': len(polygons), 'widthChanges': changed, 'deckPolygons':len(decks),
              'packBytes': size, 'beforeBytes': backup.stat().st_size,
              'preview': {'lat': 35.597574, 'lon': 139.804283, 'x': 208565, 'z': 97980}}
    (backup.parent / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
