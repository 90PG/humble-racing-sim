"""全国包空间分块（RCPK v1 → v2）：把已生成的县包/干线包重编码成 8km 空间块。

背景（v80）：v1 包整包解成 JS 数字数组，4 县驻留窗就要 ~440MB 堆（干线一个包 220MB）——
首载在低内存 webview 里直接 OOM 重载。v2 在包内按 8km 格分块、块表带足迹 bbox，运行时只解
玩家建图窗口（默认 20km）相交的块：同一驻留窗解码量降到 ~1/5，且块足迹保证跨窗口道路完整
（路几何穿过查询框 ⇒ 所在块足迹必相交 ⇒ 必被选中）。

块内每条路/建筑只出现一次（不复制），所以包体基本不变（实测 gzip ±0.5%）。

用法（有 v1 成品包的机器上；不需要 osmium/网络）：
    python3 -I tools/japan-pack-block.py --src maps --dst maps-blocked --block 8000 --workers 6
    # 校验：解 v2 全量后再与 v1 逐行比对（见 --verify）
"""
import argparse
import glob
import gzip
import json
import os
import pathlib
import sys
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import pack_codec  # noqa: E402

SKIP = ("dem-900",)


def one(args):
    src, dst, block, verify = args
    name = os.path.basename(src)
    blob = gzip.decompress(open(src, "rb").read())
    if blob[:4] != pack_codec.MAGIC:
        return (name, os.path.getsize(src), os.path.getsize(src), "skip(not RCPK)")
    if blob[4] == pack_codec.VERSION_SECTOR:
        d = pack_codec.decode_pack(blob)
        was = "v2"
    else:
        d = pack_codec.decode_pack(blob)
        was = "v1"
    out = pathlib.Path(dst) / name
    size = pack_codec.write_pack(out, d, block)
    note = was
    if verify:
        back = pack_codec.decode_pack(gzip.decompress(out.read_bytes()))
        a = {r[0]: r for r in d["roads"]}
        b = {r[0]: r for r in back["roads"]}
        ok_roads = a == b and len(back["roads"]) == len(d["roads"])
        ok_blds = sorted(map(tuple, d["buildings"])) == sorted(map(tuple, back["buildings"]))
        note += (" verify-ok" if ok_roads and ok_blds else " VERIFY-FAIL")
    return (name, os.path.getsize(src), size, note)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--src", default="maps")
    ap.add_argument("--dst", default="maps-blocked")
    ap.add_argument("--block", type=int, default=8000, help="块边长（米），默认 8000")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--verify", action="store_true", help="重解一遍逐行比对（慢，发布前跑一次）")
    args = ap.parse_args()
    os.makedirs(args.dst, exist_ok=True)
    files = [p for p in sorted(glob.glob(os.path.join(args.src, "jp-*.gz")))
             if not any(s in p for s in SKIP)]
    tb = ta = 0
    fails = []
    with ProcessPoolExecutor(args.workers) as ex:
        jobs = [ex.submit(one, (p, args.dst, args.block, args.verify)) for p in files]
        for f in jobs:
            name, b, a, note = f.result()
            tb += b
            ta += a
            print("%9.2f -> %9.2f MiB  %-22s %s" % (b / 1048576, a / 1048576, name, note), flush=True)
            if "FAIL" in note:
                fails.append(name)
    print("TOTAL %d files: %.2f -> %.2f MiB (%+.2f%%)" %
          (len(files), tb / 1048576, ta / 1048576, (ta / tb - 1) * 100 if tb else 0))
    if fails:
        raise SystemExit("校验失败: " + ", ".join(fails))


if __name__ == "__main__":
    main()
