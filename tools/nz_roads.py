"""Disk-backed, metric OSM index shared by all New Zealand survey tiles."""
from dataclasses import dataclass
import hashlib
import json
import math
from pathlib import Path
import sqlite3

import numpy as np
import osmium
import shapely
from shapely import LineString, box, from_wkb
from nz_road_widths import TO_NZTM, candidate
from nz_cache import PBF, fingerprint, local_pbf

# NZTopo 1:1000 sheet divisions, independent of the GSD of any input imagery.
ORIGIN = (1732000, 5442000)
TILE = (480, 720)
HALO = 56  # 40 m of neighbouring width observations, 15 m for nearby ways
LANES = {"motorway": 4, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2,
         "unclassified": 2, "residential": 2, "living_street": 1, "service": 1}
TAGS = {"highway", "railway", "layer", "maxspeed", "lanes", "width", "width:carriageway",
        "surface", "bridge", "tunnel", "covered", "oneway", "junction", "sidewalk", "kerb",
        "area", "access", "gauge", "service", "location", "motor_vehicle", "vehicle", "motorcar",
        "sidewalk:left", "sidewalk:right", "sidewalk:both", "sidewalk:left:width", "sidewalk:right:width"}
INDEX_VERSION = 4


def cell(x, y):
    return tuple(math.floor((v-o)/s) for v, o, s in zip((x, y), ORIGIN, TILE))


def extent(key):
    x, y = [v*s+o for v, o, s in zip(key, ORIGIN, TILE)]
    return x, y, x+TILE[0], y+TILE[1]


def cells(bounds):
    a, b = cell(*bounds[:2])
    c, d = cell(max(bounds[0],bounds[2]-1e-6), max(bounds[1],bounds[3]-1e-6))
    for j in range(d, b-1, -1):
        for i in range(a, c+1):
            yield i, j


def json_bytes(value):
    return json.dumps(value, separators=(",", ":"), sort_keys=True, allow_nan=False).encode()


def digest_file(path, algorithm="sha256"):
    with open(path, "rb") as f:
        return hashlib.file_digest(f, algorithm).hexdigest()


def number(value, default):
    try:
        n = float(value.strip().removesuffix("m"))
        if math.isfinite(n):
            return n
    except (ValueError, AttributeError):
        pass
    return default


@dataclass
class Way:
    id: int
    line: LineString
    tags: dict

    @property
    def kind(self):
        return self.tags.get("highway", "").removesuffix("_link")

    @property
    def structure(self):
        tags = self.tags
        if tags.get("tunnel") not in (None, "no", "0") or tags.get("location") == "underground":
            return -1
        if tags.get("bridge") not in (None, "no", "0"):
            return 1
        return int(np.sign(number(tags.get("layer"), 0)))

    @property
    def accessible(self):
        # More specific OSM access tags take precedence over general restrictions.
        mode=next((self.tags[k] for k in ("motorcar","motor_vehicle","vehicle","access")
                   if self.tags.get(k)),None)
        return mode not in ("no","private","agricultural","forestry","emergency","customers")

    @property
    def ground(self):
        return not self.structure and self.exposed

    @property
    def layer(self):
        return number(self.tags.get("layer"), self.structure)

    @property
    def exposed(self):
        return (self.kind in LANES and self.structure>=0 and not self.tags.get("railway") and
                self.tags.get("covered") in (None, "no") and
                self.tags.get("area") != "yes" and
                self.accessible and
                self.tags.get("surface") not in ("unpaved", "gravel", "dirt", "ground", "grass", "sand"))

    @property
    def width(self):
        t = self.tags
        default = 1 if t.get("highway", "").endswith("_link") else LANES.get(self.kind, 1)
        lanes = number(t.get("lanes"), default)
        nominal = lanes*(3.55 if self.kind in ("motorway", "trunk") else 3.25)+.35
        return min(50, max(2.8, number(t.get("width:carriageway") or t.get("width"), nominal)))


def nearby_roads(db, key):
    """Include lines crossing the tile even when both endpoints are outside."""
    x0, y0, x1, y1 = extent(key)
    area = box(x0-HALO, y0-HALO, x1+HALO, y1+HALO)
    west, south, east, north = area.bounds
    result, signature = [], hashlib.sha256()
    for osm_id, geom, tags in db.execute(
            """SELECT w.id, w.geom, w.tags FROM bounds b JOIN ways w USING(id)
               WHERE b.east>=? AND b.west<=? AND b.north>=? AND b.south<=? ORDER BY w.id""",
            (west, east, south, north)):
        line = from_wkb(geom)
        if line.intersects(area):
            result.append(Way(osm_id, line, json.loads(tags)))
            signature.update(osm_id.to_bytes(8, "little"))
            signature.update(geom)
            signature.update(tags)
    return result, signature.hexdigest()


BUILDING_KEYS = {"building","building:use","building:levels","building:material","building:colour",
                 "height","min_height","levels","roof:shape","roof:material","roof:colour",
                 "roof:height","roof:orientation","roof:direction","roof:angle","roof:levels",
                 "amenity","shop","office","tourism","historic","man_made","industrial","railway",
                 "landuse","craft","leisure","building:part","location"}
LAND = {"residential","industrial","commercial","retail","railway","education","farmyard","cemetery"}


@dataclass
class Building:
    id: str
    geom: object
    tags: dict


def index_areas(db, batch):
    if not batch:
        return
    ids, wkbs, tags = zip(*batch)
    geoms = shapely.transform(shapely.from_wkb(wkbs), TO_NZTM.transform, interleaved=False)
    valid = (shapely.area(geoms)>=12)&shapely.is_valid(geoms)
    records, bounds = [], []
    for i,coords,encoded,ok,blob in zip(ids,shapely.bounds(geoms),tags,valid,shapely.to_wkb(geoms)):
        if not ok:
            continue
        w,s,e,n = coords
        records.append((i,blob,encoded))
        bounds.append((i,w,e,s,n))
    db.executemany("INSERT INTO areas VALUES(?,?,?)",records)
    db.executemany("INSERT INTO footprints VALUES(?,?,?,?,?)",bounds)
    batch.clear()


def nearby_buildings(db,key):
    west,south,east,north = extent(key)
    area=box(west-HALO,south-HALO,east+HALO,north+HALO)
    west,south,east,north=area.bounds
    result,land,signature=[],[],hashlib.sha256()
    for osm_id,geom,tags in db.execute(
            """SELECT a.id,a.geom,a.tags FROM footprints f JOIN areas a USING(id)
               WHERE f.east>=? AND f.west<=? AND f.north>=? AND f.south<=? ORDER BY a.id""",
            (west,east,south,north)):
        geometry=from_wkb(geom)
        if not geometry.intersects(area):
            continue
        signature.update(osm_id.to_bytes(8,"little"))
        signature.update(geom)
        signature.update(tags)
        data=json.loads(tags)
        if "building" not in data:
            land.append((geometry,data["landuse"]))
            continue
        for k,poly in enumerate(geometry.geoms):
            if poly.area>=12 and poly.intersects(area):
                result.append(Building(f"{'r' if osm_id%2 else 'w'}{osm_id//2}.{k}",poly,data))
    return result,land,signature.hexdigest()


def road_index(cache,source=None,report=print):
    """Reuse a complete index even after a disposable PBF has gone away.
    Explicit source changes (including an updated local file) still win."""
    path=cache.path/"ways.sqlite"
    if not source and not cache.refresh and path.is_file():
        db=sqlite3.connect(path)
        try:
            version,original,size,mtime=json.loads(db.execute("SELECT key FROM source").fetchone()[0])
            local=local_pbf(cache.path)
            if version==INDEX_VERSION:
                if Path(original).name==PBF and (not local or fingerprint(local)==[original,size,mtime]):
                    return db
                # A temporary refresh may have used a newer extract than
                # the borrowed one on disk. Prefer the resulting index until
                # that borrowed file actually changes.
                if db.execute("SELECT 1 FROM sqlite_master WHERE name='disposable'").fetchone():
                    previous=db.execute("SELECT stamp FROM disposable").fetchone()
                    if previous and json.loads(previous[0])==(fingerprint(local) if local else None):
                        return db
        except (ValueError,TypeError,sqlite3.DatabaseError):
            pass
        db.close()
    path=cache.pbf(source)
    db=index_roads(path,cache.path,report)
    if not source and (path.parent==cache.raw or path.parent==cache.path/"osm"):
        # Remember the older borrowed input that will become visible after
        # deleting a temporary / auto-downloaded extract. Reuse the index
        # until that external input changes.
        local=next((p for p in (cache.path/"osm"/PBF,cache.path/PBF,cache.path.parent/"wellington"/PBF)
                    if p.is_file() and p.resolve()!=path.resolve()),None)
        with db:
            db.execute("CREATE TABLE IF NOT EXISTS disposable(stamp BLOB)")
            db.execute("DELETE FROM disposable")
            db.execute("INSERT INTO disposable VALUES(?)",(json_bytes(fingerprint(local) if local else None),))
    return db


def index_roads(source, cache, report=print):
    """One PBF pass. A changed PBF invalidates the index, not unchanged tile results."""
    cache.mkdir(parents=True, exist_ok=True)
    path = cache/"ways.sqlite"
    stat = source.stat()
    key = json_bytes([INDEX_VERSION, str(source.resolve()), stat.st_size, stat.st_mtime_ns])
    if path.exists():
        db = sqlite3.connect(path)
        try:
            if db.execute("SELECT key FROM source").fetchone() == (key,):
                return db
        except sqlite3.DatabaseError:
            report("索引无效，将从 OSM 重新建立")
        db.close()
    tmp = path.with_suffix(".building")
    tmp.unlink(missing_ok=True)
    db = sqlite3.connect(tmp)
    try:
        db.executescript("""
          PRAGMA journal_mode=OFF;
          PRAGMA synchronous=OFF;
          CREATE TABLE source(key BLOB, sha256 TEXT);
          CREATE TABLE ways(id INTEGER PRIMARY KEY,geom BLOB,tags BLOB,eligible INTEGER,rail INTEGER);
          CREATE TABLE areas(id INTEGER PRIMARY KEY,geom BLOB,tags BLOB);
          CREATE VIRTUAL TABLE footprints USING rtree(id,west,east,south,north);
          CREATE VIRTUAL TABLE bounds USING rtree(id,west,east,south,north);
        """)
        db.execute("INSERT INTO source VALUES(?,?)", (key, digest_file(source)))
        reader = (osmium.FileProcessor(str(source)).with_locations()
                  .with_areas(osmium.filter.KeyFilter("building","landuse"))
                  .with_filter(osmium.filter.KeyFilter("highway","railway","building","landuse")))
        factory, batch, area_count = osmium.geom.WKBFactory(), [], 0
        count = 0
        report("首次建立路网空间索引，正在读取 OSM…")
        for raw in reader:
            if raw.is_area():
                if raw.tags.get("building") in (None,"no","roof","bridge"):
                    if raw.tags.get("landuse") not in LAND:
                        continue
                    tags={"landuse":raw.tags.get("landuse")}
                else:
                    tags={t.k:t.v for t in raw.tags if t.k in BUILDING_KEYS}
                try:
                    geom=bytes.fromhex(factory.create_multipolygon(raw))
                except RuntimeError:
                    continue
                batch.append((raw.id,geom,json_bytes(tags)))
                area_count+=1
                if len(batch)>=2000:
                    index_areas(db,batch)
                if area_count%250000==0:
                    report(f"已索引 {area_count:,} 个建筑及用地轮廓")
                continue
            if not raw.is_way() or len(raw.nodes) < 2:
                continue
            rail = raw.tags.get("railway") in ("rail", "narrow_gauge", "light_rail", "tram")
            kind = raw.tags.get("highway", "").removesuffix("_link")
            if not rail and kind not in LANES and kind not in ("track", "cycleway", "path", "footway"):
                continue
            if not all(n.location.valid() for n in raw.nodes):
                continue
            xy = np.array([(n.lon, n.lat) for n in raw.nodes])
            line = LineString(np.column_stack(TO_NZTM.transform(*xy.T)))
            if line.length < .1 or not np.isfinite(line.length):
                continue
            tags = {tag.k:tag.v for tag in raw.tags if tag.k in TAGS}
            way = Way(raw.id, line, tags)
            # Roads with explicit widths can still supply painted lines.
            # A public living street or unpaved country road can still have
            # houses even when unsuitable for automatic paint/width inference.
            eligible = (kind in LANES and way.structure>=0 and way.accessible and not rail
                        and tags.get("area")!="yes" and tags.get("covered") in (None,"no")
                        and tags.get("service") not in ("driveway","parking_aisle","drive-through","emergency_access"))
            db.execute("INSERT INTO ways VALUES(?,?,?,?,?)",
                       (way.id, line.wkb, json_bytes(tags), eligible, rail))
            w, s, e, n = line.bounds
            db.execute("INSERT INTO bounds VALUES(?,?,?,?,?)", (way.id, w, e, s, n))
            count += 1
            if count % 100000 == 0:
                report(f"已索引 {count:,} 条道路、邻路和轨道")
        index_areas(db,batch)
        if not count:
            raise ValueError(f"源文件没有可用道路或轨道 {source}")
        db.commit()
        report(f"空间索引完成，共 {count:,} 条线、{area_count:,} 个轮廓")
    finally:
        db.close()
    tmp.replace(path)
    return sqlite3.connect(path)


def width_exclusion(w):
    if not w.exposed:
        return "not_exposed"
    if w.tags.get("width") or w.tags.get("width:carriageway"):
        return "mapped_width"
    if w.tags.get("junction"):
        return "junction"
    if w.line.length<56:
        return "short_way"
    if not candidate(w.tags):
        if w.kind in ("service","living_street") or w.tags["highway"].endswith("_link"):
            return "access_or_link"
        if w.width>17:
            return "wide_road"


def width_candidates(ways):
    return [w.line for w in ways], {i:w.id for i,w in enumerate(ways) if not width_exclusion(w)}
