"""Bake the Auckland 2024 LINZ survey into a New Zealand region pack.

Keep the unmodified RCPK roads as the fallback at the coverage boundary.
The finer terrain and measured profiles travel only with this region.
"""
import argparse
import base64
import gzip
from pathlib import Path
import urllib.request

import numpy as np
from pyproj import Transformer
import rasterio
from scipy.ndimage import gaussian_filter

from pack_codec import decode_pack, pack_gz
from wellington_road_profiles import fit_road_heights

ROOT = "https://nz-elevation.s3-ap-southeast-2.amazonaws.com/auckland/auckland-part-1_2024"
SHEETS = ("BA31_10000_0405", "BA32_10000_0401", "BA31_10000_0505", "BA32_10000_0501")
NZTM = Transformer.from_crs("+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m",
                            2193, always_xy=True)
WEST, NORTH, EAST, SOUTH = 169300, -519700, 178600, -505800
STEP = 10
BLEND = 400


def tile(cache, kind, sheet):
    path = cache/kind/(sheet+".tiff")
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".part")
        urllib.request.urlretrieve(f"{ROOT}/{kind}_1m/2193/{path.name}", tmp)
        tmp.replace(path)
    return path


def heights(cache, kind, x, z, median=False):
    x, z = np.broadcast_arrays(x, z)
    e, n = NZTM.transform(x.ravel(), -z.ravel())
    out = np.full(e.shape, np.nan)
    for name in SHEETS:
        with rasterio.open(tile(cache, kind, name)) as ds:
            b = ds.bounds
            idx = np.flatnonzero((e >= b.left) & (e < b.right) & (n > b.bottom) & (n <= b.top))
            if not len(idx):
                continue
            i, j = (b.top-n[idx]).astype(int), (e[idx]-b.left).astype(int)
            grid = ds.read(1)
            if median:
                r = np.clip(i[:, None, None]+np.arange(-1, 2)[:, None], 0, ds.height-1)
                c = np.clip(j[:, None, None]+np.arange(-1, 2), 0, ds.width-1)
                out[idx] = np.median(grid[r, c], axis=(1, 2))
            else:
                out[idx] = grid[i, j]
    out[(out < -20) | (out > 1000)] = np.nan
    return out.reshape(x.shape)


def sample_roads(cache, origin, x, z, bridge, *, starts, widths):
    ground = heights(cache, "dem", x, z, True)
    if not np.isfinite(ground).all():
        raise ValueError(f"Missing {np.isnan(ground).sum()} Auckland ground returns")
    deck = np.full_like(ground, np.nan)
    indices = np.flatnonzero(bridge)
    if not len(indices):
        return ground, deck

    # Take a cross-section inside each carriageway. A lower percentile
    # rejects most vehicles and overhead steel. Stay clear of deck edges
    # where surface returns can be the ground or water beneath the span.
    owners = np.searchsorted(starts[1:], indices, side="right")
    before = np.maximum(indices-1, starts[owners])
    after = np.minimum(indices+1, starts[owners+1]-1)
    dx, dz = x[after]-x[before], z[after]-z[before]
    length = np.maximum(.01, np.hypot(dx, dz))
    dx, dz = (dx/length)[:, None], (dz/length)[:, None]
    half = np.maximum(.5, widths[owners]*.5-1)
    offsets = half[:, None]*np.linspace(-1, 1, 13)
    along = np.arange(-6, 7, 1.5)[:, None, None]
    surface = heights(cache, "dsm", x[indices, None]+dx*along-dz*offsets,
                      z[indices, None]+dz*along+dx*offsets)
    # An overhead cross-beam can obscure the entire carriageway. Reject
    # high sections only when the spread exceeds a plausible deck grade.
    sections = np.nanpercentile(surface, 20, axis=2)
    lower = np.nanpercentile(sections, 25, axis=0)
    sections[sections > lower + 1.2] = np.nan
    deck[indices] = np.nanmedian(sections, axis=0)
    return ground, deck


def distance(x, z):
    return min(x-WEST, EAST-x, z-NORTH, SOUTH-z)


def build(data, cache):
    rows, outside = [], set()
    for way, name, width, structure, rank, one, lanes, points in data["roads"]:
        vertices = [points[i:i+4] for i in range(0, len(points), 4)]
        if any(distance(x, z) < 0 for x, z, _, _ in vertices):
            outside.update(p[3] for p in vertices if p[3])
            continue
        # Two OSM vertices can quantise to the same metre in RCPK.
        clean = []
        for point in vertices:
            if clean and point[:2] == clean[-1][:2]:
                if point[3]:
                    clean[-1] = point
                continue
            clean.append(point)
        if len(clean) > 1:
            rows.append([way, name, width, structure, rank, one, lanes, clean])
    fit_road_heights(rows, {}, cache, None, sampler=sample_roads)
    profiles = {}
    for row in rows:
        profile = []
        for x, z, y, key in row[7]:
            weight = 0 if key in outside else min(1, distance(x, z)/BLEND)
            profile.append([x, z, y, round(weight*weight*(3-2*weight), 4)])
        profiles[str(row[0])] = profile
    x, z = np.meshgrid(np.arange(WEST, EAST+1, STEP), np.arange(NORTH, SOUTH+1, STEP))
    terrain = heights(cache, "dem", x, z, True)
    if not np.isfinite(terrain).all():
        raise ValueError("Incomplete Auckland terrain")
    raw = np.rint(gaussian_filter(terrain, .6)*10).astype("<i2")
    data["survey"] = {
        "source": "LINZ Auckland 2024 LiDAR DEM and DSM, NZVD2016, CC BY 4.0",
        "elevGrid": [WEST, NORTH, STEP, x.shape[1], x.shape[0], 0, 10],
        "elevData": base64.b64encode(raw.tobytes()).decode("ascii"), "blend": BLEND,
        "profiles": profiles,
    }
    print(f"Auckland: {len(profiles)} road profiles, {raw.size} terrain samples", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--pack", type=Path, default=Path("maps/nz-auckland.gz"))
    parser.add_argument("--cache", type=Path, default=Path(".map-cache/nz/auckland-2024"))
    parser.add_argument("--output", type=Path)
    parser.add_argument("--offline",action="store_true",help="Require cached DEM/DSM originals")
    args = parser.parse_args()
    if args.offline:
        for kind in ("dem","dsm"):
            for sheet in SHEETS:
                if not (args.cache/kind/(sheet+".tiff")).is_file():
                    raise FileNotFoundError(f"Missing offline {kind} {sheet}")
    blob = gzip.decompress(args.pack.read_bytes())
    data = decode_pack(blob)
    if data["id"] != "auckland":
        parser.error("Expected the Auckland region pack")
    build(data, args.cache)
    result = pack_gz(data, block=12000 if blob[4] == 2 else 0)
    path = args.output or args.pack
    tmp = path.with_suffix(".part")
    tmp.write_bytes(result)
    tmp.replace(path)
