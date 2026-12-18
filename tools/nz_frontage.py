"""Identify the accessible side of an NZ building in projected metres."""
import math

import numpy as np
from shapely import LineString, Point, STRtree, box
from shapely.ops import nearest_points
from pyproj.enums import TransformDirection

from nz_road_widths import TO_GAME
from nz_roads import number


def sidewalks(ways,bounds,buildings=()):
    """Keep mapped walks along public streets. A garden path or a crossing
    running up to the front door must not invalidate that house."""
    roads=[w for w in ways if street(w)]
    index=STRtree([w.line for w in roads])
    fronts=STRtree([b.geom for b in buildings])
    area=box(*bounds)
    paths=[]
    for w in ways:
        if (w.kind not in ("footway","path") or w.structure or w.tags.get("access") in ("private","no")
                or w.tags.get("covered")=="yes"):
            continue
        clipped=w.line.intersection(area)
        for line in getattr(clipped,"geoms",[clipped]):
            if line.length<1:
                continue
            coords=np.asarray(line.segmentize(7).coords)
            for a,b in zip(coords,coords[1:]):
                mid=Point((a+b)*.5)
                tangent=(b-a)/max(.001,np.linalg.norm(b-a))
                for j in index.query(mid,predicate="dwithin",distance=12):
                    road=roads[j]
                    gap=road.line.distance(mid)-road.width*.5
                    if not -.65<gap<4.2:
                        continue
                    along=road.line.project(mid)
                    vector=point(road.line.interpolate(along+2))-point(road.line.interpolate(max(0,along-2)))
                    if abs(tangent@vector)<.78*np.linalg.norm(vector):
                        continue
                    x,y=TO_GAME.transform(*np.column_stack([a,b]))
                    radius=min(2,max(.45,number(w.tags.get("width"),1.55)*.5))
                    if not w.tags.get("width") and len(fronts):
                        # Keep the observed centreline. Cap the *assumed*
                        # half-width where a footpath hugs an existing wall.
                        edge=LineString([a,b])
                        near=fronts.nearest(edge)
                        gap=edge.distance(buildings[near].geom)
                        radius=max(.36,min(radius,gap-.16))
                    paths.append([radius,*np.column_stack([x,-y]).round(2).ravel().tolist()])
                    break
    for w in roads:
        for side in (-1,1):
            label="left" if side==1 else "right"
            flag=w.tags.get("sidewalk:"+label,w.tags.get("sidewalk:both",w.tags.get("sidewalk")))
            if flag not in ("both",label,"yes"):
                continue
            radius=max(.36,min(2,number(w.tags.get("sidewalk:"+label+":width"),1.5)/2))
            # An explicit separately mapped walk already has its own path.
            distance=w.width*.5+.2+radius
            clipped=w.line.offset_curve(side*distance).intersection(area)
            for line in getattr(clipped,"geoms",[clipped]):
                if line.length<.5:
                    continue
                coords=np.asarray(line.segmentize(6).coords)
                for a,b in zip(coords,coords[1:]):
                    edge=LineString([a,b])
                    if len(fronts) and edge.distance(buildings[fronts.nearest(edge)].geom)<radius+.2:
                        continue
                    x,y=TO_GAME.transform(*np.column_stack([a,b]))
                    paths.append([radius,*np.column_stack([x,-y]).round(2).ravel().tolist()])
    return paths


def street(w):
    t=w.tags
    return (w.kind in ("primary","secondary","tertiary","residential","living_street","unclassified","service")
            and not w.structure and not t.get("highway","").endswith("_link")
            and t.get("covered") in (None,"no") and t.get("area")!="yes"
            and not t.get("railway") and t.get("junction") not in ("roundabout","circular")
            and t.get("service") in (None,"alley") and w.accessible
            and t.get("maxspeed") not in ("NZ:rural","NZ:motorway")
            and number(t.get("maxspeed"),0)<100)


def point(p):
    return np.array([p.x,p.y])


def grade(samples,a,b):
    length=np.linalg.norm(b-a)
    xy=np.linspace(a,b,max(3,round(length)+1))
    h=samples.terrain.at(xy)
    if not np.all(np.isfinite(h)):
        return None
    return float(max(abs(h[-1]-h[0])/max(length,1),np.max(abs(np.diff(h)))*.45))


def paved(samples,start,end):
    """Look across a strip for two edges and along it for continuous paving.
    Return just a candidate. The renderer clips it against the final road bed."""
    lengths=np.linalg.norm(end-start,axis=1)
    if not len(lengths):
        return None
    direction=(end-start)/lengths[:,None]
    normal=direction[:,::-1]*[1,-1]
    t=np.linspace(.035,.965,min(80,max(9,int(lengths.max()/.45))))
    offset=np.array([-2.2,-1.85,-.95,-.5,0,.5,.95,1.85,2.2])
    xy=(start[:,None,None,:]+(end-start)[:,None,None,:]*t[None,:,None,None]+
        offset[None,None,:,None]*normal[:,None,None,:])
    rgb=samples.rgb.at(xy)
    ground=samples.ground.at(xy[:,:,2:7:2])
    top=samples.surface.at(xy[:,:,2:7:2])
    clear=(np.isfinite(ground)&np.isfinite(top)&(top-ground<.8)&(top-ground>-.3)).all(axis=2)
    flat=np.ptp(ground,axis=2)<.38
    visible=clear&flat
    mid=rgb[:,:,2:7]
    tone=mid.mean(axis=3)
    grey=(np.ptp(mid,axis=3)<34)&(tone>52)&(tone<211)&(mid[:,:,:,1]-mid[:,:,:,0]<10)
    path=(grey.sum(axis=2)>=4)&(np.std(tone,axis=2)<20)&visible
    centre=np.median(mid,axis=2)
    left,right=rgb[:,:,:2].mean(axis=2),rgb[:,:,7:].mean(axis=2)
    edge=[(np.linalg.norm(centre-colours,axis=2)>28)&path for colours in (left,right)]
    # Do not mistake a short footpath crossing, uniformly paved frontage,
    # roof shadow or the edge of a playing field for a vehicle entrance.
    support=path.mean(axis=1)
    sides=np.minimum(edge[0].mean(axis=1),edge[1].mean(axis=1))
    grade_ok=(np.abs(np.diff(ground[:,:,1],axis=1)).max(axis=1)<.47)&(
        np.abs(ground[:,0,1]-ground[:,-1,1])<.24*lengths)
    accept=(support>=.76)&(sides>=.28)&grade_ok&(visible.mean(axis=1)>.89)&(path[:,-3:].sum(axis=1)>=2)
    if not accept.any():
        return None
    score=np.where(accept,support*.72+sides*.28,0)
    k=score.argmax()
    return int(k),round(49+41*score[k])


class StreetIndex:
    def __init__(self,ways,buildings,samples,widths):
        self.samples=samples
        self.buildings=buildings
        self.blocks=STRtree([b.geom for b in buildings])
        self.streets=[w for w in ways if street(w)]
        self.roads=STRtree([w.line for w in self.streets])
        self.entries=[w.line for w in ways if w.tags.get("service")=="driveway" and not w.structure
                      and w.tags.get("covered") in (None,"no") and w.tags.get("access")!="no"]
        self.driveways=STRtree(self.entries)
        self.widths={}
        for way,points in widths.items():
            xy=np.asarray(points)
            e,n=TO_GAME.transform(xy[:,0],-xy[:,1],direction=TransformDirection.INVERSE)
            self.widths[int(way)]=np.column_stack([e,n,xy[:,2]])

    def width(self,w,road):
        if w.id in self.widths:
            points=self.widths[w.id]
            dist=np.linalg.norm(points[:,:2]-road,axis=1)
            if dist.min()<22:
                return float(points[dist.argmin(),2]),"ortho-width"
        return w.width, "osm-width" if w.tags.get("width") or w.tags.get("width:carriageway") else "road-class"

    def blocked(self,building,line,radius=0):
        for j in self.blocks.query(line,predicate="dwithin",distance=radius):
            if self.buildings[j].id!=building.id:
                return True
        return False

    def mapped(self,building,w,entries,half):
        """Keep the original bend of a driveway heading to a back lot."""
        best=None
        for i in entries:
            line=self.entries[i]
            coords=np.asarray(line.coords)
            if w.line.distance(Point(coords[0]))<w.line.distance(Point(coords[-1])):
                coords=coords[::-1]
            dist=building.geom.distance(Point(coords[0]))
            if dist>6.5 or w.line.distance(Point(coords[-1]))>half+1.6:
                continue
            path=LineString(coords)
            if self.blocked(building,path,.7):
                continue
            if any((grade(self.samples,a,b) or 0)>.42 for a,b in zip(coords,coords[1:])):
                continue
            cost=dist+line.length*.07
            if best is None or cost<best[0]:
                best=cost,coords
        return best[1] if best else None

    def aerial(self,building,w,center,normal,distance,half):
        if distance<half+5 or distance>half+33:
            return None
        # Probe perpendicular strips across the frontage, allowing a side
        # driveway just outside the footprint on a corner or narrow site.
        side=normal[::-1]*[1,-1]
        ring=np.asarray(building.geom.exterior.coords)-center
        a,b=(ring@side).min(),(ring@side).max()
        offsets=np.arange(a-1.6,b+1.61,.45)
        start=center+offsets[:,None]*side+normal*((ring@normal).max()+1.)
        end=center+offsets[:,None]*side+normal*(distance-half-.15)
        if np.linalg.norm(start[0]-end[0])<3.1:
            return None
        hit=paved(self.samples,start,end)
        if hit:
            k,q=hit
            line=LineString([start[k],end[k]])
            if (not self.blocked(building,line,1.24) and
                    abs(w.line.distance(Point(end[k]))-half)<1.9):
                return np.stack([start[k],end[k]]),q
        return None

    def frontage(self,building,center,ground):
        poly=building.geom
        nearby=sorted(self.roads.query(poly,predicate="dwithin",distance=51))
        if not nearby:
            return None
        entries=sorted(self.driveways.query(poly,predicate="dwithin",distance=6.5))
        candidates=[]
        directions=[]
        blocked=False
        for i in nearby:
            w=self.streets[i]
            road=point(nearest_points(Point(center),w.line)[1])
            delta=road-center
            length=float(np.linalg.norm(delta))
            if length<.1:
                continue
            normal=delta/length
            width,width_source=self.width(w,road)
            half=width*.5
            edge=road-normal*half
            facade=point(nearest_points(poly,Point(edge))[0])
            setback=max(0.,poly.distance(w.line)-half)
            if setback<23:
                directions.append(normal)
            path=LineString([facade,edge])
            rise=grade(self.samples,facade,edge)
            road_ground=float(self.samples.terrain.at(road))
            # Refuse a street on another terrace even if the nearest DEM
            # sample at the facade falls on the lower side of a retaining wall.
            diff=abs(road_ground-ground) if ground is not None and math.isfinite(road_ground) else None
            slope=(rise is not None and rise>.14) or (diff is not None and diff>1.65)
            hidden=self.blocked(building,path,.72)
            blocked |= hidden
            drive=self.mapped(building,w,entries,half)
            source="osm-driveway"
            confidence=94
            if drive is None:
                if ((rise or 0)>.46 or (diff or 0)>max(3.,.36*length)):
                    continue
                evidence=self.aerial(building,w,center,normal,length,half)
                if evidence:
                    drive,confidence=evidence
                    source="ortho-driveway"
                elif hidden or setback>35:
                    continue
                else:
                    source="accessible-road"
                    confidence=67 if rise is not None else 42
            # A mapped entrance outweighs an aerial candidate, which in turn
            # outweighs a nearer but unconfirmed wall at a corner.
            score={"osm-driveway":-200,"ortho-driveway":-100,"accessible-road":0}[source]
            score+=setback+15*(rise or 0)-confidence*.07+(5 if w.kind=="service" else 0)
            if drive is not None:
                toward=drive[-1]-center
                normal=toward/max(.01,np.linalg.norm(toward))
            candidates.append((score,w.id,normal,source,confidence,setback,drive,slope,hidden,width_source))
        corner=any(-.42<a@b<.58 for i,a in enumerate(directions) for b in directions[:i])
        result=dict(front=None,drive=None,road=None,setback=None,corner=corner,rear=blocked,slope=False)
        ev=dict(front=("unresolved",0),drive=("unresolved",0),road=("unresolved",0),
                setback=("unresolved",0),corner=("street-topology",80),rear=("sightline",67),slope=("unresolved",0))
        if candidates:
            _,road,normal,source,q,gap,drive,slope,hidden,width_source=min(candidates,key=lambda v:v[:2])
            result.update(front=normal,drive=drive,road=road,setback=round(gap,2),slope=bool(slope),
                          rear=bool(hidden or gap>25))
            ev.update(front=(source,q),road=(source,q),setback=(width_source,64 if width_source=="road-class" else 85),
                      slope=("dem",86) if ground is not None else ("unresolved",0))
            if drive is not None:
                ev["drive"]=source,q
        return dict(**result,evidence=ev)
