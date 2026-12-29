"""Reviewed horizontal corrections for NZ minor roads before graph subdivision."""
from collections import Counter
import json
import math
from pathlib import Path


def read_alignments():
    data = json.loads(Path(__file__).with_name("nz-road-alignments.json").read_text())
    if data["version"] != 1:
        raise ValueError("Unknown NZ alignment version")
    rules = {}
    for rule in data["alignments"]:
        way = rule["way"]
        if way in rules or not rule["evidence"] or rule["confidence"] != "reviewed":
            raise ValueError(f"Invalid alignment review for {way}")
        for coords in (rule["beforeXZ"], rule["afterXZ"]):
            if len(coords) < 2 or any(len(p) != 2 or not all(map(math.isfinite, p)) for p in coords):
                raise ValueError(f"Invalid alignment for {way}")
        rules[way] = rule
    return rules


def apply_alignments(roads, rules, report=print):
    if not rules:
        return
    refs = Counter(key for *_, vertices in roads for key, _ in vertices)
    for way, _, _, height, rank, _, _, points in roads:
        rule = rules.get(way)
        if not rule:
            continue
        before, after = rule["beforeXZ"], rule["afterXZ"]
        current = [[round(x, 1), round(z, 1)] for _, (x, z) in points]
        if current == after:
            continue
        # Keep the original OSM endpoints. Replacing internal vertices is
        # safe only if none of them is shared with another arm of the graph.
        if (height or rank < 5 or current != before or before[0] != after[0]
                or before[-1] != after[-1] or any(refs[key] != 1 for key, _ in points[1:-1])
                or any(math.dist(a, b) < 2.5 for a, b in zip(after, after[1:]))):
            report(f"NZ alignment needs review: {way}")
            continue
        # Tuple keys cannot collide with numeric OSM node identifiers.
        points[1:-1] = [((way, i), tuple(p)) for i, p in enumerate(after[1:-1])]
        report(f"Applied NZ alignment: {way}")
