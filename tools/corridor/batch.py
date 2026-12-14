"""全国 T1 走廊批量烘焙：按 slope-report.json 分片，每条走廊独立 fetch→bake。

走廊是独立任务单元——按走廊分片并行，不切单条走廊的数据（烘焙要按格合并全部测期副本）。
两台机器各跑一个分片（各留各的缓存与产物）：
  本机:        .map-cache/venv/bin/python tools/corridor/batch.py --shard 0/2
  10.0.1.79:  python3 tools/corridor/batch.py --shard 1/2   （需 repo 副本 + venv: rasterio/pyproj/numpy）
产物 maps/nz-corr-parts/<corrId>/（manifest+tiles，每条 1-2MB，回传只需这个）；
原始 LiDAR 留在 .map-cache/nz-corr/<corrId>/（烘完可整目录删除）。
回传本机后合并：python3 tools/corridor/merge-shards.py → maps/nz-corr/，再 node build.js 装配。
断点续跑：已出 manifest 的走廊自动跳过（--force 重跑）；--ids 单条调试；--no-fetch 复用已有缓存。
"""
import argparse, json, math, subprocess, sys, os
from pathlib import Path
sys.path.insert(0, os.path.dirname(__file__))
from geo import nation_to_nztm

HERE = Path(__file__).parent

def nztm_window(bbox, pad):
    """全国帧 bbox 外扩 pad 后四角转 NZTM（fetch 吃 NZTM 边界；角点包络必含全域）。"""
    x0, z0, x1, z1 = bbox
    es, ns = [], []
    for x, z in ((x0-pad, z0-pad), (x1+pad, z0-pad), (x0-pad, z1+pad), (x1+pad, z1+pad)):
        e, n = nation_to_nztm(x, z)
        es.append(e); ns.append(n)
    return min(es), max(es), min(ns), max(ns)

def run(cmd):
    print('+' + ' '.join(str(x) for x in cmd), flush=True)
    subprocess.run([str(x) for x in cmd], check=True)

def fetch_cmd(c, cache, pad, regions):
    e0, e1, n0, n1 = nztm_window(c['bbox'], pad)
    cmd = [sys.executable, HERE/'fetch-lidar.py', '--e0', f"{e0:.0f}", '--e1', f"{e1:.0f}",
           '--n0', f"{n0:.0f}", '--n1', f"{n1:.0f}", '--cache', cache]
    if regions: cmd += ['--regions', regions]
    return cmd

def bake_cmd(c, cache, out, pad):
    bx0, bz0, bx1, bz1 = c['bbox']
    return [sys.executable, HERE/'bake-corridor.py', '--bbox',
            f"{bx0-pad:.0f}", f"{bz0-pad:.0f}", f"{bx1+pad:.0f}", f"{bz1+pad:.0f}",
            '--lidar-cache', cache, '--out', out]

def count_tiles(out):
    man = json.loads((Path(out)/'manifest.json').read_text()) if (Path(out)/'manifest.json').exists() else {}
    tiles = man.get('tiles', {})
    kb = sum((Path(out)/'tiles'/f"{k}.gz").stat().st_size for k in tiles)//1024
    return len(tiles), kb

def bake_one(c, pad, force, no_fetch, cleanup=False):
    corr_id = f"{c['region']}-{c['ways'][0]}"
    out = Path(f"maps/nz-corr-parts/{corr_id}")
    if (out/'manifest.json').exists() and not force:
        n0, _ = count_tiles(out)
        if n0 > 0:
            print(f"[{corr_id}] 已烘焙（{n0} 瓦片），跳过")
            return True
        print(f"[{corr_id}] 空 manifest，重跑")
    cache = Path(f".map-cache/nz-corr/{corr_id}")
    if not no_fetch:
        run(fetch_cmd(c, cache, pad, c['region']))
    run(bake_cmd(c, cache, out, pad))
    n, kb = count_tiles(out)
    # 测区过滤没盖住（走廊跨界/命名不同）→ 全测区重试一次
    if n == 0 and not no_fetch:
        print(f"[{corr_id}] 0 瓦片，全测区重试")
        run(fetch_cmd(c, cache, pad, None))
        run(bake_cmd(c, cache, out, pad))
        n, kb = count_tiles(out)
    print(f"[{corr_id}] {n} 瓦片 {kb}KB")
    if n > 0 and cleanup:
        import shutil
        shutil.rmtree(cache, ignore_errors=True)   # 磁盘紧张时：烘完即删原始 tiff（峰值占用降到单走廊 ~700MB）
    return n > 0

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--shard", default=None, help="i/S：第 i 片共 S 片（按窗口面积轮转均分）")
    ap.add_argument("--ids", default=None, help="逗号分隔 corrId，只跑这些")
    ap.add_argument("--pad", type=float, default=3000, help="走廊 bbox 外扩（m），默认 3000")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--no-fetch", action="store_true", help="复用走廊 cache 已有 tiles-index.json")
    ap.add_argument("--cleanup", action="store_true", help="每条走廊烘完即删原始 tiff（磁盘紧张）")
    a = ap.parse_args()
    t1 = json.load(open('tools/corridor/slope-report.json'))['t1']
    for c in t1: c['corrId'] = f"{c['region']}-{c['ways'][0]}"
    if a.ids:
        want = set(a.ids.split(','))
        sel = [c for c in t1 if c['corrId'] in want]
    elif a.shard:
        i, S = map(int, a.shard.split('/'))
        t1.sort(key=lambda c: -(c['bbox'][2]-c['bbox'][0])*(c['bbox'][3]-c['bbox'][1]))
        sel = t1[i::S]
    else:
        sel = t1
    print(f"待跑 {len(sel)} 条：{[c['corrId'] for c in sel]}")
    ok = fail = 0
    for c in sel:
        try:
            if bake_one(c, a.pad, a.force, a.no_fetch, a.cleanup): ok += 1
            else: fail += 1
        except subprocess.CalledProcessError as e:
            fail += 1
            print(f"[{c['corrId']}] 失败 {e}")
    print(f"\n完成 ok={ok} fail={fail}；产物在 maps/nz-corr-parts/")

if __name__ == '__main__':
    main()
