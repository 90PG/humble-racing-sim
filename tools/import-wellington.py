"""Build the Wellington driving map from a Geofabrik .osm.pbf extract."""
import argparse
import base64
import gzip
from collections import Counter, defaultdict
import json
import math
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon, shape
from shapely import transform
from shapely.ops import polygonize, unary_union

from rail_road_filter import drop_rail_road_feeders, rail_only_tags


ROAD_LANES = {
    "motorway": 4, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2,
    "unclassified": 2, "residential": 2, "living_street": 1, "service": 1,
}
# Territorial authorities covering Wellington City, Porirua and the Hutt Valley.
TA_RELATIONS = {
    "Wellington City": 4266321,
    "Porirua City": 4266370,
    "Lower Hutt City": 4266371,
    "Upper Hutt City": 4266375,
}
PROJECT = Transformer.from_crs(4326, 32660, always_xy=True)
EAST, NORTH = PROJECT.transform(174.7762, -41.2865)  # Civic Square, Wellington
# 与 061 wellington dense 同口径的 CBD 框（x∈[-900,1300], z∈[-1400,800]）——
# 无高度标签的建筑只有 CBD 内维持 4 层默认，其余按占地/类型收敛到低层
CBD = (-900, 1300, -1400, 800)
LOW_BUILDINGS = {"house", "bungalow", "detached", "semidetached_house", "terrace", "hut",
                 "cabin", "garage", "shed", "carport", "roof", "static_caravan", "greenhouse",
                 "farm_auxiliary", "barn", "silo", "sty", "byre", "cowshed", "kiosk"}


def project(lon, lat):
    east, north = PROJECT.transform(lon, lat)
    return east - EAST, NORTH - north


def world_points(nodes):
    return [project(n.lon, n.lat) for n in nodes]


class RegionRelations(osmium.SimpleHandler):
    """Collect way members of the TA boundary relations (and optionally suburbs)."""

    def __init__(self, with_suburbs=False):
        super().__init__()
        self.ta_members = {}
        self.suburbs = {}

    def relation(self, relation):
        number = relation.id
        tags = relation.tags
        if number in TA_RELATIONS.values() and tags.get("boundary") == "administrative":
            self.ta_members[number] = [
                (m.ref, m.role) for m in relation.members if m.type == "w" and m.role == "outer"
            ]
        elif tags.get("boundary") == "administrative" and tags.get("admin_level") == "10":
            name = tags.get("name")
            if name:
                self.suburbs.setdefault(name, [
                    (m.ref, m.role) for m in relation.members if m.type == "w"
                ])


class BoundaryLines(osmium.SimpleHandler):
    def __init__(self, ids):
        super().__init__()
        self.ids = ids
        self.lines = {}

    def way(self, way):
        if way.id in self.ids and len(way.nodes) >= 2 and all(n.location.valid() for n in way.nodes):
            self.lines[way.id] = LineString(world_points(way.nodes))


def relation_area(source, members):
    lines = BoundaryLines({ref for refs in members.values() for ref, _ in refs})
    lines.apply_file(str(source), locations=True, idx="flex_mem")
    areas = {}
    for key, refs in members.items():
        rings = [poly for poly in polygonize(lines.lines[ref] for ref, _ in refs if ref in lines.lines)
                 if poly.area > 1e6]  # drop sub-km² fragments; keeps inshore islands out
        if rings:
            areas[key] = unary_union(rings)
    return areas


def boundaries(source, custom):
    if custom:
        geo = json.loads(custom.read_text())
        boundary = shape(geo["geometry"] if geo["type"] == "Feature" else geo)
        if boundary.geom_type not in ("Polygon", "MultiPolygon") or not boundary.is_valid or boundary.is_empty:
            raise ValueError("--boundary 需要有效的 WGS84 Polygon 或 MultiPolygon")
        return transform(boundary, project, interleaved=False)
    relations = RegionRelations()
    relations.apply_file(str(source))
    missing = [name for name, number in TA_RELATIONS.items() if number not in relations.ta_members]
    if missing:
        raise ValueError(f"惠灵顿地区市界关系不完整，缺少 {', '.join(missing)}")
    areas = relation_area(source, relations.ta_members)
    lost = [TA_RELATIONS[name] for name in TA_RELATIONS if TA_RELATIONS[name] not in areas]
    if lost:
        raise ValueError(f"市界未形成闭合边界: {lost}，可用 --boundary 指定 GeoJSON 多边形")
    boundary = unary_union(list(areas.values()))
    if not 1000e6 < boundary.area < 1600e6:
        raise ValueError(f"地图边界面积异常: {boundary.area / 1e6:.1f} km²")
    return boundary


def export_districts(source, output):
    """Suburb polygons first (HUD takes the first hit), TA cities last as fallback."""
    relations = RegionRelations(with_suburbs=True)
    relations.apply_file(str(source))
    missing = [name for name, number in TA_RELATIONS.items() if number not in relations.ta_members]
    if missing:
        raise ValueError(f"惠灵顿地区市界关系不完整，缺少 {', '.join(missing)}")
    areas = relation_area(source, relations.ta_members)
    lost = [name for name in TA_RELATIONS if TA_RELATIONS[name] not in areas]
    if lost:
        raise ValueError(f"市界未形成闭合边界: {lost}")
    region = unary_union(list(areas.values()))

    rows = []
    suburbs = {ref for refs in relations.suburbs.values() for ref, _ in refs}
    lines = BoundaryLines(suburbs)
    lines.apply_file(str(source), locations=True, idx="flex_mem")
    for name in sorted(relations.suburbs):
        refs = relations.suburbs[name]
        polygons = [poly for poly in polygonize(lines.lines[ref] for ref, _ in refs if ref in lines.lines)
                    if poly.area > 50_000]
        if not polygons:
            continue
        area = unary_union(polygons)
        if area.intersection(region).area < 100_000:
            continue
        rings = [poly.exterior for poly in polygons]
        rows.append([name, [round(x) for x in area.bounds],
                     [[round(v) for point in ring.coords for v in point] for ring in rings]])
    suburb_names = {row[0] for row in rows}
    for name in sorted(TA_RELATIONS, key=lambda n: TA_RELATIONS[n]):
        area = areas[TA_RELATIONS[name]]
        polygons = list(area.geoms) if area.geom_type == "MultiPolygon" else [area]
        rings = [poly.exterior for poly in polygons]
        rows.append([name, [round(x) for x in area.bounds],
                     [[round(v) for point in ring.coords for v in point] for ring in rings]])
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8") as file:
        file.write("// © OpenStreetMap contributors · ODbL 1.0 · generated by tools/import-wellington.py --districts-only\n")
        file.write("const WELLINGTON_DISTRICT_BOUNDARIES=[\n")
        for row in rows:
            file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + ",\n")
        file.write("];\n")
    print(f"{len(suburb_names)} 个郊区 + {len(TA_RELATIONS)} 个市 · 全域 {region.area / 1e6:.1f} km²")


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
        # Opposite carriageways and interchange loops can lie just outside the polygon.
        self.road_boundary = boundary.buffer(28)
        self.ramp_boundary = boundary.buffer(220)
        self.roads = []
        self.rail_nodes = set()
        self.buildings = {}
        # 「建筑下穿」型隧道：只有这些段的 dip 可能是孤儿沟。山岭隧道头上是山体不是
        # 建筑，绝不能进孤儿判定，否则京蔚/南峪等上千条山隧道会被抹平贴进山坡。
        self.covered_ways = set()
        self.clearances = {}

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
        rail_only = rail_only_tags(tags)
        if rail_only:
            self.rail_nodes.update(n.ref for n in way.nodes)
        if rail_only or kind not in ROAD_LANES or (tags.get("motorcar") or tags.get("motor_vehicle") or tags.get("vehicle") or tags.get("access")) in ("no", "private"):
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
        # Layer is an ordering tag. Only the type of structure is needed here.
        # A short culvert is part of the surface road in the vehicle network.
        structure = 1 if bridge and line.length >= 12 else -1 if tunnel else 0
        if tunnel and (covered(tags, "covered") or tags.get("tunnel") == "building_passage"):
            self.covered_ways.add(way.id)
        clearance = positive_number(tags.get("maxheight"), None)
        if clearance:
            self.clearances[way.id] = clearance
        default_lanes = 1 if highway.endswith("_link") or tags.get("junction") == "roundabout" else ROAD_LANES[kind]
        lanes = max(1, min(12, round(positive_number(tags.get("lanes"), default_lanes))))
        width = min(50, max(2.8, positive_number(tags.get("width"), lanes * (3.55 if kind in ("motorway", "trunk") else 3.25) + .35)))
        label = tags.get("name") or tags.get("ref") or ("Ramp" if highway.endswith("_link") else "Road")
        rank = list(ROAD_LANES).index(kind)
        clip = self.ramp_boundary if highway.endswith("_link") else self.road_boundary
        if clip.covers(line):
            parts = [line]
        elif clip.intersects(line):
            cut = clip.intersection(line)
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
            self.roads.append((way.id, label, width, structure, rank, one_way, lanes, vertices))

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
            # 无 height/levels 标签：只有 CBD 维持 4 层默认——统一 12m 默认曾把乡村谷仓、
            # 农舍全部渲染成站在牧场里的 12 米塔楼（Makara 村 33/33 座建筑 h=12）；
            # 其余地区按占地与声明类型收敛：农舍/棚屋 1 层，中型 2 层，大跨度 3 层。
            if CBD[0] <= x <= CBD[1] and CBD[2] <= z <= CBD[3]:
                height = 3.1 * 4
            else:
                floors = 1 if poly.area < 250 or tags.get("building") in LOW_BUILDINGS else 2 if poly.area < 900 else 3
                height = 3.1 * floors
        height = min(250, height)
        # Split each former 19 m cell into four so every previous winner survives.
        cell = math.floor(x / 9.5), math.floor(z / 9.5)
        if cell not in self.buildings or poly.area > self.buildings[cell][0]:
            self.buildings[cell] = (poly.area, [round(x), round(z), round(width), round(depth), round(height), round(angle, 3)])


def weld_nearby_junctions(roads):
    """Attach dangling endpoints without merging established OSM junctions."""
    # 悬空端点 → 链线焊接：支路/匝道端点悬在主干道板内（Fore St 离 Cameron 7.1m、Ngauranga
    # 服务支口在 Hutt Rd 半宽内）时两块路板互相压边。只焊 ref 计数=1 的自由端（真路口不动），
    # 把端点投影到另一条无结构路的段上：插入 (root, 投影点) 顶点并移动端点 → 同一节点+同一采样点。
    refs0 = Counter(key for *_, vertices in roads for key, _ in vertices)
    chain_cell = {}
    for ri, entry in enumerate(roads):
        if entry[3]:
            continue
        verts = entry[7]
        for vi in range(len(verts) - 1):  # 段 = (vi → vi+1)，插入位恒 vi+1
            (ax, az), (bx, bz) = verts[vi][1], verts[vi + 1][1]
            if (ax, az) == (bx, bz):
                continue
            segment = (ri, vi, ax, az, bx, bz)
            for cx in range(math.floor(min(ax, bx) / 48), math.floor(max(ax, bx) / 48) + 1):
                for cz in range(math.floor(min(az, bz) / 48), math.floor(max(az, bz) / 48) + 1):
                    chain_cell.setdefault((cx, cz), []).append(segment)
    taken = defaultdict(list)
    inserts = defaultdict(list)
    inserted = 0
    for ri, entry in enumerate(roads):
        verts = entry[7]
        if entry[3] or len(verts) < 2:
            continue
        for si in (0, -1):
            key, (x, z) = verts[si]
            if key is None or refs0[key] != 1:
                continue
            best = None
            cx, cz = math.floor(x / 48), math.floor(z / 48)
            for dx in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for rj, vi, ax, az, bx, bz in chain_cell.get((cx + dx, cz + dz), ()):
                        if rj == ri:
                            continue
                        abx, abz = bx - ax, bz - az
                        t = ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz + 1e-9)
                        t = max(0., min(1., t))
                        d = math.dist((x, z), (ax + abx * t, az + abz * t))
                        if best is None or d < best[0]:
                            best = (d, rj, vi + 1, t, ax + abx * t, az + abz * t)
            if not best or best[0] > (entry[2] + roads[best[1]][2]) / 2 + 1.5:
                continue
            _, rj, at, t, qx, qz = best
            target = roads[rj][7]
            # Preserve the target's existing node at segment ends. Do not move the
            # terminal node of a second dangling way, which may itself be snapped.
            endpoint = at - 1 if t <= 1e-6 else at if t >= 1 - 1e-6 else None
            if endpoint is not None:
                vertex = target[endpoint]
                if endpoint in (0, len(target) - 1) and refs0[vertex[0]] == 1:
                    continue
            else:
                for tx, tz, root in taken[rj, at]:
                    if math.dist((qx, qz), (tx, tz)) < 1:
                        vertex = (root, (tx, tz))
                        break
                else:
                    vertex = (key, (qx, qz))
                    taken[rj, at].append((qx, qz, key))
                    inserts[rj].append((at, t, vertex))
            verts[si] = vertex
            inserted += 1
    for rj, items in inserts.items():
        for at, _, vertex in sorted(items, key=lambda item: (item[0], item[1]), reverse=True):
            roads[rj][7].insert(at, vertex)
    return inserted


def connect_roads(roads):
    """Keep the source alignment and assign the same key only to shared nodes."""
    welded = weld_nearby_junctions(roads)
    if welded:
        print(f"吸附了 {welded} 个未连接的道路端点")
    refs = Counter(key for *_, vertices in roads for key, _ in vertices)
    junctions = {}
    rows = []
    for way, name, width, structure, rank, one_way, lanes, vertices in roads:
        points = []
        if all(math.dist(a, b) < .01 for (_, a), (_, b) in zip(vertices, vertices[1:])):
            continue
        for key, (x, z) in vertices:
            node = junctions.setdefault(key, len(junctions)+1) if key is not None and refs[key] > 1 else 0
            points.append([round(x, 1), round(z, 1), 0, node])
        rows.append([way, name, round(width, 1), structure, rank, int(one_way), lanes, points])
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Geofabrik New Zealand .osm.pbf（建议先用 osmium 裁出惠灵顿区域）")
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument("--boundary", type=Path, help="optional WGS84 GeoJSON Polygon or MultiPolygon")
    scope.add_argument("--districts-only", action="store_true", help="export suburb and city boundaries for the HUD")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--cache", type=Path, default=Path(".map-cache/wellington"),
                        help="LINZ dem/ and dsm/ tile cache")
    args = parser.parse_args()
    if args.districts_only:
        export_districts(args.source, args.output or Path("src/data/wellington-districts.js"))
        return
    args.output = args.output or Path("src/data/wellington.js")
    boundary = boundaries(args.source, args.boundary)
    extract = Extract(boundary)
    extract.apply_file(str(args.source), locations=True, idx="flex_mem")
    # covered/building_passage 下穿段若无任何导入结构真正盖在路面上方（建筑盒的旋转矩形
    # 包含路面采样点，或有桥从上方跨过），dip 就是孤儿沟：Jervois Quay 两段 covered=yes
    # 从建筑底下穿过，但最近的棚屋盒中心在 14.7m 外、长边也不覆盖路面，挖 1.9m 只产出沟壁
    # 与草包。落回平地。山岭隧道（无 covered）不参与——它们头上是山体，压平等于把隧道抹进山。
    buildings = [v[1] for v in extract.buildings.values()]
    building_cells = {}
    for box in buildings:
        building_cells.setdefault((math.floor(box[0] / 19), math.floor(box[1] / 19)), []).append(box)

    def building_above(entry, margin=2.0):
        verts = [p for _, p in entry[7]]
        for (x0, z0), (x1, z1) in zip(verts, verts[1:]):
            span = math.hypot(x1 - x0, z1 - z0)
            steps = max(1, int(span // 4))
            for j in range(steps + 1):
                f = j / steps
                x, z = x0 + (x1 - x0) * f, z0 + (z1 - z0) * f
                for gx in range(math.floor((x - margin) / 19), math.floor((x + margin) / 19) + 1):
                    for gz in range(math.floor((z - margin) / 19), math.floor((z + margin) / 19) + 1):
                        for box in building_cells.get((gx, gz), ()):
                            dx, dz = x - box[0], z - box[1]
                            cos, sin = math.cos(box[5]), math.sin(box[5])
                            if (abs(dx * cos + dz * sin) <= box[2] / 2 + margin
                                    and abs(-dx * sin + dz * cos) <= box[3] / 2 + margin):
                                return True
        return False

    extract.roads = [list(entry) for entry in extract.roads]
    for entry in extract.roads:
        if entry[3] >= 0 or entry[0] not in extract.covered_ways or len(entry[7]) < 2:
            continue
        keep = building_above(entry)
        if not keep:
            mx = sum(p[1][0] for p in entry[7]) / len(entry[7])
            mz = sum(p[1][1] for p in entry[7]) / len(entry[7])
            for other in extract.roads:
                if other[3] > 0 and any(
                        math.dist((mx, mz), p) < (entry[2] + other[2]) / 2 + 4
                        for _, p in other[7]):
                    keep = True
                    break
        if not keep:
            entry[3] = 0
    extract.roads, rail_dropped = drop_rail_road_feeders(
        extract.roads, extract.rail_nodes, list(ROAD_LANES).index("service"))
    if rail_dropped:
        print(f"剔除铁路支路/孤岛引桥 {len(rail_dropped)} 段：{rail_dropped[:5]}")
    rows = connect_roads(extract.roads)
    if not rows:
        parser.error("选定区域没有可驾驶道路")
    # 并行同等级车道分离：OSM 双向车道中线间距常小于半宽和（城市高速 8.3m vs 9.2m），
    # 重叠带 + 两幅路真实高差渲染成可行驶的假中隔带。先推开再拟合，DEM 采样跟随修正中线。
    # 见 tools/carriageways.py（与全国管线同一规则；城市导入器只服务惠灵顿，无需门控）。
    from carriageways import separate
    items = []
    for row in rows:
        if row[3] or row[2] < 5.5 or row[4] > 4:
            continue  # 只分离地面主干双幅；桥/隧道/小路不碰
        items.append({"id": row[0], "width": row[2], "rank": row[4], "ground": True,
                      "verts": [[p[0], p[1], p[3] or None] for p in row[7]]})
    moved = separate(items)
    if moved:
        by_id = {item["id"]: item for item in items}
        for row in rows:
            item = by_id.get(row[0])
            if item is None:
                continue
            for i, v in enumerate(item["verts"]):
                row[7][i][0], row[7][i][1] = v[0], v[1]
            print(f"  车道分离 {row[0]} {row[1]}")
    from wellington_road_profiles import fit_road_heights
    fit_road_heights(rows, extract.clearances, args.cache, (EAST, NORTH))
    # Spatial ordering keeps neighboring ways in the same streaming chunks.
    rows.sort(key=lambda row: (math.floor(row[-1][0][0]/200), math.floor(row[-1][0][1]/200), row[0]))
    names = list(dict.fromkeys(row[1] for row in rows))
    name_ids = {name: index for index, name in enumerate(names)}
    for row in rows:
        row[1] = name_ids[row[1]]
        row[-1] = [value for p in row[-1] for value in p]
    playable = boundary.buffer(225).simplify(3, preserve_topology=True)
    polygons = [playable] if playable.geom_type == "Polygon" else list(playable.geoms)
    limits = [[[round(x), round(z)] for x, z in polygon.exterior.coords] for polygon in polygons]
    data = {"source": args.source.name, "roadElevation": "datum", "verticalDatum": "NZVD2016",
            "limits": limits, "bounds": [round(x) for x in boundary.bounds],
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

    # The browser parses road/building records only when entering the Wellington stage.
    # Concatenation keeps lines short and avoids external requests for file:// launches.
    payload = base64.b64encode(gzip.compress(encode(data).encode("utf-8"), mtime=0)).decode("ascii")
    with args.output.open("w", encoding="utf-8") as output:
        output.write("// © OpenStreetMap contributors · ODbL 1.0 · generated by tools/import-wellington.py\n")
        output.write("// Road heights derived from LINZ Wellington LiDAR DEM and DSM, © Toitū Te Whenua · CC BY 4.0\n")
        output.write(f"const WELLINGTON_BOUNDS={encode(data['bounds'])};\n")
        output.write("const WELLINGTON_PREVIEW=[\n" + ",\n".join(map(encode, preview)) + "\n];\n")
        output.write("const WELLINGTON_MAP_GZIP=null;\n")
        Path(output.name).with_suffix(".gz").write_bytes(base64.b64decode(payload))
    print(f"{data['area']} km² · {len(rows):,} road sections · {len(data['buildings']):,} block buildings")


if __name__ == "__main__":
    main()
