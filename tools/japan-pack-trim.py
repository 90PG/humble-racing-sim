"""県包部署适配后处理：区划线抽稀 + 地形格降采样（不改路网/建筑/LOD，仅压元数据与高程）。

背景（v74）：47 県包 RCPK 全量 184.6 MiB，而 zcode-site 单站压缩上限 200 MiB——固定开销
（单城/新西兰/HTML ~29.5 MiB）与全国干线 18.2 MiB 之后，県包只能占 ~152 MiB。两处冗余：
1) 市区町村区划（admin_level=10）环按 OSM 全分辨率存，47 県合计 67.6 MB JSON，但运行时只做
   HUD 区名判定（点在多边形内）——250m 简化后环点数只剩 1/20，视觉与判定无感。
2) 180m 地形格是 3×3 平滑后再降采样的产物，2× 再降采样（360m）仍远细于 900m 全国兜底，
   路高由 N.terrain 双线性采样，格距 360m 下坡形变化在驾驶尺度不可辨。

用法（在 124/79 的 ~/racer-build 下）：
    venv/bin/python tools/japan-pack-trim.py --src maps --dst maps-final \
        --meta-dir .map-cache/japan --tolerance 250 --terrain-stride 2
README：hokkaido/kagoshima 的 Copernicus 瓦片离线缺失 → 无 180m 格，直接走 jp-dem-900。
"""
import argparse
import glob
import gzip
import json
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import pack_codec  # noqa: E402

from shapely.geometry import LineString  # noqa: E402

TOL = 250
STRIDE = 2


def simplify_ring(flat, tol):
    if len(flat) < 12:
        return flat
    pts = list(zip(flat[0::2], flat[1::2]))
    if pts[0] != pts[-1]:
        pts.append(pts[0])
    s = LineString(pts).simplify(tol, preserve_topology=False)
    out = [round(v) for x, z in s.coords for v in (x, z)]
    return out if len(out) >= 12 else flat


def one(path, dst, meta_dir, tol, stride):
    name = os.path.basename(path)
    pid = name.rsplit("-", 1)[-1].rsplit(".", 1)[0]
    blob = gzip.decompress(open(path, "rb").read())
    if blob[:4] != pack_codec.MAGIC:
        return None
    d = pack_codec.decode_pack(blob)
    for rec in d.get("districts") or []:
        rec[2] = [simplify_ring(r, tol) for r in rec[2]]
    used_stride = 1
    g, e = d.get("elevGrid"), d.get("elevData")
    if g and e and stride > 1:
        x0, z0, step, nx, nz, baseline = g
        nx2, nz2 = nx // stride, nz // stride
        e2 = []
        for r in range(nz2):
            o = (r * stride) * nx
            e2.extend(e[o:o + nx2 * stride:stride])
        d["elevGrid"] = [x0, z0, step * stride, nx2, nz2, baseline]
        d["elevData"] = e2
        used_stride = stride
    sz = pack_codec.write_pack(pathlib.Path(dst) / name, d)
    mp = os.path.join(meta_dir, pid + ".meta.json")
    if os.path.exists(mp):
        meta = json.load(open(mp))
        meta["packBytes"] = sz
        if used_stride > 1:
            meta["terrainStep"] = (meta.get("terrainStep") or 180) * used_stride
        json.dump(meta, open(mp, "w"), ensure_ascii=False)
    return (name, os.path.getsize(path), sz)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--src", default="maps")
    ap.add_argument("--dst", default="maps-final")
    ap.add_argument("--meta-dir", default=".map-cache/japan")
    ap.add_argument("--tolerance", type=float, default=TOL)
    ap.add_argument("--terrain-stride", type=int, default=STRIDE)
    ap.add_argument("--workers", type=int, default=10)
    args = ap.parse_args()
    os.makedirs(args.dst, exist_ok=True)
    files = [p for p in sorted(glob.glob(os.path.join(args.src, "jp-*.gz")))
             if "trunk" not in p and "dem-900" not in p]
    from concurrent.futures import ProcessPoolExecutor
    tb = ta = 0
    with ProcessPoolExecutor(args.workers) as ex:
        futs = [ex.submit(one, p, args.dst, args.meta_dir, args.tolerance, args.terrain_stride)
                for p in files]
        for f in futs:
            res = f.result()
            if not res:
                continue
            tb += res[1]
            ta += res[2]
            print("%8.2f -> %7.2f MiB  %s" % (res[1] / 1048576, res[2] / 1048576, res[0]), flush=True)
    print("TOTAL %d packs: %.2f -> %.2f MiB" % (len(files), tb / 1048576, ta / 1048576))


if __name__ == "__main__":
    main()
