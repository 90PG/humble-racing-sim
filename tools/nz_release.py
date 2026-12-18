"""Assemble only game assets into a reproducible NZ map archive."""
import gzip
import hashlib
import json
from pathlib import Path
import re
import tempfile
from zipfile import ZipFile, ZipInfo

from nz_linz import registry
from nz_coverage import fine_grid
from nz_roads import json_bytes
from nz_survey_store import checksum
from nz_streets import ALGORITHM as STREET_ALGORITHM, FORMAT as STREET_FORMAT


def release_files(folder, store):
    regions = [r["id"] for r in registry()]
    names = {"nz-trunk", "nz-dem-900", "nz-streets", "nz-rail", "nz-addr-index"}
    for region in regions:
        names.update("nz-"+part+region for part in ("", "addr-", "detail-"))
        for part in ("skin-", "dem-"):
            name = "nz-"+part+region
            if (folder/(name+".gz")).is_file():
                names.add(name)
    names.update(row[0] for row in store.db.execute("SELECT block FROM tiles UNION SELECT block FROM profiles"))
    for tile in folder.glob("nz-fine-*.gz"):
        if not re.fullmatch(r"nz-fine-\d+-\d+",tile.stem):
            raise ValueError("局部地形区块名称异常 "+tile.name)
        names.add(tile.stem)
    if not all(re.fullmatch(r"nz-[a-z0-9-]+", name) for name in names):
        raise ValueError("发现非法地图包名称")
    files = [Path(name+".gz") for name in names]
    if (folder/"nz-source.json").is_file():
        files.append(Path("nz-source.json"))
    corridor = Path("nz-corr/manifest.json")
    if (folder/corridor).is_file():
        files.append(corridor)
        for tile in json.loads((folder/corridor).read_bytes())["tiles"].values():
            if not re.fullmatch(r"tiles/[\w-]+\.gz", tile["url"]):
                raise ValueError("地形走廊文件路径异常")
            files.append(corridor.parent/tile["url"])
    missing = [str(p) for p in files if not (folder/p).is_file()]
    if missing:
        raise ValueError("全国游戏包缺少文件，请先构建基础包 " + ", ".join(sorted(missing)[:8]))
    return sorted(set(files))


def release(folder, destination, store, version, report=print):
    store.pack(folder, report, verify=True)
    street = store.block("nz-streets")
    if street["format"] != STREET_FORMAT or street["algorithm"] != STREET_ALGORITHM:
        raise ValueError("街道设施版本过期，请先运行 streets")
    files = release_files(folder, store)
    expected={}
    profiles = Path("nz-road-profiles/index.json")
    if (folder/profiles).is_file():
        raw = (folder/profiles).read_bytes()
        plan = json.loads(raw)
        region_ids = [r["id"] for r in registry()]
        if plan.get("format") != "NZP1" or not plan.get("regions") or not set(plan["regions"]) <= set(region_ids):
            raise ValueError("道路高程包格式错误")
        source = Path(__file__).resolve().parent.parent/"src/data/nz-dem-index.json"
        hashes = [checksum(source.read_bytes())]
        hashes.extend(checksum((folder/f"nz-{r}.gz").read_bytes()) for r in region_ids)
        if checksum(json.dumps(hashes, separators=(",", ":")).encode()) != plan.get("inputs"):
            raise ValueError("道路高程包与路网或地形版本不一致，请运行 node tools/nz-road-profiles.mjs")
        files.append(profiles)
        expected["maps/"+profiles.as_posix()] = checksum(raw)
        for region in plan["regions"].values():
            for tile in region["chunks"]:
                sha = tile["hash"]
                if not re.fullmatch(r"[0-9a-f]{64}", sha):
                    raise ValueError("道路高程图块名称异常")
                item = profiles.parent/(sha+".gz")
                files.append(item)
                expected["maps/"+item.as_posix()] = sha
    receipt=folder/"nz-source.json"
    if receipt.is_file():
        base=json.loads(receipt.read_bytes())
        expected.update({f:sha for f,sha in base["files"].items() if f.startswith("maps/")})
        if not expected.keys()<=set("maps/"+f.as_posix() for f in files):
            raise ValueError("基础包与全国来源记录不一致")
    terrain=Path("nz-dem8/index.json")
    if (folder/terrain).is_file():
        dem=json.loads((folder/terrain).read_bytes())
        source=folder.parent/"src/data/nz-dem-index.json"
        if source.is_file() and checksum(source.read_bytes())!=dem["source"]:
            raise ValueError("离线地形与全国高程索引不一致，请运行 terrain")
        files.append(terrain)
        for key,(sha,revision) in sorted(dem["files"].items()):
            if not re.fullmatch(r"[A-Z]{2}\d{2}-\d{1,2}",key):
                raise ValueError("离线地形文件路径异常")
            block=terrain.parent/(key+".gz")
            rev=block.with_suffix(".gz.rev")
            files.extend((block,rev))
            expected["maps/"+block.as_posix()]=sha
            expected["maps/"+rev.as_posix()]=checksum(revision.encode())
    status = store.status()
    manifest = dict(format="NZMAP1", builder=version, regions=len(registry()), streets=street["stats"],
                    streetSourceSha256=street["osmSha256"], surveyTiles=status["tiles"],
                    attribution=["© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright",
                                 "Toitū Te Whenua LINZ and regional providers, CC BY 4.0, https://data.linz.govt.nz/",
                                 "Derived geometry. Individual survey credits are included in each survey pack."],
                    files={})
    destination.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=destination) as tmp:
        archive = Path(tmp)/"nz-map.zip"
        with ZipFile(archive, "w") as bundle:
            for path in files:
                source = folder/path
                if source.resolve() != folder.resolve()/path:
                    raise ValueError(f"地图包不应指向外部文件 {path}")
                data = source.read_bytes()
                if path.name.startswith("nz-fine-"):
                    fine_grid(path, gzip.decompress(data))
                elif path.suffix == ".gz":
                    with gzip.open(source, "rb") as decoded:
                        while decoded.read(1024*1024):
                            pass  # Check CRC and end of stream without retaining a whole region.
                name = "maps/"+path.as_posix()
                manifest["files"][name] = dict(bytes=len(data), sha256=checksum(data))
                if name in expected and manifest["files"][name]["sha256"]!=expected[name]:
                    raise ValueError(f"来源校验失败 {name}")
                bundle.writestr(ZipInfo(name), data)
            manifest["revision"] = checksum(json_bytes(manifest))[:16]
            bundle.writestr(ZipInfo("nz-map.json"), json.dumps(
                manifest, sort_keys=True, ensure_ascii=False, indent=2).encode("utf-8"))
        with ZipFile(archive) as bundle:
            for name, entry in manifest["files"].items():
                if checksum(bundle.read(name)) != entry["sha256"]:
                    raise ValueError(f"归档校验失败 {name}")
        target = destination/f"nz-map-{manifest['revision']}.zip"
        archive.replace(target)
    with target.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    report(f"生成全国游戏地图包 {target}，{len(files)} 个文件，{target.stat().st_size/1048576:.1f} MiB")
    report(f"SHA-256 {digest}")
    return target
