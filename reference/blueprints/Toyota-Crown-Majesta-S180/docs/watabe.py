"""Extract the upper half of Watabe car15.pdf at 576 dpi, without rescaling axes."""
from pathlib import Path

import pymupdf

folder = Path(__file__).resolve().parents[1]
target = folder/'watabe'
target.mkdir(exist_ok=True)
views = {'side':(35,282,345,376),'top':(35,103,345,227),
         'front':(388,126,520,220),'rear':(388,282,520,376)}
with pymupdf.open(folder/'source-watabe-car15.pdf') as doc:
    for name,box in views.items():
        doc[0].get_pixmap(matrix=pymupdf.Matrix(8,8),clip=pymupdf.Rect(box)).save(target/(name+'.png'))
