"""NZ SH ref table generator: scan the NZ OSM PBF for trunk-class ways whose name does NOT carry
the state-highway number but whose ref= tag does (urban motorways: name="Auckland Northern
Motorway", ref="SH 1"). Emits src/data/nz-sh-refs.js — a compact way-id→SH-number table consumed
by 065-nz-highway.js at sign-generation time. Packs stay byte-identical (no re-download).
"""
import argparse
import json
import re
from pathlib import Path

import osmium

ROOT = Path(__file__).resolve().parent.parent
PBF = ROOT / ".map-cache/wellington/new-zealand-latest.osm.pbf"
OUT = ROOT / "src/data/nz-sh-refs.js"

TRUNK_KINDS = {"motorway", "trunk", "primary", "motorway_link", "trunk_link", "primary_link"}
REF_RE = re.compile(r"SH\s*(\d{1,2})", re.I)


class RefScan(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.refs = {}
        self.two_lane = set()

    def way(self, w):
        tags = w.tags
        kind = tags.get("highway", "").removesuffix("_link")
        if kind not in TRUNK_KINDS:
            return
        ref = tags.get("ref")
        if not ref:
            return
        m = REF_RE.search(ref)
        if not m:
            return
        # RCPK cannot distinguish an explicit three-lane road from the
        # shared importer's primary/trunk default. Only correct the latter
        # on SH35. Keep passing lanes, turning bays and mapped widths.
        if (m.group(1) == "35" and tags.get("highway") in ("primary", "trunk")
                and tags.get("oneway", "no") in ("no", "false", "0")
                and not any(tags.get(k) for k in ("junction", "width", "width:carriageway"))
                and not any(t.k == "lanes" or t.k.startswith("lanes:") or ":lanes" in t.k for t in tags)):
            self.two_lane.add(w.id)
        name = (tags.get("name") or "")
        if REF_RE.search(name):
            return  # 名字已带 SH 号——包 label 直接可生成路牌
        num = m.group(1)
        old = self.refs.get(w.id)
        if old is not None and old != num:
            # 同一 way 不会有两个号；不同分段冲突时取较小号（主干一致）
            self.refs[w.id] = min(old, num, key=int)
        else:
            self.refs[w.id] = num


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=PBF)
    args = parser.parse_args()
    scan = RefScan()
    scan.apply_file(str(args.source), locations=False, idx="sparse_mem_array")
    refs = scan.refs
    by_num = {}
    for wid, num in refs.items():
        by_num.setdefault(num, []).append(wid)
    for num in by_num:
        by_num[num].sort()
    # 紧凑编码：{号: [wayId…]}，运行时展开成 Set；wayId 用增量差分省字节
    delta = {num: [ids[0]] + [b - a for a, b in zip(ids, ids[1:])] for num, ids in sorted(by_num.items())}
    total = sum(len(v) for v in delta.values())
    body = json.dumps(delta, separators=(",", ":"))
    header = ("// —— NZ State Highway ref 对照表（tools/gen-nz-sh-refs.py 从 OSM PBF 生成，勿手改）——\n"
              "// 干线包 label 取 name（北岸高速等城市干线名字不含 SH 号），路牌生成（065-nz-highway）\n"
              "// 按 way id 查这里补 ref。编码：SH 号 → [首 wayId, 差分…]（升序差分，解压后即原 id 列表）。\n"
              f"const NZ_SH_REFS_RAW={body};\n"
              "const NZ_SH_REFS=(()=>{const out=new Map();for(const[num,arr]of Object.entries(NZ_SH_REFS_RAW)){"
              "let id=0;for(const d of arr){id+=d;out.set(id,num)}}return out})();\n")
    header += "const NZ_SH35_TWO_LANE=new Set(" + json.dumps(sorted(scan.two_lane), separators=(",", ":")) + ");\n"
    OUT.write_text(header, encoding="utf-8")
    print(f"{total} ways / {len(by_num)} routes → {OUT} ({OUT.stat().st_size/1024:.0f} KB)")
    for num in sorted(by_num, key=int):
        print(f"  SH {num}: {len(by_num[num])} ways")


if __name__ == "__main__":
    main()
