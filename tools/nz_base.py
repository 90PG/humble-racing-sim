"""Build the NZ road graph and its dependent packs from one OSM snapshot."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Lock
import gzip
import hashlib
import json
import shutil
import subprocess
import sys

import osmium
from nz_linz import atomic,registry
from nz_roads import digest_file,json_bytes


INPUTS=("import-japan.py","japan-merge-trunk.py","japan-terrain.py","pack_codec.py","carriageways.py",
        "nz-regions.json","japan-prefectures.json","build-city-detail.py","gen-nz-road-tags.py",
        "build-nz-addresses.py","import-auckland-survey.py","wellington_road_profiles.py",
        "wellington_lidar.py","japan-index.js","nation-meta-polish.py","gen-nz-sh-refs.py","nz_base.py",
        "rail_road_filter.py","nz_alignments.py","nz-road-alignments.json")


def snapshot(path):
    reader=osmium.io.Reader(str(path))
    try:
        return dict(sha256=digest_file(path),timestamp=reader.header().get("osmosis_replication_timestamp"))
    finally:
        reader.close()


def fingerprint(root):
    digest=hashlib.sha256()
    for script in INPUTS:
        digest.update((root/"tools"/script).read_bytes())
    return digest.hexdigest()


def files(regions):
    paths=["maps/nz-trunk.gz","maps/nz-dem-900.gz","maps/nz-addr-index.gz",
           "src/data/nz.js","src/data/nz-road-tags.js","src/data/nz-sh-refs.js"]
    for name in regions:
        paths.extend("maps/nz-"+part+name+".gz" for part in ("","skin-","addr-","detail-"))
    return paths


def current(root,source,algorithm,regions):
    manifest=root/"maps/nz-source.json"
    if not manifest.is_file():
        return False
    try:
        data=json.loads(manifest.read_bytes())
    except (ValueError,UnicodeError):
        return False
    return (data.get("osm")==source and data.get("algorithm")==algorithm and
            all((root/p).is_file() and data.get("files",{}).get(p)==digest_file(root/p) for p in files(regions)))


def region_digest(stage,name):
    parts=(stage/"maps"/("nz-"+name+".gz"),stage/"maps"/("nz-skin-"+name+".gz"),
           stage/".map-cache/nz"/(name+".meta.json"))
    if all(p.is_file() and p.stat().st_size for p in parts):
        return " ".join(digest_file(p) for p in parts)


def install(root,stage,source,algorithm,regions):
    # Check every output first. Publish the source receipt last, so an
    # interrupted replacement can never pass the next freshness check.
    receipt=dict(osm=source,algorithm=algorithm,files={})
    for path in files(regions):
        data=(stage/path).read_bytes()
        if path.endswith(".gz"):
            with gzip.open(stage/path) as decoded:
                while decoded.read(1024*1024):
                    pass
        receipt["files"][path]=hashlib.sha256(data).hexdigest()
    for path,digest in receipt["files"].items():
        if not (root/path).exists() or digest_file(root/path)!=digest:
            atomic(root/path,(stage/path).read_bytes())
    atomic(root/"maps/nz-source.json",json_bytes(receipt))


def ensure_base(root,pbf,report,force=False,region=None,offline=False):
    source=snapshot(pbf)
    algorithm=fingerprint(root)
    regions=[r["id"] for r in registry()]
    same=current(root,source,algorithm,regions)
    if not force and not region and same:
        report("基础路网、地表、地址和区域索引与本次 OSM 一致")
        return
    if region and not same:
        report("全国源或导入算法已变化，先更新所有大区以保持交界道路一致")
    stage=root/".map-cache"/"nz-base"/(source["sha256"][:16]+"-"+algorithm[:12])
    for folder in ("tools","src/data","src/js/world/road-network","maps",".map-cache/nz"):
        (stage/folder).mkdir(parents=True,exist_ok=True)
    decoder="src/js/world/road-network/061-japan.js"
    shutil.copyfile(root/decoder,stage/decoder)
    for script in INPUTS:
        shutil.copyfile(root/"tools"/script,stage/"tools"/script)
    report(f"全国路网 {source['timestamp']} · {source['sha256'][:12]} · 独立生成到 {stage}")
    python=root/".map-cache/nz-survey-build/bin/python" if getattr(sys,"frozen",False) else sys.executable
    if not Path(python).is_file():
        raise RuntimeError("请在游戏项目中先用 tools/nz-build-all.sh 安装全国路网生成依赖")
    def run(script,*args):
        cmd=[python,"tools/"+script+".py",*map(str,args)]
        subprocess.run(cmd,cwd=stage,check=True)
    def node(file,*args):
        subprocess.run(["node",file,*args],cwd=stage,check=True)
    reg="tools/nz-regions.json"
    pbf=pbf.resolve()
    terrain=Lock()
    def build_region(name):
        marker=stage/".map-cache"/"nz"/(name+".ready")
        pack=stage/"maps"/("nz-"+name+".gz")
        if not force and name!=region and marker.is_file() and marker.read_text()==region_digest(stage,name):
            report(f"{name} 已完成，复用本次全国源的区包")
            return
        marker.unlink(missing_ok=True)
        run("import-japan",pbf,"--pref",name,"--registry",reg)
        # Adjacent regions can request the same fallback DSM. Each terrain
        # process already downloads its distinct source tiles in parallel.
        with terrain:
            run("japan-terrain","--pref",name,"--registry",reg,"--reuse-from",root/"maps"/pack.name,
                *(["--offline"] if offline else []))
        if name=="auckland":
            run("import-auckland-survey","--cache",root/".map-cache/nz/auckland-2024",
                *(["--offline"] if offline else []))
        digest=region_digest(stage,name)
        if not digest:
            raise RuntimeError(f"{name} 的基础包、地表或元数据不完整")
        atomic(marker,digest.encode())
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(build_region,regions))
    run("import-japan",pbf,"--trunk","--registry",reg,"--output","maps/nz-trunk-nz.part.gz")
    run("japan-merge-trunk","--glob","nz-trunk-nz.part.gz","--out","nz-trunk.gz","--cache-dir","nz",
        "--id","nz-trunk","--expected-districts",len(regions))
    run("japan-terrain","--trunk","--registry",reg)
    run("build-city-detail","--source",pbf,*regions)
    run("build-nz-addresses",pbf,"--registry",reg)
    run("gen-nz-road-tags",pbf)
    run("gen-nz-sh-refs",pbf)
    # Administrative boundaries cross open water. Derive the actual land
    # outlines before generating the game streaming and menu index.
    run("nation-meta-polish","--registry",reg,"--source",pbf)
    for name in regions:
        marker=stage/".map-cache"/"nz"/(name+".ready")
        atomic(marker,region_digest(stage,name).encode())
    node("tools/japan-index.js","--registry",reg,"--out","src/data/nz.js")
    if digest_file(pbf)!=source["sha256"]:
        raise RuntimeError("全国源在生成时发生变化，未覆盖旧地图")
    subprocess.run(["node",root/"harness/nz-road-coordinates.js"],cwd=stage,check=True)
    install(root,stage,source,algorithm,regions)
