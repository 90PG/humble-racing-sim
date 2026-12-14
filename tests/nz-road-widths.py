"""Run with the GIS environment used to produce the road width table."""
from pathlib import Path
import sys
import unittest

import numpy as np
from shapely import LineString

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from nz_road_widths import OFFSET, candidate, cross_section, measure, sample_tiles, stable_widths


class WidthTests(unittest.TestCase):
    def setUp(self):
        self.z = 15+.025*OFFSET
        self.rgb = np.full((3, len(OFFSET), 3), 105, dtype=np.uint8)

    def scan(self):
        return cross_section(self.rgb, self.z, self.z)

    def pave(self, width):
        self.rgb.fill(105)
        self.rgb[:, np.abs(OFFSET) > width/2] = [52, 93, 47]

    def test_clear_edges(self):
        for width in [3.4, 4.2, 5, 6, 7.4, 8.2]:
            self.pave(width)
            value, reason = self.scan()
            self.assertEqual(reason, "accepted")
            self.assertAlmostEqual(value, width, delta=.21)

    def test_paired_markings_and_unilateral_stripe(self):
        self.rgb[:, np.isclose(OFFSET, 2)] = 180
        self.assertEqual(self.scan(), (None, "ambiguous_edges"))
        self.rgb[:, np.isclose(OFFSET, -2)] = 180
        self.assertEqual(self.scan(), (4.3, "accepted"))

    def test_canopy_shadow_ditch_and_bank(self):
        self.pave(6)
        for x in (0, 1.8):
            surface = self.z.copy()
            surface[np.isclose(OFFSET, x)] += 1.5
            self.assertEqual(cross_section(self.rgb, self.z, surface)[1], "occluded")
        for delta in (-.35, .35):
            bank = self.z.copy()
            bank[OFFSET > 1.8] += delta
            self.assertEqual(cross_section(self.rgb, bank, bank)[1], "ditch_or_bank")
        self.rgb.fill(25)
        self.assertEqual(self.scan()[1], "uncertain_center")

    def test_missing_elevation_never_replaces_a_real_zero(self):
        self.pave(5)
        self.z.fill(0)
        self.assertEqual(self.scan()[1], "accepted")
        self.z[10] = np.nan
        self.assertEqual(self.scan()[1], "no_data")
        empty = sample_tiles([], OFFSET, OFFSET, 3)
        self.assertTrue(np.isnan(empty).all())

    def test_support_threshold_and_outliers(self):
        observations = [(d, 1744450+d, 5434050, 4.2) for d in range(0, 44, 4)]
        self.assertFalse(stable_widths(observations[:4]))
        self.assertFalse(stable_widths(observations[:3]+observations[-2:]))
        observations[4] = (*observations[4][:3], 8.5)
        kept = stable_widths(observations)
        self.assertEqual(len(kept), 10)
        self.assertTrue(all(w == 4.2 for _, _, w in kept))

    def test_explicit_width_structures_and_neighbouring_roads(self):
        tags = {"highway": "tertiary", "surface": "chipseal", "maxspeed": "80"}
        self.assertTrue(candidate(tags))
        for key, value in [("width", "6"), ("width:carriageway", "4.1"), ("bridge", "yes"),
                           ("tunnel", "yes"), ("junction", "roundabout"), ("lanes", "3")]:
            self.assertFalse(candidate({**tags, key: value}))
        lines = [LineString([(0, y), (100, y)]) for y in (0, 7)]
        result, stats = measure(lines, {0: 1}, (-1, -1, 101, 10), [], [], [])
        self.assertFalse(result)
        self.assertGreater(stats["junction_or_parallel"], 10)
        self.assertFalse(stats["no_data"])


if __name__ == "__main__":
    unittest.main()
