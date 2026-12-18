"""Build the Tokyo driving map from a Geofabrik .osm.pbf extract."""
import argparse
import base64
import gzip
from collections import Counter, defaultdict
import heapq
import json
import math
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon, shape
from shapely import transform
from shapely.ops import polygonize, unary_union


ROAD_LANES = {
    "motorway": 4, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2,
    "unclassified": 2, "residential": 2, "living_street": 1, "service": 1,
}
CITY_RELATION = 1543125  # 東京都
PROJECT = Transformer.from_crs(4326, 32654, always_xy=True)
EAST, NORTH = PROJECT.transform(139.7671, 35.6812)  # 東京駅
GRADE = 0.085
BRIDGE_RISE = 6.5
TUNNEL_DEPTH = 5.5
TUNNEL_PORTAL_GRADE = 0.12
# 与 061 tokyo dense 同口径的山手线内侧框（x∈[-6500,1500], z∈[-7500,7500]）——
# 无高度标签的建筑只有内侧维持 4 层默认，其余按占地/类型收敛到低层
CBD = (-6500, 1500, -7500, 7500)
LOW_BUILDINGS = {"house", "bungalow", "detached", "semidetached_house", "terrace", "hut",
                 "cabin", "garage", "shed", "carport", "roof", "static_caravan", "greenhouse",
                 "farm_auxiliary", "barn", "silo", "sty", "byre", "cowshed", "kiosk"}

# The Metropolis relation also contains the Izu and Ogasawara island chains,
# up to a thousand kilometres south. Everything outside this lon/lat window is
# dropped so the game bounds stay on the mainland (23 wards plus Tama).
MAINLAND_WGS84 = (138.90, 35.30, 140.10, 36.15)


def project(lon, lat):
    east, north = PROJECT.transform(lon, lat)
    return east - EAST, NORTH - north


def world_points(nodes):
    return [project(n.lon, n.lat) for n in nodes]


def mainland_box():
    lon0, lat0, lon1, lat1 = MAINLAND_WGS84
    corners = [project(lon, lat) for lon in (lon0, lon1) for lat in (lat0, lat1)]
    xs, zs = [p[0] for p in corners], [p[1] for p in corners]
    return Polygon([(min(xs), min(zs)), (max(xs), min(zs)), (max(xs), max(zs)), (min(xs), max(zs))])


MAINLAND = mainland_box()


class BoundaryRelation(osmium.SimpleHandler):
    def __init__(self, relation_id):
        super().__init__()
        self.relation_id = relation_id
        self.ids = set()

    def relation(self, relation):
        if relation.id == self.relation_id:
            self.ids = {m.ref for m in relation.members if m.type == "w"}


def boundaries(source, custom):
    if custom:
        geo = json.loads(custom.read_text())
        boundary = shape(geo["geometry"] if geo["type"] == "Feature" else geo)
        if boundary.geom_type not in ("Polygon", "MultiPolygon") or not boundary.is_valid or boundary.is_empty:
            raise ValueError("--boundary 需要有效的 WGS84 Polygon 或 MultiPolygon")
        return transform(boundary, project, interleaved=False)
    relation = BoundaryRelation(CITY_RELATION)
    relation.apply_file(str(source))
    lines = BoundaryLines(relation.ids)
    lines.apply_file(str(source), locations=True, idx="flex_mem")
    rings = list(polygonize(lines.lines.values()))
    islands = [r for r in rings if MAINLAND.covers(r.representative_point())]
    if not islands:
        raise ValueError("東京都关系未形成闭合的本土边界，可用 --boundary 指定 GeoJSON 多边形")
    ring = max(islands, key=lambda area: area.area)
    if not 1_700e6 < ring.area < 2_050e6:
        raise ValueError(f"地图边界面积异常: {ring.area / 1e6:.1f} km²")
    return ring


class BoundaryLines(osmium.SimpleHandler):
    def __init__(self, ids):
        super().__init__()
        self.ids = ids
        self.lines = {}

    def way(self, way):
        if way.id in self.ids and len(way.nodes) >= 2 and all(n.location.valid() for n in way.nodes):
            self.lines[way.id] = LineString(world_points(way.nodes))


class DistrictRelations(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.districts = {}

    def relation(self, relation):
        if relation.tags.get("boundary") == "administrative" and relation.tags.get("admin_level") == "7":
            self.districts[relation.id] = (
                relation.tags.get("name") or relation.tags.get("name:zh"),
                [(m.ref, m.role) for m in relation.members if m.type == "w"],
            )


def export_districts(source, output):
    relations = DistrictRelations()
    relations.apply_file(str(source))
    city = boundaries(source, None)  # 東京都本土边界：区划按「代表点落在都界内」归到东京
    if len(relations.districts) < 54:
        raise ValueError(f"關東包内 admin_level=7 关系过少，只有 {len(relations.districts)} 个")
    boundary_ways = BoundaryLines({i for _, members in relations.districts.values() for i, _ in members})
    boundary_ways.apply_file(str(source), locations=True, idx="flex_mem")
    rows, areas = [], []
    for rid, (name, members) in sorted(relations.districts.items()):
        def polygons(role):
            return list(polygonize(boundary_ways.lines[i] for i, r in members if r == role and i in boundary_ways.lines))

        outer = polygons("outer")
        inner = polygons("inner")
        if not outer:
            # 都界外（裁切边缘的县境町村，如御代田町）的关系线不闭合，跳过即可；
            # 东京本体少一个都会被下面 53 个的精确校验拦下。
            continue
        area = unary_union(outer).difference(unary_union(inner))
        if not MAINLAND.covers(area.representative_point()) or not city.covers(area.representative_point()):
            continue  # 都外县市的 admin_level=7 关系不进东京区划；伊豆/小笠原町村也排除
        areas.append(area)
        rings = [poly.exterior for poly in outer + inner]
        rows.append([name, [round(x) for x in area.bounds],
                     [[round(v) for point in ring.coords for v in point] for ring in rings]])
    if len(rows) != 53:  # 23 特別区 + 26 市 + 瑞穂町・日之出町・奥多摩町 + 檜原村
        raise ValueError(f"東京都本土市区町村应为 53 个，实得 {len(rows)} 个")
    combined = unary_union(areas)
    if not 1700e6 < combined.area < 2050e6 or abs(sum(a.area for a in areas) - combined.area) > 1e6:
        raise ValueError("东京区市村界面域缺失或重叠")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8") as file:
        file.write("// © OpenStreetMap contributors · ODbL 1.0 · generated by tools/import-tokyo.py --districts-only\n")
        file.write("const TOKYO_DISTRICT_BOUNDARIES=[\n")
        for row in rows:
            file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + ",\n")
        file.write("];\n")
    print(f"{len(rows)} 个市区町村 · {combined.area / 1e6:.1f} km²")


def positive_number(value, fallback):
    try:
        result = float(value.split(";")[0].removesuffix(" m"))
        return result if math.isfinite(result) and result > 0 else fallback
    except (AttributeError, ValueError):
        return fallback


def covered(tags, key):
    return tags.get(key) not in (None, "no", "false", "0")


class Extract(osmium.SimpleHandler):
    def __init__(self, boundary):
        super().__init__()
        self.bounds = boundary.bounds
        self.boundary = boundary
        self.roads = []
        self.buildings = {}

    def way(self, way):
        tags = way.tags
        highway = tags.get("highway", "")
        kind = highway.removesuffix("_link")
        building = tags.get("building") not in (None, "no") and way.is_closed()
        if kind not in ROAD_LANES and not building:
            return
        if len(way.nodes) < 2 or not all(n.location.valid() for n in way.nodes):
            return
        points = world_points(way.nodes)
        x0, z0, x1, z1 = self.bounds
        if all(x < x0 - 220 for x, _ in points) or all(x > x1 + 220 for x, _ in points):
            return
        if all(z < z0 - 220 for _, z in points) or all(z > z1 + 220 for _, z in points):
            return
        if building:
            self.add_building(points, tags)
        if kind not in ROAD_LANES or (tags.get("motor_vehicle") or tags.get("vehicle") or tags.get("access")) in ("no", "private"):
            return
        if any(tags.get(key) for key in ("construction", "proposed")) or tags.get("service") in ("driveway", "parking_aisle", "drive-through", "emergency_access"):
            return
        line = LineString(points)
        if line.length < 1:
            return
        node_ids = [n.ref for n in way.nodes]
        direction = tags.get("oneway", "yes" if kind == "motorway" or tags.get("junction") == "roundabout" else "no")
        one_way = direction in ("yes", "1", "true", "-1")
        bridge, tunnel = covered(tags, "bridge"), covered(tags, "tunnel")
        try:
            layer = int(tags.get("layer", "1" if bridge else "-1" if tunnel else "0"))
        except ValueError:
            layer = 1 if bridge else -1 if tunnel else 0
        if bridge:
            # OSM layer is ordering, not a measured elevation. 桥高按跨度定（三城统一规则，
            # 见 import-wellington.py 同注释）：<12m 涵洞直接铺装过溪，长跨度封顶 BRIDGE_RISE。
            rise = 0 if line.length < 12 else min(BRIDGE_RISE, max(1.8, line.length * 0.12))
            height = rise * max(1, min(3, layer))
        elif tunnel:
            height = -TUNNEL_DEPTH * max(1, min(2, -layer))
        else:
            height = 0
        default_lanes = 1 if highway.endswith("_link") else ROAD_LANES[kind]
        lanes = max(1, min(12, round(positive_number(tags.get("lanes"), default_lanes))))
        width = min(50, max(2.8, positive_number(tags.get("width"), lanes * (3.55 if kind in ("motorway", "trunk") else 3.25) + .35)))
        label = tags.get("name") or tags.get("name:zh") or tags.get("ref") or ("匝道" if highway.endswith("_link") else "道路")
        rank = list(ROAD_LANES).index(kind)
        if self.boundary.covers(line):
            parts = [line]
        elif self.boundary.intersects(line):
            cut = self.boundary.intersection(line)
            parts = [cut] if cut.geom_type == "LineString" else getattr(cut, "geoms", ())
        else:
            return
        ids = dict(zip(points, node_ids))
        for part in parts:
            if part.geom_type != "LineString" or part.length < 1:
                continue
            coords = list(part.coords)
            if coords != points and line.project(Point(coords[0])) > line.project(Point(coords[-1])):
                coords.reverse()
            if direction == "-1":
                coords.reverse()
            vertices = [(ids.get(p, p), p) for p in coords]
            self.roads.append((way.id, label, width, height, rank, one_way, lanes, vertices))

    def add_building(self, points, tags):
        poly = Polygon(points)
        if poly.is_empty or poly.area < 45:
            return
        rect = poly.minimum_rotated_rectangle
        if rect.geom_type != "Polygon":
            return
        center = rect.centroid
        if not self.boundary.covers(center):
            return
        a, b, c, *_ = rect.exterior.coords
        width, depth = math.dist(a, b), math.dist(b, c)
        if min(width, depth) < 3:
            return
        angle = math.atan2(a[1] - b[1], b[0] - a[0])
        x, z = center.coords[0]
        height = positive_number(tags.get("height"), 0) or 3.1 * positive_number(tags.get("building:levels"), 0)
        if not height:
            # 无 height/levels 标签：只有山手线内侧维持 4 层默认（三城统一规则，见
            # import-wellington.py 同注释）；其余按占地与声明类型收敛，下町小屋不再 12m。
            if CBD[0] <= x <= CBD[1] and CBD[2] <= z <= CBD[3]:
                height = 3.1 * 4
            else:
                floors = 1 if poly.area < 250 or tags.get("building") in LOW_BUILDINGS else 2 if poly.area < 900 else 3
                height = 3.1 * floors
        height = min(250, height)
        cell = math.floor(x / 19), math.floor(z / 19)
        if cell not in self.buildings or poly.area > self.buildings[cell][0]:
            self.buildings[cell] = (poly.area, [round(x), round(z), round(width), round(depth), round(height), round(angle, 3)])


def connect_roads(roads):
    """Subdivide and weld only shared OSM nodes. Solve signed design grades on the resulting graph."""
    refs = Counter(key for *_, vertices in roads for key, _ in vertices)
    nodes, adj, upper, lower, shaped = {}, [], {}, {}, []
    tunnel_edges, surface_junctions = defaultdict(list), set()

    def node(key):
        if key is not None and key in nodes:
            return nodes[key]
        index = len(adj)
        adj.append([])
        if key is not None:
            nodes[key] = index
        return index

    for way, name, width, height, rank, oneway, lanes, vertices in roads:
        key, (x, z) = vertices[0]
        previous = node(key)
        shape_points = [(x, z, previous, key)]
        for (_, a), (key_b, b) in zip(vertices, vertices[1:]):
            length = math.dist(a, b)
            if length < 0.01:
                continue
            steps = math.ceil(length / 10)
            for step in range(1, steps + 1):
                t = step / steps
                key = key_b if step == steps else None
                index = node(key)
                step_length = length / steps
                adj[previous].append((index, step_length))
                adj[index].append((previous, step_length))
                if height < 0:
                    tunnel_edges[previous].append((index, step_length))
                    tunnel_edges[index].append((previous, step_length))
                shape_points.append((a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, index, key))
                previous = index
        if len(shape_points) < 2:
            continue
        if height:
            seeds = upper if height > 0 else lower
            for _, _, index, _ in shape_points:
                seeds[index] = max(seeds.get(index, 0), abs(height))
        else:
            surface_junctions.update(index for _, _, index, key in shape_points if key is not None and refs[key] > 1)
        shaped.append((way, name, width, height, rank, oneway, lanes, shape_points))

    def envelope(seeds):
        value = [0.] * len(adj)
        queue = [(-height, ix) for ix, height in seeds.items()]
        heapq.heapify(queue)
        for ix, height in seeds.items():
            value[ix] = height
        while queue:
            minus_height, ix = heapq.heappop(queue)
            height = -minus_height
            if height != value[ix]:
                continue
            for near, distance in adj[ix]:
                new = height - distance * GRADE
                if new > value[near]:
                    value[near] = new
                    heapq.heappush(queue, (-new, near))
        return value

    # A tunnel meeting an untagged street starts at street level. Grade is
    # distributed along the underground network, never along that surface street.
    portals = surface_junctions.intersection(tunnel_edges)
    portal_distances = dict.fromkeys(portals, 0.)
    queue = [(0., index) for index in portals]
    heapq.heapify(queue)
    max_run = max(lower.values(), default=0.) / TUNNEL_PORTAL_GRADE
    while queue:
        length, ix = heapq.heappop(queue)
        if length != portal_distances[ix]:
            continue
        for near, distance in tunnel_edges[ix]:
            next_length = length + distance
            if next_length < max_run and next_length < portal_distances.get(near, math.inf):
                portal_distances[near] = next_length
                heapq.heappush(queue, (next_length, near))
    for ix, length in portal_distances.items():
        lower[ix] = min(lower[ix], length * TUNNEL_PORTAL_GRADE)
    high = envelope(upper)
    output = []
    for way, name, width, height, rank, one_way, lanes, points in shaped:
        # Keep real centerline vertices and shared junctions. Intermediate grade samples
        # are only needed where the linear interpolation would otherwise change.
        rounded = [[round(x, 1), round(z, 1), round(high[ix]-lower.get(ix, 0.), 2), ix+1 if key is not None and refs[key] > 1 else 0]
                   for x, z, ix, key in points]
        keep = [rounded[0]]
        for i in range(1, len(points)-1):
            a, b, c = rounded[i-1:i+2]
            if points[i][3] is not None or abs(math.dist(a[:2], b[:2]) * (c[2]-b[2]) - math.dist(b[:2], c[:2]) * (b[2]-a[2])) > .10:
                keep.append(b)
        keep.append(rounded[-1])
        output.append([way, name, round(width, 1), 1 if height > 0 else -1 if height < 0 else 0, rank, int(one_way), lanes, keep])
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Geofabrik Kanto .osm.pbf")
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument("--boundary", type=Path, help="optional WGS84 GeoJSON Polygon or MultiPolygon")
    scope.add_argument("--districts-only", action="store_true", help="export Tokyo municipality boundaries for the HUD")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.districts_only:
        export_districts(args.source, args.output or Path("src/data/tokyo-districts.js"))
        return
    args.output = args.output or Path("src/data/tokyo.js")
    boundary = boundaries(args.source, args.boundary)
    extract = Extract(boundary)
    extract.apply_file(str(args.source), locations=True, idx="flex_mem")
    rows = connect_roads(extract.roads)
    if not rows:
        parser.error("选定区域没有可驾驶道路")
    # Spatial ordering keeps neighboring ways in the same streaming chunks.
    rows.sort(key=lambda row: (math.floor(row[-1][0][0]/200), math.floor(row[-1][0][1]/200), row[0]))
    names = list(dict.fromkeys(row[1] for row in rows))
    name_ids = {name: index for index, name in enumerate(names)}
    for row in rows:
        row[1] = name_ids[row[1]]
        row[-1] = [value for p in row[-1] for value in p]
    playable = boundary.simplify(3, preserve_topology=True)
    polygons = [playable] if playable.geom_type == "Polygon" else list(playable.geoms)
    limits = [[[round(x), round(z)] for x, z in polygon.exterior.coords] for polygon in polygons]
    data = {"source": args.source.name, "limits": limits, "bounds": [round(x) for x in boundary.bounds],
            "area": round(boundary.area/1e6, 1), "names": names, "roads": rows,
            "buildings": [v[1] for _, v in sorted(extract.buildings.items())]}
    preview = []
    for _, _, _, structure, rank, _, _, points in rows:
        if rank > 2:
            continue
        line = LineString(list(zip(points[::4], points[1::4])))
        if line.length < 65:
            continue
        preview.append([rank, *[round(v) for pair in line.simplify(95).coords for v in pair]])
    args.output.parent.mkdir(parents=True, exist_ok=True)
    def encode(value):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")

    # The browser parses road/building records only when entering the Tokyo stage.
    # Concatenation keeps lines short and avoids external requests for file:// launches.
    payload = base64.b64encode(gzip.compress(encode(data).encode("utf-8"), mtime=0)).decode("ascii")
    with args.output.open("w", encoding="utf-8") as output:
        output.write("// © OpenStreetMap contributors · ODbL 1.0 · generated by tools/import-tokyo.py\n")
        output.write(f"const TOKYO_BOUNDS={encode(data['bounds'])};\n")
        output.write("const TOKYO_PREVIEW=[\n" + ",\n".join(map(encode, preview)) + "\n];\n")
        output.write("const TOKYO_MAP_GZIP=[\n")
        output.write(",\n".join(encode(payload[i:i+12000]) for i in range(0,len(payload),12000)) + "\n].join(\'\');\n")
    print(f"{data['area']} km² · {len(rows):,} road sections · {len(data['buildings']):,} block buildings")


if __name__ == "__main__":
    main()
