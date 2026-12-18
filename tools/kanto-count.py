# 关东全境 OSM 普查：按 import-tokyo.py 同款口径统计车行路与建筑
# 用法: .map-cache/venv/bin/python tools/kanto-count.py .map-cache/kanto-latest.osm.pbf
# 普查结果（2026-12-10 快照）已写入 tools/city-map-data.md 的全日本外推节。
import sys, math
import osmium

ROAD_LANES = {
    "motorway": 3, "motorway_link": 1, "trunk": 2, "trunk_link": 1, "primary": 2, "primary_link": 1,
    "secondary": 2, "secondary_link": 1, "tertiary": 1, "tertiary_link": 1, "unclassified": 1,
    "residential": 1, "living_street": 1, "service": 1, "road": 1,
}

def seg_m(lon1, lat1, lon2, lat2):
    lat = math.radians((lat1 + lat2) / 2)
    return math.hypot((lon2 - lon1) * 111320 * math.cos(lat), (lat2 - lat1) * 110540)

class Count(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.trunk = 0; self.local = 0
        self.trunk_m = 0.0; self.local_m = 0.0
        self.trunk_nodes = 0; self.local_nodes = 0
        self.buildings = 0; self.building_nodes = 0

    def way(self, way):
        tags = way.tags
        highway = tags.get("highway", "")
        kind = highway.removesuffix("_link")
        building = tags.get("building") not in (None, "no") and way.is_closed()
        if kind not in ROAD_LANES and not building:
            return
        nodes = [n for n in way.nodes if n.location.valid()]
        if len(nodes) < 2:
            return
        if building:
            self.buildings += 1; self.building_nodes += len(nodes)
            return
        if (tags.get("motor_vehicle") or tags.get("vehicle") or tags.get("access")) in ("no", "private"):
            return
        if any(tags.get(k) for k in ("construction", "proposed")) or \
           tags.get("service") in ("driveway", "parking_aisle", "drive-through", "emergency_access"):
            return
        pts = [(n.lon, n.lat) for n in nodes]
        length = sum(seg_m(a[0], a[1], b[0], b[1]) for a, b in zip(pts, pts[1:]))
        if length < 1:
            return
        # 干线口径与正文一致：motorway/trunk 及其 link
        if highway.startswith(("motorway", "trunk")):
            self.trunk += 1; self.trunk_m += length; self.trunk_nodes += len(pts)
        else:
            self.local += 1; self.local_m += length; self.local_nodes += len(pts)

def main():
    if len(sys.argv) != 2 or sys.argv[1] in ("-h", "--help"):
        print("用法: .map-cache/venv/bin/python tools/kanto-count.py <关东或任一日本域 pbf>"); return
    c = Count()
    c.apply_file(sys.argv[1], locations=True)
    print(f"干线 {c.trunk:,} 段 / {c.trunk_m/1000:.0f} km / 节点 {c.trunk_nodes:,}；"
          f"地方路网 {c.local:,} 段 / {c.local_m/1000:.0f} km / 节点 {c.local_nodes:,}；"
          f"建筑 {c.buildings:,} 栋 / 轮廓点 {c.building_nodes:,}")

if __name__ == "__main__":
    main()
