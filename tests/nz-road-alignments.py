"""Run with the NZ map importer environment."""
import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("road_import", ROOT / "tools/import-japan.py")
roads = importlib.util.module_from_spec(spec)
spec.loader.exec_module(roads)
from nz_alignments import apply_alignments, read_alignments


def example():
    return {57: dict(way=57, osmVersion=3, beforeXZ=[[0, 0], [10, 0], [20, 0]],
                     afterXZ=[[0, 0], [5, 4], [15, 4], [20, 0]])}


def road():
    return (57, "test", 6.8, 0, 5, False, 2, [(1, (0, 0)), (2, (10, 0)), (3, (20, 0))])


class AlignmentTests(unittest.TestCase):
    def setUp(self):
        roads.configure(ROOT / "tools/nz-regions.json")

    def test_insert_curve_and_keep_shared_endpoint(self):
        line = road()
        other = (91, "other", 6.8, 0, 5, False, 2, [(3, (20, 0)), (4, (30, 4))])
        rows = [line, other]
        apply_alignments(rows, example(), lambda msg: None)
        shaped = roads.connect_roads(rows)
        self.assertEqual([p[:2] for p in shaped[0][-1]], example()[57]["afterXZ"])
        self.assertGreater(shaped[0][-1][-1][3], 0)
        self.assertEqual(shaped[0][-1][-1][3], shaped[1][-1][0][3])

    def test_shared_interior_and_changed_source_are_protected(self):
        for rows in ([road(), (92, "", 6, 0, 5, False, 2, [(2, (10, 0)), (7, (7, 10))])],
                     [road()]):
            if len(rows) == 1:
                rows[0][7][1] = (2, (10, 1))
            before = rows[0][7].copy()
            logs = []
            apply_alignments(rows, example(), logs.append)
            self.assertEqual(rows[0][7], before)
            self.assertIn("needs review", logs[0])

    def test_no_pending_or_wrong_version_edits(self):
        self.assertIsInstance(read_alignments(), dict)
        nodes = [SimpleNamespace(ref=i, location=SimpleNamespace(valid=lambda: True)) for i in (1, 2, 3)]
        with patch('nz_alignments.read_alignments', side_effect=example), \
             patch.object(roads, 'world_points', return_value=[(0, 0), (10, 0), (20, 0)]):
            for version, tag in [(4, {}), (3, {'tunnel': 'yes'}), (3, {'bridge': 'yes'})]:
                reader = roads.JapanExtract('pref', {}, None, roads.box(-50, -50, 50, 50))
                reader.way(SimpleNamespace(nodes=nodes, id=57, tags={'highway': 'unclassified', **tag},
                                           version=version, is_closed=lambda: False))
                self.assertFalse(reader.alignments)
            roads.configure(ROOT / "tools/japan-prefectures.json")
            self.assertFalse(roads.JapanExtract('pref', {}, None, None).alignments)


if __name__ == '__main__':
    unittest.main()
