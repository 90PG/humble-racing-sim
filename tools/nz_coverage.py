"""Inventory imagery at actual road stations before downloading any pixels."""
import gzip
import json
import math
import re
import struct

import numpy as np
import shapely

from nz_linz import LETTERS, atomic, ordered_collections
from nz_roads import ORIGIN, json_bytes
from nz_survey_store import checksum


FINE_CORE, FINE_BORDER = 512, 32
FINE_SIZE = FINE_CORE + 2*FINE_BORDER + 1


def fine_grid(path, raw):
    """Reject valid gzip streams containing the wrong block or a truncated grid."""
    name = re.fullmatch(r"nz-fine-([0-9]+)-([0-9]+)\.gz", path.name)
    if not name or len(raw) != 16 + FINE_SIZE**2 * 2:
        raise ValueError("局部地形区块格式异常 " + path.name)
    magic, i, j, size = struct.unpack_from("<4siiI", raw)
    if (magic != b"NZF1" or size != FINE_SIZE or
            (i+4096, j+4096) != (int(name[1]), int(name[2]))):
        raise ValueError("局部地形区块位置或尺寸不一致 " + path.name)
    return np.frombuffer(raw, dtype="<i2", offset=16).reshape((size, size))


def fine_terrain_at(root, x, z):
    i, j = math.floor(x/FINE_CORE), math.floor(z/FINE_CORE)
    path = root/"maps"/f"nz-fine-{4096+i}-{4096+j}.gz"
    if not path.is_file():
        return None
    data = path.read_bytes()
    grid = fine_grid(path, gzip.decompress(data))
    value = int(grid[round(z)-j*FINE_CORE+FINE_BORDER, round(x)-i*FINE_CORE+FINE_BORDER])
    return dict(block=path.stem, cellMetres=1, coreMetres=FINE_CORE, sha256=checksum(data),
                nearestGroundMetres=None if value == -32768 else round(1000+value/10, 1))


def terrain_at(root,easting,northing):
    """Report the actual 8 m cell, independently of the aerial survey tiles."""
    data=root/".map-cache/road-dem"
    dem=root/"maps/nz-dem8"
    report=data/"road-coverage.json"
    manifest=dem/"index.json"
    if not report.is_file() or not manifest.is_file():
        return None
    # Same NZTopo50 grid as nz-dem-grid.mjs. The last block on each
    # sheet is only partly used. Coordinates west of BQ31 are negative.
    i,u=divmod(math.floor((easting-ORIGIN[0])/8),3000)
    j,v=divmod(math.floor((ORIGIN[1]-northing)/8),4500)
    a,b=divmod(len(LETTERS)+LETTERS.index("Q")+j,len(LETTERS))
    if not 0<=a<len(LETTERS):
        return None
    sheet=f"{LETTERS[a]}{LETTERS[b]}{31+i:02}"
    tile=f"{sheet}_10000_0{1+v//900}0{1+u//600}"
    block=f"{sheet}-{6*(v//512)+u//512}"
    mask=data/"coverage"/(block+".gz")
    entry=json.loads(manifest.read_bytes())["files"].get(block)
    if not entry or not mask.is_file():
        return None
    raw=(dem/(block+".gz")).read_bytes()
    if checksum(raw)!=entry[0] or (dem/(block+".gz.rev")).read_text()!=entry[1]:
        raise ValueError(f"{block} 的高程来源不一致，请重新运行 terrain")
    pos=(v%512)*512+u%512
    kind=gzip.decompress(mask.read_bytes())[pos]
    height=int.from_bytes(gzip.decompress(raw)[2*pos:2*pos+2],"little",signed=True)
    result=dict(block=block,tile=tile,cellMetres=8,heightMetres=round(1000+height/10,1) if kind else None,
                source=("missing","national-lidar","contour","regional-lidar")[min(3,kind)])
    if kind in (0,2):
        return result
    if kind==1:
        names=json.loads(report.read_bytes())["sourceTiles"].get(tile,[])
    else:
        index=json.loads((root/"src/data/nz-dem-index.json").read_bytes())
        names=[index[sheet]["updates"][kind-3]["key"].split("/")[1]]
    flights=[]
    for name in names:
        # Source identifiers come from the audit report. Do not use them
        # as paths. A mosaic tile can include more than one survey.
        paths=(data/"stac").glob("*/*/dem_1m/2193/collection.json")
        path=next((p for p in paths if p.parents[2].name==name),None)
        row=dict(id=name)
        if path:
            collection=json.loads(path.read_bytes())
            row.update(title=collection["title"],intervals=collection["extent"]["temporal"]["interval"])
        flights.append(row)
    result["sheetCandidates"]=flights
    return result


def covered(collection, xy):
    w,s,e,n=collection.bounds.bounds
    x,y=xy.T
    candidates=np.flatnonzero((x>=w)&(x<=e)&(y>=s)&(y<=n))
    if not len(candidates):
        return candidates
    collection.load()
    shapely.prepare(collection.area)
    mask=shapely.intersects_xy(collection.area,x[candidates],y[candidates])
    candidates=candidates[mask]
    if not len(candidates):
        return candidates
    # A capture polygon may cover a gap in the published sheet inventory.
    matched,_=collection.index.query(shapely.points(xy[candidates]),predicate="intersects")
    return candidates[np.unique(matched)]


def inventory(catalog,stations,report,fallback=None):
    rows=np.asarray(stations,dtype=float)
    if rows.ndim!=2 or rows.shape[1]!=8:
        raise ValueError("缺少全国路网代表点，请先运行 terrain")
    points=rows[:,3:5]
    fallback=np.empty((0,3)) if fallback is None else fallback
    review=np.zeros(len(fallback),dtype=bool)
    overlaps=[]
    slots={k:np.full(len(rows),-1,dtype=int) for k in ("latest","rgb","dem","pair")}
    layers=[]
    areas=[r["id"] for r in catalog.regions]
    for kind,choices in catalog.candidates.items():
        for number,(_,_,files) in enumerate(ordered_collections(catalog,kind,areas),1):
            if number%50==0:
                report(f"核对 {kind} 图集 {number}/{len(choices)}")
            first=catalog.collection(files[0])
            if not first:
                continue
            if kind=="dem" and len(fallback):
                indices=covered(first,fallback[:,:2])
                if len(indices):
                    review[indices]=True
                    overlaps.append(dict(key=first.key,count=len(indices),
                                         ways=np.unique(fallback[indices,2]).astype(int).tolist()))
            hits=covered(first,points)
            if len(hits):
                intervals=first.data["extent"]["temporal"]["interval"]
                end=max((d[1] for d in intervals if d[1]),default="")
                index=len(layers)
                layers.append(dict(title=first.title,key=first.key,gsd=first.gsd,end=end,checksum=files[0][1]))
                slot=slots[kind]
                slot[hits[slot[hits]<0]]=index
                if kind=="rgb":
                    latest=slots["latest"]
                    for older in np.unique(latest[hits]):
                        if older<0 or layers[older]["end"]<end:
                            latest[hits[latest[hits]==older]]=index
                elif len(files)==2:
                    twin=catalog.collection(files[1])
                    if twin:
                        both=np.intersect1d(hits,covered(twin,points))
                        slot=slots["pair"]
                        slot[both[slot[both]<0]]=index
            # A nationwide run must not retain every large STAC document
            # and spatial index while the raster processor is working.
            for key,_ in files:
                catalog.collections.pop(key,None)
    fine=np.array([layer["gsd"]<=.125 for layer in layers]+[False])[slots["rgb"]]
    contour=rows[:,7]==2
    stats=dict(roadTiles=len(rows),imagery=int((slots["rgb"]>=0).sum()),fineImagery=int(fine.sum()),
               contour=int(contour.sum()),reviewDem=int((contour&(slots["dem"]>=0)).sum()),
               contourSamples=len(fallback),reviewSamples=int(review.sum()),
               regionalDem=int((slots["dem"]>=0).sum()),paired=int((slots["pair"]>=0).sum()),
               paintCandidates=int((fine&(slots["pair"]>=0)).sum()))
    return dict(stats=stats,layers=layers,contourOverlaps=overlaps,
                columns=["i","j","way","easting","northing","rank","structure","terrain",*slots],
                tiles=[[*row,*indices] for row,*indices in zip(stations,*(v.tolist() for v in slots.values()),strict=True)])


def road_inventory(catalog,root,report):
    raw=(root/"road-tiles.json").read_bytes()
    fallback=(root/"contour-samples.bin").read_bytes()
    if len(fallback)!=24*json.loads((root/"road-coverage.json").read_bytes())["national"]["contour"]:
        raise ValueError("道路采样清单与等高线点数不一致，请重新运行 terrain")
    token=checksum(b"nz-road-coverage-4"+catalog.signature.encode()+raw+fallback)
    dest=root/"road-imagery.json"
    if dest.is_file():
        result=json.loads(dest.read_bytes())
        if result.get("inputs")!=token:
            result=None
    else:
        result=None
    if result is None:
        result=inventory(catalog,json.loads(raw),report,np.frombuffer(fallback,dtype="<f8").reshape(-1,3))
        result.update(inputs=token,catalog=catalog.signature)
        atomic(dest,json_bytes(result))
    stats=result["stats"]
    report(f"检查全部 {stats['contourSamples']:,} 个等高线采样点，{stats['reviewSamples']:,} 个与区域 LiDAR 图幅相交")
    report(f"等高线补足 {stats['contour']:,} 个代表点，其中 {stats['reviewDem']:,} 个与区域高程目录相交、需复核")
    report(f"路网代表点 {stats['roadTiles']:,}，正射 {stats['imagery']:,}，配对高程 {stats['paired']:,}，"
           f"具备标线识别分辨率和配对高程 {stats['paintCandidates']:,} · {dest}")
    return result


def expand_inventory(result,existing,limit):
    """Rotate across imagery regions, favouring main roads and bridges within each."""
    if not limit:
        return []
    from collections import Counter,defaultdict
    from itertools import zip_longest
    done=Counter()
    queues=defaultdict(list)
    for row in result["tiles"]:
        if row[9]<0 or row[11]<0:
            continue
        layer=result["layers"][row[9]]
        if layer["gsd"]>.125:
            continue
        region=layer["key"].split("/")[1] if "/" in layer["key"] else layer["key"]
        key=tuple(row[:2])
        if key in existing:
            done[region]+=1
        else:
            queues[region].append((row[5],-row[6],layer["gsd"],-row[1],row[0],key))
    # Short batches start with the least surveyed regions. A full round
    # still visits every region, even ones with many earlier manual surveys.
    order=sorted(queues,key=lambda region:(done[region],region))
    selected=[]
    for batch in zip_longest(*(sorted(queues[r]) for r in order)):
        for item in batch:
            if item:
                selected.append(item[-1])
                if len(selected)==limit:
                    return selected
    return selected
