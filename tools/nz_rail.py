"""OSM track topology and independent LiDAR bridge deck estimates."""
import json
import hashlib

import numpy as np
from shapely import from_wkb
from nz_roads import Way,number,cell,json_bytes
from nz_road_widths import TO_GAME

VERSION=b"NZRL1-2"


def topology(db):
    rows=[]
    for ident,geom,tags in db.execute("SELECT id,geom,tags FROM ways WHERE rail=1 ORDER BY id"):
        way=Way(ident,from_wkb(geom),json.loads(tags))
        attrs=way.tags
        # A bare layer=-1 often indicates an underpass, not a tunnel.
        level=-1 if attrs.get("tunnel") not in (None,"no","0") or attrs.get("location")=="underground" else (
              1 if attrs.get("bridge") not in (None,"no","0") else 0)
        gauge=number(attrs.get("gauge","").split(";")[0],1435 if attrs["railway"]=="tram" else 1067)
        east,north=TO_GAME.transform(*np.asarray(way.line.coords).T)
        points=np.column_stack([east,-north]).round(2).ravel().tolist()
        rows.append([ident,level,round(min(1800,max(350,gauge))),int(attrs["railway"]=="tram"),*points])
    return dict(format="NZRL1",lines=rows,source="© OpenStreetMap contributors, ODbL")


def bridge_profiles(key,ways,samples):
    """Accept a continuous paired surface with flanking support. Road
    clearance is checked independently against the *final* mesh at runtime."""
    out={}
    for w in ways:
        if not w.tags.get("railway") or w.tags.get("bridge") in (None,"no","0"):
            continue
        if cell(*w.line.interpolate(.5,normalized=True).coords[0])!=key or w.line.length<6:
            continue
        points=np.asarray(w.line.segmentize(1).coords)
        distances=np.r_[0.,np.cumsum(np.linalg.norm(np.diff(points,axis=0),axis=1))]
        tangent=np.gradient(points,axis=0)
        across=tangent[:,::-1]*[1,-1]/np.maximum(.001,np.linalg.norm(tangent,axis=1))[:,None]
        top=samples.surface.at(points[:,None,:]+across[:,None,:]*np.array([-.8,0,.8])[:,None])
        heights=np.median(top,axis=1)
        valid=np.isfinite(heights)&(np.ptp(top,axis=1)<.62)
        if valid.mean()<.65:
            continue
        for _ in range(3):
            if valid.sum()<5 or np.ptp(distances[valid])<.64*distances[-1]:
                break
            slope,base=np.polyfit(distances[valid],heights[valid],1)
            valid&=np.abs(distances*slope+base-heights)<.28
        else:
            if valid.mean()<.6 or abs(slope)>.08:
                continue
            out[w.id]=[round(float(base),2),round(float(base+distances[-1]*slope),2),
                       round(56+38*valid.mean())]
    return out


def ensure_tracks(db,store,report):
    source=db.execute("SELECT sha256 FROM source").fetchone()[0]
    signature=hashlib.sha256(VERSION+source.encode()).hexdigest()
    if store.hit_tracks(signature):
        return
    data=topology(db)
    data["osmSha256"]=source
    report(f"已提取 {len(data['lines']):,} 条轨道，保留桥梁、隧道及轨距")
    store.save_tracks(signature,json_bytes(data))
