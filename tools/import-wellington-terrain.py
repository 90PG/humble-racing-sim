"""Resample public LINZ Wellington LiDAR 1m DEM tiles to the Wellington game's metric grid."""
import argparse
import base64
import json
from pathlib import Path

import numpy as np
from wellington_lidar import CITY_BOX, terrain_grid

STEP = 30


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(".map-cache/wellington/dem"), help="DEM tile cache")
    parser.add_argument("--output", type=Path, default=Path("src/data/wellington-terrain.js"))
    args = parser.parse_args()
    X0, Z0 = CITY_BOX[:2]
    ground = terrain_grid(args.cache, CITY_BOX, STEP)
    ROWS, COLS = ground.shape
    baseline = round(float(ground[round(-Z0/STEP), round(-X0/STEP)]))
    # 0.1 m 量化（Int16×10）：整米量化曾让平路相邻 12/30 m 格在 1 m 台阶间跳变（滨海码头 12 m 波长 ±0.5 m 假起伏）。
    # 编码规模写入 GRID 第 7 位，061-city api.terrain 读取；缺省 1 = 旧数据（北京）原样。
    SCALE = 10
    packed = base64.b64encode(np.rint((ground-baseline)*SCALE).astype("<i2").tobytes()).decode("ascii")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as output:
        output.write("// Terrain: LINZ Wellington LiDAR 1m DEM (Wellington City 2025 · Hutt City 2025 · Upper Hutt City 2025 · Porirua 2023 · 2013-2014 regional infill),\n")
        output.write(f"// © Toitū Te Whenua Land Information New Zealand, CC-BY 4.0, resampled to a {STEP} m grid by tools/import-wellington-terrain.py.\n")
        output.write(f"// GRID=[x0,z0,step,cols,rows,baseline,scale]：高程 = Int16/scale + baseline（相对游戏原点）。\n")
        output.write(f"const WELLINGTON_ELEVATION_GRID={json.dumps([X0,Z0,STEP,COLS,ROWS,baseline,SCALE])};\n")
        output.write("const WELLINGTON_ELEVATION_DATA=\n")
        output.write("+\n".join(json.dumps(packed[i:i+12000]) for i in range(0,len(packed),12000))+";\n")
    print(f"{COLS} × {ROWS} @ {STEP} m · origin {baseline} m · max {ground.max():.0f} m")


if __name__ == "__main__":
    main()
