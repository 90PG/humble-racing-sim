"""Clip OSM ocean polygons and classify missing native LiDAR cells near landmarks."""
import base64
import hashlib
import importlib.util
import json
from pathlib import Path

import numpy as np
import shapely

from nz_cache import local_pbf
from nz_linz import atomic
from nz_roads import json_bytes

ROOT=Path(".map-cache/nz-landmarks")


def polygons(area):
    if area.is_empty:
        return
    if area.geom_type=="Polygon":
        yield [[round(v,2) for p in ring.coords[:-1] for v in p] for ring in (area.exterior,*area.interiors)]
    elif hasattr(area,"geoms"):
        for part in area.geoms:
            yield from polygons(part)


def main():
    sites=[{k:s[k] for k in ("id","bounds","step","n")} for s in json.loads((ROOT/"sites.json").read_bytes()) if s["coast"]]
    pbf=local_pbf(Path(".map-cache/nz-survey"))
    if not pbf:
        raise FileNotFoundError("Missing NZ OSM extract")
    with pbf.open("rb") as source:
        stamp=hashlib.file_digest(source,"sha256").hexdigest()
    out=ROOT/"coasts.json"
    inputs=hashlib.sha256(json_bytes([stamp,sites,Path(__file__).read_text()])).hexdigest()
    if out.exists() and json.loads(out.read_bytes()).get("inputs")==inputs:
        return
    spec=importlib.util.spec_from_file_location("national",Path(__file__).with_name("import-japan.py"))
    national=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(national)
    national.configure("tools/nz-regions.json")
    faces,stats=national.coastline_faces(pbf)
    print(stats,flush=True)
    if not faces or stats["openWays"]:
        raise ValueError("Incomplete OSM coastline")
    tree=shapely.STRtree(faces)
    results={}
    for site in sites:
        left,top,right,bottom=site["bounds"]
        region=shapely.box(left-3000,top-3000,right+3000,bottom+3000)
        land=shapely.union_all([faces[i].intersection(region) for i in tree.query(region)])
        if land.is_empty:
            raise ValueError("No coastal land near "+site["n"])
        sea=region.difference(land)
        step=site["step"]
        xs=np.arange(left,right+step/2,step)
        zs=np.arange(top,bottom+step/2,step)
        shapely.prepare(sea)
        mask=shapely.contains_xy(sea,xs[None,:],zs[:,None])
        # Beyond the native survey, the coarse mainland DEM can still rise
        # through the ocean. Only lower vertices well offshore, never cliffs.
        from scipy.ndimage import distance_transform_edt
        x0,z0,x1,z1=region.bounds
        u=np.arange(x0,x1,20)
        v=np.arange(z0,z1,20)
        wet=shapely.contains_xy(sea,u[None,:],v[:,None])
        distance=distance_transform_edt(wet)
        deep=np.rint(255*np.clip((distance-1)/2,0,1)).astype(np.uint8)
        deep[:2]=deep[-2:]=deep[:,:2]=deep[:,-2:]=0
        results[site["id"]]=dict(sea=list(polygons(sea.simplify(.4))),
                                offshore=[x0,z0,len(u),len(v),base64.b64encode(deep).decode()],
                                mask=base64.b64encode(np.packbits(mask)).decode())
        print(site["n"],int(mask.sum()),mask.size,flush=True)
    atomic(out,json_bytes(dict(osm=stamp,inputs=inputs,coasts=results)))


if __name__=="__main__":
    main()
