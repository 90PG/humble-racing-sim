"""Keep OSM distinctions that the shared eight-field road format cannot encode."""
import argparse
import json
from pathlib import Path
import re

import osmium


class RoadTags(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.passages = set()
        self.covered = set()
        self.roundabouts = set()
        self.inclines = {}
        self.heights = {}

    def way(self, way):
        tags = way.tags
        if not tags.get("highway"):
            return
        if tags.get("tunnel") == "building_passage":
            self.passages.add(way.id)
        elif tags.get("tunnel") not in (None, "no"):
            if tags.get("covered") == "yes":
                self.covered.add(way.id)
            # Sign depends on way direction. Use the magnitude as the allowed
            # grade, keeping the actual direction from the endpoint heights.
            match = re.fullmatch(r"[+-]?(\d+(?:\.\d+)?)\s*%", tags.get("incline", "").strip())
            if match and 0 < float(match[1]) <= 35:
                self.inclines[way.id] = round(float(match[1]) / 100, 5)
            for key in ("maxheight:physical", "maxheight"):
                match = re.fullmatch(r"(\d+(?:\.\d+)?)\s*m?", tags.get(key, "").strip())
                if match and 1.8 <= float(match[1]) <= 9:
                    self.heights[way.id] = [float(match[1]), key == "maxheight:physical"]
                    break
        if tags.get("junction") in ("roundabout", "circular"):
            self.roundabouts.add(way.id)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=Path("src/data/nz-road-tags.js"))
    args = parser.parse_args()
    tags = RoadTags()
    tags.apply_file(str(args.source), locations=False)
    lines = ["// Generated from OpenStreetMap by tools/gen-nz-road-tags.py."]
    for name, ways in (("NZ_BUILDING_PASSAGES", tags.passages), ("NZ_COVERED_WAYS", tags.covered),
                       ("NZ_ROUNDABOUTS", tags.roundabouts)):
        print(name, len(ways))
        lines.append(f"const {name}=new Set({json.dumps(sorted(ways), separators=(',', ':'))});")
    inclines = json.dumps(tags.inclines, sort_keys=True, separators=(",", ":"))
    lines.append(f"const NZ_TUNNEL_INCLINES={inclines};")
    heights = json.dumps(tags.heights, sort_keys=True, separators=(",", ":"))
    lines.append(f"const NZ_TUNNEL_HEIGHTS={heights};")
    args.output.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
