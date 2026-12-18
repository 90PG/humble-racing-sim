"""Render the same AEQD extent as tests/nz-housing-web.py's orthographic camera."""
import argparse
from contextlib import ExitStack
import json
from pathlib import Path

import cv2 as cv
import numpy as np
from pyproj.enums import TransformDirection
from shapely import box
from nz_roads import cell,extent,TO_NZTM
from nz_road_widths import TO_GAME, sample_tiles
from nz_linz import Cache,Catalog,registry
from nz_samples import WindowRaster

def render(cache,catalog,folder,name):
    view=json.loads((folder/(name+".json")).read_text())
    nx,ny=view["center"]
    x,y=TO_GAME.transform(nx,-ny,direction=TransformDirection.INVERSE)
    key=cell(x,y)
    data=cv.imread(str(folder/(name+"-top.png")))
    height,width=data.shape[:2]
    gsd=112/height
    i,j=np.meshgrid(np.arange(width),np.arange(height))
    east,north=TO_GAME.transform(nx+(i+.5-width/2)*gsd,-ny-(j+.5-height/2)*gsd,
                                 direction=TransformDirection.INVERSE)
    area=box(*extent(key)).buffer(22)
    sources=catalog.select(area)
    with ExitStack() as stack:
        images=[WindowRaster(cache.open(a,stack,area),area,3) for a in sources["rgb"]]
        rgb=sample_tiles(images,east,north,3)
        # A seam lies between the centres of bordering pixels. Fill only
        # this sub-pixel gap from its nearest observation.
        bad=~np.isfinite(rgb[:,:,0])
        if np.mean(bad)>.01:
            raise ValueError(f"{name}: coverage insufficient ({np.mean(bad):.2%})")
        im=np.nan_to_num(rgb).astype(np.uint8)
        if bad.any():
            im=cv.inpaint(im,bad.astype(np.uint8),1,cv.INPAINT_NS)
        cv.imwrite(str(folder/(name+"-ortho.png")),im[:,:,::-1])
    print(name,view["road"],view["geo"],key,round(gsd,4),f"{np.mean(bad):.4%}",flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder",type=Path)
    parser.add_argument("--cache",type=Path,default=Path(".map-cache/nz-survey"))
    opts=parser.parse_args()
    cache=Cache(opts.cache,offline=True)
    catalog=Catalog(cache,registry())
    for file in opts.folder.glob("*-top.png"):
        render(cache,catalog,opts.folder,file.stem[:-4])
