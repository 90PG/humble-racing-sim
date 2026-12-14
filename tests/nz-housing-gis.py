"""Independent planar audit of the *rendered* triangles exported by nz-housing-web.py."""
import argparse
import gzip
import json
from pathlib import Path
import numpy as np
import shapely as gis
import sqlite3
import sys
from pyproj.enums import TransformDirection

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from nz_road_widths import TO_GAME


def mesh(rows):
    return gis.polygons(np.asarray(rows).reshape((-1,3,2)))


def audit(path,pack,roads):
    raw=json.loads(gzip.decompress(path.read_bytes()))
    structures={}
    for kind in ("asphalt","shoulder","legacy"):
        structures[kind]=gis.STRtree(mesh(raw[kind]))
    walks=[gis.LineString(np.reshape(row[1:],(-1,2))).buffer(row[0]) for row in raw["walks"]]
    structures["walks"]=gis.STRtree(walks)
    result={kind:len(tree) for kind,tree in structures.items()}
    result.update(paint=len(raw["paint"]),homes=len(raw["homes"]))
    errors={}
    summary=json.loads(path.with_suffix("").with_suffix("").with_suffix(".json").read_text())
    placed={row["id"]:row for row in summary["geom"]}
    seen_roads={}
    checked=0
    def overlap(target,tree):
        rows=tree.query(target,predicate="intersects")
        return float(gis.area(gis.intersection(tree.geometries[rows],target)).sum()) if len(rows) else 0
    owners=[]
    envelopes=[]
    ids=[]
    for ident,rows in raw["homes"].items():
        home=pack[ident]
        plan=gis.Polygon(np.reshape(home["ring"],(-1,2))+[home["x"],home["z"]]).buffer(0)
        ids.append(ident)
        owners.append(plan)
        faces=mesh(rows)
        outer=gis.union_all(faces[gis.area(faces)>1e-5])
        envelopes.append(outer)
        tests={kind:overlap(outer,tree) for kind,tree in structures.items()}
        tests["gap"]=plan.difference(outer).area
        door=placed[ident].get("front")
        if roads and door:
            # Independent of the renderer's stored normal. Re-query the OSM
            # geometry and tags, then check the road-facing half-plane.
            way=home["road"]
            if way not in seen_roads:
                line,tags=roads.execute("SELECT geom,tags FROM ways WHERE id=?",(way,)).fetchone()
                seen_roads[way]=gis.from_wkb(line),json.loads(tags)
            line,tags=seen_roads[way]
            checked+=1
            if (tags["highway"].endswith("_link") or tags["highway"] in ("motorway","trunk")
                    or any(tags.get(col,"no") not in ("0","no") for col in ("bridge","tunnel","covered","layer"))
                    or tags.get("location")=="underground" or tags.get("service")=="driveway"):
                tests["inaccessible"]=1
            if home.get("drive"):
                dx,dz=home["drive"][-2:]
            else:
                center=gis.Point(*TO_GAME.transform(home["x"],-home["z"],direction=TransformDirection.INVERSE))
                target=line.interpolate(line.project(center))
                x,y=TO_GAME.transform(target.x,target.y)
                dx,dz=x-home["x"],-y-home["z"]
            if dx*door["x"]+dz*door["y"]<.45*np.hypot(dx,dz):
                tests["backwards"]=1
        found={k:round(v,4) for k,v in tests.items() if v>.025}
        if found:
            errors[ident]=found
    index=gis.STRtree(envelopes)
    for i,outer in enumerate(envelopes):
        for j in index.query(outer,predicate="intersects"):
            if i>=j:
                continue
            area=outer.intersection(envelopes[j]).area
            if area>.025:
                body=owners[i].intersection(owners[j]).area
                issue="duplicate" if body>.75*min(owners[i].area,owners[j].area) else "neighbour"
                errors.setdefault(ids[i],{})[issue]=[ids[j],round(area,4)]
    result["checkedFronts"]=checked
    for key in ("legacy","asphalt","shoulder","walks","gap","duplicate","neighbour","inaccessible","backwards"):
        result[key+"Errors"]=sum(key in row for row in errors.values())
    if not len(structures["asphalt"]) or not len(structures["shoulder"]) or not len(owners):
        raise RuntimeError("No rendered meshes to audit")
    print(path.name,result,list(errors.items())[:4],flush=True)
    path.with_suffix("").with_suffix("").with_suffix(".audit.json").write_text(
        json.dumps(dict(**result,errors=errors),ensure_ascii=False,indent=2))
    return len(errors)


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder",type=Path)
    p.add_argument("--packs",type=Path,default=Path("maps"))
    p.add_argument("--index",type=Path,default=Path(".map-cache/nz-survey/ways.sqlite"))
    opts=p.parse_args()
    data={h["id"]:h for f in opts.packs.glob("nz-survey-*.gz")
          for h in json.loads(gzip.decompress(f.read_bytes()))["houses"]}
    files=sorted(opts.folder.glob("*.mesh.json.gz"))
    if not files:
        raise ValueError("Use --meshes in the browser test")
    roads=sqlite3.connect(opts.index) if opts.index.is_file() else None
    if sum(audit(path,data,roads) for path in files):
        raise SystemExit(1)
