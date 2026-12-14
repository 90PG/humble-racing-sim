"""Build supplemental low-poly city tiles from cached OSM PBFs. © OpenStreetMap contributors, ODbL."""
import argparse
import gzip
import json
import math
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely.geometry import Polygon, LineString, box
from shapely.ops import polygonize, unary_union

ROOT = Path(__file__).resolve().parents[1]
REGISTRIES = ('japan-prefectures', 'nz-regions')


def number(v):
    match = re.match(r'\s*(\d+(?:\.\d+)?)', v or '')
    return float(match[1]) if match else 0


def flat(coords):
    return [round(v, 1) for pair in coords for v in pair]


class Detail(osmium.SimpleHandler):
    def __init__(self, proj, lon, lat):
        super().__init__()
        self.transform = Transformer.from_crs(4326, proj, always_xy=True).transform
        x, z = self.xy(lon, lat)
        self.cx, self.cz = round(x), round(z)
        self.tiles, self.rails, self.coast = {}, [], []
        self.bounds = box(self.cx-2850, self.cz-2850, self.cx+2850, self.cz+2850)

    def xy(self, lon, lat):
        x, n = self.transform(lon, lat)
        return x, -n

    def tile(self, x, z):
        key = (math.floor(x/160)+8192)*16384+math.floor(z/160)+8192
        return self.tiles.setdefault(key, [[], [], [], []])

    def node(self, node):
        tree = node.tags.get('natural') == 'tree'
        crossing = node.tags.get('highway') == 'crossing' and node.tags.get('crossing') not in ('unmarked','no') and node.tags.get('crossing:markings') != 'no'
        if not tree and not crossing and node.tags.get('highway') != 'street_lamp':
            return
        x, z = self.xy(node.location.lon, node.location.lat)
        if max(abs(x-self.cx), abs(z-self.cz)) < 2850:
            self.tile(x,z)[1 if tree else 3 if crossing else 2].append([round(x,1),round(z,1),number(node.tags.get('height'))])

    def way(self, way):
        tag = way.tags
        coast = tag.get('natural') == 'coastline'
        rail = tag.get('railway') in ('rail','tram','light_rail','narrow_gauge') and tag.get('tunnel','no')=='no' and tag.get('bridge','no')=='no' and tag.get('layer','0')=='0'
        building = way.is_closed() and tag.get('building') not in (None,'no','roof','bridge') and not tag.get('min_height')
        if not (coast or rail or building) or len(way.nodes)<2:
            return
        pts=[self.xy(n.lon,n.lat) for n in way.nodes]
        if coast or rail:
            line=LineString(pts)
            if not line.intersects(self.bounds):
                return
            if coast:
                self.coast.append(line)
            if rail:
                self.rails.append(flat(line.simplify(.6).coords))
            return
        poly=Polygon(pts)
        if not poly.is_valid or poly.area<32:
            return
        x,z=poly.minimum_rotated_rectangle.centroid.coords[0]
        if max(abs(x-self.cx),abs(z-self.cz))>=2400:
            return
        h=number(tag.get('height')) or 3.15*number(tag.get('building:levels'))
        ring=poly.simplify(.45).exterior.coords[:-1]
        self.tile(x,z)[0].append([round(x,1),round(z,1),round(min(350,h),1),flat(ring)])

    def sea(self):
        if not self.coast:
            return []
        # WGS84 coastline keeps land on the left. The z axis points south in game space.
        edges=[s.intersection(self.bounds) for s in self.coast]
        ocean=[]
        for p in polygonize(unary_union([self.bounds.boundary,*edges])):
            if p.area<200: continue
            for line in self.coast:
                shared=line.intersection(p.boundary)
                if shared.length<1: continue
                seg=max(getattr(shared,'geoms',[shared]),key=lambda g:g.length)
                mid=seg.interpolate(.5,normalized=True)
                t=line.project(mid)
                a,b=line.interpolate(max(0,t-.1)),line.interpolate(t+.1)
                if p.contains(type(mid)(mid.x-(b.y-a.y),mid.y+(b.x-a.x))):
                    q=p.simplify(.75)
                    ocean.append([flat(r.coords[:-1]) for r in [q.exterior,*q.interiors]])
                break
        return ocean


def write_detail(prefix, region, detail):
    name = region['id']
    if not detail.tiles:
        raise ValueError(f'No features in {name}: check source coverage')
    sea=detail.sea()
    data=dict(origin=[detail.cx,detail.cz],radius=2400,tiles=detail.tiles,rails=detail.rails,sea=sea)
    target=ROOT/'maps'/f'{prefix}-detail-{name}.gz'
    target.write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),compresslevel=5,mtime=0))
    print(name,[sum(len(t[i]) for t in detail.tiles.values()) for i in range(4)],len(sea),target.stat().st_size,flush=True)



def extract(source, regions, prefix, proj):
    # Scan a common PBF once per batch, retaining all nodes of crossing ways.
    if not shutil.which('osmium'):
        # The Python distribution includes libosmium but not osmium-tool.
        # Dispatch the same complete ways to the small city windows.
        details=[Detail(proj,*r['origin']) for r in regions]
        stream=(osmium.FileProcessor(str(source),osmium.osm.NODE|osmium.osm.WAY)
                .with_locations().with_filter(osmium.filter.KeyFilter('natural','highway','railway','building')))
        for obj in stream:
            if obj.is_node():
                if obj.tags.get('natural')!='tree' and obj.tags.get('highway') not in ('crossing','street_lamp'):
                    continue
                nodes=[obj]
            else:
                if not (obj.tags.get('building') or obj.tags.get('railway') or obj.tags.get('natural')=='coastline'):
                    continue
                nodes=obj.nodes
            if not nodes or not all(n.location.valid() for n in nodes):
                continue
            lon,lat=nodes[0].location.lon,nodes[0].location.lat
            for region,detail in zip(regions,details):
                x,y=region['origin']
                if not (abs(lon-x)<.05 and abs(lat-y)<.044):
                    if obj.is_node() or (not obj.tags.get('railway') and obj.tags.get('natural')!='coastline'):
                        continue
                    if not any(abs(n.lon-x)<.05 and abs(n.lat-y)<.044 for n in nodes):
                        continue
                if obj.is_node():
                    detail.node(obj)
                else:
                    detail.way(obj)
        for region,detail in zip(regions,details):
            write_detail(prefix,region,detail)
        return
    with tempfile.TemporaryDirectory() as tmp:
        config = Path(tmp) / 'extract.json'
        jobs = []
        for region in regions:
            lon, lat = region['origin']
            jobs.append(dict(output=region['id']+'.osm.pbf',
                             bbox=[lon-.05, lat-.044, lon+.05, lat+.044]))
        config.write_text(json.dumps(dict(directory=tmp, extracts=jobs)))
        subprocess.run(['osmium','extract','-c',config,'-s','complete_ways',source],check=True)
        for region, job in zip(regions, jobs):
            detail=Detail(proj,*region['origin'])
            detail.apply_file(str(Path(tmp)/job['output']),locations=True)
            write_detail(prefix,region,detail)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,help='Use the same OSM snapshot as the national roads')
    parser.add_argument('regions', nargs='*', help='Region IDs (default: all registered regions)')
    args = parser.parse_args()
    registries = [json.loads((ROOT/'tools'/(r+'.json')).read_text()) for r in REGISTRIES]
    unknown = set(args.regions) - {p['id'] for d in registries for p in d['prefectures']}
    if unknown:
        parser.error(f'Unknown regions: {sorted(unknown)}')
    for data in reversed(registries):
        batches = {}
        for region in data['prefectures']:
            if args.regions and region['id'] not in args.regions:
                continue
            cache = ROOT/'.map-cache'/data['cacheDir']
            source = ROOT/data['source']['pbf'] if 'source' in data else cache/(region.get('pbfRegion',region['region'])+'-latest.osm.pbf')
            if args.source:
                source=args.source
            elif not source.exists():
                source = cache/(data['cacheDir']+'-latest.osm.pbf')
            batches.setdefault(source, []).append(region)
        for source, regions in batches.items():
            extract(source, regions, data['filePrefix'], data['projection']['proj'])
