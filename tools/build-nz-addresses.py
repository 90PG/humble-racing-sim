"""Build New Zealand nationwide exact street-address packs (NZAD v1) from OSM PBF.

Outputs (under maps/):
  - maps/nz-addr-<region>.gz : Per-region exact house-number binary packs (16 regions)
  - maps/nz-addr-index.gz    : Nationwide street -> region/suburb index for cross-region lookup

Usage:
  .map-cache/venv/bin/python tools/build-nz-addresses.py
  .map-cache/venv/bin/python tools/build-nz-addresses.py .map-cache/wellington/new-zealand-latest.osm.pbf
"""
import argparse
from collections import defaultdict
import gzip
import json
import math
from pathlib import Path
import re
import struct
import time

import osmium
from pyproj import Transformer
from shapely.geometry import Point, Polygon
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_REG = ROOT / "tools" / "nz-regions.json"
DEFAULT_PBF = ROOT / ".map-cache" / "wellington" / "new-zealand-latest.osm.pbf"
MAPS_DIR = ROOT / "maps"

# Numeric house number + optional short suffix (e.g. "169", "169A", "296B", "12-14").
NUM_RE = re.compile(r"^(\d+)(.*)$")


def encode_uvarint(n: int, out: bytearray) -> None:
    while n >= 0x80:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    out.append(n)


def zigzag(n: int) -> int:
    # 53-bit safe zigzag (matches JS decode using division/modulo instead of 32-bit bitwise ops).
    return (n * 2) if n >= 0 else (-n * 2 - 1)


def parse_housenumber(raw: str):
    s = " ".join(raw.strip().split())
    if not s or len(s) > 24:
        return None
    m = NUM_RE.match(s)
    if m:
        num = int(m.group(1))
        suf = m.group(2).strip()
        if num <= 999999 and len(suf) <= 10:
            return (num, suf, s)
    return (-1, s, s)


def load_regions(reg_path: Path, trunk_path: Path):
    cfg = json.loads(reg_path.read_text(encoding="utf-8"))
    proj_str = cfg["projection"]["proj"]
    by_name = {p["name"]: p["id"] for p in cfg["prefectures"]}
    order = [p["id"] for p in cfg["prefectures"]]

    raw = gzip.decompress(trunk_path.read_bytes())
    assert raw[:4] == b"RCPK", f"Expected RCPK in {trunk_path}"
    ml = struct.unpack_from("<I", raw, 8)[0]
    meta = json.loads(raw[12 : 12 + ml])

    regions = []
    for d in meta["districts"]:
        name, bbox, rings = d[0], d[1], d[2]
        rid = by_name.get(name)
        if not rid:
            continue
        polys = []
        for flat in rings:
            coords = [(flat[i], flat[i + 1]) for i in range(0, len(flat), 2)]
            if len(coords) >= 3:
                poly = Polygon(coords)
                if not poly.is_valid:
                    poly = poly.buffer(0)
                if not poly.is_empty:
                    polys.append(prep(poly))
        regions.append((rid, bbox, polys))
    return proj_str, order, regions


def classify_region(ix: int, iz: int, regions) -> str:
    pt = Point(ix, iz)
    for rid, b, polys in regions:
        if b[0] <= ix <= b[2] and b[1] <= iz <= b[3]:
            for p in polys:
                if p.contains(pt):
                    return rid
    # Fallback for coastal/island points just outside simplified polygon: nearest bbox.
    best_rid = regions[0][0]
    best_d2 = float("inf")
    for rid, b, _ in regions:
        dx = max(b[0] - ix, 0, ix - b[2])
        dz = max(b[1] - iz, 0, iz - b[3])
        d2 = dx * dx + dz * dz
        if d2 < best_d2:
            best_d2 = d2
            best_rid = rid
    return best_rid


def encode_region_pack(region_id: str, groups: dict) -> tuple[bytes, int, list]:
    """Encode a region's (street, suburb) -> [(hn, x, z, is_node), ...] into NZAD v1 bytes."""
    suburb_idx = {}
    suburbs = []
    streets_meta = []
    index_entries = []
    body = bytearray()
    total_addrs = 0

    for (street, suburb), raw_pts in sorted(groups.items()):
        # Deduplicate exact house numbers within (street, suburb); prefer OSM address nodes over ways.
        dedup = {}
        for hn, x, z, is_node in raw_pts:
            key = hn.upper()
            prev = dedup.get(key)
            if prev is None or (is_node and not prev[3]):
                dedup[key] = (hn, x, z, is_node)

        parsed = []
        for hn, x, z, _ in dedup.values():
            p = parse_housenumber(hn)
            if p is None:
                continue
            num, suf, label = p
            parsed.append((0 if num >= 0 else 1, num, suf.upper(), suf, label, x, z))
        if not parsed:
            continue
        parsed.sort()

        if suburb not in suburb_idx:
            suburb_idx[suburb] = len(suburbs)
            suburbs.append(suburb)
        sidx = suburb_idx[suburb]

        mid = parsed[len(parsed) // 2]
        rep_x, rep_z = mid[5], mid[6]
        off = len(body)
        streets_meta.append([street, sidx, off, len(parsed), rep_x, rep_z])
        index_entries.append((street, suburb, rep_x, rep_z))
        total_addrs += len(parsed)

        px = pz = pn = 0
        for kind, num, _suf_u, suf, label, x, z in parsed:
            if kind == 0 and not suf:
                encode_uvarint(zigzag(num - pn) << 1, body)
                pn = num
            elif kind == 0:
                encode_uvarint((zigzag(num - pn) << 2) | 1, body)
                pn = num
                sb = suf.encode("utf-8")
                encode_uvarint(len(sb), body)
                body.extend(sb)
            else:
                encode_uvarint(3, body)
                lb = label.encode("utf-8")
                encode_uvarint(len(lb), body)
                body.extend(lb)
            encode_uvarint(zigzag(x - px), body)
            encode_uvarint(zigzag(z - pz), body)
            px, pz = x, z

    meta = {
        "v": 1,
        "region": region_id,
        "suburbs": suburbs,
        "streets": streets_meta,
    }
    meta_bytes = json.dumps(meta, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    raw = b"NZAD" + struct.pack("<II", 1, len(meta_bytes)) + meta_bytes + bytes(body)
    return raw, total_addrs, index_entries


def build_addresses(pbf_path: Path, reg_path: Path, out_dir: Path) -> None:
    t0 = time.time()
    trunk_path = out_dir / "nz-trunk.gz"
    proj_str, region_order, regions = load_regions(reg_path, trunk_path)
    tr = Transformer.from_crs(4326, proj_str, always_xy=True)

    buckets = {rid: defaultdict(list) for rid in region_order}
    node_count = 0
    way_count = 0

    class Handler(osmium.SimpleHandler):
        def _record(self, tags, lon, lat, is_node):
            hn = tags.get("addr:housenumber")
            if not hn:
                return
            st = tags.get("addr:street")
            if not st:
                return
            st = " ".join(st.strip().split())
            if not st:
                return
            sub = (tags.get("addr:suburb") or tags.get("addr:city") or "").strip()
            x, y = tr.transform(lon, lat)
            if not (math.isfinite(x) and math.isfinite(y)):
                return
            ix, iz = round(x), round(-y)
            rid = classify_region(ix, iz, regions)
            buckets[rid][(st, sub)].append((hn, ix, iz, is_node))

        def node(self, n):
            nonlocal node_count
            if not n.tags:
                return
            if "addr:housenumber" in n.tags and "addr:street" in n.tags:
                self._record(n.tags, n.location.lon, n.location.lat, True)
                node_count += 1

        def way(self, w):
            nonlocal way_count
            if not w.tags:
                return
            if "addr:housenumber" in w.tags and "addr:street" in w.tags:
                sx = sy = cnt = 0
                for nd in w.nodes:
                    if nd.location.valid():
                        sx += nd.location.lon
                        sy += nd.location.lat
                        cnt += 1
                if cnt:
                    self._record(w.tags, sx / cnt, sy / cnt, False)
                    way_count += 1

    print(f"Scanning {pbf_path} (nodes + building ways)...")
    Handler().apply_file(str(pbf_path), locations=True, idx="flex_mem")
    print(f"Parsed {node_count:,} address nodes + {way_count:,} address ways in {time.time() - t0:.1f}s")

    out_dir.mkdir(parents=True, exist_ok=True)
    idx_suburb_map = {}
    idx_suburbs = []
    idx_streets = defaultdict(list)
    region_idx = {rid: i for i, rid in enumerate(region_order)}

    total_addrs = 0
    total_gz = 0
    for rid in region_order:
        raw, count, entries = encode_region_pack(rid, buckets[rid])
        gz = gzip.compress(raw, compresslevel=9, mtime=0)
        out_path = out_dir / f"nz-addr-{rid}.gz"
        tmp_path = out_path.with_suffix(".gz.tmp")
        tmp_path.write_bytes(gz)
        tmp_path.replace(out_path)

        total_addrs += count
        total_gz += len(gz)
        ridx = region_idx[rid]
        for st, sub, rx, rz in entries:
            if sub not in idx_suburb_map:
                idx_suburb_map[sub] = len(idx_suburbs)
                idx_suburbs.append(sub)
            idx_streets[st].extend((ridx, idx_suburb_map[sub], round(rx / 100), round(rz / 100)))
        print(f"  {out_path.name:28s} {count:7,d} addrs | {len(entries):5,d} streets | {len(gz)/1024:7.1f} KB gz")

    idx_payload = {
        "v": 1,
        "regions": region_order,
        "suburbs": idx_suburbs,
        "streets": [[st, refs] for st, refs in sorted(idx_streets.items())],
    }
    idx_raw = json.dumps(idx_payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    idx_gz = gzip.compress(idx_raw, compresslevel=9, mtime=0)
    idx_path = out_dir / "nz-addr-index.gz"
    idx_tmp = idx_path.with_suffix(".gz.tmp")
    idx_tmp.write_bytes(idx_gz)
    idx_tmp.replace(idx_path)

    print(
        f"  {idx_path.name:28s} {len(idx_streets):7,d} unique streets | {len(idx_gz)/1024:7.1f} KB gz"
    )
    print(
        f"Done in {time.time() - t0:.1f}s: {total_addrs:,} exact addresses across {len(region_order)} regions, "
        f"total {(total_gz + len(idx_gz))/1024/1024:.2f} MB gz"
    )


def main():
    parser = argparse.ArgumentParser(description="Build NZ exact street-address packs (NZAD v1)")
    parser.add_argument("pbf", nargs="?", type=Path, default=DEFAULT_PBF, help="New Zealand .osm.pbf")
    parser.add_argument("--registry", type=Path, default=DEFAULT_REG, help="NZ regions JSON")
    parser.add_argument("--out", type=Path, default=MAPS_DIR, help="Output maps directory")
    args = parser.parse_args()
    build_addresses(args.pbf, args.registry, args.out)


if __name__ == "__main__":
    main()
