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

from nz_portal_survey import XY, estimate_portal, terrain


def check_portal():
    x, z = -6656, 233984
    e, n = XY.transform(x, -z)
    a, b = round(e)-576, round(n)+576
    row, col = np.mgrid[:1152, :1152]
    path = [[x, z], [x+45, z]]
    for sign in (-1, 1):
        heights = 20 + sign*.04*(col+a+.5-e)
        # A return from the portal face or an isolated vehicle above the road
        # should not control the estimated longitudinal slope.
        heights[:, :581] += 8
        heights[:, 598:601] += 5
        result = estimate_portal((a, b, heights), path, 6)
        assert result and abs(result[0]-20) < .05 and abs(result[1]-sign*.04) < .001, result
    assert estimate_portal((a, b, heights), [[x, z]], 6) is None
    bank = heights + .32*(row-576)
    assert estimate_portal((a, b, bank), path, 6) is None
    heights[:, 540:615] = np.nan
    assert estimate_portal((a, b, heights), path, 6) is None
    assert terrain((a, b, heights), x, z) is None
    heights[:, 560:620] = 10
    assert terrain((a, b, heights), x, z)[3] is not None


check_portal()
print("Portal fits reject steep banks, missing data and short approaches")
