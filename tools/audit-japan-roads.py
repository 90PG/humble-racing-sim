"""Offline screening of Japan's input road packs. Run with the project's GIS Python."""
import gzip
import json
import math
from collections import Counter
from pathlib import Path

from shapely import LineString, STRtree

from pack_codec import decode_pack

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / '.map-cache/japan-road-audit'
MIN_SEPARATION = 3.5
MAX_GRADE = .18


def audit(pack_id, rows_out):
    path = ROOT / 'maps' / f'jp-{pack_id}.gz'
    data = decode_pack(gzip.decompress(path.read_bytes()))
    roads = data['roads']
    counts = Counter(roads=len(roads))
    lines = [LineString(list(zip(r[7][::4], r[7][1::4], r[7][2::4]))) for r in roads]
    tree = STRtree(lines)

    def record(kind, point, ids, metric):
        counts[kind] += 1
        item = dict(pack=pack_id, check=kind, x=round(point[0]), z=round(point[1]),
                    ways=ids, value=round(metric, 3))
        rows_out.write(json.dumps(item, separators=(',', ':'))+'\n')

    profiles = data.get('measuredRoadProfiles', {})
    for way, profile in profiles.items():
        worst = None
        for a, b in zip(profile, profile[1:]):
            distance = math.hypot(b[0]-a[0], b[1]-a[1])
            if distance < 2 or min(a[3], b[3]) < .7:
                continue
            slope = abs(b[2]-a[2])/distance
            if slope > MAX_GRADE and (worst is None or slope > worst[0]):
                worst = slope, b
        if worst:
            record('profile_grade', worst[1], [int(way)], worst[0])
    counts['profiles'] = len(profiles)

    for i, road in enumerate(roads):
        if not road[3]:
            continue
        counts['structure_rows'] += 1
        line = lines[i]
        for j in tree.query(line, predicate='crosses'):
            other = roads[j]
            if other[0] == road[0] or (other[3] and j < i):
                continue
            crossing = line.intersection(lines[j])
            points = crossing.geoms if crossing.geom_type == 'MultiPoint' else [crossing]
            for pt in points:
                if pt.geom_type != 'Point':
                    continue
                distances = [r.project(pt) for r in (line, lines[j])]
                if any(min(d, r.length-d) < 5 for d, r in zip(distances, (line, lines[j]))):
                    continue
                # A shared OSM node at this location describes a connected junction.
                def junctions(row):
                    p = row[7]
                    return {p[k+3] for k in range(0,len(p),4) if p[k+3] and
                            abs(p[k]-pt.x)<3 and abs(p[k+1]-pt.y)<3}
                if junctions(road) & junctions(other):
                    continue
                counts['crossings_checked'] += 1
                za, zb = [r.interpolate(d).z for r,d in zip((line,lines[j]), distances)]
                # Both roads sample the same terrain at this XY. Their input
                # offsets estimate separation before absolute profiles and runtime overrides.
                gap = abs(za-zb)
                if gap < MIN_SEPARATION:
                    record('small_separation', (pt.x,pt.y), [road[0],other[0]], gap)
    return dict(counts, bytes=path.stat().st_size)


if __name__ == '__main__':
    OUTPUT.mkdir(parents=True, exist_ok=True)
    config = json.loads((ROOT/'tools/japan-prefectures.json').read_text())
    packs = [p['id'] for p in config['prefectures']] + ['trunk']
    results = {}
    with gzip.open(OUTPUT/'candidates.jsonl.gz','wt') as out:
        for pack in packs:
            results[pack] = audit(pack, out)
            print(pack, results[pack], flush=True)
    totals = sum((Counter(row) for row in results.values()), Counter())
    report = dict(thresholds=dict(profile_grade=MAX_GRADE, vertical_separation_m=MIN_SEPARATION),
                  totals=dict(totals), packs=results)
    (OUTPUT/'summary.json').write_text(json.dumps(report,indent=2)+'\n')
