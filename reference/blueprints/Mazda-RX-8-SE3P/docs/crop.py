"""Mazda Technical Review 21 (2003), no. 007, p.39 Fig.1. Native pixels."""
from io import BytesIO
from pathlib import Path

import pymupdf
from PIL import Image

from versions import drawing_2003

root = Path(__file__).resolve().parents[1]
with pymupdf.open(root/'source-mazda-2003-no007.pdf') as doc:
    raw = doc.extract_image(doc[1].get_images()[0][0])
    image = Image.open(BytesIO(raw['image'])).convert('RGB')
    assert image.size == (253,336)
    for name,(box,*_) in drawing_2003.items():
        image.crop(box).save(root/(name+'.png'))
