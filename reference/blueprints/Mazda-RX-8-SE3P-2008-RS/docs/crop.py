"""Extract the four views on the first sheet of Mazda 0310.pdf at 7 px/pt."""
from pathlib import Path
import pymupdf

root = Path(__file__).resolve().parents[1]
with pymupdf.open(root/'source-mazda-0310.pdf') as doc:
    page = doc[0]
    page.set_cropbox(page.mediabox)
    # The drawing extends outside the default CropBox. These crops retain
    # the original linework, lettering, ground plane and orientation.
    image = page.get_pixmap(matrix=pymupdf.Matrix(7,7), clip=pymupdf.Rect(173,425,645,695))
    for name,x0,y0,x1,y1 in [
        ('front',10,48,470,384), ('rear',10,550,470,880),
        ('side',592,62,1622,384), ('top',592,489,1622,932)
    ]:
        box = pymupdf.IRect(image.x+2*x0,image.y+2*y0,image.x+2*x1,image.y+2*y1)
        piece = pymupdf.Pixmap(image.colorspace,box)
        piece.copy(image,box)
        piece.save(root/(name+'.png'))
