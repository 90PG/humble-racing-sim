"""惠灵顿大区 180m 地形格换源：Copernicus DSM（树冠/屋顶虚高 5~20m）→ LINZ LiDAR 1m DTM 真值。

三个子命令：
  plan      枚举需要补的图幅（rank≤4 道路 2km 走廊 ∩ 大区窗 ∩ 城市 30m 盒外），打印数量与体量
  download  并行拉取缺失图幅进 .map-cache/wellington/dem/<collection>/（断点续传：存在即跳过）
  build     LiDAR（新捕获优先）重投影进大区包既有 180m 格几何，未覆盖格保留 Copernicus 原值、
            覆盖缝 2km 羽化，重嵌 maps/nz-wellington.gz（格几何/基线不动，只换 elevData）

大区格几何（gx0,gz0,step,nx,nz）与大区窗取自 maps/nz-wellington.gz elevGrid，不重算。
图幅地理定位：GDAL vsicurl 直读远程 TIFF 头（Range 请求，只取几百 KB）。
"""
import argparse
import base64
import concurrent.futures as futures
import gzip
import math
import json
import re
import struct
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from rasterio.crs import CRS as RCRS
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling, calculate_default_transform
from pyproj import CRS, Transformer

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pack_codec  # noqa: E402

BUCKET = "https://nz-elevation.s3-ap-southeast-2.amazonaws.com/"
S3_KEYS = re.compile(r"<Key>([^<]+\.tiff)</Key>")
# 新捕获优先：后面的集合只在前面留洞时补值（与 import-wellington-terrain.py 同纪律）
COLLECTIONS = (
    "wellington/wellington-city_2025/dem_1m/",
    "wellington/hutt-city_2025/dem_1m/",
    "wellington/upper-hutt-city_2025/dem_1m/",
    "wellington/porirua_2023/dem_1m/",
    "wellington/kapiti-coast_2024-2025/dem_1m/",
    "wellington/south-wairarapa_2025/dem_1m/",
    "wellington/wellington_2013-2014/dem_1m/",
)
CACHE = ROOT / ".map-cache" / "wellington" / "dem"
PACK = ROOT / "maps" / "nz-wellington.gz"
BASELINE = 230  # 大区格基线（elevGrid[5]），encode_field 与 meta 保持一致
SWATH = 2000    # 道路走廊半宽（米）
FEATHER = 2000  # LiDAR 覆盖缝羽化（米）
AEQD = "+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137"

AEQD_CRS = CRS.from_proj4(AEQD)


def s3_list(prefix):
    keys, token = [], None
    while True:
        url = f"{BUCKET}?list-type=2&prefix={prefix}"
        if token:
            url += f"&continuation-token={urllib.parse.quote(token)}"
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url, timeout=60) as response:
                    body = response.read().decode("utf-8")
                break
            except Exception as error:
                if attempt == 2:
                    raise
                print(f"  重试列表 {prefix} ({error})")
        keys += S3_KEYS.findall(body)
        nxt = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", body)
        if not nxt:
            break
        token = nxt.group(1)
    return keys


def load_pack():
    blob = gzip.decompress(PACK.read_bytes())
    return pack_codec.decode_pack(blob), blob


def region_geometry(pack):
    gx0, gz0, step, nx, nz, baseline = pack["elevGrid"][:6]
    inv = Transformer.from_crs(AEQD_CRS, "EPSG:4326", always_xy=True)
    to_nztm = Transformer.from_crs("EPSG:4326", "EPSG:2193", always_xy=True)
    # 格四角 → 经纬 → NZTM。注意 z=南正=−north，转经纬必须传 −z（与 061-japan nationAeqdToGeo 同口径）
    corners = [(gx0, gz0), (gx0 + nx * step, gz0), (gx0, gz0 + nz * step), (gx0 + nx * step, gz0 + nz * step)]
    lons, lats = inv.transform([c[0] for c in corners], [-c[1] for c in corners])
    xs, ys = to_nztm.transform(lons, lats)
    return dict(gx0=gx0, gz0=gz0, step=step, nx=nx, nz=nz, baseline=baseline,
                nztm=(min(xs), min(ys), max(xs), max(ys)))


def target_cells(pack, city_box_nation, rank_max=8):
    """需要 LiDAR 真值的格：城市 30m 盒外 ∩ 道路走廊（盒外道路本就不多，不按 rank 剔）。"""
    gx0, gz0, step, nx, nz = pack["elevGrid"][:5]
    inv = Transformer.from_crs(AEQD_CRS, "EPSG:4326", always_xy=True)
    to_geo = Transformer.from_crs("EPSG:4326", "EPSG:2193", always_xy=True)
    # 道路点抽稀到 ~500m
    pts = []
    for r in pack["roads"]:
        if r[4] > rank_max:
            continue
        pts += list(zip(r[7][0::4], r[7][1::4]))
    pts = pts[::12]
    lons, lats = inv.transform([p[0] for p in pts], [-p[1] for p in pts])
    ex, ny = to_geo.transform(lons, lats)
    bx0, by0, bx1, by1 = city_box_nation
    keep = []
    for (x, z), e, n in zip(pts, ex, ny):
        if bx0 <= x <= bx1 and by0 <= z <= by1:
            continue  # 城市盒内由城市 30m/12m 格管
        keep.append((e, n))
    keep = np.array(keep)
    return keep


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cmd", choices=["plan", "download", "build"])
    parser.add_argument("--city-box", default="150862,-60716,210771,-3222", help="城市 30m 格 nation 边界")
    parser.add_argument("--rank-max", type=int, default=4)
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()
    pack, blob = load_pack()
    geom = region_geometry(pack)
    bx0, bz0, bx1, bz1 = [float(v) for v in args.city_box.split(",")]
    print(f"大区格 NZTM 足迹: {tuple(round(v) for v in geom['nztm'])}")

    if args.cmd == "plan":
        # 枚举各集合 keys，vsicurl 读头判足迹
        keep = target_cells(pack, (bx0, bz0, bx1, bz1), args.rank_max)
        print(f"盒外走廊道路点 {len(keep)}")
        plan = {}
        for collection in COLLECTIONS:
            keys = [k for k in s3_list(collection) if "/dem_1m/" in k]
            print(f"{collection}: {len(keys)} 幅在线", flush=True)
            picked = []

            def probe(key):
                for attempt in range(2):
                    try:
                        with rasterio.open(f"{BUCKET}{key}") as ds:
                            w, s, e, n = ds.bounds
                        return key, (w, s, e, n)
                    except Exception:
                        if attempt:
                            return key, None
            with futures.ThreadPoolExecutor(args.workers) as pool:
                for key, bounds in pool.map(probe, keys):
                    if bounds is None:
                        continue
                    w, s, e, n = bounds
                    near = keep[(keep[:, 0] > w - SWATH) & (keep[:, 0] < e + SWATH) & (keep[:, 1] > s - SWATH) & (keep[:, 1] < n + SWATH)]
                    if len(near):
                        picked.append((key, len(near)))
            plan[collection] = picked
            print(f"  命中走廊 {len(picked)} 幅", flush=True)
        for collection, picked in plan.items():
            folder = CACHE / collection.split("/")[1]
            miss = [k for k, _ in picked if not (folder / Path(k).name).exists()]
            print(f"{collection.split('/')[1]}: 需下载 {len(miss)} 幅")
        json.dump({c: [k for k, _ in v] for c, v in plan.items()}, open(CACHE / "region-plan.json", "w"))
        print("计划已写 region-plan.json")

    if args.cmd == "download":
        plan = json.load(open(CACHE / "region-plan.json"))
        jobs = []
        for collection, keys in plan.items():
            folder = CACHE / collection.split("/")[1]
            folder.mkdir(parents=True, exist_ok=True)
            for key in keys:
                path = folder / Path(key).name
                if not path.exists() or path.stat().st_size < 1024:
                    jobs.append((key, path))
        print(f"待下载 {len(jobs)} 幅")

        def fetch(job):
            key, path = job
            for attempt in range(3):
                try:
                    urllib.request.urlretrieve(f"{BUCKET}{key}", path)
                    return key, path.stat().st_size
                except Exception as error:
                    if attempt == 2:
                        return key, f"失败 {error}"
        done = 0
        with futures.ThreadPoolExecutor(args.workers) as pool:
            for key, size in pool.map(fetch, jobs):
                done += 1
                print(f"[{done}/{len(jobs)}] {Path(key).name} {size if isinstance(size, str) else f'{size/1048576:.0f}MB'}", flush=True)
        print("下载完成")

    if args.cmd == "build":
        pack, blob = load_pack()
        gx0, gz0, step, nx, nz, baseline = pack["elevGrid"][:6]
        version = blob[4]
        # GDAL warp 对自定义 aeqd proj4 目标会静默吐空（pyproj 能算、GDAL 不认）——
        # 走城市工具已验证的 2193→32660 管线拼大图，再用 pyproj 把 aeqd 格心逐点采样回采。
        # aeqd（无基准椭球）→32660 直转同样塌缩，必须两跳：aeqd→4326→32660
        to_geo = Transformer.from_crs(AEQD_CRS, "EPSG:4326", always_xy=True)
        to_utm = Transformer.from_crs("EPSG:4326", "+proj=utm +zone=60 +south", always_xy=True)
        def inv(x, y):
            lon, lat = to_geo.transform(x, y)
            return to_utm.transform(lon, lat)
        corners_e, corners_n = inv(
            [gx0, gx0 + nx * step, gx0, gx0 + nx * step],
            [-gz0, -gz0, -(gz0 + nz * step), -(gz0 + nz * step)])
        m = FEATHER      # 边缘留白/对齐余量
        mstep = 180      # 拼接格步长（与大区格同级）
        mx0 = math.floor(min(corners_e) / mstep) * mstep - m
        mx1 = math.ceil(max(corners_e) / mstep) * mstep + m
        my1 = math.ceil(max(corners_n) / mstep) * mstep + m
        my0 = math.floor(min(corners_n) / mstep) * mstep - m
        mcols = (mx1 - mx0) // mstep + 1
        mrows = (my1 - my0) // mstep + 1
        m_transform = from_origin(mx0, my1, mstep, -mstep)
        print(f"拼接格 {mrows}×{mcols} @180m（{mx0},{my0}）")
        vals = np.full((mrows, mcols), -9999, dtype=np.float32)
        m_cov = np.zeros((mrows, mcols), dtype=np.float32)
        loaded = 0
        MIN_COV = 0.55  # 180m 格有效像素覆盖率下限：条带/空洞图幅的 average 会被拉穿底，拒收
        # GDAL warp 在 1m→180m 大缩比下静默吐空（任意重采样/任意目标尺寸都 0），但 1m→1m
        # mini-warp 正常——两段式：每幅先 calculate_default_transform 到自身 1m UTM 格，
        # 再按仿射索引把 180m 拼接格的框窗在 mini 里框平均（纯 numpy）。
        UTM = "+proj=utm +zone=60 +south"
        for collection in COLLECTIONS:
            folder = CACHE / collection.split("/")[1]
            for path in sorted(folder.glob("*.tiff")):
                try:
                    with rasterio.open(path) as source:
                        tt, mw, mh = calculate_default_transform(
                            source.crs, RCRS.from_proj4(UTM), source.width, source.height, *source.bounds)
                        mini = np.full((mh, mw), -9999, dtype=np.float32)
                        reproject(rasterio.band(source, 1), mini, dst_transform=tt, dst_crs=RCRS.from_proj4(UTM),
                                  dst_nodata=-9999, resampling=Resampling.average, src_nodata=-9999)
                except Exception as error:
                    print(f"  跳过 {path.name}: {error}")
                    continue
                # 该幅在拼接格里的框窗（拼接格 c,r → UTM 框 → mini 像素窗）
                mcols_hit0 = max(0, int(math.floor((min(tt.c, tt.c + mw) - mx0) / mstep)))
                mcols_hit1 = min(mcols, int(math.ceil((max(tt.c, tt.c + mw) - mx0) / mstep)) + 1)
                mrows_hit0 = max(0, int(math.floor((my1 - max(tt.f, tt.f + tt.e * mh)) / mstep)))
                mrows_hit1 = min(mrows, int(math.ceil((my1 - min(tt.f, tt.f + tt.e * mh)) / mstep)) + 1)
                for r in range(mrows_hit0, mrows_hit1):
                    box_n1 = my1 - r * mstep
                    box_n0 = box_n1 - mstep
                    for c in range(mcols_hit0, mcols_hit1):
                        box_e0 = mx0 + c * mstep
                        c0p = max(0, min(mw, int(math.floor((box_e0 - tt.c) / 1.0))))
                        c1p = max(0, min(mw, int(math.ceil((box_e0 + mstep - tt.c) / 1.0))))
                        r0p = max(0, min(mh, int(math.floor((tt.f - box_n1) / 1.0))))
                        r1p = max(0, min(mh, int(math.ceil((tt.f - box_n0) / 1.0))))
                        if r1p <= r0p or c1p <= c0p:
                            continue
                        win = mini[r0p:r1p, c0p:c1p]
                        validw = win != -9999
                        cnt = int(validw.sum())
                        if not cnt:
                            continue
                        frac = cnt / win.size
                        if vals[r, c] == -9999 and frac >= MIN_COV:
                            vals[r, c] = win[validw].mean()
                            m_cov[r, c] = frac
                loaded += 1
                if loaded % 40 == 0:
                    print(f"  {loaded} 幅拼接中 …", flush=True)
        print(f"LiDAR 图幅 {loaded} 个 → 拼接格覆盖 {int((vals != -9999).sum())}/{mrows*mcols}")

        # aeqd 格心 → 32660 → 双线性采样 vals / cov
        ix = np.arange(nx)
        iz = np.arange(nz)
        gx = gx0 + ix * step
        gz = gz0 + iz * step
        GX, GZ = np.meshgrid(gx, gz)
        ex, ny = inv(GX.ravel(), -GZ.ravel())
        fx = (ex - mx0) / mstep
        fy = (my1 - ny) / mstep  # y 向北增；行 0=北缘
        fx = np.clip(fx, 0, mcols - 1.001)
        fy = np.clip(fy, 0, mrows - 1.001)
        x0i = fx.astype(np.intp)
        y0i = fy.astype(np.intp)
        dxf = fx - x0i
        dyf = fy - y0i
        def bilinear(plane):
            i00 = plane[y0i, x0i]
            i10 = plane[y0i, x0i + 1]
            i01 = plane[y0i + 1, x0i]
            i11 = plane[y0i + 1, x0i + 1]
            top = i00 * (1 - dxf) + i10 * dxf
            bot = i01 * (1 - dxf) + i11 * dxf
            return top * (1 - dyf) + bot * dyf
        lidar = bilinear(vals).reshape(nz, nx)
        cov = bilinear(m_cov).reshape(nz, nx)
        lidar[(lidar < -9000) | (cov < 0.9)] = -9999  # 双线性混进 nodata 的格拒收
        covered = int((lidar != -9999).sum())
        print(f"aeqd 采样后覆盖 {covered}/{nz*nx} 格 ({covered/(nz*nx)*100:.1f}%)")

        old = np.array(pack["elevData"], dtype=np.float32).reshape(nz, nx) + baseline
        out = np.where(lidar != -9999, lidar, old)
        # 覆盖缝羽化：把 LiDAR 值沿近邻迭代扩散 FEATHER/step 格，带内按距覆盖边界的距离
        # 线性混合 LiDAR 扩散值与 Copernicus 原值——新旧源之间无台阶
        max_run = int(FEATHER / step)
        dist = np.full((nz, nx), max_run + 1, dtype=np.float32)
        front = lidar != -9999
        for d in range(1, max_run + 1):
            nxt = front | np.roll(front, 1, 0) | np.roll(front, -1, 0) | np.roll(front, 1, 1) | np.roll(front, -1, 1)
            dist[nxt & ~front] = d
            front = nxt
        spread = lidar.astype(np.float64)
        spread[lidar == -9999] = np.nan
        for _ in range(max_run):
            stack = [np.roll(spread, d, a) for a in (0, 1) for d in (-1, 1)]
            valid = np.stack([~np.isnan(s) for s in stack])
            sums = np.stack([np.where(v, s, 0.0) for s, v in zip(stack, valid)]).sum(0)
            counts = valid.sum(0)
            fillable = np.isnan(spread) & (counts > 0)
            spread[fillable] = sums[fillable] / counts[fillable]
        weight = np.clip(1 - dist / (max_run + 1), 0, 1)
        hole = np.isnan(np.where(lidar != -9999, lidar, np.nan))
        out = np.where(lidar != -9999, lidar, np.where(hole & (weight > 0), spread * weight + old * (1 - weight), old))
        delta = np.abs(out - old)
        print(f"改动格 {int((delta > 0.5).sum())}/{nz*nx} · 最大 |Δ| {delta.max():.1f}m · 平均 |Δ|(改过的) {delta[delta>0.5].mean() if (delta>0.5).any() else 0:.1f}m")
        pack["elevData"] = encode_field(out, baseline)
        pack_codec.write_pack(PACK, pack, block=pack_codec.BLOCK_SIZE if version == 2 else 0)
        print(f"nz-wellington.gz 重嵌完成 → {PACK.stat().st_size/1048576:.2f}MB")


def encode_field(ground, baseline):
    packed = base64.b64encode(np.rint(ground - baseline).astype("<i2").tobytes()).decode("ascii")
    chunk = 12000
    return [packed[i:i + chunk] for i in range(0, len(packed), chunk)]


if __name__ == "__main__":
    main()
