"""Build Japan nationwide trunk map and per-prefecture detail packs from Geofabrik .osm.pbf extracts.

泛化自 tools/import-tokyo.py（東京単城管线 → 全国管线）：
  * 全国统一方位等距投影 aeqd（tools/japan-prefectures.json projection，球形 R=6378137，与
    511-bigmap 卫星影像的闭式正逆算精确同帧），替换东京的 UTM 54N 单带（九州/冲绳 3~4% 拉伸不可取）。
  * --pref <id>：県全细节包。边界=该県 admin_level=4 关系按注册表窗口 polygonize（近岛 ≥10km² 保留，
    対馬/奄美/宮古—八重山等远岛按窗口排除）。**跨県道路整条收录不裁线**——窗口框只决定「这条 way
    是否随本包」。运行时按 OSM way id 去重，路口用包内节点编号和位置共同校验。
    建筑仍严格按県界收录（独立方块无焊接语义，整条外溢只会白白重复）。
  * --trunk：全国干线底图分域产出（rank≤2 干线 + 県界多边形 + place=city 标签），由
    tools/japan-merge-trunk.py 跨域合并去重成 maps/jp-trunk.gz（ Geofabrik 域界=県界，跨域 way 在相邻
    域包里整条重复出现，way id 去重即得全国无裁剪干线）。
区划取 admin_level=7 市区町村（東京 53 区市町村同法），建筑、桥隧、车道宽估算、solved grade、
10m 细分与共享节点焊接逻辑全部与东京同源。
用法：.map-cache/venv/bin/python tools/import-japan.py .map-cache/japan/kansai-latest.osm.pbf --pref osaka
      .map-cache/venv/bin/python tools/import-japan.py .map-cache/japan/kanto-latest.osm.pbf --trunk
"""
import argparse
import gzip
import json
import math
import sys
import time
from collections import Counter, defaultdict
from heapq import heapify, heappop, heappush
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pack_codec  # noqa: E402  RCPK 二进制容器（与 061-japan.js nationDecodePack 对齐）
from rail_road_filter import drop_rail_road_feeders, rail_only_tags  # noqa: E402
REGISTRY = None
PROJ_STR = PROJECT = INVERSE = None
EAST = NORTH = 0.0
PREFS = {}
MIN_RING_KM2 = 10
TRUNK_RANKS = {0, 1, 2}


def configure(registry_path):
    """按注册表装载全国投影与行政参数（国家无关的全国管线：日本=默认，新西兰=nz-regions.json）。"""
    global REGISTRY, PROJ_STR, PROJECT, INVERSE, EAST, NORTH, PREFS, MIN_RING_KM2, TRUNK_RANKS
    REGISTRY = json.loads(Path(registry_path).read_text(encoding="utf-8"))
    PROJ_STR = REGISTRY["projection"]["proj"]
    PROJECT = Transformer.from_crs(4326, PROJ_STR, always_xy=True)
    INVERSE = Transformer.from_crs(PROJ_STR, 4326, always_xy=True)
    EAST, NORTH = PROJECT.transform(*REGISTRY["projection"]["origin"])
    PREFS = {p["name"]: p for p in REGISTRY["prefectures"]}
    MIN_RING_KM2 = REGISTRY["prefectureMinAreaKm2"]
    TRUNK_RANKS = set(REGISTRY["trunk"]["ranks"])
    return REGISTRY


configure(ROOT / "tools" / "japan-prefectures.json")  # 默认日本；main() 里按 --registry 重设

GRADE = 0.085
BRIDGE_RISE = 6.5
# 桥包络传播的衰减率取 max(GRADE, h0/BRIDGE_RUN_CAP)：高桥的下降在 40m 内落地，
# 不再沿图论把整条相邻走廊抬成悬空假高架（Ngauranga 的 Hutt Rd 曾被抬 5.7m）。惠灵顿同源
BRIDGE_RUN_CAP = 40
TUNNEL_DEPTH = 5.5
TUNNEL_PORTAL_GRADE = 0.12
WINDOW_PAD = 150  # 窗口框外扩（米）：共享边界节点上的 way 也整条随包
# 県包目标 24MB：后续 japan-terrain.py 并入 180m 地形格还会涨 0.2~0.7MB，留足部署 25MB 单文件线
PACK_LIMIT = 24 * 1024 * 1024
# 三城统一规则（与 import-wellington/import-tokyo 并行会话同口径）在全国管线的落法：
# 中心市街（CBD）= 県厅 origin 7km 圈（与 spawn_window/dense 框同源，東京版是山手线内侧框）
CBD_RADIUS = 7000
LOW_BUILDINGS = {"house", "bungalow", "detached", "semidetached_house", "terrace", "hut",
                 "cabin", "garage", "shed", "carport", "roof", "static_caravan", "greenhouse",
                 "farm_auxiliary", "barn", "silo", "sty", "byre", "cowshed", "kiosk"}

ROAD_LANES = {
    "motorway": 4, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2,
    "unclassified": 2, "residential": 2, "living_street": 1, "service": 1,
}

# 地标选择器：分数优先，同分比高度/占地。节点地标给默认体量，面地标量脚印。
POI_KINDS = (
    ("historic", "castle", 100, 25),
    ("man_made", "tower", 90, 60),
    ("leisure", "stadium", 80, 35),
    ("railway", "station", 70, 18),
    ("tourism", "attraction", 60, 15),
    ("building", "cathedral", 55, 30),
    ("building", "temple", 50, 20),
    ("historic", "ruins", 35, 12),
)

# —— SKPV 着色层调色板（OSM 标签 → 面色板 id；色值与全国世界地表色系同族，渲染端直接取 c）——
PAL_WATER, PAL_FOREST, PAL_FARM, PAL_ORCHARD, PAL_GRASS, PAL_SAND, PAL_ROCK, PAL_WETLAND = range(8)
PAL_PARK, PAL_GOLF, PAL_PITCH, PAL_INDUSTRIAL, PAL_COMMERCE, PAL_RESIDENTIAL, PAL_CEMETERY, PAL_EDU = range(8, 16)
PAL_PARKING, PAL_SCRUB = 16, 17
SKIN_PALETTE = [
    {"c": "#4c7f9e", "k": "water"},   # 0 水域（湖/池/河面/水库）
    {"c": "#5e7d4c", "k": "face"},    # 1 森林
    {"c": "#b5a56a", "k": "face"},    # 2 农田
    {"c": "#8fa050", "k": "face"},    # 3 果园/茶园
    {"c": "#94a860", "k": "face"},    # 4 草地/牧草
    {"c": "#d8c9a0", "k": "face"},    # 5 沙滩/沙地
    {"c": "#8a8474", "k": "face"},    # 6 岩石/裸地
    {"c": "#7d8f6a", "k": "face"},    # 7 湿地
    {"c": "#7fa060", "k": "face"},    # 8 公园/庭园
    {"c": "#90a860", "k": "face"},    # 9 高尔夫
    {"c": "#7f9a7a", "k": "face"},    # 10 球场/跑道
    {"c": "#9a9a94", "k": "face"},    # 11 工业/采石
    {"c": "#a8a49a", "k": "face"},    # 12 商业
    {"c": "#a8a08a", "k": "face"},    # 13 住宅地
    {"c": "#6a7d5a", "k": "face"},    # 14 墓地
    {"c": "#98a08a", "k": "face"},    # 15 学校/医院
    {"c": "#8a8a86", "k": "face"},    # 16 驻车场
    {"c": "#7a8f5e", "k": "face"},    # 17 灌木
]
WATERWAY_KINDS = ("river", "stream", "canal", "ditch", "drain")
WATERWAY_WIDTH = {"river": 25, "stream": 6, "canal": 14, "ditch": 3, "drain": 3}
RAIL_KINDS = ("rail", "narrow_gauge", "tram", "light_rail", "subway", "monorail", "funicular")


def skin_face_id(tags):
    """OSM 面要素标签 → 调色板 id（SKPV faces[0]）；None=不收。优先具体后泛化。"""
    n = tags.get("natural")
    if n in ("water", "pond", "lake", "reservoir", "basin", "riverbank", "bay"):
        return PAL_WATER if surface_water(tags) else None
    if n == "wood":
        return PAL_FOREST
    if n == "scrub":
        return PAL_SCRUB
    if n in ("grassland", "heath"):
        return PAL_GRASS
    if n == "wetland":
        return PAL_WETLAND
    if n in ("sand", "beach"):
        return PAL_SAND
    if n in ("scree", "bare_rock", "rock"):
        return PAL_ROCK
    lu = tags.get("landuse")
    if lu == "forest":
        return PAL_FOREST
    if lu == "farmland":
        return PAL_FARM
    if lu in ("orchard", "vineyard", "plant_nursery", "greenhouse_horticulture", "allotments"):
        return PAL_ORCHARD
    if lu in ("grass", "meadow", "village_green"):
        return PAL_GRASS
    if lu in ("basin", "reservoir"):
        return PAL_WATER
    if lu in ("industrial", "quarry", "landfill"):
        return PAL_INDUSTRIAL
    if lu == "commercial":
        return PAL_COMMERCE
    if lu == "residential":
        return PAL_RESIDENTIAL
    if lu == "cemetery":
        return PAL_CEMETERY
    if lu in ("education", "school", "institution"):
        return PAL_EDU
    lei = tags.get("leisure")
    if lei in ("park", "garden", "playground", "common", "nature_reserve"):
        return PAL_PARK
    if lei == "golf_course":
        return PAL_GOLF
    if lei in ("pitch", "track", "sports_centre", "stadium"):
        return PAL_PITCH
    am = tags.get("amenity")
    if am == "parking":
        return PAL_PARKING
    if am in ("school", "university", "college", "kindergarten", "hospital"):
        return PAL_EDU
    return None


def project(lon, lat):
    east, north = PROJECT.transform(lon, lat)
    return east - EAST, NORTH - north


def inverse(x, z):
    # 世界坐标 z 南向 = -(northing)：先翻回 proj 北向再逆投影
    return INVERSE.transform(x + EAST, NORTH - z)


def world_points(nodes):
    return [project(n.lon, n.lat) for n in nodes]


def win_boxes(pref):
    lon0, lat0, lon1, lat1 = pref["win"]
    corners = [project(lon, lat) for lon in (lon0, lon1) for lat in (lat0, lat1)]
    xs, zs = [p[0] for p in corners], [p[1] for p in corners]
    return (lon0, lat0, lon1, lat1), box(min(xs) - WINDOW_PAD, min(zs) - WINDOW_PAD,
                                         max(xs) + WINDOW_PAD, max(zs) + WINDOW_PAD)


def positive_number(value, fallback):
    try:
        result = float(value.split(";")[0].removesuffix(" m"))
        return result if math.isfinite(result) and result > 0 else fallback
    except (AttributeError, ValueError):
        return fallback


def covered(tags, key):
    return tags.get(key) not in (None, "no", "false", "0")


def surface_water(tags):
    # A negative layer alone may simply mean a stream below an open bridge.
    return not (covered(tags, "tunnel") or covered(tags, "covered")
                or tags.get("location") in ("underground", "underwater")
                or tags.get("man_made") == "pipeline")


class AdminRelations(osmium.SimpleHandler):
    """pass A（无 locations，快）：收集 admin_level=4 指定県 + 全部 admin_level=7 关系的成员表。

    另收 SKPV 着色层的面要素 multipolygon 关系（landuse/natural/leisure/amenity）——
    农田/森林常是 relation 而非闭合 way，成员线在 pass B 取几何，装配段 polygonize 成面。"""

    def __init__(self, pref_names):
        super().__init__()
        self.pref_rels = {}      # name -> members（同名取成员最多的一份）
        self.district_rels = {}  # rid -> (name, members)
        self.skin_rels = {}      # rid -> (palette, members)  面要素 multipolygon
        self.names = pref_names

    def relation(self, relation):
        tags = relation.tags
        pid = skin_face_id(tags)
        if pid is not None and tags.get("type") == "multipolygon":
            members = [(m.ref, m.role) for m in relation.members if m.type == "w"]
            if members:
                self.skin_rels[relation.id] = (pid, members)
        if tags.get("boundary") != "administrative":
            return
        members = [(m.ref, m.role) for m in relation.members if m.type == "w"]
        if not members:
            return
        level = tags.get("admin_level")
        name = tags.get("name") or tags.get("name:zh")
        if not name:
            return
        if level == "4" and name in self.names:
            if name not in self.pref_rels or len(members) > len(self.pref_rels[name]):
                self.pref_rels[name] = members
        elif level == REGISTRY["districtLevel"]:
            self.district_rels[relation.id] = (name, members)


class JapanExtract(osmium.SimpleHandler):
    """pass B（locations）一次扫完：道路/建筑/地标面/边界线/聚落与地标节点。

    trunk 模式只收 rank≤2 干线并记录県界线，不收建筑与地标；pref 模式收全部车行路（整条 way 不裁线）。
    """

    def __init__(self, mode, boundary_ways, win_ll, win_box, boundary=None, origin=None,
                 skin_way_refs=None, building_full=False):
        super().__init__()
        self.mode = mode
        self.boundary_ways = boundary_ways
        self.win_ll = win_ll
        self.win_box = win_box
        self.boundary = boundary
        self.origin = origin or (0.0, 0.0)  # 県厅 origin（世界米坐标），CBD 判定用
        self.skin_way_refs = skin_way_refs or set()  # SKPV multipolygon 关系成员线（pass A 收集）
        self.building_full = building_full           # 全量模式：建筑不做 19m 格去重
        self.roads = []
        self.alignments = {}
        if REGISTRY.get("filePrefix") == "nz" and mode == "pref":
            from nz_alignments import read_alignments
            self.alignments = read_alignments()
        self.rail_nodes = set()
        self.buildings = {}
        self.buildings_all = []                      # 全量模式建筑（无格去重）
        self.skin_face_ways = []                     # (palette, points) 闭合面要素
        self.skin_rel_lines = {}                     # way_id -> points（面要素关系成员线）
        self.skin_lines = []                         # (type, width_dm, points) 水系/铁路
        self.stations = []                           # [name, x, z] 火车站
        self.lines = {}
        self.pois = []
        self.places = []

    def way(self, way):
        tags = way.tags
        if way.id in self.boundary_ways and len(way.nodes) >= 2 and all(n.location.valid() for n in way.nodes):
            self.lines[way.id] = LineString(world_points(way.nodes))
        closed = way.is_closed()
        if self.mode == "pref":
            self.collect_skin(way, tags, closed)
        building = closed and tags.get("building") not in (None, "no") and self.mode == "pref"
        kind = tags.get("highway", "").removesuffix("_link")
        rail_only = rail_only_tags(tags)
        if rail_only:
            self.collect_rail_nodes(way)
        if self.mode == "trunk":
            wanted_road = kind in ROAD_LANES and list(ROAD_LANES).index(kind) in TRUNK_RANKS
        else:
            wanted_road = kind in ROAD_LANES
        wanted_road = wanted_road and not rail_only
        poi_way = (closed and self.mode == "pref" and tags.get("name")
                   and (building or tags.get("leisure") or tags.get("amenity")
                        or tags.get("historic") or tags.get("man_made") or tags.get("railway") == "station"))
        if not building and not wanted_road and not poi_way:
            return
        if len(way.nodes) < 2 or not all(n.location.valid() for n in way.nodes):
            return
        points = world_points(way.nodes)
        x0, z0, x1, z1 = self.win_box.bounds
        if all(x < x0 for x, _ in points) or all(x > x1 for x, _ in points):
            return
        if all(z < z0 for _, z in points) or all(z > z1 for _, z in points):
            return
        if poi_way:
            self.add_poi_way(points, tags)
        if building:
            self.add_building(points, tags)
        if not wanted_road:
            return
        if (tags.get("motor_vehicle") or tags.get("vehicle") or tags.get("access")) in ("no", "private"):
            return
        if any(tags.get(key) for key in ("construction", "proposed")) or tags.get("service") in ("driveway", "parking_aisle", "drive-through", "emergency_access"):
            return
        if kind == "service" and self.origin is not None:
            # 巷道/园区路只在中心市街 7km 圈内收：千葉实测 rank8 占 219k 段（~30% 包体）
            # 却基本是乡间车道，游戏价值≈0；圈外丢弃（首都高匝道等是 motorway_link 不受影响）
            if not any((px - self.origin[0]) ** 2 + (pz - self.origin[1]) ** 2 < CBD_RADIUS * CBD_RADIUS
                       for px, pz in points):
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
            # OSM layer 是排序不是实测高程。桥高按跨度定（三城统一规则）：<12m 涵洞直接铺装过溪，
            # 长跨度封顶 BRIDGE_RISE；首都高等 ≥55m 真高架封顶不变
            rise = 0 if line.length < 12 else min(BRIDGE_RISE, max(1.8, line.length * 0.12))
            height = rise * max(1, min(3, layer))
        elif tunnel:
            height = -TUNNEL_DEPTH * max(1, min(2, -layer))
        else:
            height = 0
        default_lanes = 1 if tags.get("highway", "").endswith("_link") else ROAD_LANES[kind]
        lanes = max(1, min(12, round(positive_number(tags.get("lanes"), default_lanes))))
        width = min(50, max(2.8, positive_number(tags.get("width"), lanes * (3.55 if kind in ("motorway", "trunk") else 3.25) + .35)))
        label = tags.get("name") or tags.get("name:zh") or tags.get("ref") or ("匝道" if tags.get("highway", "").endswith("_link") else "道路")
        rank = list(ROAD_LANES).index(kind)
        if direction == "-1":
            points = points[::-1]
            node_ids = node_ids[::-1]
        if way.id in self.alignments and (bridge or tunnel or layer or covered(tags, "covered") or
                                          way.version != self.alignments[way.id]["osmVersion"]):
            print(f"NZ alignment needs review: {way.id}")
            del self.alignments[way.id]
        self.roads.append((way.id, label, width, height, rank, one_way, lanes, list(zip(node_ids, points))))

    def collect_rail_nodes(self, way):
        if len(way.nodes) < 2 or not all(n.location.valid() for n in way.nodes):
            return
        points = world_points(way.nodes)
        x0, z0, x1, z1 = self.win_box.bounds
        xs, zs = zip(*points)
        if max(xs) < x0 or min(xs) > x1 or max(zs) < z0 or min(zs) > z1:
            return
        self.rail_nodes.update(n.ref for n in way.nodes)

    def add_building(self, points, tags):
        if self.building_full:
            self.add_building_full(points, tags)
            return
        poly = Polygon(points)
        if poly.is_empty or poly.area < 45:
            return
        # 県界过滤在装配后统一做（扫描时边界还没装配出来），口径与东京一致：外接矩形中心
        rect = poly.minimum_rotated_rectangle
        if rect.geom_type != "Polygon":
            return
        a, b, c, *_ = rect.exterior.coords
        width, depth = math.dist(a, b), math.dist(b, c)
        if min(width, depth) < 3:
            return
        angle = math.atan2(a[1] - b[1], b[0] - a[0])
        x, z = rect.centroid.coords[0]
        height = positive_number(tags.get("height"), 0) or 3.1 * positive_number(tags.get("building:levels"), 0)
        if not height:
            # 无 height/levels 标签：只有中心市街维持 4 层默认；其余按占地与声明类型收敛——
            # 町屋小屋 1 层（3.1m）、中型 2 层、大跨度 3 层（三城统一规则）
            ox, oz = self.origin
            if (x - ox) ** 2 + (z - oz) ** 2 < CBD_RADIUS * CBD_RADIUS:
                height = 3.1 * 4
            else:
                floors = 1 if poly.area < 250 or tags.get("building") in LOW_BUILDINGS else 2 if poly.area < 900 else 3
                height = 3.1 * floors
        height = min(250, height)
        cell = math.floor(x / 19), math.floor(z / 19)
        if cell not in self.buildings or poly.area > self.buildings[cell][0]:
            self.buildings[cell] = (poly.area, [round(x), round(z), round(width), round(depth), round(height), round(angle, 3)])

    def add_building_full(self, points, tags):
        """全量模式：建筑不做 19m 格「每格留最大」去重（岡山试点 etc.），逐栋收集。"""
        poly = Polygon(points)
        if poly.is_empty or poly.area < 45:
            return
        rect = poly.minimum_rotated_rectangle
        if rect.geom_type != "Polygon":
            return
        a, b, c, *_ = rect.exterior.coords
        width, depth = math.dist(a, b), math.dist(b, c)
        if min(width, depth) < 3:
            return
        angle = math.atan2(a[1] - b[1], b[0] - a[0])
        x, z = rect.centroid.coords[0]
        height = positive_number(tags.get("height"), 0) or 3.1 * positive_number(tags.get("building:levels"), 0)
        if not height:
            ox, oz = self.origin
            if (x - ox) ** 2 + (z - oz) ** 2 < CBD_RADIUS * CBD_RADIUS:
                height = 3.1 * 4
            else:
                floors = 1 if poly.area < 250 or tags.get("building") in LOW_BUILDINGS else 2 if poly.area < 900 else 3
                height = 3.1 * floors
        self.buildings_all.append([round(x), round(z), round(width), round(depth), round(min(250, height)), round(angle, 3)])

    def collect_skin(self, way, tags, closed):
        """SKPV 着色层：闭合面要素（landuse/natural/leisure/amenity）+ multipolygon 成员线 +
        水系/铁路线。与道路/建筑同一遍扫描顺带收，窗口外早退与主流程同口径。"""
        pid = skin_face_id(tags) if closed else None
        member = way.id in self.skin_way_refs
        water = tags.get("waterway") if surface_water(tags) else None
        rail = tags.get("railway")
        if pid is None and not member and water not in WATERWAY_KINDS and rail not in RAIL_KINDS:
            return
        if len(way.nodes) < 2 or not all(n.location.valid() for n in way.nodes):
            return
        points = world_points(way.nodes)
        x0, z0, x1, z1 = self.win_box.bounds
        if all(x < x0 for x, _ in points) or all(x > x1 for x, _ in points):
            return
        if all(z < z0 for _, z in points) or all(z > z1 for _, z in points):
            return
        if pid is not None:
            self.skin_face_ways.append((pid, points))
        if member:
            self.skin_rel_lines[way.id] = points
        if water in WATERWAY_KINDS:
            width = positive_number(tags.get("width"), WATERWAY_WIDTH.get(water, 5))
            self.skin_lines.append((0, max(2, min(120, round(width * 2))), points))
        elif rail in RAIL_KINDS:
            self.skin_lines.append((1, 8, points))

    def add_poi_way(self, points, tags):
        scored = self.poi_score(tags)
        if not scored:
            return
        score, name, height, kind = scored
        poly = Polygon(points)
        if poly.is_empty or poly.area < 400 or not self.win_box.covers(poly.representative_point()):
            return
        rect = poly.minimum_rotated_rectangle
        if rect.geom_type != "Polygon":
            return
        (ax, az), (bx, bz), (cx, cz), *_ = rect.exterior.coords
        w, d = math.dist((ax, az), (bx, bz)), math.dist((bx, bz), (cx, cz))
        if min(w, d) < 6:
            return
        x, z = poly.representative_point().coords[0]
        self.pois.append((score, height, poly.area, name,
                          [round(x), round(z), round(w / 2), round(d / 2), round(height),
                           round(math.atan2(az - bz, bx - ax), 3), kind]))

    def poi_score(self, tags):
        name = tags.get("name") or tags.get("name:zh")
        if not name:
            return None
        for key, value, score, fallback in POI_KINDS:
            if tags.get(key) == value:
                return score, name, positive_number(tags.get("height"), fallback), value
        if positive_number(tags.get("height"), 0) >= 60:
            return 40, name, positive_number(tags.get("height"), 60), "high"
        return None

    def node(self, node):
        tags = node.tags
        if not node.location.valid():
            return
        lon, lat = node.location.lon, node.location.lat
        lon0, lat0, lon1, lat1 = self.win_ll
        if not (lon0 <= lon <= lon1 and lat0 <= lat <= lat1):
            return
        if tags.get("place") in ("city", "town"):
            name = tags.get("name") or tags.get("name:zh")
            if name:
                self.places.append([name, *project(lon, lat),
                                    positive_number(tags.get("population"), 0),
                                    2 if tags["place"] == "city" else 1])
            return
        if self.mode == "trunk":
            return
        if tags.get("railway") == "station":
            name = tags.get("name") or tags.get("name:zh")
            if name:
                self.stations.append([name, *project(lon, lat)])
        scored = self.poi_score(tags)
        if scored:
            score, name, height, kind = scored
            x, z = project(lon, lat)
            self.pois.append((score, height, 0, name,
                              [round(x), round(z), 14, 14, round(height), 0.0, kind]))


def assemble_boundary(rel_members, lines, win_ll, area_band, label, origin=None):
    """窗口内 ring（≥MIN_RING_KM2）并集成県界：近岛保留、远岛排除、面积校验带兜底。"""
    ids = {ref for ref, _ in rel_members if ref in lines}
    lon0, lat0, lon1, lat1 = win_ll
    org = Point(*project(*origin)) if origin else None

    def in_window(geom):
        # 世界坐标 y 轴=南向（z 语义），shapely 里就是 .y
        lon, lat = inverse(*geom.representative_point().coords[0])
        if lon0 <= lon <= lon1 and lat0 <= lat <= lat1 and geom.area >= MIN_RING_KM2 * 1e6:
            return True
        # 环代表点出窗 ≠ 无关：長崎主环（県土+五島海域 21840 km²）代表点 129.21E 落窗西缘外，
        # 但环本身覆盖県土——県厅 origin 落环内才算数，顺带天然排除対馬/壱岐/五島等远岛环
        return org is not None and geom.contains(org) and geom.area >= MIN_RING_KM2 * 1e6

    keep = [ring for ring in polygonize(lines[i] for i in ids) if in_window(ring)]
    if not keep:
        # 海上行政边界常有断口（岡山 7.2km 海峡段没画到头、福岡 797m 断段——端点各剩一对没配上）：
        # 未配对端点按最近邻直线桥接（≤30km，桥接段全在海面）后重试 polygonize——
        # 对 HUD 県名/大地图描画/limits 并集都在容差内，面积校验带继续兜装配事故
        ends = []
        for i in ids:
            g = lines[i]
            ends += [g.coords[0], g.coords[-1]]
        loose = [pt for pt, n in Counter(ends).items() if n == 1]
        bridges, used = [], [False] * len(loose)
        for i, a in enumerate(loose):
            if used[i]:
                continue
            best_j, best_d = None, 30000 ** 2
            for j, b in enumerate(loose):
                if j == i or used[j]:
                    continue
                d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
                if d < best_d:
                    best_d, best_j = d, j
            if best_j is not None:
                used[i] = used[best_j] = True
                bridges.append(LineString([a, loose[best_j]]))
        if bridges:
            keep = [ring for ring in polygonize([lines[i] for i in ids] + bridges) if in_window(ring)]
    if not keep:
        raise ValueError(f"{label} 边界在窗口内未形成环")
    boundary = unary_union(keep)
    # OSM 县界含领海水域（神奈川 4093 = 陆地 2578 + 湾域 1515），校验带按公称面积放宽到
    # [0.7×, 2.4×] 只兜装配性灾难；领海占比大的県（日本海侧/南西诸岛）在注册表 areaKm2 第三位
    # 回填 OSM 界实测面积，封顶改用它（×1.05 余量）
    lo = area_band[0] * 1e6 * 0.7
    hi = (area_band[2] if len(area_band) > 2 else area_band[1] * 2.4) * 1e6 * 1.05
    if not lo <= boundary.area <= hi:
        raise ValueError(f"{label} 边界面积 {boundary.area/1e6:.0f} km² 超出校验带 "
                         f"{area_band[0]*0.7:.0f}–{area_band[1]*2.4:.0f}（OSM 界含领海属正常，超带才是装配事故）")
    return boundary, keep


def connect_roads(roads):
    """Subdivide and weld only shared OSM nodes. Solve signed design grades on the resulting graph.（东京同源）"""
    refs = Counter(key for *_, vertices in roads for key, _ in vertices)
    nodes, adj, upper, lower, shaped = {}, [], {}, {}, []
    seed_way = {}
    tunnel_edges, surface_junctions = defaultdict(list), set()
    # 惠灵顿走 LiDAR 真值地形（wellington-region-terrain），运行时路面=地形+包内偏移——
    # 地面路任何合成偏移都会直接变成悬空。桥的升高度因此只许留在结构物（含桥标匝道）上，
    # 不再沿图论穿过路口摊给侧面岔路：Tinakori 路口曾因此整体抬 5m 假平台。日本包仍按
    # 旧口径（地面=全国粗格，偏移即真实地面补偿），等日本侧有了同源真值地形再切换。
    ground_wins = REGISTRY.get("filePrefix") == "nz"
    height_of = {entry[0]: entry[3] for entry in roads}
    if ground_wins:
        # 并行同等级车道分离：OSM 双向车道中线间距常小于半宽和（惠灵顿城市高速
        # 8.3m vs 9.2m），路缘重叠 + 真实高差渲染成可行驶的假中隔带。见 tools/carriageways.py。
        from carriageways import separate
        items = []
        for way, name, width, height, rank, one_way, lanes, vertices in roads:
            if height or width < 5.5 or rank > 4:
                continue  # 只分离地面主干双幅；桥/隧道/小路不碰
            items.append({"id": way, "width": width, "rank": rank, "ground": True,
                          "verts": [[x, z, key] for key, (x, z) in vertices]})
        moved = separate(items)
        for item in items:
            if item["id"] not in moved:
                continue
            for entry in roads:
                if entry[0] == item["id"]:
                    for i, (key, (x, z)) in enumerate(entry[7]):
                        v = item["verts"][i]
                        entry[7][i] = (key, (v[0], v[1]))
                    break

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
                adj[previous].append((index, step_length, way))
                adj[index].append((previous, step_length, way))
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
                if abs(height) >= seeds.get(index, 0):
                    seeds[index] = abs(height)
                    if height > 0:
                        seed_way[index] = way
        else:
            surface_junctions.update(index for _, _, index, key in shape_points if key is not None and refs[key] > 1)
        shaped.append((way, name, width, height, rank, oneway, lanes, shape_points))

    # 立体交叉门控（惠灵顿同源）：桥的升高度不传入「从桥下穿越」的路——交会在远离公共节点处
    # （>6m）即视为跨越；只在公共节点相接（引道）或平行就近时才传播，否则从桥下穿过的路
    # 被抬成假高架、上下层贴脸。
    shared_nodes = defaultdict(set)
    for way, name, width, height, rank, oneway, lanes, vertices in roads:
        for key, (x, z) in vertices:
            if key is not None and refs[key] > 1:
                shared_nodes[way].add((x, z))
    # 惰性相交检查（首都圏 158k 路全量 LineString 会吃 ~500MB）：桥线常驻，目标路按 bbox
    # 网格粗筛、命中才临时构线精确求交。
    way_cell = {}
    way_bb = {}
    bridges = []
    for way, name, width, height, rank, oneway, lanes, vertices in roads:
        pts = [(x, z) for key, (x, z) in vertices]
        if len(pts) < 2:
            continue
        if height > 0:
            bridges.append((way, LineString(pts)))
        x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
        z0, z1 = min(p[1] for p in pts), max(p[1] for p in pts)
        way_bb[way] = (x0, x1, z0, z1)
        for cx in range(math.floor(x0 / 256), math.floor(x1 / 256) + 1):
            for cz in range(math.floor(z0 / 256), math.floor(z1 / 256) + 1):
                way_cell.setdefault((cx, cz), []).append(way)
    del name, width, height, rank, oneway, lanes, vertices, pts
    way_entries = defaultdict(list)
    for entry in roads:
        way_entries[entry[0]].append(entry)
    cross_pairs = set()
    for way, line in bridges:
        # 分段收集候选：整桥 bbox 跨数千格会把整条走廊的路都收进 near（山口 85min / 香川 30min 实证）。
        # 按 256m 段取格邻域 + 段 bbox 与候选 bbox 粗筛——真实交点必落在某段上，候选集不漏、
        # 从「桥长×走廊密度」压成「段数×本地密度」
        coords = list(line.coords)
        checked = set()
        for i in range(1, len(coords)):
            ax, az = coords[i - 1][0], coords[i - 1][1]
            bx, bz = coords[i][0], coords[i][1]
            sx0, sx1 = (ax, bx) if ax < bx else (bx, ax)
            sz0, sz1 = (az, bz) if az < bz else (bz, az)
            for cx in range(math.floor(sx0 / 256), math.floor(sx1 / 256) + 1):
                for cz in range(math.floor(sz0 / 256), math.floor(sz1 / 256) + 1):
                    for way2 in way_cell.get((cx, cz), ()):
                        if way2 == way:
                            continue
                        pk = (min(way, way2), max(way, way2))
                        if pk in cross_pairs or pk in checked:
                            continue
                        bx0, bx1, bz0, bz1 = way_bb[way2]
                        if bx0 > sx1 or bx1 < sx0 or bz0 > sz1 or bz1 < sz0:
                            continue
                        checked.add(pk)
        for way2 in checked:
            inter_parts = []
            for entry2 in way_entries[way2]:
                if entry2[3] > 0 or len(entry2[7]) < 2:
                    continue
                inter = line.intersection(LineString([(x, z) for key, (x, z) in entry2[7]]))
                if not inter.is_empty:
                    inter_parts.append(inter)
            if not inter_parts:
                continue
            far = False
            for inter in inter_parts:
                for g in getattr(inter, "geoms", [inter]):
                    pts = list(g.coords) if g.geom_type == "LineString" else [(g.x, g.y)]
                    if any(all(math.dist(p, s) > 6 for s in shared_nodes.get(way, ())) and all(math.dist(p, s) > 6 for s in shared_nodes.get(way2, ())) for p in pts):
                        far = True
                        break
                if far:
                    break
            if far:
                cross_pairs.add((min(way, way2), max(way, way2)))
    del bridges, way_cell, shared_nodes

    def envelope(seeds):
        value = [0.] * len(adj)
        queue = [(-height, ix, height, seed_way.get(ix, -1)) for ix, height in seeds.items()]
        # 种子的 value 必须先落位：上面出堆校验 `height != value[ix]` 是惰性堆的标准校验，
        # 少了这一步所有种子出堆即被丢弃，包络恒 0——所有桥变高度 0 平铺路面。
        for ix, height in seeds.items():
            value[ix] = height
        heapify(queue)
        while queue:
            minus_height, ix, h0, sw = heappop(queue)
            height = -minus_height
            if height != value[ix]:
                continue
            rate = max(GRADE, h0 / BRIDGE_RUN_CAP)
            for near, distance, w in adj[ix]:
                new = height - distance * rate
                if new <= 0:
                    continue
                if ground_wins and not height_of.get(w):
                    continue
                if sw >= 0 and w != sw and (min(sw, w), max(sw, w)) in cross_pairs:
                    continue
                if new > value[near]:
                    value[near] = new
                    heappush(queue, (-new, near, h0, sw))
        return value

    portals = surface_junctions.intersection(tunnel_edges)
    portal_distances = dict.fromkeys(portals, 0.)
    queue = [(0., index) for index in portals]
    heapify(queue)
    max_run = max(lower.values(), default=0.) / TUNNEL_PORTAL_GRADE
    while queue:
        length, ix = heappop(queue)
        if length != portal_distances[ix]:
            continue
        for near, distance in tunnel_edges[ix]:
            next_length = length + distance
            if next_length < max_run and next_length < portal_distances.get(near, math.inf):
                portal_distances[near] = next_length
                heappush(queue, (next_length, near))
    for ix, length in portal_distances.items():
        lower[ix] = min(lower[ix], length * TUNNEL_PORTAL_GRADE)
    high = envelope(upper)
    if ground_wins:
        # 与地面路共享的节点一律地面优先：桥端在此落地，桥身弧线交给运行时
        # fitSpan/桥面帽按真实地形重铺（supports 已不再被污染，abutment 逻辑可用）。
        for ix in surface_junctions:
            if high[ix]:
                high[ix] = 0.
    output = []
    for way, name, width, height, rank, one_way, lanes, points in shaped:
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


def y10(y):
    """y 序列化：整值输出 int（0 而非 "0.0"——路面点九成是 0，360 万顶点各省 2 字符）。"""
    r = round(y, 1)
    return int(r) if r == int(r) else r


def serialize_rows(rows, sparse_m=2.4):
    """[way,label,w,structure,rank,oneway,lanes,vertices] → [way,nameIdx,...,flatPoints]。
    坐标取整是包体的最大杠杆：投影直出的 float64（如 9.39999999999418）每个数 12~17 字符，
    取整后 2~4 字符，千葉 29.5→13MB 级。x/z 整米（运行时按 12~19m 重采样，1m 量化不可见；
    同源节点两侧取到同一整数，焊接不裂缝），y 留 0.1m（桥面/层级够用）。
    rank≥3 的路再做保关键点抽稀：端点与带 node key 的焊点永不动，其余点距上一保留点 <sparse_m 剔除；
    干线（rank≤2）保真不动。"""
    names = list(dict.fromkeys(row[1] for row in rows))
    name_ids = {name: index for index, name in enumerate(names)}
    flat = []
    for row in rows:
        pts = row[-1]
        if sparse_m > 0 and row[4] > 2 and len(pts) > 2:
            kept = [pts[0]]
            kx, kz = pts[0][0], pts[0][1]
            for point in pts[1:-1]:
                if point[3] or (point[0] - kx) ** 2 + (point[1] - kz) ** 2 >= sparse_m * sparse_m:
                    kept.append(point)
                    kx, kz = point[0], point[1]
            kept.append(pts[-1])
            pts = kept
        flat.append([row[0], name_ids[row[1]], row[2], row[3], row[4], row[5], row[6],
                     [coordinate for point in pts
                      for coordinate in (round(point[0]), round(point[1]), y10(point[2]), point[3])]])
    return names, flat


def sort_spatial(rows):
    rows.sort(key=lambda row: (math.floor(row[-1][0][0] / 200), math.floor(row[-1][0][1] / 200), row[0]))


def preview_rows(rows, cap=420, polygon=None, max_rank=2, simplify_tol=200):
    """菜单缩略图的主干预览（默认 rank≤2：高速 + 国道/trunk + primary 主要県道；与三城卡同口径）。

    rows 已按 200m 格空间排序（sort_spatial）：旧实现顺序取前 cap 条，预览只覆盖最西侧一条窄带，
    47 県的卡面路网全缩在角落（预算每次都用满 420）。现在先收全候选，再沿空间序列均匀抽样铺满全県；
    长干线简化后仍超点数预算时按步长抽稀，不整条丢弃（旧实现会丢掉跨県主干）。
    polygon 给定时把跨県 way 裁到本県界内（包内整条收录，卡面不该画出邻県的路）。
    max_rank 由注册表 previewRank 给出：日本 rank≤2 够密；NZ 的路网主体是 unclassified（rank5），
    只取 rank≤2 时卡面只剩一两条干线孤线（Waikato/Gisborne 实测）——nz 用 5 把乡道铺进卡面。
    内部道路允许适度简化（simplify_tol 200m 口径不动）。
    """
    cand = []
    for row in rows:
        if row[4] > max_rank:
            continue
        pts = row[-1]
        line = LineString(list(zip(pts[0::4], pts[1::4])))
        if line.length < 300:
            continue
        if polygon is not None:
            line = line.intersection(polygon)
            if line.is_empty:
                continue
            if line.geom_type == "MultiLineString":
                line = max(line.geoms, key=lambda g: g.length)
            elif line.geom_type != "LineString":
                continue
            if line.length < 300:
                continue
        pairs = list(line.simplify(simplify_tol).coords)
        if len(pairs) > 80:
            pairs = pairs[::math.ceil(len(pairs) / 80)]
        cand.append([row[4], *[round(v) for pair in pairs for v in pair]])
    if len(cand) <= cap:
        return cand
    return [cand[round(k * (len(cand) - 1) / (cap - 1))] for k in range(cap)]


def outline_geometry(geometry, tolerance_px=0.35):
    """Return an exterior ring simplified to a fraction of a menu-map pixel."""
    x0, z0, x1, z1 = geometry.bounds
    scale = min(216 / max(1, x1 - x0), 112 / max(1, z1 - z0))
    simplified = geometry.simplify(tolerance_px / scale, preserve_topology=True)
    return [[round(v) for pair in simplified.exterior.coords for v in pair]]


def outline(keep, tolerance_px=0.35):
    return outline_geometry(max(keep, key=lambda ring: ring.area), tolerance_px)


def outline_flat(limits, tolerance_px=0.35):
    """limits（扁平 [x,z,…] 环列表）→ 将轮廓误差限制在菜单图指定像素内。
    均匀跳点虽然限制了顶点数，却会越过拐角，造成数个像素的边缘偏移。"""
    def area(ring):  # 环是 [[x,z],…]（v2 meta 原样）；与 outline() 的 max(…, key=r.area) 同口径
        s = 0.0
        for i, (x0, z0) in enumerate(ring):
            x1, z1 = ring[(i + 1) % len(ring)]
            s += x0 * z1 - x1 * z0
        return abs(s) * 0.5

    ring = max(limits, key=area)
    coords = [(p[0], p[1]) for p in ring]
    if coords and coords[0] != coords[-1]:
        coords.append(coords[0])
    return outline_geometry(Polygon(coords), tolerance_px)


class CoastWayRefs(osmium.SimpleHandler):
    """pass A（无 locations）：收集 natural=coastline ways 的节点引用。"""

    def __init__(self):
        super().__init__()
        self.refs = {}  # way_id -> [node_id, …]

    def way(self, way):
        if way.tags.get("natural") == "coastline" and len(way.nodes) >= 2:
            self.refs[way.id] = [n.ref for n in way.nodes]


class CoastNodeCoords(osmium.SimpleHandler):
    """pass B（无 locations——pbf 节点自带坐标，不需要全量位置索引）：只记被引用的节点。

    两遍扫描取代 flex_mem：全国 pbf（日本 ~1.7GB）上全量位置索引内存不可控。"""

    def __init__(self, want):
        super().__init__()
        self.want = want
        self.coords = {}  # node_id -> (lon, lat)

    def node(self, n):
        if n.id in self.want:
            self.coords[n.id] = (n.location.lon, n.location.lat)


def coastline_faces(pbf_paths):
    """pbf（单路径或路径列表）→ 陆地面列表（米坐标，aeqd 世界帧）+ 诊断 dict。

    海岸线 ways → unary_union 结点 → polygonize 成面（每个面=一座岛/一片相连陆地；
    湖岸不是 coastline ways，不参与）。传列表时先池化全部折线再做一次全局
    polygonize——Geofabrik 分域包各自在域界海上切环（跨域大岛单包合不上，实测域包下
    青森/岩手等整县无主面回退），但全量并集后线段互补，全局成面与全国单文件等价。
    openWays=引用节点缺失的 way 数（单文件>0 说明源不完整；分域池化时每包自有开环，
    会被其他包的相邻段补上，只影响计数）。"""
    if isinstance(pbf_paths, (str, Path)):
        pbf_paths = [pbf_paths]
    refs_all, open_ways = {}, 0
    for pbf_path in pbf_paths:
        ways = CoastWayRefs()
        ways.apply_file(str(pbf_path))
        needed = {ref for refs in ways.refs.values() for ref in refs}
        nodes = CoastNodeCoords(needed)
        nodes.apply_file(str(pbf_path))
        for way_id, refs in ways.refs.items():
            if all(ref in nodes.coords for ref in refs):
                refs_all[way_id] = [nodes.coords[ref] for ref in refs]
            else:
                open_ways += 1
    lines = [LineString(project(lo, la) for lo, la in pts) for pts in refs_all.values()]
    faces = list(polygonize(unary_union(lines))) if lines else []
    diag = {"pbfs": len(pbf_paths), "ways": len(refs_all), "openWays": open_ways, "faces": len(faces)}
    return [face for face in faces if face.area > 0], diag


def coastline_rings(faces, admin, tolerance_px=0.35, min_area_m2=2_000_000, max_rings=12):
    """陆地面 ∩ 行政界 → 卡面剪影多环（面积降序，outline[0]=最大环，向后兼容单环消费方）。

    admin = meta limits 的 unary_union；本州大岛面在県界处被精确裁开，港湾水域剔除。
    容差基准取保留环的并集 bbox（216×112 菜单图口径）——530 region 卡也按 outline
    并集取景，两侧误差口径一致。开环/自交成不了面的部分已在 coastline_faces 丢掉。"""
    if faces is None or admin is None or admin.is_empty:
        return []
    clipped = prep(admin)
    pieces = []
    for face in faces:
        if not clipped.intersects(face):
            continue
        cut = face.intersection(admin)
        for poly in (cut.geoms if cut.geom_type == "MultiPolygon" else [cut]):
            if poly.geom_type == "Polygon" and poly.area >= min_area_m2:
                pieces.append(poly)
    if not pieces:
        return []
    pieces.sort(key=lambda poly: poly.area, reverse=True)
    pieces = pieces[:max_rings]
    x0, z0, x1, z1 = unary_union(pieces).bounds
    scale = min(216 / max(1, x1 - x0), 112 / max(1, z1 - z0))
    tol = tolerance_px / scale
    rings = []
    for poly in pieces:
        simplified = poly.simplify(tol, preserve_topology=True)
        rings.append([round(v) for pair in simplified.exterior.coords for v in pair])
    return rings


def spawn_window(rows, ox, oz, radius=7000):
    """发车点=県厅 origin；dense 框=origin 半径 7km 内路网 bbox（東京山手线内侧框的泛化）。
    rows 是 connect_roads 输出（序列化前）：row[-1] = [[x,z,y,key], ...]。"""
    near_x, near_z = [], []
    for row in rows:
        pts = row[-1]
        for k, pt in enumerate(pts):
            if k % 32 and k != len(pts) - 1:
                continue
            x, z = pt[0], pt[1]
            if (x - ox) ** 2 + (z - oz) ** 2 < radius * radius:
                near_x.append(x)
                near_z.append(z)
    if near_x:
        dense = [round(min(near_x) - 400), round(min(near_z) - 400), round(max(near_x) + 400), round(max(near_z) + 400)]
    else:
        dense = [round(ox - 8000), round(oz - 8000), round(ox + 8000), round(oz + 8000)]
    return [round(ox), round(oz)], dense


def pick_pois(candidates, cap=12):
    candidates.sort(key=lambda item: (-item[0], -item[1], -(item[2] or 0)))
    seen = set()
    out = []
    for _, _, _, name, box_row in candidates:
        key = (round(box_row[0] / 250), round(box_row[1] / 250), name)
        if key in seen:
            continue
        seen.add(key)
        out.append([name, *box_row])
        if len(out) >= cap:
            break
    return out


def pick_places(rows, cap=12):
    rows.sort(key=lambda item: (-item[3], -item[4]))
    seen = set()
    out = []
    for name, x, z, _pop, _score in rows:
        if name in seen:
            continue
        seen.add(name)
        out.append([name, round(x), round(z)])
        if len(out) >= cap:
            break
    return out


def add_skin_faces(cut, pid, out):
    """面要素裁県界结果 → SKPV faces 条目（[palette, 外环, 内环…]）；2m 保拓扑简化，≥200m² 才收。"""
    polys = [cut] if cut.geom_type == "Polygon" else list(cut.geoms) if cut.geom_type == "MultiPolygon" else []
    for poly in polys:
        poly = poly.simplify(2, preserve_topology=True)
        if poly.is_empty or poly.area < 200:
            continue
        if not poly.is_valid:
            poly = poly.buffer(0)
            if poly.is_empty:
                continue
        rings = [[round(v) for pair in poly.exterior.coords for v in pair]]
        for hole in poly.interiors:
            if len(hole.coords) >= 4:
                rings.append([round(v) for pair in hole.coords for v in pair])
        out.append([pid] + rings)


def prune_buildings_if_needed(data, ox, oz):
    """包超限时按「离県厅原点距离」剪远郊建筑（近郊城市细节保留），粗估 7B/栋(gz) 算预算。返回终态包大小。"""
    buildings = data["buildings"]
    if not buildings:
        return pack_bytes(data)
    payload = pack_bytes(data)
    if payload <= PACK_LIMIT:
        return payload
    over = payload - PACK_LIMIT
    drop = min(max(0, len(buildings) - 30000), math.ceil(over / 7) + 1000)
    order = sorted(range(len(buildings)), key=lambda i: (buildings[i][0] - ox) ** 2 + (buildings[i][1] - oz) ** 2)
    keep_set = set(order[:len(buildings) - drop])
    data["buildings"] = [buildings[i] for i in range(len(buildings)) if i in keep_set]
    print(f"  建筑裁剪：{len(buildings)} → {len(data['buildings'])} 栋（剔除离原点最远的 {drop} 栋）")
    return pack_bytes(data)


def pack_bytes(data):
    # RCPK 二进制容器（列式 varint）实测量级 ÷1.7~2.0；预算按二进制算，包才能装下更多内容
    return pack_codec.pack_size(data)


def write_gzip(out, data):
    """JSON+gzip：干线分域 part（merge 脚本按 JSON 读）与其它中间件继续用这个。"""
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").encode("utf-8"), mtime=0))


def write_binary_pack(out, data):
    """県包终态：RCPK 二进制容器（÷1.7~2.0，含 elevData 时把 base64 还原成裸 int16）。"""
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(pack_codec.pack_gz(data))


def run_trunk(args):
    source = args.source
    region = source.name.split("-")[0]
    pref_names = {p["name"] for p in REGISTRY["prefectures"]}
    win_ll = REGISTRY["windows"]["trunk"] if "trunk" in REGISTRY["windows"] else REGISTRY["windows"]["nation"]
    corners = [project(lo, la) for lo in (win_ll[0], win_ll[2]) for la in (win_ll[1], win_ll[3])]
    xs = [p[0] for p in corners]; zs = [p[1] for p in corners]
    win_box = box(min(xs) - WINDOW_PAD, min(zs) - WINDOW_PAD, max(xs) + WINDOW_PAD, max(zs) + WINDOW_PAD)
    admin = AdminRelations(pref_names)
    admin.apply_file(str(source))
    boundary_ways = {ref for members in admin.pref_rels.values() for ref, _ in members}
    extractor = JapanExtract("trunk", boundary_ways, win_ll, win_box, None)
    print(f"[trunk/{region}] pass B（干线+県界线+place）…")
    extractor.apply_file(str(source), locations=True, idx="flex_mem")
    districts = []
    for name, members in sorted(admin.pref_rels.items()):
        pref = PREFS[name]
        ll, _wb = win_boxes(pref)
        try:
            _, keep = assemble_boundary(members, extractor.lines, ll, pref["areaKm2"], name, pref["origin"])
        except ValueError as error:
            print(f"  跳过 {name}: {error}")
            continue
        districts.append([name, [round(v) for v in unary_union(keep).bounds],
                          [[round(v) for point in ring.exterior.coords for v in point] for ring in keep]])
    service_rank = list(ROAD_LANES).index("service")
    extractor.roads, rail_dropped = drop_rail_road_feeders(extractor.roads, extractor.rail_nodes, service_rank)
    if rail_dropped:
        print(f"  剔除铁路支路/孤岛引桥 {len(rail_dropped)} 段（如 {rail_dropped[:5]}）")
    rows = connect_roads(extractor.roads)
    sort_spatial(rows)
    names, flat = serialize_rows(rows)
    places = [p for p in extractor.places if p[4] >= 2]
    part = {"trunk": True, "region": region, "names": names, "roads": flat,
            "districts": districts, "places": [[p[0], round(p[1]), round(p[2]), p[3]] for p in places]}
    out = args.output or ROOT / "maps" / f"{REGISTRY['filePrefix']}-trunk-{region}.part.gz"
    write_gzip(out, part)
    print(f"[trunk/{region}] {len(rows):,} 段干线 / {len(districts)} 県界 / {len(places)} city · "
          f"part {out.stat().st_size/1048576:.1f} MB → {out.name}")


def run_bounds_only(args):
    want = args.pref_bounds_only or args.pref  # --pref-bounds-only 直接带県名；--pref 二参形态都收
    pref = next(p for p in REGISTRY["prefectures"] if want in (p["id"], p["name"]))
    admin = AdminRelations({pref["name"]})
    admin.apply_file(str(args.source))
    if pref["name"] not in admin.pref_rels:
        raise ValueError(f"{pref['name']} 关系不在 {args.source.name} 里")
    lines = boundary_lines(admin.pref_rels[pref["name"]], args.source)
    ll, _wb = win_boxes(pref)
    _, keep = assemble_boundary(admin.pref_rels[pref["name"]], lines, ll, pref["areaKm2"], pref["name"], pref["origin"])
    meta_path = ROOT / ".map-cache" / REGISTRY["cacheDir"] / f"{pref['id']}.bounds.json"
    meta_path.parent.mkdir(parents=True, exist_ok=True)
    rings = [[[round(v) for pair in ring.exterior.coords for v in pair] for ring in keep]]
    meta_path.write_text(json.dumps({"id": pref["id"], "rings": rings}, ensure_ascii=False), encoding="utf-8")
    print(f"{pref['name']} 界面 {sum(r.area for r in keep)/1e6:.0f} km² / {len(keep)} 环")


def boundary_lines(member_ids, source):
    want = {ref for ref, *_ in member_ids} if member_ids and isinstance(member_ids[0], (tuple, list)) else set(member_ids)

    class Lines(osmium.SimpleHandler):
        def __init__(self):
            super().__init__()
            self.lines = {}

        def way(self, way):
            if way.id in want and len(way.nodes) >= 2 and all(n.location.valid() for n in way.nodes):
                self.lines[way.id] = LineString(world_points(way.nodes))

    handler = Lines()
    handler.apply_file(str(source), locations=True, idx="flex_mem")
    return handler.lines


def run_meta_only(args):
    """从已写出的包补建 meta（preview_rows 修复前的包都缺 meta）：免重跑整段 pbf 导入。"""
    pref = next(p for p in REGISTRY["prefectures"] if args.meta_only in (p["id"], p["name"]))
    out = args.output or ROOT / "maps" / f"{REGISTRY['filePrefix']}-{pref['id']}.gz"
    blob = gzip.decompress(out.read_bytes())
    # v80 起県包是 RCPK v2 二进制分块容器（v2），旧 JSON 包（v1 之前的裸 JSON）仍按 JSON 解
    data = pack_codec.decode_pack(blob) if blob[:4] == b"RCPK" else json.loads(blob)
    bounds = data["bounds"]
    limits = data.get("limits") or []
    outline_pts = outline_flat(limits, pref.get("outlineTolerancePx", REGISTRY.get("outlineTolerancePx", 0.35))) if limits else []
    playable = unary_union([Polygon([tuple(p) for p in ring]) for ring in limits]) if limits else None
    start = data.get("start") or [round(v) for v in project(*pref["origin"])]
    dense = data.get("dense") or [round(start[0] - 8000), round(start[1] - 8000), round(start[0] + 8000), round(start[1] + 8000)]
    meta = {"id": pref["id"], "name": pref["name"], "capital": pref["capital"], "region": pref["region"],
            "origin": pref["origin"], "start": start, "dense": dense, "bounds": bounds,
            "area": data["area"], "roads": len(data["roads"]), "buildings": len(data.get("buildings") or []),
            "districts": len(data.get("districts") or []), "poiCount": len(data.get("pois") or []),
            "preview": preview_rows(data["roads"], cap=REGISTRY.get("previewCap", 420), polygon=playable, max_rank=REGISTRY.get("previewRank", 2)), "outline": outline_pts,
            "packBytes": out.stat().st_size, "source": args.source.name + " (meta-only)"}
    meta_path = ROOT / ".map-cache" / REGISTRY["cacheDir"] / f"{pref['id']}.meta.json"
    meta_path.parent.mkdir(parents=True, exist_ok=True)
    # terrainStep 只写在后处理产出（japan-terrain/pack-trim）的 meta 里，包里没有——已有 meta 时保留原值。
    if meta_path.exists():
        prev = json.loads(meta_path.read_text(encoding="utf-8"))
        if "terrainStep" in prev:
            meta["terrainStep"] = prev["terrainStep"]
        # limits 是米级边界；只在旧包没有 limits 时才复用旧 outline。否则按当前区域的像素误差重算，
        # 避免沿用较粗的菜单卡轮廓。
        if prev.get("outline") and not limits:
            meta["outline"] = prev["outline"]
    meta_path.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    print(f"[{pref['name']}] meta 补建：{len(meta['preview'])} preview 行 · {meta['roads']:,} 段 · {meta['buildings']:,} 栋")


def run_pref(args):
    pref = next(p for p in REGISTRY["prefectures"] if args.pref in (p["id"], p["name"]))
    source = args.source
    admin = AdminRelations({pref["name"]})
    admin.apply_file(str(source))
    print(f"  进度 pass A（关系索引）完成", flush=True)
    if pref["name"] not in admin.pref_rels:
        raise ValueError(f"{pref['name']} 关系不在 {source.name} 里——该県属别的域包？")
    ll, wb = win_boxes(pref)
    boundary_ways = {ref for ref, _ in admin.pref_rels[pref["name"]]}
    boundary_ways |= {ref for _, members in admin.district_rels.values() for ref, _ in members}
    full = bool(pref.get("fullDetail") or REGISTRY.get("fullAll"))  # 试点/全国全量：rank≥5 与建筑全域（跳过统一粒度与尺寸自适应）
    skin_way_refs = {ref for _, members in admin.skin_rels.values() for ref, _ in members}
    extractor = JapanExtract("pref", boundary_ways, ll, wb, None, origin=project(*pref["origin"]),
                             skin_way_refs=skin_way_refs, building_full=full)
    print(f"[{pref['name']}] pass B（路网+建筑+区划线+地标{'（全量）' if full else ''}）…")
    extractor.apply_file(str(source), locations=True, idx="flex_mem")
    print(f"  进度 pass B 解析完成", flush=True)

    boundary, keep = assemble_boundary(admin.pref_rels[pref["name"]], extractor.lines, ll, pref["areaKm2"], pref["name"], pref["origin"])
    prepared = prep(boundary)
    print(f"  进度 県界装配（{boundary.area/1e6:.0f} km² · {len(keep)} 环）", flush=True)

    def inside_pref(x, z):
        return prepared.covers(Point(x, z))

    extractor.pois = [row for row in extractor.pois if inside_pref(row[4][0], row[4][1])]
    print(f"  进度 窗内建筑 {len(extractor.buildings):,} 过滤中", flush=True)
    extractor.buildings = {cell: value for cell, value in extractor.buildings.items()
                           if inside_pref(value[1][0], value[1][1])}

    print(f"  进度 県内建筑 {len(extractor.buildings):,} · districts 过滤完成", flush=True)
    districts = []
    areas = []
    for rid, (name, members) in sorted(admin.district_rels.items()):
        outer = list(polygonize(extractor.lines[i] for i, role in members if role == "outer" and i in extractor.lines))
        if not outer:
            continue  # 窗外（远岛町村）或邻県裁边的关系线不闭合，跳过
        inner = list(polygonize(extractor.lines[i] for i, role in members if role == "inner" and i in extractor.lines))
        area = unary_union(outer).difference(unary_union(inner))
        rp = area.representative_point()
        lon, lat = inverse(rp.x, rp.y)
        if not (ll[0] <= lon <= ll[2] and ll[1] <= lat <= ll[3]) or not boundary.covers(rp):
            continue
        areas.append(area)
        rings = [ring.exterior for ring in outer + inner]
        anchor = area.representative_point()
        districts.append([name, [round(v) for v in area.bounds],
                          [[round(v) for point in ring.coords for v in point] for ring in rings],
                          [round(anchor.x), round(anchor.y)]])
    if not districts:
        raise ValueError(f"{pref['name']} 里没有装配出任何市区町村区划")
    print(f"  进度 区划 {len(districts)} 个装配完成，union 中", flush=True)
    combined = unary_union(areas)
    drift = abs(combined.area - boundary.area) / boundary.area
    if drift > 0.08:
        print(f"  警告 区划覆盖与県界差 {drift*100:.1f}%（{len(districts)} 个市区町村）")

    print(f"  进度 区划 union 完成，connect_roads 中", flush=True)
    service_rank = list(ROAD_LANES).index("service")
    extractor.roads, rail_dropped = drop_rail_road_feeders(extractor.roads, extractor.rail_nodes, service_rank)
    if rail_dropped:
        print(f"  剔除铁路支路/孤岛引桥 {len(rail_dropped)} 段（如 {rail_dropped[:5]}）")
    if extractor.alignments:
        from nz_alignments import apply_alignments
        apply_alignments(extractor.roads, extractor.alignments)
    rows = connect_roads(extractor.roads)
    if not rows:
        raise ValueError(f"{pref['name']} 没有可驾驶道路")
    sort_spatial(rows)
    print(f"  进度 路网 {len(rows):,} 行", flush=True)
    buildings = extractor.buildings_all if full else [v[1] for _, v in sorted(extractor.buildings.items())]
    ox, oz = project(*pref["origin"])
    start, dense = spawn_window(rows, ox, oz)
    print(f"  进度 建筑 {len(buildings):,} 栋 · spawn/dense 就绪", flush=True)
    playable = unary_union([r.simplify(3, preserve_topology=False) for r in keep])
    playable_polygons = [playable] if playable.geom_type == "Polygon" else list(playable.geoms)
    print(f"  进度 可驶面 union 完成（{len(playable_polygons)} 面）", flush=True)
    # —— SKPV 着色层：面要素（闭合 way + multipolygon 关系）/水系/铁路，裁県界 + 2m 简化 ——
    # OSM 面要素拓扑瑕疵多（自交/重复点），一律 buffer(0) 修复；修不好的关系整条跳过不阻塞。
    # 巨型输入护栏：兵庫 47min CPU 死算教训——GEOS 在超大多环关系上会 O(n²)/爆内存，超预算直接跳过。
    # 总时间预算：近畿森林/ golf 面关系成百上千，单个不超限但总量无界（奈良/三重/滋賀 30min+ 教训）——
    # 超预算即停剩余装配，着色层缺块可容忍（ROAD/建筑/区划不受影响）
    SKIN_WAY_BUDGET = 120.0
    SKIN_REL_BUDGET = 240.0
    skin_faces, skin_lines = [], []
    skipped_skin = skipped_giant = 0
    t_skin = time.monotonic()
    for pid, pts in extractor.skin_face_ways:
        if time.monotonic() - t_skin > SKIN_WAY_BUDGET:
            skipped_giant += 1  # 预算耗尽：剩余闭 way 一并放弃
            continue
        try:
            if len(pts) > 20000:  # 巨型自交边界 way：buffer(0) 无界耗时
                skipped_giant += 1
                continue
            poly = Polygon(pts)
            if poly.is_empty or poly.area < 200 or not prepared.intersects(poly):
                continue
            if not poly.is_valid:
                poly = poly.buffer(0)  # OSM 闭 way 自交修复，与 relation 路径同一纪律
            add_skin_faces(poly.intersection(boundary), pid, skin_faces)
        except Exception:
            skipped_skin += 1
    print(f"  进度 闭 way 面 {len(skin_faces):,}（{time.monotonic() - t_skin:.0f}s）", flush=True)
    rel_list = list(admin.skin_rels.items())
    t_rel = time.monotonic()
    for ri, (rid, (pid, members)) in enumerate(rel_list):
        if time.monotonic() - t_rel > SKIN_REL_BUDGET:
            skipped_skin += len(rel_list) - ri
            print(f"  警告 着色层关系预算 {SKIN_REL_BUDGET:.0f}s 耗尽，剩余 {len(rel_list) - ri} 个跳过", flush=True)
            break
        try:
            outer_lines = [extractor.skin_rel_lines[ref] for ref, role in members
                           if role == "outer" and ref in extractor.skin_rel_lines]
            inner_lines = [extractor.skin_rel_lines[ref] for ref, role in members
                           if role == "inner" and ref in extractor.skin_rel_lines]
            if not outer_lines:
                continue
            if sum(len(p) for p in outer_lines) + sum(len(p) for p in inner_lines) > 30000:
                skipped_giant += 1  # 巨型多环关系（县级森林/军事区之类）：GEOS 死算源，放弃着色
                continue
            outer = list(polygonize([LineString(p) for p in outer_lines]))
            if not outer:
                continue  # 成员线不闭合（窗外或裁边），跳过
            area = unary_union([p.buffer(0) for p in outer])
            if inner_lines:
                inner = list(polygonize([LineString(p) for p in inner_lines]))
                if inner:
                    area = area.difference(unary_union([p.buffer(0) for p in inner]))
            if area.is_empty or not prepared.intersects(area):
                continue
            add_skin_faces(area.intersection(boundary), pid, skin_faces)
        except Exception:
            skipped_skin += 1
        if ri % 500 == 499:
            print(f"  进度 皮肤关系 {ri + 1}/{len(rel_list)} · 面 {len(skin_faces):,}", flush=True)
    if skipped_skin or skipped_giant:
        print(f"  警告 面要素跳过：拓扑失败 {skipped_skin} · 巨型护栏 {skipped_giant}（GEOS 死算源）", flush=True)
    for typ, width, pts in extractor.skin_lines:
        line = LineString(pts)
        if not prepared.intersects(line):
            continue
        cut = line.intersection(boundary)
        segs = [cut] if cut.geom_type == "LineString" else list(cut.geoms) if cut.geom_type == "MultiLineString" else []
        for seg in segs:
            seg = seg.simplify(2, preserve_topology=True)
            if seg.is_empty or seg.length < 5:
                continue
            skin_lines.append([typ, width, [round(v) for pair in seg.coords for v in pair]])
    stations = [[name, round(x), round(z)] for name, x, z in extractor.stations if inside_pref(x, z)]
    # 统一粒度（全日本同一规则，東京圈不特殊）：rank≥5（住宅/未分类/生活街/服务路）与建筑
    # 只保留在距県厅 origin 的 lodRadius 圈内；干道 rank≤4（高速/国道/県道/主要市道）全域保留。
    # fullDetail 试点県跳过（rank≥5 与建筑全域）。
    lod_r = REGISTRY.get("lodRadius", 0)
    if lod_r and not full:
        r2 = lod_r * lod_r
        before_rows, before_bld = len(rows), len(buildings)
        rows = [r for r in rows
                if r[4] <= 4 or any((p[0] - ox) ** 2 + (p[1] - oz) ** 2 < r2 for p in r[-1])]
        buildings = [b for b in buildings if (b[0] - ox) ** 2 + (b[1] - oz) ** 2 < r2]
        print(f"  统一粒度 {lod_r/1000:g}km：rank≥5 与建筑只留 origin 圈 → 段 {before_rows:,}→{len(rows):,}，"
              f"楼 {before_bld:,}→{len(buildings):,}")
    elif full:
        print(f"  全量模式：段 {len(rows):,} · 楼 {len(buildings):,} 全域保留（跳过统一粒度与尺寸自适应）")
    # 尺寸自适应：二进制容器下多数県包已达标；仍超限时按顶点抽稀阶梯收紧，最后才剪远郊建筑。
    # fullDetail 试点県单档 2.4m、不做建筑裁剪（本地无上限）。
    data = None
    for sparse_m in ((2.4,) if full else (2.4, 4.0, 6.0, 10.0, 14.0)):
        names, flat = serialize_rows(rows, sparse_m)
        data = {"v": 1, "id": pref["id"], "name": pref["name"], "capital": pref["capital"],
                "bounds": [round(v) for v in boundary.bounds], "area": round(boundary.area / 1e6, 1),
                "limits": [[[round(x), round(z)] for x, z in polygon.exterior.coords] for polygon in playable_polygons],
                "names": names, "roads": flat, "buildings": list(buildings), "districts": districts,
                "pois": pick_pois(extractor.pois), "places": pick_places(extractor.places),
                "start": start, "dense": dense}
        size = pack_bytes(data)
        if full:
            print(f"  全量模式：包 {size/1048576:.1f} MB（无上限，不裁建筑不抽稀）")
            break
        size = prune_buildings_if_needed(data, ox, oz)
        if size <= PACK_LIMIT:
            if sparse_m != 2.4:
                print(f"  尺寸自适应：抽稀 {sparse_m}m 后 {size/1048576:.1f} MB 达标")
            break
        print(f"  {size/1048576:.1f} MB 超目标（建筑已剪到下限 {len(data['buildings']):,}）→ 顶点抽稀收紧重排")
    else:
        print(f"  警告 抽稀到底仍 {size/1048576:.1f} MB 超目标——本地可玩，Web 部署受限")
    out = args.output or ROOT / "maps" / f"{REGISTRY['filePrefix']}-{pref['id']}.gz"
    write_binary_pack(out, data)
    # SKPV 着色层独立包：faces/lines/stations（palette 全表内嵌，id 即下标）
    skin = {"v": 1, "id": pref["id"], "name": pref["name"], "bounds": data["bounds"],
            "palette": SKIN_PALETTE, "stations": stations,
            "faces": skin_faces, "lines": skin_lines}
    skin_out = ROOT / "maps" / f"{REGISTRY['filePrefix']}-skin-{pref['id']}.gz"
    skin_out.parent.mkdir(parents=True, exist_ok=True)
    skin_out.write_bytes(pack_codec.skin_pack_gz(skin))
    meta = {"id": pref["id"], "name": pref["name"], "capital": pref["capital"], "region": pref["region"],
            "origin": pref["origin"], "start": start, "dense": dense, "bounds": data["bounds"],
            "area": data["area"], "roads": len(flat), "buildings": len(data["buildings"]),
            "districts": len(districts), "poiCount": len(data["pois"]),
            "skinBytes": skin_out.stat().st_size, "skinFaces": len(skin_faces),
            "skinLines": len(skin_lines), "skinStations": len(stations),
            "preview": preview_rows(flat, cap=REGISTRY.get("previewCap", 420), polygon=playable, max_rank=REGISTRY.get("previewRank", 2)),
            "outline": outline(keep, pref.get("outlineTolerancePx", REGISTRY.get("outlineTolerancePx", 0.35))),
            "packBytes": out.stat().st_size, "source": source.name}
    meta_path = ROOT / ".map-cache" / REGISTRY["cacheDir"] / f"{pref['id']}.meta.json"
    meta_path.parent.mkdir(parents=True, exist_ok=True)
    meta_path.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    print(f"[{pref['name']}] {data['area']} km² · {len(flat):,} 段 / {len(data['buildings']):,} 栋 / "
          f"{len(districts)} 区划 / {len(data['pois'])} 地标 · 包 {out.stat().st_size/1048576:.1f} MB → {out.name} · "
          f"皮肤 {len(skin_faces):,} 面/{len(skin_lines):,} 线/{len(stations)} 站 · {skin_out.stat().st_size/1048576:.1f} MB → {skin_out.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Geofabrik 域 .osm.pbf")
    scope = parser.add_mutually_exclusive_group(required=True)
    scope.add_argument("--pref", help="都道府県（注册表 id 或名称），产県全细节包")
    scope.add_argument("--trunk", action="store_true", help="全国干线分域产出（随后由 japan-merge-trunk.py 合并）")
    scope.add_argument("--pref-bounds-only", help="只产県界轮廓 JSON（供校验/调试）")
    scope.add_argument("--meta-only", help="从已写出的包补建 meta（修复 preview 崩溃的包）")
    parser.add_argument("--output", type=Path, help="覆盖默认输出路径")
    parser.add_argument("--registry", type=Path, default=ROOT / "tools" / "japan-prefectures.json",
                        help="全国注册表（默认日本；新西兰用 nz-regions.json）")
    args = parser.parse_args()
    configure(args.registry)
    if args.trunk:
        run_trunk(args)
    elif args.pref_bounds_only:
        run_bounds_only(args)
    elif args.meta_only:
        args.source = Path(args.source)
        run_meta_only(args)
    else:
        run_pref(args)


if __name__ == "__main__":
    main()
