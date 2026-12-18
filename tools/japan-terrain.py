"""Resample public Copernicus GLO-90 tiles onto the Japan game's nationwide aeqd metric grid.

泛化自 tools/import-tokyo-terrain.py（東京単城 → 全国三级地形，全部共用同一基线——高度跨包一致是
全国一帧世界的前提）：
  * --pref <id>：県包 180m 格（大県按格数自动升到 240/300m 控包体），elevGrid/elevData 并回 maps/jp-<id>.gz。
  * --trunk：全国 1800m 兜底格内嵌 maps/jp-trunk.gz + 全国 900m 格单写 maps/jp-dem-900.gz（网页版随取）。
  * 缺失瓦片自动并行 curl 到 .map-cache/dem/；只有与任一県窗口相交的 1° 瓦片才拉（洋面格填 0）。
  * 基线=世界原点 (0,0)（東京湾海面）的绝对高程，全国同一常量——不是各格各自归零。
"""
import argparse
import base64
import concurrent.futures as futures
import gzip
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy import ndimage  # GLO-90 陡山空洞的近邻愈合（南阿尔卑斯/日本阿尔卑斯实测有成片缺测）

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import pack_codec  # noqa: E402  RCPK 二进制容器
# import-japan.py 文件名带连字符不能常规 import，按路径装载共享其投影工具
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location("japan_common", ROOT / "tools" / "import-japan.py")
_japan_common = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_japan_common)
PREFS, REGISTRY, project, inverse = _japan_common.PREFS, _japan_common.REGISTRY, _japan_common.project, _japan_common.inverse


def set_registry(registry_path):
    """切换国家注册表（默认日本）：投影与输出前缀随注册表走。"""
    global REGISTRY, PROJ
    REGISTRY = _japan_common.configure(registry_path)
    PROJ = REGISTRY["projection"]["proj"]


DEM_DIR = ROOT / ".map-cache" / "dem"
BASELINE_STEPS = 180


def grid_window(bounds, margin, step):
    x0, z0, x1, z1 = bounds
    gx0 = math.floor((x0 - margin) / step) * step
    gz0 = math.floor((z0 - margin) / step) * step
    cols = math.ceil((x1 + margin - gx0) / step)
    rows = math.ceil((z1 + margin - gz0) / step)
    return gx0, gz0, cols, rows


def pick_step(bounds, margin, ladder):
    """格数超预算就沿梯子升步长：包体与运行时内存都随格数走（北海道 180m 要 17MB，300m 只要 6MB）。"""
    for step in ladder:
        _, _, cols, rows = grid_window(bounds, margin, step)
        if cols * rows <= 3_600_000:
            return step
    return ladder[-1]


def national_baseline(tiles_dir=DEM_DIR):
    """世界原点 (0,0) 的绝对高程——全国统一基线常量。東京湾海面 ≈0m，Int16 相对它存全国无溢出。"""
    gx0, gz0, cols, rows = -720, -720, 8, 8  # ±720m 窗口 @180m
    step = BASELINE_STEPS
    sources = needed_tiles(gx0, gz0, cols, rows, step, tiles_dir)
    ground = np.zeros((rows, cols), dtype=np.float32)
    east, north = 0.0, 0.0
    grid = from_origin(east + gx0 - step / 2, north - gz0 + step / 2, step, step)
    for path in sources:
        with rasterio.open(path) as source:
            reproject(rasterio.band(source, 1), ground, dst_transform=grid, dst_crs=PROJ,
                      dst_nodata=-9999, resampling=Resampling.average, init_dest_nodata=False)
    return round(float(ground[rows // 2, cols // 2]))


def needed_tiles(gx0, gz0, cols, rows, step, tiles_dir, land_filter=False):
    """网格四角反投影决定要哪些 1° 瓦片；land_filter 只留与任一県窗口相交的。
    S3 上不存在的瓦片（纯外海，如 N36/E141）记 .404 标记跳过——其格点由 -9999 填 0 兜底。"""
    corners = [(gx0, gz0), (gx0 + cols * step, gz0), (gx0, gz0 + rows * step), (gx0 + cols * step, gz0 + rows * step)]
    pts = [inverse(x, z) for x, z in corners]
    lons = [p[0] for p in pts]
    lats = [p[1] for p in pts]
    wanted = []
    for lat in range(math.floor(min(lats)), math.ceil(max(lats))):
        for lon in range(math.floor(min(lons)), math.ceil(max(lons))):
            # 南/西半球瓦片用 S/W 前缀与绝对值（新西兰全国在 34–48°S）
            ns = 'N' if lat >= 0 else 'S'
            ew = 'E' if lon >= 0 else 'W'
            name = f"Copernicus_DSM_COG_30_{ns}{abs(lat):02d}_00_{ew}{abs(lon):03d}_00_DEM"
            if land_filter and not tile_near_land(lon, lat):
                continue
            wanted.append(name)
    missing = [n for n in wanted if not (tiles_dir / f"{n}.tif").exists()]
    missing = download_tiles(missing, tiles_dir)
    return [tiles_dir / f"{n}.tif" for n in wanted if (tiles_dir / f"{n}.tif").exists()]


def tile_near_land(lon, lat, pad=0.6):
    for pref in REGISTRY["prefectures"]:
        w0, s0, w1, n0 = pref["win"]
        if lon + 1 > w0 - pad and lon < w1 + pad and lat + 1 > s0 - pad and lat < n0 + pad:
            return True
    return False


def download_tiles(names, tiles_dir):
    """并行拉缺失瓦片；404（纯外海无此瓦片）写 .404 标记跳过，其他失败照常报错。返回仍缺的清单。"""
    tiles_dir.mkdir(parents=True, exist_ok=True)
    pending = [n for n in names if not (tiles_dir / f"{n}.404").exists()]

    def fetch(name):
        url = f"https://copernicus-dem-90m.s3.amazonaws.com/{name}/{name}.tif"
        out = tiles_dir / f"{name}.tif"
        tmp = out.with_suffix(".tif.part")
        print(f"  DEM 下载 {name}.tif …", flush=True)
        result = subprocess.run(["curl", "-fsSL", "--retry", "3", "-w", "%{http_code}", "-o", str(tmp), url],
                                capture_output=True, text=True)
        if result.returncode != 0 or not tmp.exists() or tmp.stat().st_size < 1024:
            tmp.unlink(missing_ok=True)
            if result.stdout == "404":
                (tiles_dir / f"{name}.404").write_text("404\n")
                return None
            raise RuntimeError(f"DEM 瓦片下载失败 {url}")
        with rasterio.open(tmp) as probe:
            probe.read(1)
        tmp.replace(out)
        return name

    with futures.ThreadPoolExecutor(8) as pool:
        for name in pool.map(fetch, pending):
            if name:
                print(f"  DEM 完成 {name}.tif", flush=True)
    return [n for n in names if not (tiles_dir / f"{n}.tif").exists()]


def fetch_glo30(sources, tiles_dir):
    """GLO-30（同桶，命名 _30_→_10_）当空洞判别的真值基准：ESA 编辑版陆上无源生空洞。
    远洋无瓦片（404）记 .n30 跳过。返回 {瓦片名: 本地路径}。"""
    out, jobs = {}, []
    for path in sources:
        name30 = path.stem.replace("_30_", "_10_")
        tif = tiles_dir / f"{name30}.tif30"
        if tif.exists():
            out[name30] = tif
        elif not (tiles_dir / f"{name30}.n30").exists():
            jobs.append((name30, tif))

    def fetch(job):
        name30, tif = job
        tmp = tif.with_suffix(".tif30.part")
        url = f"https://copernicus-dem-30m.s3.amazonaws.com/{name30}/{name30}.tif"
        for _attempt in (1, 2):
            r = subprocess.run(["curl", "-fsSL", "--retry", "3", "-w", "%{http_code}", "-o", str(tmp), url],
                               capture_output=True, text=True)
            if r.returncode == 0 and tmp.exists() and tmp.stat().st_size >= 1024:
                try:  # 完整性：全波段解码（S45_E167 的截断块在 (2,0)，4×4 角窗探测漏过）
                    with rasterio.open(tmp) as probe:
                        probe.read(1)
                    tmp.replace(tif)
                    return
                except Exception:
                    pass
            tmp.unlink(missing_ok=True)
            if r.stdout == "404":
                (tiles_dir / f"{name30}.n30").write_text("404\n")
                return
        raise RuntimeError(f"GLO-30 瓦片下载失败 {url}")

    if jobs:
        print(f"  GLO-30 真值瓦片拉 {len(jobs)} 块 …", flush=True)
        with futures.ThreadPoolExecutor(8) as pool:
            list(pool.map(fetch, jobs))
        for name30, tif in jobs:
            if tif.exists():
                out[name30] = tif
    return out


def build_grid(bounds, margin, step, tiles_dir, land_filter):
    gx0, gz0, cols, rows = grid_window(bounds, margin, step)
    sources = needed_tiles(gx0, gz0, cols, rows, step, tiles_dir, land_filter)
    ground = np.zeros((rows, cols), dtype=np.float32)
    east, north = 0.0, 0.0  # aeqd 中心 (137.5,36.5) 投影值就是 (0,0)
    grid = from_origin(east + gx0 - step / 2, north - gz0 + step / 2, step, step)
    for path in sources:
        with rasterio.open(path) as source:
            reproject(rasterio.band(source, 1), ground, dst_transform=grid, dst_crs=PROJ,
                      dst_nodata=-9999, resampling=Resampling.average, init_dest_nodata=False)
    # GLO-90 的陡山雷达空洞有两副面孔，都曾静默落成 0 m「海平面峡谷」（NZ 南阿尔卑斯实测：
    # S44_E169 源瓦片 60% 像素是字面 0、S43_E169 含陆瓦片在桶里直接 404 被当纯洋面）：
    #   a) 瓦片内 nodata/-9999——占比 >20% 说明瓦片集真不完整，硬报错；
    #   b) 字面 0 值像素 / 瓦片缺失留白——按连通块识别：环带（膨胀 3 格）陆地占比 >55%，
    #      且 GLO-30 交叉验证（ESA 编辑版，陆上无源生空洞：Mt Cook 瓦片实测 max 3658m，
    #      GLO-90 同瓦片 60% 是字面 0）簇内采样点中位高程 >15m。GLO-30 是决定性判据：
    #      真海（海湾/潮滩）在 GLO-30 里就是 0，天然被拒；空洞在 GLO-30 里是真实地形
    #      （高有山低有谷，Ōhariu 谷 27m 也能救——阈值只挡真海平面，不挡低地）。
    # 空洞愈合而非报错；离谱（>45%，判据失灵）才硬报错。愈合**优先直接采 GLO-30 真值**
    # （洞区有真实高程，比近邻传播忠实得多；南阿尔卑斯能长回 3.7km 真峰），GLO-30 缺席的
    # 格退化用最近实测格传播（distance transform），最后对愈合区 8 轮 3×3 平滑融接缝
    # ——远洋自然落在海平面。
    ref30 = None
    t30 = fetch_glo30(sources, tiles_dir)
    if t30:
        ref30 = np.zeros((rows, cols), dtype=np.float32)
        for path in t30.values():
            with rasterio.open(path) as source:
                reproject(rasterio.band(source, 1), ref30, dst_transform=grid, dst_crs=PROJ,
                          dst_nodata=-9999, resampling=Resampling.average, init_dest_nodata=False)
    void = ground == -9999
    nodata = int(np.count_nonzero(void))
    if nodata / ground.size > 0.2:
        raise RuntimeError(f"DEM 缺测 {nodata} 格（{nodata/ground.size*100:.1f}%）——瓦片集不完整")
    sea0 = ground < 0.5
    lab, n = ndimage.label(sea0)
    if n:
        land = ground > 1.0
        for k in range(1, n + 1):
            m = lab == k
            if int(m.sum()) < 4:
                continue  # 碎屑=河口的零星水色
            ring = ndimage.binary_dilation(m, iterations=3) & ~m
            if not ring.any() or land[ring].mean() < 0.55:
                continue  # 环带多水：贴海湾区，保持海面
            ys, xs = np.where(m)
            if ref30 is not None:
                idx = np.linspace(0, len(ys) - 1, min(25, len(ys))).astype(int)
                vals = ref30[ys[idx], xs[idx]]
                strong = float(np.median(vals)) > 15
            else:
                strong = float(np.median(ground[ring])) > 150
            if strong:
                void |= m
    holes = int(np.count_nonzero(void))
    if holes:
        ratio = holes / ground.size
        if ratio > 0.45:
            raise RuntimeError(f"DEM 空洞 {holes} 格（{ratio*100:.1f}%）——判据失灵？")
        ground[void] = -9999
        ind = ndimage.distance_transform_edt(void, return_distances=False, return_indices=True)
        nearest = ground[tuple(ind)]
        fill = np.where(ref30 > 0.5, ref30, nearest) if ref30 is not None else nearest
        ground[void] = fill[void]
        rows_, cols_ = ground.shape
        for _ in range(8):
            pad = np.pad(ground, 1, mode="edge")
            blur = sum(pad[z:z + rows_, x:x + cols_] for z in range(3) for x in range(3)) / 9
            ground[void] = blur[void]
        print(f"  DEM 空洞 {holes} 格（{ratio*100:.2f}%）：GLO-30 真值/近邻愈合 + 缝合平滑")
    pad = np.pad(ground, 1, mode="edge")
    ground = sum(pad[z:z + rows, x:x + cols] * weight
                 for z, row in enumerate(((1, 2, 1), (2, 4, 2), (1, 2, 1)))
                 for x, weight in enumerate(row)) / 16
    return gx0, gz0, cols, rows, ground


def encode_field(ground, baseline):
    packed = base64.b64encode(np.rint(ground - baseline).astype("<i2").tobytes()).decode("ascii")
    chunk = 12000
    return [packed[i:i + chunk] for i in range(0, len(packed), chunk)]


def read_pack(pack_path):
    """RCPK 二进制包 → dict；旧 JSON 包原样兼容。"""
    raw = gzip.decompress(pack_path.read_bytes())
    return pack_codec.decode_pack(raw) if raw[:4] == b"RCPK" else json.loads(raw)


def add_terrain(pack_path, grid, data_key, grid_key):
    data = read_pack(pack_path)
    gx0, gz0, cols, rows, step, ground, baseline = grid
    data[grid_key] = [gx0, gz0, step, cols, rows, baseline]
    data[data_key] = encode_field(ground, baseline)
    pack_codec.write_pack(pack_path, data)
    return data


def write_gzip(out, data):
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").encode("utf-8"), mtime=0))


def regional_terrain_packs():
    prefix = REGISTRY['filePrefix']
    # Address, survey, rail and street packs share the national prefix.
    for region in sorted(REGISTRY['prefectures'],key=lambda p:p['id']):
        path=ROOT/'maps'/f"{prefix}-{region['id']}.gz"
        if path.is_file():
            yield path


def composite_grid(bounds, margin, step):
    """从已愈合的大区格合成粗格（--trunk 的 1800m/900m 都走这里）：空洞已在 180m 治好且跨区
    一致，合成继承之；重叠带按分辨率加权平均；大区窗并集外的远洋自然取 0（海面）。"""
    gx0, gz0, cols, rows = grid_window(bounds, margin, step)
    # grid_window and the runtime identify the first sample by its centre.
    # build_grid already subtracts half a cell for rasterio's corner transform.
    xs = gx0 + np.arange(cols) * step
    zs = gz0 + np.arange(rows) * step
    WX, WZ = np.meshgrid(xs, zs)
    acc = np.zeros((rows, cols), dtype=np.float32)
    wsum = np.zeros((rows, cols), dtype=np.float32)
    packs = 0
    for pack_path in regional_terrain_packs():
        data = read_pack(pack_path)
        gk = next((k for k in data if k.endswith("Grid")), None)
        if not gk:
            continue
        grid = data[gk]
        raw = data[gk[:-4] + "Data"]
        if raw and isinstance(raw[0], (str, bytes)):
            arr = np.frombuffer(base64.b64decode("".join(raw)), dtype="<i2").astype(np.float32)
        else:
            arr = np.asarray(raw, dtype=np.float32)
        if arr.size == 0:
            continue
        px0, pz0, pstep, pcols, prows, pbase = grid[:6]
        if arr.size != pcols * prows:
            continue
        scale = grid[6] if len(grid) > 6 else 1
        arr = arr.reshape(prows, pcols) / scale + pbase
        pc = (WX - px0) / pstep
        pr = (WZ - pz0) / pstep
        inside = (pc >= 0) & (pc < pcols - 1) & (pr >= 0) & (pr < prows - 1)
        ic = np.clip(pc, 0, pcols - 2).astype(int)
        ir = np.clip(pr, 0, prows - 2).astype(int)
        fc = pc - ic
        fr = pr - ir
        v = (arr[ir, ic] * (1 - fc) + arr[ir, ic + 1] * fc) * (1 - fr) \
            + (arr[ir + 1, ic] * (1 - fc) + arr[ir + 1, ic + 1] * fc) * fr
        w = np.where(inside, 1.0 / pstep, 0.0)  # 高分辨率优先
        acc += v * w
        wsum += w
        packs += 1
    ground = np.where(wsum > 0, acc / np.maximum(wsum, 1e-9), 0.0).astype(np.float32)
    print(f"  合成自 {packs} 个大区包 · 覆盖 {float((wsum > 0).mean())*100:.1f}% · 其余按海面 0 m")
    return gx0, gz0, cols, rows, ground


def run_pref(args):
    pref = next(p for p in REGISTRY["prefectures"] if args.pref in (p["id"], p["name"]))
    pack_path = ROOT / "maps" / f"{REGISTRY['filePrefix']}-{pref['id']}.gz"
    if not pack_path.exists():
        raise RuntimeError(f"先跑 import-japan.py --pref {pref['id']} 生成包：{pack_path}")
    pack = read_pack(pack_path)
    bounds = pack["bounds"]
    step = pick_step(bounds, margin=6000, ladder=(180, 240, 300, 360))
    if args.reuse_from and args.reuse_from.is_file():
        previous=read_pack(args.reuse_from)
        grid=previous.get("elevGrid")
        if grid and previous.get("id")==pack["id"]:
            x,z,res,w,h,base=grid
            a,b,c,d=bounds
            if (res<=step and x<=a-4000 and z<=b-4000 and x+(w-1)*res>=c+4000 and
                    z+(h-1)*res>=d+4000 and len(previous["elevData"])==w*h):
                pack.update(elevGrid=grid,elevData=previous["elevData"])
                pack_codec.write_pack(pack_path,pack)
                meta_path=ROOT/".map-cache"/REGISTRY["cacheDir"]/(pref["id"]+".meta.json")
                if meta_path.is_file():
                    meta=json.loads(meta_path.read_bytes())
                    meta.update(terrainStep=res,packBytes=pack_path.stat().st_size)
                    meta_path.write_text(json.dumps(meta,ensure_ascii=False),encoding="utf-8")
                print(f"[{pref['name']}] 复用同坐标系 {res}m 远景地形，基线 {base}m")
                return
    if args.offline:
        raise ValueError(f"离线缺少可复用远景高程 {pack_path.name}")
    print(f"[{pref['name']}] 地形格 @ {step}m …")
    gx0, gz0, cols, rows, ground = build_grid(bounds, 6000, step, DEM_DIR, land_filter=False)
    baseline = national_baseline()
    add_terrain(pack_path, (gx0, gz0, cols, rows, step, ground, baseline), "elevData", "elevGrid")
    meta_path = ROOT / ".map-cache" / REGISTRY["cacheDir"] / f"{pref['id']}.meta.json"
    if meta_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        meta["terrainStep"] = step
        meta["packBytes"] = pack_path.stat().st_size
        meta_path.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    print(f"[{pref['name']}] {cols} × {rows} @ {step}m · 基线 {baseline}m · max {ground.max():.0f}m · "
          f"包 {pack_path.stat().st_size/1048576:.1f} MB")


def run_trunk(args):
    trunk_path = ROOT / "maps" / f"{REGISTRY['filePrefix']}-trunk.gz"
    if not trunk_path.exists():
        raise RuntimeError("先跑 tools/japan-merge-trunk.py 合并出 maps/jp-trunk.gz")
    data = read_pack(trunk_path)
    bounds = data["bounds"]
    baselines=set()
    for p in regional_terrain_packs():
        d = read_pack(p)
        if "elevGrid" in d:
            baselines.add(d["elevGrid"][5])
    if not baselines:
        raise RuntimeError("大区包还没有地形（elevGrid）——先跑各省 --pref 生成再 --trunk（合成依赖已愈合的大区格）")
    if len(baselines)!=1:
        raise ValueError("区域地形基线不一致，请重新生成地形")
    step1800 = pick_step(bounds, margin=10000, ladder=(1800, 2400, 3000))
    print("[trunk] 1800m 兜底格（大区合成）…")
    grid = composite_grid(bounds, 10000, step1800)
    baseline = baselines.pop()
    gx0, gz0, cols, rows, ground = grid
    data["demGrid"] = [gx0, gz0, step1800, cols, rows, baseline]
    data["demData"] = encode_field(ground, baseline)
    pack_codec.write_pack(trunk_path, data)
    print(f"[trunk] 兜底 {cols} × {rows} @ {step1800}m · {trunk_path.stat().st_size/1048576:.1f} MB")
    print("[trunk] 全国 900m 格（大区合成）…")
    step900 = pick_step(bounds, margin=10000, ladder=(900, 1200, 1500))
    gx0, gz0, cols, rows, ground = composite_grid(bounds, 10000, step900)
    dem = {"v": 1, "dem900Grid": [gx0, gz0, step900, cols, rows, baseline],
           "dem900Data": encode_field(ground, baseline)}
    out = ROOT / "maps" / f"{REGISTRY['filePrefix']}-dem-900.gz"
    write_gzip(out, dem)
    print(f"[trunk] 900m {cols} × {rows} @ {step900}m · {out.stat().st_size/1048576:.1f} MB → {out.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    scope = parser.add_mutually_exclusive_group(required=True)
    scope.add_argument("--pref", help="県 id/名称：180m 地形并入県包")
    scope.add_argument("--trunk", action="store_true", help="全国 1800m 兜底 + 900m 格")
    parser.add_argument("--reuse-from",type=Path,help="从同区旧路网包复用覆盖当前范围的远景地形")
    parser.add_argument("--offline",action="store_true",help="仅使用已生成的区域地形")
    parser.add_argument("--registry", type=Path, default=ROOT / "tools" / "japan-prefectures.json",
                        help="全国注册表（默认日本；新西兰用 nz-regions.json）")
    args = parser.parse_args()
    set_registry(args.registry)
    if args.pref:
        run_pref(args)
    else:
        run_trunk(args)


if __name__ == "__main__":
    main()
