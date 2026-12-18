"""Deterministic thin-paint detection in georeferenced orthophotos, in metres."""
from collections import Counter
import math

import cv2 as cv
import numpy as np
from rasterio.windows import Window, from_bounds
from shapely import LineString, STRtree, box
from scipy.ndimage import median_filter

from nz_road_widths import TO_GAME, sample_tiles

# Suppress non-deterministic scheduling in component labelling and reduce peak RAM.
cv.setNumThreads(1)
cv.ocl.setUseOpenCL(False)


def ridges(rgb, pavement, resolution):
    """Bright narrow features above a darker local baseline, including faded yellow."""
    r, g, b = [v.astype(np.int16) for v in cv.split(rgb)]
    white = np.maximum(np.maximum(r,g),b)-np.minimum(np.minimum(r,g),b) <= 42
    yellow = (r-b>40) & (g-b>22) & (r>=g-8) & (r-g<85)
    bright = ((r+g)//2).astype(np.uint8)
    size = 2*math.ceil(.27/resolution)+1
    kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE,(size,size))
    prominence = cv.morphologyEx(bright,cv.MORPH_TOPHAT,kernel)
    apparent = (white | yellow) & (bright>98) & (prominence>=24) & (pavement>0)
    mask = cv.morphologyEx(apparent.astype(np.uint8),cv.MORPH_CLOSE,np.ones((3,3),np.uint8))
    return mask, bright, yellow


def strokes(rgb, pavement, resolution):
    """Fit a centreline rather than returning two edges for a single stripe."""
    mask, bright, yellow = ridges(rgb, pavement, resolution)
    n, labels, stats, _ = cv.connectedComponentsWithStats(mask, connectivity=8)
    for k in range(1,n):
        x,y,w,h,area = map(int,stats[k])
        if math.hypot(w,h)*resolution < .85 or area*resolution**2 > 32:
            continue
        v,u = np.nonzero(labels[y:y+h,x:x+w]==k)
        points = np.column_stack((u+x,v+y)).astype(np.float32)
        vx,vy,cx,cy = cv.fitLine(points,cv.DIST_L2,0,.01,.01).ravel()
        axis = np.array([vx,vy])
        # A stable sign makes vector order independent of the fit implementation.
        if axis[0]<0 or (axis[0]==0 and axis[1]<0):
            axis *= -1
        normal = axis[::-1]*[-1,1]
        origin = np.array([cx,cy])
        t = (points-origin)@axis
        length = (np.ptp(t)+1)*resolution
        if length < (.85 if resolution<=.12 else 2.4) or area*resolution**2/length>.39:
            continue
        # Trace curved lines in 25 cm bins. Reject broad blobs, hard corners
        # and bright edges that continue onto a footpath, roof or vehicle.
        bins = np.floor((t-t.min())*resolution/max(.25,resolution*1.6)).astype(int)
        counts = np.bincount(bins)
        if len(counts)<3 or np.any(counts[:-1]==0):
            continue
        xy = np.column_stack([np.bincount(bins,weights=a)/counts for a in points.T])
        # A diagonal hatch joining the centreline should not pull the
        # centre of a straight stripe sideways. Interpolate through bins
        # with excess area, then remove only short lateral impulses.
        if len(xy)>9:
            t0=xy@axis
            u=xy@normal
            clear=counts<=np.median(counts)*1.5
            if clear.sum()>.6*len(xy):
                filtered=median_filter(np.interp(t0,t0[clear],u[clear]),size=9,mode="nearest")
                if clear[:5].sum()>=2 and not clear[0]:
                    filtered[0]=filtered[1]
                if clear[-5:].sum()>=2 and not clear[-1]:
                    filtered[-1]=filtered[-2]
                xy+=(filtered-u)[:,None]*normal
        if len(xy)>3 and np.max(np.abs(np.diff(xy@normal)))*resolution>.34:
            continue
        width = min(area*resolution**2/length,np.median(counts)*resolution**2/max(.25,resolution*1.6))
        if not .045<=width<=.35 or length<width*4:
            continue
        def at(image,distance):
            p = np.rint(xy+normal*(distance/resolution)).astype(int)
            return image[p[:,1].clip(0,image.shape[0]-1),p[:,0].clip(0,image.shape[1]-1)]
        peak = np.maximum.reduce([at(bright,d) for d in (-.04,0,.04)]).astype(float)
        side = max(.31,resolution*2)
        left,right = at(bright,-side),at(bright,side)
        delta = peak-np.maximum(left,right)
        support = np.mean((delta>=22)&(left>22)&(right>22)&(left<195)&(right<195))
        contrast = np.median(delta)
        if support < .7 or contrast < 32 or np.median(peak)<120:
            continue
        colour = int(np.mean(at(yellow,0))>.5)
        score = min(99,round(46*support+28*min(1,contrast/80)+26*min(1,length/3)))
        if score < 70:
            continue
        xy[0] += axis*(t.min()-(xy[0]-origin)@axis-.5)
        xy[-1] += axis*(t.max()-(xy[-1]-origin)@axis+.5)
        simple = cv.approxPolyDP(xy.astype(np.float32),.115/resolution,False).reshape(-1,2)
        if len(simple)>=2:
            # Thresholding includes partially exposed boundary pixels.
            yield simple, max(9,min(22,round(100*(width-.75*resolution)))), colour, score


def hatches(rgb, pavement, res):
    """Wide white diagonal bars, distinct from narrow lane lines.
    Require straight, near-uniform paint with darker material on both sides.
    Repetition and direction are checked against the whole way afterwards."""
    if res>.10:
        return
    grey=cv.cvtColor(rgb,cv.COLOR_RGB2GRAY)
    radius=math.ceil(.74/res)
    top=cv.morphologyEx(grey,cv.MORPH_TOPHAT,cv.getStructuringElement(
        cv.MORPH_ELLIPSE,(radius*2+1,)*2))
    bright=((top>49)&(grey>157)&(pavement>0)&(np.ptp(rgb,axis=2)<38)).astype("uint8")
    radius=max(1,round(.155/res))
    clean=cv.morphologyEx(bright,cv.MORPH_OPEN,cv.getStructuringElement(
        cv.MORPH_ELLIPSE,(radius*2+1,)*2))
    n,labels,stats,_=cv.connectedComponentsWithStats(clean)
    for k in range(1,n):
        x,y,w,h,area=map(int,stats[k])
        if not .55<=area*res**2<=6:
            continue
        j,i=np.nonzero(labels[y:y+h,x:x+w]==k)
        pts=np.column_stack([x+i,y+j]).astype('f')
        a,b,u,v=cv.fitLine(pts,cv.DIST_L2,0,.01,.01).ravel()
        along=np.array([a,b])
        normal=np.array([-b,a])
        center=np.array([u,v])
        run=(pts-center)@along
        lo,hi=np.quantile((pts-center)@normal,[.025,.975])
        width=(hi-lo+1)*res
        length=(np.ptp(run)+1)*res
        if not (1.7<=length<=8 and .35<=width<=.98 and length>=3*width
                and area*res**2>.64*width*length):
            continue
        t=np.linspace(run.min()+.24/res,run.max()-.24/res,12)
        mids=center+t[:,None]*along
        probe=np.rint(mids[:,None,:]+normal*np.array([-.74,0,.74])[:,None]/res).astype(int)
        if (probe<0).any() or (probe>=[grey.shape[1],grey.shape[0]]).any():
            continue
        tone=grey[probe[:,:,1],probe[:,:,0]].astype(float)
        clear=(tone[:,1]-np.maximum(tone[:,0],tone[:,2])>42)&(tone[:,1]>161)
        if clear.mean()<.73:
            continue
        ends=center+np.array([run.min()+.12/res,run.max()-.12/res])[:,None]*along
        yield ends,min(80,max(32,round(100*(area*res**2/length-.45*res)))),round(60+30*clear.mean())


def repeat_bars(bars):
    """Cars, arrows and single bright patches are not a painted median."""
    if not bars:
        return
    mid=np.array([b[1].centroid.coords[0] for b in bars])
    along=np.array([np.subtract(b[1].coords[0],b[1].coords[-1]) for b in bars])
    lengths=np.linalg.norm(along,axis=1)
    along/=lengths[:,None]
    for i,bar in enumerate(bars):
        for j,other in enumerate(bars):
            if (i==j or other[0]!=bar[0] or abs(bar[2]-other[2])>19
                    or abs(along[i]@along[j])<.987 or abs(lengths[i]-lengths[j])>1.45):
                continue
            diff=mid[i]-mid[j]
            d=np.linalg.norm(diff)
            if 2.6<d<17 and .42<abs(diff@along[i])/d<.965:
                yield bar
                break


class Corridor:
    def __init__(self, ways):
        self.ways = ways
        self.index = STRtree([w.line for w in ways])
        self.accept = [w.exposed and w.kind not in ("service","living_street") for w in ways]
        self.decks = {w.id for w in ways if w.exposed and w.structure>0}
        self.obstacles = [w for w in ways if w.structure>=0 and
                          (w.structure or w.tags.get("covered")=="yes" or w.tags.get("railway"))]
        self.covers = STRtree([w.line.buffer(2.2 if w.tags.get("railway") else w.width*.5+.7)
                              for w in self.obstacles])

    def hidden(self, way, geometry):
        for i in self.covers.query(geometry,predicate="intersects"):
            other=self.obstacles[i]
            if other.id!=way.id and (other.layer>way.layer or other.layer==way.layer and
                    (other.tags.get("railway") or other.tags.get("covered")=="yes")):
                return True
        return False

    def mask(self, bounds, shape, transform, res):
        mask = np.zeros(shape,np.uint8)
        nearby = sorted(self.index.query(box(*bounds).buffer(28)))
        ix = ~transform
        for i in nearby:
            if not self.accept[i]:
                continue
            w = self.ways[i]
            points = np.column_stack(ix*tuple(np.asarray(w.line.coords).T))-.5
            cv.polylines(mask,[np.rint(points).astype(np.int32)],False,255,
                         max(1,round((w.width+.6)/res)))
        return mask

    def owner(self, line, diagonal=False):
        """Use the best aligned local way. Exclude side-street paint and parked cars."""
        p = line.interpolate(.5, normalized=True)
        a,b = line.coords[0],line.coords[-1]
        axis = np.subtract(b,a)
        axis /= max(.01,np.linalg.norm(axis))
        best = (math.inf, None)
        for i in self.index.query(p,predicate="dwithin",distance=26):
            w = self.ways[i]
            if not self.accept[i]:
                continue
            d = w.line.project(p)
            t = np.subtract(w.line.interpolate(min(w.line.length,d+2)).coords[0],
                            w.line.interpolate(max(0,d-2)).coords[0])
            alignment = abs(t@axis)/max(.01,np.linalg.norm(t))
            lateral = w.line.distance(p)
            if diagonal:
                if not .45<alignment<.96 or lateral>w.width*.34:
                    continue
            elif alignment < .80 or lateral > w.width*.5+.15:
                continue
            if self.hidden(w,line):
                continue
            score = lateral/max(w.width,3)+2*(1-alignment)
            best = min(best,(score,w.id))
        return best[1]

def visible_segments(candidates, dem, dsm, stats, decks=()):
    """Check all along each proposed stripe, not just at its midpoint."""
    if not candidates:
        return []
    scans, cuts = [], []
    count = 0
    for _,line,*_ in candidates:
        vertices = np.asarray(line.coords)
        for a,b in zip(vertices,vertices[1:]):
            length = np.linalg.norm(b-a)
            if length<.01:
                continue
            n = max(2,math.ceil(length/.55))
            center = a+(b-a)*((np.arange(n)+.5)/n)[:,None]
            right = (b-a)[::-1]*[1,-1]/length
            scans.append(center[:,None,:]+right*np.array([-.65,0,.65])[:,None])
            count += n
        cuts.append(count)
    if not scans:
        return []
    coords = np.concatenate(scans)
    x,y = coords[...,0],coords[...,1]
    terrain = sample_tiles(dem,x,y,1)[...,0]
    surface = sample_tiles(dsm,x,y,1)[...,0]
    clear = (np.isfinite(terrain)&np.isfinite(surface)&(surface-terrain<.75)&(surface-terrain>-.3)).all(axis=1)
    flat = np.ptp(terrain,axis=1)<.25
    out=[]
    start=0
    for (owner,line,width,colour,score),end in zip(candidates,cuts):
        if owner in decks:
            # On the topmost deck only the surface returns describe the road.
            top=surface[start:end]
            clear[start:end]=np.isfinite(top).all(axis=1)
            flat[start:end]=np.ptp(top,axis=1)<.25
            if len(top)>1 and np.max(np.abs(np.diff(top[:,1])))>.28:
                flat[start:end]=False
        if start==end or not clear[start:end].all():
            stats["occluded_or_missing"]+=1
        elif not flat[start:end].all():
            stats["steep"]+=1
        else:
            x,north = TO_GAME.transform(*np.asarray(line.coords).T)
            points = np.column_stack((x,-north)).round(2).ravel().tolist()
            out.append([owner,score,width,colour,*points])
            stats["yellow" if colour else "white"]+=1
            stats["centimetres"]+=round(100*line.length)
        start=end
    return out


def detect(ways, bounds, ortho, dem, dsm):
    corridor = Corridor(ways)
    core = box(*bounds)
    stats, candidates, bars = Counter(), [], []
    for src in ortho:
        res = src.res[0]
        if res>.125:
            # At 20-30 cm GSD even fresh paint may be narrower than half a pixel.
            stats["coarse_image"]+=1
            continue
        target = box(*src.bounds).intersection(core)
        if target.area<.01:
            continue
        win = from_bounds(*target.bounds, src.transform)
        step, pad = max(256,round(90/res)), round(3/res)
        for row in range(math.floor(win.row_off),math.ceil(win.row_off+win.height),step):
            for col in range(math.floor(win.col_off),math.ceil(win.col_off+win.width),step):
                l,t=max(0,col-pad),max(0,row-pad)
                read = Window(l,t,min(src.width,col+step+pad)-l,min(src.height,row+step+pad)-t)
                region = box(*src.window_bounds(Window(col,row,step,step))).intersection(target)
                if region.area<.01:
                    continue
                transform = src.window_transform(read)
                mask = corridor.mask(src.window_bounds(read),(read.height,read.width),transform,res)
                if not mask.any():
                    continue
                rgb = src.read([1,2,3],window=read).transpose(1,2,0)
                valid = cv.erode(src.read_masks(1,window=read),np.ones((7,7),np.uint8))
                mask[valid<255]=0
                for points,width,score in hatches(rgb,mask,res):
                    x,y=transform*(points.astype(float).T+.5)
                    line=LineString(zip(x,y))
                    if not region.contains(line.centroid):
                        continue
                    owner=corridor.owner(line,diagonal=True)
                    if owner is not None:
                        bars.append((owner,line,width,0,score))
                for points,width,colour,score in strokes(rgb, mask, res):
                    # Pixel coordinates denote centres. Only emit the core of
                    # each window, even if a line continues into its halo.
                    x,y = transform*(points.astype(float).T+.5)
                    line = LineString(zip(x,y))
                    owner = corridor.owner(line)
                    if owner is None:
                        stats["off_axis"]+=1
                        continue
                    clipped = line.intersection(region)
                    for part in getattr(clipped,"geoms",[clipped]):
                        if part.geom_type=="LineString" and part.length>.12:
                            candidates.append((owner,part,width,colour,score))
    out=visible_segments(candidates,dem,dsm,stats,corridor.decks)
    diagonal=visible_segments(list(repeat_bars(bars)),dem,dsm,stats,corridor.decks)
    stats["hatches"]=len(diagonal)
    return out+diagonal,stats

def clear_corridors(ways, bounds, ortho, dem, dsm):
    """Export surveyed stretches even when a visible road has no paint.
    Test the central 2.4 m on the native grid at 2 m intervals. A wire,
    bridge, tree, shadow or invalid raster must not erase a fallback line.
    """
    from shapely import Point
    fine=[src for src in ortho if src.res[0]<=.125]
    if not fine or not dem or not dsm:
        return []
    core=box(*bounds)
    corridor=Corridor(ways)
    out=[]
    for w in ways:
        if not w.ground or w.kind in ("service","living_street","motorway","trunk"):
            continue
        clipped=w.line.intersection(core)
        for segment in getattr(clipped,"geoms",[clipped]):
            if segment.length<3:
                continue
            points=np.asarray(segment.segmentize(2).coords)
            ab=np.diff(points,axis=0)
            across=ab[:,::-1]*[1,-1]/np.maximum(.00001,np.linalg.norm(ab,axis=1))[:,None]
            mid=(points[:-1]+points[1:])*.5
            xy=mid[:,None]+across[:,None]*np.array([-1.2,-.6,0,.6,1.2])[:,None]
            x,y=xy.transpose(2,0,1)
            # Read contiguous small windows. Never copy a full diagonal
            # bounding rectangle in float RGB for a single long way.
            rows=[]
            for start in range(0,len(x),20):
                sl=slice(start,start+20)
                ground=sample_tiles(dem,x[sl],y[sl],1)[...,0]
                surface=sample_tiles(dsm,x[sl],y[sl],1)[...,0]
                grey=sample_tiles(fine,x[sl],y[sl],3).mean(axis=2)
                ok=(surface-ground>-.3)&(surface-ground<.75)&(grey>37)&(grey<228)
                rows.extend((ok.sum(axis=1)>=4)&(np.ptp(ground,axis=1)<.32))
            valid=np.array(rows)
            if len(corridor.covers):
                for j in np.flatnonzero(valid):
                    if corridor.hidden(w,Point(mid[j])):
                        valid[j]=False
            ticks=np.flatnonzero(np.diff(np.r_[0,valid,0]))
            for a,b in ticks.reshape(-1,2):
                part=LineString(points[a:b+1])
                if part.length<5:
                    continue
                east,north=TO_GAME.transform(*np.asarray(part.simplify(.13).coords).T)
                out.append([w.id,*np.column_stack([east,-north]).round(2).ravel().tolist()])
    return out
