from pathlib import Path
import pymupdf
root = Path(__file__).resolve().parents[1]
page = pymupdf.open(root/'source-mini.pdf')[29]
for name,rect in [('front',(695,90,938,284)),('rear',(1005,90,1248,284)),('side',(719,351,1234,543))]:
    page.get_pixmap(matrix=pymupdf.Matrix(4,4),clip=rect).save(root/(name+'.png'))
rescue = pymupdf.open(root/'source-rescue.pdf')[0]
rescue.get_pixmap(matrix=pymupdf.Matrix(6,6),clip=(123,212,473,373)).save(root/'top.png')
(root/'photos').mkdir(exist_ok=True)
for i,angle in enumerate(('front','rear')):
    pymupdf.open(root/'source-jcw.pdf')[i].get_pixmap(matrix=pymupdf.Matrix(2,2)).save(root/'photos'/('jcw-'+angle+'.png'))
