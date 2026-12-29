#!/usr/bin/env python3
"""NZ Map Builder — batch conversion of public OSM and LINZ data for the NZ racing world."""
import argparse
from contextlib import ExitStack, closing
import fcntl
import gzip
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

from nz_linz import Cache, Catalog, MIB, atomic, registry
from nz_markings import clear_corridors, detect
from nz_roads import (HALO, ORIGIN, TILE, TO_NZTM, cell, extent, road_index, json_bytes, nearby_roads, nearby_buildings,
                      width_candidates, width_exclusion)
from nz_road_widths import TO_GAME, measure
from nz_survey_store import TileStore, checksum
from nz_samples import WindowRaster, Samples, prioritise_imagery
from nz_houses import survey
from nz_frontage import sidewalks
from nz_cache import RasterCache, workspace, tile_workspace, prune_pbf
from nz_gardens import street_trees, ground_cover
from nz_rail import bridge_profiles, ensure_tracks
from nz_streets import ensure_streets, ALGORITHM as STREET_ALGORITHM
from nz_release import release
from nz_base import ensure_base
from nz_coverage import road_inventory,expand_inventory,terrain_at,fine_terrain_at

VERSION = "1.5"
# Include the actual measurement code in the cache key in both source and frozen builds.
MEASUREMENT = ("nz_road_widths.py","nz_roads.py","nz_markings.py","nz_linz.py","nz_samples.py",
               "nz_frontage.py","nz_houses.py","nz_gardens.py","nz_rail.py","nz_map.py")
def algorithm():
    chunks=[b"nz-survey-v1"]
    for filename in MEASUREMENT:
        data=Path(__file__).with_name(filename).read_bytes()
        # Help text, cache size and UI changes alone don't invalidate cities.
        if filename=="nz_map.py":
            data=data[data.index(b"\ndef plan_tile("):data.index(b"\ndef installed_tiles(")]
        chunks.append(data)
    return checksum(b"\0".join(chunks))


ALGORITHM=algorithm()


def report(text):
    print(text,flush=True)


class SurveyCache(Cache):
    """Retry a short COG read without fetching an entire aerial photograph."""
    def crop(self,asset,win):
        from rasterio.errors import RasterioIOError
        try:
            return super().crop(asset,win)
        except RasterioIOError:
            if self.offline:
                raise
        tag=self.etags.get(asset.checksum)
        if tag:
            self.report(f"{Path(asset.key).name} 窗口读取中断，按字节范围续读")
            try:
                return self.retry_window(asset,win,tag)
            except RasterioIOError:
                pass
        # Cache.open verifies a complete download against the catalogue SHA-256.
        self.report(f"{Path(asset.key).name} 窗口读取失败，重新下载整幅并核验 SHA-256")
        self.whole.add(asset.checksum)
        return None

    def retry_window(self,asset,win,tag):
        import rasterio
        from nz_cog import pinned_cog
        from nz_roads import digest_file

        path=self.chip_path(asset,win)
        path.parent.mkdir(parents=True,exist_ok=True)
        tmp=path.with_suffix(".part")
        try:
            with pinned_cog(self.http,asset,tag,self.size(asset)) as src:
                profile=dict(driver="GTiff",width=win.width,height=win.height,count=src.count,
                             dtype=src.dtypes[0],transform=src.window_transform(win),
                             crs=src.crs,nodata=src.nodata,compress="deflate",tiled=True)
                with rasterio.open(tmp,"w",**profile) as dst:
                    dst.colorinterp=src.colorinterp
                    dst.write(src.read(window=win))
                    if src.count==3 and src.nodata is None:
                        dst.write_mask(src.dataset_mask(window=win))
            tmp.replace(path)
        finally:
            tmp.unlink(missing_ok=True)
        atomic(path.with_suffix(".sha256"),digest_file(path).encode())
        if self.rasters:
            self.rasters.touch(path,created=True)
        return path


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
        prioritise_imagery(ortho)
        # Ground-only observations can be newer than the newest complete pair.
        # Match by flight and sheet before intersecting pixel masks.
        from copy import copy
        by_key={a.key:r for a,r in zip(assets["dem"],dem,strict=True)}
        paired=[]
        for asset,surface in zip(assets["dsm"],dsm,strict=True):
            bare=copy(by_key[asset.key.replace("/dsm_1m/","/dem_1m/")])
            if surface.transform!=bare.transform or surface.valid.shape!=bare.valid.shape:
                raise ValueError("配对 DEM 和 DSM 的像格不一致")
            surface.valid=bare.valid=np.minimum(surface.valid,bare.valid)
            paired.append(bare)
        widths,counts,marks,stats,clear={},{},[],{},[]
        audit={}
        if ortho and dem and dsm:
            widths,counts=measure(*geometry,extent(key),ortho,paired,dsm,ways,audit)
            marks,stats=detect(ways,extent(key),ortho,paired,dsm)
            clear=clear_corridors(ways,extent(key),ortho,paired,dsm)
            stats["clear_stretches"]=len(clear)
        houses,other,hstats,trees,bridges=[],[],{},[],{}
        cover,cover_stats=[],{}
        if buildings or any(w.tags.get("railway") for w in ways):
            samples=Samples(extent(key),ortho,paired+dem,dsm)
            if len(dem)>len(paired):
                from nz_samples import Grid
                samples.terrain=Grid(dem,samples.bounds,1,1)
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
                widthChecks=audit,
                cover=cover,
                trees=trees,houses=houses,other=other,clear=clear,railBridges=bridges,
                walks=sidewalks(ways,extent(key),buildings) if buildings else [])


def installed_tiles(folder):
    keys=set()
    for file in sorted(folder.glob("nz-survey-*.gz")):
        data=json.loads(gzip.decompress(file.read_bytes()))
        if data.get("format")!="NZRS1" or not data.get("tiles"):
            raise ValueError(f"无法确定已安装范围 {file}")
        keys.update(map(tuple,data["tiles"]))
    if not keys:
        raise ValueError(f"没有安装测绘图块 {folder}")
    return sorted(keys,key=lambda p:(-p[1],p[0]))


def spot_checks(db,regions):
    # Use roads in the current PBF, including a grade separation wherever
    # available. Centre samples on pavement, even for a coastal capital.
    keys={}
    for region in regions:
        city=Point(*TO_NZTM.transform(*region["origin"]))
        radius=15000
        rows=db.execute("""SELECT ways.id,geom,tags FROM bounds JOIN ways USING(id)
            WHERE eligible=1 AND east>=? AND west<=? AND north>=? AND south<=?""",
            (city.x-radius,city.x+radius,city.y-radius,city.y+radius))
        choices={}
        for way,geom,tags in rows:
            t=json.loads(tags)
            if t.get("highway") not in ("motorway","trunk","primary","secondary","tertiary"):
                continue
            deck=t.get("bridge") not in (None,"no","0")
            line=from_wkb(geom)
            if deck and line.length<56:
                continue
            point=line.interpolate(.5,normalized=True) if deck else line.interpolate(line.project(city))
            score=(city.distance(point),way)
            if score[0]<=radius and (deck not in choices or score<choices[deck][0]):
                choices[deck]=score,cell(point.x,point.y)
        if False not in choices:
            raise ValueError(f"{region['id']} 未找到主要道路")
        for deck,((_,way),key) in sorted(choices.items()):
            keys.setdefault(key,[]).append(dict(region=region["id"],way=way,bridge=deck))
    return keys


def convert_tiles(opts,store,cache,db):
    regions=registry()
    osm=db.execute("SELECT sha256 FROM source").fetchone()[0]
    catalog=Catalog(cache,regions)
    source=checksum(json_bytes([osm,catalog.signature]))
    unavailable=store.unavailable(source,ALGORITHM) if not opts.refresh else set()
    if opts.spot_check:
        checks=spot_checks(db,regions)
        keys=list(checks)
        if getattr(opts,"update",False):
            coverage=road_inventory(catalog,Path(".map-cache/road-dem"),report)
            equipped=installed_tiles(opts.output) if any(opts.output.glob("nz-survey-*.gz")) else []
            keys=list(dict.fromkeys([*equipped,*store.keys(),*keys]))
            extra=expand_inventory(coverage,set(keys)|unavailable,opts.expand)
            if extra:
                report(f"扩展 {len(extra)} 个此前未测的主路或桥面图块")
                keys.extend(extra)
    elif getattr(opts,"installed",None):
        keys=installed_tiles(opts.installed)
    elif getattr(opts,"existing",False):
        keys=store.keys()
    else:
        area,center=selection(opts,regions)
        keys=select_tiles(db,area,center)
    report(f"道路及两侧涉及 {len(keys):,} 个图块，每块 480 × 720 米，NZTM2000")
    if not keys:
        if opts.action=="build":
            store.pack(opts.output,report)
        return
    report(f"OSM {osm[:12]} · LINZ 目录 {catalog.signature[:12]} · "+("离线缓存" if cache.offline else "已联网核对"))
    unchanged=store.known(source,ALGORITHM) if not opts.refresh else set()
    hit=skipped=made=failed=estimated=0
    keep=getattr(opts,"cache_mib",0)>0
    if opts.action=="build" and not keep:
        report("逐块测绘，写入校验后立即清理本块新下载的影像和高程，保留已有缓存")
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
            if (not opts.refresh and previous and previous.get("catalog")==catalog.signature
                    and previous["algorithm"]==ALGORITHM
                    and previous["roads"]==road_hash):
                if opts.action=="build":
                    store.remember(key,source,ALGORITHM)
                hit+=1
                if hit<=5 or hit%500==0:
                    report(f"{label} 命中，跳过下载与识别")
                continue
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
            if not keep:
                reserved.clear()
            for asset in needed:
                win=cache.window(asset,roi)
                unit=(asset.checksum,win.flatten() if win else None)
                if unit not in reserved:
                    size+=cache.estimate(asset,roi)
                    reserved.add(unit)
            estimated+=size
            rgb=assets["rgb"][0].title if assets["rgb"] else "缺正射"
            dem=assets["dem"][0].title if assets["dem"] else "缺地形高程"
            report(f"{label} {rgb} · {dem} · 预计新增 {size/MIB:.1f} MiB")
            if opts.action=="plan":
                made+=1
                continue
            start=time.monotonic()
            with tile_workspace(cache,keep,report) as inputs:
                row=convert(inputs,key,ways,road_hash,roi,assets,geometry,buildings,land)
                row["catalog"]=catalog.signature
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
    label="待生成" if opts.action=="plan" else "新生成"
    report(f"{label} {made}，命中 {hit}，缺测或不适用 {skipped}，失败 {failed}，预计新增源数据 {estimated/MIB:.1f} MiB")
    if opts.spot_check and opts.action=="build":
        output=[]
        current=store.known(source,ALGORITHM)
        for key,examples in checks.items():
            row=store.previous(key) if key in current else None
            item=dict(tile=key,roads=examples,current=bool(row))
            if row:
                local={w.id:w for w in nearby_roads(db,key)[0]}
                for road in examples:
                    way=road["way"]
                    road["widths"]=len(row["widths"].get(str(way),[]))
                    road["checks"]=row.get("widthChecks",{}).get(str(way),{})
                    if not road["widths"]:
                        excluded=width_exclusion(local[way]) if way in local else "outside_core"
                        road["widthFallback"]=excluded or ("no_coverage" if not row["complete"] else "unstable")
                    road["white"]=sum(1 for p in row["paint"] if p[0]==way and p[3]==0)
                    road["yellow"]=sum(1 for p in row["paint"] if p[0]==way and p[3]!=0)
                item.update(complete=row["complete"],credits=row["credits"],stats=row["stats"],
                            waysWithWidths=len(row["widths"]),paint=len(row["paint"]))
            output.append(item)
        atomic(cache.path/"spot-check.json",json_bytes(dict(osm=osm,catalog=catalog.signature,tiles=output)))
        report(f"抽查明细 {cache.path/'spot-check.json'}")
    if failed:
        raise RuntimeError(f"{failed} 个图块失败，可用相同参数重试")
    if opts.action=="build":
        store.pack(opts.output,report)
        # In a game checkout the base packs may have been rebuilt separately.
        # A standalone facilities export has no game sources or base road graph.
        root=opts.output.resolve().parent
        script=root/"tools/nz-tunnel-survey.mjs"
        if (not getattr(opts,"update",False) and opts.output.resolve()==root/"maps" and
                script.exists() and (root/"maps/nz-trunk.gz").exists()):
            report("核对全国隧道、引道与地形测量")
            subprocess.run(["node",str(script),"--ensure"]+(["--offline"] if opts.offline else []),
                           cwd=root,check=True)


def arguments(argv=None):
    parser=argparse.ArgumentParser(prog="nz-map",description="新西兰道路、街道设施、标线及住宅离线测绘与打包")
    parser.add_argument("--version",action="version",version=f"NZ Map Builder {VERSION} · {ALGORITHM[:12]} · {STREET_ALGORITHM[:12]}")
    sub=parser.add_subparsers(dest="action",required=True)
    for action,summary in (("selftest","离线检查投影、空间索引及 GeoTIFF 编解码"),
                           ("update","同步全国路网、地形、设施、已安装测区并抽查 16 区"),
                           ("terrain","刷新全国道路高程、检查实测覆盖和可疑坡度"),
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
        if action=="terrain":
            p.add_argument("--road-profiles",action="store_true",help="分块生成全国地面道路的路面高程，首次需读取约 66 GB")
            p.add_argument("--offline",action="store_true",help="校验已有高程图块与来源，不下载")
            p.add_argument("--strict",action="store_true",help="道路坡度或衔接复核异常时终止")
            p.add_argument("--around",nargs=2,type=float,metavar=("LAT","LON"),help="只更新坐标所在的 512 米原生地形区块")
            p.add_argument("--radius",type=float,default=0,help="同时更新半径内的区块，单位为米")
            p.add_argument("--publish",type=Path,help="将所选区块同步到已生成的本地游戏目录")
            p.add_argument("--check",action="store_true",help="只核对所选区块")
            continue
        p.add_argument("--cache",type=Path,default=Path(".map-cache/nz-survey"),help="源文件和派生数据目录")
        if action in ("update","build","plan"):
            p.add_argument("--cache-mib",type=int,default=0,
                           help="默认逐块清理新栅格，保留已有缓存。正数启用跨块复用，并限制受管缓存总量（MiB）")
        if action=="update":
            p.add_argument("--road-profiles",action="store_true",help="同时分块更新全国路面高程")
            p.add_argument("--source",type=Path,help="指定全国 OSM PBF")
            p.add_argument("--offline","--skip-download",action="store_true",help="仅使用已缓存资料")
            p.add_argument("--region",choices=[r["id"] for r in registry()],help="额外强制重算指定区域")
            p.add_argument("--force",action="store_true",help="强制重建基础路网")
            p.add_argument("--expand",type=int,default=0,help="额外精测指定数量的道路图块，优先选择有精细影像的主路和桥面")
            p.add_argument("--strict",action="store_true")
            continue
        if action in ("build","pack","verify","streets","release"):
            p.add_argument("--output",type=Path,default=Path("maps"),help="游戏地图包目录")
        if action=="release":
            p.add_argument("--dest",type=Path,default=Path(".map-cache/nz-releases"),help="地图压缩包输出目录")
        if action=="inspect":
            p.add_argument("--around",type=float,nargs=2,required=True,metavar=("LAT","LON"))
        if action=="prune":
            p.add_argument("--cache-mib",type=int,default=4096,help="清理后保留的受管栅格上限，默认 4096 MiB")
        if action in ("build","streets"):
            p.add_argument("--temporary",action="store_true",help="退出时也清理本批新下载的 OSM 和选择跨块复用的栅格，保留索引、目录和测绘成果")
        if action=="prune":
            p.add_argument("--apply",action="store_true",help="执行清理。省略时仅列出预计释放的空间")
            p.add_argument("--osm",action="store_true",help="同时清理已成功建索引且由程序下载的 OSM 原包")
        if action not in ("plan","build","streets"):
            continue
        p.add_argument("--source",type=Path,help="本地 OSM .osm.pbf，默认自动下载")
        updates=p.add_mutually_exclusive_group()
        updates.add_argument("--offline",action="store_true",help="仅使用已缓存的输入")
        updates.add_argument("--refresh",action="store_true",help="联网默认检查 OSM 和 LINZ，此选项强制重新核对各图块来源")
        p.add_argument("--strict",action="store_true",help="遇到错误立即停止并输出堆栈")
        if action=="streets":
            continue
        selection=p.add_mutually_exclusive_group(required=True)
        selection.add_argument("--around",type=float,nargs=2,metavar=("LAT","LON"),help="以纬度、经度所在的图块为中心")
        selection.add_argument("--bounds",type=float,nargs=4,metavar=("W","S","E","N"),help="NZTM2000 米制范围")
        selection.add_argument("--region",choices=[r["id"] for r in registry()])
        selection.add_argument("--all",action="store_true",help="新西兰全国游戏范围")
        selection.add_argument("--spot-check",action="store_true",help="抽查每个大区的主要道路和桥面，默认跑完整批")
        if action=="build":
            selection.add_argument("--existing",action="store_true",help="按当前生成算法重做缓存里已有的图块")
            selection.add_argument("--installed",type=Path,help="按已安装的 nz-survey 地图包范围重建")
        p.add_argument("--radius",type=float,default=0,help="--around 周围半径，米，默认只做一个图块")
        p.add_argument("--limit",type=int,help="本批最多新增图块数，通常默认 8，0 不限")
        p.add_argument("--originals",action="store_true",help="缓存整幅影像，不裁取 COG 窗口")
    opts=parser.parse_args(argv)
    if getattr(opts,"cache_mib",0)<0:
        parser.error("--cache-mib 不能为负数")
    if getattr(opts,"expand",0)<0:
        parser.error("--expand 不能为负数")
    if getattr(opts,"around",None):
        lat,lon=opts.around
        if not (-48<=lat<=-33 and 165<=lon<=180):
            parser.error("--around 请按纬度、经度输入新西兰坐标")
    if opts.action in ("plan","build"):
        if opts.limit is None:
            opts.limit=0 if opts.spot_check or getattr(opts,"installed",None) else 8
        if not math.isfinite(opts.radius) or opts.radius<0 or (opts.radius and not opts.around) or opts.limit<0:
            parser.error("--radius 仅能与 --around 同用，半径和批量上限应为非负数")
        if opts.bounds:
            w,s,e,n=opts.bounds
            if not (all(map(math.isfinite,opts.bounds)) and w<e and s<n):
                parser.error("--bounds 顺序为 NZTM 西、南、东、北")
    return opts


def main(argv=None):
    opts=arguments(argv)
    update=opts.action=="update"
    if update:
        if not Path("tools/import-japan.py").is_file():
            raise ValueError("请在游戏项目根目录运行 update")
        opts.action="build"
        opts.output=Path("maps")
        opts.update=opts.spot_check=True
        opts.refresh=False
        opts.limit=0
    if opts.action=="terrain":
        root=Path.cwd()
        if not (root/"tools/nz-dem-index.mjs").is_file():
            raise ValueError("请在包含全国基础包和 Node.js 依赖的游戏项目根目录运行 terrain")
        def run(script,*args):
            subprocess.run(["node","tools/"+script+".mjs",*args],check=True,cwd=root)
        flags=["--offline"] if opts.offline else []
        if opts.around:
            if opts.road_profiles:
                raise ValueError("--road-profiles 用于全国路网，局部地形更新请单独运行")
            if opts.strict:
                raise ValueError("--strict 只用于全国道路复核，局部校验使用 --check")
            run("nz-fine-terrain","--around",*map(str,opts.around),"--radius",str(opts.radius),*flags,
                *(["--publish",str(opts.publish)] if opts.publish else []),*(["--check"] if opts.check else []))
            return
        if opts.check or opts.publish or opts.radius:
            raise ValueError("局部地形更新需要 --around 纬度 经度")
        if not opts.offline:
            run("nz-dem-index","--refresh")
        run("nz-dem-index","--audit")
        run("nz-dem-bake","--all","--coverage",*flags)
        run("nz-dem-audit",*flags)
        run("nz-tunnel-survey","--ensure",*flags)
        if opts.road_profiles:
            run("nz-road-profiles",*flags)
        for check in ("--grades","--bridges"):
            subprocess.run(["node","harness/wellington-seams.js",check]+(["--strict"] if opts.strict else []),
                           check=True,cwd=root)
        return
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
            xy=TO_NZTM.transform(*opts.around[::-1])
            key=cell(*xy)
            terrain=terrain_at(Path.cwd(),*xy)
            x,north=TO_GAME.transform(*xy)
            fine=fine_terrain_at(Path.cwd(),x,-north)
            row=store.previous(key)
            streets=store.street_tile(key)
            if row is None and streets is None and terrain is None and fine is None:
                raise ValueError(f"{key} 未生成或校验失败")
            if row is None:
                row=dict(bounds=extent(key),surveyed=False)
            report(json.dumps(dict(**row,streets=streets,terrain=terrain,fineTerrain=fine),ensure_ascii=False,indent=2))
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
            cache=SurveyCache(opts.cache,opts.offline,not opts.offline,report,getattr(opts,"originals",False),files)
            if update:
                opts.source=cache.pbf(opts.source)
                ensure_base(Path.cwd(),opts.source,report,opts.force,opts.region,opts.offline)
                main(["terrain"]+(["--offline"] if opts.offline else [])+(["--strict"] if opts.strict else [])+
                     (["--road-profiles"] if opts.road_profiles else []))
            with closing(cache.http),closing(road_index(cache,opts.source,report)) as db:
                if opts.action in ("build","streets"):
                    ensure_streets(db,store,cache,report)
                if opts.action=="streets":
                    store.pack(opts.output,report,streets_only=True)
                    return
                if opts.action=="build":
                    ensure_tracks(db,store,report)
                convert_tiles(opts,store,cache,db)
                if update:
                    store.pack(opts.output,report,verify=True)
                    for args in ([],["--national"],["--homer"],["--huka"]):
                        subprocess.run(["node","harness/wellington-seams.js",*args],check=True)


if __name__=="__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit("已中断，完成的图块仍在缓存中。重新运行可续建。")
    except Exception as exc:
        if "--strict" in sys.argv:
            raise
        sys.exit(f"测绘未完成 · {exc}")
