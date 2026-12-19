"""Reproduce the VA reference crops from the locally archived brochures and plan."""
from pathlib import Path

import fitz
from PIL import Image

sti = Path(__file__).resolve().parents[1]
s4 = sti.with_name('Subaru-WRX-VA')

# Rectangles are in original PDF points. No stretching, rotation or tracing.
for root, name, page, boxes in [
    (sti, 'sti', 32, [(185, 574, 266, 647), (287, 574, 358, 647), (375, 574, 535, 647)]),
    (s4, 's4', 48, [(137, 699, 218, 772), (239, 699, 310, 772), (327, 699, 487, 772)]),
]:
    doc = fitz.open(root/'docs'/f'201408_wrx_{name}.pdf')
    sheet = doc[-2]
    sheet.get_pixmap(matrix=fitz.Matrix(3, 3)).save(root/f'source-201408-p{page}.png')
    for view, box in zip(('front', 'rear', 'side'), boxes):
        sheet.get_pixmap(matrix=fitz.Matrix(12, 12), clip=fitz.Rect(box)).save(root/f'{view}.png')

    # Embedded press photos from Subaru Japan's launch release, page 1.
    press = fitz.open(root/'docs/20140825-release.pdf')
    images = sorted((im for im in press[0].get_image_info(xrefs=True) if im['width'] > 500),
                    key=lambda im: im['bbox'][0])
    for angle, im in zip(('front', 'rear'), images, strict=True):
        data = press.extract_image(im['xref'])
        (root/'photos'/f'launch-{angle}.{data["ext"]}').write_bytes(data['image'])

with Image.open(sti/'source-type-s-25360.jpg') as image:
    image.crop((17, 438, 858, 829)).save(sti/'top.png')
