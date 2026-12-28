"""Extract OEM vector views from local, unmodified BMW brochure PDFs."""
import os
from pathlib import Path
import shutil
import sys
import pymupdf
from e9x_refs import BOOKS, VIEWS, TRIMS, directory, drawing, photo_name


def link(dest, source):
    if not dest.exists() and not dest.is_symlink():
        dest.symlink_to(os.path.relpath(source, dest.parent))


def extract(code, source):
    name,page,zoom,front,rear = BOOKS[code]
    folder = directory(code if code in TRIMS else code+'335i')
    photos = folder/'photos'
    photos.mkdir(parents=True,exist_ok=True)
    saved = folder/('source-'+name+'.pdf')
    if name == 'M3_2009' and code != 'e92m3':
        link(saved,directory('e92m3')/saved.name)
    elif not saved.exists():
        shutil.copyfile(source/(name+'.pdf'),saved)
    doc = pymupdf.open(saved)
    for view,(rect,*_) in VIEWS[code].items():
        doc[page-1].get_pixmap(matrix=pymupdf.Matrix(zoom,zoom),
                               clip=pymupdf.Rect(*rect)).save(folder/(view+'.png'))
    for view,number in [('front',front),('rear',rear)]:
        p = doc[number-1]
        scale = 1160/p.rect.width
        p.get_pixmap(matrix=pymupdf.Matrix(scale,scale)).save(photos/photo_name(code,view),jpg_quality=93)


if __name__ == '__main__':
    for kind in BOOKS:
        extract(kind,Path(sys.argv[1]))
    for code in TRIMS:
        if code in BOOKS or code.endswith('335i'):
            continue
        folder, reference = directory(code), directory(code[:3]+'335i')
        folder.mkdir(exist_ok=True)
        (folder/'photos').mkdir(exist_ok=True)
        for view in ('front','rear'):
            name = photo_name(code,view)
            link(folder/'photos'/name,reference/'photos'/name)
        for file in ['front.png','rear.png','side.png','top.png',
                     'source-'+BOOKS[drawing(code)][0]+'.pdf']:
            link(folder/file,reference/file)
