"""NZ landmark extractor: find named landmark buildings / big-thing attractions in the NZ OSM PBF
and emit game-world coordinates for both frames:
  * nation  = aeqd sphere R=6378137 center 41.5S/172.8E (nz-regions.json, x east / z south)
  * wellington HD = UTM 60S (EPSG:32760) minus the importer anchor (import-wellington.py 口径)
Output: .map-cache/nz-landmarks.json + a paste-ready JS literal on stdout.
"""
import json
import math
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely.geometry import LineString, Polygon

ROOT = Path(__file__).resolve().parent.parent
PBF = ROOT / ".map-cache/wellington/new-zealand-latest.osm.pbf"
REG = json.loads((ROOT / "tools/nz-regions.json").read_text(encoding="utf-8"))

NATION = Transformer.from_crs(4326, REG["projection"]["proj"], always_xy=True)
ne, nn = NATION.transform(*REG["projection"]["origin"])
UTM = Transformer.from_crs(4326, 32760, always_xy=True)  # 60 南带（import-wellington 口径；32660 是北带）
# 校验锚：蜂巢大厦 OSM 位置 ↔ 游戏内 [13,-896]（062-wellington-landmarks.js）。容差 80m——
# 这里只验投影帧（轴序/南带），锚点坐标本身是记忆值，±50m 属正常。

def wellington_ll2world(lon, lat):
    e, n = UTM.transform(lon, lat)
    return e - 313781.0698224985, -(n - 5427052.795877879)


def nation_ll2world(lon, lat):
    e, n = NATION.transform(lon, lat)
    return e - ne, nn - n


def inverse_nation(x, z):
    """nation 米坐标 → lon/lat（游戏 z 南正 = 投影北向取负，同 tools/import-japan.py inverse）。
    必须用逆向 transformer——把米喂给正向（4326→aeqd）会得到 inf。"""
    inv = Transformer.from_crs(REG["projection"]["proj"], 4326, always_xy=True)
    return inv.transform(x + ne, nn - z)


# 帧校验：蜂巢 = (13, -896)
bx, bz = wellington_ll2world(174.77722, -41.27889)
assert abs(bx - 13) < 80 and abs(bz + 896) < 80, f"惠灵顿帧校验失败 {bx:.1f},{bz:.1f}"
# nation 帧校验：Eden Park poi (173292, -512960)（nz-auckland 包）
ex, ez = nation_ll2world(174.7407, -36.8734)
assert abs(ex - 173292) < 2000 and abs(ez + 512960) < 2000, f"nation 帧校验失败 {ex:.0f},{ez:.0f}"

WANTED = [
    # 惠灵顿 HD（UTM 帧）
    "old government buildings", "wellington cathedral of st paul", "cathedral of st paul",
    "old st paul", "national war memorial", "carillon", "basin reserve", "embassy theatre",
    "st james theatre", "government house", "hunter building", "wellington international airport",
    "pātaka", "pataka", "petone settlers museum", "wellington cable car", "freyberg pool",
    # 奥克兰 / 南岛（nation 帧）
    "sky tower", "auckland harbour bridge", "auckland war memorial museum", "auckland museum",
    "auckland town hall", "christchurch cathedral", "cardboard cathedral",
    "dunedin railway station", "larnach castle", "te pae",
    # 公路巨型地标物（Big Things）
    "lemon & paeroa", "lemon and paeroa", "ohakune carrot", "big carrot", "kiwi 360", "kiwi360",
    "big kiwi", "big kiwifruit", "big dog", "big sheep", "tirau", "crayfish", "big salmon",
    "trout centre", "tongariro trout", "giant trout", "big tui",
    "otorohanga kiwi", "giant kiwi", "l&p", "paeroa",
    # 灯塔单独收（man_made=lighthouse 全量，输出后人工挑）；雷因加角在 SH1 北端
    "reinga",
    # 二轮补漏（首轮名字没对上的）
    "st paul's cathedral", "transitional cathedral", "cardboard",
    "cable car museum", "the big dog", "big dog", "dog building",
    "eden park", "kaikoura", "mangatainoka", "tui", "airport terminal",
    "sky city", "wellington airport",
]

# generic 兜底：全国 tourism=artwork/attraction 节点（Big Things 多是这类）+ 灯塔
GENERIC_NODE_TAGS = (("tourism", "artwork"), ("tourism", "attraction"), ("man_made", "lighthouse"))


class Finder(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.hits = {}

    def _want(self, name):
        if not name:
            return None
        cf = name.casefold()
        for w in WANTED:
            if w in cf:
                return w
        return None

    def _record(self, key, name, tags, lonlat, area=0.0, kind="node", dims="", ends=None):
        if key in self.hits and self.hits[key]["area"] >= area:
            return
        nx, nz = nation_ll2world(*lonlat)
        wx, wz = wellington_ll2world(*lonlat)
        if not all(map(math.isfinite, (nx, nz, wx, wz))):
            return  # 远离投影中心的轮廓（aeqd 奇点外）——无游戏意义
        row = {
            "name": name, "kind": kind, "osm": tags.get("building") or tags.get("tourism")
            or tags.get("man_made") or tags.get("historic") or "",
            "area": round(area), "dims": dims,
            "nation": [round(nx), round(nz)], "wellington": [round(wx), round(wz)],
            "ll": [round(lonlat[0], 6), round(lonlat[1], 6)],
        }
        if ends:
            row["ends"] = [[round(e[0]), round(e[1])] for e in
                           (nation_ll2world(*ends[0]), nation_ll2world(*ends[1]))]
        self.hits[key] = row

    @staticmethod
    def _dims_m(poly):
        """投影后多边形的最小外接矩形：长×宽@朝向角（deg，长边方向）——模型尺寸/朝向直接取用。"""
        rect = poly.minimum_rotated_rectangle
        if rect.geom_type != "Polygon":
            return ""
        (a, b, c, *_) = rect.exterior.coords
        w, d = math.dist(a, b), math.dist(b, c)
        if w < d:
            a, b = b, c
            w, d = d, w
        return f"{w:.0f}x{d:.0f}m@{math.degrees(math.atan2(a[1]-b[1], b[0]-a[0]))%180:.1f}"

    def node(self, n):
        if not n.location.valid():
            return
        tags = n.tags
        name = tags.get("name")
        generic = any(tags.get(k) == v and name for k, v in GENERIC_NODE_TAGS)
        key = self._want(name) or ("generic" if generic else None)
        if not key:
            return
        self._record(f"{key}:{name}", name, tags, (n.location.lon, n.location.lat))

    def way(self, w):
        tags = w.tags
        name = tags.get("name")
        key = self._want(name)
        if not key or len(w.nodes) < 3 or not all(nd.location.valid() for nd in w.nodes):
            return
        # 先投影成米再算面积/尺寸——经纬度多边形面积是度²，200m² 阈值会把一切滤掉
        pts = [nation_ll2world(*(nd.location.lon, nd.location.lat)) for nd in w.nodes]
        if w.is_closed():
            poly = Polygon(pts)
            if poly.is_empty or poly.area < 200:
                return
            # Use the same origin as the generated building blocks.
            rep = poly.minimum_rotated_rectangle.centroid.coords[0]
            lonlat = inverse_nation(*rep)
            self._record(f"{key}:{name}", name, tags, lonlat, area=poly.area, kind="way",
                         dims=self._dims_m(poly))
        else:
            line = LineString(pts)
            if line.length < 40:  # 桥等长要素按整线收
                return
            mid = line.interpolate(0.5, normalized=True).coords[0]
            lonlat = inverse_nation(*mid)
            self._record(f"{key}:{name}", name, tags, lonlat, area=round(line.length), kind="line",
                         dims=f"{line.length:.0f}m",
                         ends=[inverse_nation(*pts[0]), inverse_nation(*pts[-1])])  # 端点（缆车上/下站取端）


def main():
    f = Finder()
    f.apply_file(str(PBF), locations=True, idx="flex_mem")
    rows = sorted(f.hits.values(), key=lambda r: (r["name"].casefold(), -r["area"]))
    out = ROOT / ".map-cache/nz-landmarks.json"
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(rows)} hits → {out}\n")
    print(f"{'name':<44}{'kind':<6}{'area':>9}  {'dims':<22}{'nation x,z':<22}{'wellington x,z':<20}")
    for r in rows:
        print(f"{r['name'][:42]:<44}{r['kind']:<6}{r['area']:>9}  {r['dims']:<22}"
              f"{str(r['nation']):<22}{str(r['wellington']):<20}")


if __name__ == "__main__":
    main()
