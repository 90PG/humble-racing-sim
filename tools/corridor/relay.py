"""单编排器（跑在有国际网的机器上）：本机 S3 fetch → LAN 分发到远端烘焙 → 产物拉回。

背景：10.0.1.79 直连 S3 被断（000）、Clash 节点不可用，但 PyPI 镜像/国内网正常。
架构：本机（S3 直连）顺序 fetch 远端 shard 的每条走廊，每下完一条就 rsync 到远端
~/racing 让它烘焙（--cleanup 控磁盘），产物 rsync 回本机 maps/nz-corr-parts/；
fetch 与远端烘焙以 1 线程流水重叠。远端分片跑完后，本机 shard 由 batch.py --no-fetch 就地烘焙。

用法（本机 repo 根）：.map-cache/venv/bin/python tools/corridor/relay.py [--host resolve79]
远端预置：~/racing 已 rsync 管线文件 + maps/nz-*.gz + collections.json + venv(rasterio/pyproj/numpy)。
"""
import argparse, json, subprocess, sys, os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(__file__))
from geo import nation_to_nztm

HERE = Path(__file__).parent

def sorted_corridors():
    t1 = json.load(open('tools/corridor/slope-report.json'))['t1']
    for c in t1: c['corrId'] = f"{c['region']}-{c['ways'][0]}"
    t1.sort(key=lambda c: -(c['bbox'][2]-c['bbox'][0])*(c['bbox'][3]-c['bbox'][1]))
    return t1   # 与 batch.py --shard 切法一致：按窗口面积排序后取 i::S

def nztm_window(bbox, pad):
    x0, z0, x1, z1 = bbox
    es, ns = [], []
    for x, z in ((x0-pad, z0-pad), (x1+pad, z0-pad), (x0-pad, z1+pad), (x1+pad, z1+pad)):
        e, n = nation_to_nztm(x, z)
        es.append(e); ns.append(n)
    return min(es), max(es), min(ns), max(ns)

def fetch_local(c, pad):
    """本机直连 S3 下载一条走廊的 LiDAR（fetch-lidar 写 tiles-index.json 于结束时）。"""
    corr_id = c['corrId']
    cache = Path(f".map-cache/nz-corr/{corr_id}")
    if (cache/'tiles-index.json').exists():
        print(f"[fetch] {corr_id} 缓存已有，跳过", flush=True)
        return True
    e0, e1, n0, n1 = nztm_window(c['bbox'], pad)
    cmd = [sys.executable, str(HERE/'fetch-lidar.py'), '--e0', f"{e0:.0f}", '--e1', f"{e1:.0f}",
           '--n0', f"{n0:.0f}", '--n1', f"{n1:.0f}", '--cache', str(cache), '--regions', c['region']]
    print('+' + ' '.join(cmd), flush=True)
    return subprocess.run(cmd).returncode == 0 and (cache/'tiles-index.json').exists()

def relay_bake(c, host, pad):
    """rsync 缓存到远端 → 远端 batch.py --ids <id> --no-fetch --cleanup 烘焙 → 产物拉回。"""
    corr_id = c['corrId']
    rcache = f"~/racing/.map-cache/nz-corr/{corr_id}"
    try:
        subprocess.run(['ssh', host, 'rm -rf', rcache], check=True)
        subprocess.run(['rsync', '-a', f".map-cache/nz-corr/{corr_id}/", f"{host}:racing/.map-cache/nz-corr/{corr_id}/"], check=True)
        subprocess.run(['ssh', host, f"cd ~/racing && .map-cache/venv/bin/python tools/corridor/batch.py --ids {corr_id} --no-fetch --cleanup --pad {pad}"], check=True)
        subprocess.run(['rsync', '-a', f"{host}:racing/maps/nz-corr-parts/", "maps/nz-corr-parts/"], check=True)
        print(f"[relay] {corr_id} 完成", flush=True)
        return True
    except subprocess.CalledProcessError as e:
        print(f"[relay] {corr_id} 失败 {e}", flush=True)
        return False

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--host", default="resolve79")
    ap.add_argument("--remote-shard", default="1/2")
    ap.add_argument("--pad", type=float, default=3000)
    a = ap.parse_args()
    i, S = map(int, a.remote_shard.split('/'))
    t1 = sorted_corridors()
    remote = t1[i::S]
    local = t1[(i+1) % S::S] if S == 2 else [c for j, c in enumerate(t1) if j % S != i]
    print(f"远端 shard{i}/{S} {len(remote)} 条：{[c['corrId'] for c in remote]}", flush=True)
    print(f"本机 shard0 {len(local)} 条：{[c['corrId'] for c in local]}", flush=True)
    fails = []
    with ThreadPoolExecutor(max_workers=1) as ex:   # LAN 烘焙串行；fetch 与其流水重叠
        for c in remote:
            if fetch_local(c, a.pad):
                ex.submit(relay_bake, c, a.host, a.pad)
            else:
                fails.append(c['corrId'])
    print(f"远端分片流水结束，开始本机 shard{(i+1) % S}/{S} 烘焙", flush=True)
    subprocess.run([sys.executable, str(HERE/'batch.py'), '--shard', f"{(i+1)%S}/{S}", '--no-fetch', '--pad', str(a.pad)])
    print(f"\nrelay 完成；远端 fetch 失败 {len(fails)} 条：{fails or '无'}", flush=True)

if __name__ == '__main__':
    main()
