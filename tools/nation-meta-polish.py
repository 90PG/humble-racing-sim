"""刷新全国分区的菜单卡素材（meta 的 preview + outline），不重跑整包导入。

用户反馈（2026-12-11）：①缩略图区划轮廓边缘失真——简化后均匀跳过顶点会截掉拐角，现按
菜单图像素大小用保拓扑简化，默认误差小于 0.35px；注册表可为特定区域设更严的 outlineTolerancePx；②NZ 卡面路网 rank≤2 只剩一两条干线孤线 → 注册表 previewRank
（nz=5 铺乡道，jp=2 维持）。内部道路本身允许适度简化——preview 的 200m 抽稀口径不动，
动的只是入选档位与轮廓精度。

用户反馈（2026-12-12）：③島嶼県卡画的是跨海行政境界（沖縄=一坨圆包）——outline 改按
**海岸线陆地剪影**（natural=coastline 合环成面 ∩ 本区行政界，多环=诸岛；环面积/环数注册表
coastMinAreaM2/coastMaxRings 可调）。outline 变成环列表（outline[0]=最大环，旧单环消费方
天然兼容）并记 outlineMode=coastline/admin。海岸线源=注册表顶层 coastlinePbf 指向的全国单文件 pbf
（md5 校验通过才采用）；未就绪时池化 cacheDir 下全部分域包——各包在域界海上切环，但
全量并集后线段互补，全局 polygonize 与单文件等价（实测域包单包会丢跨域大岛主面）。
无 pbf 或无交集时回退行政界 outline（不比现状差）。

从已落盘的包（maps/<prefix>-<id>.gz）解出 roads/limits 重建这两个字段，其余 meta 字段
（含 packBytes——IndexedDB 缓存键口径）原样保留。跑完接
`node tools/japan-index.js --registry <reg> --out src/data/<key>.js` 重生成索引 js。

用法：.map-cache/venv/bin/python tools/nation-meta-polish.py --registry tools/nz-regions.json [--id waikato ...]
"""
import argparse
import gzip
import importlib.util
import json
from pathlib import Path

from shapely.geometry import Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("import_japan", ROOT / "tools" / "import-japan.py")
IJ = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(IJ)


def coast_pbf_paths(reg):
    """海岸线源 pbf 列表：优先注册表 coastlinePbf 全国单文件（md5 校验通过才算可用）；
    未就绪时池化 cacheDir 下全部分域包——各包在域界切环，但全量并集互补，全局
    polygonize 与单文件等价（见 import-japan.coastline_faces）。"""
    import hashlib
    single = reg.get("coastlinePbf") and ROOT / reg["coastlinePbf"]
    if single and single.exists():
        md5_file = Path(str(single) + ".md5")
        if md5_file.exists():
            h = hashlib.md5()
            with open(single, "rb") as fh:
                for chunk in iter(lambda: fh.read(1 << 22), b""):
                    h.update(chunk)
            if h.hexdigest() == md5_file.read_text().split()[0]:
                return [single]
        print(f"[{single.name}] md5 未过/缺失（下载未完成？）→ 池化分域包", flush=True)
    # 排除 coastlinePbf 自身：未完成的下载是截断 pbf，解析会在文件尾抛异常
    return sorted(p for p in (ROOT / ".map-cache" / reg["cacheDir"]).glob("*-latest.osm.pbf")
                  if p.name != single.name)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--registry", required=True)
    ap.add_argument("--source", type=Path, help="Use the same verified PBF as the road import")
    ap.add_argument("--id", action="append", default=None, help="只刷指定区（可重复）；缺省全量")
    ap.add_argument("--admin-outline", action="store_true", help="强制行政界轮廓（跳过海岸线提取）")
    args = ap.parse_args()
    reg = json.loads(Path(args.registry).read_text(encoding="utf-8"))
    IJ.configure(str(ROOT / args.registry))
    cache = ROOT / ".map-cache" / reg["cacheDir"]
    max_rank = reg.get("previewRank", 2)
    face_cache = {}  # pbf 路径 → (faces, diag)：同域包的県共用一次扫描
    for p in reg["prefectures"]:
        if args.id and p["id"] not in args.id:
            continue
        pack_path = ROOT / "maps" / f"{reg['filePrefix']}-{p['id']}.gz"
        meta_path = cache / f"{p['id']}.meta.json"
        if not pack_path.exists() or not meta_path.exists():
            print(f"[{p['id']}] 缺包或 meta，跳过")
            continue
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        blob = gzip.decompress(pack_path.read_bytes())
        data = IJ.pack_codec.decode_pack(blob) if blob[:4] == b"RCPK" else json.loads(blob)
        limits = data.get("limits") or []
        playable = unary_union([Polygon([tuple(pt) for pt in ring]) for ring in limits]) if limits else None
        preview = IJ.preview_rows(data["roads"], cap=reg.get("previewCap", 420), polygon=playable, max_rank=max_rank)
        tol = p.get("outlineTolerancePx", reg.get("outlineTolerancePx", 0.35))
        rings, mode, coast_diag = [], "admin", ""
        faces = None
        if not args.admin_outline and playable is not None:
            pbf_paths = [args.source] if args.source else coast_pbf_paths(reg)
            if pbf_paths:
                key = tuple(pbf_paths)
                if key not in face_cache:
                    print(f"[海岸线提取] {'+'.join(p.name for p in pbf_paths)}（一次性）…", flush=True)
                    face_cache[key] = IJ.coastline_faces(pbf_paths)
                faces, coast_diag = face_cache[key]
                rings = IJ.coastline_rings(faces, playable, tolerance_px=tol,
                                           min_area_m2=reg.get("coastMinAreaM2", 2_000_000),
                                           max_rings=reg.get("coastMaxRings", 12))
                if rings:
                    mode = "coastline"
            else:
                coast_diag = "缺 pbf"
        if not rings:
            rings = IJ.outline_flat(limits, tol) if limits else []
            if coast_diag:
                note = coast_diag if isinstance(coast_diag, str) else \
                    f"{coast_diag['ways']} ways/{coast_diag['openWays']} 开环/{coast_diag['faces']} 面无交集"
                mode = f"admin（{note}）"
        old_rows, old_pts = len(meta.get("preview", [])), 0
        if meta.get("outline"):
            old_pts = len(meta["outline"][0]) // 2
        meta["preview"] = preview
        meta["outline"] = rings
        meta["outlineMode"] = mode
        meta_path.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
        pts = sum(len(r) // 2 for r in rings)
        detail = f"{len(rings)} 环 {pts} 点" if rings else "0 点"
        print(f"[{meta.get('name', p['id'])}] preview {old_rows}→{len(preview)} 行（rank≤{max_rank}，"
              f"{sum((len(r)-1)//2 for r in preview)} 点）· outline {old_pts}→{detail} [{mode}]")


if __name__ == "__main__":
    main()
