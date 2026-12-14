#!/usr/bin/env python3
"""NZ Map Builder — batch conversion of public OSM and LINZ data for the NZ racing world."""
import argparse
from contextlib import ExitStack, closing
import fcntl
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import time

import numpy as np
import shapely
from shapely import Point, Polygon, box, from_wkb, union_all
from pyproj.enums import TransformDirection

from nz_linz import Cache, Catalog, MIB, registry
from nz_markings import clear_corridors, detect
from nz_roads import (HALO, ORIGIN, TILE, TO_NZTM, cell, extent, road_index, json_bytes, nearby_roads, nearby_buildings,
                      width_candidates)
from nz_road_widths import TO_GAME, measure
from nz_survey_store import TileStore, checksum
from nz_samples import WindowRaster, Samples
from nz_houses import survey
from nz_frontage import sidewalks
from nz_cache import RasterCache, workspace, prune_pbf
from nz_gardens import street_trees, ground_cover
from nz_rail import bridge_profiles, ensure_tracks
from nz_streets import ensure_streets, ALGORITHM as STREET_ALGORITHM
from nz_release import release

VERSION = "1.3"
# Include the actual measurement code in the cache key in both source and frozen builds.
MEASUREMENT = ("nz_road_widths.py","nz_roads.py","nz_markings.py","nz_linz.py","nz_samples.py",
               "nz_frontage.py","nz_houses.py","nz_gardens.py","nz_rail.py","nz_map.py")
def algorithm():
    chunks=[b"nz-survey-v1"]
    for filename in MEASUREMENT:
        data=Path(__file__).with_name(filename).read_bytes()
        # Help text, cache size and UI changes alone don't invalidate cities.
        if filename=="nz_map.py":
            data=data[data.index(b"\ndef plan_tile("):data.index(b"\ndef convert_tiles(")]
        chunks.append(data)
    return checksum(b"\0".join(chunks))


ALGORITHM=algorithm()


def report(text):
    print(text,flush=True)


def selftest():
    """Exercise native dependencies, even on a machine without an input cache."""
    import rasterio
    import sqlite3
    from rasterio.io import MemoryFile
    from rasterio.transform import from_origin
    xy=TO_NZTM.transform(173,-41)
    if abs(xy[0]-1600000)>.01 or not 5460000<xy[1]<5462000:
        raise ValueError("NZTM2000 转换异常")
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("CREATE VIRTUAL TABLE bounds USING rtree(id,w,e,s,n)")
    for codec,dtype,channels in [("WEBP","uint8",3),("DEFLATE","float32",1)]:
        pixels=np.full((channels,64,64),129,dtype=dtype)
        with MemoryFile() as mem:
            with mem.open(driver="GTiff",width=64,height=64,count=channels,dtype=dtype,tiled=True,
                          compress=codec,transform=from_origin(*xy,1,1),crs="EPSG:2193") as dst:
                dst.write(pixels)
            with mem.open() as src:
                if (src.crs.to_epsg()!=2193 or src.compression.value.upper()!=codec or
                        not np.allclose(src.read(),pixels,atol=3)):
                    raise ValueError(f"{codec} GeoTIFF 读写校验失败")
    report(f"通过 · NZTM2000 · SQLite RTree · WebP 与 DEFLATE GeoTIFF · GDAL {rasterio.__gdal_version__}")


def region_outline(region):
    base = Path(__file__).parent
    index = base/"nz.js" if getattr(sys,"frozen",False) else base.parent/"src/data/nz.js"
    regions = json.loads(re.search(r"const NZ_INDEX=(.*);",index.read_text(encoding="utf-8"))[1])
    record = next(p for p in regions if p["id"]==region)
    def reproject(x,z):
        return TO_GAME.transform(x,-np.asarray(z),direction=TransformDirection.INVERSE)
    shapes = [Polygon(zip(ring[::2],ring[1::2])).buffer(0) for ring in record["outline"]]
    return shapely.transform(union_all(shapes),reproject,interleaved=False).buffer(100)


def selection(opts,regions):
    if opts.around:
        lat,lon=opts.around
        if not (-48<=lat<=-33 and 165<=lon<=180):
            raise ValueError("--around 请按纬度、经度输入新西兰坐标")
        x,y=TO_NZTM.transform(lon,lat)
        if opts.radius==0:
            return box(*extent(cell(x,y))), (x,y)
        return Point(x,y).buffer(opts.radius), (x,y)
    if opts.bounds:
        w,s,e,n=opts.bounds
        if not (w<e and s<n):
            raise ValueError("--bounds 顺序为 NZTM 西、南、东、北")
        return box(w,s,e,n), ((w+e)/2,(s+n)/2)
    if opts.region:
        record=next(p for p in regions if p["id"]==opts.region)
        return region_outline(opts.region),TO_NZTM.transform(*record["origin"])
    return union_all([p["bounds"] for p in regions]),None


def select_tiles(db,area,center):
    """Vectorised NZTM road-to-tile intersections. Cache large regions in
    the PBF index so a resumed national run doesn't scan the country again."""
    w,s,e,n=area.bounds
    large=(e-w)*(n-s)>1e8
    token=checksum(json_bytes([HALO,ORIGIN,TILE])+area.wkb)
    if large:
        db.execute("CREATE TABLE IF NOT EXISTS selections(id TEXT PRIMARY KEY,data BLOB)")
        saved=db.execute("SELECT data FROM selections WHERE id=?",(token,)).fetchone()
        if saved:
            return [tuple(k) for k in json.loads(saved[0])]
    cursor=db.execute("""SELECT geom FROM bounds JOIN ways USING(id)
            WHERE east>=? AND west<=? AND north>=? AND south<=? AND eligible=1""",
            (w-HALO,e+HALO,s-HALO,n+HALO))
    tiles=set()
    while rows:=cursor.fetchmany(4096):
        lines=from_wkb([row[0] for row in rows])
        bounds=shapely.bounds(lines)
        lo=np.floor((np.maximum(bounds[:,:2]-HALO,[w,s])-ORIGIN)/TILE).astype(int)
        hi=np.floor((np.minimum(bounds[:,2:]+HALO,[e,n])-ORIGIN)/TILE).astype(int)
        nx,ny=(hi-lo+1).clip(min=0).T
        count=nx*ny
        owner=np.repeat(np.arange(len(rows)),count)
        index=np.arange(count.sum())-(np.cumsum(count)-count)[owner]
        keys=lo[owner]+np.column_stack([index%nx[owner],index//nx[owner]])
        a=keys*TILE+ORIGIN
        valid=shapely.dwithin(lines[owner],shapely.box(*a.T,*(a+TILE).T),HALO)
        tiles.update(map(tuple,keys[valid].tolist()))
    # Ignore a shared boundary with zero area, including --around without a radius.
    shapely.prepare(area)
    accepted=[]
    tiles=list(tiles)
    for i in range(0,len(tiles),8192):
        batch=tiles[i:i+8192]
        a=np.asarray(batch)*TILE+ORIGIN
        shapes=shapely.box(*a.T,*(a+TILE).T)
        inside=shapely.covers(area,shapes)
        edge=~inside & shapely.intersects(area,shapes)
        if edge.any():
            inside[edge]=shapely.area(shapely.intersection(area,shapes[edge]))>.001
        accepted.extend(k for k,keep in zip(batch,inside) if keep)
    def order(k):
        if not center:
            return -k[1],k[0]
        a,b,c,d=extent(k)
        return ((a+c)/2-center[0])**2+((b+d)/2-center[1])**2,k
    accepted.sort(key=order)
    if large:
        with db:
            db.execute("INSERT OR REPLACE INTO selections VALUES(?,?)",(token,json_bytes(accepted)))
    return accepted


def plan_tile(key,ways,road_hash,catalog):
    bounds=extent(key)
    core=box(*bounds)
    lines,eligible=width_candidates(ways)
    # Allow neighbouring readings to support a width near an edge, without
    # pulling eight neighbouring aerial sheets for every urban junction.
    roi=core.buffer(22)
    if eligible:
        corridor=union_all([lines[i] for i in eligible]).buffer(9)
        roi=roi.union(corridor.intersection(core.buffer(HALO)))
    assets=catalog.select(roi)
    sources=[(a.key,a.checksum) for layer in assets.values() for a in layer]
    sig=checksum(json_bytes([ALGORITHM,key,road_hash,sources]))
    return sig,roi,assets,(lines,eligible)


def convert(cache,key,ways,road_hash,roi,assets,geometry,buildings,land):
    with ExitStack() as stack:
        ortho,dem,dsm=([WindowRaster(cache.open(a,stack,roi),roi,3 if k=="rgb" else 1)
                        for a in assets[k]] for k in ("rgb","dem","dsm"))
        # DEMs and DSMs from different flight years must never be subtracted.
        # Catalog returns co-registered pairs first. Keep single DEM pixels
        # for ground-only fallback after exhausting all paired observations.
        from copy import copy
        ground=[]
        for surface,bare in zip(dsm,dem,strict=False):
            if surface.transform!=bare.transform or surface.valid.shape!=bare.valid.shape:
                raise ValueError("配对 DEM 和 DSM 的像格不一致")
            ground.append(copy(bare))
            surface.valid=bare.valid=np.minimum(surface.valid,bare.valid)
        paired=dem[:len(dsm)]
        ground=paired+ground+dem[len(dsm):]
        widths,counts,marks,stats,clear={},{},[],{},[]
        if ortho and dem and dsm:
            widths,counts=measure(*geometry,extent(key),ortho,paired,dsm)
            marks,stats=detect(ways,extent(key),ortho,paired,dsm)
            clear=clear_corridors(ways,extent(key),ortho,paired,dsm)
            stats["clear_stretches"]=len(clear)
        houses,other,hstats,trees,bridges=[],[],{},[],{}
        cover,cover_stats=[],{}
        if buildings or any(w.tags.get("railway") for w in ways):
            samples=Samples(extent(key),ortho,ground,dsm)
            bridges=bridge_profiles(key,ways,samples)
        if buildings:
            houses,other,hstats=survey(key,buildings,land,ways,samples,widths)
            if houses and ortho and dem and dsm:
                trees=street_trees(buildings,ways,samples,extent(key))
                cover,cover_stats=ground_cover(samples,extent(key),ways)
    return dict(algorithm=ALGORITHM,roads=road_hash,bounds=extent(key),complete=all(assets.values()),
                sources=[[a.url,a.checksum] for layer in assets.values() for a in layer],
                credits=sorted({(a.title,a.credit) for layer in assets.values() for a in layer}),
                stats=dict(widths=counts,paint=stats,houses=hstats,cover=cover_stats),widths=widths,paint=marks,
                cover=cover,
                trees=trees,houses=houses,other=other,clear=clear,railBridges=bridges,
                walks=sidewalks(ways,extent(key),buildings) if buildings else [])


def convert_tiles(opts,store,cache,db):
    regions=registry()
    if getattr(opts,"existing",False):
        keys=store.keys()
    else:
        area,center=selection(opts,regions)
        keys=select_tiles(db,area,center)
    report(f"道路及两侧涉及 {len(keys):,} 个图块，每块 480 × 720 米，NZTM2000")
    if not keys:
        if opts.action=="build":
            store.pack(opts.output,report)
        return
    source=db.execute("SELECT sha256 FROM source").fetchone()[0]
    unchanged=store.known(source,ALGORITHM) if not cache.refresh else set()
    unavailable=store.unavailable(source,ALGORITHM) if not cache.refresh else set()
    catalog=None
    hit=skipped=made=failed=estimated=0
    reserved=set()
    for number,key in enumerate(keys,1):
        if opts.limit and made+failed>=opts.limit:
            report(f"本批上限 {opts.limit} 块，重复命令可继续")
            break
        label=f"[{number}/{len(keys)}] {key[0]}/{key[1]}"
        if key in unavailable:
            skipped+=1
            continue
        if key in unchanged:
            hit+=1
            if hit<=5 or hit%500==0:
                report(f"{label} 命中，跳过下载与识别")
            continue
        try:
            ways,road_hash=nearby_roads(db,key)
            buildings,land,footprints=nearby_buildings(db,key)
            road_hash=checksum((road_hash+footprints).encode())
            previous=store.previous(key)
            if (not cache.refresh and previous and previous["algorithm"]==ALGORITHM
                    and previous["roads"]==road_hash):
                if opts.action=="build":
                    store.remember(key,source,ALGORITHM)
                hit+=1
                if hit<=5 or hit%500==0:
                    report(f"{label} 命中，跳过下载与识别")
                continue
            if catalog is None:
                catalog=Catalog(cache,regions)
            sig,roi,assets,geometry=plan_tile(key,ways,road_hash,catalog)
            if store.hit(key,sig):
                if opts.action=="build":
                    store.remember(key,source,ALGORITHM)
                hit+=1
                if hit<=5 or hit%500==0:
                    report(f"{label} 命中，跳过下载与识别")
                continue
            if not all(assets.values()) and (not buildings or previous and previous.get("complete",True)):
                skipped+=1
                if opts.action=="build" and not previous:
                    store.skip(key,source,ALGORITHM)
                report(f"{label} 缺少正射或配对 DEM/DSM，保留原有路网")
                continue
            needed=[a for layer in assets.values() for a in layer]
            if (not buildings and not geometry[1]
                    and (not assets["rgb"] or min(a.resolution for a in assets["rgb"])>.125)):
                skipped+=1
                if opts.action=="build" and not previous:
                    store.skip(key,source,ALGORITHM)
                continue
            size=0
            for asset in needed:
                win=cache.window(asset,roi)
                unit=(asset.checksum,win.flatten() if win else None)
                if unit not in reserved:
                    size+=cache.estimate(asset,roi)
                    reserved.add(unit)
            estimated+=size
            rgb=assets["rgb"][0].title if assets["rgb"] else "缺正射"
            dem=assets["dem"][0].title if assets["dem"] else "缺配对高程"
            report(f"{label} {rgb} · {dem} · 预计新增 {size/MIB:.1f} MiB")
            if opts.action=="plan":
                made+=1
                continue
            start=time.monotonic()
            row=convert(cache,key,ways,road_hash,roi,assets,geometry,buildings,land)
            store.save(key,sig,row,source)
            made+=1
            w,p=row["stats"]["widths"],row["stats"]["paint"]
            report(f"  保留 {w.get('retained',0)} 个宽度断面，候选标线 {len(row['paint'])} 段 / "
                   f"{p.get('centimetres',0)/100:.1f} m，遮挡或缺测剔除 {p.get('occluded_or_missing',0)} 段")
            h=row["stats"]["houses"]
            report(f"  住宅 {len(row['houses'])} 栋，拟合檐口 {h.get('eave/lidar-fit',0)}，"
                   f"高度范围估计 {h.get('eave/lidar-range',0)}，"
                   f"可辨车道 {h.get('drive/osm-driveway',0)+h.get('drive/ortho-driveway',0)}，"
                   f"耗时 {time.monotonic()-start:.1f} 秒")
        except Exception as exc:
            failed+=1
            report(f"{label} 失败，旧结果未替换 · {exc}")
            if opts.strict:
                raise
        finally:
            if opts.action=="build" and cache.rasters:
                cache.rasters.finish_tile(report)
    label="待生成" if opts.action=="plan" else "新生成"
    report(f"{label} {made}，命中 {hit}，缺测或不适用 {skipped}，失败 {failed}，预计新增源数据 {estimated/MIB:.1f} MiB")
    if failed:
        raise RuntimeError(f"{failed} 个图块失败，可用相同参数重试")
    if opts.action=="build":
        store.pack(opts.output,report)
        # In a game checkout the base packs may have been rebuilt separately.
        # A standalone facilities export has no game sources or base road graph.
        root=opts.output.resolve().parent
        script=root/"tools/nz-tunnel-survey.mjs"
        if opts.output.resolve()==root/"maps" and script.exists() and (root/"maps/nz-trunk.gz").exists():
            report("核对全国隧道、引道与地形测量")
            subprocess.run(["node",str(script),"--ensure"]+(["--offline"] if opts.offline else []),
                           cwd=root,check=True)


def arguments(argv=None):
    parser=argparse.ArgumentParser(prog="nz-map",description="新西兰道路、街道设施、标线及住宅离线测绘与打包")
    parser.add_argument("--version",action="version",version=f"NZ Map Builder {VERSION} · {ALGORITHM[:12]} · {STREET_ALGORITHM[:12]}")
    sub=parser.add_subparsers(dest="action",required=True)
    for action,summary in (("selftest","离线检查投影、空间索引及 GeoTIFF 编解码"),
                           ("regions","列出分区"),("plan","列出可用图幅，预估下载量"),
                           ("build","增量生成并打包"),("status","查看已有结果"),
                           ("streets","单独生成全国路灯、信号灯和交通规则，不读取 LINZ 图幅"),
                           ("release","校验并归档完整的新西兰游戏地图包"),
                           ("pack","从已存结果重新打包"),("verify","校验派生数据和游戏包"),
                           ("prune","按最近使用顺序清理原始栅格，默认仅预览"),
                           ("inspect","按经纬度导出所在图块的测量及来源")):
        p=sub.add_parser(action,help=summary)
        if action in ("regions","selftest"):
            continue
        p.add_argument("--cache",type=Path,default=Path(".map-cache/nz-survey"),help="源文件和派生数据目录")
        if action in ("build","pack","verify","streets","release"):
            p.add_argument("--output",type=Path,default=Path("maps"),help="游戏地图包目录")
        if action=="release":
            p.add_argument("--dest",type=Path,default=Path(".map-cache/nz-releases"),help="地图压缩包输出目录")
        if action=="inspect":
            p.add_argument("--around",type=float,nargs=2,required=True,metavar=("LAT","LON"))
        if action in ("build","prune"):
            p.add_argument("--cache-mib",type=int,default=4096,help="图块完成后保留的受管栅格上限，默认 4096 MiB")
        if action in ("build","streets"):
            p.add_argument("--temporary",action="store_true",help="本批共用新下载的 OSM 和栅格，退出时释放，保留索引、目录和测绘成果")
        if action=="prune":
            p.add_argument("--apply",action="store_true",help="执行清理。省略时仅列出预计释放的空间")
            p.add_argument("--osm",action="store_true",help="同时清理已成功建索引且由程序下载的 OSM 原包")
        if action not in ("plan","build","streets"):
            continue
        p.add_argument("--source",type=Path,help="本地 OSM .osm.pbf，默认自动下载")
        updates=p.add_mutually_exclusive_group()
        updates.add_argument("--offline",action="store_true",help="仅使用已缓存的输入")
        updates.add_argument("--refresh",action="store_true",help="检查新版 OSM 和 LINZ 目录，仅重算输入变化的图块")
        p.add_argument("--strict",action="store_true",help="遇到错误立即停止并输出堆栈")
        if action=="streets":
            continue
        selection=p.add_mutually_exclusive_group(required=True)
        selection.add_argument("--around",type=float,nargs=2,metavar=("LAT","LON"),help="以纬度、经度所在的图块为中心")
        selection.add_argument("--bounds",type=float,nargs=4,metavar=("W","S","E","N"),help="NZTM2000 米制范围")
        selection.add_argument("--region",choices=[r["id"] for r in registry()])
        selection.add_argument("--all",action="store_true",help="新西兰全国游戏范围")
        if action=="build":
            selection.add_argument("--existing",action="store_true",help="按当前生成算法重做缓存里已有的图块")
        p.add_argument("--radius",type=float,default=0,help="--around 周围半径，米，默认只做一个图块")
        p.add_argument("--limit",type=int,default=8,help="本批最多新增图块数，默认 8，0 不限")
        p.add_argument("--originals",action="store_true",help="缓存整幅影像，不裁取 COG 窗口")
    opts=parser.parse_args(argv)
    if getattr(opts,"cache_mib",0)<0:
        parser.error("--cache-mib 不能为负数")
    if getattr(opts,"around",None):
        lat,lon=opts.around
        if not (-48<=lat<=-33 and 165<=lon<=180):
            parser.error("--around 请按纬度、经度输入新西兰坐标")
    if opts.action in ("plan","build"):
        if not math.isfinite(opts.radius) or opts.radius<0 or (opts.radius and not opts.around) or opts.limit<0:
            parser.error("--radius 仅能与 --around 同用，半径和批量上限应为非负数")
        if opts.bounds:
            w,s,e,n=opts.bounds
            if not (all(map(math.isfinite,opts.bounds)) and w<e and s<n):
                parser.error("--bounds 顺序为 NZTM 西、南、东、北")
    return opts


def main(argv=None):
    opts=arguments(argv)
    if opts.action=="selftest":
        return selftest()
    if opts.action=="regions":
        for r in registry():
            report(f"{r['id']:<22} {r['name']} · {r['capital']}")
        return
    opts.cache.mkdir(exist_ok=True,parents=True)
    with (opts.cache/"builder.lock").open("a") as lock,closing(TileStore(opts.cache)) as store:
        if opts.action=="status":
            with closing(RasterCache(opts.cache)) as files:
                files.reconcile()
                report(json.dumps(dict(**store.status(),managedRasters=files.status(),storage=files.storage()),
                                  ensure_ascii=False,indent=2))
            return
        if opts.action=="inspect":
            key=cell(*TO_NZTM.transform(*opts.around[::-1]))
            row=store.previous(key)
            streets=store.street_tile(key)
            if row is None and streets is None:
                raise ValueError(f"{key} 未生成或校验失败")
            if row is None:
                row=dict(bounds=extent(key),surveyed=False)
            report(json.dumps(dict(**row,streets=streets),ensure_ascii=False,indent=2))
            return
        try:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:
            raise RuntimeError(f"另一个任务正在更新 {opts.cache}") from None
        if opts.action=="prune":
            with closing(RasterCache(opts.cache)) as files:
                if not files.trim(opts.cache_mib*MIB,opts.apply,report):
                    report("没有可清理的受管原始栅格")
            if opts.osm:
                prune_pbf(opts.cache,opts.apply,report)
            return
        if opts.action=="release":
            release(opts.output,opts.dest,store,VERSION,report)
            return
        if opts.action in ("pack","verify"):
            store.pack(opts.output,report,verify=opts.action=="verify")
            return
        budget=getattr(opts,"cache_mib",4096)*MIB
        with workspace(opts.cache,getattr(opts,"temporary",False),budget) as files:
            cache=Cache(opts.cache,opts.offline,opts.refresh,report,getattr(opts,"originals",False),files)
            with closing(cache.http),closing(road_index(cache,opts.source,report)) as db:
                if opts.action in ("build","streets"):
                    ensure_streets(db,store,cache,report)
                if opts.action=="streets":
                    store.pack(opts.output,report,streets_only=True)
                    return
                if opts.action=="build":
                    ensure_tracks(db,store,report)
                convert_tiles(opts,store,cache,db)


if __name__=="__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit("已中断，完成的图块仍在缓存中。重新运行可续建。")
    except Exception as exc:
        if "--strict" in sys.argv:
            raise
        sys.exit(f"测绘未完成 · {exc}")
