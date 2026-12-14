"""Estimate Beijing road elevations in metres relative to the terrain origin."""

from array import array
import base64
import json
import math
import re

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from shapely.geometry import LineString
from shapely.strtree import STRtree

SPACING = 10.0
BRIDGE_CLEARANCE = 6.0  # road surface to road surface, including the game's slab
BRIDGE_LEVEL = 6.5
TUNNEL_LEVEL = 5.5
MERGE_MARGIN = .75


def terrain_sampler(path):
    source = path.read_text()
    x0, z0, step, nx, nz, *_ = json.loads(re.search(r"GRID=(\[[^\]]+\])", source)[1])
    encoded = source.split("BEIJING_ELEVATION_DATA=", 1)[1]
    grid = np.frombuffer(base64.b64decode("".join(re.findall(r'"([^"]+)"', encoded))), dtype="<i2")
    grid = grid.reshape(nz, nx)

    def sample(x, z):
        gx = np.clip((x - x0) / step, 0, nx - 1)
        gz = np.clip((z - z0) / step, 0, nz - 1)
        ix = np.minimum(gx.astype("int32"), nx - 2)
        iz = np.minimum(gz.astype("int32"), nz - 2)
        u, v = gx - ix, gz - iz
        return ((1 - u) * grid[iz, ix] + u * grid[iz, ix + 1]) * (1 - v) + (
            (1 - u) * grid[iz + 1, ix] + u * grid[iz + 1, ix + 1]) * v

    return sample


def profiles_for_roads(rows, terrain_path, links, structure_heights):
    """Use OSM junctions, same-level merge footprints and layer-separated crossings.

    Mutates only the elevations and inserts points where a vertical profile needs
    them. The original plan geometry, way order, and junction keys are retained.
    """
    xs, zs, ids, keys, stations = array("d"), array("d"), array("i"), array("i"), array("d")
    source_points, starts = array("b"), [0]
    shared, arms = {}, {}

    for road_index, row in enumerate(rows):
        points = row[7]
        x0, z0 = points[:2]
        run = 0.0
        for p in range(0, len(points), 4):
            x, z, _, key = points[p:p+4]
            distance = math.hypot(x - x0, z - z0)
            steps = max(1, math.ceil(distance / SPACING))
            for j in range(1, steps + 1):
                at_source = j == steps
                k = key if at_source else 0
                i = len(xs)
                node = shared.setdefault(k, i) if k else i
                if k:
                    arms.setdefault(k, []).append((road_index, i))
                f = j / steps
                xs.append(x if at_source else x0 + (x-x0)*f)
                zs.append(z if at_source else z0 + (z-z0)*f)
                ids.append(node)
                keys.append(k)
                stations.append(run + distance*f)
                source_points.append(at_source)
            run += distance
            x0, z0 = x, z
        starts.append(len(xs))

    x, z, station = map(np.asarray, (xs, zs, stations))
    node = np.asarray(ids)
    starts = np.asarray(starts, dtype="int32")
    count = len(x)
    sample = np.arange(count, dtype="int32")
    owner = np.repeat(np.arange(len(rows), dtype="int32"), np.diff(starts))
    edges = sample[:-1][owner[:-1] == owner[1:]]
    edge_a, edge_b = node[edges], node[edges+1]
    lengths = np.maximum(np.hypot(x[edges+1]-x[edges], z[edges+1]-z[edges]), .04)
    terrain = terrain_sampler(terrain_path)
    base = terrain(x, z)
    terrain_grade = np.abs(base[edge_a] - base[edge_b]) / lengths
    major = np.asarray([row[4] <= 2 and row[0] not in links for row in rows])
    is_link = np.asarray([row[0] in links for row in rows])
    # These are game fitting parameters. Follow sustained terrain grades where
    # the terrain itself is steeper, including roads in the western mountains.
    rates = np.where(major[owner[edges]], .066, np.where(is_link[owner[edges]], .083, .10))
    terrain_limit = np.where(major[owner[edges]], .14, .18)
    rates = np.maximum(rates, np.minimum(terrain_grade, terrain_limit))
    pair_a = np.concatenate((edge_a, edge_b))
    pair_b = np.concatenate((edge_b, edge_a))

    def spread(cost, seed_nodes, initial):
        # A virtual source gives each real source its own initial cost.
        if not len(seed_nodes):
            return np.full(count, np.inf)
        graph = coo_matrix((np.concatenate((cost, cost, initial)),
                            (np.r_[pair_a, np.full(len(seed_nodes), count, dtype="int32")],
                             np.r_[pair_b, seed_nodes])), shape=(count+1, count+1)).tocsr()
        return dijkstra(graph, indices=count, directed=True)[:count]

    # Compute the length of the shared pavement wedge at each true surface
    # merge. This reserves space along the mainline before the OSM weld node.
    flat = {}
    max_lead = 55.0
    portals = set()
    for key, group in arms.items():
        road_indices = {r for r, _ in group}
        if len(road_indices) < 2:
            continue
        structures_at_node = {rows[r][3] for r in road_indices}
        if 0 in structures_at_node and -1 in structures_at_node:
            portals.add(shared[key])
        if structures_at_node != {0}:
            continue
        highway, ramp = [], []
        for r, i in group:
            if not major[r] and not is_link[r]:
                continue
            for j in (i-1, i+1):
                if not starts[r] <= j < starts[r+1]:
                    continue
                a, b = x[j]-x[i], z[j]-z[i]
                norm = math.hypot(a, b)
                if norm < .3:
                    continue
                dst = ramp if is_link[r] else highway
                dst.append((a/norm, b/norm, rows[r][2]))
        lead = 0.0
        for a, b, width in highway:
            if not any(a*c+b*d < -.85 for c, d, _ in highway):
                continue
            for c, d, ramp_width in ramp:
                dot = a*c+b*d
                if dot > .78:
                    overlap = (width/2 + ramp_width/2 + MERGE_MARGIN) / max(.15, abs(a*d-b*c))
                    lead = max(lead, min(max_lead, overlap + SPACING))
        if lead:
            flat[shared[key]] = lead
    flat_nodes = np.fromiter(flat, dtype="int32")
    ground_run = spread(lengths, flat_nodes, max_lead-np.fromiter(flat.values(), dtype=float))-max_lead
    ground_cap = np.maximum(0, ground_run*.066)
    del ground_run

    nominal = np.asarray([structure_heights.get(r[0], r[3]*BRIDGE_LEVEL) if r[3] else 0
                          for r in rows])
    layer = np.sign(nominal)*np.ceil(np.abs(nominal)/BRIDGE_LEVEL)
    lower = np.full(count, -np.inf, dtype="float32")
    upper = np.full(count, np.inf, dtype="float32")
    structures = np.flatnonzero(nominal != 0)
    lines = [LineString(np.column_stack((x[a:b], z[a:b]))) for a, b in zip(starts, starts[1:])]
    tree = STRtree(lines)
    crossings = []
    shared_distance = 7.0

    def crossing_span(r, point):
        a, b = starts[r:r+2]
        run = lines[r].project(point)
        j = min(b-1, max(a+1, int(np.searchsorted(station[a:b], run)) + a))
        length = station[j]-station[j-1]
        fraction = (run-station[j-1])/length if length else 0
        return node[[j-1, j]], fraction

    for ia, ib in tree.query([lines[i] for i in structures], predicate="crosses").T:
        a, b = structures[ia], ib
        if a == b or layer[a] == layer[b] or (nominal[b] and a > b):
            continue
        hi, lo = (a, b) if nominal[a] > nominal[b] else (b, a)
        inter = lines[a].intersection(lines[b])
        for point in getattr(inter, "geoms", (inter,)):
            if point.geom_type != "Point":
                continue
            top, top_fraction = crossing_span(hi, point)
            bottom, bottom_fraction = crossing_span(lo, point)
            if np.intersect1d(top, bottom).size:
                continue
            # A crossing close to a real weld is a merge, not an overpass.
            common = set(keys[starts[hi]:starts[hi+1]]) & set(keys[starts[lo]:starts[lo+1]])
            if any(k and math.hypot(x[shared[k]]-point.x, z[shared[k]]-point.y) < shared_distance
                   for k in common):
                continue
            h, l = nominal[hi], nominal[lo]
            if h > 0:
                h = max(h, l + BRIDGE_CLEARANCE)
            else:
                l = min(l, h - BRIDGE_CLEARANCE)
            ground = terrain(point.x, point.y)
            upper[bottom] = np.minimum(upper[bottom], ground + l - base[bottom])
            lower[top] = np.maximum(lower[top], ground + h - base[top])
            crossings.append((top, top_fraction, bottom, bottom_fraction))
    del lines, tree

    positive = np.zeros(count, dtype="float32")
    negative = np.zeros(count, dtype="float32")
    for r in structures:
        a, b = starts[r:r+2]
        idx = node[a:b]
        if nominal[r] > 0:
            np.maximum.at(positive, idx, np.minimum(nominal[r], ground_cap[idx]))
        else:
            np.maximum.at(negative, idx, -nominal[r])
    positive = np.maximum(positive, lower.clip(0))
    negative = np.maximum(negative, -upper.clip(max=0))
    if portals:
        portal_nodes = np.fromiter(portals, dtype="int32")
        portal_cap = spread(lengths*.085, portal_nodes, np.zeros(len(portal_nodes)))
        negative = np.minimum(negative, portal_cap)
        del portal_cap
    max_height = max(float(positive.max()), float(negative.max()))
    top = np.flatnonzero(positive>.01).astype("int32")
    bottom = np.flatnonzero(negative>.01).astype("int32")
    raised = np.maximum(0, max_height-spread(lengths*rates, top, max_height-positive[top]))
    lowered = np.maximum(0, max_height-spread(lengths*rates, bottom, max_height-negative[bottom]))
    # Cut depth belongs only to a tagged underground road; do not drag nearby
    # surface streets underground through a portal.
    lowered[negative == 0] = 0
    raised = np.minimum(raised, ground_cap)
    offsets = np.maximum(lower, np.minimum(upper, raised-lowered))
    surface = (base + offsets).astype("float32")

    # Relax vertical breaks along the connected road graph. Fixed crossing and
    # pavement-merge controls, including coincident nodes, keep their elevations.
    weight = 1/np.maximum(lengths, 2)
    weights = np.r_[weight, weight]
    adjacent = coo_matrix((weights, (pair_a, pair_b)), shape=(count, count)).tocsr()
    total_weight = np.asarray(adjacent.sum(axis=1)).ravel()
    movable = (total_weight > 0) & ~np.isfinite(lower) & ~np.isfinite(upper) & (ground_cap > .01)
    inv = np.divide(.65, total_weight, out=np.zeros_like(total_weight), where=movable)
    cap = base + ground_cap
    for _ in range(7):
        delta = (adjacent @ surface - total_weight*surface)*inv
        surface = np.minimum(cap, surface + delta)
        surface = np.maximum(surface, base + lower).astype("float32")
    del adjacent, weights, inv, total_weight, delta

    # The upper and lower distance envelopes turn all local controls into
    # continuous road grades. Point constraints can otherwise create vertical
    # steps at crossings where the nominal heights disagree with the DEM.
    cost = lengths*rates

    def slope_ceiling(heights, indices):
        origin = heights.min()
        return origin + spread(cost, indices, heights-origin)

    def slope_floor(heights, indices):
        return -slope_ceiling(-heights, indices)

    connected = np.unique(node)
    # Welded-away duplicate samples are absent from the graph and stay inf in
    # the spread results; restrict the average to real nodes before combining.
    regular = np.empty(count, dtype="float64")
    regular[connected] = (slope_ceiling(surface[connected], connected)[connected] +
                          slope_floor(surface[connected], connected)[connected])*.5
    fixed_ground = ground_cap < .01
    floor_height = base + np.where(fixed_ground, np.maximum(lower, -.06), lower)
    ceil_height = base + np.where(fixed_ground, np.minimum(upper, .06), upper)
    floor_points = np.flatnonzero(np.isfinite(floor_height)).astype("int32")
    ceil_points = np.flatnonzero(np.isfinite(ceil_height)).astype("int32")
    floor = slope_floor(floor_height[floor_points], floor_points) if floor_points.size else -np.inf
    ceiling = slope_ceiling(ceil_height[ceil_points], ceil_points) if ceil_points.size else np.inf
    # Contradictory constraints can occur in the inferred source geometry.
    # Retain a feasible grade in that case and count unsatisfied clearances.
    surface[connected] = np.clip(regular[connected],
                                 np.broadcast_to(np.minimum(floor, ceiling), (count,))[connected],
                                 np.broadcast_to(np.maximum(floor, ceiling), (count,))[connected])
    low_clearance = 0
    for top, u, bottom, v in crossings:
        top_y = surface[top[0]]*(1-u) + surface[top[1]]*u
        bottom_y = surface[bottom[0]]*(1-v) + surface[bottom[1]]*v
        low_clearance += top_y-bottom_y < BRIDGE_CLEARANCE-.15
    surface = surface[node]

    # Retain every original vertex and form vertically accurate piecewise linear
    # profiles between them. Insert points only where the error exceeds 8 cm.
    source_points = np.asarray(source_points)
    for r, row in enumerate(rows):
        a, b = starts[r:r+2]
        retained = np.flatnonzero(source_points[a:b]) + a
        keep = list(retained)
        if b-a > len(retained):
            for start, end in zip(retained, retained[1:]):
                pending = [(start, end)] if end > start+1 else []
                while pending:
                    start, end = pending.pop()
                    f = (station[start+1:end]-station[start])/(station[end]-station[start])
                    error = np.abs(surface[start+1:end] -
                                   (surface[start] + f*(surface[end]-surface[start])))
                    index = int(np.argmax(error))
                    if error[index] > .08:
                        split = start+1+index
                        keep.append(split)
                        if split > start+1:
                            pending.append((start, split))
                        if end > split+1:
                            pending.append((split, end))
            keep.sort()
        row[7] = [v for i in keep for v in (round(float(x[i]), 2), round(float(z[i]), 2),
                                           round(float(surface[i]), 2), keys[i])]
    print(f"Beijing road profiles: {len(rows):,} ways; {len(flat):,} merge controls; "
          f"{len(crossings):,} layer crossings ({low_clearance:,} below clearance target)",
          flush=True)
