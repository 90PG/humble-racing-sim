"""Regression tests for keeping rail-only tracks and isolated bridge feeders out of car roads."""
import gzip
import json
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import pack_codec  # noqa: E402
from rail_road_filter import drop_rail_road_feeders, rail_only_tags  # noqa: E402
import importlib.util  # noqa: E402

spec = importlib.util.spec_from_file_location("prune_rail_roads_pack", ROOT / "tools/prune-rail-roads-pack.py")
prune_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prune_module)


def check_tags():
    assert rail_only_tags({"highway": "service", "railway": "rail", "bridge": "yes"})
    assert rail_only_tags({"highway": "service", "railway": "narrow_gauge"})
    assert rail_only_tags({"highway": "service", "railway": "tram", "service": "spur"})
    # Dual-use road-rail bridges, named public roads on rail corridors and boat slipways stay car roads.
    assert not rail_only_tags({"highway": "unclassified", "railway": "rail", "name": "Hindon Road-Rail Bridge"})
    assert not rail_only_tags({"highway": "unclassified", "railway": "rail", "service": "spur"})
    assert not rail_only_tags({"highway": "service", "railway": "rail", "service": "yard", "leisure": "slipway"})
    assert not rail_only_tags({"highway": "service", "bridge": "yes"})
    assert not rail_only_tags({"highway": "service", "railway": "tram"})
    assert not rail_only_tags({"highway": "residential", "railway": "crossing"})


def row(way, structure, rank, keys):
    vertices = [(key, (key * 10.0, 0.0)) for key in keys]
    return (way, "road", 3.6, structure, rank, 0, 1, vertices)


def check_graph():
    roads = [
        row(102, 13.0, 8, [20, 30]),         # untagged curved bridge feeder to rail node 20
        row(103, 0.0, 8, [30, 40]),          # ground service road sharing the feeder start
        row(104, 4.4, 8, [50, 60]),          # independent ferry linkspan
        row(105, 0.0, 8, [70, 71]),          # ground road ending at a level-crossing rail node
        row(106, 5.0, 8, [80, 90]),          # bridge service ending on a shared car node
        row(107, 5.0, 8, [81, 91]),          # second car road also using node 81
    ]
    kept, dropped = drop_rail_road_feeders(roads, {10, 20, 70}, 8)
    assert dropped == [102], (kept, dropped)
    assert {r[0] for r in kept} == {103, 104, 105, 106, 107}


def pack_row(way, structure, rank, xs, keys):
    pts = []
    for x, key in zip(xs, keys):
        pts.extend([x, -100, 5.0, key])
    return [way, 0, 3.6, structure, rank, 0, 1, pts]


def check_pack_rebuild():
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "test.gz"
        data = {
            "v": 1, "id": "test", "names": ["road"],
            "roads": [
                pack_row(101, 1, 8, [0, 50], [100, 200]),     # rail-tagged bridge service
                pack_row(102, 1, 8, [50, 90], [200, 300]),    # untagged bridge feeder sharing 200
                pack_row(103, 0, 8, [90, 120], [300, 400]),   # ground service road at 300
                pack_row(104, 1, 8, [500, 560], [500, 600]),  # independent linkspan
            ],
            "buildings": [[1, 2, 3, 4, 5, 0]],
        }
        pack_codec.write_pack(path, data)
        before = path.read_bytes()
        tags = {
            "101": {"highway": "service", "railway": "rail", "bridge": "yes"},
            "102": {"highway": "service", "bridge": "yes"},
            "103": {"highway": "service"},
            "104": {"highway": "service", "bridge": "yes"},
        }
        dry = prune_module.prune_pack(path, tags=tags, dry_run=True)
        assert dry["dropped"] == [101, 102], dry
        assert path.read_bytes() == before
        real = prune_module.prune_pack(path, tags=tags)
        assert real["dropped"] == [101, 102] and real["roadsAfter"] == 2, real
        packed = pack_codec.decode_pack(gzip.decompress(path.read_bytes()))
        assert [r[0] for r in packed["roads"]] == [103, 104]
        assert packed["roads"][0][7] == data["roads"][2][7]
        assert packed["buildings"] == data["buildings"]

        city_path = Path(tmp) / "city.gz"
        city_data = {"names": ["road"], "roads": [pack_row(w, s, r, xs, ks) for w, s, r, xs, ks in [
            (101, 1, 8, [0, 50], [100, 200]), (102, 1, 8, [50, 90], [200, 300]),
            (103, 0, 8, [90, 120], [300, 400]), (104, 1, 8, [500, 560], [500, 600])]],
            "buildings": []}
        city_raw = json.dumps(city_data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").encode()
        city_path.write_bytes(gzip.compress(city_raw, mtime=0))
        prune_module.prune_pack(city_path, tags=tags)
        city_after = json.loads(gzip.decompress(city_path.read_bytes()))
        assert [r[0] for r in city_after["roads"]] == [103, 104]


if __name__ == "__main__":
    check_tags()
    check_graph()
    check_pack_rebuild()
    print("rail-road filter and pack rebuild OK")
