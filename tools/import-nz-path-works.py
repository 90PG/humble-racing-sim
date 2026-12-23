"""Build the visual path works layer from a complete-way OSM XML/PBF extract.
Melling sample: osmium getid -r local.osm w1452810522 w650364132 -o paths.osm
python3 tools/import-nz-path-works.py paths.osm 2026-12-22 > src/data/nz-path-works.js
"""
from datetime import date
import json
import subprocess
import sys
import xml.etree.ElementTree as ET

snapshot = date.fromisoformat(sys.argv[2]).isoformat()
data = subprocess.check_output(["osmium", "tags-filter", sys.argv[1],
                                "w/highway=construction", "w/construction", "-f", "osm"])
root = ET.fromstring(data)
nodes = {n.get("id"): [float(n.get("lon")), float(n.get("lat"))] for n in root.findall("node")}
paths = []
for way in root.findall("way"):
    tags = {t.get("k"): t.get("v") for t in way.findall("tag")}
    highway = tags.get("highway")
    work = tags.get("construction")
    kind = work if highway == "construction" else highway
    if not highway or (highway != "construction" and work in (None, "no")) or kind in ("steps", "platform", "elevator", "corridor"):
        continue
    if kind not in ("footway", "path", "cycleway", "pedestrian", "bridleway"):
        kind = "road"
    if tags.get("indoor") == "yes":
        continue
    if tags.get("area") == "yes":
        continue
    points = [nodes[n.get("ref")] for n in way.findall("nd")]
    if len(points) >= 2:
        paths.append(dict(id=int(way.get("id")), kind=kind,
                          elevated=any(tags.get(k, "no") != "no" for k in ("bridge", "tunnel")),
                          points=points))
print("// © OpenStreetMap contributors · ODbL 1.0 · tools/import-nz-path-works.py")
print(f'const NZ_WORKS_DATE="{snapshot}";')
print("const NZ_PATH_WORKS=" + json.dumps(paths, separators=(",", ":")) + ";")
