"""Embed the exact plates and pixel/mm transforms used by the Blender checks."""
import base64
import json
from pathlib import Path
import sys

here = Path(__file__).resolve()
root = here.parents[3]
sys.path[:0] = [str(here.parents[1]), str(root/'BMW-E46-330Ci/docs')]
from e9x_refs import TRIMS, directory, calibrations
from e46_refs import variants, view_scales

images = []
plates = {}

def add(code, folder, views):
    plates[code] = {}
    for view, x, y, scale in views:
        image = base64.b64encode((folder/(view+'.png')).read_bytes()).decode('ascii')
        if image not in images:
            images.append(image)
        plates[code][view] = [images.index(image), x, y, scale]

# The pre-LCI saloons use the four views and overhang in E90-335i/docs/model.py.
add('e90', root/'BMW-E90-335i', [
    ('front',423,540,618/1817), ('rear',418,568,608/1817),
    ('side',907,535,940/2760), ('top',187+2135*1519/4520,389,1519/4520)])
plates['e90323'] = plates['e90']
for code in TRIMS:
    add(code, directory(code), calibrations(code))
for name, (body, late, code) in variants.items():
    if body.endswith('Cabriolet'):
        add(code.lower(), root/name, view_scales(root/name))

print(json.dumps(dict(images=images, plates=plates), separators=(',', ':')))
