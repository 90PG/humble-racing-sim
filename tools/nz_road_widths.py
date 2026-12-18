"""Estimate exposed rural pavement widths from NZTM orthophotos and LiDAR."""
import argparse
from collections import Counter
from contextlib import ExitStack
import json
from pathlib import Path

import numpy as np
import osmium
from pyproj import Transformer
import rasterio
from rasterio.windows import Window
from scipy.ndimage import map_coordinates
from shapely import LineString, STRtree, box

TO_NZTM = Transformer.from_crs(4326, 2193, always_xy=True)
TO_GAME = Transformer.from_crs(2193, "+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m",
                               always_xy=True)
STEP = 4
OFFSET = np.arange(-35, 36) * .2


def candidate(tags):
    if tags.get("highway") not in ("secondary", "tertiary", "unclassified"):
        return False
    if any(tags.get(k) not in (None, "no", "0") for k in
           ("bridge", "tunnel", "covered", "junction", "oneway", "layer",
            "sidewalk", "sidewalk:left", "sidewalk:right", "sidewalk:both", "kerb")):
        return False
    if tags.get("width") or tags.get("width:carriageway") or tags.get("lanes", "2") not in ("1", "2"):
        return False
    if tags.get("surface") not in ("asphalt", "paved", "chipseal", "concrete"):
        return False
    speed = tags.get("maxspeed", "")
    # A posted 50 is common on narrow rural approaches. An isolated way
    # still has to pass the neighbouring-road and cross-section checks.
    return speed in ("NZ:rural", "national") or speed.isdigit() and int(speed) >= 50


def cross_section(rgb, dem, dsm, *, offsets=OFFSET, nominal=None, deck=False):
    """Three parallel colour scans, and a bare-earth and canopy section in metres."""
    if not np.isfinite(rgb).all() or not np.isfinite(dsm).all() or not deck and not np.isfinite(dem).all():
        return None, "no_data"
    center = np.abs(offsets) <= .8
    if not deck and (dsm[center] - dem[center] > .85).any():
        return None, "occluded"
    rgb = np.asarray(rgb, dtype=np.float32)
    colours = np.median(rgb, axis=0)
    ref = np.median(colours[center], axis=0)
    if ref.mean() < 38 or ref.mean() > 205 or np.ptp(ref) > 40:
        return None, "uncertain_center"
    error = np.linalg.norm(colours-ref, axis=1)
    # Exclude a single paint stripe. The region beyond an edge must differ
    # persistently from the centre, across multiple longitudinal samples.
    distances, stripes = [], []
    brightness = rgb.mean(axis=2)
    for side in (-1, 1):
        j = np.arange(6, len(offsets)//2-6)
        k = len(offsets)//2+side*j
        outer = k[:, None]+side*np.arange(1, 6)
        inner = k[:, None]-side*np.arange(4)
        # Markings must be narrow, neutral and brighter than both sides.
        base = np.maximum(np.median(brightness[:, inner[:, 1:]], axis=2),
                          np.median(brightness[:, outer[:, 1:]], axis=2))
        prominence = np.median(brightness[:, k]-base, axis=0)
        bright = (colours[k].mean(axis=1) > ref.mean()+18) & (np.ptp(colours[k], axis=1) < 38)
        # An interior lane divider must never become the edge of a wide road.
        plausible = np.abs(j*.2-nominal*.5)<1.4 if nominal else True
        peaks = np.where(bright & plausible, prominence, 0)
        stripes.append(float(j[peaks.argmax()])*.2 if peaks.max() >= 23 else None)
        # Score the transition BETWEEN k and the next pixel. Window
        # medians alone favour a position several pixels inside the edge.
        contrast = np.linalg.norm(np.median(rgb[:, outer], axis=2)-np.median(rgb[:, inner], axis=2), axis=2)
        baseline = np.median(error[inner], axis=1)
        jump = error[k+side]-error[k]
        score = np.percentile(contrast, 25, axis=0)+.5*jump-.6*baseline-j*.4
        viable = (baseline <= 38) & (np.percentile(error[outer], 25, axis=1) >= 21) & (jump > 4)
        score = np.where(viable & plausible, score, 0)
        distances.append((float(j[score.argmax()])+.5)*.2 if score.max() >= 18 else None)
    if None not in stripes and abs(stripes[0]-stripes[1]) < 2.4 and sum(stripes) >= 2.9:
        distances = [s+.15 for s in stripes]
    elif None in distances:
        return None, "ambiguous_edges"
    left, right = distances
    width = left+right
    if (not 3.2 <= round(width, 1) <= (17 if nominal else 8.6) or abs(left-right) > 2.4
            or nominal and abs(width-nominal)>min(1.5,nominal*.22)):
        return None, "misaligned"
    inside = (offsets >= -left+.5) & (offsets <= right-.5)
    if not deck and (dsm[inside]-dem[inside] > .85).any():
        return None, "occluded"
    if np.percentile(error[inside], 80) > 42:
        return None, "mixed_surface"
    # A ditch or steep bank behind a road edge may have a stronger colour
    # change than the edge itself. Never count that ground as pavement.
    z = (dsm if deck else dem)[inside]
    if np.ptp(z) > .13*width or np.max(np.abs(z[4:]-z[:-4])) > .16:
        return None, "ditch_or_bank"
    return round(width, 1), "accepted"


def sample_tiles(tiles, x, y, bands):
    values = np.full((*x.shape, bands), np.nan, dtype=np.float32)
    for src in tiles:
        col, row = ~src.transform * (x, y)
        mask = ((col >= .5) & (row >= .5) & (col <= src.width-.5) & (row <= src.height-.5)
                & ~np.isfinite(values[..., 0]))
        if not mask.any():
            continue
        u, v = col[mask]-.5, row[mask]-.5
        a, b = int(u.min()), int(v.min())
        window = Window(a, b, int(u.max())-a+2, int(v.max())-b+2)
        grid = src.read(list(range(1, bands+1)), window=window, masked=True, out_dtype="float32").filled(np.nan)
        values[mask] = np.stack([map_coordinates(g, (v-b, u-a), order=1) for g in grid], axis=-1)
    return values


def stable_widths(stations, bounds=None):
    """Limit support to nearby sections on this way and never bridge a long gap."""
    results = []
    for i, (d, x, y, w) in enumerate(stations):
        if bounds and not (bounds[0] <= x < bounds[2] and bounds[1] <= y < bounds[3]):
            continue
        local = [q for q in stations[max(0, i-10):i+11] if abs(q[0]-d) <= 40]
        if len(local) < 5 or local[-1][0]-local[0][0] < 20:
            continue
        widths = np.array([q[3] for q in local])
        mid = np.median(widths)
        if np.median(abs(widths-mid)) > .45 or abs(w-mid) > .75:
            continue
        support = [q for q in local if abs(q[3]-mid) <= .6]
        if len(support) < 5 or max(np.diff([q[0] for q in support])) > 24:
            continue
        gx, gz = TO_GAME.transform(x, y)
        results.append([round(gx, 1), round(-gz, 1), round(float(mid), 1)])
    return results


def road_lines(source, bounds):
    area = box(*bounds).buffer(25)
    west, south, east, north = Transformer.from_crs(2193, 4326, always_xy=True).transform_bounds(*area.bounds)
    lines, eligible = [], {}
    reader = osmium.FileProcessor(str(source)).with_locations().with_filter(osmium.filter.KeyFilter("highway"))
    for way in reader:
        if not way.is_way() or len(way.nodes) < 2 or not all(n.location.valid() for n in way.nodes):
            continue
        if not any(west <= n.lon <= east and south <= n.lat <= north for n in way.nodes):
            continue
        xy = np.array([(n.lon, n.lat) for n in way.nodes])
        line = LineString(np.column_stack(TO_NZTM.transform(*xy.T)))
        if not line.intersects(area):
            continue
        if line.length >= 70 and candidate(way.tags):
            eligible[len(lines)] = way.id
        lines.append(line)
    return lines, eligible


def measure(lines, eligible, bounds, ortho, dem, dsm, ways=None, audit=None):
    index, area = STRtree(lines), box(*bounds).buffer(40)
    total, output = Counter(), {}
    for i, way in eligible.items():
        stats=Counter()
        line, stations = lines[i], []
        road = ways[i] if ways is not None else None
        nominal = road.width if road and not candidate(road.tags) else None
        deck = bool(road and road.structure>0)
        span = max(35, int(np.ceil((nominal or 0)*2.5))+15)
        offsets = np.arange(-span,span+1)*.2
        for d in np.arange(16, line.length-15, STEP):
            p = line.interpolate(d)
            if not area.contains(p):
                continue
            a, b = line.interpolate(d-4), line.interpolate(d+4)
            delta = np.array([b.x-a.x, b.y-a.y])
            norm = np.linalg.norm(delta)
            if norm < 7.7:
                stats["sharp_bend"] += 1
                continue
            for j in index.query(p, predicate="dwithin", distance=max(15,span*.2+9)):
                if j==i or road and ways[j].layer<road.layer:
                    continue
                if nominal:
                    gap=lines[j].distance(p)-(nominal+ways[j].width)*.5
                    if gap>1:
                        continue
                    # Adjacent carriageways can be separated by a narrow
                    # median. Check both the direction and the two envelopes.
                    if (gap>.25 and road.kind in ("motorway","trunk") and ways[j].kind==road.kind
                            and ways[j].layer==road.layer and not ways[j].tags["highway"].endswith("_link")):
                        at=lines[j].project(p)
                        if 5<at<lines[j].length-5:
                            t=np.subtract(lines[j].interpolate(at+4).coords[0],
                                          lines[j].interpolate(at-4).coords[0])
                            if abs(t@delta)>.98*norm*np.linalg.norm(t):
                                continue
                break
            else:
                j=None
            if j is not None:
                stats["junction_or_parallel"] += 1
                continue
            stations.append([d, p.x, p.y, *delta/norm])
        accepted = []
        for start in range(0, len(stations), 32):
            batch = np.array(stations[start:start+32])
            _, x, y, tx, ty = batch.T
            east, north = x[:, None]-ty[:, None]*offsets, y[:, None]+tx[:, None]*offsets
            along = np.array([-.85, 0, .85])[None, :, None]
            rgb = sample_tiles(ortho, east[:, None, :]+tx[:, None, None]*along,
                               north[:, None, :]+ty[:, None, None]*along, 3)
            ground = sample_tiles(dem, east, north, 1)[..., 0]
            surface = sample_tiles(dsm, east, north, 1)[..., 0]
            for station, colours, z, top in zip(batch, rgb, ground, surface):
                width, reason = cross_section(colours,z,top,offsets=offsets,nominal=nominal,deck=deck)
                stats[reason] += 1
                if width is not None:
                    accepted.append((*station[:3], width))
        # Support a width estimate with observations from both sides of a
        # tile seam. Assign it to exactly one core, even on a grid line.
        widths = stable_widths(accepted, bounds)
        if widths:
            output[way] = widths
            stats["retained"] += len(widths)
        total.update(stats)
        if audit is not None:
            audit[way]=stats
    return output, total


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--bounds", type=float, nargs=4, required=True, metavar=("W", "S", "E", "N"))
    for kind in ("ortho", "dem", "dsm"):
        parser.add_argument("--"+kind, nargs="+", required=True, help="EPSG:2193 GeoTIFFs or COG URLs")
    parser.add_argument("--output", type=Path, required=True, help="JSON shard or bundled .js table")
    parser.add_argument("--include", type=Path, nargs="*", default=[], help="other NZ JSON shards")
    args = parser.parse_args()
    lines, eligible = road_lines(args.source, args.bounds)
    with ExitStack() as stack:
        stack.enter_context(rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="30"))
        def open_layers(paths, resolution):
            layers = [stack.enter_context(rasterio.open(path)) for path in paths]
            for src in layers:
                if src.crs.to_epsg() != 2193 or max(src.res) > resolution:
                    raise ValueError(f"Incompatible NZTM raster or resolution: {src.name}")
            return layers
        result, stats = measure(lines, eligible, args.bounds, open_layers(args.ortho, .35),
                                open_layers(args.dem, 1.01), open_layers(args.dsm, 1.01))
    print(f"{len(eligible)} candidate roads, {len(result)} measured", dict(stats))
    for shard in args.include:
        for way, points in json.loads(shard.read_text()).items():
            result.setdefault(int(way), []).extend(points)
    for way, points in result.items():
        result[way] = sorted(set(map(tuple, points)))
    body = json.dumps(result, sort_keys=True, separators=(",", ":"))
    if args.output.suffix == ".js":
        body = ("// Generated by tools/nz_road_widths.py from LINZ orthophotos, LiDAR and OpenStreetMap.\n"
                f"const NZ_ROAD_WIDTHS={body};")
    args.output.write_text(body+"\n", encoding="utf-8")


if __name__ == "__main__":
    main()
