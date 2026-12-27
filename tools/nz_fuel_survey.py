"""Satellite + LiDAR + OSM survey of NZ fuel stations (canopy vs open-air forecourt).

Combines paired LINZ LiDAR DSM-DEM height above ground (physical separation of
elevated canopies from white concrete forecourt slabs), Esri World Imagery RGB
roof colour/texture, and OSM amenity=fuel / building=roof footprints. Closed-form
spherical AEQD matches nationGeoToAeqd in 061-japan.js. Writes maps/nz-fuel.gz (NZFS1).
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
import io
import json
import math
from pathlib import Path
import time
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

R_EARTH = 6378137.0
AEQD_LAT0 = -41.5
AEQD_LON0 = 172.8
TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
USER_AGENT = "RacingMapFuelSurvey/1.0 (local NZ map builder)"

OVERPASS_QUERY = """
[out:json][timeout:120];
area["ISO3166-1"="NZ"]->.nz;
nwr["amenity"="fuel"](area.nz)->.fuel;
(
  .fuel;
  way(around.fuel:90)["building"];
  way(around.fuel:90)["building:part"];
  way(around.fuel:90)["roof"];
  node(around.fuel:60)["man_made"];
);
out geom;
"""

BRAND_ALIASES = {
    "BP": "BP", "bp": "BP", "British Petroleum": "BP",
    "Z": "Z", "Z Energy": "Z", "z": "Z",
    "Mobil": "Mobil", "mobil": "Mobil",
    "Caltex": "Caltex", "caltex": "Caltex",
    "Gull": "Gull", "gull": "Gull",
    "G.A.S.": "GAS", "GAS": "GAS", "gas": "GAS", "g.a.s.": "GAS",
    "npd": "NPD", "NPD": "NPD", "Npd": "NPD",
    "Challenge": "Challenge", "challenge": "Challenge",
    "Waitomo": "Waitomo", "waitomo": "Waitomo", "Waitomo Group": "Waitomo",
    "Allied Petroleum": "Allied", "Allied": "Allied",
    "PAK'nSAVE Fuel": "PAK'nSAVE", "PAK'nSAVE": "PAK'nSAVE",
    "McKeown": "McKeown", "RD Petroleum": "RD Petroleum",
    "New World Fuel": "New World", "New World": "New World",
    "U-GO": "U-GO", "U Go": "U-GO", "Southfuels": "Southfuels", "API Fuelstop": "API",
}


def brand_index(brands, raw):
    key = BRAND_ALIASES.get(raw, BRAND_ALIASES.get(raw.strip(), "Other"))
    if key not in brands:
        brands[key] = len(brands)
    return brands[key]


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def geo_to_aeqd(lon, lat):
    """Exact port of nationGeoToAeqd (x = east, z = -north)."""
    d = math.pi / 180.0
    p, p0, dl = lat * d, AEQD_LAT0 * d, (lon - AEQD_LON0) * d
    s0, c0 = math.sin(p0), math.cos(p0)
    sp, cp = math.sin(p), math.cos(p)
    cosc = s0 * sp + c0 * cp * math.cos(dl)
    c = math.acos(clamp(cosc, -1.0, 1.0))
    if c < 1e-9:
        return 0.0, 0.0
    k = c / math.sin(c)
    east = R_EARTH * k * cp * math.sin(dl)
    north = R_EARTH * k * (c0 * sp - s0 * cp * math.cos(dl))
    return east, -north


def geo_to_local(lon0, lat0, lon, lat):
    e = np.radians(np.asarray(lon) - lon0) * R_EARTH * np.cos(np.radians((np.asarray(lat) + lat0) * 0.5))
    n = np.radians(np.asarray(lat) - lat0) * R_EARTH
    return e, n


def local_to_geo(lon0, lat0, e, n):
    lat = lat0 + np.degrees(np.asarray(n) / R_EARTH)
    lon = lon0 + np.degrees(np.asarray(e) / (R_EARTH * np.cos(np.radians(lat0))))
    return lon, lat


def local_to_game(lon0, lat0, e, n):
    lon, lat = local_to_geo(lon0, lat0, float(e), float(n))
    return geo_to_aeqd(lon, lat)


def merc_px(lon, lat, z):
    s = (1 << z) * 256.0
    la = math.radians(lat)
    return ((lon + 180.0) / 360.0) * s, (1.0 - math.asinh(math.tan(la)) / math.pi) / 2.0 * s


def convex_hull(pts):
    pts = sorted(set((round(float(x), 6), round(float(y), 6)) for x, y in pts))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower = []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 1e-9:
            lower.pop()
        lower.append(p)
    upper = []
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 1e-9:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def min_area_rect(pts):
    """(cx, cy, w, d, ux, uy) with ux unit axis of w (w >= d) in local (East, North)."""
    hull = convex_hull(pts)
    if len(hull) < 3:
        return None
    best = None
    n = len(hull)
    for i in range(n):
        x0, y0 = hull[i]
        x1, y1 = hull[(i + 1) % n]
        ex, ey = x1 - x0, y1 - y0
        el = math.hypot(ex, ey)
        if el < 1e-6:
            continue
        ux, uy = ex / el, ey / el
        vx, vy = -uy, ux
        us = [px * ux + py * uy for px, py in hull]
        vs = [px * vx + py * vy for px, py in hull]
        u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
        w, d = u1 - u0, v1 - v0
        area = w * d
        if best is None or area < best[0]:
            cu, cv = (u0 + u1) * 0.5, (v0 + v1) * 0.5
            best = (area, cu * ux + cv * vx, cu * uy + cv * vy, w, d, ux, uy)
    if best is None:
        return None
    _, cx, cy, w, d, ux, uy = best
    if w < d:
        return cx, cy, d, w, -uy, ux
    return cx, cy, w, d, ux, uy


def ring_area(ring):
    a = 0.0
    for i in range(len(ring)):
        x0, y0 = ring[i - 1]
        x1, y1 = ring[i]
        a += x0 * y1 - x1 * y0
    return a * 0.5


def rect_corners(cx, cy, w, d, ux, uy):
    vx, vy = -uy, ux
    hw, hd = w * 0.5, d * 0.5
    return [(cx + ux * u + vx * v, cy + uy * u + vy * v)
            for u, v in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))]


def point_in_poly(x, y, ring):
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y):
            x_cross = (xj - xi) * (y - yi) / (yj - yi) + xi
            if x < x_cross:
                inside = not inside
        j = i
    return inside


def ring_overlap_fraction(inner_ring, outer_ring, step=1.5):
    """Fraction of sample grid inside inner_ring that also lies inside outer_ring."""
    minx = min(p[0] for p in inner_ring)
    maxx = max(p[0] for p in inner_ring)
    miny = min(p[1] for p in inner_ring)
    maxy = max(p[1] for p in inner_ring)
    xs = np.arange(minx + step * 0.5, maxx, step)
    ys = np.arange(miny + step * 0.5, maxy, step)
    if len(xs) == 0 or len(ys) == 0:
        return 1.0
    xx, yy = np.meshgrid(xs, ys)
    pts = np.column_stack([xx.ravel(), yy.ravel()])
    inside_in = [point_in_poly(x, y, inner_ring) for x, y in pts]
    n_in = sum(inside_in)
    if n_in == 0:
        return 0.0
    sel = pts[inside_in]
    inside_out = sum(1 for x, y in sel if point_in_poly(x, y, outer_ring))
    return inside_out / n_in


def parse_height(value):
    if not value:
        return None
    try:
        v = float(str(value).replace("m", "").strip())
        return v if 3.0 <= v <= 15.0 else None
    except ValueError:
        return None


def simplify_ring(ring, tol=0.45):
    pts = list(ring)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts.pop()
    if len(pts) <= 4:
        return pts
    n = len(pts)

    def dp(seq):
        if len(seq) < 3:
            return seq
        (x0, y0), (x1, y1) = seq[0], seq[-1]
        dx, dy = x1 - x0, y1 - y0
        l2 = dx * dx + dy * dy
        best_d, idx = -1.0, 0
        for i in range(1, len(seq) - 1):
            px, py = seq[i]
            if l2 < 1e-9:
                d = math.hypot(px - x0, py - y0)
            else:
                d = abs(dy * px - dx * py + x1 * y0 - y1 * x0) / math.sqrt(l2)
            if d > best_d:
                best_d, idx = d, i
        if best_d > tol:
            a, b = dp(seq[:idx + 1]), dp(seq[idx:])
            return a[:-1] + b
        return [seq[0], seq[-1]]

    half = n // 2
    out = dp(pts[:half + 1])[:-1] + dp(pts[half:] + pts[:1])[:-1]
    return out if len(out) >= 3 else pts


def fetch_osm(cache_path, force=False):
    cache_path = Path(cache_path)
    if cache_path.is_file() and not force:
        return json.loads(cache_path.read_text())["elements"]
    last_err = None
    for url in OVERPASS_URLS:
        for attempt in range(3):
            try:
                body = urllib.parse.urlencode({"data": OVERPASS_QUERY}).encode()
                req = urllib.request.Request(url, data=body, headers={"User-Agent": USER_AGENT})
                raw = urllib.request.urlopen(req, timeout=150).read()
                data = json.loads(raw)
                cache_path.parent.mkdir(parents=True, exist_ok=True)
                cache_path.write_text(json.dumps(data))
                return data["elements"]
            except Exception as e:
                last_err = e
                time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"Overpass fetch failed: {last_err}")


class TileSource:
    def __init__(self, cache_dir, workers=12, zoom=19):
        self.cache_dir = Path(cache_dir)
        self.workers = workers
        self.zoom = zoom

    def tile_path(self, z, tx, ty):
        return self.cache_dir / str(z) / str(tx) / f"{ty}.jpg"

    def fetch_one(self, z, tx, ty):
        p = self.tile_path(z, tx, ty)
        if p.is_file() and p.stat().st_size > 0:
            try:
                return Image.open(p).convert("RGB")
            except Exception:
                pass
        url = TILE_URL.format(z=z, y=ty, x=tx)
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
                data = urllib.request.urlopen(req, timeout=20).read()
                im = Image.open(io.BytesIO(data)).convert("RGB")
                if im.size != (256, 256):
                    return None
                p.parent.mkdir(parents=True, exist_ok=True)
                import threading
                tmp = p.with_name(p.stem + f".{threading.get_ident()}.tmp")
                im.save(tmp, format="JPEG", quality=94)
                tmp.replace(p)
                return im
            except Exception:
                time.sleep(0.8 * (attempt + 1))
        return None

    def mosaic(self, lon, lat, radius_m, zoom=None):
        z = zoom or self.zoom
        u, v = merc_px(lon, lat, z)
        mpp = 2 * math.pi * R_EARTH * math.cos(math.radians(lat)) / ((1 << z) * 256)
        half_px = radius_m / mpp
        tx0, ty0 = int(math.floor((u - half_px) / 256)), int(math.floor((v - half_px) / 256))
        tx1, ty1 = int(math.floor((u + half_px) / 256)), int(math.floor((v + half_px) / 256))
        tiles = [(tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
        with ThreadPoolExecutor(max_workers=self.workers) as pool:
            imgs = list(pool.map(lambda t: self.fetch_one(z, *t), tiles))
        canvas = Image.new("RGB", ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256), (110, 110, 110))
        missing = 0
        for (tx, ty), im in zip(tiles, imgs):
            if im is None:
                missing += 1
            else:
                canvas.paste(im, ((tx - tx0) * 256, (ty - ty0) * 256))
        return canvas, tx0, ty0, missing

    def grid(self, lon0, lat0, half_m=62.0, step=0.5, zoom=None):
        z = zoom or self.zoom
        radius = half_m * math.sqrt(2.0) + 4.0
        canvas, tx0, ty0, missing = self.mosaic(lon0, lat0, radius, z)
        n = int(round(2 * half_m / step)) + 1
        us = np.linspace(-half_m, half_m, n)
        ns = np.linspace(half_m, -half_m, n)
        ee, nn = np.meshgrid(us, ns)
        lon, lat = local_to_geo(lon0, lat0, ee, nn)
        la = np.radians(lat)
        s = float((1 << z) * 256)
        px = (lon + 180.0) / 360.0 * s - tx0 * 256.0
        py = (1.0 - np.arcsinh(np.tan(la)) / math.pi) / 2.0 * s - ty0 * 256.0
        coords = np.stack([py.ravel(), px.ravel()])
        out = np.empty((3, n * n), dtype=np.float32)
        src = np.asarray(canvas, dtype=np.float32)
        for c in range(3):
            out[c] = ndimage.map_coordinates(src[:, :, c], coords, order=1, mode="nearest")
        return out.reshape(3, n, n), (n, step, half_m)


def raster_mask(polys_local, shape_info):
    n, step, half = shape_info
    im = Image.new("L", (n, n), 0)
    dr = ImageDraw.Draw(im)
    for poly in polys_local:
        pix = [((e + half) / step, (half - nn) / step) for e, nn in poly]
        if len(pix) >= 3:
            dr.polygon(pix, fill=255)
    return np.asarray(im) > 0


def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def site_polygons(site, nearby_ways):
    t = site.get("tags", {})
    members_geom = []
    if site["type"] == "relation":
        for m in site.get("members", []):
            g = m.get("geometry")
            if g and m.get("type") == "way" and m.get("role") in ("outer", ""):
                members_geom.append(g)
        pts = [p for g in members_geom for p in g]
    elif site["type"] == "way":
        g = site.get("geometry") or []
        pts = g[:-1] if len(g) > 2 and g[0] == g[-1] else g
    else:
        pts = []
    if site.get("lat") is not None:
        lon0, lat0 = site["lon"], site["lat"]
    elif pts:
        lon0 = sum(p["lon"] for p in pts) / len(pts)
        lat0 = sum(p["lat"] for p in pts) / len(pts)
    else:
        c = site.get("center", {})
        lon0, lat0 = c.get("lon", 0.0), c.get("lat", 0.0)

    def to_local_ring(geom):
        pts2 = geom[:-1] if len(geom) > 2 and geom[0] == geom[-1] else geom
        es, ns = geo_to_local(lon0, lat0, [p["lon"] for p in pts2], [p["lat"] for p in pts2])
        return list(zip(es.tolist(), ns.tolist()))

    fuel_polys = []
    shop_polys = []
    if site["type"] == "way" and len(pts) >= 3:
        ring = to_local_ring(site["geometry"])
        if t.get("building") not in (None, "no"):
            shop_polys.append(ring)
        else:
            fuel_polys.append(ring)
    elif members_geom:
        for g in members_geom:
            if len(g) >= 3:
                fuel_polys.append(to_local_ring(g))

    osm_canopies = []
    solid_blds = []
    shop_tag_blds = []
    seen_ids = {site["id"]}
    for e in nearby_ways:
        if e["id"] in seen_ids:
            continue
        seen_ids.add(e["id"])
        et = e.get("tags", {})
        b = et.get("building")
        if b in (None, "no"):
            continue
        g = e.get("geometry") or []
        if len(g) < 4:
            continue
        lons = [p["lon"] for p in g[:-1]]
        lats = [p["lat"] for p in g[:-1]]
        es, ns = geo_to_local(lon0, lat0, lons, lats)
        ring = list(zip(es.tolist(), ns.tolist()))
        if len(ring) < 3:
            continue
        ce = sum(p[0] for p in ring) / len(ring)
        cn = sum(p[1] for p in ring) / len(ring)
        if math.hypot(ce, cn) > 95:
            continue
        a = abs(ring_area(ring))
        if a < 18:
            continue
        is_roof = b in ("roof", "carport") or (
            "min_height" in et and parse_height(et.get("height")) is not None
            and parse_height(et.get("height")) - (parse_height(et.get("min_height")) or 0) < 3.0
        )
        h = parse_height(et.get("height")) or parse_height(et.get("roof:height"))
        if is_roof:
            if math.hypot(ce, cn) < 62 and 35 <= a <= 2200:
                osm_canopies.append((ring, h))
        else:
            solid_blds.append(ring)
            if et.get("shop") or b in ("retail", "commercial"):
                shop_tag_blds.append(ring)
    for ring in shop_polys:
        if 20 <= abs(ring_area(ring)) <= 2500:
            solid_blds.append(ring)
            shop_tag_blds.append(ring)
    return lon0, lat0, fuel_polys, osm_canopies, solid_blds, shop_tag_blds


def canopy_ring_local(cx, cy, w, d, ux, uy):
    return [(round(e, 2), round(nn, 2)) for e, nn in rect_corners(cx, cy, w, d, ux, uy)]


DEFAULT_CANOPY_WEIGHTS = [-1.293498, 1.015661, 0.471585, -0.152518, -0.238916, -0.047516, 0.049931, 0.258442, -0.482088, -0.149084, -0.192601, 1.517571, -0.441581, 1.064344, 0.825648, -0.166344, 0.528445, -0.025294, -2.393504, 0.495975, 0.44126, 0.0, 0.696545, -0.247907, -0.110488, -0.14435]

FEATURE_NAMES = [
    "bias", "lum_mean", "contrast", "std_lum", "outlier", "car_dens",
    "shadow_max", "shadow_pos", "paved_frac", "veg_frac", "veg_ring",
    "osm_frac", "bld_frac", "shop_frac", "par_frac", "has_parcel",
    "edge_mean", "edge_min", "dist", "log_area", "min_side",
]


def prepare_fields(rgb, meta, fuel_polys, osm_canopies, solid_blds, shop_tag_blds):
    n, step, half = meta
    r, g, b = rgb[0], rgb[1], rgb[2]
    lum = (0.299 * r + 0.587 * g + 0.114 * b).astype(np.float32)
    green = (g - 0.5 * (r + b)).astype(np.float32)
    mean_local = ndimage.uniform_filter(lum, 13)
    var_local = ndimage.uniform_filter(lum * lum, 5) - ndimage.uniform_filter(lum, 5) ** 2
    tex = np.sqrt(np.maximum(var_local, 0.0)).astype(np.float32)
    gmag = np.hypot(ndimage.sobel(lum, axis=0), ndimage.sobel(lum, axis=1)).astype(np.float32) / 8.0

    # Car/pump-sized dark blobs relative to local surround (visible only where no roof covers them)
    dark_spot = (mean_local - lum > 26.0) & (lum < 140.0)
    lab, nlab = ndimage.label(dark_spot)
    car_px = np.zeros_like(dark_spot)
    if nlab:
        sizes = np.bincount(lab.ravel(), minlength=nlab + 1)
        good = np.zeros(nlab + 1, dtype=bool)
        good[1:] = (sizes[1:] >= 7) & (sizes[1:] <= 130)
        car_px = good[lab]
    car_dens = ndimage.uniform_filter(car_px.astype(np.float32), 5) * 25.0  # approx blobs per 25 m2

    return {
        "lum": lum, "green": green, "tex": tex, "gmag": gmag, "car": car_dens.astype(np.float32),
        "outlier_src": np.abs(lum - mean_local).astype(np.float32),
        "osm": raster_mask([c[0] for c in osm_canopies], meta).astype(np.float32) if osm_canopies else np.zeros((n, n), np.float32),
        "bld": raster_mask(solid_blds, meta).astype(np.float32) if solid_blds else np.zeros((n, n), np.float32),
        "shop": raster_mask(shop_tag_blds, meta).astype(np.float32) if shop_tag_blds else np.zeros((n, n), np.float32),
        "par": raster_mask(fuel_polys, meta).astype(np.float32) if fuel_polys else np.zeros((n, n), np.float32),
        "has_par": np.float32(1.0 if fuel_polys else 0.0),
        "meta": meta,
    }


def field_sample(fields, name, e, nn):
    n, step, half = fields["meta"]
    col = (e + half) / step
    row = (half - nn) / step
    return ndimage.map_coordinates(fields[name], [row.ravel(), col.ravel()], order=1, mode="nearest").reshape(e.shape)


def rect_features(fields, ce, cn, w, d, th):
    """ce, cn: (N,) arrays of centres; w, d scalars; th scalar radians. Returns (N, len(FEATURE_NAMES))."""
    ce = np.asarray(ce, dtype=np.float64)
    cn = np.asarray(cn, dtype=np.float64)
    N = len(ce)
    ux, uy = math.cos(th), math.sin(th)
    vx, vy = -uy, ux

    # Build one combined offset list and record named slices into it.
    offsets = []
    slices = {}

    def add_group(name, du_arr, dv_arr):
        a, b = len(offsets), len(offsets) + len(du_arr)
        offsets.extend(zip(np.asarray(du_arr).ravel(), np.asarray(dv_arr).ravel()))
        slices[name] = (a, b)

    iu, iv = np.meshgrid(np.linspace(-w * 0.36, w * 0.36, 7), np.linspace(-d * 0.36, d * 0.36, 5))
    add_group("in", iu.ravel(), iv.ravel())

    edge_u = np.linspace(-w * 0.5, w * 0.5, 9)
    edge_v = np.linspace(-d * 0.5, d * 0.5, 7)
    for k, (sgn, side) in enumerate([(-1, "v"), (1, "v"), (-1, "u"), (1, "u")]):
        if side == "v":
            add_group(f"e{k}", edge_u, np.full_like(edge_u, sgn * d * 0.5))
        else:
            add_group(f"e{k}", np.full_like(edge_v, sgn * w * 0.5), edge_v)

    side_u = np.linspace(-w * 0.42, w * 0.42, 5)
    side_v = np.linspace(-d * 0.42, d * 0.42, 4)
    for grp, offs in (("near", (1.1, 2.5)), ("far", (9.0, 11.2))):
        for side_idx in range(4):
            du_list, dv_list = [], []
            for soff in offs:
                if side_idx < 2:
                    sgn = -1 if side_idx == 0 else 1
                    du_list.extend(side_u.tolist())
                    dv_list.extend([sgn * (d * 0.5 + soff)] * len(side_u))
                else:
                    sgn = -1 if side_idx == 2 else 1
                    du_list.extend([sgn * (w * 0.5 + soff)] * len(side_v))
                    dv_list.extend(side_v.tolist())
            add_group(f"{grp}{side_idx}", du_list, dv_list)

    rk = 0
    for off in (4.0, 7.0):
        for sgn in (-1, 1):
            add_group(f"r{rk}", side_u, [sgn * (d * 0.5 + off)] * len(side_u)); rk += 1
            add_group(f"r{rk}", [sgn * (w * 0.5 + off)] * len(side_v), side_v); rk += 1

    du_all = np.fromiter((o[0] for o in offsets), dtype=np.float64, count=len(offsets))
    dv_all = np.fromiter((o[1] for o in offsets), dtype=np.float64, count=len(offsets))
    E = ce[:, None] + du_all[None, :] * ux + dv_all[None, :] * vx
    NN = cn[:, None] + du_all[None, :] * uy + dv_all[None, :] * vy

    lum = field_sample(fields, "lum", E, NN)
    green = field_sample(fields, "green", E, NN)
    gmag = field_sample(fields, "gmag", E, NN)
    osm = field_sample(fields, "osm", E, NN)
    bld = field_sample(fields, "bld", E, NN)
    shop = field_sample(fields, "shop", E, NN)
    par = field_sample(fields, "par", E, NN)
    car = field_sample(fields, "car", E, NN)

    def sl(name):
        a, b = slices[name]
        return slice(a, b)

    lum_in = lum[:, sl("in")]
    mean_lum_in = lum_in.mean(axis=1)
    std_lum_in = lum_in.std(axis=1)
    med_lum_in = np.median(lum_in, axis=1)
    outlier_frac = (np.abs(lum_in - med_lum_in[:, None]) > 30.0).mean(axis=1)
    veg_frac = (green[:, sl("in")] > 11.0).mean(axis=1)
    car_dens = car[:, sl("in")].mean(axis=1)
    osm_frac = osm[:, sl("in")].mean(axis=1)
    bld_frac = bld[:, sl("in")].mean(axis=1)
    shop_frac = shop[:, sl("in")].mean(axis=1)
    par_frac = par[:, sl("in")].mean(axis=1)

    edge_mat = np.stack([gmag[:, sl(f"e{k}")].mean(axis=1) for k in range(4)], axis=1)
    edge_mean = edge_mat.mean(axis=1)
    edge_min = edge_mat.min(axis=1)

    near_side = np.stack([lum[:, sl(f"near{k}")].mean(axis=1) for k in range(4)], axis=1)
    far_side = np.stack([lum[:, sl(f"far{k}")].mean(axis=1) for k in range(4)], axis=1)
    side_drop = far_side - near_side
    shadow_max = side_drop.max(axis=1) / 60.0
    shadow_pos = (side_drop > 12.0).mean(axis=1)

    rl = np.concatenate([lum[:, sl(f"r{k}")] for k in range(len([s for s in slices if s.startswith("r")]))], axis=1)
    rg = np.concatenate([green[:, sl(f"r{k}")] for k in range(len([s for s in slices if s.startswith("r")]))], axis=1)
    ground_ref = np.percentile(rl, 65, axis=1)
    contrast = (mean_lum_in - ground_ref) / 90.0
    paved_frac = ((rg < 11.0) & (rl < 155.0) & (rl > 38.0)).mean(axis=1)
    veg_ring = (rg > 11.0).mean(axis=1)
    dist = np.minimum(np.hypot(ce, cn) / 45.0, 1.6)

    return np.column_stack([
        np.ones(N), mean_lum_in / 220.0, contrast, std_lum_in / 30.0, outlier_frac * 4.0, car_dens,
        shadow_max, shadow_pos, paved_frac, veg_frac * 4.0, veg_ring * 2.0,
        osm_frac, bld_frac, shop_frac, par_frac, np.full(N, fields["has_par"]),
        edge_mean / 18.0, edge_min / 12.0, dist, np.full(N, np.log(w * d / 150.0)), np.full(N, np.minimum(w, d) / 16.0),
    ]).astype(np.float64)


def build_osm_canopies(osm_canopies, rgb, meta):
    out = []
    for ring, h in osm_canopies:
        clean = [(round(e, 2), round(nn, 2)) for e, nn in simplify_ring(ring, 0.45)]
        if len(clean) < 3 or len(clean) > 24:
            continue
        rect = min_area_rect(clean)
        if rect is None:
            continue
        area = abs(ring_area(clean))
        if area < 42 or rect[3] < 4.6 or area / (rect[2] * rect[3]) < 0.58:
            continue
        if any(ring_overlap_fraction(clean, o["ring"], 2.0) > 0.5 for o in out):
            continue
        if ring_area(clean) < 0:
            clean.reverse()
        n, step, half = meta
        m = raster_mask([clean], meta)
        core = ndimage.binary_erosion(m, structure=disk(2))
        if not core.any():
            core = m
        col = np.median(rgb[:, core], axis=1) if core.any() else np.array([230, 230, 230])
        item = {
            "ring": clean,
            "colour": tuple(int(round(c)) for c in col),
            "source": "osm",
        }
        if h is not None:
            item["height"] = h
        out.append(item)
    return out


def colour_hex(rgb):
    return (int(clamp(rgb[0], 0, 255)) << 16) | (int(clamp(rgb[1], 0, 255)) << 8) | int(clamp(rgb[2], 0, 255))



LIDAR_FEATURE_NAMES = ["cov", "elev_frac", "h_med", "h_std", "h_spread"]
DEFAULT_CANOPY_WEIGHTS = [-1.293498, 1.015661, 0.471585, -0.152518, -0.238916, -0.047516, 0.049931, 0.258442, -0.482088, -0.149084, -0.192601, 1.517571, -0.441581, 1.064344, 0.825648, -0.166344, 0.528445, -0.025294, -2.393504, 0.495975, 0.44126, 0.0, 0.696545, -0.247907, -0.110488, -0.14435]


def lidar_rect_features(h, meta, rects):
    """Vectorized LiDAR features. rects: sequence of (cx, cy, w, d, th)."""
    n, step, half = meta
    h_f = np.where(np.isfinite(h), h, 0.0).astype(np.float32)
    valid_f = np.isfinite(h).astype(np.float32)
    rects = list(rects)
    if not rects:
        return np.zeros((0, 5), dtype=np.float64)
    arr = np.asarray(rects, dtype=np.float64)
    ce, cn, w, d, th = arr[:, 0], arr[:, 1], arr[:, 2], arr[:, 3], arr[:, 4]

    uu = np.linspace(-0.36, 0.36, 7) * w[:, None]
    vv = np.linspace(-0.36, 0.36, 5) * d[:, None]
    ux, uy = np.cos(th), np.sin(th)
    vx, vy = -uy, ux
    du = (uu[:, :, None] * np.ones((1, 1, 5))).reshape(len(arr), -1)
    dv = (vv[:, None, :] * np.ones((1, 7, 1))).reshape(len(arr), -1)
    ie = ce[:, None] + du * ux[:, None] + dv * vx[:, None]
    inn = cn[:, None] + du * uy[:, None] + dv * vy[:, None]
    coords = np.stack([((half - inn) / step).ravel(), ((ie + half) / step).ravel()])
    v_vals = ndimage.map_coordinates(valid_f, coords, order=1, mode="nearest").reshape(len(arr), -1)
    h_vals = ndimage.map_coordinates(h_f, coords, order=1, mode="nearest").reshape(len(arr), -1)

    mask = v_vals > 0.5
    cnt = mask.sum(axis=1).astype(np.float64)
    safe_cnt = np.maximum(cnt, 1.0)
    cov = cnt / mask.shape[1]
    h_mean = (h_vals * mask).sum(axis=1) / safe_cnt
    h_sq = ((h_vals * h_vals) * mask).sum(axis=1) / safe_cnt
    h_std = np.sqrt(np.maximum(0.0, h_sq - h_mean * h_mean))
    h_max = np.where(mask, h_vals, -np.inf).max(axis=1)
    h_min = np.where(mask, h_vals, np.inf).min(axis=1)
    h_spread = np.where(cnt >= 8, np.maximum(0.0, h_max - h_min), 3.0)
    h_med_val = np.where(cnt >= 8, h_mean, 0.0)
    h_std_val = np.where(cnt >= 8, h_std, 3.0)
    elev_frac = np.where(cnt >= 8, ((h_vals > 3.8) & mask).sum(axis=1) / safe_cnt, 0.0)
    return np.column_stack([cov, elev_frac, h_med_val / 8.0, h_std_val, h_spread / 3.0]).astype(np.float64)


def _local_edge_angles(rgb):
    lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]).astype(np.float32)
    gx = ndimage.sobel(lum, axis=1)
    gy = ndimage.sobel(lum, axis=0)
    jxx = ndimage.gaussian_filter(gx * gx, 4)
    jyy = ndimage.gaussian_filter(gy * gy, 4)
    jxy = ndimage.gaussian_filter(gx * gy, 4)
    phi = 0.5 * np.arctan2(2 * jxy, jxx - jyy)
    e_edge = phi + math.pi * 0.5
    return np.degrees(e_edge) % 180.0, (np.degrees(e_edge) + 90.0) % 180.0


def propose_lidar_rects(rgb, h, meta, fuel_polys, osm_can, solid_blds, shop_tag_blds, weights=None, max_pick=8, loose=False):
    """Roof-aligned rect proposals from LiDAR elevated components + local structure tensor angles."""
    if weights is None:
        weights = np.array(DEFAULT_CANOPY_WEIGHTS, dtype=np.float64)
    weights = np.asarray(weights, dtype=np.float64)
    fields = prepare_fields(rgb, meta, fuel_polys, osm_can, solid_blds, shop_tag_blds)
    n, step, half = meta
    green = (rgb[1] - 0.5 * (rgb[0] + rgb[2])).astype(np.float32)
    elev = np.where(np.isfinite(h), h > 3.8, False) & (green < 12.0)
    elev_closed = ndimage.binary_closing(elev, structure=disk(3))
    elev = ndimage.binary_opening(elev_closed, structure=disk(1))

    lab, _ = ndimage.label(elev)
    comp_polys = []
    for li, sl in enumerate(ndimage.find_objects(lab), start=1):
        if sl is None:
            continue
        sub = lab[sl] == li
        if int(sub.sum()) * step * step < 32:
            continue
        ys, xs = np.nonzero(sub)
        e = (sl[1].start + xs) * step - half
        nn = half - (sl[0].start + ys) * step
        comp_polys.append(np.column_stack([e, nn]))

    ang_a, ang_b = _local_edge_angles(rgb)

    def local_angle_quant(cx, cy):
        col = int(clamp(round((cx + half) / step), 0, n - 1))
        row = int(clamp(round((half - cy) / step), 0, n - 1))
        a = int(round(ang_a[row, col] / 10.0) * 10) % 180
        b = int(round(ang_b[row, col] / 10.0) * 10) % 180
        return a, b

    hypotheses = []
    for pts in comp_polys:
        r = min_area_rect(pts)
        if not r:
            continue
        cx, cy, w0, d0, ux, uy = r
        th0 = math.atan2(uy, ux)
        if w0 <= 62 and d0 <= 34 and w0 * d0 >= 40:
            hypotheses.append((cx, cy, w0, d0, th0))
            hypotheses.append((cx, cy, w0 * 0.9, d0 * 0.92, th0))
    grid_c = np.arange(-46.0, 46.1, 4.0)
    ge, gn = np.meshgrid(grid_c, grid_c)
    ce = ge.ravel(); cn = gn.ravel()
    col = np.clip(((ce + half) / step).astype(int), 0, n - 1)
    row = np.clip(((half - cn) / step).astype(int), 0, n - 1)
    on_elev = elev[row, col] & elev_closed[row, col]
    sub_ths = [(12, 7.5), (16, 10), (22, 12), (28, 15)]
    for cx, cy, is_e in zip(ce, cn, on_elev):
        if not is_e or math.hypot(cx, cy) > 48.0:
            continue
        for th_deg in local_angle_quant(cx, cy):
            th = math.radians(th_deg)
            for w, d in sub_ths:
                hypotheses.append((float(cx), float(cy), w, d, th))
    for ring, _ in osm_can:
        r = min_area_rect(ring)
        if r and r[3] >= 4.5 and r[2] <= 60:
            hypotheses.append((r[0], r[1], r[2], r[3], math.atan2(r[5], r[4])))

    groups = {}
    for cx, cy, w, d, th in hypotheses:
        if w < 5 or d < 4.5 or w * d < 38:
            continue
        key = (round(w, 2), round(d, 2), round(th, 4))
        groups.setdefault(key, []).append((cx, cy, w, d, th))
    raw = []
    for (w, d, th), items in groups.items():
        ce_a = np.array([it[0] for it in items])
        cn_a = np.array([it[1] for it in items])
        keep = np.hypot(ce_a, cn_a) <= 52.0
        if not keep.any():
            continue
        ce_a, cn_a = ce_a[keep], cn_a[keep]
        Xr = rect_features(fields, ce_a, cn_a, w, d, th)
        Xl = lidar_rect_features(h, meta, [(ce_a[i], cn_a[i], w, d, th) for i in range(len(ce_a))])
        Xall = np.column_stack([Xr, Xl])
        sc = 1.0 / (1.0 + np.exp(-np.clip(Xall @ weights, -30, 30)))
        for i in range(len(ce_a)):
            raw.append((float(sc[i]), float(ce_a[i]), float(cn_a[i]), w, d, th, Xall[i]))

    raw.sort(key=lambda t: -t[0])
    picked = []
    for item in raw:
        if item[0] < (0.2 if loose else 0.5):
            continue
        _, cx, cy, w, d, th, Xall = item
        if Xall[22] < (0.35 if loose else 0.62):
            continue
        ux, uy = math.cos(th), math.sin(th)
        ring = canopy_ring_local(cx, cy, w, d, ux, uy)
        ok = True
        for p in picked:
            if ring_overlap_fraction(ring, p["ring"], 2.5) > 0.18 or ring_overlap_fraction(p["ring"], ring, 2.5) > 0.18:
                ok = False
                break
        if not ok:
            continue
        du_s = np.linspace(-w * 0.32, w * 0.32, 9)
        dv_s = np.linspace(-d * 0.32, d * 0.32, 7)
        duu, dvv = np.meshgrid(du_s, dv_s)
        vx, vy = -uy, ux
        se = cx + duu * ux + dvv * vx
        sn = cy + duu * uy + dvv * vy

        def sf_col(ch):
            col = (se + meta[2]) / meta[1]
            row = (meta[2] - sn) / meta[1]
            return ndimage.map_coordinates(ch, [row.ravel(), col.ravel()], order=1, mode="nearest")
        col_rgb = tuple(int(round(float(np.median(sf_col(ch))))) for ch in rgb)
        picked.append({"cx": cx, "cy": cy, "w": w, "d": d, "th": th, "ring": ring, "X": Xall, "colour": col_rgb,
                       "score": round(item[0], 4), "h_med": round(float(Xall[23] * 8.0), 2)})
        if len(picked) >= max_pick:
            break
    return picked


def point_in_ring_xy(x, y, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def parcel_elev_frac(ring, h, meta):
    m = raster_mask([ring], meta)
    ys, xs = np.nonzero(m)
    hv = h[ys, xs]
    hv = hv[np.isfinite(hv)]
    if len(hv) < 10:
        return 1.0
    return float((hv > 3.8).mean())


def assemble_station_canopies(rgb, h, meta, osm_can, fuel_polys, solid_blds, shop_tag_blds):
    """Pick one best LiDAR/ortho-verified canopy for a station (or none -> open-air)."""
    props = propose_lidar_rects(rgb, h, meta, fuel_polys, osm_can, solid_blds, shop_tag_blds, weights=None, max_pick=8, loose=False)
    n, step, half = meta
    # Anchor elevation from LiDAR at (0,0)
    c0, r0 = int(round(half / step)), int(round(half / step))
    hp = h[max(0, r0 - 2):r0 + 3, max(0, c0 - 2):c0 + 3]
    hv = hp[np.isfinite(hp)]
    anchor_elev = float(np.median(hv)) if len(hv) else 0.0

    cands = []
    for oc in build_osm_canopies(osm_can, rgb, meta):
        if parcel_elev_frac(oc["ring"], h, meta) < 0.42:
            continue
        ocx = sum(q[0] for q in oc["ring"]) / len(oc["ring"])
        ocy = sum(q[1] for q in oc["ring"]) / len(oc["ring"])
        dist_o = math.hypot(ocx, ocy)
        if dist_o > 30.0:
            continue
        eff = 0.86 - 0.004 * min(dist_o, 30) + (0.15 if point_in_ring_xy(0, 0, oc["ring"]) and anchor_elev > 3.8 else 0.0)
        oc["eff"] = eff
        cands.append(oc)
    for p in props:
        if p["score"] < 0.5:
            continue
        ring = p["ring"]
        dist_p = math.hypot(p["cx"], p["cy"])
        bonus = 0.12 if point_in_ring_xy(0, 0, ring) and anchor_elev > 3.8 else 0.0
        eff = p["score"] - 0.004 * min(dist_p, 45) + bonus
        h_est = max(5.2, min(8.2, p["h_med"]))
        cands.append({"ring": ring, "colour": p["colour"], "source": "ortho", "score": p["score"],
                      "height": h_est, "eff": eff})
    cands.sort(key=lambda c: -c["eff"])
    chosen = cands[:1]
    for c in chosen:
        c.pop("eff", None)
        # OSM height tag only if plausible canopy clearance height
        if c["source"] == "osm" and c.get("height") is not None:
            c["height"] = max(5.2, min(8.2, float(c["height"])))
        elif c["source"] == "osm":
            c["height"] = 6.2
    return chosen


def survey_lidar_sites(raw_elements, source, lidar_fetcher, limit=None, zoom=19, verbose=True):
    fuels = [e for e in raw_elements if e.get("tags", {}).get("amenity") == "fuel"]
    all_ways = [e for e in raw_elements if e["type"] == "way"]
    bins = {}
    for w in all_ways:
        g = w.get("geometry") or []
        if not g:
            continue
        for gx in range(int(min(p["lon"] for p in g) * 20), int(max(p["lon"] for p in g) * 20) + 1):
            for gy in range(int(min(p["lat"] for p in g) * 20), int(max(p["lat"] for p in g) * 20) + 1):
                bins.setdefault((gx, gy), []).append(w)
    if limit:
        fuels = fuels[:limit]

    def cen(f):
        if f.get("lon") is not None:
            return f["lon"], f["lat"]
        g = f.get("geometry") or []
        if g:
            return sum(p["lon"] for p in g) / len(g), sum(p["lat"] for p in g) / len(g)
        c = f.get("center", {})
        return c.get("lon", 0.0), c.get("lat", 0.0)

    t0 = time.time()
    print("Selecting paired LINZ DEM/DSM COG assets...", flush=True)
    roi_pairs = lidar_fetcher.prepare_assets([cen(f) for f in fuels])
    paired_n = sum(1 for _, ps in roi_pairs if ps)
    print(f"Paired LiDAR coverage: {paired_n}/{len(fuels)} in {time.time() - t0:.1f}s", flush=True)
    keys = [f"{f['type']}_{f['id']}" for f in fuels]
    metas_l = [(k, cen(f)[0], cen(f)[1], rp) for k, f, rp in zip(keys, fuels, roi_pairs)]
    print("Fetching LiDAR height grids (cached locally)...", flush=True)
    t1 = time.time()
    h_grids = lidar_fetcher.grids_for_sites(metas_l)
    print(f"LiDAR grids ready in {time.time() - t1:.1f}s", flush=True)

    from concurrent.futures import ThreadPoolExecutor
    t2 = time.time()

    def classify_one(idx):
        f = fuels[idx]
        c_lon, c_lat = cen(f)
        bx, by = int(c_lon * 20), int(c_lat * 20)
        local_ways = []
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                local_ways.extend(bins.get((bx + dx, by + dy), []))
        lon0, lat0, fuel_polys, osm_can, solid_blds, shop_tag_blds = site_polygons(f, local_ways)
        rgb, meta = source.grid(lon0, lat0, half_m=62.0, step=0.5, zoom=zoom)
        h = h_grids[idx]
        canopies = assemble_station_canopies(rgb, h, meta, osm_can, fuel_polys, solid_blds, shop_tag_blds)
        t = f.get("tags", {})
        return {
            "osmType": f["type"], "osmId": f["id"],
            "lon": round(lon0, 7), "lat": round(lat0, 7),
            "brand": t.get("brand") or t.get("operator") or t.get("name") or "",
            "open": len(canopies) == 0,
            "canopies": canopies,
            "lidarPaired": bool(roi_pairs[idx][1]),
        }

    results = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        for i, rec in enumerate(pool.map(classify_one, range(len(fuels)))):
            results.append(rec)
            if verbose and (i + 1) % 100 == 0:
                print(f"  classified {i + 1}/{len(fuels)} in {time.time() - t2:.0f}s", flush=True)
    return results


def build_pack(records):
    brands = {}
    stations = []
    for r in records:
        ax, az = geo_to_aeqd(r["lon"], r["lat"])
        ax, az = round(ax, 2), round(az, 2)
        can_arr = []
        for c in r["canopies"]:
            # Convert local tangent (e,n) -> lon/lat -> exact spherical AEQD game (x,z) offsets
            flat = []
            for e, n in c["ring"]:
                gx, gz = local_to_game(r["lon"], r["lat"], e, n)
                flat.extend((round(gx - ax, 1), round(gz - az, 1)))
            h = c.get("height") or 6.2
            h = clamp(h, 5.0, 9.0)
            can_arr.append([flat, colour_hex(c["colour"]), round(h, 2), 0 if c["source"] == "osm" else 1])
        stations.append([
            r["osmType"][0] + str(r["osmId"]),
            ax, az,
            brand_index(brands, r["brand"]),
            1 if r["open"] else 0,
            can_arr,
        ])
    brand_list = [None] * len(brands)
    for k, v in brands.items():
        brand_list[v] = k
    return {
        "format": "NZFS1",
        "source": "OSM amenity=fuel + OSM building=roof/carport + Esri World Imagery canopy survey",
        "credits": [
            ["OpenStreetMap contributors (ODbL)", "https://www.openstreetmap.org/copyright"],
            ["Esri, Maxar, Earthstar Geographics and the GIS User Community", "https://www.esri.com/"],
        ],
        "brands": brand_list,
        "stations": stations,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", type=Path, default=Path(".map-cache/nz-fuel"))
    ap.add_argument("--out", type=Path, default=Path("maps/nz-fuel.gz"))
    ap.add_argument("--refresh-osm", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--workers", type=int, default=12)
    ap.add_argument("--lidar-workers", type=int, default=10)
    args = ap.parse_args()

    import sys
    pylib = args.cache / "pylib"
    if pylib.is_dir() and str(pylib) not in sys.path:
        sys.path.insert(0, str(pylib))
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from nz_fuel_lidar import LidarFetcher

    elements = fetch_osm(args.cache / "osm-raw.json", force=args.refresh_osm)
    source = TileSource(args.cache / "tiles", workers=args.workers, zoom=19)
    lidar = LidarFetcher(args.cache / "linz-cache", args.cache / "lidar-grids", workers=args.lidar_workers)
    recs = survey_lidar_sites(elements, source, lidar, limit=args.limit or None, verbose=True)
    open_n = sum(1 for r in recs if r["open"])
    print(f"stations={len(recs)} canopy={len(recs) - open_n} open={open_n}")

    pack = build_pack(recs)
    raw = json.dumps(pack, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(gzip.compress(raw, 9))
    print(f"wrote {args.out} ({args.out.stat().st_size / 1024:.0f} KiB gz)")


if __name__ == "__main__":
    main()
