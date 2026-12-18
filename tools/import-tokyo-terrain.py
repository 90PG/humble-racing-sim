"""Resample public DEM tiles to the Tokyo game's metric grid.

默认源：国土地理院「地理院タイル」dem 合成瓦片（z13：5m/10m 数値標高モデル混成，TPM 標高，
出典記載按 GSI 利用規約）——航空激光实测，精度远高于星载雷达。--copernicus 保留
Copernicus GLO-90 旧路径（90m 点距，全球一致，与北京同款）。
"""
import argparse
import base64
import json
import math
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from pyproj import Transformer
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling

ORIGIN = Transformer.from_crs(4326, 32654, always_xy=True).transform(139.7671, 35.6812)  # 東京駅
INVERSE = Transformer.from_crs(32654, 4326, always_xy=True)
MERCATOR = Transformer.from_crs(4326, 3857, always_xy=True)
STEP = 60
MARGIN = 6_000
ZOOM = 13  # z13 像元 ≈15.5m@東京緯度：对 60m 目标格已是 4× 过密，瓦片量却是 z14 的一半
GSI_URL = "https://cyberjapandata.gsi.go.jp/xyz/dem/{z}/{x}/{y}.txt"


def _cell(c):
    """GSI dem 瓦片单元：数值可能带数据源前缀字母（e=航空レーザー5m 等），异形记 nan 由填洞接管。"""
    if c in ("", "is_nan"):
        return np.nan
    if c[0].isalpha():
        c = c.lstrip("abcdefgh")
    try:
        return float(c)
    except ValueError:
        return np.nan


def read_bounds(path, parser):
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("const TOKYO_BOUNDS="):
            return json.loads(line.removeprefix("const TOKYO_BOUNDS=").rstrip().rstrip(";"))
    parser.error(f"{path} 里没有 TOKYO_BOUNDS，请先运行 tools/import-tokyo.py")


def game_grid(parser, bounds_path):
    x0, z0, x1, z1 = read_bounds(bounds_path, parser)
    gx0, gz0 = math.floor((x0 - MARGIN) / STEP) * STEP, math.floor((z0 - MARGIN) / STEP) * STEP
    cols, rows = math.ceil((x1 + MARGIN - gx0) / STEP), math.ceil((z1 + MARGIN - gz0) / STEP)
    return gx0, gz0, cols, rows


def fetch_gsi_tile(args):
    tx, ty, cache = args
    cached = cache / f"z{ZOOM}-{tx}-{ty}.txt"
    if cached.exists():
        return cached.read_text(encoding="utf-8"), None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(GSI_URL.format(z=ZOOM, x=tx, y=ty), timeout=60) as r:
                body = r.read().decode("utf-8")
            cache.mkdir(parents=True, exist_ok=True)
            cached.write_text(body, encoding="utf-8")
            return body, None
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None, (tx, ty)  # 海面/离片：合成 dem 无瓦片，交由填洞按海面 0m
            if attempt == 2:
                raise
        except Exception:
            if attempt == 2:
                raise


def gsi_ground(parser, cache, gx0, gz0, cols, rows):
    """z13 瓦片拼成 EPSG:3857 画布，average 重投影进 UTM54 游戏格。"""
    east, north = ORIGIN
    corners = [(east + gx0, north - gz0), (east + gx0 + cols * STEP, north - gz0 - rows * STEP)]
    lons, lats = zip(*(INVERSE.transform(x, z) for x, z in corners))
    n = 2 ** ZOOM
    tx0 = math.floor((min(lons) + 180) / 360 * n)
    tx1 = math.floor((max(lons) + 180) / 360 * n)
    ty0 = math.floor((1 - math.log(math.tan(math.radians(max(lats))) + 1 / math.cos(math.radians(max(lats)))) / math.pi) / 2 * n)
    ty1 = math.floor((1 - math.log(math.tan(math.radians(min(lats))) + 1 / math.cos(math.radians(min(lats)))) / math.pi) / 2 * n)
    tw, th = tx1 - tx0 + 1, ty1 - ty0 + 1
    jobs = [(tx, ty, cache) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
    print(f"GSI z{ZOOM} 瓦片 {tw}×{th} = {len(jobs)} 张 …", flush=True)
    canvas = np.full((th * 256, tw * 256), np.nan, dtype=np.float32)
    voids = []
    with ThreadPoolExecutor(8) as pool:
        for i, (body, void) in enumerate(pool.map(fetch_gsi_tile, jobs)):
            if void:
                voids.append(void)
                continue
            tx, ty = jobs[i][0], jobs[i][1]
            vals = canvas[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256]
            for j, row in enumerate(body.strip().splitlines()):
                if not row:
                    continue
                cells = row.split(",")
                while cells and cells[-1] == "":  # 行尾悬挂逗号
                    cells.pop()
                if len(cells) != 256:
                    parser.error(f"GSI 瓦片 {tx}/{ty} 第 {j} 行 {len(cells)} 列（应为 256）")
                vals[j] = np.array([_cell(c) for c in cells], dtype=np.float32)
            if i % 50 == 49:
                print(f"  {i + 1}/{len(jobs)}", flush=True)
    if voids:
        print(f"GSI 404 瓦片 {len(voids)} 张（海面，填洞按 0m）")
    # 画布边缘（EPSG:3857 像元在東京緯度 ≈15.5m）：tile 索引反推画布四角
    left = tx0 * 360 / n - 180
    right = (tx1 + 1) * 360 / n - 180
    lat_top = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * ty0 / n))))
    lat_bottom = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (ty1 + 1) / n))))
    m_left, _ = MERCATOR.transform(left, 0)
    m_right, _ = MERCATOR.transform(right, 0)
    _, m_top = MERCATOR.transform(0, lat_top)
    _, m_bottom = MERCATOR.transform(0, lat_bottom)
    ground = np.full((rows, cols), np.nan, dtype=np.float32)
    east, north = ORIGIN
    grid = from_origin(east + gx0 - STEP / 2, north - gz0 + STEP / 2, STEP, STEP)
    reproject(canvas, ground, src_transform=from_origin(m_left, m_top, (m_right - m_left) / (tw * 256), (m_top - m_bottom) / (th * 256)),
              src_crs="EPSG:3857", src_nodata=np.nan, dst_transform=grid, dst_crs="EPSG:32654",
              dst_nodata=np.nan, resampling=Resampling.average, init_dest_nodata=True)
    holes = int(np.isnan(ground).sum())
    for _ in range(64):  # 迭代邻域均值填 is_nan 岛；无邻域可用的孤洞按海面 0m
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
        if np.isnan(filled).sum() >= missing.sum():  # 无进展：剩余孤洞按海面 0m
            filled[np.isnan(filled)] = 0
            ground = filled
            break
        ground = filled
    if holes:
        left_half = np.isnan(ground[:, :cols // 2]).mean(), np.isnan(ground[:, cols // 2:]).mean()
        top_half = np.isnan(ground[:rows // 2]).mean(), np.isnan(ground[rows // 2:]).mean()
        residual = int(np.isnan(ground).sum())
        if residual:  # 大面积连通洞 = 东京湾海面（GSI 海面无瓦片），按 0m 填
            ground[np.isnan(ground)] = 0
        print(f"填洞 {holes} 格（邻域扩散→小洞；残留 {residual} 格按海面 0m；左/右半 {left_half[0]*100:.1f}%/{left_half[1]*100:.1f}%，上/下半 {top_half[0]*100:.1f}%/{top_half[1]*100:.1f}%）")
    return ground


def copernicus_ground(parser, tiles_dir, gx0, gz0, cols, rows):
    sources = sorted(tiles_dir.glob("Copernicus_DSM_COG_30_N*_DEM.tif"))
    if not sources:
        parser.error("缺少 Copernicus GLO-90 瓦片（见 tokyo-map.md 重新生成节）")
    ground = np.full((rows, cols), -9999, dtype=np.float32)
    east, north = ORIGIN
    grid = from_origin(east + gx0 - STEP / 2, north - gz0 + STEP / 2, STEP, STEP)
    for path in sources:
        with rasterio.open(path) as source:
            reproject(rasterio.band(source, 1), ground, dst_transform=grid, dst_crs="EPSG:32654",
                      dst_nodata=-9999, resampling=Resampling.average, init_dest_nodata=False)
    if np.any(ground == -9999):
        parser.error(f"DEM 缺少 {np.count_nonzero(ground == -9999)} 个格点")
    return ground


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path, help="GSI 瓦片缓存目录（z13 .txt 按需下载）")
    parser.add_argument("--bounds", type=Path, default=Path("src/data/tokyo.js"), help="data file to read TOKYO_BOUNDS from")
    parser.add_argument("--output", type=Path, default=Path("src/data/tokyo-terrain.js"))
    parser.add_argument("--copernicus", type=Path, metavar="DIR", help="改用 Copernicus GLO-90 瓦片目录（旧路径，180m 网格）")
    args = parser.parse_args()
    gx0, gz0, cols, rows = game_grid(parser, args.bounds)
    if args.copernicus:
        step, ground = 180, copernicus_ground(parser, args.copernicus, gx0, gz0, cols, rows)
    else:
        step, ground = STEP, gsi_ground(parser, args.cache, gx0, gz0, cols, rows)
    # Smooth DSM spikes and keep the game origin near zero elevation.
    pad = np.pad(ground, 1, mode="edge")
    ground = sum(pad[z:z + rows, x:x + cols] * weight
                 for z, row in enumerate(((1, 2, 1), (2, 4, 2), (1, 2, 1)))
                 for x, weight in enumerate(row)) / 16
    baseline = round(float(ground[round(-gz0 / step), round(-gx0 / step)]))
    packed = base64.b64encode(np.rint(ground - baseline).astype("<i2").tobytes()).decode("ascii")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as output:
        if args.copernicus:
            output.write("// Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.\n")
            output.write("// The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM™-90.\n")
        else:
            output.write("// Terrain: 国土地理院「数値標高モデル」（地理院タイル dem 合成瓦片：5m/10m DEM，z13 像元重采样）。\n")
            output.write("// 出典：国土地理院（https://www.gsi.go.jp/）—「国土地理院」のクレジットを明示のうえ加工して利用。\n")
        output.write(f"const TOKYO_ELEVATION_GRID={json.dumps([gx0, gz0, step, cols, rows, baseline])};\n")
        output.write("const TOKYO_ELEVATION_DATA=\n")
        output.write("+\n".join(json.dumps(packed[i:i + 12000]) for i in range(0, len(packed), 12000)) + ";\n")
    print(f"{cols} × {rows} @ {step} m · origin {baseline} m · max {ground.max():.0f} m")


if __name__ == "__main__":
    main()
