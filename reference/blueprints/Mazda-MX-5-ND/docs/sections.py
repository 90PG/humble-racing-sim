"""Compare the assembly to the centre of Mazda's vector outline in mm."""
from pathlib import Path
import numpy as np
import pymupdf
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from mesh_checks import widths

stations = [1900,1870,1800,1750,1700,1650,1600,1550,1500,1450,1400,1300,
            1155,1000,800,700,600,400,250,100,0,-500,-750,-1155,-1300,-1400,
            -1450,-1500,-1550,-1600,-1650,-1700,-1750,-1800,-1850,-1900,-1950,-1980,-2000]


def outline(root,calibration):
    with pymupdf.open(root/'source-mazda-rescue-2015.pdf') as pdf:
        path = pdf[0].get_drawings()[143]['items']
    assert len(path)==58
    t = np.linspace(0,1,2049)
    weights = np.column_stack(((1-t)**3,3*(1-t)**2*t,3*(1-t)*t*t,t**3))
    segments = []
    for kind,*pts in path:
        xy = np.array([tuple(a) for a in pts])
        assert kind in ('l','c')
        segments.append(weights@xy if kind=='c' else xy)
    # Join the interrupted shoulder at the mirror with a straight chord.
    p = np.concatenate(segments)
    q = np.roll(p,1,axis=0)
    u,v,px_m = calibration['top']
    k = px_m/4000
    for z in stations:
        x = 72+u/4-z*k
        hit = (p[:,0]<x)!=(q[:,0]<x)
        a,b = p[hit],q[hit]
        y = a[:,1]+(b[:,1]-a[:,1])*(x-a[:,0])/(b[:,0]-a[:,0])
        assert abs((max(y)+min(y))/2-(167+v/4))<.3
        yield (max(y)-min(y))/(2*k)


def compare(root,calibration,models,old):
    ref = np.array(list(outline(root,calibration)))
    live = widths(models['nd'],stations)
    for name,data in models.items():
        np.testing.assert_allclose(live,widths(data,stations),rtol=0,atol=.01,err_msg=name)
    diff = live-ref
    print('ND half widths (mm): max abs %.2f, mean abs %.2f'%(abs(diff).max(),abs(diff).mean()))
    assert abs(diff).max()<12
    if old:
        previous = widths(old,stations)
        tab = np.column_stack((stations,ref,previous,live,diff))
        np.savetxt(root/'docs'/'sections.csv',tab,delimiter=',',fmt=['%d']+['%.2f']*4,
                   header='Z_mm,Mazda_half_width_mm,old_mm,new_mm,new_minus_Mazda_mm',comments='')
