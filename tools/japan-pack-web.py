#!/usr/bin/env python3
"""部署瘦身包（.zcode-site/web-packs/）：全国県/区包的部署期后处理，maps/ 原包不动。

只服务 `build.js --web` 部署通道——公开站点（ZCode Sites）部署包上限 200MB，装不下
日本全国+新西兰全国的原包（227.9MB，见 tools/japan-map.md 部署适配段）。瘦身只动
「视觉丝带密度」，不动路网连通性：
  · 顶点抽稀复用 import-japan.py 的 serialize_rows（rank≥3 才抽；端点与带 node key 的
    焊点永不动；rank≤2 干线保真）——客户端反正按 12~19m 重采样建路网采样，包里 2.4~4m
    密度只影响渲染丝带；6m 抽稀后视觉差异在行驶视角不可辨。
  · 可选加压（默认关，全量超预算时由 build-site-stage 报错提示手动开）：rank>N 的低等级
    路只留发车圈半径内（圈心=包 meta 的 start，即県厅/区域中心）；小楼剪除。
  · 干线（*-trunk.gz）与全国 DEM（*-dem-900.gz）永不进本工具——全国连通性与地形保真，
    build --web 直接回落 maps/ 原包。
输出 v2 空间块容器（encode_pack block=8000，与 japan-pack-block.py 部署口径一致），
gzip -9 mtime=0。manifest.json 记录 源md5+参数 → 产物字节数：build.js --web 据此把
页面索引里的 packBytes 同步改掉（PACK_REV 缓存键随内容轮换，否则老访客 IndexedDB
永远命中旧包），并按 源md5+参数 命中缓存跳过重跑。

用法（venv python——serialize_rows 依赖 import-japan 的 shapely 环境）：
    .map-cache/venv/bin/python tools/japan-pack-web.py --all
    .map-cache/venv/bin/python tools/japan-pack-web.py maps/jp-tokyo.gz --sparse 10
"""
import argparse
import gzip
import hashlib
import json
import math
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from pack_codec import decode_pack, encode_pack, pack_gz  # noqa: E402
# import-japan.py 文件名带连字符不能常规 import，按路径装载共享其 serialize_rows（同 japan-terrain.py 口径）
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location("japan_common", ROOT / "tools" / "import-japan.py")
_japan_common = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_japan_common)
serialize_rows = _japan_common.serialize_rows

BLOCK = 8000  # v2 空间块边长：与 japan-pack-block.py 的部署默认一致（运行时窗口解码按块取）


def source_md5(path):
    h = hashlib.md5()
    h.update(path.read_bytes())
    return h.hexdigest()


def trim_pack(src, dst, sparse, lod_rank, lod_radius, bld_min_h, bld_radius):
    blob = gzip.decompress(src.read_bytes())
    data = decode_pack(blob)
    names = data.get("names")
    if not names:
        raise SystemExit(f"{src.name}: 包 meta 缺 names——nameIdx 无法落回名字串")
    center = data.get("start") or [0, 0]
    cx, cz = center[0], center[1]

    roads_before = len(data["roads"])
    before_v = sum(len(r[7]) for r in data["roads"]) // 4
    rows = []
    for r in data["roads"]:
        pts = r[7]
        quads = [pts[i:i + 4] for i in range(0, len(pts), 4)]
        row = [r[0], names[r[1]] if r[1] < len(names) else "", r[2], r[3], r[4], r[5], r[6], quads]
        if lod_rank and r[4] > lod_rank:
            if not any((p[0] - cx) ** 2 + (p[1] - cz) ** 2 < lod_radius ** 2 for p in quads):
                continue
        rows.append(row)

    blds = data.get("buildings") or []
    bld_before = len(blds)
    if bld_min_h:
        r2 = bld_radius ** 2
        blds = [b for b in blds if b[4] >= bld_min_h or (b[0] - cx) ** 2 + (b[1] - cz) ** 2 < r2]

    new_names, flat = serialize_rows(rows, sparse)
    after_v = sum(len(f[7]) for f in flat) // 4

    data["names"] = new_names
    data["roads"] = flat
    data["buildings"] = blds

    out = pack_gz(data, 9, BLOCK)

    # 自检：产物可解码、条数/地形/框界一致
    chk = decode_pack(gzip.decompress(out))
    assert len(chk["roads"]) == len(flat), f"{src.name}: 路条数回读不符"
    assert len(chk.get("buildings") or []) == len(blds), f"{src.name}: 建筑条数回读不符"
    assert len(chk.get("elevData") or []) == len(data.get("elevData") or []), f"{src.name}: 地形格长度回读不符"
    assert chk["bounds"] == data["bounds"], f"{src.name}: bounds 回读不符"

    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_bytes(out)
    return {
        "srcBytes": src.stat().st_size, "srcMd5": source_md5(src),
        "dstBytes": len(out),
        "roads": len(flat), "roadsBefore": roads_before,
        "buildings": len(blds), "buildingsBefore": bld_before,
        "vertices": after_v, "verticesBefore": before_v,
        "params": {"sparse": sparse, "lodRank": lod_rank, "lodRadius": lod_radius,
                   "bldMinH": bld_min_h, "bldRadius": bld_radius, "block": BLOCK},
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("sources", nargs="*", type=Path, help="maps/*.gz（缺省用 --all 的族分组）")
    ap.add_argument("--all", action="store_true", help="全部県/区包（trunk 与 dem-900 永不进本工具）")
    ap.add_argument("--sparse", type=float, default=6.0, help="顶点抽稀步长 m（rank≥3；默认 6）")
    ap.add_argument("--lod-rank", type=int, default=0, help="rank>此值的路只留发车圈半径内（0=关）")
    ap.add_argument("--lod-radius", type=float, default=12000.0, help="发车圈半径 m（配合 --lod-rank）")
    ap.add_argument("--bld-min-h", type=float, default=0, help="建筑最低高度 m，低于且在圈外剪除（0=关）")
    ap.add_argument("--bld-radius", type=float, default=6000.0, help="建筑保留圈半径 m（配合 --bld-min-h）")
    ap.add_argument("--out", type=Path, default=ROOT / ".zcode-site" / "web-packs")
    ap.add_argument("--force", action="store_true", help="忽略 manifest 缓存强制重跑")
    a = ap.parse_args()

    if a.all:
        maps = ROOT / "maps"
        a.sources = sorted(p for p in list(maps.glob("jp-*.gz")) + list(maps.glob("nz-*.gz"))
                           if not p.name.endswith(("trunk.gz", "dem-900.gz", "part.gz")))
    if not a.sources:
        ap.error("没有输入包：给 maps/*.gz 或 --all")

    manifest_path = a.out / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    params_key = json.dumps({"sparse": a.sparse, "lodRank": a.lod_rank, "lodRadius": a.lod_radius,
                             "bldMinH": a.bld_min_h, "bldRadius": a.bld_radius, "block": BLOCK},
                            sort_keys=True)

    total_in = total_out = 0
    for src in a.sources:
        dst = a.out / src.name
        md5 = source_md5(src)
        cached = manifest.get(src.name)
        if cached and not a.force and cached.get("srcMd5") == md5 and cached.get("paramsKey") == params_key \
                and dst.exists() and dst.stat().st_size == cached.get("dstBytes"):
            total_in += cached["srcBytes"]
            total_out += cached["dstBytes"]
            print(f"  {src.name}: 缓存命中 {cached['dstBytes']/1048576:.1f} MB")
            continue
        t0 = time.time()
        info = trim_pack(src, dst, a.sparse, a.lod_rank, a.lod_radius, a.bld_min_h, a.bld_radius)
        info["paramsKey"] = params_key
        manifest[src.name] = info
        total_in += info["srcBytes"]
        total_out += info["dstBytes"]
        print(f"  {src.name}: {info['srcBytes']/1048576:.1f} → {info['dstBytes']/1048576:.1f} MB "
              f"(顶点 {info['verticesBefore']:,}→{info['vertices']:,}, 路 {info['roads']:,}, "
              f"楼 {info['buildingsBefore']:,}→{info['buildings']:,}) {time.time()-t0:.1f}s")
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=0))
    print(f"web-packs 完成：{total_in/1048576:.1f} → {total_out/1048576:.1f} MB（{len(a.sources)} 包）→ {a.out}")


if __name__ == "__main__":
    main()
