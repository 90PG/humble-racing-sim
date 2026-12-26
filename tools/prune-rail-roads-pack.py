"""Prune rail-only bridge service roads and their isolated bridge feeders in a built road pack.

Supports RCPK region packs (maps/nz-*.gz) and JSON Wellington city packs (src/data/wellington.gz).
Useful when the PBF and survey cache are absent: reuses baked geometry and elevations, reads only
OSM tags for bridge service candidates from the OSM API (or --tags-file), and applies the same
junction rule as tools/rail_road_filter.py using the pack's junction keys.
"""
import argparse
import gzip
import json
from pathlib import Path
import sys
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pack_codec  # noqa: E402
from rail_road_filter import drop_rail_road_feeders, rail_only_tags  # noqa: E402

OSM_WAYS_URL = "https://api.openstreetmap.org/api/0.6/ways.json?ways="


def fetch_tags(way_ids):
    tags = {}
    for start in range(0, len(way_ids), 50):
        chunk = [str(w) for w in way_ids[start:start + 50]]
        req = urllib.request.Request(OSM_WAYS_URL + ",".join(chunk),
                                     headers={"User-Agent": "racing-map-rail-filter/1.0"})
        with urllib.request.urlopen(req, timeout=60) as response:
            for element in json.load(response)["elements"]:
                tags[element["id"]] = element.get("tags", {})
    return tags


def load_pack(path):
    blob = gzip.decompress(path.read_bytes())
    if blob[:4] == b"RCPK":
        return "rcpk", blob[4], pack_codec.decode_pack(blob)
    return "json", 0, json.loads(blob)


def save_pack(path, fmt, version, data):
    if fmt == "rcpk":
        tmp = path.with_name(path.name + ".tmp")
        pack_codec.write_pack(tmp, data, block=pack_codec.BLOCK_SIZE if version == 2 else 0)
        tmp.replace(path)
    else:
        raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").encode("utf-8")
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
        tmp.replace(path)


def prune_pack(path, tags=None, service_rank=8, dry_run=False):
    path = Path(path)
    fmt, version, data = load_pack(path)
    roads_before = len(data["roads"])
    candidates = [r for r in data["roads"] if r[3] == 1 and r[4] == service_rank]
    if tags is None:
        tags = fetch_tags([r[0] for r in candidates])
    else:
        tags = {int(k): v for k, v in tags.items()}
    rail_rows = [r for r in candidates if rail_only_tags(tags.get(r[0], {}))]
    rail_ids = {r[0] for r in rail_rows}
    rail_nodes = {key for r in rail_rows for key in r[7][3::4] if key}
    rest = [r for r in data["roads"] if r[0] not in rail_ids]
    kept, feeder_dropped = drop_rail_road_feeders(
        rest, rail_nodes, service_rank, vertex_keys=lambda r: r[7][3::4])
    dropped = sorted(rail_ids | set(feeder_dropped))
    drop_set = set(dropped)
    if not dry_run and dropped:
        data["roads"] = [r for r in data["roads"] if r[0] not in drop_set]
        save_pack(path, fmt, version, data)
    return {"dropped": dropped, "railTagged": sorted(rail_ids),
            "feeders": sorted(feeder_dropped), "roadsBefore": roads_before,
            "roadsAfter": len(kept)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path)
    parser.add_argument("--tags-file", type=Path, help="JSON object mapping OSM way id to tags")
    parser.add_argument("--service-rank", type=int, default=8)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    tags = json.loads(args.tags_file.read_text(encoding="utf-8")) if args.tags_file else None
    print(json.dumps(prune_pack(args.pack, tags=tags, service_rank=args.service_rank,
                                dry_run=args.dry_run), ensure_ascii=False))


if __name__ == "__main__":
    main()
