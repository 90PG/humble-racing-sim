"""Deterministic, metric housing survey, with uncertainty retained per attribute.

All fitting is in NZTM / NZVD2016. Only the completed horizontal geometry is
projected into the game's coordinate system. Heights are metres above the same
local ground reference, never sequential wall and roof heights.
"""
from collections import Counter
import hashlib
import math
import re

import numpy as np
from shapely import STRtree, Point, LineString
from shapely.geometry.polygon import orient

from nz_roads import cell, number
from nz_road_widths import TO_GAME
from nz_frontage import StreetIndex
from nz_gardens import street_edge

HOMES = {"detached", "semidetached_house", "house", "residential", "bungalow",
         "cabin", "terrace", "townhouse", "villa"}
OTHER = {"amenity","shop","office","tourism","historic","man_made","industrial","railway","craft","leisure"}
SHAPES = {"hipped":"hipped", "hip":"hipped", "gabled":"gabled", "gable":"gabled",
          "flat":"flat", "skillion":"skillion", "half-hipped":"hipped", "pyramidal":"hipped"}
COLOURS = {"grey":"888888","gray":"888888","white":"eeeeeb","black":"252529","brown":"764e3b",
           "red":"a44638","green":"3f6653","blue":"426384","silver":"bcbdbe","cream":"f2e7cb",
           "beige":"d2c8a9","darkgrey":"555555","lightgrey":"cccccc"}


def colour(value):
    v = (value or "").lower().strip().lstrip("#").replace(" ","")
    v = COLOURS.get(v,v)
    if re.fullmatch("[0-9a-f]{6}",v):
        return int(v,16)
    return None


def height(tag, low=.1, high=200):
    n = number(tag,math.nan)
    if low<=n<=high:
        return n
    return None


def unique(buildings):
    """Prefer one tagged relation/way for coincident polygons even across a tile seam."""
    def priority(b):
        return (-int(b.tags["building"]!="yes"),-len(b.tags),-int(b.id.startswith("r")),b.id)
    ordered=sorted(buildings,key=priority)
    index=STRtree([b.geom for b in ordered])
    out=[]
    for i,b in enumerate(ordered):
        for j in index.query(b.geom):
            if j<i:
                a=ordered[j].geom
                small,big=sorted([a.area,b.geom.area])
                if small>.74*big and a.intersection(b.geom).area>.88*small:
                    break
        else:
            out.append(b)
    return out


def enclosed(building, buildings, index):
    """A roof, annex or dome inside a church or school isn't a second house."""
    geom=building.geom
    for j in index.query(geom):
        other=buildings[j]
        if other.id==building.id or other.geom.area<geom.area*1.12:
            continue
        if other.geom.intersection(geom).area>.82*geom.area:
            return True
    return False


def rectangle(poly):
    ring=np.asarray(poly.minimum_rotated_rectangle.exterior.coords)
    edges=np.diff(ring,axis=0)
    sizes=np.linalg.norm(edges,axis=1)
    axis=edges[np.argmax(sizes)]/sizes.max()
    return (ring[0]+ring[2])*.5,axis,float(sizes.min()),float(sizes.max())


def use(building,land,center,width,length):
    tags=building.tags
    kind=tags.get("building:use",tags["building"])
    if (kind not in HOMES|{"yes"} or any(tags.get(k,"no")!="no" for k in OTHER) or
            tags.get("location")=="underground" or tags.get("building:part") not in (None,"no")
            or tags.get("roof:shape") in ("dome","onion","conical") or height(tags.get("min_height")) or
            number(tags.get("building:levels") or tags.get("levels"),0)>2 or
            number(tags.get("height"),0)>10.8):
        return None
    explicit=kind in HOMES
    residential=False
    if not explicit:
        zones=[u for poly,u in land if poly.covers(Point(center))]
        if any(u!="residential" for u in zones):
            return None
        residential="residential" in zones
    # Retain tight terraced houses explicitly tagged in OSM. A garden shed
    # with a generic footprint must not become a home by association.
    area=building.geom.area
    # A house with two wings can span a large envelope without being
    # a warehouse. Relax the span only on residential land and keep the
    # actual floor-area, aspect ratio, use and observed height tests.
    wings=residential and area<.8*width*length
    if (building.geom.interiors or length>(33 if explicit else 29 if wings else 26) or width>(22 if explicit or wings else 18.5)
            or area>(485 if explicit else 335) or area<(29 if explicit else 54)
            or width<(3.2 if explicit else 4.65) or area<width*length*.46
            or length>width*(4.8 if explicit else 3.5)):
        return None
    if explicit:
        return "osm",98
    return ("residential-land",68 if wings else 76) if residential else ("footprint",44)


def project(xy):
    xy=np.asarray(xy)
    x,y=TO_GAME.transform(xy[...,0],xy[...,1])
    return np.stack([x,-np.asarray(y)],axis=-1)


def unit(xy):
    return xy/max(.0001,np.linalg.norm(xy))


def direction(value):
    # OSM roof:direction is downhill, clockwise from geographic north.
    compass="N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split()
    if not value:
        return None
    if value.upper() in compass:
        return 22.5*compass.index(value.upper())
    n=number(value.rstrip("°"),-1)
    return n if 0<=n<=360 else None


def axes(center,along,tags):
    deg=direction(tags.get("roof:direction"))
    if deg is not None:
        from pyproj import Proj
        from pyproj.enums import TransformDirection
        from nz_roads import TO_NZTM
        lon,lat=TO_NZTM.transform(*center,direction=TransformDirection.INVERSE)
        bearing=math.radians(deg-Proj(2193).get_factors(lon,lat).meridian_convergence)
        # Right-hand normal to ridge points down the slope.
        return [np.array([-math.cos(bearing),math.sin(bearing)])],"osm-direction"
    side=along[::-1]*[-1,1]
    orientation=tags.get("roof:orientation")
    if orientation in ("along","across"):
        return [along if orientation=="along" else side],"osm-orientation"
    return [along,side],None


def robust_fit(ramp,z,flat):
    """Trim positive canopy returns, dormers and photo/scan epoch differences."""
    if flat:
        eave,rise=np.median(z),0.
    else:
        if np.ptp(ramp)<.56:
            return None
        keep=np.ones(len(z),bool)
        for _ in range(3):
            x,y=ramp[keep],z[keep]
            if len(x)<12 or np.std(x)<.14:
                return None
            slope=x-x.mean()
            rise=slope@(y-y.mean())/(slope@slope)
            eave=y.mean()-x.mean()*rise
            dev=np.abs(z-eave-rise*ramp)
            keep=dev<=max(.34,2.7*np.median(dev))
        if not .32<=rise<=4.2:
            return None
    residual=np.abs(z-eave-rise*ramp)
    score=np.median(residual)+.42*np.quantile(residual,.75)
    if score>.59 or np.mean(residual<.65)<.67:
        return None
    if not flat and (np.sum((residual<.65)&(ramp<.36))<3 or np.sum((residual<.65)&(ramp>.69))<3):
        return None
    return float(score),float(eave),float(rise)


def model_roof(ring,xy,tops,possible,forced):
    """Compare absolute roof planes. Subtracting the DEM per pixel would
    spuriously tilt every roof on a hill in the opposite direction."""
    if len(tops)<18:
        return None
    best=None
    for axis in possible:
        basis=np.array([axis[::-1]*[1,-1],axis]).T
        limits=ring@basis
        low,high=limits.min(axis=0),limits.max(axis=0)
        across,along=high-low
        run=xy@basis-low
        sides=np.minimum(run,high-low-run)
        for shape in ([forced] if forced else ["hipped","gabled","flat","skillion"]):
            if shape=="hipped":
                if across>along+.05 and len(possible)>1:
                    continue
                ramp=sides.min(axis=1)*2/min(across,along)
            elif shape=="skillion":
                ramp=run[:,0]/across
            else:
                ramp=sides[:,0]*2/across
            for sign in ([1,-1] if shape=="skillion" and len(possible)>1 else [1]):
                fit=robust_fit(1-ramp if sign==1 and shape=="skillion" else ramp,tops,shape=="flat")
                if not fit:
                    continue
                error,eave,rise=fit
                # Favour a flat roof over a barely detectable pitch and don't
                # infer a shed roof from a single short tree-obscured flank.
                rank=error+(.058 if shape=="skillion" else .019 if rise else 0)
                if best is None or rank<best[0]:
                    best=rank,axis*sign,shape,eave,rise,error
    return best


def observations(poly,center,axis,tags,samples):
    interior=poly.buffer(-.55)
    possible,axis_tag=axes(center,axis,tags)
    forced=SHAPES.get(tags.get("roof:shape"))
    xy,dem,dsm,rgb=samples.roof(interior)
    have_ground=np.isfinite(dem)
    ground=relief=None
    if have_ground.sum()>=max(6,len(dem)*.48):
        floor=dem[have_ground]
        ground=float(np.median(floor))
        relief=float(np.ptp(np.percentile(floor,[5,95])))
    valid_rgb=np.isfinite(rgb).all(axis=1)
    r,g,b=rgb.T
    shadow=(rgb.mean(axis=1)<41)|(rgb.max(axis=1)<53)
    tree=(g>r*1.08+3)&(g>b*1.07+3)
    clear=valid_rgb&~shadow&~tree
    usable=np.isfinite(dsm)&have_ground&(dsm-dem>1.45)&(dsm-dem<15)
    if ground is not None:
        usable &= (dsm>ground+1.9)&(dsm<ground+14)
    # A missing orthophoto cannot veto a strong smooth LiDAR roof. Mask
    # shadow / vegetation when RGB is available. Reject isolated height jumps.
    usable &= clear|~valid_rgb
    if len(xy) and usable.any():
        neighbors=samples.surface.at(xy[:,None,:]+np.array([[0,1],[0,-1],[1,0],[-1,0]]))
        usable &= (np.abs(neighbors-dsm[:,None])<.95).sum(axis=1)>=2
    coverage=usable.sum()/max(1,len(dsm))
    roof_colour=None
    tone=clear&(usable if np.isfinite(dsm).any() and have_ground.any() else True)
    if tone.sum()>=max(10,len(rgb)*.28):
        med=np.median(rgb[tone],axis=0)
        spread=np.median(np.linalg.norm(rgb[tone]-med,axis=1))
        if spread<49:
            roof_colour=int.from_bytes(np.clip(med.round(),0,255).astype('uint8').tobytes(),"big")
    fit=None
    envelope=None
    if ground is not None and coverage>=.48:
        fit=model_roof(np.asarray(poly.exterior.coords)-center,xy[usable]-center,dsm[usable],possible,forced)
        if fit and not 2.15<=fit[3]-ground<=10:
            fit=None
        # Complex roofs with multiple wings can still support a height
        # range even when no single pair of planes explains their shape.
        if not fit and usable.sum()>=30 and coverage>=.68 and forced!="flat":
            tops=dsm[usable]
            lo,mid,high=np.quantile(tops,[.09,.5,.96])
            base=lo-.27
            peak=high+.08
            if (2.24<=base-ground<=7.8 and .6<peak-base<3.45 and
                    base+.18<mid<peak-.18 and
                    np.mean(tops>peak+.55)<.025 and np.mean(tops<base-.55)<.05):
                envelope=(float(base),float(peak),round(39+25*coverage))
    confidence=round(min(96,59+36*coverage-39*fit[-1])) if fit else 0
    return dict(ground=ground,relief=relief,fit=fit,envelope=envelope,confidence=confidence,colour=roof_colour,
                colour_confidence=round(58+34*tone.sum()/max(1,len(tone))),
                high=bool(coverage>.6 and ground is not None and np.median(dsm[usable])-ground>8.65),
                axis=possible[0],axis_tag=axis_tag,shape=forced)


def specifications(building,obs,width):
    """Resolve tags / LiDAR / defaults once so the renderer can't add a second roof."""
    tags=building.tags
    seed=hashlib.sha256(building.id.encode()).digest()
    fit,ground,forced=obs["fit"],obs["ground"],obs["shape"]
    envelope=obs.get("envelope")
    osm=("osm",98)
    fallback=("nz-default",26)
    lidar=("lidar-fit",obs["confidence"])
    limits=("lidar-range",envelope[2]) if envelope else None
    evidence={}
    axis=fit[1] if fit else obs["axis"]
    evidence["axis"]=(obs["axis_tag"],98) if obs["axis_tag"] else lidar if fit and fit[4] else ("footprint",62)
    shape=forced or (fit[2] if fit else ("hipped" if seed[0]<150 else "gabled"))
    evidence["shape"]=osm if forced else lidar if fit else fallback
    levels=height(tags.get("building:levels") or tags.get("levels"),1,2)
    if levels and not levels.is_integer():
        levels=None
    total=height(tags.get("height"),2.35,10.8)
    rise=height(tags.get("roof:height"),0,4.5)
    angle=height(tags.get("roof:angle"),2,60)
    if shape=="flat":
        rise=0
        evidence["rise"]=evidence["shape"]
    elif rise is not None:
        evidence["rise"]=osm
    elif angle:
        ring=np.asarray(building.geom.exterior.coords)
        across=np.ptp(ring@(axis[::-1]*[1,-1]))
        if shape=="hipped":
            across=min(across,np.ptp(ring@axis))
        rise=min(4.5,math.tan(math.radians(angle))*float(across)*(1 if shape=="skillion" else .5))
        evidence["rise"]=("osm-angle",86)
    elif fit:
        rise=fit[4]
        evidence["rise"]=lidar
    elif envelope:
        rise=envelope[1]-envelope[0]
        evidence["rise"]=limits
    else:
        rise=min(2.6,width*(.16+.075*seed[2]/255))
        evidence["rise"]=fallback
    if levels:
        evidence["levels"]=osm
    elif total or fit or envelope:
        levels=1+int((total-rise if total else (fit[3] if fit else envelope[0])-ground)>=4.75)
        evidence["levels"]=("height-derived",72 if total else min(82,obs["confidence"]) if fit else limits[1])
    else:
        levels=1+int(seed[1]<56 or (obs["relief"] or 0)>2.7)
        evidence["levels"]=fallback
    eave=fit[3]-ground if fit else envelope[0]-ground if envelope else 2.82*levels+.13
    evidence["eave"]=lidar if fit else limits or fallback
    if total:
        if rise>total-2.22*levels:
            rise=max(0,total-max(2.22*levels,min(total,eave)))
            evidence["rise"]=("total-constrained",72)
        eave=total-rise
        evidence["eave"]=("osm-total-minus-rise",min(95,evidence["rise"][1]+10))
    elif levels and evidence["levels"]==osm and not 2.14*levels<=eave<=3.9*levels+1:
        eave=2.82*levels+.13
        evidence["eave"]=("osm-levels",74)
    evidence["ridge"]=osm if total else ("eave-plus-rise",min(evidence["eave"][1],evidence["rise"][1]))
    if fit and evidence["eave"]==lidar and evidence["rise"]==lidar:
        evidence["ridge"]=lidar
    elif envelope and evidence["eave"]==limits and evidence["rise"]==limits:
        evidence["ridge"]=limits
    evidence["ground"]=("dem",94) if ground is not None else ("game-terrain",35)
    evidence["relief"]=evidence["ground"]
    roof_colour=colour(tags.get("roof:colour"))
    wall_colour=colour(tags.get("building:colour"))
    evidence["colour"]=osm if roof_colour is not None else ("ortho",obs["colour_confidence"]) if obs["colour"] is not None else fallback
    if roof_colour is None:
        roof_colour=obs["colour"]
    wall=tags.get("building:material")
    roof=tags.get("roof:material")
    evidence["wall"]=osm if wall else fallback
    evidence["wallColour"]=osm if wall_colour is not None else fallback
    evidence["roof"]=osm if roof else fallback
    if not roof and roof_colour is not None:
        r,g,b=roof_colour>>16,(roof_colour>>8)&255,roof_colour&255
        if r>g*1.32 and r>b*1.36 and r>90:
            roof="tiles"
            evidence["roof"]=("colour-derived",46)
    # Stable defaults are part of the offline record. Renderers can place
    # smaller porches and fences after checking the final pavement mesh.
    if not wall:
        slope=(obs["relief"] or 0)>1.65
        wall="weatherboard" if seed[3]<(192 if slope or width<7 else 155) else (
            "brick" if seed[3]<231 else "vertical_timber")
    if not roof:
        roof="tiles" if seed[4]<(65 if wall=="brick" else 15) else "corrugated_metal"
    # The flight cannot resolve a facade. Keep a small, reproducible set
    # of joinery and verandah profiles, with a separate origin from LiDAR.
    if "brick" in wall:
        joinery="picture" if seed[5]<175 else "casement"
    elif "vertical" in wall or shape in ("flat","skillion"):
        joinery="aluminium"
    else:
        joinery="sash" if seed[5]<(148 if width<8 else 105) else "casement" if seed[5]<212 else "picture"
    sheltered=joinery in ("sash","casement") and (obs["relief"] or 0)<2.1
    porch="verandah" if sheltered and seed[6]<157 else "canopy" if joinery=="aluminium" else "stoop"
    evidence["joinery"]=fallback
    evidence["porch"]=fallback
    return dict(ground=round(ground,2) if ground is not None else None,
                relief=round(obs["relief"],2) if obs["relief"] is not None else None,
                eave=round(eave,2),ridge=round(eave+rise,2),levels=int(levels),shape=shape,
                colour=roof_colour,wallColour=wall_colour,roof=roof,wall=wall,axis=axis,
                joinery=joinery,porch=porch,evidence=evidence)


def footprint(b,buildings,blocks,samples,ground,origin):
    """Keep shared wall nodes. Independent simplification of adjoining
    terraces would introduce overlapping slivers or gaps at an oblique join."""
    adjacent=any(buildings[j].id!=b.id for j in blocks.query(b.geom,predicate="dwithin",distance=.28))
    poly=orient(b.geom if adjacent else b.geom.simplify(.12,preserve_topology=True),sign=1)
    coords=np.asarray(poly.exterior.coords)[:-1]
    ring=(project(coords)-origin).round(3 if adjacent else 2)
    # All floor and roof observations remain relative to the same local
    # datum. A ring of bare-earth returns gives the *fall* at each wall.
    grade=None
    if ground is not None:
        taps=np.array([[0.,0.],[.65,0.],[-.65,0.],[0.,.65],[0.,-.65]])
        values=samples.terrain.at(coords[:,None,:]+taps)
        ok=np.isfinite(values).sum(axis=1)>=3
        if ok.all():
            dz=np.nanmedian(values,axis=1)-ground
            if np.max(np.abs(dz))<12 and np.ptp(dz)>.68:
                grade=dz.astype(float).round(2).tolist()
    return ring.ravel().tolist(),grade,adjacent


def survey(key,buildings,land,ways,samples,widths):
    buildings=unique(buildings)
    streets=StreetIndex(ways,buildings,samples,widths)
    houses,other,stats=[],[],Counter()
    neighbours=set()
    sources={}
    for b in buildings:
        center,axis,width,length=rectangle(b.geom)
        if cell(*center)!=key:
            continue
        stats["buildings"]+=1
        x,z=origin=project(center).round(2)
        usage=use(b,land,center,width,length)
        if usage and enclosed(b,buildings,streets.blocks):
            usage=None
            stats["nested"]+=1
        obs=observations(b.geom,center,axis,b.tags,samples) if usage else None
        if not usage or obs["high"] or (obs["fit"] and obs["fit"][3]-obs["ground"]>7.95):
            # Prevent coarse building=yes fallback on schools, shops, etc.
            sources[b.id]=True
            stats["preserved"]+=1
            continue
        access=streets.frontage(b,center,obs["ground"])
        if access is None:
            sources[b.id]=False
            stats["outside"]+=1
            continue
        spec=specifications(b,obs,width)
        ev=spec["evidence"]
        ev["use"],ev["ring"]=usage,("osm",97)
        spec["garden"],ev["garden"]=street_edge(samples,b.geom,center,access["front"],access["setback"])
        if (obs["relief"] or 0)>1.65:
            access["slope"]=True
            access["evidence"]["slope"]=("dem",88)
        spec["axis"]=unit(project(center+spec["axis"]*10)-project(center)).round(5).tolist()
        ev.update(access.pop("evidence"))
        if access.get("front") is not None:
            access["front"]=unit(project(center+access["front"]*10)-project(center)).round(5).tolist()
        if access.get("drive") is not None:
            access["drive"]=(project(access["drive"])-origin).round(2).ravel().tolist()
        ring,grade,adjacent=footprint(b,buildings,streets.blocks,samples,obs["ground"],origin)
        if adjacent:
            stats["sharedBoundary"]+=1
        if grade is not None:
            spec["site"]=grade
            ev["site"]=("dem-perimeter",86)
            stats["site/dem-perimeter"]+=1
        home=dict(id=b.id,x=float(x),z=float(z),ring=ring,tags=b.tags,**spec,**access)
        houses.append(home)
        neighbours.update(streets.blocks.query(b.geom,predicate="dwithin",distance=12))
        stats["homes"]+=1
        for field in ("ground","eave","ridge","levels","shape","axis","colour","front","drive","wall","roof","garden"):
            stats[field+"/"+ev[field][0]]+=1
        for name in ("slope","corner","rear"):
            if home.get(name):
                stats[name]+=1
    # Keep the actual outline of neighbours, including across a survey
    # boundary. A coarse rectangle can otherwise fill the courtyard of an
    # L-shaped school or project into a terraced house. A reference never
    # creates an extra building; it refines a matching base-pack record.
    measured={h["id"] for h in houses}
    for j,b in enumerate(buildings):
        if b.id in measured or (j not in neighbours and b.id not in sources):
            continue
        center,_,width,length=rectangle(b.geom)
        x,z=origin=project(center).round(2)
        shape=[float(x),float(z),round(width,1),round(length,1)]
        preserve=sources.get(b.id)
        if j in neighbours and length<=180 and not b.geom.interiors:
            poly=orient(b.geom,sign=1)
            pts=project(np.asarray(poly.exterior.coords)[:-1])-origin
            if preserve is None:
                preserve=not use(b,land,center,width,length)
            shape.extend([pts.round(3).ravel().tolist(),preserve,b.id])
            stats["neighbourRings"]+=1
        elif not preserve:
            continue
        other.append(shape)
    return houses,other,stats
