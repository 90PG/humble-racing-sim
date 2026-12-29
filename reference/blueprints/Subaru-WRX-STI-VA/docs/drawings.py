"""Reproduce the VA reference crops from the locally archived brochures and plan."""
import sys
from pathlib import Path

import pymupdf as fitz
from PIL import Image

sti = Path(__file__).resolve().parents[1]
s4 = sti.with_name('Subaru-WRX-VA')

# Rectangles are in original PDF points. No stretching, rotation or tracing.
for root, name, page, boxes in [
    (sti, 'sti', 32, [(185, 574, 266, 647), (287, 574, 358, 647), (375, 574, 535, 647)]),
    (s4, 's4', 48, [(137, 699, 218, 772), (239, 699, 310, 772), (327, 699, 487, 772)]),
]:
    (root/'photos').mkdir(exist_ok=True)
    if '--spec-sheets' in sys.argv:
        (root/'auxiliary').mkdir(exist_ok=True)
        # Alternate set kept separate from the original catalogue calibration.
        if root == sti:
            sheet = fitz.open(root/'docs/2015-international-WRX-STI.pdf')[13]
            boxes = [(820, 470, 907, 549), None, (914, 470, 1080, 549)]
            with Image.open(root/'source-type-s-25360.jpg') as source:
                source.crop((870, 450, 1240, 770)).save(root/'auxiliary/spec-rear.png')
        else:
            sheet = fitz.open(root/'docs/2014_8_wrx_s4_specifications.pdf')[0]
            boxes = [(111, 718, 199, 807), (221, 718, 299, 807), (318, 718, 493, 807)]
        prefix = 'auxiliary/spec-'
    else:
        doc = fitz.open(root/'docs'/f'201408_wrx_{name}.pdf')
        sheet = doc[-2]
        sheet.get_pixmap(matrix=fitz.Matrix(3, 3)).save(root/f'source-201408-p{page}.png')
        prefix = ''
    for view, box in zip(('front', 'rear', 'side'), boxes):
        if box:
            sheet.get_pixmap(matrix=fitz.Matrix(12, 12), clip=fitz.Rect(box)).save(root/f'{prefix}{view}.png')

    # Embedded press photos from Subaru Japan's launch release, page 1.
    press = fitz.open(root/'docs/20140825-release.pdf')
    images = sorted((im for im in press[0].get_image_info(xrefs=True) if im['width'] > 500),
                    key=lambda im: im['bbox'][0])
    for angle, im in zip(('front', 'rear'), images, strict=True):
        data = press.extract_image(im['xref'])
        (root/'photos'/f'launch-{angle}.{data["ext"]}').write_bytes(data['image'])

with Image.open(sti/'source-type-s-25360.jpg') as image:
    image.crop((17, 438, 858, 829)).save(sti/'top.png')
