"""合并分片烘焙产物到 maps/nz-corr/（试点瓦片保留，同键分片盖旧），之后 node build.js 装配。

用法（本机）：python3 tools/corridor/merge-shards.py [maps/nz-corr-parts/<corrId> ...]
  无参数时合并 maps/nz-corr-parts/ 下全部走廊目录。
"""
import json, shutil, sys
from pathlib import Path

def main():
    root = Path('maps/nz-corr')
    man_path = root/'manifest.json'
    man = json.loads(man_path.read_text()) if man_path.exists() else dict(
        step=12, tile=4000, nx=335, corridorWidth=150.0,
        credit='地形 · LINZ 1m LiDAR DEM（多测期合并）· CC-BY 4.0', tiles={})
    parts = [Path(p) for p in sys.argv[1:]] or sorted(Path('maps/nz-corr-parts').glob('*'))
    n0 = len(man['tiles'])
    for p in parts:
        if not (p/'manifest.json').exists():
            print(f"跳过 {p}（无 manifest）"); continue
        m = json.loads((p/'manifest.json').read_text())
        for k, t in m.get('tiles', {}).items():
            dst = root/'tiles'; dst.mkdir(exist_ok=True)
            shutil.copy2(p/'tiles'/f"{k}.gz", dst/f"{k}.gz")
            man['tiles'][k] = t
        print(f"{p.name}: +{len(m.get('tiles', {}))} 瓦片")
    man['credit'] = '地形 · LINZ 1m LiDAR DEM（多测期合并）· CC-BY 4.0'
    man_path.parent.mkdir(parents=True, exist_ok=True)
    man_path.write_text(json.dumps(man, indent=1))
    total = sum((root/'tiles'/f"{k}.gz").stat().st_size for k in man['tiles'])
    print(f"manifest {n0} → {len(man['tiles'])} 瓦片，合计 {total/1048576:.2f} MB → 跑 node build.js 装配")

if __name__ == '__main__':
    main()
