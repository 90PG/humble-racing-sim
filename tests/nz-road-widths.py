"""Run with the GIS environment used to produce the road width table."""
from pathlib import Path
import sys
import unittest

import numpy as np
from shapely import LineString

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from nz_road_widths import OFFSET, candidate, cross_section, measure, sample_tiles, stable_widths
from nz_roads import Way, width_candidates, width_exclusion
from nz_markings import Corridor, visible_segments
from collections import Counter
from unittest.mock import patch


class WidthTests(unittest.TestCase):
    def setUp(self):
        self.z = 15+.025*OFFSET
        self.rgb = np.full((3, len(OFFSET), 3), 105, dtype=np.uint8)

    def scan(self):
        return cross_section(self.rgb, self.z, self.z)

    def test_width_fallback_is_recorded_for_the_correct_way(self):
        short=Way(100,LineString([(0,0),(20,0)]),{"highway":"primary"})
        explicit=Way(101,short.line,{"highway":"primary","width":"6.5"})
        other=Way(102,LineString([(0,30),(88,30)]),{"highway":"primary"})
        self.assertEqual(width_exclusion(short),"short_way")
        self.assertEqual(width_exclusion(explicit),"mapped_width")
        ways=[short,explicit,other]
        audit={}
        _,stats=measure(*width_candidates(ways),(-1,-1,90,40),[],[],[],ways,audit)
        self.assertEqual(set(audit),{102})
        self.assertEqual(audit[102]["no_data"],stats["no_data"])
        self.assertGreater(stats["no_data"],0)

    def pave(self, width):
        self.rgb.fill(105)
        self.rgb[:, np.abs(OFFSET) > width/2] = [52, 93, 47]

    def test_clear_edges(self):
        for width in [3.4, 4.2, 5, 6, 7.4, 8.2]:
            self.pave(width)
            value, reason = self.scan()
            self.assertEqual(reason, "accepted")
            self.assertAlmostEqual(value, width, delta=.21)

    def test_wide_deck_uses_outer_marks_not_a_lane_divider_or_riverbed(self):
        offset=np.arange(-52,53)*.2
        rgb=np.full((3,len(offset),3),100,dtype=np.uint8)
        rgb[:,np.isclose(abs(offset),1.8)]=220
        top=22+offset*.02
        low=9+abs(offset)*.6
        def scan(deck):
            return cross_section(rgb,low,top,offsets=offset,nominal=11,deck=deck)
        self.assertEqual(scan(True)[1],"ambiguous_edges")
        rgb[:,np.isclose(abs(offset),5.4)]=205
        self.assertEqual(scan(True),(11.1,"accepted"))
        self.assertEqual(scan(False)[1],"occluded")
        top[len(top)//2]+=2
        self.assertIsNone(scan(True)[0])

    def test_separate_parallel_carriageways_still_allow_measurements(self):
        road=Way(1,LineString([(0,0),(120,0)]),dict(highway="motorway",lanes="2"))
        for gap,accepted in [(9.9,True),(8,False)]:
            parallel=Way(2,LineString([(120,gap),(0,gap)]),dict(highway="motorway",lanes="3"))
            ways=[road,parallel]
            result,stats=measure(*width_candidates(ways),(-1,-1,121,18),[],[],[],ways)
            self.assertEqual(stats["no_data"]>0,accepted)
            self.assertEqual(stats["junction_or_parallel"]>0,not accepted)
            self.assertFalse(result)

    def test_only_the_visible_deck_gets_a_stripe_or_section(self):
        roads=[Way(1,LineString([(-80,0),(80,0)]),dict(highway="primary")),
               Way(2,LineString([(0,-80),(0,80)]),dict(highway="motorway",bridge="yes",layer="1",lanes="2")),
               Way(3,LineString([(-80,20),(80,20)]),dict(highway="primary",bridge="yes",layer="2")),
               Way(4,LineString([(-80,40),(80,40)]),dict(highway="motorway",tunnel="yes")),
               Way(5,LineString([(-80,60),(80,60)]),dict(highway="primary",covered="yes"))]
        lines,ids=width_candidates(roads)
        self.assertEqual(set(ids.values()),{1,2,3})
        c=Corridor(roads)
        self.assertIsNone(c.owner(LineString([(-12,0),(1,0)])))
        self.assertEqual(c.owner(LineString([(-23,0),(-13,0)])),1)
        self.assertIsNone(c.owner(LineString([(0,17),(0,22)])))
        stripe=LineString([(0,-6),(0,6)])
        self.assertEqual(c.owner(stripe),2)
        self.assertEqual(c.owner(LineString([(-6,20),(6,20)])),3)
        self.assertIsNone(c.owner(lines[3]))
        self.assertIsNone(c.owner(lines[4]))
        def sample(layer,x,y,bands):
            return np.full((*x.shape,1),layer,dtype=float)
        with patch("nz_markings.sample_tiles",side_effect=sample):
            kept=visible_segments([(1,stripe,12,0,90),(2,stripe,12,0,90)],3,22,Counter(),c.decks)
            self.assertEqual([p[0] for p in kept],[2])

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
