"""Transactional survey tiles, independent of the raw imagery cache."""
import gzip
import hashlib
import json
from pathlib import Path
import sqlite3
import zlib
from pyproj.enums import TransformDirection

from nz_linz import atomic, MIB
from nz_roads import extent, json_bytes
from nz_road_widths import TO_GAME

BLOCK_METRES = 1600
FORMAT = "NZRS1"
PACK_VERSION = "4"


def block_name(key, widths=False):
    a,b,c,d = extent(key)
    x,y = TO_GAME.transform((a+c)/2,(b+d)/2)
    size,prefix=(16000,"nz-width") if widths else (BLOCK_METRES,"nz-survey")
    return f"{prefix}-{1024+int(x//size)}-{1024+int(-y//size)}"


def checksum(data):
    return hashlib.sha256(data).hexdigest()


class TileStore:
    def __init__(self, path):
        path.mkdir(parents=True,exist_ok=True)
        self.db = sqlite3.connect(path/"survey.sqlite")
        self.db.execute("""CREATE TABLE IF NOT EXISTS tiles(
            i INTEGER, j INTEGER, block TEXT, signature TEXT, data BLOB, sha TEXT,
            widths INTEGER, paint INTEGER, cm INTEGER, PRIMARY KEY(i,j))""")
        self.db.execute("CREATE INDEX IF NOT EXISTS by_block ON tiles(block)")
        self.db.execute("""CREATE TABLE IF NOT EXISTS profiles(
            i INTEGER, j INTEGER, block TEXT, data BLOB, sha TEXT, PRIMARY KEY(i,j))""")
        self.db.execute("CREATE INDEX IF NOT EXISTS widths_by_block ON profiles(block)")
        self.db.execute("""CREATE TABLE IF NOT EXISTS streets(
            id INTEGER PRIMARY KEY, signature TEXT, data BLOB, sha TEXT)""")
        self.db.execute("""CREATE TABLE IF NOT EXISTS exported(
            path TEXT PRIMARY KEY, digest TEXT, size INTEGER, mtime INTEGER)""")
        self.db.execute("""CREATE TABLE IF NOT EXISTS housing(
            i INTEGER, j INTEGER, homes INTEGER, eaves INTEGER, drives INTEGER,
            PRIMARY KEY(i,j))""")
        if "height_range" not in {row[1] for row in self.db.execute("PRAGMA table_info(housing)")}:
            self.db.execute("ALTER TABLE housing ADD COLUMN height_range INTEGER DEFAULT 0")
        self.db.execute("""CREATE TABLE IF NOT EXISTS rail(
            id INTEGER PRIMARY KEY, signature TEXT, data BLOB, sha TEXT)""")
        self.db.execute("""CREATE TABLE IF NOT EXISTS current_inputs(
            i INTEGER, j INTEGER, source TEXT, algorithm TEXT, sha TEXT, PRIMARY KEY(i,j))""")
        self.db.execute("""CREATE TABLE IF NOT EXISTS skipped(
            i INTEGER, j INTEGER, source TEXT, algorithm TEXT, PRIMARY KEY(i,j))""")
        # Invalidate the fast path on repair, migration or an external edit.
        self.db.execute("""CREATE TRIGGER IF NOT EXISTS tile_changed AFTER UPDATE ON tiles
            BEGIN DELETE FROM current_inputs WHERE i=NEW.i AND j=NEW.j; END""")

    def known(self,source,algorithm):
        return set(self.db.execute("""SELECT i,j FROM current_inputs c JOIN tiles t USING(i,j)
            WHERE c.source=? AND c.algorithm=? AND c.sha=t.sha""",(source,algorithm)))

    def unavailable(self,source,algorithm):
        return set(self.db.execute("""SELECT i,j FROM skipped
            WHERE source=? AND algorithm=?""",(source,algorithm)))

    def skip(self,key,source,algorithm):
        # Missing coverage is a result. Revisit it for a new OSM extract,
        # a new algorithm or a requested LINZ catalogue refresh. Don't
        # classify a network/decoder failure as unavailable.
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO skipped VALUES(?,?,?,?)",(*key,source,algorithm))

    def remember(self,key,source,algorithm):
        with self.db:
            self.db.execute("DELETE FROM skipped WHERE i=? AND j=?",key)
            self.db.execute("""INSERT OR REPLACE INTO current_inputs
                SELECT i,j,?,?,sha FROM tiles WHERE i=? AND j=?""",(source,algorithm,*key))

    def hit_tracks(self,signature):
        row=self.db.execute("SELECT data,sha FROM rail WHERE id=1 AND signature=?",(signature,)).fetchone()
        return row is not None and checksum(row[0])==row[1]

    def save_tracks(self,signature,data):
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO rail VALUES(1,?,?,?)",(signature,data,checksum(data)))

    def hit_streets(self,signature):
        row=self.db.execute("SELECT data,sha FROM streets WHERE id=1 AND signature=?",(signature,)).fetchone()
        return row is not None and checksum(row[0])==row[1]

    def save_streets(self,signature,data):
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO streets VALUES(1,?,?,?)",(signature,data,checksum(data)))

    def close(self):
        self.db.close()

    def previous(self,key):
        row = self.db.execute("SELECT data,sha FROM tiles WHERE i=? AND j=?",key).fetchone()
        if row and checksum(row[0])==row[1]:
            return json.loads(gzip.decompress(row[0]))

    def keys(self):
        return [tuple(row) for row in self.db.execute("SELECT i,j FROM tiles ORDER BY j DESC,i")]

    def street_tile(self,key):
        if not self.db.execute("SELECT 1 FROM streets").fetchone():
            return None
        pack=self.block("nz-streets")
        w,s,e,n=extent(key)
        def local(rows):
            if not rows:
                return []
            xs,ys=TO_GAME.transform([p[1] for p in rows],[-p[2] for p in rows],
                                    direction=TransformDirection.INVERSE)
            return [p for p,x,y in zip(rows,xs,ys) if w<=x<e and s<=y<n]
        return dict(format=pack["format"],osmSha256=pack["osmSha256"],
                    lamps=local(pack["lamps"]),signals=local(pack["signals"]),signs=local(pack.get("signs",[])))

    def hit(self, key, signature):
        row = self.db.execute("SELECT data,sha FROM tiles WHERE i=? AND j=? AND signature=?",
                              (*key,signature)).fetchone()
        return row is not None and checksum(row[0])==row[1]

    def save(self,key,signature,payload,source=None):
        blob = gzip.compress(json_bytes(payload),compresslevel=5,mtime=0)
        widths = sum(map(len,payload["widths"].values()))
        with self.db:
            self.db.execute("DELETE FROM skipped WHERE i=? AND j=?",key)
            if widths or self.db.execute("SELECT 1 FROM profiles WHERE i=? AND j=?",key).fetchone():
                profiles=json_bytes(payload["widths"])
                self.db.execute("INSERT OR REPLACE INTO profiles VALUES(?,?,?,?,?)",
                                (*key,block_name(key,True),profiles,checksum(profiles)))
            h=payload["stats"].get("houses",{})
            self.db.execute("INSERT OR REPLACE INTO housing VALUES(?,?,?,?,?,?)",
                            (*key,h.get("homes",0),h.get("eave/lidar-fit",0),
                             h.get("drive/osm-driveway",0)+h.get("drive/ortho-driveway",0),
                             h.get("eave/lidar-range",0)))
            self.db.execute("INSERT OR REPLACE INTO tiles VALUES(?,?,?,?,?,?,?,?,?)",
                            (*key,block_name(key),signature,blob,checksum(blob),widths,
                             len(payload["paint"]),payload["stats"]["paint"].get("centimetres",0)))
            if source:
                self.db.execute("INSERT OR REPLACE INTO current_inputs VALUES(?,?,?,?,?)",
                                (*key,source,payload["algorithm"],checksum(blob)))
            # Check before committing so a bad write also rolls back profiles,
            # housing and the input stamp, leaving the previous tile reusable.
            if not self.hit(key,signature):
                raise ValueError(f"{key} 测绘结果写入校验失败")

    def status(self):
        counts = self.db.execute("""SELECT count(*),count(DISTINCT block),sum(widths),sum(paint),
                                         sum(cm),sum(length(data)) FROM tiles""").fetchone()
        counts+=self.db.execute("SELECT sum(homes),sum(eaves),sum(drives),sum(height_range) FROM housing").fetchone()
        keys=["tiles","blocks","widths","paint","centimetres","bytes","homes","lidarEaves","driveways","lidarRanges"]
        status=dict(zip(keys,[n or 0 for n in counts]))
        status["skipped"]=self.db.execute("SELECT count(*) FROM skipped").fetchone()[0]
        status["streets"]=self.block("nz-streets")["stats"] if self.db.execute(
            "SELECT 1 FROM streets").fetchone() else None
        return status

    def block(self,name):
        widths,paint,credits,tiles = {},[],set(),[]
        houses,other,walks,trees,clear,bridges={},[],[],[],[],{}
        cover=[]
        if name=="nz-streets":
            row=self.db.execute("SELECT data,sha FROM streets WHERE id=1").fetchone()
            if not row or checksum(row[0])!=row[1]:
                raise ValueError("街道设施数据缺失或校验失败，请运行 streets")
            return json.loads(row[0])
        if name=="nz-rail":
            data,sha=self.db.execute("SELECT data,sha FROM rail WHERE id=1").fetchone()
            if checksum(data)!=sha:
                raise ValueError("轨道数据校验失败，请重建")
            return json.loads(data)
        if name.startswith("nz-width-"):
            for i,j,data,sha in self.db.execute("SELECT i,j,data,sha FROM profiles WHERE block=? ORDER BY i,j",(name,)):
                if checksum(data)!=sha:
                    raise ValueError(f"道路宽度 {i}/{j} 的派生数据校验失败")
                for way,points in json.loads(data).items():
                    widths.setdefault(way,[]).extend(points)
            return dict(format=FORMAT,block=name,widths=widths)
        rows = self.db.execute("SELECT i,j,data,sha FROM tiles WHERE block=? ORDER BY i,j",(name,))
        for i,j,blob,sha in rows:
            if checksum(blob)!=sha:
                raise ValueError(f"图块 {i}/{j} 的派生数据校验失败，请重新生成该范围")
            row=json.loads(gzip.decompress(blob))
            tiles.append([i,j])
            credits.update(tuple(s) for s in row["credits"])
            paint.extend(row["paint"])
            clear.extend(row.get("clear",[]))
            bridges.update(row.get("railBridges",{}))
            for h in row.get("houses",[]):
                if h["id"] in houses:
                    raise ValueError(f"跨图块重复建筑 {h['id']}，请同步更新相邻图块")
                # The audit trail stays in SQLite. Avoid shipping hundreds
                # of source strings and uncertain labels per visible tile.
                houses[h["id"]]={k:v for k,v in h.items() if k not in ("evidence","tags") and v is not None}
            other.extend(row.get("other",[]))
            walks.extend(row.get("walks",[]))
            trees.extend(row.get("trees",[]))
            cover.extend(row.get("cover",[]))
        return dict(format=FORMAT,block=name,tiles=tiles,paint=paint,clear=clear,railBridges=bridges,
                    houses=list(houses.values()),other=other,walks=walks,trees=trees,cover=cover,
                    credits=sorted(credits),osm="© OpenStreetMap contributors, ODbL")

    def pack(self,folder,report=print,verify=False,streets_only=False):
        names=[r[0] for r in self.db.execute("SELECT block FROM tiles UNION SELECT block FROM profiles ORDER BY block")]
        if self.db.execute("SELECT 1 FROM rail").fetchone():
            names.append("nz-rail")
        if self.db.execute("SELECT 1 FROM streets").fetchone():
            names.append("nz-streets")
        elif verify or streets_only:
            raise ValueError("缺少街道设施成果，请先运行 streets 或 build")
        if streets_only:
            names=["nz-streets"]
        receipt=folder/"nz-source.json"
        if receipt.is_file():
            osm=json.loads(receipt.read_bytes())["osm"]["sha256"]
            for layer in ("nz-streets","nz-rail"):
                if layer in names and self.block(layer).get("osmSha256")!=osm:
                    raise ValueError(f"{layer} 与基础路网的 OSM 版本不同，请运行 update 同步")
        if not streets_only:
            # A 16 km width profile can contain many different survey blocks.
            # Check for lost tiles before writing anything, even on a fresh DB.
            cached=set(self.keys())
            targets=set(names)
            for path in folder.glob("nz-survey-*.gz"):
                try:
                    keys={tuple(k) for k in json.loads(gzip.decompress(path.read_bytes()))["tiles"]}
                except (OSError,EOFError,zlib.error,ValueError,KeyError):
                    if not verify and path.stem in targets:
                        continue  # Recreate a damaged output from the tile cache.
                    raise ValueError(f"已安装测区损坏 {path}") from None
                if not keys<=cached and (verify or path.stem in targets or
                                         any(block_name(k,True) in targets for k in keys-cached)):
                    raise ValueError(f"缓存缺少已安装测区 {path} 的图块，先运行 update 或 build --installed {folder}")
        changed,total=0,0
        for name in names:
            path=folder/(name+".gz")
            table="profiles" if name.startswith("nz-width-") else "tiles"
            files=self.db.execute("SELECT sha FROM streets") if name=="nz-streets" else (
                self.db.execute("SELECT sha FROM rail") if name=="nz-rail" else self.db.execute(
                f"SELECT sha FROM {table} WHERE block=? ORDER BY i,j",(name,)))
            digest=checksum((FORMAT+PACK_VERSION+"".join(r[0] for r in files)).encode())
            dest=str(path.resolve())
            if not verify and path.exists():
                info=path.stat()
                old=self.db.execute("SELECT digest,size,mtime FROM exported WHERE path=?",(dest,)).fetchone()
                if old==(digest,info.st_size,info.st_mtime_ns):
                    total+=info.st_size
                    continue
            content=json_bytes(self.block(name))
            same=False
            if path.exists():
                try:
                    same=gzip.decompress(path.read_bytes())==content
                except (OSError, EOFError, zlib.error):
                    pass
            if not same:
                if verify:
                    raise ValueError(f"地图包与图块不一致 {path}")
                data=gzip.compress(content,compresslevel=9,mtime=0)
                if len(data)>25*MIB:
                    raise ValueError(f"单包超过 25 MiB {path}")
                atomic(path,data)
                changed+=1
                report(f"写入 {path}  {len(data)/1024:.1f} KiB")
            info=path.stat()
            with self.db:
                self.db.execute("INSERT OR REPLACE INTO exported VALUES(?,?,?,?)",
                                (dest,digest,info.st_size,info.st_mtime_ns))
            total+=info.st_size
        report(f"{'校验' if verify else '打包'} {len(names)} 包，更新 {changed} 包，共 {total/1024:.1f} KiB")
        return changed
