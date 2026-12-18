"""Street-facing garden vegetation from the same RGB and LiDAR samples as houses."""
import cv2 as cv
import numpy as np
from shapely import STRtree, Point
from nz_road_widths import TO_GAME


def street_edge(samples,poly,center,front,setback):
    """Look for a low, contiguous green screen parallel to the street.
    Only infer a hedge if the DSM supports a raised feature. A lawn
    or an open paved courtyard is not evidence for a hedge or fence."""
    if front is None or setback is None or not 4.3<setback<21:
        return None,("nz-default",20)
    along=front[::-1]*[-1,1]
    ring=np.asarray(poly.exterior.coords)-center
    left,right=np.percentile(ring@along,[0,100])
    u=np.arange(left+.45,right-.45,.55)
    v=np.arange(max(1.8,setback-5),setback-1.7,.4)
    if len(u)<6 or not len(v):
        return None,("nz-default",20)
    xy=(center+front*((ring@front).max()+v[:,None,None])+u[:,None]*along)
    rgb=samples.rgb.at(xy)
    height=samples.surface.at(xy)-samples.ground.at(xy)
    r,g,b=rgb.transpose(2,0,1)
    usable=np.isfinite(rgb).all(axis=2)&np.isfinite(height)&(rgb.mean(axis=2)>38)
    green=usable&(g>r*1.04+2)&(g>b*1.04+3)&(height>.52)&(height<2.55)
    good=green.mean(axis=1)
    k=good.argmax()
    if good[k]>=.53 and np.quantile(height[k,green[k]],.8)-np.quantile(height[k,green[k]],.2)<.95:
        return [round(float(v[k]),2),round(float(np.median(height[k,green[k]])),2)],(
            "ortho-lidar-green-edge",round(46+40*good[k]))
    if np.mean(usable)>.85 and np.mean(abs(height)<.29)>.87:
        return [],("ortho-lidar-open",67)
    return None,("nz-default",20)


def street_trees(buildings,ways,samples,bounds):
    ground=samples.ground
    rows,cols=ground.values.shape
    y,x=np.indices((rows,cols))
    xx=ground.w+x+.5
    yy=ground.n-y-.5
    rgb=samples.rgb.at(np.stack([xx,yy],axis=2))
    height=samples.surface.values-ground.values
    red,green,blue=rgb.transpose(2,0,1)
    plant=(green>red*1.04+2)&(green>blue*1.03+2)&(green>36)
    mask=np.isfinite(height)&(height>2.4)&(height<31)
    vegetation=cv.boxFilter((mask&plant).astype("f"),-1,(5,5))
    top=cv.medianBlur(np.where(mask,height,0).astype("f"),3)
    bumps=(top>=cv.dilate(top,np.ones((7,7),"uint8")))&(top>3.1)&(vegetation>.26)
    footprints=STRtree([b.geom for b in buildings])
    roads=[w for w in ways if w.ground]
    road_index=STRtree([w.line for w in roads])
    result=[]
    w,s,e,n=bounds
    selected=[]
    for i,j in sorted(zip(*np.where(bumps)),key=lambda q:-top[q]):
        x,y,h=xx[i,j],yy[i,j],top[i,j]
        radius=min(5.2,max(1.3,h*.31))
        p=Point(x,y)
        if any(np.hypot(cx-x,cy-y)<.86*(size+radius) for cx,cy,size in selected):
            continue
        if footprints.query(p,predicate="dwithin",distance=max(1.4,radius*.7)).size:
            continue
        nearby=road_index.query(p,predicate="dwithin",distance=36)
        if not nearby.size or any(roads[k].line.distance(p)<roads[k].width*.5+1.05 for k in nearby):
            continue
        selected.append((x,y,radius))
        if not (w<=x<e and s<=y<n):
            continue
        u,v=TO_GAME.transform(x,y)
        confidence=round(59+36*min(1.,vegetation[i,j]))
        result.append([round(u,1),round(-v,1),round(float(h),1),confidence])
    return result

def ground_labels(rgb,delta):
    """0 unknown, 1 low vegetation, 2 exposed paving. Both need a clear
    low LiDAR return and support across multiple orthophoto pixels."""
    r,g,b=np.moveaxis(rgb,-1,0)
    level=rgb.mean(axis=-1)
    flat=np.isfinite(delta)&(delta>-.29)&(delta<.38)
    clear=np.isfinite(level)&(level>49)&(level<212)
    turf=clear&(g>r*.98+4)&(g>b*1.09+5)&(g-r*.38-b*.62>10)
    paving=clear&(level>95)&(np.ptp(rgb,axis=-1)<27)&(g-r<6)&(g-b<12)
    labels=np.zeros(delta.shape,dtype=np.uint8)
    labels[flat&(turf.sum(axis=-1)>=3)]=1
    labels[flat&(paving.sum(axis=-1)>=4)&(np.std(level,axis=-1)<17)]=2
    return labels


def ground_cover(samples,bounds,ways):
    """Measure one-metre cells on the final game's grid. Each cell centre
    belongs to exactly one NZTM core. Pack 4 classifications per byte and
    omit empty cells, including shadows, trees and surfaces above ground."""
    from base64 import b64encode
    from pyproj.enums import TransformDirection
    w,s,e,n=bounds
    size=160
    a,b=TO_GAME.transform([w,e,e,w],[s,s,n,n])
    left,right=np.floor(np.min(a)/size),np.floor(np.max(a)/size)
    top,bottom=np.floor(-np.max(b)/size),np.floor(-np.min(b)/size)
    g=samples.ground
    # The scanner owns only the streetscape. Avoid distant pasture, fields
    # and unrelated blocks. Leave the carriageway to the road renderer.
    mask=np.zeros(g.values.shape,dtype=np.uint8)
    for w0 in ways:
        if w0.ground:
            px=(np.asarray(w0.line.coords)-[g.w,g.n])*[1,-1]
            cv.polylines(mask,[np.rint(px).astype(np.int32)],False,1,64)
    for way in ways:
        if way.ground and way.kind!="service" or way.tags.get("railway"):
            px=(np.asarray(way.line.coords)-[g.w,g.n])*[1,-1]
            cv.polylines(mask,[np.rint(px).astype(np.int32)],False,0,max(2,round(way.width-1)))
    taps=np.array([[-.23,-.23],[.23,-.23],[-.23,.23],[.23,.23]])
    rows=[]
    total=[0,0,0]
    z,x=np.indices((size,size))+.5
    for i in range(int(left),int(right)+1):
        for j in range(int(top),int(bottom)+1):
            a,b=TO_GAME.transform(i*size+x,-(j*size+z),direction=TransformDirection.INVERSE)
            valid=(a>=w)&(a<e)&(b>=s)&(b<n)
            if not valid.any():
                continue
            allowed=mask[(g.n-b[valid]).astype(int),(a[valid]-g.w).astype(int)]
            valid[valid]=allowed>0
            if not valid.any():
                continue
            xy=np.column_stack([a[valid],b[valid]])
            rgb=samples.rgb.at(xy[:,None,:]+taps)
            delta=samples.surface.at(xy)-g.at(xy)
            classes=np.zeros((size,size),np.uint8)
            classes[valid]=ground_labels(rgb,delta)
            # Discard isolated single-pixel guesses.
            for k in (1,2):
                assigned=classes==k
                voted=cv.boxFilter(assigned.astype("f"),-1,(3,3),normalize=False)
                classes[assigned&(voted<3)]=0
                total[k]+=int((classes==k).sum())
            if classes.any():
                v=classes.reshape(-1,4)
                data=v[:,0]|v[:,1]<<2|v[:,2]<<4|v[:,3]<<6
                rows.append([i,j,b64encode(data.tobytes()).decode("ascii")])
    return rows,dict(lawn=total[1],paving=total[2],evidence={"lawn":["ortho-lidar",76],"paving":["ortho-lidar",65]})
