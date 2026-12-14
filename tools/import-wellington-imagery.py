"""Bake Wellington aerial imagery (Esri World Imagery) into src/data/wellington-imagery.js.

四层金字塔，运行时（063-imagery.js）按覆盖取最优层贴到地形瓦片与远景底图：
  z19 核心（CBD+Te Aro+Mt Victoria+Oriental Bay+Thorndon ≈ 0.22 m/px）
  z17 城区（建筑密度掩膜自动圈出全部建成区 ∪ 干线走廊内带）
  z16 干线走廊（rank≤2 道路 220 m 缓冲，乡段）
  z14 全域（整个可玩区兜底）

掩膜不手绘：城区从地图包的建筑密度栅格自动生成（阈值+闭运算+膨胀一格），干线走廊从包内
rank≤2 道路折线缓冲（游戏米真实距离，再统一变换到 EPSG:3857 数瓦片）。瓦片缓存
.map-cache/wellington/imagery/，支持断点续跑。

影像来源：Esri World Imagery（Wellington 城区影像本身为 LINZ 正射影像再分发）
© Esri, Maxar, Earthstar Geographics and the GIS User Community。
"""
import argparse
import base64
import io
import json
import re
import sys
import time
import gzip
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely.geometry import LineString, box as sbox
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
BUCKET = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
MERC_N = 40075016.685578496
REGION = (-13665, -38128, 43750, 16514)  # WELLINGTON_BOUNDS（+400m margin 数瓦片时加）
# z19 核心（CBD dense 框 x∈[-900,1300],z∈[-1400,800] 外扩一圈 + Thorndon + Oriental Bay）
CORE = [(-900, -1300, 1300, 1200), (100, -1900, 700, -1300), (300, -500, 1100, 150)]
URBAN_MIN_BLD = 6        # z17 瓦片内建筑中心数 ≥ N 视为建成区
CORRIDOR_RANK = 2        # rank≤2 = motorway/trunk/primary
CORRIDOR_WIDE = 220.0    # z16 走廊缓冲（真实米）
CORRIDOR_TIGHT = 120.0   # z17 追加的内带缓冲（真实米）
PATCH_STEP = {14: 64, 16: 128, 17: 256, 19: 512}  # 运行时近瓦片贴片画布尺寸
# 预算对齐：50MB 原始 ≈ 67MB base64，+28MB 基座（数据+双 DEM+引擎）≈ 95MB 构建上限
WEBP_QUALITY = 78
# 双档输出：web 档全质（部署站没有总量预算，只有单文件 ≤25MB，行块切片已处理）；compact 档给单文件 HTML
PROFILES = {
    'web': {'budget': 170 * 1024 * 1024, 'quality': {19: 78, 17: 78, 16: 78, 14: 78}, 'scale': {}},
    'compact': {'budget': 46 * 1024 * 1024, 'quality': {19: 74, 17: 56, 16: 58, 14: 58}, 'scale': {17: 168, 16: 112, 14: 64}},
}

GAME_TO_LL = Transformer.from_crs(32660, 4326, always_xy=True)
EAST, NORTH = Transformer.from_crs(4326, 32660, always_xy=True).transform(174.7762, -41.2865)
LL_TO_MERC = Transformer.from_crs(4326, 3857, always_xy=True)


def game_to_merc_pts(coords):
    """[(x,z)...] 游戏米 → [(mx,my)...] EPSG:3857（北为正）。"""
    xs = [c[0] + EAST for c in coords]
    zs = [NORTH - c[1] for c in coords]
    lons, lats = GAME_TO_LL.transform(xs, zs)
    mxs, mys = LL_TO_MERC.transform(lons, lats)
    return list(zip(mxs, mys))


def game_box(x0, z0, x1, z1):
    corners = game_to_merc_pts([(x0, z0), (x1, z0), (x1, z1), (x0, z1)])
    return sbox(min(c[0] for c in corners), min(c[1] for c in corners),
                max(c[0] for c in corners), max(c[1] for c in corners))


def game_line(coords):
    return LineString(game_to_merc_pts(coords))


def band_tiles(z, geom):
    """EPSG:3857 几何 → 相交瓦片集合（slippy 约定：tx 从 lon=-180 起，ty 从北极起）。"""
    scale = MERC_N / (1 << z)
    minx, miny, maxx, maxy = geom.bounds
    tx0, tx1 = int(np.floor((minx + MERC_N / 2) / scale)), int(np.ceil((maxx + MERC_N / 2) / scale))
    ty0 = int(np.floor((MERC_N / 2 - maxy) / scale))
    ty1 = int(np.ceil((MERC_N / 2 - miny) / scale))
    tiles = set()
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            x_west = tx * scale - MERC_N / 2
            y_north = MERC_N / 2 - ty * scale
            if geom.intersects(sbox(x_west, y_north - scale, x_west + scale, y_north)):
                tiles.add((tx, ty))
    return tiles


def load_pack():
    text = (ROOT / "src/data/wellington.js").read_text(encoding="utf-8")
    payload = "".join(m for m in re.findall(r'"([A-Za-z0-9+/=]{4000,})"', text))
    return json.loads(gzip.decompress(base64.b64decode(payload)))


def urban_tiles(pack, z):
    """建筑中心栅格 → 建成区瓦片集合（阈值 + 闭运算 + 膨胀一格）。"""
    scale = MERC_N / (1 << z)
    xs, ys = [], []
    for b in pack["buildings"]:
        mx, my = game_to_merc_pts([(b[0], b[1])])[0]
        xs.append(int((mx + MERC_N / 2) // scale))
        ys.append(int((MERC_N / 2 - my) // scale))
    xs, ys = np.array(xs), np.array(ys)
    x0, y0 = int(xs.min()), int(ys.min())
    grid = np.zeros((int(ys.max()) - y0 + 1, int(xs.max()) - x0 + 1), dtype=np.int32)
    np.add.at(grid, (ys - y0, xs - x0), 1)
    kept = grid >= URBAN_MIN_BLD
    for _ in range(2):  # 闭运算：低密度格若四邻有 ≥3 个建成格也纳入（商业街面建筑稀疏）
        n = np.zeros_like(grid)
        n[1:-1, 1:-1] = kept[:-2, 1:-1] + kept[2:, 1:-1] + kept[1:-1, :-2] + kept[1:-1, 2:]
        kept |= n >= 3
    print(f"城区掩膜：{int(kept.sum()):,} 瓦片 @ z17（建筑 {len(pack['buildings']):,} 栋）")
    return {(x0 + cx, y0 + rz) for rz, cx in zip(*np.nonzero(kept))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / ".map-cache/wellington/imagery")
    parser.add_argument("--output", type=Path, default=ROOT / "src/data/wellington-imagery.js")
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--dry-run", action="store_true", help="只列瓦片与掩膜预览，不下载")
    parser.add_argument("--profile", choices=list(PROFILES), help="只跑一档（默认两档都跑）")
    args = parser.parse_args()

    pack = load_pack()
    print(f"包：{len(pack['roads']):,} 段路 · {len(pack['buildings']):,} 栋建筑")

    core_geom = unary_union([game_box(*b) for b in CORE])

    lines_wide, lines_tight = [], []
    for row in pack["roads"]:
        if row[4] > CORRIDOR_RANK:
            continue
        pts = row[7]
        coords = list(zip(pts[0::4], pts[1::4]))
        if len(coords) < 2:
            continue
        lines_wide.append(game_line(coords))
    corridor = unary_union(lines_wide).buffer(CORRIDOR_WIDE) if lines_wide else None
    corridor_tight = unary_union(lines_wide).buffer(CORRIDOR_TIGHT) if lines_wide else None
    print(f"干线走廊：{len(lines_wide)} 条 rank≤2 折线")

    x0, z0, x1, z1 = REGION
    region_geom = game_box(x0 - 400, z0 - 400, x1 + 400, z1 + 400)
    z14_tiles = band_tiles(14, region_geom)
    z16_tiles = band_tiles(16, corridor) if corridor is not None else set()
    z17_tiles = urban_tiles(pack, 17) | (band_tiles(17, corridor_tight) if corridor_tight is not None else set())
    z19_tiles = band_tiles(19, core_geom)

    bands = [{"z": 19, "tiles": z19_tiles}, {"z": 17, "tiles": z17_tiles},
             {"z": 16, "tiles": z16_tiles}, {"z": 14, "tiles": z14_tiles}]
    seen = set()
    for band in bands:  # 高层已覆盖的瓦片低层不再保留（运行时按高层优先）
        band["tiles"] -= seen
        seen |= band["tiles"]
        txs = [t[0] for t in band["tiles"]]
        tys = [t[1] for t in band["tiles"]]
        band.update(x0=min(txs), y0=min(tys), cols=max(txs) - min(txs) + 1, rows=max(tys) - min(tys) + 1)
        print(f"z{band['z']}: {len(band['tiles']):,} 瓦片（窗口 {band['cols']}×{band['rows']}）")
    print(f"合计 {sum(len(b['tiles']) for b in bands):,} 瓦片")

    band_geoms = [core_geom,
                  unary_union([corridor_tight]) if corridor_tight is not None else core_geom,
                  unary_union([corridor]) if corridor is not None else core_geom,
                  region_geom]
    save_overview(args.cache, bands, band_geoms)
    if args.dry_run:
        return

    # —— 下载（缓存命中即跳过，断点续跑）——
    todo = []
    for band in bands:
        folder = args.cache / f"z{band['z']}"
        folder.mkdir(parents=True, exist_ok=True)
        for tx, ty in sorted(band["tiles"]):
            todo.append((band["z"], tx, ty, folder / f"{tx}_{ty}.jpg"))
    have = sum(1 for *_, p in todo if p.exists() and p.stat().st_size > 300)
    print(f"缓存命中 {have:,} · 待下载 {len(todo) - have:,}")

    def fetch(task):
        z, tx, ty, path = task
        if path.exists() and path.stat().st_size > 300:
            return path.stat().st_size
        url = BUCKET.format(z=z, y=ty, x=tx)
        for attempt in range(4):
            try:
                with urllib.request.urlopen(url, timeout=30) as res:
                    data = res.read()
                if not data.startswith(b"\xff\xd8"):
                    raise ValueError("非 JPEG")
                path.write_bytes(data)
                return len(data)
            except Exception as exc:  # noqa: BLE001
                if attempt == 3:
                    raise RuntimeError(f"{z}/{tx}/{ty}: {exc}") from exc
                time.sleep(1.5 * (attempt + 1))

    t0 = time.time()
    with ThreadPoolExecutor(args.workers) as pool:
        for done, _ in enumerate(pool.map(fetch, todo), 1):
            if done % 200 == 0:
                print(f"  {done:,}/{len(todo):,} · {time.time() - t0:.0f}s")

    # —— 编码打包：web 档全质 → wellington-imagery-web.js；compact 档（降质+行块缩放）→ wellington-imagery.js
    all_profiles = (('web', ROOT / 'src/data/wellington-imagery-web.js'), ('compact', args.output))
    if args.profile:
        all_profiles = tuple(x for x in all_profiles if x[0] == args.profile)
    for profile, out_path in all_profiles:
        cfg = PROFILES[profile]
        total = 0
        bands_out = []
        for band in bands:
            folder = args.cache / f"z{band['z']}"
            cells = []
            for ty in range(band["y0"], band["y0"] + band["rows"]):
                for tx in range(band["x0"], band["x0"] + band["cols"]):
                    cells.append((tx, ty, (tx, ty) in band["tiles"]))
            q = cfg['quality'][band['z']]
            scale_to = cfg['scale'].get(band['z'])
            with ThreadPoolExecutor(args.workers) as pool:
                enc = list(pool.map(lambda c: encode_tile(folder, c, q, scale_to), cells))
            lens = [e[0] for e in enc]
            fmts = [e[1] for e in enc]
            chunks = [e[2] for e in enc]
            total += sum(lens)
            step = PATCH_STEP[band['z']]
            if scale_to and scale_to < step:
                step = max(64, int(step * scale_to / 256))
            bands_out.append(({"z": band["z"], "x0": band["x0"], "y0": band["y0"],
                               "cols": band["cols"], "rows": band["rows"],
                               "lens": lens, "fmt": fmts, "step": step},
                              "".join(chunks)))
            print(f"[{profile}] z{band['z']} 打包 {sum(lens) / 1048576:.1f} MB")
        if total > cfg['budget']:
            sys.exit(f"[{profile}] 影像总量 {total / 1048576:.1f} MB 超出预算 {cfg['budget'] / 1048576:.0f} MB——再降质或收紧掩膜")
        write_js(out_path, bands_out, total)


def encode_tile(folder, cell, quality=WEBP_QUALITY, scale_to=None):
    tx, ty, present = cell
    if not present:
        return 0, 0, ""
    raw = (folder / f"{tx}_{ty}.jpg").read_bytes()
    webp = encode_webp(raw, quality, scale_to)
    blob, fmt = (webp, 1) if webp and len(webp) < len(raw) else (raw, 0)
    return len(blob), fmt, base64.b64encode(blob).decode("ascii")


def encode_webp(jpeg_bytes, quality=WEBP_QUALITY, scale_to=None):
    try:
        img = Image.open(io.BytesIO(jpeg_bytes))
        if scale_to and scale_to < img.width:
            img = img.resize((scale_to, scale_to), Image.LANCZOS)
        out = io.BytesIO()
        img.save(out, "WEBP", quality=quality, method=6)
        return out.getvalue()
    except Exception:  # noqa: BLE001
        return None


def save_overview(cache, bands, geoms):
    """掩膜预览 PNG（EPSG:3857 米坐标画格），供人工核对覆盖范围。"""
    cache.mkdir(parents=True, exist_ok=True)
    px_per_m = 2048 / 62000
    x_min, y_min, x_max, y_max = 19.41e6, -5.10e6, 19.56e6, -4.99e6
    W = int((x_max - x_min) * px_per_m)
    H = int((y_max - y_min) * px_per_m)
    img = Image.new("RGB", (W, H), (12, 16, 24))
    draw = ImageDraw.Draw(img)
    colors = {14: (42, 77, 42), 16: (194, 178, 74), 17: (122, 154, 74), 19: (194, 74, 74)}
    for band, geom in reversed(list(zip(bands, geoms))):  # 高层后画
        scale = MERC_N / (1 << band["z"])
        c = colors[band["z"]]
        minx, miny, maxx, maxy = geom.bounds
        tx0 = int(np.floor(minx / scale))
        tx1 = int(np.ceil(maxx / scale))
        ty0 = int(np.floor((MERC_N / 2 - maxy) / scale))
        ty1 = int(np.ceil((MERC_N / 2 - miny) / scale))
        for tx, ty in band["tiles"]:
            x = (tx * scale - MERC_N / 2 - x_min) * px_per_m
            y = (y_max - (MERC_N / 2 - ty * scale)) * px_per_m
            s = max(1, int(scale * px_per_m))
            draw.rectangle([x, y - s, x + s, y], fill=c)
    img.save(cache / "mask-overview.png")
    print(f"掩膜预览 → {cache / 'mask-overview.png'}")


def write_js(output, bands_out, total):
    def q(v):
        return json.dumps(v, ensure_ascii=False, separators=(",", ":"), default=lambda o: int(o))

    parts = [
        "// 卫星影像金字塔（z19 核心 / z17 城区 / z16 干线走廊 / z14 全域）· 供 063-imagery.js 运行时贴地。",
        "// 影像 © Esri, Maxar, Earthstar Geographics and the GIS User Community；Wellington 城区源影像为",
        "// LINZ 正射影像（CC-BY 4.0）再分发。lens[k]=0 表示该瓦片不在掩膜内；fmt: 0=JPEG 1=WebP。",
        f"const WELLINGTON_IMAGERY_META={q({str(b['z']): b['step'] for b, _ in bands_out})};",
        "const WELLINGTON_IMAGERY=[",
    ]
    for band, blob in bands_out:
        parts.append(q(band)[:-1] + ',"data":')
        parts.append("+\n".join(json.dumps(blob[i:i + 12000]) for i in range(0, len(blob), 12000)))
        parts.append("},")
    parts[-1] = parts[-1][:-1]  # 末层去掉逗号
    parts.append("];")
    output.write_text("\n".join(parts) + "\n", encoding="utf-8")
    print(f"→ {output} · 影像 {total / 1048576:.1f} MB（base64 后 ×1.33）")


if __name__ == "__main__":
    main()
