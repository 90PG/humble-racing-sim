"""第 3 步 · 试点走廊 12m 瓦片烘焙器。

产出（maps/nz-corr/）：
  manifest.json   瓦片清单（注入 window.CORRIDOR_PACKS）
  tiles/<key>.gz  单瓦片 {g:[x0,z0,step,nx,nz,baseline,scale], b:base64 Int16}（gzip）

每个 4km 瓦片（334×334 @12m）：
  * LiDAR 1m（NZTM）→ rasterio reproject 到全国 aeqd 帧 12m 格（Resampling.average，与
    import-wellington-terrain-fine.py 同一重采样质量）；新期优先、旧期补洞；
  * 走廊掩膜：距 cls0-2 中心线 ≤150m 的格取 LiDAR 值；其余格回填 180m 区域格上采样值——
    瓦片边缘与引擎现有 180m 层逐值一致（同一双线性公式），天然无缝、gzip 极省；
  * 3×3 找平核（1,2,1;2,4,2;1,2,1)/16，Int16×10 量化（0.1m），基线取中位数。

坐标系备注：dst_crs 用 PROJ4 aeqd（+lat_0=-41.5 +lon_0=172.8 +R=6378137），与引擎
063-imagery 的闭式逆算、geo.py、nz.js 全部同帧。栅格行向 = z 向南（row0 = z0 北缘）。
"""
import argparse, base64, gzip, json, math, sys, os
from pathlib import Path
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from rasterio.crs import CRS

sys.path.insert(0, os.path.dirname(__file__))
from packlib import load_pack
from geo import lonlat_to_nation, nation_to_nztm

AEQD = CRS.from_proj4("+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m +no_defs")
STEP, TILE, NX = 12, 4000, 335          # 334 点跨 4008m：与相邻瓦片重叠 8m，边缘双线性无缝
CORRIDOR_W = 150.0                       # 走廊半宽
SEA = 0.0

class NationGrid:
    """全国帧 Int16 格（区域包 180m / trunk 1800m 通用），numpy 向量化双线性。"""
    def __init__(self, grid, data):
        self.x0, self.z0, self.step, self.nx, self.nz, self.base = grid[:6]
        self.E = np.asarray(data, dtype=np.float64)
    def sample(self, xs, zs):
        gx = (np.asarray(xs, dtype=np.float64) - self.x0) / self.step
        gz = (np.asarray(zs, dtype=np.float64) - self.z0) / self.step
        ix = np.floor(gx).astype(np.int64); iz = np.floor(gz).astype(np.int64)
        ok = (gx >= 0) & (gz >= 0) & (ix < self.nx - 1) & (iz < self.nz - 1)
        ix = np.clip(ix, 0, self.nx - 2); iz = np.clip(iz, 0, self.nz - 2)
        f = gx - ix; g = gz - iz
        E = self.E
        h = (E[iz*self.nx+ix]*(1-f)*(1-g) + E[iz*self.nx+ix+1]*f*(1-g)
             + E[(iz+1)*self.nx+ix]*(1-f)*g + E[(iz+1)*self.nx+ix+1]*f*g)
        return np.where(ok, self.base + h, np.nan)

def corridor_points(roads, bbox):
    """走廊 cls0-2 路中心线按 10m 重采样（全国帧）。"""
    x0, z0, x1, z1 = bbox
    pts = []
    for way, width, cls, lanes, v, nameIdx in roads:
        if cls > 2: continue
        inside = any(x0-300 <= p[0] <= x1+300 and z0-300 <= p[1] <= z1+300 for p in v)
        if not inside: continue
        for i in range(1, len(v)):
            ax, az = v[i-1][0], v[i-1][1]
            bx, bz = v[i][0], v[i][1]
            span = math.hypot(bx-ax, bz-az)
            n = max(1, int(span // 10))
            for k in range(n + 1):
                f = k / n
                x, z = ax + (bx-ax)*f, az + (bz-az)*f
                if x0-40 <= x <= x1+40 and z0-40 <= z <= z1+40:
                    pts.append((x, z))
    return pts

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--bbox", nargs=4, type=float, required=True, metavar=("X0","Z0","X1","Z1"),
                    help="走廊窗口（全国帧 m）")
    ap.add_argument("--lidar-cache", type=Path, default=Path(".map-cache/nz-corr"))
    ap.add_argument("--out", type=Path, default=Path("maps/nz-corr"))
    a = ap.parse_args()
    bx0, bz0, bx1, bz1 = a.bbox

    # —— 全国帧数据 ——
    region_grids, roads_all = [], []
    for f in sorted(os.listdir('maps')):
        if not (f.startswith('nz-') and f.endswith('.gz') and 'part' not in f and 'dem' not in f and f != 'nz-trunk.gz'):
            continue
        meta, roads, elev = load_pack('maps/' + f)
        if meta.get('elevGrid') and elev:
            region_grids.append(NationGrid(meta['elevGrid'], elev))
        roads_all.extend(roads)
    corr = corridor_points(roads_all, (bx0, bz0, bx1, bz1))
    print(f"走廊中心线采样点 {len(corr)}")
    corr = np.asarray(corr, dtype=np.float64)

    # LiDAR 源清单（新期优先）
    index = json.loads((a.lidar_cache / "tiles-index.json").read_text())
    lidars = []
    for ent in index:
        p = Path(ent['path'])
        if p.exists():
            lidars.append(p)
    print(f"LiDAR 源 {len(lidars)} 片")

    a.out.mkdir(parents=True, exist_ok=True)
    (a.out / "tiles").mkdir(exist_ok=True)
    manifest = dict(step=STEP, tile=TILE, nx=NX, corridorWidth=CORRIDOR_W,
        credit="地形 · LINZ 1m LiDAR DEM（多测期合并，新期优先）· CC-BY 4.0",
        tiles={})

    # 走廊窗口覆盖的瓦片
    ix0, ix1 = int(math.floor(bx0 / TILE)), int(math.floor(bx1 / TILE))
    iz0, iz1 = int(math.floor(bz0 / TILE)), int(math.floor(bz1 / TILE))
    for ix in range(ix0, ix1 + 1):
        for iz in range(iz0, iz1 + 1):
            x0, z0 = ix * TILE, iz * TILE
            key = f"c{ix}_{iz}"
            transform = from_origin(x0, -z0, STEP, STEP)
            # 走廊掩膜先行（不依赖 LiDAR）：无走廊格的瓦片=纯 180m 回填，与既有层逐值一致，跳过省体积
            gx = x0 + np.arange(NX) * STEP
            gz = z0 + np.arange(NX) * STEP
            GX, GZ = np.meshgrid(gx, gz)
            dmin = np.full((NX, NX), 1e18)
            xs = corr[:, 0]; zs = corr[:, 1]
            inside = (xs >= x0 - 200) & (xs <= x0 + (NX-1)*STEP + 200) & (zs >= z0 - 200) & (zs <= z0 + (NX-1)*STEP + 200)
            cps = corr[inside]
            for px, pz in cps:
                d = (GX - px)**2 + (GZ - pz)**2
                np.minimum(dmin, d, out=dmin)
            dmin = np.sqrt(dmin)
            mask = dmin <= CORRIDOR_W
            if not mask.any():
                print(f"{key}: 无走廊格，跳过")
                continue
            ground = np.full((NX, NX), -9999, dtype=np.float32)
            used = 0
            # 瓦片四角(带 200m 余量)转 NZTM 做足迹预过滤（两帧数值不同，不能直接比）
            exs=[]; nsn=[]
            for cx, cz in ((x0-200, z0-200), (x0+(NX-1)*STEP+200, z0-200), (x0-200, z0+(NX-1)*STEP+200), (x0+(NX-1)*STEP+200, z0+(NX-1)*STEP+200)):
                e, n = nation_to_nztm(cx, cz)
                exs.append(e); nsn.append(n)
            tx0, tx1, tn0, tn1 = min(exs), max(exs), min(nsn), max(nsn)
            for p in lidars:
                with rasterio.open(p) as src:
                    b = src.bounds
                    if b.right < tx0 or b.left > tx1 or b.bottom > tn1 or b.top < tn0: continue
                    layer = np.full((NX, NX), -9999, dtype=np.float32)
                    reproject(rasterio.band(src, 1), layer, dst_transform=transform,
                              dst_crs=AEQD, dst_nodata=-9999, resampling=Resampling.average,
                              init_dest_nodata=False)
                    fill = (ground == -9999) & (layer != -9999)
                    np.copyto(ground, layer, where=fill)
                    used += 1
            if used == 0:
                print(f"{key}: 无 LiDAR 覆盖，跳过"); continue
            # 180m 上采样（回填非走廊格 + LiDAR 缺测格）
            coarse = np.full((NX, NX), np.nan)
            for g in region_grids:
                h = g.sample(GX.ravel(), GZ.ravel()).reshape(NX, NX)
                take = np.isnan(coarse) & ~np.isnan(h)
                coarse[take] = h[take]
            coarse = np.nan_to_num(coarse, nan=SEA)
            lidar_ok = ground != -9999
            value = np.where(mask & lidar_ok, ground, coarse)
            # 找平核（走廊边缘过渡平滑）
            pad = np.pad(value, 1, mode="edge")
            value = sum(pad[z:z+NX, x:x+NX] * w
                        for z, row in enumerate(((1,2,1),(2,4,2),(1,2,1)))
                        for x, w in enumerate(row)) / 16
            baseline = int(round(float(np.median(value))))
            packed = base64.b64encode(np.rint((value - baseline) * 10).astype("<i2").tobytes()).decode("ascii")
            blob = json.dumps(dict(g=[x0, z0, STEP, NX, NX, baseline, 10], b=packed))
            tile_path = a.out / "tiles" / f"{key}.gz"
            tile_path.write_bytes(gzip.compress(blob.encode("utf-8"), 6))
            corr_cells = int(mask.sum())
            manifest['tiles'][key] = dict(x0=x0, z0=z0, nx=NX, nz=NX,
                url=f"tiles/{key}.gz", lidar=used,
                corrCells=corr_cells, cells=NX*NX)
            mb = tile_path.stat().st_size / 1048576
            print(f"{key}: x0={x0} z0={z0} LiDAR片={used} 走廊格 {corr_cells*100//(NX*NX)}% → {mb:.2f} MB")
    (a.out / "manifest.json").write_text(json.dumps(manifest, indent=1))
    total = sum((a.out/'tiles'/f"{k}.gz").stat().st_size for k in manifest['tiles'])
    print(f"\n完成：{len(manifest['tiles'])} 瓦片，合计 {total/1048576:.2f} MB")

if __name__ == "__main__":
    main()
