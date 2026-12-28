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

for code in TRIMS:
    if code != 'e90m3':
        add(code, directory(code), calibrations(code))
for name, (body, late, code) in variants.items():
    if body.endswith('Cabriolet'):
        add(code.lower(), root/name, view_scales(root/name))

print(json.dumps(dict(images=images, plates=plates), separators=(',', ':')))
