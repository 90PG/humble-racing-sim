"""Windowed LINZ LiDAR DEM/DSM height-above-ground reader for fuel canopy survey.

Requires rasterio, shapely, scipy and the project tools/ directory on sys.path.
Only small COG byte ranges (1 MB chunks) are fetched and cached as local .npz grids.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json

import numpy as np
from scipy import ndimage
from rasterio.windows import from_bounds

R_EARTH = 6378137.0


def local_to_geo_arr(lon0, lat0, e, n):
    lat = lat0 + np.degrees(np.asarray(n) / R_EARTH)
    lon = lon0 + np.degrees(np.asarray(e) / (R_EARTH * np.cos(np.radians(lat0))))
    return lon, lat


def _make_threadsafe_cache_class():
    import hashlib
    import threading
    from collections import defaultdict
    from nz_linz import Cache, BUCKETS

    class FuelCache(Cache):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self._meta_locks = defaultdict(threading.Lock)
            self._guard = threading.Lock()
            from requests.adapters import HTTPAdapter
            self.http.mount("https://", HTTPAdapter(pool_connections=24, pool_maxsize=48, max_retries=2))

        def metadata(self, key, checksum=None):
            with self._guard:
                lock = self._meta_locks[key]
            with lock:
                path = self.path / key
                if path.exists() and not (self.refresh and checksum is None and key not in self.refreshed):
                    body = path.read_bytes()
                    if not checksum or hashlib.sha256(body).hexdigest() == checksum:
                        return json.loads(body)
                if self.offline:
                    raise FileNotFoundError(f"离线缺少目录或校验失败 {key}")
                bucket, suffix = key.split("/", 1)
                resp = self.http.get(BUCKETS[bucket] + suffix, timeout=(10, 40))
                resp.raise_for_status()
                body = resp.content
                if checksum and hashlib.sha256(body).hexdigest() != checksum:
                    raise ValueError(f"LINZ 目录校验失败 {key}")
                data = json.loads(body)
                path.parent.mkdir(parents=True, exist_ok=True)
                import os
                tmp = path.with_name(path.name + f".{os.getpid()}.{threading.get_ident()}.tmp")
                tmp.write_bytes(body)
                tmp.replace(path)
                self.refreshed.add(key)
                return data
    return FuelCache


class LidarFetcher:
    def __init__(self, linz_cache_dir, grid_cache_dir, workers=8):
        import rasterio  # noqa: F401
        from nz_linz import Catalog, registry
        FuelCache = _make_threadsafe_cache_class()
        self.cache = FuelCache(Path(linz_cache_dir), report=lambda s: None)
        self.catalog = Catalog(self.cache, registry())
        self.catalog.candidates["rgb"] = []
        self.grid_cache = Path(grid_cache_dir)
        self.grid_cache.mkdir(parents=True, exist_ok=True)
        self.workers = workers

    def prepare_assets(self, sites_lonlat, roi_half=80.0):
        from shapely.geometry import box
        from rasterio.warp import transform as warp_transform
        # Phase 1: parallel metadata fetch, then serial Collection.load() so STRtree indices
        # are fully built before concurrent catalog.select() calls.
        dem_files = sorted({f for _, _, files in self.catalog.candidates["dem"] for f in files})
        with ThreadPoolExecutor(max_workers=12) as pool:
            list(pool.map(lambda f: self.catalog.collection(f), dem_files))
        for f in dem_files:
            col = self.catalog.collection(f)
            if col is not None:
                col.load()

        rois = []
        for lon0, lat0 in sites_lonlat:
            xs, ys = warp_transform("EPSG:4326", "EPSG:2193", [lon0], [lat0])
            rois.append(box(xs[0] - roi_half, ys[0] - roi_half, xs[0] + roi_half, ys[0] + roi_half))

        def one(roi):
            try:
                assets = self.catalog.select(roi)
            except Exception:
                return roi, []
            dem_by_key = {a.key: a for a in assets["dem"]}
            pairs = []
            for dsm_a in assets["dsm"]:
                twin = dsm_a.key.replace("/dsm_1m/", "/dem_1m/")
                if twin in dem_by_key:
                    pairs.append((dem_by_key[twin], dsm_a))
            return roi, pairs

        with ThreadPoolExecutor(max_workers=min(12, self.workers + 2)) as pool:
            return list(pool.map(one, rois))

    def _fetch_window_array(self, asset, roi):
        """Read one COG window with large HTTP chunks; returns (masked_array, transform, crs)."""
        import rasterio
        with rasterio.Env(
            GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
            CPL_VSIL_CURL_CHUNK_SIZE="1048576",
            GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES",
            VSI_CACHE="TRUE",
            VSI_CACHE_SIZE="16000000",
            GDAL_HTTP_TIMEOUT="35",
            GDAL_HTTP_MAX_RETRY="2",
        ):
            with rasterio.open(asset.url) as src:
                win = from_bounds(roi.bounds[0], roi.bounds[1], roi.bounds[2], roi.bounds[3], src.transform)
                arr = src.read(1, window=win, masked=True)
                return arr.filled(np.nan).astype(np.float32), src.window_transform(win)

    def grid_for_site(self, site_key, lon0, lat0, roi_pairs, half_m=62.0, step=0.5):
        n = int(round(2 * half_m / step)) + 1
        cache_file = self.grid_cache / f"{site_key}.npz"
        if cache_file.is_file():
            try:
                return np.load(cache_file)["h"]
            except Exception:
                pass
        roi, pairs = roi_pairs
        if not pairs:
            return np.full((n, n), np.nan, dtype=np.float32)

        us = np.linspace(-half_m, half_m, n)
        ns = np.linspace(half_m, -half_m, n)
        ee, nn = np.meshgrid(us, ns)
        lon, lat = local_to_geo_arr(lon0, lat0, ee, nn)
        from rasterio.warp import transform as warp_transform
        xs, ys = warp_transform("EPSG:4326", "EPSG:2193", np.asarray(lon).ravel().tolist(), np.asarray(lat).ravel().tolist())
        xs = np.asarray(xs).reshape(n, n)
        ys = np.asarray(ys).reshape(n, n)

        dem_acc = np.full((n, n), np.nan, dtype=np.float32)
        dsm_acc = np.full((n, n), np.nan, dtype=np.float32)
        for da, sa in pairs[:2]:
            try:
                d_arr, dt = self._fetch_window_array(da, roi)
                s_arr, st = self._fetch_window_array(sa, roi)
            except Exception:
                continue
            for arr, t, acc in ((d_arr, dt, dem_acc), (s_arr, st, dsm_acc)):
                col = (xs - t.c) / t.a - 0.5
                row = (ys - t.f) / t.e - 0.5
                vals = ndimage.map_coordinates(arr, [row, col], order=1, mode="constant", cval=np.nan)
                vals = np.where(np.isfinite(vals) & (vals > -5000) & (vals < 5000), vals, np.nan)
                fill = ~np.isfinite(acc) & np.isfinite(vals)
                acc[fill] = vals[fill]
            if np.isfinite(dem_acc).mean() > 0.92 and np.isfinite(dsm_acc).mean() > 0.92:
                break

        h = dsm_acc - dem_acc
        h = np.where(np.isfinite(h) & (h > -2) & (h < 80), h, np.nan).astype(np.float32)
        tmp = cache_file.with_suffix(".tmp.npz")
        np.savez_compressed(tmp, h=h)
        tmp.replace(cache_file)
        return h

    def grids_for_sites(self, metas, half_m=62.0, step=0.5):
        """metas: list of (site_key, lon0, lat0, roi_pairs). Parallel fetch; returns list of h grids."""
        results = [None] * len(metas)
        with ThreadPoolExecutor(max_workers=self.workers) as pool:
            futs = {pool.submit(self.grid_for_site, k, lon, lat, rp, half_m, step): i
                    for i, (k, lon, lat, rp) in enumerate(metas)}
            for fut in futs:
                i = futs[fut]
                try:
                    results[i] = fut.result()
                except Exception:
                    results[i] = np.full((int(round(2 * half_m / step)) + 1,) * 2, np.nan, dtype=np.float32)
        return results
