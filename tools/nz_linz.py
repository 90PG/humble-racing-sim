"""Anonymous LINZ STAC discovery, geographic validation and resumable source cache."""
from dataclasses import dataclass
import hashlib
from itertools import groupby
import json
from pathlib import Path
import re
import shutil
import time

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
import rasterio
from shapely import Polygon, box, union_all, transform
from shapely.geometry import shape

from nz_roads import TO_NZTM, digest_file, json_bytes
from nz_cache import PBF, fingerprint, local_pbf, owned_pbf

BUCKETS = {b: f"https://{b}.s3-ap-southeast-2.amazonaws.com/" for b in ("nz-imagery", "nz-elevation")}
OSM_URL = "https://download.geofabrik.de/australia-oceania/new-zealand-latest.osm.pbf"
# NZTopo50 omits I and O. Do not extrapolate BQ as 16 rows south of BA.
LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"
MIB = 1024*1024


def sheet_bounds(stem):
    match = re.fullmatch(r"([A-Z])([A-Z])(\d+)_(\d+)_(\d{2,3})(\d{2,3})", stem)
    if not match:
        raise ValueError(f"不支持的 NZTopo 分幅 {stem}")
    a, b, column, scale, i, j = match.groups()
    delta = (LETTERS.index("B")-LETTERS.index(a))*len(LETTERS)+LETTERS.index("Q")-LETTERS.index(b)
    width, height = .48*int(scale), .72*int(scale)
    west = 1732000+(int(column)-31)*24000+width*(int(j)-1)
    north = 5442000+delta*36000-height*(int(i)-1)
    return west, north-height, west+width, north


def sha(link):
    code = link.get("file:checksum", "")
    if not re.fullmatch("1220[0-9a-f]{64}", code):
        raise ValueError(f"LINZ 未提供 SHA-256 {link.get('href')}")
    return code[4:]


def atomic(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix+".tmp")
    tmp.write_bytes(content)
    tmp.replace(path)


def download(session, url, path, checksum, report, algorithm="sha256"):
    """Never expose a short read or overwrite a good previous version on failure."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(path.suffix+".part")
    for attempt in range(3):
        try:
            offset = part.stat().st_size if part.exists() else 0
            if offset and digest_file(part, algorithm) == checksum:
                part.replace(path)
                return
            headers = {"Range": f"bytes={offset}-"} if offset else {}
            with session.get(url, headers=headers, stream=True, timeout=(15, 75)) as resp:
                if resp.status_code == 416:
                    part.unlink(missing_ok=True)
                resp.raise_for_status()
                if resp.status_code == 206:
                    if not resp.headers.get("Content-Range", "").startswith(f"bytes {offset}-"):
                        raise ValueError(f"服务端未续传正确字节 {url}")
                else:
                    offset = 0
                total = offset+int(resp.headers.get("Content-Length", 0))
                if shutil.disk_usage(path.parent).free < total-offset+512*MIB:
                    raise OSError("可用磁盘空间不足，已保留进度")
                report(f"下载 {path.name}  {offset/MIB:.1f} / {total/MIB:.1f} MiB")
                last = time.monotonic()
                with part.open("ab" if offset else "wb") as target:
                    for chunk in resp.iter_content(MIB):
                        target.write(chunk)
                        if time.monotonic()-last > 3:
                            report(f"  {target.tell()/MIB:.1f} / {total/MIB:.1f} MiB")
                            last = time.monotonic()
            if digest_file(part, algorithm) != checksum:
                part.unlink()
                raise ValueError(f"数据校验失败 {url}")
            part.replace(path)
            return
        except (requests.RequestException, ValueError):
            if attempt == 2:
                raise
            time.sleep(2**attempt)


@dataclass(frozen=True)
class Asset:
    kind: str
    key: str
    checksum: str
    resolution: float
    bounds: tuple
    title: str
    credit: str

    @property
    def url(self):
        bucket, suffix = self.key.split("/", 1)
        return BUCKETS[bucket]+suffix

    def validate(self, src):
        if (src.crs is None or src.crs.to_epsg() != 2193 or src.transform.a <= 0 or src.transform.e >= 0
                or src.transform.b or src.transform.d or src.count < (3 if self.kind == "rgb" else 1)
                or max(abs(a-b) for a,b in zip(src.bounds,self.bounds)) > max(.2, self.resolution)
                or max(abs(v-self.resolution) for v in src.res) > .001):
            raise ValueError(f"图幅的投影、原点或分辨率错误 {self.url}")


class Cache:
    def __init__(self, path, offline=False, refresh=False, report=print, originals=False, rasters=None):
        self.path, self.offline, self.refresh, self.report = path, offline, refresh, report
        self.originals = originals
        self.rasters = rasters
        self.raw = rasters.root if rasters else path
        self.checked = {}
        self.whole = set()
        self.etags = {}
        self.http = requests.Session()
        self.http.mount("https://", HTTPAdapter(max_retries=Retry(
            total=3, backoff_factor=.6, status_forcelist=[429, 500, 502, 503, 504])))
        self.local, self.verified, self.refreshed = {}, {}, set()
        # First use can adopt existing developer GeoTIFFs without copying them.
        for directory in ("wellington", "nz", "nz-corr"):
            for f in (path.parent/directory).rglob("*.tiff"):
                self.local.setdefault(f.name, []).append(f)

    def pbf(self, source=None):
        if source:
            if not source.is_file():
                raise FileNotFoundError(source)
            return source
        existing=local_pbf(self.path)
        if existing and not self.refresh:
            return existing
        if self.offline:
            raise FileNotFoundError(f"离线缺少 {PBF}")
        resp = self.http.get(OSM_URL+".md5", timeout=30)
        resp.raise_for_status()
        checksum = resp.text.split()[0]
        if not re.fullmatch("[0-9a-f]{32}", checksum):
            raise ValueError("Geofabrik 校验文件无效")
        if existing and digest_file(existing,"md5")==checksum:
            self.report(f"Geofabrik 校验一致，复用全国路网 {checksum}")
            return existing
        # Even when refreshing a persistent cache, --temporary must never
        # replace an existing extract or mark borrowed inputs as disposable.
        path=self.raw/PBF
        if self.raw.resolve()==self.path.resolve() and (
                path.exists() and not owned_pbf(self.path,path) or path.is_symlink()
                or existing==self.path/"osm"/PBF):
            # Preserve manually provided files in the default location.
            path=self.path/"osm"/PBF
            if path.parent.is_symlink() or path.is_symlink() or path.exists() and not owned_pbf(self.path,path):
                raise ValueError("OSM 下载位置已有外部资料，请使用 --source 或 --temporary")
        download(self.http, OSM_URL, path, checksum, self.report, "md5")
        if self.raw.resolve()==self.path.resolve():
            atomic(self.path/"downloaded-osm.json",json_bytes(fingerprint(path)))
        return path

    def metadata(self, key, checksum=None):
        path = self.path/key
        if path.exists() and not (self.refresh and checksum is None and key not in self.refreshed):
            body = path.read_bytes()
            if not checksum or hashlib.sha256(body).hexdigest() == checksum:
                return json.loads(body)
        if self.offline:
            raise FileNotFoundError(f"离线缺少目录或校验失败 {key}")
        bucket, suffix = key.split("/", 1)
        resp = self.http.get(BUCKETS[bucket]+suffix, timeout=(10, 40))
        resp.raise_for_status()
        body = resp.content
        if checksum and hashlib.sha256(body).hexdigest() != checksum:
            raise ValueError(f"LINZ 目录校验失败 {key}，请刷新目录")
        data = json.loads(body)
        atomic(path, body)
        self.refreshed.add(key)
        return data

    def cached(self, asset):
        if asset.checksum in self.verified:
            f = self.verified[asset.checksum]
            if f.exists():
                return f
            del self.verified[asset.checksum]
        path = self.path/asset.key
        # Full assets can share a name across releases. Store new versions
        # separately so an earlier flight (or a borrowed original) survives.
        for f in [path,self.original_path(self.path,asset),self.original_path(self.raw,asset),
                  *self.local.get(path.name, [])]:
            if f.is_file() and self.checked_digest(f) == asset.checksum:
                self.verified[asset.checksum] = f
                return f
        return None

    @staticmethod
    def original_path(root,asset):
        return root/asset.key.split("/",1)[0]/asset.checksum/Path(asset.key).name

    def checked_digest(self,path):
        st=path.stat()
        key=path,st.st_size,st.st_mtime_ns
        if key not in self.checked:
            self.checked[key]=digest_file(path)
        return self.checked[key]

    def size(self, asset):
        if self.cached(asset):
            return 0
        path = (self.path/asset.key).with_suffix(".size")
        if path.exists():
            try:
                signature, size, tag = json.loads(path.read_text())
                if signature == asset.checksum and (not self.refresh or asset.checksum in self.etags):
                    if not tag:
                        self.whole.add(asset.checksum)
                    else:
                        self.etags[asset.checksum]=tag
                    return size
            except (ValueError,TypeError):
                pass  # Earlier caches stored only the size. Verify range support.
        if self.offline:
            raise FileNotFoundError(f"离线缺少 {asset.key}")
        resp = self.http.head(asset.url, timeout=30)
        resp.raise_for_status()
        size = int(resp.headers["Content-Length"])
        signature=resp.headers.get("x-amz-meta-multihash")
        tag=resp.headers.get("ETag") if signature else None
        if signature and signature!="1220"+asset.checksum:
            raise ValueError(f"COG 版本不匹配，请刷新目录 {asset.key}")
        if tag:
            self.etags[asset.checksum]=tag
        else:
            self.whole.add(asset.checksum)
            self.report(f"{Path(asset.key).name} 缺少窗口版本信息，改用整幅 SHA-256 校验")
        atomic(path, json_bytes([asset.checksum, size, tag]))
        return size

    def window(self, asset, roi):
        """Read a COG window from the native grid. Never resample a crop."""
        from rasterio.windows import Window
        left, bottom, right, top = asset.bounds
        a,b,c,d = roi.intersection(box(*asset.bounds)).bounds
        res = asset.resolution
        w, h = round((right-left)/res), round((top-bottom)/res)
        i,j = max(0, int((a-left)/res)-2), max(0, int((top-d)/res)-2)
        u,v = min(w, int((c-left)/res)+3), min(h, int((top-b)/res)+3)
        if self.originals or asset.checksum in self.whole or (u-i)*(v-j) > .6*w*h or self.cached(asset):
            return None
        return Window(i,j,u-i,v-j)

    def chip_path(self, asset, window):
        relative = Path("windows")/asset.checksum/("%d_%d_%d_%d.tiff" % window.flatten())
        for directory in dict.fromkeys([self.path,self.raw]):
            path=directory/relative
            if self.valid_chip(path):
                return path
            # A larger corridor cropped earlier may cover this request.
            if path.parent.is_dir():
                x,y,w,h=window.flatten()
                for candidate in sorted(path.parent.glob("*.tiff")):
                    if not re.fullmatch(r"\d+_\d+_\d+_\d+",candidate.stem):
                        continue
                    i,j,u,v=map(int,candidate.stem.split("_"))
                    if i<=x and j<=y and i+u>=x+w and j+v>=y+h and self.valid_chip(candidate):
                        return candidate
        return self.raw/relative

    def valid_chip(self,path):
        sha_file=path.with_suffix(".sha256")
        return path.is_file() and sha_file.is_file() and self.checked_digest(path)==sha_file.read_text()

    def has_chip(self, asset, window):
        return self.valid_chip(self.chip_path(asset,window))

    def estimate(self, asset, roi):
        win = self.window(asset, roi)
        if win is None:
            return self.size(asset)
        if self.has_chip(asset, win):
            return 0
        # The exact request size depends on the compressed TIFF blocks and network retries.
        w,s,e,n = asset.bounds
        ratio = (win.width+1024)*(win.height+1024)*asset.resolution**2/((e-w)*(n-s))
        size = self.size(asset)
        if asset.checksum in self.whole:
            return size
        return min(size, round(size*ratio)+MIB)

    def crop(self, asset, win):
        path = self.chip_path(asset, win)
        if self.has_chip(asset, win):
            return path
        if self.offline:
            raise FileNotFoundError(f"离线缺少图幅窗口 {asset.key} {win}")
        # Use a conditional range request tied to the version discovered
        # during planning. Legacy S3 objects require a whole-file checksum.
        if asset.checksum not in self.etags:
            self.size(asset)
        if asset.checksum in self.whole:
            return None
        self.report(f"读取 {Path(asset.key).name}  {win.width} × {win.height} 像素窗口")
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".part")
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="60",
                          GDAL_HTTP_MAX_RETRY="3", GDAL_HTTP_RETRY_DELAY="2",
                          GDAL_HTTP_HEADERS="If-Match: "+self.etags[asset.checksum]):
            with rasterio.open("/vsicurl/"+asset.url) as src:
                asset.validate(src)
                profile = dict(driver="GTiff", width=win.width, height=win.height, count=src.count,
                               dtype=src.dtypes[0], transform=src.window_transform(win),
                               crs=src.crs, nodata=src.nodata, compress="deflate", tiled=True)
                with rasterio.open(tmp, "w", **profile) as dst:
                    dst.colorinterp=src.colorinterp
                    dst.write(src.read(window=win))
                    if src.count==3 and src.nodata is None:
                        dst.write_mask(src.dataset_mask(window=win))
        tmp.replace(path)
        atomic(path.with_suffix(".sha256"), digest_file(path).encode())
        if self.rasters:
            self.rasters.touch(path,created=True)
        return path

    def open(self, asset, stack, roi):
        win = self.window(asset, roi)
        if win is not None:
            from rasterio.windows import Window
            path=self.crop(asset, win)
            if path is None:
                return self.open(asset,stack,roi)
            if self.rasters:
                self.rasters.touch(path)
            win=Window(*map(int,path.stem.split("_")))
            src = stack.enter_context(rasterio.open(path))
            x, y = expected = (asset.bounds[0]+win.col_off*asset.resolution,
                               asset.bounds[3]-win.row_off*asset.resolution)
            if (src.crs.to_epsg()!=2193 or src.shape != (win.height, win.width)
                    or max(abs(v-asset.resolution) for v in src.res)>.001 or
                    abs(x-src.bounds.left)>.2 or abs(y-src.bounds.top)>.2):
                raise ValueError(f"窗口位置无效 {expected} {asset.key}")
            return src
        path = self.cached(asset)
        if path is None:
            if self.offline:
                raise FileNotFoundError(f"离线缺少 {asset.key}")
            path = self.original_path(self.raw,asset)
            download(self.http, asset.url, path, asset.checksum, self.report)
            self.verified[asset.checksum] = path
            if self.rasters:
                self.rasters.touch(path,created=True)
        elif self.rasters:
            self.rasters.touch(path)
        src = stack.enter_context(rasterio.open(path))
        asset.validate(src)
        return src

def child(parent, link):
    # Only follow relative items within the public collection.
    name = link["href"].removeprefix("./")
    if not re.fullmatch(r"[a-zA-Z0-9._/-]+", name) or ".." in name or name.startswith("/"):
        raise ValueError(f"无效目录条目 {name}")
    return parent.rsplit("/", 1)[0]+"/"+name


def geographic_area(geojson):
    if geojson["type"] == "FeatureCollection":
        return union_all([geographic_area(f) for f in geojson["features"]])
    return transform(shape(geojson.get("geometry", geojson)),TO_NZTM.transform,interleaved=False).buffer(0)


class Collection:
    def __init__(self, cache, key, data, kind, gsd):
        self.cache, self.key, self.data, self.kind, self.gsd = cache, key, data, kind, gsd
        self.title = data["title"]
        self.items, self.area = {}, None
        self.assets = {}
        self.bounds = box(*TO_NZTM.transform_bounds(*data["extent"]["spatial"]["bbox"][0]))

    def load(self):
        if self.area is not None:
            return
        capture = self.data.get("assets", {}).get("capture_area")
        if capture:
            self.area = geographic_area(self.cache.metadata(child(self.key, capture), sha(capture)))
        else:
            self.area = self.bounds
        for link in self.data["links"]:
            if link["rel"] != "item":
                continue
            stem = Path(link["href"]).stem
            bounds = sheet_bounds(stem)
            self.items[bounds] = link
        # Large city collections contain tens of thousands of sheets.
        # Index once instead of walking every sheet for each road tile.
        from shapely import STRtree
        self.footprints=list(self.items)
        self.index=STRtree([box(*b) for b in self.footprints])

    def intersecting(self,roi):
        # Preserve STAC order for deterministic precedence on flight seams.
        return (self.footprints[i] for i in sorted(self.index.query(roi)))

    def asset(self, bounds):
        if bounds not in self.assets:
            link = self.items[bounds]
            key = child(self.key, link)
            item = self.cache.metadata(key, sha(link))
            actual = geographic_area(item["geometry"]).bounds
            if len(actual)!=4 or max(abs(a-b) for a,b in zip(actual, bounds)) > max(.3, self.gsd):
                raise ValueError(f"图幅编号与实测地理位置不一致 {key} {actual} != {bounds}")
            image = item["assets"]["visual"]
            names = [p["name"] for p in self.data.get("providers", []) if "licensor" in p["roles"]]
            self.assets[bounds] = Asset(self.kind, child(key, image), sha(image), self.gsd,
                                        bounds, self.title, " / ".join(names) or "LINZ")
        return self.assets[bounds]


def ordered_collections(catalog,kind,areas):
    """Resolve equal-year, equal-resolution choices by actual acquisition end."""
    def tier(row):
        return row[0][:2]
    def end(row):
        layer=catalog.collection(row[2][0])
        return max((period[1] for period in layer.data["extent"]["temporal"]["interval"]
                    if period[1]),default="") if layer else ""
    choices=(row for row in catalog.candidates[kind] if any(row[1].startswith(a) for a in areas))
    for _,batch in groupby(choices,tier):
        group=list(batch)
        if len(group)>1:
            group.sort(key=end,reverse=True)
        yield from group


class Catalog:
    """Lazy STAC index. Prefer recent RGB and paired DEM/DSM from the same flight."""
    def __init__(self, cache, regions):
        self.cache, self.regions = cache, regions
        self.collections = {}
        self.candidates = {"rgb": [], "dem": []}
        for bucket in BUCKETS:
            root = bucket+"/catalog.json"
            links = {child(root, x):x for x in cache.metadata(root)["links"] if x["rel"] == "child"}
            for key, link in links.items():
                m = re.search(r"_(20\d\d)(?:-(20\d\d))?(?:_([0-9.]+)m)?/(rgb|dem_1m)/2193/collection.json$",key)
                if not m:
                    continue
                region = key.split("/")[1]
                kind = m[4][:3]
                # The provider sometimes extends a flight into a new year
                # without changing its directory. Prefer the STAC title.
                dates=re.search(r"\((\d{4})(?:-(\d{4}))?\)",link.get("title",""))
                year=int((dates[2] or dates[1]) if dates else (m[2] or m[1]))
                gsd=float(m[3] or 1)
                if kind=="rgb" and (year < 2010 or gsd > .35):
                    continue
                files = [(key, sha(link))]
                if kind=="dem":
                    twin = key.replace("/dem_1m/", "/dsm_1m/")
                    if twin in links:
                        files.append((twin, sha(links[twin])))
                # A 20–30 cm overview cannot resolve a white stripe. Prefer
                # a paint-capable flight within two years of a rural overview.
                priority=year-(2 if kind=="rgb" and gsd>.125 else 0)
                self.candidates[kind].append(((-priority,gsd,-int(m[1])), region, files))
        for items in self.candidates.values():
            items.sort()
        self.signature = hashlib.sha256(json_bytes(self.candidates)).hexdigest()

    def collection(self, file):
        key, checksum = file
        if key not in self.collections:
            data = self.cache.metadata(key, checksum)
            if data["license"] != "CC-BY-4.0":
                self.cache.report(f"跳过其他许可 {data['title']} {data['license']}")
                self.collections[key] = None
            else:
                kind = key.split("/")[-3][:3]
                self.collections[key] = Collection(self.cache, key, data, kind, float(data["gsd"]))
        return self.collections[key]

    def select(self, roi):
        areas = [p["id"] for p in self.regions if p["bounds"].intersects(roi)]
        result = dict(rgb=[], dem=[], dsm=[])
        for kind in self.candidates:
            missing = pairs = roi
            for _, _, files in ordered_collections(self,kind,areas):
                # Keep searching for same-flight pairs for visibility and
                # building heights even after finding a more recent DEM.
                target=missing.union(pairs) if len(files)>1 else missing
                if target.is_empty:
                    continue
                first = self.collection(files[0])
                if not first or not first.bounds.intersects(target):
                    continue
                first.load()
                if not first.area.intersects(target):
                    continue
                second = None
                covered = first.area.intersection(missing)
                if len(files)>1:
                    second = self.collection(files[1])
                    if second:
                        second.load()
                matched=first.area.intersection(second.area).intersection(pairs) if second else None
                taken,paired = [],[]
                for bounds in first.intersecting(roi):
                    w,s,e,n = bounds
                    a,b,c,d = roi.bounds
                    if w>=c or s>=d or e<=a or n<=b:
                        continue
                    sheet = box(*bounds)
                    use=covered.intersection(sheet).area>=.1
                    pair=second and bounds in second.items and matched.intersection(sheet).area>=.1
                    if not (use or pair):
                        continue
                    result[first.kind].append(first.asset(bounds))
                    if use:
                        taken.append(sheet)
                    if pair:
                        result["dsm"].append(second.asset(bounds))
                        paired.append(sheet)
                if taken:
                    missing = missing.difference(covered.intersection(union_all(taken))).buffer(0)
                    if missing.area < .1:
                        missing = Polygon()
                if paired:
                    pairs=pairs.difference(matched.intersection(union_all(paired))).buffer(0)
                    if pairs.area < .1:
                        pairs=Polygon()
                if missing.is_empty and (kind!="dem" or pairs.is_empty):
                    break
        return result


def registry():
    records = json.loads(Path(__file__).with_name("nz-regions.json").read_text())["prefectures"]
    return [dict(p, bounds=box(*TO_NZTM.transform_bounds(*p["win"]))) for p in records]
