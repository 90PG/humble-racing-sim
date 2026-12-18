"""Derive Wellington road heights in NZVD2016 from LINZ 1 m terrain and surface tiles."""

import math

import numpy as np
import rasterio
from pyproj import Transformer
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import dijkstra
from scipy.sparse.linalg import spsolve
from shapely import LineString, STRtree


from wellington_lidar import CITY_BOX, COLLECTIONS, fetch_tile, sheet_filter
SPACING = 5
SLAB = 1.3  # DECK_THICK in 210-stream-road-deck.js


def sample_linz(cache, origin, x, z, bridge, *, starts, widths):
    """Use ground under overpasses. Only bridge alignments can see the DSM."""
    east, north = Transformer.from_crs(32660, 2193, always_xy=True).transform(
        x + origin[0], origin[1] - z)
    ground, deck = np.full(len(x), np.nan), np.full(len(x), np.nan)

    def read(tile, indices, out):
        # Read the blocks touched by roads, taking a 3 x 3 median to reject
        # single-pixel returns from posts, kerbs and the edges of structures.
        col = np.floor(east[indices] - tile.bounds.left).astype(int)
        row = np.floor(tile.bounds.top - north[indices]).astype(int)
        block = row // 512 * math.ceil(tile.width / 512) + col // 512
        order = np.argsort(block)
        for group in np.split(order, np.flatnonzero(np.diff(block[order])) + 1):
            left, top = max(0, col[group].min()-1), max(0, row[group].min()-1)
            window = rasterio.windows.Window(left, top, col[group].max()+2-left, row[group].max()+2-top)
            grid = tile.read(1, window=window)
            a = np.clip(row[group, None, None] - top + np.arange(-1, 2)[:, None], 0, len(grid)-1)
            b = np.clip(col[group, None, None] - left + np.arange(-1, 2), 0, grid.shape[1]-1)
            values = np.median(grid[a, b], axis=(1, 2))
            ok = (values > -20) & (values < 1500)
            out[indices[group[ok]]] = values[ok]

    keep = sheet_filter(CITY_BOX)
    for collection in COLLECTIONS:
        for path in sorted((cache / "dem" / collection).glob("*.tiff")):
            if not keep(path.name):
                continue
            with rasterio.open(path) as dem:
                left, bottom, right, top = dem.bounds
                inside = (left <= east) & (east < right) & (bottom < north) & (north <= top)
                idx = np.flatnonzero(inside & np.isnan(ground))
                if len(idx):
                    read(dem, idx, ground)
            idx = np.flatnonzero(inside & bridge & np.isnan(deck))
            if not len(idx) or collection == "wellington_2013-2014":
                continue
            surface = fetch_tile(cache / "dsm", collection, path.name, "dsm")
            with rasterio.open(surface) as dsm:
                read(dsm, idx, deck)
    if not np.isfinite(ground).all():
        missing = np.flatnonzero(~np.isfinite(ground))
        k = missing[0]
        raise ValueError(f"Missing {len(missing)} DEM samples including ({x[k]}, {z[k]}). "
                         "Run import-wellington-terrain.py first.")
    print(f"LINZ: {np.isfinite(ground).sum()}/{len(x)} DEM, "
          f"{np.isfinite(deck).sum()}/{bridge.sum()} bridge DSM samples", flush=True)
    return ground, deck


def sample_graph(rows):
    """Subdivide between OSM vertices, retaining one unknown per shared node."""
    samples, starts, junctions = [], [0], {}
    for row in rows:
        x0, z0 = row[7][0][:2]
        station = 0.
        for x, z, _, key in row[7]:
            length = math.hypot(x-x0, z-z0)
            steps = max(1, math.ceil(length/SPACING))
            for k in range(1, steps+1):
                f = k / steps
                shared = key if k == steps else 0
                node = junctions.setdefault(shared, len(samples)) if shared else len(samples)
                samples.append((x0+(x-x0)*f, z0+(z-z0)*f, station+length*f, shared, node, k == steps))
            station += length
            x0, z0 = x, z
        starts.append(len(samples))
    x, z, station, keys, node, source = np.asarray(samples).T
    return x, z, station, keys.astype(int), node.astype(int), source.astype(bool), np.array(starts)


def crossing_controls(rows, clearances, starts, station):
    """Reserve the full road footprint, including the edges of oblique spans."""
    lines = [LineString([(p[0], p[1]) for p in r[7]]) for r in rows]
    tree = STRtree(lines)
    for i, road in enumerate(rows):
        if road[3] != 1:
            continue
        for j in tree.query(lines[i], predicate="crosses"):
            if rows[j][3] == 1:
                continue
            hit = lines[i].intersection(lines[j])
            for point in getattr(hit, "geoms", [hit]):
                if point.geom_type != "Point":
                    continue
                u, v = lines[i].project(point), lines[j].project(point)
                # A loop ramp can share a bridge end AND pass underneath
                # farther along. Test the actual intersection, not the way pair.
                if min(u, lines[i].length-u) < .01 and min(v, lines[j].length-v) < .01:
                    continue

                def direction(r, d):
                    a, b = lines[r].interpolate(max(0, d-2)), lines[r].interpolate(d+2)
                    return math.atan2(b.y-a.y, b.x-a.x)

                angle = direction(i, u) - direction(j, v)
                sine, cosine = max(.15, abs(math.sin(angle))), abs(math.cos(angle))
                upper, lower = road[2]/2 + 1.1, rows[j][2]/2

                def interval(r, d, half):
                    a, b = starts[r:r+2]
                    s = station[a:b]
                    lo = max(0, np.searchsorted(s, d-half, side="right")-1)
                    hi = min(len(s)-1, np.searchsorted(s, d+half))
                    return np.arange(a+lo, a+hi+1)

                top = interval(i, u, (lower+upper*cosine)/sine)
                bottom = interval(j, v, (upper+lower*cosine)/sine)
                yield top, bottom, SLAB + clearances.get(rows[j][0], 4.5) + .08


def bridge_joins(x, z, starts, node, structure):
    """Find aligned approach edges sharing the same surveyed abutment."""
    ends = {}
    for a, b in zip(starts, starts[1:]):
        if b-a < 2 or structure[a] < 0:
            continue
        for k, direction in [(a, 1), (b-1, -1)]:
            ends.setdefault(node[k], []).append((k, direction))
    for arms in ends.values():
        for i, di in arms:
            if structure[i] != 1:
                continue
            for j, dj in arms:
                if structure[j] != 0:
                    continue
                ax, az = x[i+di]-x[i], z[i+di]-z[i]
                bx, bz = x[j+dj]-x[j], z[j+dj]-z[j]
                a, b = math.hypot(ax, az), math.hypot(bx, bz)
                if min(a, b) > .1 and ax*bx+az*bz < -.9*a*b:
                    yield i, di, j, dj, a, b


def fit_road_heights(rows, clearances, cache, origin, *, sampler=sample_linz):
    x, z, station, keys, node, source, starts = sample_graph(rows)
    n = len(x)
    owner = np.repeat(np.arange(len(rows)), np.diff(starts))
    structure = np.array([r[3] for r in rows])[owner]
    rank = np.array([r[4] for r in rows])[owner]
    widths = np.asarray([r[2] for r in rows])
    ground, deck = sampler(cache, origin, x, z, structure == 1, starts=starts, widths=widths)
    # No returns from a tunnel roof or the valley under a missing bridge.
    # A span without observations is interpolated between its connected ends.
    obs = np.where(structure == 1, deck, np.where(structure == 0, ground, np.nan))
    # At a mapped abutment the DSM observes the deck. A bare-earth
    # observation from the adjoining way would pull it down to the valley.
    deck_nodes = np.unique(node[np.isfinite(deck)])
    obs[(structure == 0) & np.isin(node, deck_nodes)] = np.nan
    # Isolated portals, or a bridge with no surface returns, still need
    # boundary observations. Never let an unanchored solve default to sea level.
    ends = np.unique(np.r_[starts[:-1], starts[1:]-1])
    anchored = np.unique(node[np.isfinite(obs)])
    missing = ends[~np.isin(node[ends], anchored)]
    # A blind service tunnel has no exposed far portal. Continue its
    # connected approach instead of sampling the hillside above the end.
    opposite = starts[owner[missing]] + starts[owner[missing]+1] - 1 - missing
    blind = (structure[missing] < 0) & (keys[missing] == 0) & np.isin(node[opposite], anchored)
    missing = missing[~blind]
    obs[missing] = ground[missing]
    weights = np.isfinite(obs).astype(float)
    obs = np.nan_to_num(obs)
    edges = np.flatnonzero(owner[:-1] == owner[1:])
    left, right = node[edges], node[edges+1]
    lengths = np.diff(station)[edges]
    distance = np.maximum(.05, lengths)

    # Minimise changes of grade per metre, not changes of elevation per sample.
    # The second difference vanishes for a constant slope even at a 2 m stub.
    mid = np.flatnonzero((owner[:-2] == owner[2:]))+1
    before = np.maximum(.1, station[mid]-station[mid-1])
    after = np.maximum(.1, station[mid+1]-station[mid])
    # A residential street can have a short level landing before climbing
    # away from a through road. A long vertical curve spreads that climb
    # into the junction and even moves the first samples against the DEM.
    main = np.unique(node[(rank <= 5) & (structure == 0) & (keys != 0)])
    start, end = starts[owner[mid]], starts[owner[mid]+1]-1
    distance_to_main = np.minimum(
        np.where(np.isin(node[start], main), station[mid], np.inf),
        np.where(np.isin(node[end], main), station[end]-station[mid], np.inf))
    side = (rank[mid] >= 6) & (structure[mid] == 0)
    relief = np.where(side, np.clip((32-distance_to_main)/12, 0, 1), 0)
    factor = (40 - 28*relief) / np.sqrt((before+after)/2)
    curvature = coo_matrix((np.r_[factor/before, -factor*(1/before+1/after), factor/after],
                            (np.tile(np.arange(len(mid)), 3), np.r_[node[mid-1], node[mid], node[mid+1]])),
                           shape=(len(mid), n)).tocsr()
    # A small tension term connects short missing runs, including two-node ways.
    slope = coo_matrix((np.r_[1/distance, -1/distance],
                        (np.tile(np.arange(len(edges)), 2), np.r_[left, right])),
                       shape=(len(edges), n)).tocsr()
    penalty = curvature.T @ curvature + slope.T @ slope
    # A change of OSM way need not interrupt a vertical curve. Carry the
    # grade across an abutment, including both branches of a shallow fork.
    joins = [edge for edge in bridge_joins(x, z, starts, node, structure)
             if deck[edge[0]]-ground[edge[0]] > 1]
    approach = np.full(n, np.inf)
    if joins:
        joint_rows, cols, coefficients = [], [], []
        for k, (i, di, j, dj, a, b) in enumerate(joins):
            joint_rows.extend([k]*3)
            cols.extend([node[i+di], node[i], node[j+dj]])
            scale = 65 / math.sqrt((a+b)/2)
            coefficients.extend([scale/a, -scale*(1/a+1/b), scale/b])
            # Bare-earth returns near a raised abutment can describe the
            # ground underneath. Recover confidence along the approach.
            q = j
            while 0 <= q < n and owner[q] == owner[j]:
                d = abs(station[q]-station[j])
                if d >= 45 or q != j and keys[q]:
                    break
                approach[q] = min(approach[q], d)
                if d < 20:
                    weights[q] *= (d/20)**2
                q += dj
        joint = coo_matrix((coefficients, (joint_rows, cols)), shape=(len(joins), n)).tocsr()
        penalty += joint.T @ joint
    confidence = weights
    for _ in range(4):
        mass = np.bincount(node, confidence, minlength=n)
        rhs = np.bincount(node, confidence*obs, minlength=n)
        height = spsolve(penalty + diags(mass+1e-9), rhs)
        # Reject short spikes in the DSM (vehicles) without flattening hills.
        confidence = weights * np.minimum(1, .16 / np.maximum(.001, np.abs(height[node]-obs)))

    # Limit isolated cliffs along the graph. Shared nodes and approaches are
    # part of the same solve, with no fixed run-out length at a bridge end.
    limit = np.select([rank <= 1, structure == 1, rank <= 3, rank <= 5], [.085, .09, .14, .19], .28)
    limit[structure < 0] = np.minimum(limit[structure < 0], .11)
    approach_distance = np.minimum(approach[edges], approach[edges+1])
    grade = np.minimum(limit[edges], .09 + .0025*np.maximum(0, approach_distance-25))
    cost = lengths * grade
    vertices = np.unique(node)
    def envelope(values, seeds):
        offset = values.min()
        graph = coo_matrix((np.r_[cost, cost, values-offset],
                            (np.r_[left, right, np.full(len(seeds), n)], np.r_[right, left, seeds])),
                           shape=(n+1, n+1)).tocsr()
        return dijkstra(graph, indices=n)[:n] + offset

    values = height[vertices]
    height[vertices] = (envelope(values, vertices)[vertices] - envelope(-values, vertices)[vertices]) / 2
    controls = list(crossing_controls(rows, clearances, starts, station))
    floor = np.full(n, -np.inf)
    for top, bottom, gap in controls:
        np.maximum.at(floor, node[top], height[node[bottom]].max()+gap)
    seeds = np.flatnonzero(np.isfinite(floor))
    if len(seeds):
        # Spread any required lift along the connected approaches. Penalising
        # curvature avoids a pair of abrupt grade changes at the slab edges.
        base = height.copy()
        for _ in range(5):
            active = height < floor
            if not active.any():
                break
            w = active.astype(float)*1e3
            target = base.copy()
            target[active] += w[active]*floor[active]
            height = spsolve(penalty*4 + diags(1+w), target)
        values = height[vertices]
        height[vertices] = (envelope(values, vertices)[vertices] - envelope(-values, vertices)[vertices]) / 2
        height = np.maximum(height, -envelope(-floor[seeds], seeds))
    # A nearby approach can also be the lower road for a second span.
    # Re-evaluate the separation after grade propagation.
    for _ in range(4):
        for top, bottom, gap in controls:
            np.maximum.at(floor, node[top], height[node[bottom]].max()+gap)
        if np.all(height[seeds] >= floor[seeds]-.001):
            break
        height = np.maximum(height, -envelope(-floor[seeds], seeds))
    surface = height[node]
    for a, b, gap in controls:
        if surface[a].min()-surface[b].max() < gap-.01:
            raise ValueError(f"Insufficient clearance: {rows[owner[a[0]]][0]} over {rows[owner[b[0]]][0]}")
    print(f"{len(controls)} independent road crossings checked", flush=True)
    if not np.isfinite(surface).all():
        raise ValueError("Non-finite road elevation")
    for r, row in enumerate(rows):
        a, b = starts[r:r+2]
        # Preserve all source vertices. Keep intermediate samples only where
        # omitting them would move the pavement vertically by more than 3 cm.
        keep = list(np.flatnonzero(source[a:b]) + a)
        pending = list(zip(keep, keep[1:]))
        while pending:
            i, j = pending.pop()
            if j <= i+1:
                continue
            f = (station[i+1:j]-station[i]) / (station[j]-station[i])
            error = np.abs(surface[i+1:j] - surface[i] - (surface[j]-surface[i])*f)
            k = int(np.argmax(error))
            if error[k] > .03:
                k += i+1
                keep.append(k)
                pending.extend(((i, k), (k, j)))
        row[7] = [[round(float(x[i]), 2), round(float(z[i]), 2), round(float(surface[i]), 2), int(keys[i])]
                  for i in sorted(keep)]
