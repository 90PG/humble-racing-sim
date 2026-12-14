"""Resample public Copernicus GLO-30 tiles to the Beijing game's metric grid."""
import argparse
import base64
import json
from pathlib import Path

import numpy as np
from pyproj import Transformer
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling

ORIGIN = Transformer.from_crs(4326, 32650, always_xy=True).transform(116.3975, 39.9087)
# 90m 网格（GLO-30 是 30m 点距，180m 格浪费了源精度；60m 会把网页版地形包顶到 ~16MB，90m 是体量/收益平衡点）
STEP = 90
X0, Z0 = -90_000, -133_200
COLS, ROWS = 2122, 2122


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tiles", type=Path, nargs="?", default=Path(".map-cache/dem30"),
                        help="GLO-30 瓦片目录（默认 .map-cache/dem30）")
    parser.add_argument("--output", type=Path, default=Path("src/data/beijing-terrain.js"))
    args = parser.parse_args()
    sources = sorted(args.tiles.glob("Copernicus_DSM_COG_10_N*_DEM.tif"))
    if len(sources) != 9:
        parser.error("需要北京周围的九张 Copernicus GLO-30 DEM 瓦片（注意键名前缀是 DSM_COG_10）：" + " ".join(
            f"curl -fL https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N{l}_00_E{o}_00_DEM/Copernicus_DSM_COG_10_N{l}_00_E{o}_00_DEM.tif"
            for l, o in [(lat, lon) for lat in (39, 40, 41) for lon in (115, 116, 117)]))
    ground = np.full((ROWS, COLS), -9999, dtype=np.float32)
    east, north = ORIGIN
    grid = from_origin(east + X0 - STEP / 2, north - Z0 + STEP / 2, STEP, STEP)
    for path in sources:
        with rasterio.open(path) as source:
            reproject(rasterio.band(source, 1), ground, dst_transform=grid, dst_crs="EPSG:32650",
                      dst_nodata=-9999, resampling=Resampling.average, init_dest_nodata=False)
    if np.any(ground == -9999):
        parser.error(f"DEM 缺少 {np.count_nonzero(ground==-9999)} 个格点")
    # Smooth DSM spikes and keep the game origin near zero elevation.
    pad = np.pad(ground, 1, mode="edge")
    ground = sum(pad[z:z+ROWS, x:x+COLS] * weight
                 for z, row in enumerate(((1, 2, 1), (2, 4, 2), (1, 2, 1)))
                 for x, weight in enumerate(row)) / 16
    baseline = round(float(ground[round(-Z0/STEP), round(-X0/STEP)]))
    packed = base64.b64encode(np.rint(ground-baseline).astype("<i2").tobytes()).decode("ascii")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as output:
        output.write("// Terrain: Copernicus DEM GLO-30 (30 m posting), © European Union / ESA / Copernicus programme.\n")
        output.write("// Produced using Copernicus WorldDEM™ © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH provided under COPERNICUS by the European Union and ESA; all rights reserved.\n")
        output.write("// The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM™.\n")
        output.write(f"const BEIJING_ELEVATION_GRID={json.dumps([X0, Z0, STEP, COLS, ROWS, baseline])};\n")
        output.write("const BEIJING_ELEVATION_DATA=\n")
        output.write("+\n".join(json.dumps(packed[i:i+12000]) for i in range(0, len(packed), 12000)) + ";\n")
    print(f"{COLS} × {ROWS} @ {STEP} m · origin {baseline} m · max {ground.max():.0f} m")


if __name__ == "__main__":
    main()
