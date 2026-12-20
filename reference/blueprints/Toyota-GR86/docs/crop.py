"""Crop the archived full-size 86 drawings without resampling or stretching."""
from pathlib import Path

from PIL import Image

base = Path(__file__).resolve().parents[2]


def split(model, source, size, **boxes):
    folder = base/model
    with Image.open(folder/source) as original:
        if original.size != size:
            raise ValueError(f'{source} is {original.size}, expected {size}')
        for name, box in boxes.items():
            original.crop(box).convert('RGB').save(folder/(name+'.png'))


split('Toyota-GT86', 'source-outlines-29192.gif', (871, 650),
      front=(0, 287, 420, 578), side=(0, 0, 871, 286), rear=(451, 287, 871, 578))
split('Toyota-GT86', 'source-outlines-31840.png', (448, 448), top=(22, 218, 274, 337))
split('Toyota-GR86', 'source-the-blueprints-23272.jpg', (550, 389),
      front=(367, 26, 541, 160), side=(26, 26, 371, 160),
      rear=(367, 204, 541, 338), top=(26, 185, 371, 356))
