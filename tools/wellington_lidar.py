"""Shared LINZ tile selection for Wellington terrain and road profiles."""
import re
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.fill import fillnodata
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling


ORIGIN = Transformer.from_crs(4326, 32660, always_xy=True).transform(174.7762, -41.2865)
# Civic Square coordinates, with a buffer around all four municipalities.
CITY_BOX = (-23040, -44550, 49800, 27570)
COLLECTIONS = ("wellington-city_2025", "hutt-city_2025", "upper-hutt-city_2025",
               "porirua_2023", "wellington_2013-2014")
BUCKET = "https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington"


def sheet_filter(box):
    """Select NZTM 1:10,000 sheets by their footprint, including regional infill."""
    x0, z0, x1, z1 = box
    east, north = Transformer.from_crs(32660, 2193, always_xy=True).transform(
        [ORIGIN[0]+x for x in (x0, x1) for z in (z0, z1)],
        [ORIGIN[1]-z for x in (x0, x1) for z in (z0, z1)])
    # Topo50 BQ31 starts at NZTM (1732000, 5442000). Each parent has 5 x 5
    # sheets. The Wellington window spans rows BP, BQ and BR.
    def overlaps(name):
        match = re.fullmatch(r"B([PQR])(\d\d)_10000_0([1-5])0([1-5])\.tiff", name)
        if not match:
            return False
        row, col, subrow, subcol = match.groups()
        west = 1732000 + (int(col)-31)*24000 + (int(subcol)-1)*4800
        top = 5442000 - (ord(row)-ord("Q"))*36000 - (int(subrow)-1)*7200
        return west < max(east) and west+4800 > min(east) and top > min(north) and top-7200 < max(north)
    return overlaps


def fetch_tile(folder, collection, name, kind):
    path = folder / collection / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".part")
        urllib.request.urlretrieve(f"{BUCKET}/{collection}/{kind}_1m/2193/{name}", tmp)
        tmp.replace(path)
    return path


def terrain_tiles(cache, box):
    keep = sheet_filter(box)
    for collection in COLLECTIONS:
        token, names = None, []
        while True:
            url = f"{BUCKET.rsplit('/', 1)[0]}/?list-type=2&prefix=wellington/{collection}/dem_1m/2193/"
            if token:
                url += "&continuation-token=" + urllib.parse.quote(token, safe="")
            with urllib.request.urlopen(url, timeout=60) as response:
                body = response.read().decode("utf-8")
            names.extend(Path(k).name for k in re.findall(r"<Key>([^<]+\.tiff)</Key>", body))
            nxt = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", body)
            if not nxt:
                break
            token = nxt.group(1)
        selected = sorted(name for name in names if keep(name))
        if not names or (collection == COLLECTIONS[-1] and not selected):
            raise ValueError(f"No matching LINZ sheets for {collection}")
        for name in selected:
            yield fetch_tile(cache, collection, name, "dem")


def terrain_grid(cache, box, step):
    x0, z0, x1, z1 = box
    cols, rows = (x1-x0)//step+1, (z1-z0)//step+1
    grid = from_origin(ORIGIN[0]+x0-step/2, ORIGIN[1]-z0+step/2, step, step)
    ground = np.full((rows, cols), -9999, dtype=np.float32)
    layer = np.empty_like(ground)
    for path in terrain_tiles(cache, box):
        with rasterio.open(path) as source:
            reproject(rasterio.band(source, 1), layer, dst_transform=grid, dst_crs="EPSG:32660",
                      dst_nodata=-9999, resampling=Resampling.average)
        valid = (ground == -9999) & (layer != -9999)
        np.copyto(ground, layer, where=valid)
        print(path.name, int(valid.sum()), flush=True)
    # Only close small return gaps. Never wrap elevations from the opposite
    # edge of the raster onto the coast or let a missing sheet define the grid.
    ground = fillnodata(ground, mask=(ground != -9999).astype("uint8"), max_search_distance=6)
    ground[ground == -9999] = 0.
    pad = np.pad(ground, 1, mode="edge")
    return sum(pad[z:z+rows, x:x+cols] * weight
               for z, weights in enumerate(((1, 2, 1), (2, 4, 2), (1, 2, 1)))
               for x, weight in enumerate(weights)) / 16
