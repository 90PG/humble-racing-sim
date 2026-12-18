"""Extract real racing circuits from local Geofabrik .osm.pbf extracts and emit src/data/nation-tracks.js.

全国世界赛道注入的数据端：把真实赛道的主环中心线从
Geofabrik 域包里提出来，按各全国注册表（japan-prefectures.json / nz-regions.json 同款）的
aeqd 投影直接变换成世界坐标（x 东正 / z 南正，与包路网同帧），运行时 061-japan 把这些环
拼进 mergedMap——赛道因此落在真实地图位置，与 Esri 在线卫星影像像素对齐。

提取口径：
- 候选 = 紧 bbox 内 highway=raceway 的 way（karting/motocross 等按 sport 排除）；共享端点 DFS
  拼链取最接近公开里程的闭合环为主环。
- 主环重采样到 ~8m 均匀点，start 取最长直道中点（发车直道），round 0.1m。
- 产物每条：{id,name,short,width,loop,start}，loop 为 [[x,z],...] 世界坐标。
- 长度比期望值差 ±10% 时打 !! 旗——先人工核对再入库。

用法：.map-cache/venv/bin/python tools/import-nation-tracks.py
"""
import json
import math
import sys
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely.geometry import LineString

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

# world / pbf 域 / bbox（lon0,lat0,lon1,lat1，贴着赛道围墙的紧窗口）/ 期望主环长度 km（提取质量校验）。
# 提取口径（两域实测一致）：主环是 highway=raceway 的 way 段（日本 sport=motor、NZ motor/car_racing），
# karting/motocross 排除；pit lane、迷你环靠里程落选
NZ_PBF = ".map-cache/wellington/new-zealand-latest.osm.pbf"
CIRCUITS = [
    dict(world="japan", id="tsukuba", pbf=".map-cache/japan/kanto-latest.osm.pbf",
         bbox=(139.915, 36.145, 139.940, 36.168), expect_km=2.045, width=12.8,
         name="筑波サーキット", short="筑波"),
    dict(world="japan", id="suzuka", pbf=".map-cache/japan/kansai-latest.osm.pbf",
         bbox=(136.518, 34.830, 136.562, 34.858), expect_km=5.807, width=13,
         name="鈴鹿サーキット", short="铃鹿"),
    dict(world="japan", id="fuji-speedway", pbf=".map-cache/japan/chubu-latest.osm.pbf",
         bbox=(138.900, 35.358, 138.945, 35.384), expect_km=4.563, width=15,
         name="富士スピードウェイ", short="富士速"),
    dict(world="japan", id="okayama", pbf=".map-cache/japan/chugoku-latest.osm.pbf",
         bbox=(134.205, 34.903, 134.242, 34.930), expect_km=3.703, width=13,
         name="岡山国際サーキット", short="冈山"),
    dict(world="nz", id="manfeild", pbf=NZ_PBF,
         bbox=(175.545, -40.245, 175.572, -40.230), expect_km=3.03, width=12,
         name="Manfeild Circuit Chris Amon", short="Manfeild"),
    dict(world="nz", id="pukekohe", pbf=NZ_PBF, region="auckland", layout="历史布局",
         bbox=(174.907, -37.224, 174.931, -37.207), expect_km=2.91, width=12,
         name="Pukekohe Park Raceway · 历史布局", short="Pukekohe"),
    dict(world="nz", id="hampton-downs", pbf=NZ_PBF, region="waikato", layout="National 布局",
         bbox=(175.060, -37.364, 175.087, -37.344), expect_km=2.63, width=12,
         name="Hampton Downs Motorsport Park · National", short="Hampton Downs"),
    dict(world="nz", id="taupo", pbf=NZ_PBF, region="waikato", layout="国际赛道",
         bbox=(176.132, -38.676, 176.155, -38.656), expect_km=3.32, width=12,
         name="Taupō International Motorsport Park", short="Taupō"),
    dict(world="nz", id="ruapuna", pbf=NZ_PBF, region="canterbury", layout="大奖赛布局",
         bbox=(172.469, -43.540, 172.490, -43.523), expect_km=3.33, width=12,
         name="Ruapuna Park · Grand Prix", short="Ruapuna"),
    dict(world="nz", id="highlands", pbf=NZ_PBF, region="otago", layout="GT 布局",
         bbox=(169.151, -45.071, 169.180, -45.049), expect_km=4.1, width=12,
         name="Highlands Motorsport Park · GT", short="Highlands"),
    dict(world="nz", id="teretonga", pbf=NZ_PBF, region="southland",
         bbox=(168.245, -46.451, 168.274, -46.432), expect_km=2.57, width=12,
         name="Teretonga Park", short="Teretonga"),
]

EXCLUDE_SPORTS = {"karting", "motocross", "horse_racing", "cycling", "running", "athletics"}

PROJ = {"japan": ("+proj=aeqd +lat_0=36.5 +lon_0=137.5 +R=6378137 +units=m", (137.5, 36.5)),
        "nz": ("+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m", (172.8, -41.5))}


def collect_tracks(pbf, boxes):
    """紧 bbox 内的赛道 way（任一节点落 bbox 即收）：highway=raceway 或 sport∈{motor,car_racing}。
    铃鹿主环的 2コーナー→S字 接缝是一根 3 节点无名 way——节点数下限必须放到 2，否则环永远缺口。
    hw=None sport=motor 的大闭合 way 也收（铃鹿场界轮廓 7.46km 会混进来，靠「最接近官方里程」落选）。"""
    out = {key: [] for key in boxes}
    BAD_HW = {"footway", "path", "pedestrian", "cycleway", "steps"}

    class Handler(osmium.SimpleHandler):
        def way(self, w):
            t = w.tags
            hw, sp = t.get("highway"), t.get("sport")
            if sp in EXCLUDE_SPORTS or hw in BAD_HW:
                return
            if hw != "raceway" and sp not in ("motor", "car_racing"):
                return
            if len(w.nodes) < 2 or not all(n.location.valid() for n in w.nodes):
                return
            pts = [(n.lon, n.lat) for n in w.nodes]
            for key, (lon0, lat0, lon1, lat1) in boxes.items():
                if any(lon0 <= lo <= lon1 and lat0 <= la <= lat1 for lo, la in pts):
                    out[key].append(dict(id=w.id, sport=sp, name=t.get("name"), pts=pts))

    Handler().apply_file(str(ROOT / pbf), locations=True, idx="flex_mem")
    return out


def assemble_loop(ways, world, expect_km):
    """共享端点 DFS 拼链（带回溯），收集所有闭合环，取长度最接近官方里程者为主环。

    主环在 OSM 里有多种形态：单闭合 way（铃鹿 216 节点全环）、同帧细分段链（筑波 コース2000
    九段共享节点成环）、粗简化轮廓（筑波 19 节点 2.49km——比真环还长，最长环规则会选错）。
    「最接近官方里程」把这类错选全修掉。pit lane / 支线环长度差得远，自然落选。
    """
    segs = []
    for w in ways:
        pts = [(round(x, 1), round(z, 1)) for x, z in (world(*p) for p in w["pts"])]
        segs.append(dict(id=w["id"], pts=pts, a=pts[0], b=pts[-1]))
    by_first, by_last = {}, {}
    for s in segs:
        by_first.setdefault(s["a"], []).append(s)
        by_last.setdefault(s["b"], []).append(s)

    closed = []  # (ring_pts, n_ways, way_ids)
    seen_rings = set()
    expect_m = expect_km * 1000
    HI, LO = expect_m * 1.35, expect_m * 0.65  # 链长预算 / 入选容差（官方里程 ±35%）
    MAX_CHAINS = 2000

    def dfs(seed):
        path = list(seed["pts"])

        def rec(tail, used, plen):
            if len(closed) >= MAX_CHAINS:
                return
            if plen > HI:
                return  # 链超预算：再怎么绕也不可能是 ±35% 容差里的环
            if tail == path[0] and (len(used) >= 2 or len(path) >= 8):
                ring = tuple(path)
                if ring not in seen_rings and LO <= plen <= HI:
                    seen_rings.add(ring)
                    closed.append((list(path), len(used), list(used)))
                return
            if len(used) >= 64:
                return
            cands = [s for d in (by_first, by_last) for s in d.get(tail, ()) if s["id"] not in used]
            for s in cands:
                pts = s["pts"]
                body = pts if pts[0] == tail else list(reversed(pts))
                add = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(body, body[1:]))
                used.append(s["id"])
                path.extend(body)
                rec(path[-1], used, plen + add)
                del path[len(path) - len(body):]
                used.pop()

        rec(path[-1], [seed["id"]], seg_len(path))

    for s in segs:
        dfs(s)
    if not closed:
        raise ValueError("拼不出闭合主环")
    best = min(closed, key=lambda c: abs(seg_len(c[0]) - expect_km * 1000))
    print(f"    闭合环 {len(closed)} 个，选 #{closed.index(best)}："
          f"{seg_len(best[0])/1000:.3f} km / {best[1]} 段 {best[2][:8]}{'…' if best[1] > 8 else ''}")
    return LineString(best[0])


def seg_len(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))


def straight_start(loop, n_pts):
    """最长直道中点：密采样滑窗（~350m），弦长/弧长偏差最小处取中点。"""
    n = n_pts * 4
    fine = [loop.interpolate(i / n, normalized=True) for i in range(n)]
    win = max(8, int(round(350 / (loop.length / n))))
    best_i, best_dev = 0, None
    for i in range(n):
        seg = [fine[(i + k) % n] for k in range(win + 1)]
        chord = math.hypot(seg[-1].x - seg[0].x, seg[-1].y - seg[0].y)
        poly = sum(math.hypot(seg[k + 1].x - seg[k].x, seg[k + 1].y - seg[k].y) for k in range(win))
        dev = 1 - (chord / poly if poly else 0)
        if best_dev is None or dev < best_dev:
            best_dev, best_i = dev, i
    mid = fine[(best_i + win // 2) % n]
    return round(mid.x, 1), round(mid.y, 1)


def main():
    out = {}
    boxes_by_pbf = {}
    for spec in CIRCUITS:
        boxes_by_pbf.setdefault(spec["pbf"], {})[spec["id"]] = spec["bbox"]
    tracks = {}
    for pbf, boxes in boxes_by_pbf.items():
        tracks.update(collect_tracks(pbf, boxes))
    for spec in CIRCUITS:
        proj, origin = PROJ[spec["world"]]
        t = Transformer.from_crs(4326, proj, always_xy=True)
        ex, nx = t.transform(*origin)

        def world(lon, lat):
            e, n = t.transform(lon, lat)
            return e - ex, nx - n

        ways = tracks[spec["id"]]
        sports = {}
        for w in ways:
            sports[w["sport"]] = sports.get(w["sport"], 0) + 1
        loop = assemble_loop(ways, world, spec["expect_km"])
        km = loop.length / 1000
        ratio = km / spec["expect_km"]
        flag = "OK" if 0.9 < ratio < 1.1 else "!!"
        # 弧长均匀重采样（世界坐标米制），round 0.1m
        n_pts = max(32, int(round(loop.length / 8)))
        loop_w = [[round(p.x, 1), round(p.y, 1)] for p in
                  (loop.interpolate(i / n_pts, normalized=True) for i in range(n_pts))]
        start = straight_start(loop, n_pts)
        circuit = dict(id=spec["id"], name=spec["name"], short=spec["short"], width=spec["width"],
                       loop=loop_w, start=list(start))
        for field in ("region", "layout"):
            if field in spec:
                circuit[field] = spec[field]
        out.setdefault(spec["world"], []).append(circuit)
        print(f"[{flag}] {spec['id']:14s} 主环 {km:6.3f} km（期望 {spec['expect_km']}，比 {ratio:.3f}）"
              f" {len(loop_w)} 点 · start={start} · sport 统计 {sports}")

    lines = [
        "// 全国世界赛道注入（真实位置）：中心线 © OpenStreetMap 贡献者 (ODbL)，",
        "// 由 tools/import-nation-tracks.py 从 Geofabrik 域包提取 sport=motor_racing 主环，",
        "// 按各注册表 aeqd（与 src/data/{japan,nz}.js *_AEQ 同帧）变换为世界坐标（x 东正 / z 南正）。",
        "// start=最长直道中点（发车直道）。重生成：.map-cache/venv/bin/python tools/import-nation-tracks.py",
        "const NATION_TRACKS=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";",
    ]
    dst = ROOT / "src" / "data" / "nation-tracks.js"
    dst.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"写出 {dst}（{dst.stat().st_size / 1024:.0f} KB）")


if __name__ == "__main__":
    main()
