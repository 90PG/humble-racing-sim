"""Extract NZ tunnel approaches and surrounding ground from LINZ 1 m DEM windows."""
import argparse
from base64 import b64encode
from contextlib import ExitStack
import json
from pathlib import Path
import runpy
import subprocess

import numpy as np
from pyproj import Transformer
import rasterio
from rasterio.windows import Window
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt
from scipy.stats import theilslopes

GRID = runpy.run_path(str(Path(__file__).with_name("corridor") / "fetch-lidar2.py"))
PREFIX = "new-zealand/new-zealand/dem_1m/2193/"
XY = Transformer.from_crs("+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m",
                          2193, always_xy=True)
STEP, SIDE = 16, 65
RADIUS = STEP*(SIDE-1)//2


def extract_dem(cache, stack, sheets, x, z):
    """Fetch just this area. Validate actual sheet bounds, including across band changes."""
    e, n = XY.transform(x, -z)
    a, b = round(e)-RADIUS-64, round(n)+RADIUS+64
    size = 2*(RADIUS+64)
    target = cache / f"{a}_{b}_{size}.npz"
    if target.exists():
        with np.load(target) as data:
            return a, b, data["dem"]
    dem = np.full((size, size), np.nan, dtype=np.float32)
    slots = GRID["tiles_for_bbox"](a, a+size, b-size, b)
    for (sheet, row, col), (west, north) in slots.items():
        if sheet not in sheets:
            left = west-(col-1)*GRID["TW"]
            top = north+(row-1)*GRID["TH"]
            if "list" not in sheets:
                sheets["list"] = {key.split("/")[-1] for key in GRID["list_keys"](PREFIX)}
            actual = GRID["resolve_sheet"](sheet, left, top, {PREFIX: sheets["list"]})
            if not actual or actual[0]+".tiff" not in sheets["list"]:
                sheets[sheet] = None
            else:
                url = GRID["BUCKET"]+PREFIX+actual[0]+".tiff"
                src = stack.enter_context(rasterio.open("/vsicurl/"+url))
                if (src.crs.to_epsg() != 2193 or src.res != (1, 1)
                        or src.bounds.left != left or src.bounds.top != top):
                    raise ValueError(f"Unexpected sheet origin or resolution: {url}")
                sheets[sheet] = src
        src = sheets[sheet]
        if src is None:
            continue
        r, c = src.index(a, b)
        lo, hi = max(0, -r), min(size, src.height-r)
        i, j = max(0, -c), min(size, src.width-c)
        if hi > lo and j > i:
            dem[lo:hi, i:j] = src.read(1, window=Window(i+c, lo+r, j-i, hi-lo),
                                       masked=True, out_dtype="float32").filled(np.nan)
    if np.isfinite(dem).any():
        np.savez_compressed(target, dem=dem)
    return a, b, dem


def sample(window, x, z):
    a, b, dem = window
    e, n = XY.transform(x, -z)
    return map_coordinates(dem, (b-n-.5, e-a-.5), order=1, cval=np.nan)


def estimate_portal(window, path, width):
    """Fit the visible longitudinal grade using only flat, coherent cross-sections."""
    points = np.asarray(path)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    stations = np.arange(6, min(run[-1], 40)+.01, 2)
    if len(stations) < 7:
        return None
    def point(d):
        return np.column_stack([np.interp(d, run, axis) for axis in points.T])
    center = point(stations)
    tangent = point(stations+1)-point(stations-1)
    normal = tangent[:, ::-1]*[-1, 1]/np.maximum(.01, np.linalg.norm(tangent, axis=1)[:, None])
    cross = center[:, None, :]+normal[:, None, :]*np.linspace(-1, 1, 5)[None, :, None]*min(width*.3, 1.6)
    heights = sample(window, cross[:, :, 0], cross[:, :, 1])
    good = np.isfinite(heights).all(axis=1) & (np.ptp(heights, axis=1) < .25)
    d, y = stations[good], np.median(heights[good], axis=1)
    if len(d) < 7 or d[0] > 12 or np.ptp(d) < 12:
        return None
    slope, intercept, *_ = theilslopes(y, d, method="joint")
    residual = np.abs(y-intercept-slope*d)
    if abs(slope) > .18 or np.percentile(residual, 80) > .23 or residual[0] > .4:
        return None
    return round(float(intercept), 2), round(float(slope), 5)


def terrain(window, x, z):
    a, b, dem = window
    valid = np.isfinite(dem)
    if not valid.any():
        return None
    # Ignore missing cells in the low-pass filter. Fade to the regional
    # map near coverage boundaries so a missing coastal cell cannot make a pit.
    support = gaussian_filter(valid.astype(np.float32), 4)
    smoothed = gaussian_filter(np.where(valid, dem, 0), 4)/np.maximum(.001, support)
    offsets = np.arange(SIDE)*STEP-RADIUS
    xx, zz = np.meshgrid(x+offsets, z+offsets)
    h = sample((a, b, smoothed), xx, zz)
    mask = sample((a, b, support), xx, zz) > .7
    if not mask[SIDE//2, SIDE//2]:
        return None
    distances = distance_transform_edt(mask)
    if not mask.all():
        h = h[tuple(distance_transform_edt(~mask, return_distances=False, return_indices=True))]
    confidence = np.minimum(1, distances/5) if not mask.all() else np.ones_like(h)
    return [x, z, b64encode(np.rint(h*10).astype("<i2").tobytes()).decode(),
            None if mask.all() else b64encode(np.rint(confidence*255).astype("u1").tobytes()).decode()]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(".map-cache/nz-portals"))
    parser.add_argument("--output", type=Path, default=Path("src/data/nz-portal-survey.js"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    raw = subprocess.check_output(["node", "harness/wellington-seams.js", "--national", "--survey-portals"],
                                  text=True)
    sites = json.loads(raw.splitlines()[-1])
    grids, portals, sheets = [], [], {}
    with ExitStack() as stack:
        stack.enter_context(rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="35",
                                         GDAL_HTTP_MAX_RETRY="2"))
        for site in sorted(sites, key=lambda v: v["path"][0]):
            x, z = site["path"][0]
            cx, cz = (round(v/128)*128 for v in (x, z))
            window = extract_dem(args.cache, stack, sheets, cx, cz)
            if not any(g[0] == cx and g[1] == cz for g in grids):
                grid = terrain(window, cx, cz)
                if grid:
                    grids.append(grid)
            fit = estimate_portal(window, site["path"], site["width"])
            if fit is not None:
                portals.append([x, z, *fit])
            print(site["id"], site["name"], x, z, fit, flush=True)
    payload = dict(step=STEP, side=SIDE, grids=grids, portals=portals)
    if not grids or not portals:
        raise ValueError("Missing terrain or approach support")
    text = "// Derived from the LINZ NZ 1 m DEM and OSM by tools/nz_portal_survey.py.\n"
    text += "const NZ_PORTAL_SURVEY="+json.dumps(payload, separators=(",", ":"))+";\n"
    args.output.write_text(text, encoding="utf8")
    print(len(sites), "sites,", len(grids), "ground windows,", len(portals), "supported approaches")


if __name__ == "__main__":
    main()
