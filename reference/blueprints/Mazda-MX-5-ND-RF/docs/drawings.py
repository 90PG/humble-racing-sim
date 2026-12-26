"""Mazda Japan 2024 specification p.12. Keep all elevations at 8 px/pt."""
from pathlib import Path
import pymupdf

root = Path(__file__).resolve().parents[1]
boxes = dict(front=(137,450,269,550),rear=(565,450,700,550),side=(290,450,535,550),top=(290,320,535,435))
fabric = dict(front=(137,194,269,294),rear=(565,194,700,294),side=(290,194,535,294),top=(290,63,535,178))
with pymupdf.open(root/'docs/jp-2024.pdf') as pdf:
    page = pdf[11]
    def render(name,clip=None):
        pix = page.get_pixmap(clip=clip,matrix=pymupdf.Matrix(8,8))
        pix.save(root/(name+'.png'))
    render('source-mazda-2024')
    for name,box in boxes.items():
        render(name,box)
        render('docs/canvas-'+name,fabric[name])

# Official GT Sport press photographs, used exclusively for local comparison.
with pymupdf.open(root/'docs/uk-2019.pdf') as pdf:
    for page,name in [(4,'open-rear'),(7,'quarter'),(10,'opening'),(48,'fabric')]:
        ref = pdf[page-1].get_images()[0][0]
        image = pdf.extract_image(ref)
        assert image['ext']=='jpeg'
        (root/'photos'/(name+'.jpg')).write_bytes(image['image'])
