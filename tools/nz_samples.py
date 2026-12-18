"""One decode per NZTM source window, shared by widths, paint, buildings and access."""
import math

import cv2 as cv
import numpy as np
from rasterio.windows import Window, WindowMethodsMixin, from_bounds
from shapely import box


class WindowRaster(WindowMethodsMixin):
    """The small subset of rasterio's window API used by the survey passes."""
    def __init__(self, src, roi, bands):
        raw = from_bounds(*roi.intersection(box(*src.bounds)).bounds, src.transform)
        i,j = max(0, math.floor(raw.col_off)-2), max(0, math.floor(raw.row_off)-2)
        u,v = min(src.width, math.ceil(raw.col_off+raw.width)+2), min(src.height, math.ceil(raw.row_off+raw.height)+2)
        win = Window(i,j,u-i,v-j)
        self.width,self.height = win.width,win.height
        self.res,self.bounds,self.transform = src.res,src.window_bounds(win),src.window_transform(win)
        self.data = src.read(list(range(1,bands+1)),window=win)
        self.valid = src.read_masks(1,window=win)
        if bands==1:
            self.valid[~np.isfinite(self.data[0])] = 0

    def read_masks(self, index, window):
        return self.valid[window.toslices()]

    def read(self, indices, window, masked=False, out_dtype=None):
        data = self.data[(slice(indices[0]-1,indices[-1]), *window.toslices())]
        if out_dtype:
            data = data.astype(out_dtype, copy=False)
        if masked:
            return np.ma.array(data,mask=np.broadcast_to(self.read_masks(1,window)==0,data.shape),copy=False)
        return data


def prioritise_imagery(sources):
    """Give each pixel to its first valid flight, including at sheet edges."""
    for k,dst in enumerate(sources):
        for src in sources[:k]:
            overlap=box(*src.bounds).intersection(box(*dst.bounds))
            if overlap.area<=0:
                continue
            w,s,e,n=overlap.bounds
            a,b=dst.transform,src.transform
            start,top=(w-a.c)/a.a,(n-a.f)/a.e
            end,bottom=(e-a.c)/a.a,(s-a.f)/a.e
            cols=np.arange(max(0,math.floor(start)),min(dst.width,math.ceil(end)))
            rows=np.arange(max(0,math.floor(top)),min(dst.height,math.ceil(bottom)))
            # All tiles are north-up NZTM. Project the centres into the
            # preferred image, without resampling either flight's colours.
            x=((a.c-b.c)+(cols+.5)*a.a)/b.a
            y=((a.f-b.f)+(rows+.5)*a.e)/b.e
            x,y=np.floor(x).astype(int),np.floor(y).astype(int)
            horizontal=(x>=0)&(x<src.width)
            vertical=(y>=0)&(y<src.height)
            cols,x=cols[horizontal],x[horizontal]
            rows,y=rows[vertical],y[vertical]
            for i in range(0,len(rows),256):
                sl=slice(i,i+256)
                valid=src.valid[np.ix_(y[sl],x)]>0
                dst.valid[np.ix_(rows[sl],cols)]*=~valid


class Grid:
    """Fixed NZTM pixel centres. Higher-priority flights only fill their valid pixels."""
    def __init__(self, sources, bounds, step, bands):
        self.w, south, east, self.n = bounds
        self.step = step
        self.cols, self.rows = round((east-self.w)/step), round((self.n-south)/step)
        self.values = np.full((self.rows,self.cols,bands),np.nan,dtype=np.float32)
        for src in sources:
            west,low,high,north = src.bounds
            i,j = max(0,math.floor((west-self.w)/step)),max(0,math.floor((self.n-north)/step))
            u,v = min(self.cols,math.ceil((high-self.w)/step)),min(self.rows,math.ceil((self.n-low)/step))
            if i>=u or j>=v:
                continue
            x = ((np.arange(i,u)+.5)*step+(self.w-west))/src.res[0]-.5
            y = ((np.arange(j,v)+.5)*step+(north-self.n))/src.res[1]-.5
            for top in range(j,v,256):
                bottom = min(top+256,v)
                out = self.values[top:bottom,i:u]
                gx,gy = np.meshgrid(x.astype('f'),y[top-j:bottom-j].astype('f'))
                valid = cv.remap(src.valid,gx,gy,cv.INTER_LINEAR)==255
                valid &= ~np.isfinite(out[:,:,0])
                for k,channel in enumerate(src.data):
                    pixels = cv.remap(channel,gx,gy,cv.INTER_LINEAR)
                    out[:,:,k][valid] = pixels[valid]
        if bands==1:
            self.values=self.values[:,:,0]

    def at(self, points):
        x,y = np.moveaxis(np.asarray(points),-1,0)
        i = np.floor((x-self.w)/self.step).astype(int)
        j = np.floor((self.n-y)/self.step).astype(int)
        out = self.values[j.clip(0,self.rows-1),i.clip(0,self.cols-1)]
        mask = (i<0)|(j<0)|(i>=self.cols)|(j>=self.rows)
        if self.values.ndim==3:
            mask=mask[...,None]
        return np.where(mask,np.nan,out)


class Samples:
    def __init__(self, bounds, ortho, dem, dsm, margin=22):
        w,s,e,n=bounds
        self.bounds = (w-margin,s-margin,e+margin,n+margin)
        self.rgb = Grid(ortho,self.bounds,.25,3)
        self.ground = Grid(dem,self.bounds,1,1)
        self.terrain = self.ground
        self.surface = Grid(dsm,self.bounds,1,1)

    def roof(self, poly):
        """One observation per LiDAR cell, with colour from its neighbourhood."""
        from shapely import contains_xy
        if poly.is_empty:
            return np.empty((0,2)),np.empty(0),np.empty(0),np.empty((0,3))
        a,b,c,d=poly.bounds
        x,y=np.meshgrid(np.arange(math.floor(a),math.ceil(c))+.5,np.arange(math.floor(b),math.ceil(d))+.5)
        inside=contains_xy(poly,x,y)
        xy=np.column_stack([x[inside],y[inside]])
        taps = np.array([[-.24,-.24],[-.24,.24],[.24,-.24],[.24,.24]])
        rgb=np.median(self.rgb.at(xy[:,None,:]+taps),axis=1)
        return xy,self.ground.at(xy),self.surface.at(xy),rgb
