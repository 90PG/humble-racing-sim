# 新西兰全国 OSM 普查：按 import-wellington.py 同款口径统计车行路与建筑
# 用法: .map-cache/venv/bin/python tools/nz-census.py .map-cache/wellington/new-zealand-latest.osm.pbf
# 全国普查结果（2026-12-10 快照）已写入 tools/city-map-data.md 的新西兰外推节。
import sys, math, json
import osmium

ROAD_LANES = {
    "motorway": 4, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2,
    "unclassified": 2, "residential": 2, "living_street": 1, "service": 1,
}
stats = {}
buildings = 0

def seg_m(lon1, lat1, lon2, lat2):
    lat = math.radians((lat1 + lat2) / 2)
    return math.hypot((lon2 - lon1) * 111320 * math.cos(lat), (lat2 - lat1) * 110540)

def ring_area_m2(pts):
    lat0 = sum(p[1] for p in pts) / len(pts)
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110540
    s = 0.0
    for i in range(len(pts)):
        ax, ay = (pts[i][0] - pts[0][0]) * kx, (pts[i][1] - pts[0][1]) * ky
        bx, by = (pts[(i + 1) % len(pts)][0] - pts[0][0]) * kx, (pts[(i + 1) % len(pts)][1] - pts[0][1]) * ky
        s += ax * by - bx * ay
    return abs(s) / 2

class Census(osmium.SimpleHandler):
    def way(self, w):
        global buildings
        tags = w.tags
        highway = tags.get("highway", "")
        kind = highway[:-5] if highway.endswith("_link") else highway
        closed = len(w.nodes) > 3 and w.nodes[0].ref == w.nodes[-1].ref
        building = tags.get("building") not in (None, "no") and closed
        if kind not in ROAD_LANES and not building:
            return
        pts = []
        for n in w.nodes:
            if not n.location.valid():
                return
            pts.append((n.location.lon, n.location.lat))
        if building:
            if ring_area_m2(pts) >= 45:
                buildings += 1
        if kind in ROAD_LANES:
            if (tags.get("motor_vehicle") or tags.get("vehicle") or tags.get("access")) in ("no", "private"):
                return
            if any(tags.get(k) for k in ("construction", "proposed")):
                return
            if tags.get("service") in ("driveway", "parking_aisle", "drive-through", "emergency_access"):
                return
            length = sum(seg_m(*pts[i], *pts[i + 1]) for i in range(len(pts) - 1))
            key = highway if highway.endswith("_link") else kind
            s = stats.setdefault(key, {"n": 0, "len": 0.0})
            s["n"] += 1
            s["len"] += length

Census().apply_file(sys.argv[1], locations=True, idx="flex_mem")

total_n = sum(s["n"] for s in stats.values())
total_len = sum(s["len"] for s in stats.values())
trunk_n = sum(s["n"] for k, s in stats.items() if k in ("motorway", "trunk", "primary", "motorway_link", "trunk_link", "primary_link"))
trunk_len = sum(s["len"] for k, s in stats.items() if k in ("motorway", "trunk", "primary", "motorway_link", "trunk_link", "primary_link"))
print(json.dumps({
    "by_kind": stats,
    "roads_total": total_n,
    "roads_km": round(total_len / 1000),
    "trunk_roads": trunk_n,
    "trunk_km": round(trunk_len / 1000),
    "buildings": buildings,
}, ensure_ascii=False, indent=1))
