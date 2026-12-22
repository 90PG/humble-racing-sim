"""Render the factory vector elevations, retaining the original aspect ratios.
From the project root: python3 reference/blueprints/Mazda-MX-5-NC1/docs/drawings.py
Only the soft-top row in each Japanese document is applicable.
"""
from pathlib import Path

import pymupdf

HERE = Path(__file__).resolve().parent
BOOKS = [
    (1, 'source-mazda-30th.pdf', 51, {
        'front': (68, 157, 209, 250), 'side': (228, 156, 509, 250),
        'rear': (68, 309, 209, 403), 'top': (228, 278, 509, 421),
    }),
    # The February 2009 UK edition still illustrates the short, 3995 mm NC1.
    (1, 'source-mx5-uk-2009.pdf', 19, {'auxiliary/side-open-uk': (177, 272, 378, 343)}),
    (2, 'source-mx5-uk-2011.pdf', 15, {
        'front': (49, 537, 153, 605), 'side': (173, 535, 381, 605),
        'rear': (405, 537, 507, 605),
    }),
    (3, 'source-roadster-jp-2013.pdf', 7, {
        'front': (59, 469, 159, 536), 'side': (205, 469, 408, 536),
        'rear': (454, 469, 554, 536), 'top': (205, 362, 408, 462),
    }),
]

if __name__ == '__main__':
    for edition, book, page, rectangles in BOOKS:
        directory = HERE.parents[1] / f'Mazda-MX-5-NC{edition}'
        with pymupdf.open(directory / book) as doc:
            for view, rect in rectangles.items():
                pix = doc[page-1].get_pixmap(clip=rect, matrix=pymupdf.Matrix(8, 8))
                (directory / view).parent.mkdir(exist_ok=True)
                pix.save(directory / (view + '.png'))
                print(edition, view, pix.width, pix.height)
