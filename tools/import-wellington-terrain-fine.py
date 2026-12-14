"""Resample the public LINZ Wellington LiDAR 1m DEM tiles to a 12m fine grid for the HD build.

与 tools/import-wellington-terrain.py 同一管线（公开桶、EPSG:2193→32660、NZVD2016、CC-BY 4.0），
差异只在：步长 12 m（30 m 的 2.5 倍密度，山城棱面与路侧坡脚再细一档）、窗口收紧到城区走廊
（Wellington City 全域 + Porirua + Hutt Valley 走廊），供 061-city api.terrain 的细网格分支用。
输出 src/data/wellington-terrain-fine.js（WELLINGTON_ELEVATION_FINE_GRID/DATA）。
"""
import argparse
import base64
import json
import math
from pathlib import Path

import numpy as np
from wellington_lidar import terrain_grid

FINE_BOX = (-7500, -21000, 14500, 8500)
STEP = 12


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(".map-cache/wellington/dem"))
    parser.add_argument("--output", type=Path, default=Path("src/data/wellington-terrain-fine.js"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)

    bx0, bz0, bx1, bz1 = FINE_BOX
    # 窗口圆整到整 STEP 格
    X0 = math.floor((bx0 - 200) / STEP) * STEP
    Z0 = math.floor((bz0 - 200) / STEP) * STEP
    X1 = math.ceil((bx1 + 200) / STEP) * STEP
    Z1 = math.ceil((bz1 + 200) / STEP) * STEP
    ground = terrain_grid(args.cache, (X0, Z0, X1, Z1), STEP)
    ROWS, COLS = ground.shape
    baseline = round(float(ground[round(-Z0 / STEP), round(-X0 / STEP)]))
    # 0.1 m 量化（Int16×10）：整米量化让平路相邻 12 m 格在 1 m 台阶间跳变（滨海码头 12 m 波长 ±0.5 m 假起伏）。
    # 编码规模写入 GRID 第 7 位，061-city api.terrain 读取；缺省 1 = 旧数据（北京）原样。
    SCALE = 10
    packed = base64.b64encode(np.rint((ground - baseline) * SCALE).astype("<i2").tobytes()).decode("ascii")
    with args.output.open("w", encoding="utf-8") as output:
        output.write("// Terrain: LINZ Wellington LiDAR 1m DEM (Wellington City 2025 · Hutt City 2025 · Upper Hutt City 2025 · Porirua 2023 · 2013-2014 regional infill),\n")
        output.write(f"// © Toitū Te Whenua Land Information New Zealand, CC-BY 4.0, resampled to a {STEP} m fine grid by tools/import-wellington-terrain-fine.py.\n")
        output.write(f"// GRID=[x0,z0,step,cols,rows,baseline,scale]：高程 = Int16/scale + baseline（相对游戏原点）。\n")
        output.write(f"const WELLINGTON_ELEVATION_FINE_GRID={json.dumps([X0, Z0, STEP, COLS, ROWS, baseline, SCALE])};\n")
        output.write("const WELLINGTON_ELEVATION_FINE_DATA=\n")
        output.write("+\n".join(json.dumps(packed[i:i + 12000]) for i in range(0, len(packed), 12000)) + ";\n")
    print(f"{COLS} × {ROWS} @ {STEP} m · origin {baseline} m · max {ground.max():.0f} m · base64 {len(packed) / 1048576:.1f} MB")


if __name__ == "__main__":
    main()
