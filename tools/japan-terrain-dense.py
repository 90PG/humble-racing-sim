"""県包地形加密后处理器：国土地理院 地理院タイル dem（激光实测）源 + 按包体预算自适应收格。

对已生成的 maps/jp-<id>.gz 就地升级地形层（elevGrid/elevData），不动 japan-terrain.py 主管线
（主管线在途重构，本脚本零冲突；主管线重生成后追加跑本脚本即可，可重复执行）。NZ 注册表包
（nz-*.gz）不碰——NZ 走 Copernicus/LINZ（见 nz-map.md 升级路径）。

与主管线（Copernicus GLO-90，90m 雷达点距）的差异：
  * 源：国土地理院「地理院タイル」dem 合成瓦片（z12 像元 ≈31m，5m/10m 数値標高モデル混成，
    航空激光实测，TPM 標高，出典記載按利用規約）——对 120m 目标格仍 ~4× 过密。瓦片缓存在
    .map-cache/dem-gsi-nation/（解析结果另存 .npy），缺的自动并行下载（全国県窗合计 ~3 万张
    z12，一次性成本）。
  * 基线：沿用主管线 national_baseline()（世界原点=東京湾海面的绝对高程常量），全国一帧世界
    跨包高度一致性不破。
  * 步长：在「格数 ≤ 3.6M（主管线 pick_step 的运行时内存上限）」与「重写后包体 ≤ --budget MB」
    双约束下取最细档（120m 起步逐级放宽；预算用 base64 长度解析估算，不试算重投影）。已超
    预算的包（埼玉/東京级路网密度在主管线建筑收口落地前的中间态）整包跳过，不与主管线抢
    预算。900m/1800m 全国格不动。
  * 内存：北海道级大県的全幅 mercator 画布 >1.6GB，按输出行条带处理（每条带只装配覆盖自己的
    瓦片子集，src_transform 用瓦片边缘），峰值 ~百 MB 内；瓦片解析结果落 .npy 缓存，条带间
    不重复解析。

用法：tools/japan-terrain-dense.py [--pref <id>] [--budget 24]（缺省跑全部既有 jp-*.gz 県包）。
"""
import argparse
import base64
import gzip
import json
import math
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from pyproj import Transformer

ROOT = Path(__file__).resolve().parent.parent
import sys  # noqa: E402
sys.path.insert(0, str(ROOT / "tools"))
import importlib.util  # noqa: E402

# 复用主管线的窗口/基线/写包工具与投影（装载 tools/japan-terrain.py → 其内部再装载 import-japan.py）
_spec = importlib.util.spec_from_file_location("jt", ROOT / "tools" / "japan-terrain.py")
jt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(jt)

# 复用東京単城脚本的 GSI 瓦片单元解析（数据源前缀字母 / is_nan 容错）
_spec2 = importlib.util.spec_from_file_location("tt", ROOT / "tools" / "import-tokyo-terrain.py")
tt = importlib.util.module_from_spec(_spec2)
_spec2.loader.exec_module(tt)

PROJ = jt.REGISTRY["projection"]["proj"]  # 不取 jt.PROJ：主管线在途版把它移进了 set_registry
jt.PROJ = PROJ  # 主管线在途版的 national_baseline()/build_grid() 仍引用模块级 PROJ，装载后补上
inverse = jt.inverse
ZOOM = 12  # z12 像元 ≈31m@関東緯度：对 120m 格 4× 过密，瓦片量比 z13 少一半
GSI_URL = f"https://cyberjapandata.gsi.go.jp/xyz/dem/{ZOOM}/{{x}}/{{y}}.txt"
CACHE = ROOT / ".map-cache" / "dem-gsi-nation"
NPY = CACHE / "npy"
MERC = Transformer.from_crs(4326, 3857, always_xy=True)
MAX_CELLS = 3_600_000  # 主管线 pick_step 的运行时内存上限，沿用
STRIP_BYTES = 100_000_000  # 单条带装配内存上限


def fetch_tile(tx, ty):
    cached = CACHE / f"z{ZOOM}-{tx}-{ty}.txt"
    if cached.exists():
        return cached.read_text(encoding="utf-8"), None
    marker = CACHE / f"z{ZOOM}-{tx}-{ty}.404"
    if marker.exists():
        return None, (tx, ty)  # 海面标记缓存：全国窗 ~六成是海面，不重复请求
    for attempt in range(3):
        try:
            with urllib.request.urlopen(GSI_URL.format(x=tx, y=ty), timeout=60) as r:
                body = r.read().decode("utf-8")
            CACHE.mkdir(parents=True, exist_ok=True)
            cached.write_text(body, encoding="utf-8")
            return body, None
        except urllib.error.HTTPError as e:
            if e.code == 404:
                CACHE.mkdir(parents=True, exist_ok=True)
                marker.write_text("404\n")
                return None, (tx, ty)  # 海面：GSI 无瓦片，填洞按 0m
            if attempt == 2:
                raise
        except Exception:
            if attempt == 2:
                raise


def tile_values(tx, ty):
    """瓦片 → float32 256×256，解析结果落 .npy（条带间不重复解析）。海面 404 → None。"""
    NPY.mkdir(parents=True, exist_ok=True)
    npy = NPY / f"z{ZOOM}-{tx}-{ty}.npy"
    if npy.exists():
        return np.load(npy)
    body, _void = fetch_tile(tx, ty)
    if body is None:
        return None
    vals = np.full((256, 256), np.nan, dtype=np.float32)
    for j, row in enumerate(body.strip().splitlines()):
        if not row:
            continue
        cells = row.split(",")
        while cells and cells[-1] == "":
            cells.pop()
        if len(cells) != 256:
            raise RuntimeError(f"GSI 瓦片 {tx}/{ty} 第 {j} 行 {len(cells)} 列（应为 256）")
        vals[j] = np.array([tt._cell(c) for c in cells], dtype=np.float32)
    np.save(npy, vals)
    return vals


def tile_y(lat, n):
    r = math.radians(lat)
    return math.floor((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)


def tile_merc_bounds(tx0, tx1, by0, by1, n):
    """瓦片边缘的 mercator 包围盒（src_transform 必须贴 strip 的真实范围，不能按带角点取）。"""
    left = math.radians(tx0 * 360 / n - 180) * 6378137
    right = math.radians((tx1 + 1) * 360 / n - 180) * 6378137

    def edge_y(ty):
        phi = math.atan(math.sinh(math.pi * (1 - 2 * ty / n)))  # 该瓦片行北缘的纬度（rad）
        return math.log(math.tan(math.pi / 4 + phi / 2)) * 6378137

    return left, right, edge_y(by0), edge_y(by1 + 1)


def gsi_ground(gx0, gz0, cols, rows, step, *, fill_steps=64, reader=tile_values):
    """GSI z12 瓦片 → aeqd 游戏格。按输出行条带装配瓦片子集（内存有界），海面 404/NaN 扩散→孤洞 0m。"""
    n = 2 ** ZOOM
    ground = np.full((rows, cols), np.nan, dtype=np.float32)
    corners = [(gx0, gz0), (gx0 + cols * step, gz0 + rows * step)]
    pts = [inverse(x, z) for x, z in corners]
    lons = [p[0] for p in pts]
    lats = [p[1] for p in pts]
    tx0 = math.floor((min(lons) + 180) / 360 * n) - 1
    tx1 = math.floor((max(lons) + 180) / 360 * n) + 1
    ty_lo, ty_hi = tile_y(max(lats), n) - 1, tile_y(min(lats), n) + 1
    tiles_wide = tx1 - tx0 + 1
    total = tiles_wide * (ty_hi - ty_lo + 1)
    print(f"  GSI z{ZOOM} 瓦片 {tiles_wide}×{ty_hi - ty_lo + 1} = {total} 张 …", flush=True)
    strip_rows = max(2, STRIP_BYTES // (tiles_wide * 256 * 256 * 4))  # 每条带允许的瓦片行数
    lat_mid = (max(lats) + min(lats)) / 2
    tile_m = 256 * 156543 * math.cos(math.radians(lat_mid)) / n  # 单瓦片行中段地面高度
    BAND = max(16, min(rows, int((strip_rows - 2) * tile_m / step)))
    for iz0 in range(0, rows, BAND):
        iz1 = min(rows, iz0 + BAND)
        band_pts = [inverse(gx0, gz0 + iz1 * step), inverse(gx0 + cols * step, gz0 + iz0 * step)]
        band_lats = [p[1] for p in band_pts]
        by0, by1 = tile_y(max(band_lats), n) - 1, tile_y(min(band_lats), n) + 1
        tiles = [(tx, ty) for ty in range(by0, by1 + 1) for tx in range(tx0, tx1 + 1)]
        strip = np.full(((by1 - by0 + 1) * 256, tiles_wide * 256), np.nan, dtype=np.float32)
        fetched = 0
        with ThreadPoolExecutor(6) as pool:
            for i, vals in enumerate(pool.map(lambda t: tile_values(*t), tiles)):
                if vals is not None:
                    tx, ty = tiles[i]
                    strip[(ty - by0) * 256:(ty - by0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = vals
                    fetched += 1
        if not fetched:
            continue  # 整带纯海面：留 nan，最终填 0
        m_left, m_right, m_top, m_bottom = tile_merc_bounds(tx0, tx1, by0, by1, n)
        reproject(strip, ground[iz0:iz1],
                  src_transform=from_origin(m_left, m_top, (m_right - m_left) / strip.shape[1], (m_top - m_bottom) / strip.shape[0]),
                  src_crs="EPSG:3857", src_nodata=np.nan,
                  dst_transform=from_origin(gx0 - step / 2, -gz0 - iz0 * step + step / 2, step, step),
                  dst_crs=PROJ, dst_nodata=np.nan,
                  resampling=Resampling.average, init_dest_nodata=True)
        print(f"  条带 {iz0}:{iz1}/{rows} · 瓦片 {fetched}/{len(tiles)}", flush=True)
    holes = int(np.isnan(ground).sum())
    for _ in range(fill_steps):  # 邻域扩散填 is_nan/带缘小洞；残留（东京湾/洋面）按 0m
        missing = np.isnan(ground)
        if not missing.any():
            break
        filled = ground.copy()
        pad = np.pad(ground, 1, mode="constant", constant_values=np.nan)
        for dz in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dz == 0 and dx == 0:
                    continue
                nb = pad[1 + dz:1 + dz + rows, 1 + dx:1 + dx + cols]
                take = ~np.isnan(nb) & missing
                filled[take] = nb[take]
        if np.isnan(filled).sum() >= missing.sum():
            filled[np.isnan(filled)] = 0
            ground = filled
            break
        ground = filled
    if holes:
        residual = int(np.isnan(ground).sum())
        if residual:
            ground[np.isnan(ground)] = 0
        print(f"  填洞 {holes} 格（残留 {residual} 格按海面 0m）")
    return ground


def est_b64(cols, rows):
    return 4 * math.ceil(cols * rows * 2 / 3)


def dense_pack(pack_path, budget_bytes, ladder=(120, 150, 180, 240, 300, 360), margin=6000):
    data = json.loads(gzip.decompress(pack_path.read_bytes()).decode("utf-8"))
    bounds = data["bounds"]
    pack_bytes = pack_path.stat().st_size
    if pack_bytes > budget_bytes:
        return f"跳过（包 {pack_bytes/1048576:.1f}MB 已超预算，等主管线建筑收口后重跑）"
    old_b64 = sum(len(s) for s in data.get("elevData") or [])
    baseline = jt.national_baseline()
    choice = None
    for step in ladder:
        gx0, gz0, cols, rows = jt.grid_window(bounds, margin, step)
        if cols * rows > MAX_CELLS:
            continue
        if pack_bytes + (est_b64(cols, rows) - old_b64) * 9 // 10 > budget_bytes:
            continue
        choice = (step, gx0, gz0, cols, rows)
        break
    if not choice:
        return f"跳过（预算内无更细档：现地形 ≈{old_b64*3//4/1048576:.1f}MB）"
    step, gx0, gz0, cols, rows = choice
    ground = gsi_ground(gx0, gz0, cols, rows, step)
    jt.add_terrain(pack_path, (gx0, gz0, cols, rows, step, ground, baseline), "elevData", "elevGrid")
    meta_path = ROOT / ".map-cache" / "japan" / f"{pack_path.stem[3:]}.meta.json"
    if meta_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        meta["terrainStep"] = step
        meta["packBytes"] = pack_path.stat().st_size
        meta_path.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    return f"{cols}×{rows} @ {step}m · 包 {pack_bytes/1048576:.1f}→{pack_path.stat().st_size/1048576:.1f}MB · max {ground.max():.0f}m"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pref", help="県 id：只处理该県包")
    parser.add_argument("--budget", type=float, default=24.0, help="重写后包体预算 MB（默认 24，硬上限 25）")
    args = parser.parse_args()
    budget = int(args.budget * 1024 * 1024)
    packs = sorted((ROOT / "maps").glob("jp-*.gz")) if not args.pref else [ROOT / "maps" / f"jp-{args.pref}.gz"]
    packs = [p for p in packs if "trunk" not in p.name and "dem-900" not in p.name and "part" not in p.name]
    for p in packs:
        if not p.exists():
            if args.pref:
                parser.error(f"缺包 {p}——先跑 tools/import-japan.py --pref {args.pref}")
            continue
        print(f"[{p.stem[3:]}] {dense_pack(p, budget)}", flush=True)


if __name__ == "__main__":
    main()
