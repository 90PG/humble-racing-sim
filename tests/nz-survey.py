"""Run with .map-cache/venv/bin/python tests/nz-survey.py. No network needed."""
import importlib.util
from pathlib import Path
import sys

import numpy as np

TOOLS = Path(__file__).resolve().parents[1] / "tools"
sys.path.insert(0, str(TOOLS))
spec = importlib.util.spec_from_file_location("survey", TOOLS / "import-auckland-survey.py")
survey = importlib.util.module_from_spec(spec)
spec.loader.exec_module(survey)


def check_deck(angle, origin, reverse):
    along = np.array([np.cos(angle), np.sin(angle)])
    side = np.array([-along[1], along[0]])
    station = np.linspace(-50, 50, 21)
    if reverse:
        station = station[::-1]
    x, z = origin[:, None] + along[:, None] * station

    def raster(cache, kind, x, z, median=False):
        dx, dz = x-origin[0], z-origin[1]
        run = dx*along[0]+dz*along[1]
        across = dx*side[0]+dz*side[1]
        if kind == "dem":
            return np.full_like(x, -1.)
        paved = 40 + run*.045
        # Overhead steel, vehicles in one lane, then water at the edge.
        surface = np.where(np.abs(run) < 2, 58., paved + (across > 1)*2.)
        return np.where(np.abs(across) > 6, -1., surface)

    survey.heights = raster
    bridge = np.ones(len(x), dtype=bool)
    bridge[[0, -1]] = False
    ground, deck = survey.sample_roads(None, None, x, z, bridge,
                                     starts=np.array([0, len(x)]), widths=np.array([13.]))
    assert np.all(ground == -1) and np.isnan(deck[~bridge]).all()
    np.testing.assert_allclose(deck[bridge], 40+station[bridge]*.045, atol=.15)


for theta in (0., .37, np.pi/2, 2.87):
    for backwards in (False, True):
        check_deck(theta, np.array([1000., -2500.])*theta, backwards)
print("Surveyed bridge profiles independent of position, heading and way direction")

# Through-portal measurements now live in tools/nz-tunnel-fit.mjs and
# are exercised by tests/nz-tunnel-survey.test.mjs.
def check_blind_tunnel(reverse):
    def sampler(cache, origin, x, z, bridge, **kwargs):
        return np.where(x <= 0, 50., 85.), np.full(len(x), np.nan)

    tunnel = [[0, 0, 0, 1], [30, 0, 0, 0]]
    rows = [[10, 0, 4, 0, 8, 0, 1, [[-40, 0, 0, 0], [0, 0, 0, 1]]],
            [11, 0, 4, -1, 8, 0, 1, tunnel[::-1] if reverse else tunnel]]
    survey.fit_road_heights(rows, {}, None, None, sampler=sampler)
    for road in rows:
        np.testing.assert_allclose([p[2] for p in road[7]], 50., atol=.02)


for reverse in (False, True):
    check_blind_tunnel(reverse)
print("Blind tunnel endpoints do not follow the terrain above them")
