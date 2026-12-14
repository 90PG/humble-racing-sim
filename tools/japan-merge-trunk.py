"""Merge per-region trunk parts (maps/jp-trunk-<region>.part.gz) into the nationwide maps/jp-trunk.gz.

Geofabrik 域界=県界，跨域 way 在相邻域包里整条重复出现 → 按 OSM way id 去重即得无裁剪全国干线；
names 跨域重排、県界/place 按名去重、全国 bounds 与 rank≤1 preview 在合并后的全量 road rows 上现算。
"""
import gzip
import json
import math
import sys
from pathlib import Path

from shapely.geometry import LineString

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pack_codec  # noqa: E402  RCPK 二进制容器（与 061-japan.js 解码器对齐）
# import-japan.py 文件名带连字符不能常规 import，按路径装载共享其工具
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location("japan_common", ROOT / "tools" / "import-japan.py")
_japan_common = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_japan_common)
preview_rows, sort_spatial = _japan_common.preview_rows, _japan_common.sort_spatial
_spec_t = importlib.util.spec_from_file_location("japan_terrain_m", ROOT / "tools" / "japan-terrain.py")
_terrain_m = importlib.util.module_from_spec(_spec_t)
_spec_t.loader.exec_module(_terrain_m)
write_gzip = pack_codec.write_pack  # noqa: E402  # 干线同样走 RCPK（26MB JSON → ~14MB 二进制，解单文件 25MB 线）

TRUNK_LIMIT = 25 * 1024 * 1024


def main():
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--glob", default="jp-trunk-*.part.gz", help="干线分域 part 的 glob（默认日本）")
    parser.add_argument("--out", default="jp-trunk.gz", help="合并输出文件名（maps/ 下）")
    parser.add_argument("--cache-dir", default="japan", help=".map-cache/ 下的元数据目录")
    parser.add_argument("--id", default="jp-trunk", help="干线包内 id")
    parser.add_argument("--expected-districts", type=int, default=47, help="県界预期数量（新西兰=16）")
    args = parser.parse_args()
    parts = sorted((ROOT / "maps").glob(args.glob))
    if len(parts) < 8:
        print(f"警告：只找到 {len(parts)} 个域 part（应为 8）：{[p.name for p in parts]}")
    roads, districts, places = [], {}, {}
    seen_ways = set()
    names = []
    name_ids = {}
    for part_path in parts:
        part = json.loads(gzip.decompress(part_path.read_bytes()))
        kept = 0
        for row in part["roads"]:
            if row[0] in seen_ways:
                continue  # 跨域重复：先到先得（相邻域同一 OSM way）
            seen_ways.add(row[0])
            name = part["names"][row[1]]
            if name not in name_ids:
                name_ids[name] = len(names)
                names.append(name)
            row[1] = name_ids[name]
            roads.append(row)
            kept += 1
        for name, bounds, rings in part["districts"]:
            if name in districts:
                continue  # 跨域重复県界：先到先得
            # 県界环 1/2 抽点：环是扁平 [x,z,x,z,…]，必须按「点」抽（每 4 个数留前 2 个），
            # 直接 r[::2] 会把 z 全丢掉、47 环变成一维 x 值序列——cityInside 边界判定全废
            districts[name] = [name, bounds,
                               [[v for i in range(0, len(r) - 1, 4) for v in (r[i], r[i + 1])] for r in rings]]
        for name, x, z, pop in part["places"]:
            key = (round(x / 400), round(z / 400))
            if key not in places or pop > places[key][3]:
                places[key] = [name, x, z, pop]
        print(f"  {part_path.name}: {kept:,}/{len(part['roads']):,} 段（跨域重复 {len(part['roads'])-kept:,}）")
    if len(districts) != args.expected_districts:
        print(f"警告：県界只装配出 {len(districts)}/{args.expected_districts}——缺的域 part 或窗口配置问题")
    # part 里的 rows 已是序列化后的扁平点格式（[x,z,...]），importer 的 sort_spatial 吃的是嵌套点格式——这里按同 key 直排
    roads.sort(key=lambda r: (math.floor(r[-1][0] / 200), math.floor(r[-1][1] / 200), r[0]))
    # 全国可玩范围 = 47 県界并集（cityInside 边界判定与 bigmap 边界描画共用；500m 简化控体量）
    # 城市边界行是扁平 [x,z,...]；转成 cityInside 期望的 [[x,z],...] 环，每県取最大外环
    limits = []
    for name, _b, rings in districts.values():
        best = max(rings, key=len)
        pairs = list(zip(best[0::2], best[1::2]))
        simple = LineString(pairs).simplify(500)
        coords = list(simple.coords)
        limits.append([[round(x), round(z)] for x, z in coords])

    def cull_flat(pts, min_d):
        # 干线扁平行保关键点抽稀：端点与带 node key 的焊点永不动，其余点距上一保留点 <min_d 剔除
        # （与県包 rank≥3 抽稀同口径；运行时干线按 29m 重采样，源点抽到 22m 档几何不可见）
        if min_d <= 0 or len(pts) <= 8:
            return pts
        out = pts[:4]
        lx, lz = pts[0], pts[1]
        for i in range(4, len(pts) - 4, 4):
            if pts[i + 3] or (pts[i] - lx) ** 2 + (pts[i + 1] - lz) ** 2 >= min_d * min_d:
                out += pts[i:i + 4]
                lx, lz = pts[i], pts[i + 1]
        out += pts[-4:]
        return out

    def build(sparse_m):
        rs = [r[:7] + [cull_flat(r[7], sparse_m)] for r in roads]
        all_x = [v for r in rs for v in r[-1][0::4]]
        all_z = [v for r in rs for v in r[-1][1::4]]
        bnds = [round(min(all_x)), round(min(all_z)), round(max(all_x)), round(max(all_z))]
        prev = preview_rows(rs, cap=900)
        d = {"v": 1, "trunk": True, "id": args.id, "bounds": bnds,
             "names": names, "roads": rs, "preview": prev, "limits": limits,
             "districts": sorted(districts.values(), key=lambda d_: d_[0]),
             "places": sorted(places.values(), key=lambda p: -p[3])}
        size = pack_codec.pack_size(d)
        return d, bnds, prev, size

    # 尺寸自适应阶梯：全国 rank≤2 源点密（OSM 节点 5~15m），逐档加深抽稀压进 25MB 部署线；
    # 阶梯到底仍超限才报错（再往下就真得砍 rank2 或提运行时步长）
    data = bounds = preview = size = None
    used = None
    for sparse_m in (0, 10, 14, 18, 22):
        data, bounds, preview, size = build(sparse_m)
        used = sparse_m
        if size <= TRUNK_LIMIT:
            break
    if size > TRUNK_LIMIT:
        raise RuntimeError(f"干线包 {size/1048576:.1f} MB 超 25MB（22m 抽稀到底）——砍 rank2 或降采样后重跑")
    if used:
        kept = sum(1 for r in data["roads"] for _ in r[-1][::4])
        raw = sum(1 for r in roads for _ in r[-1][::4])
        print(f"  尺寸自适应：干线抽稀 {used}m（点 {raw:,}→{kept:,}）")
    out = ROOT / "maps" / args.out
    write_gzip(out, data)
    meta_path = ROOT / ".map-cache" / args.cache_dir / "trunk.meta.json"
    meta_path.parent.mkdir(parents=True, exist_ok=True)
    meta_path.write_text(json.dumps({"id": "trunk", "bounds": bounds, "roads": len(roads),
        "places": len(places), "districts": len(districts), "preview": len(preview),
        "packBytes": out.stat().st_size}, ensure_ascii=False), encoding="utf-8")
    print(f"全国干线 {len(roads):,} 段 / {len(districts)} 県界 / {len(places)} city · "
          f"{size/1048576:.1f} MB → {out.name}")


if __name__ == "__main__":
    main()
