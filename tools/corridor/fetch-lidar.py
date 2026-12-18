"""走廊 LiDAR 补下 v2：v1 基础上补三件事（验证通过后整体替换 fetch-lidar.py）。

  1) 主清单瓦片做 bounds 完整性校验——个别测区文件名的字母带与内容错位（实测 auckland
     BA30_10000_0104 内容实际在 BC30 位置），错位文件弃用，该瓦片位转国家级补洞；
  2) 主清单 0 覆盖的瓦片位用国家级整图幅补洞（.map-cache/nz-corr/collections-national.json，
     1m 拼接优先、8m 等高线兜底）：/vsicurl 远程开窗只裁走廊窗口（几十 MB），不整图幅下载；
  3) 下载加网络重试——瞬时 SSL 断连不再废掉整条走廊。

图幅网格（Wellington 试点 + Canterbury/Otago 瓦片实测标定，全国通用）：
  * 1:10k 瓦片 4800m(E) × 7200m(N)，1m 分辨率，文件名 SHEET_10000_RRCC（RR 行自北向南，CC 列自西向东）；
  * 图幅号数字 = 东西列：col01 西缘 E0 = 1732000 + (num-31)*24000；
  * 字母带 = 南北：BQ 带 row01 顶 = 5442000，带距 36000；第二字母向北递减（BQ→BP→…→BA→AZ）、
    向南递增（BQ→BR→…→BZ→CA→CB…；BZ→CA 实测于 waimate_2026，CB 实测于 cardrona_2025），
    首字母随进位增减；
  * 测区清单：.map-cache/nz-corr/collections.json（build-collections.py 扫桶生成，108 测区，新→旧）；
    缺文件时回退惠灵顿三测区（试点行为不变）。
"""
import math, re, sys, json, time, urllib.request, urllib.error
from pathlib import Path
from urllib.parse import quote

BUCKET = "https://nz-elevation.s3-ap-southeast-2.amazonaws.com/"
BAND_TOP_Q = 5442000   # BQ 带 row01 顶
COL0_31 = 1732000      # 31 列 col01 西缘
TW, TH = 4800, 7200    # 瓦片 E/N 尺寸
SHEET_STEP, BAND_STEP = 24000, 36000
DEFAULT_COLLECTIONS = [
    "wellington/upper-hutt-city_2025/dem_1m/2193/",
    "wellington/south-wairarapa_2025/dem_1m/2193/",
    "wellington/wellington_2013-2014/dem_1m/2193/",
]
FALLBACK_DEFAULT = ".map-cache/nz-corr/collections-national.json"

def band_id(b):
    """b=0 → 'BQ'（row01 顶 5442000）；b>0 向北，b<0 向南。第二字母随进位循环。"""
    k = ord('Q') - b
    if 65 <= k <= 90: return 'B' + chr(k)
    if k > 90:                        # 南向进位：BZ→CA→CB…（实测 waimate CA、cardrona CB）
        return chr(ord('B') + 1 + (k-91)//26) + chr(ord('A') + (k-91) % 26)
    n = 65 - k                        # 北向进位：BA→AZ→AY…（northland AX/AY 实测）
    return chr(ord('B') - 1 - (n-1)//26) + chr(ord('Z') - (n-1) % 26)

def tiles_for_bbox(e0, e1, n0, n1):
    """返回 {(sheet, row, col): (E0, N0)}——正负各留一带/列余量。"""
    out = {}
    b0 = math.floor((n0 - BAND_TOP_Q)/BAND_STEP) - 1
    b1 = math.ceil((n1 - BAND_TOP_Q)/BAND_STEP) + 1
    c0 = math.floor((e0 - COL0_31)/SHEET_STEP) - 1
    c1 = math.ceil((e1 - COL0_31)/SHEET_STEP) + 1
    for b in range(b0, b1+1):
        bid = band_id(b)
        top = BAND_TOP_Q + b*BAND_STEP
        for row in range(1, 6):
            n_top = top - (row-1)*TH
            if n_top - TH > n1 or n_top < n0: continue
            for num in range(c0+31, c1+31+1):
                col_e0 = COL0_31 + (num-31)*SHEET_STEP
                for col in range(1, 6):
                    e_left = col_e0 + (col-1)*TW
                    if e_left > e1 or e_left + TW < e0: continue
                    out[(f"{bid}{num}", row, col)] = (e_left, n_top)
    return out

def list_keys(prefix):
    keys, token = [], None
    while True:
        url = f"{BUCKET}?list-type=2&prefix={quote(prefix, safe='/')}"
        if token: url += f"&continuation-token={quote(token)}"
        with urllib.request.urlopen(url, timeout=60) as r:
            body = r.read().decode()
        keys += re.findall(r"<Key>([^<]+\.tiff)</Key>", body)
        m = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", body)
        if not m: break
        token = m.group(1)
    return keys

def load_collections(path=None):
    p = Path(path) if path else Path(".map-cache/nz-corr/collections.json")
    if p.exists(): return json.loads(p.read_text())
    return DEFAULT_COLLECTIONS

def fetch_to(url, path):
    """下载 + 网络重试（瞬时 SSL/连接断不再废掉整条走廊）。"""
    for i in range(3):
        try:
            urllib.request.urlretrieve(url, path)
            return True
        except urllib.error.HTTPError as ex:
            print(f"  HTTP {ex.code}，跳过")
            return False
        except (urllib.error.URLError, OSError) as ex:
            if i == 2:
                print(f"  网络错误放弃：{ex}")
                return False
            wait = 5 * (i + 1)
            print(f"  网络错误 {ex}，{wait}s 后重试")
            time.sleep(wait)
    return False

def bounds_ok(path, e, n):
    """校验瓦片文件 bounds 与命名几何一致（字母带错位的文件在此弃用）。"""
    try:
        import rasterio
        with rasterio.open(path) as src:
            b = src.bounds
        return (abs(b.left - e) < 200 and abs(b.top - n) < 200
                and abs(b.right - (e+TW)) < 200 and abs(b.bottom - (n-TH)) < 200)
    except Exception as ex:
        print(f"  !! 打不开 {path}: {ex}")
        return False

def sheet_origin(e, n, row, col):
    """由瓦片 (row,col) 西/北缘反推整图幅西缘/顶缘。"""
    return e - (col-1)*TW, n + (row-1)*TH

_sheet_bounds_cache = {}
def sheet_actual_bounds(name):
    """国家级整图幅实测 bounds（/vsicurl 只读表头），返回 (西缘, 顶缘) 或 None。
    实测校准是必须的：字母带公式在北半段错 2 带（AX27 实际顶缘 6054000，公式 6126000，
    偏移恰好 -72000m）——按公式开窗会裁到 72km 外的地形并贴上错误坐标（v2 实锤 bug）。"""
    if name in _sheet_bounds_cache: return _sheet_bounds_cache[name]
    import rasterio
    for prefix in ("new-zealand/new-zealand/dem_1m/2193/",
                   "new-zealand/new-zealand-contour/dem_8m/2193/"):
        try:
            with rasterio.open('/vsicurl/' + BUCKET + prefix + name + '.tiff') as src:
                b = src.bounds
                _sheet_bounds_cache[name] = (b.left, b.top)
                return _sheet_bounds_cache[name]
        except Exception:
            pass
    _sheet_bounds_cache[name] = None
    return None

def resolve_sheet(sheet, fe0, fntop, fb_listings):
    """公式图幅名 → 实际覆盖该槽位的图幅名与真实 origin；邻带字母平移探测自校准。"""
    ab = sheet_actual_bounds(sheet)
    if ab and abs(ab[0]-fe0) <= 1000 and abs(ab[1]-fntop) <= 1000:
        return sheet, ab[0], ab[1]
    num = int(re.match(r"[A-Z]+(\d+)$", sheet).group(1))
    b = round((fntop - BAND_TOP_Q)/BAND_STEP)
    all_names = set.union(*fb_listings.values()) if fb_listings else set()
    for shift in (2, -2, 1, -1, 3, -3, 4, -4):
        name2 = band_id(b + shift) + str(num)
        if f"{name2}.tiff" not in all_names: continue
        ab2 = sheet_actual_bounds(name2)
        if ab2 and abs(ab2[0]-fe0) <= 1000 and abs(ab2[1]-fntop) <= 1000:
            return name2, ab2[0], ab2[1]
    return None

def crop_valid_fraction(path):
    """裁剪产物有效率（nodata 反数）——全 nodata 的裁剪视为无数据，不阻断低分辨率兜底。"""
    import rasterio, numpy as np
    with rasterio.open(path) as src:
        a = src.read(1, masked=True)
    if not np.ma.is_masked(a): return 1.0
    return 1.0 - float(a.mask.mean())

def crop_remote(prefix, sheet, E0, Ntop, res, win, out_path):
    """/vsicurl 打开国家级整图幅，只裁走廊窗口（±64px 余量）落成本地小 tiff。
    E0/Ntop 必须是 resolve_sheet 实测值，不能用公式推（北半段差 2 带）。"""
    import rasterio, numpy as np
    from rasterio.windows import Window
    from rasterio.transform import from_origin
    c0 = max(0, int((win[0]-E0)/res) - 64); c1 = int((win[1]-E0)/res) + 64
    r0 = max(0, int((Ntop-win[3])/res) - 64); r1 = int((Ntop-win[2])/res) + 64
    with rasterio.open('/vsicurl/' + BUCKET + prefix + sheet + '.tiff') as src:
        c1, r1 = min(c1, src.width), min(r1, src.height)
        if c1 <= c0 or r1 <= r0: return False
        a = src.read(1, window=Window(c0, r0, c1-c0, r1-r0))
        prof = dict(driver='GTiff', height=r1-r0, width=c1-c0, count=1, dtype=str(a.dtype),
                    crs=src.crs, transform=from_origin(E0 + c0*res, Ntop - r0*res, res, res),
                    nodata=src.nodata, compress='deflate', tiled=False)
        with rasterio.open(out_path, 'w', **prof) as dst:
            dst.write(a, 1)
    return True

def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--e0", type=float, required=True, help="NZTM 西缘")
    ap.add_argument("--e1", type=float, required=True, help="NZTM 东缘")
    ap.add_argument("--n0", type=float, required=True, help="NZTM 南缘")
    ap.add_argument("--n1", type=float, required=True, help="NZTM 北缘")
    ap.add_argument("--cache", type=Path, default=Path(".map-cache/nz-corr"))
    ap.add_argument("--collections-file", default=None)
    ap.add_argument("--fallback-collections", default=None,
                    help="国家级补洞清单（整图幅 tiff）；缺省用 collections-national.json（无则不补洞）")
    ap.add_argument("--regions", default=None,
                    help="只列这些大区的测区（逗号分隔，前缀双匹配），省 S3 列举；缺省全测区")
    a = ap.parse_args()
    colls = load_collections(a.collections_file)
    if a.regions:
        want_r = [r.strip() for r in a.regions.split(',')]
        colls = [c for c in colls
                 if any(c.split('/')[0].startswith(r) or r.startswith(c.split('/')[0]) for r in want_r)]
    fb_path = a.fallback_collections or FALLBACK_DEFAULT
    fb_colls = load_collections(fb_path) if Path(fb_path).exists() else []
    want = tiles_for_bbox(a.e0, a.e1, a.n0, a.n1)
    print(f"目标 {len(want)} 瓦片位 × {len(colls)} 测区清单（国家级补洞 {len(fb_colls)} 清单）")
    listings = {c: set(k.split('/')[-1] for k in list_keys(c)) for c in colls}
    fb_listings = None      # 懒加载：只在出现 0 覆盖瓦片位时才列举国家级清单
    got = []
    for (sheet, row, col), (e, n) in sorted(want.items()):
        name = f"{sheet}_10000_0{row}0{col}.tiff"
        # 下载所有测区副本（2025 城区航飞只盖建成区，旧期区域测绘补山体——
        # 烘焙按格 first-wins：清单新→旧，新期优先、旧期补洞）+ bounds 完整性校验
        for c in colls:
            if name not in listings[c]: continue
            folder = a.cache / c.split('/')[1]
            folder.mkdir(parents=True, exist_ok=True)
            path = folder / name
            if not path.exists() or path.stat().st_size == 0:
                print(f"下载 {c}{name}")
                if not fetch_to(f"{BUCKET}{c}{quote(name)}", path):
                    continue
            else:
                print(f"已有 {c}{name}")
            if bounds_ok(path, e, n):
                got.append(dict(coll=c, path=str(path), e=e, n=n, sheet=sheet, row=row, col=col))
            else:
                print(f"  !! bounds 与瓦片命名不符，弃用（测区文件名字母带错位）{path.name}")
        if not any(g['sheet'] == sheet and g['row'] == row and g['col'] == col for g in got):
            # 国家级整图幅补洞：1m 拼接优先、8m 等高线兜底，整图幅只裁走廊窗口。
            # 图幅名经 resolve_sheet 实测校准（字母带公式北半段错 2 带），
            # 裁剪后过有效率门禁——全 nodata 的裁剪视为无数据，不再阻断低分辨率兜底。
            if fb_colls and fb_listings is None:
                fb_listings = {c: set(k.split('/')[-1] for k in list_keys(c)) for c in fb_colls}
                print(f"国家级补洞清单就位 × {len(fb_colls)}")
            fe0, fntop = sheet_origin(e, n, row, col)
            for c in (fb_colls or []):
                if f"{sheet}.tiff" not in fb_listings.get(c, set()): continue
                res = 8 if 'dem_8m' in c else 1
                resv = resolve_sheet(sheet, fe0, fntop, fb_listings)
                if resv is None:
                    print(f"  !! {sheet} 实测 bounds 与公式不符且邻带无替代，跳过")
                    continue
                sname, E0, Ntop = resv
                if sname != sheet:
                    print(f"  图幅重定向 {sheet} → {sname}（实测西缘 {E0:.0f} 顶缘 {Ntop:.0f}）")
                out = a.cache / 'national' / f"{sname}_r{res}.tiff"
                out.parent.mkdir(parents=True, exist_ok=True)
                if not out.exists() or out.stat().st_size == 0:
                    print(f"补洞裁剪 {c}{sname}.tiff @ {res}m → {out.name}")
                    try:
                        if not crop_remote(c, sname, E0, Ntop, res, (a.e0, a.e1, a.n0, a.n1), out):
                            print("  远程开窗失败/不相交")
                            continue
                        frac = crop_valid_fraction(out)
                        if frac < 0.02:
                            print(f"  裁剪窗口有效率 {frac*100:.0f}% → 视为无数据")
                            continue
                    except Exception as ex:
                        print(f"  裁剪失败 {ex}")
                        continue
                else:
                    print(f"补洞已有 {out.name}")
                got.append(dict(coll=c, path=str(out), e=e, n=n, sheet=sheet, row=row, col=col))
        if not any(g['sheet'] == sheet and g['row'] == row and g['col'] == col for g in got):
            print(f"!! {name} 所有测区均无覆盖")
    print(f"\n就位 {len(got)} 片，总大小 {sum(Path(g['path']).stat().st_size for g in got)/1048576:.0f} MB")
    # 给烘焙器写清单（batch.py 每条走廊独立 cache 目录，互不覆盖）
    a.cache.mkdir(parents=True, exist_ok=True)
    (a.cache / "tiles-index.json").write_text(json.dumps(got, indent=1))

if __name__ == '__main__':
    main()
