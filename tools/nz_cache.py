"""Bounded cache for reproducible public raster inputs only.

Only files successfully acquired by this builder are managed. Neither a
developer-supplied file nor a derived tile, index, manifest or game pack can
be a pruning candidate. New survey rasters normally live for one tile.
"""
from contextlib import closing, contextmanager
from copy import copy
import json
from pathlib import Path
import shutil
import sqlite3
import tempfile
import time

MIB=1024*1024
PBF="new-zealand-latest.osm.pbf"


def fingerprint(path):
    if not path.is_file():
        return None
    stat=path.stat()
    return [str(path.resolve()),stat.st_size,stat.st_mtime_ns]


def local_pbf(root):
    for path in (root/"osm"/PBF,root/PBF,root.parent/"wellington"/PBF):
        if path.is_file():
            return path
    return None


def owned_pbf(root,path):
    """Don't overwrite or remove a manually supplied or replaced extract."""
    if path not in (root/PBF,root/"osm"/PBF) or path.is_symlink() or path.parent.is_symlink():
        return False
    marker=root/"downloaded-osm.json"
    try:
        return (marker.is_file() and not marker.is_symlink() and path.is_file()
                and json.loads(marker.read_bytes())==fingerprint(path))
    except (OSError,ValueError):
        return False


def managed_pbf(root):
    """A PBF is disposable only if we own it and its full index is in place."""
    path=local_pbf(root)
    index=root/"ways.sqlite"
    if not owned_pbf(root,path) or not index.is_file():
        return False
    try:
        stamp=fingerprint(path)
        with closing(sqlite3.connect(index)) as db:
            record=db.execute("SELECT key FROM source").fetchone()
        return bool(record and json.loads(record[0])[1:]==stamp)
    except (OSError,ValueError,sqlite3.DatabaseError):
        return False


def prune_pbf(root,apply,report):
    if not managed_pbf(root):
        report("没有可清理的自动下载 OSM 原包，保留外部资料和未建索引的文件")
        return
    path=local_pbf(root)
    size=path.stat().st_size
    if apply:
        path.unlink()
        (root/"downloaded-osm.json").unlink()
    report(f"{'已清理' if apply else '预览，可清理'} OSM 原包 {size/MIB:.1f} MiB，保留路网索引")


class RasterCache:
    def __init__(self, root, budget=None):
        self.root=root.resolve()
        self.root.mkdir(parents=True,exist_ok=True)
        self.budget=budget
        self.db=sqlite3.connect(self.root/"rasters.sqlite")
        self.db.execute("""CREATE TABLE IF NOT EXISTS files(
          path TEXT PRIMARY KEY,size INTEGER,mtime INTEGER,used INTEGER)""")
        self.pending=False

    def close(self):
        self.db.commit()
        self.db.close()

    def reconcile(self):
        # Users can also move/delete originals in Finder. Never count a
        # replacement against the budget, even if we are below the limit.
        stale=[]
        for name,n,mtime in self.db.execute("SELECT path,size,mtime FROM files"):
            path=self.root/name
            if (self.relative(path)!=name or not path.is_file() or
                    (path.stat().st_size,path.stat().st_mtime_ns)!=(n,mtime)):
                stale.append((name,))
        with self.db:
            self.db.executemany("DELETE FROM files WHERE path=?",stale)

    def relative(self,path):
        absolute=path.absolute()
        if not absolute.is_relative_to(self.root) or path.is_symlink():
            return None
        name=absolute.relative_to(self.root)
        if (len(name.parts)<3 or name.parts[0] not in ("nz-elevation","nz-imagery","windows")
                or name.suffix!=".tiff" or ".." in name.parts or absolute.resolve()!=absolute):
            return None
        return name.as_posix()

    def touch(self,path,created=False):
        name=self.relative(path)
        if name is None:
            return
        if created:
            st=path.stat()
            self.db.execute("INSERT OR REPLACE INTO files VALUES(?,?,?,?)",
                            (name,st.st_size,st.st_mtime_ns,time.time_ns()))
        else:
            self.db.execute("UPDATE files SET used=? WHERE path=?",(time.time_ns(),name))
        self.pending=True

    def status(self):
        n,size=self.db.execute("SELECT count(*),sum(size) FROM files").fetchone()
        return {"files":n,"bytes":size or 0}

    def storage(self):
        # Only status walks the input directories. No such scan on a cache hit.
        root=self.root
        def size(path):
            return path.stat().st_size if path.is_file() else 0
        raw=local_pbf(root)
        managed={name:(n,mtime) for name,n,mtime in self.db.execute("SELECT path,size,mtime FROM files")}
        other=metadata=partial=0
        for folder in ("nz-imagery","nz-elevation","windows"):
            for path in (root/folder).rglob("*"):
                if not path.is_file() or path.is_symlink():
                    continue
                st=path.stat()
                if path.suffix==".tiff":
                    if managed.get(path.relative_to(root).as_posix())!=(st.st_size,st.st_mtime_ns):
                        other+=st.st_size
                elif path.suffix in (".part",".tmp"):
                    partial+=st.st_size
                else:
                    metadata+=st.st_size
        return dict(osmSource=str(raw) if raw else None,osmBytes=size(raw) if raw else 0,
                    osmPrunable=managed_pbf(root),roadIndexBytes=size(root/"ways.sqlite"),
                    surveyDatabaseBytes=size(root/"survey.sqlite"),unmanagedRasterBytes=other,
                    metadataBytes=metadata,partialBytes=partial+size(root/(PBF+".part"))+size(root/"osm"/(PBF+".part")),
                    freeBytes=shutil.disk_usage(root).free)

    def trim(self,limit=None,apply=False,report=print):
        """LRU with replacement detection and symlink protection."""
        self.db.commit()
        self.pending=False
        if limit is None:
            limit=self.budget
        total=self.status()["bytes"]
        if limit is None or total<=limit:
            return 0
        count=freed=0
        for name,size,mtime in self.db.execute("SELECT path,size,mtime FROM files ORDER BY used,path").fetchall():
            if total-freed<=limit:
                break
            path=self.root/name
            if (self.relative(path)!=name or not path.is_file()
                    or (path.stat().st_size,path.stat().st_mtime_ns)!=(size,mtime)):
                if apply:
                    self.db.execute("DELETE FROM files WHERE path=?",(name,))
                total-=size
                continue
            if apply:
                path.unlink()
                sidecar=path.with_suffix(".sha256")
                if name.startswith("windows/") and sidecar.is_file() and not sidecar.is_symlink():
                    sidecar.unlink()
                self.db.execute("DELETE FROM files WHERE path=?",(name,))
            count+=1
            freed+=size
        self.db.commit()
        if count:
            report(f"{'已清理' if apply else '预览，可清理'} {count} 个原始栅格，{freed/MIB:.1f} MiB，保留测绘结果和地图包")
        return freed

    def finish_tile(self,report):
        if self.pending:
            self.trim(apply=True,report=report)


@contextmanager
def tile_workspace(cache,keep,report):
    """Borrow existing rasters read-only. Only this tile owns its scratch files."""
    if keep:
        try:
            yield cache
        finally:
            cache.rasters.finish_tile(report)
        return
    # Share HTTP, source metadata and original lookup paths, but don't leak
    # verified paths or digest entries for files that disappear on exit.
    tile=copy(cache)
    tile.verified=cache.verified.copy()
    tile.checked=cache.checked.copy()
    with workspace(cache.path,True,None) as files:
        tile.raw=files.root
        tile.rasters=files
        yield tile
        usage=files.status()
    report(f"  已清理本块临时栅格 {usage['files']} 个，{usage['bytes']/MIB:.1f} MiB")


@contextmanager
def workspace(root,temporary,budget):
    """A temporary run reads the persistent cache but writes new rasters to scratch."""
    if temporary:
        with tempfile.TemporaryDirectory(prefix="raw-",dir=root) as directory:
            cache=RasterCache(Path(directory),budget)
            try:
                yield cache
            finally:
                cache.close()
    else:
        cache=RasterCache(root,budget)
        try:
            yield cache
        finally:
            cache.close()
