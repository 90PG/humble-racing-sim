"""Run with the GIS venv. All fixtures are local and all network access is mocked."""
from contextlib import closing
from pathlib import Path
import base64
import gzip
import hashlib
import json
import sqlite3
import struct
import sys
import tempfile
import unittest
from zipfile import ZipFile
from unittest.mock import patch, Mock

import numpy as np
from shapely import LineString, Polygon, box
from shapely.affinity import translate

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from nz_cache import RasterCache,workspace,tile_workspace,PBF,managed_pbf,prune_pbf,fingerprint
from nz_roads import Way,Building,extent,cell,road_index,INDEX_VERSION
from nz_map import select_tiles,ALGORITHM,arguments,SurveyCache
from nz_coverage import inventory,expand_inventory,terrain_at,fine_terrain_at
from nz_linz import Cache,Asset,Catalog,sheet_bounds,ordered_collections
from nz_gardens import ground_labels,ground_cover
from nz_houses import observations,specifications,use,survey,unique,footprint
from nz_frontage import StreetIndex,paved,street
from nz_markings import strokes
from nz_samples import Samples,prioritise_imagery
from nz_survey_store import TileStore,block_name
from nz_streets import lamp_height, generate, ensure_streets, assign_controllers, traffic_limits, lane_rules, regulatory_signs
from nz_release import release
from nz_roads import json_bytes


def way(points,i=1,kind="residential",**tags):
    return Way(i,LineString(points),{"highway":kind,**tags})


def plot():
    return Building("w105.0",box(-7,-5,7,5),{"building":"house"})


def terrain():
    sample=Samples((-51,-51,51,51),[],[],[])
    sample.ground.values.fill(10)
    sample.surface.values.fill(10)
    sample.rgb.values[:]=[115,120,122]
    return sample


def roof(sample,tags,kind="gabled"):
    # The ground rises across the house. Both eaves are at 13 m, on a
    # horizontal plane, while the ridge is at 15 m above the same datum.
    g=sample.ground
    i,j=np.indices(g.values.shape)
    x,y=g.w+j+.5,g.n-i-.5
    g.values[:]=10+.13*y
    dist=5-abs(y)
    if kind=="hipped":
        dist=np.minimum(dist,7-abs(x))
    sample.surface.values[:]=13+.4*dist
    sample.surface.values[(x>1)&(x<3)&(y>1)]=19.3
    b=plot()
    b.tags.update(tags)
    obs=observations(b.geom,np.zeros(2),np.array([1.,0]),b.tags,sample)
    return specifications(b,obs,10)


class Houses(unittest.TestCase):
    def test_absolute_roof_on_slope_and_outlier(self):
        for kind in ("gabled","hipped"):
            result=roof(terrain(),{},kind)
            self.assertEqual(result["shape"],kind)
            self.assertAlmostEqual(result["eave"],3,delta=.07)
            self.assertAlmostEqual(result["ridge"],5,delta=.07)
            self.assertAlmostEqual(result["ground"],10,delta=.02)
            self.assertEqual(result["evidence"]["eave"][0],"lidar-fit")
            self.assertEqual(result["levels"],1)

    def test_shadows_and_canopy_cannot_create_roof(self):
        for rgb in ([20,20,20],[67,125,75]):
            sample=terrain()
            sample.rgb.values[:]=rgb
            result=roof(sample,{})
            self.assertIsNone(result["colour"])
            self.assertEqual(result["evidence"]["eave"][0],"nz-default")
            self.assertLess(result["eave"],result["ridge"])

    def test_tags_win_and_roof_is_not_counted_twice(self):
        result=roof(terrain(),{"height":"7.5 m","building:levels":"2","roof:height":"1.6",
                    "roof:shape":"gabled","roof:orientation":"across","roof:material":"tiles",
                    "roof:colour":"#ca5b42","building:material":"brick","building:colour":"cream"})
        self.assertEqual(result["levels"],2)
        self.assertEqual(result["ridge"],7.5)
        self.assertAlmostEqual(result["eave"],5.9)
        self.assertEqual(result["wall"],"brick")
        self.assertEqual(result["colour"],0xca5b42)
        self.assertEqual(result["roof"],"tiles")
        self.assertEqual(abs(result["axis"][1]),1)
        self.assertEqual(result["evidence"]["axis"][0],"osm-orientation")
        self.assertEqual(result["evidence"]["joinery"][0],"nz-default")

    def test_bare_earth_fall_and_shared_outline(self):
        sample=terrain()
        b=plot()
        mate=Building("w106.0",box(7,-5,19,5),{"building":"house"})
        buildings=[b,mate]
        index=StreetIndex([],buildings,sample,{})
        i,j=np.indices(sample.ground.values.shape)
        sample.ground.values[:]=10+.25*(sample.ground.w+j+.5)
        ring,grade,adjacent=footprint(b,buildings,index.blocks,sample,10,np.zeros(2))
        self.assertTrue(adjacent)
        self.assertEqual(len(grade)*2,len(ring))
        self.assertAlmostEqual(max(grade)-min(grade),3.5,delta=.15)
        sample.ground.values[:]=np.nan
        self.assertIsNone(footprint(b,buildings,index.blocks,sample,10,np.zeros(2))[1])

    def test_missing_data_fallback_is_repeatable(self):
        b=plot()
        sample=Samples((-20,-20,20,20),[],[],[])
        obs=observations(b.geom,np.zeros(2),np.array([1.,0]),b.tags,sample)
        result=specifications(b,obs,10)
        self.assertIsNone(result["ground"])
        self.assertIn(result["levels"],(1,2))
        self.assertEqual(result["evidence"]["ground"][0],"game-terrain")
        self.assertEqual(result["porch"],specifications(b,obs,10)["porch"])
        self.assertTrue(all(0<=q<=100 for _,q in result["evidence"].values()))

    def test_nonresidential_and_coincident_relations(self):
        b=plot()
        other=Building("r97.0",translate(b.geom,xoff=.1),{"building":"yes"})
        self.assertEqual([b],unique([other,b]))
        self.assertEqual([b],unique([b,other]))
        self.assertIsNone(use(other,[(box(-8,-6,8,6),"commercial")],[0,0],10,14))
        for attrs in [{"shop":"supermarket"},{"building":"industrial"},{"building:levels":"3"},
                      {"building:use":"commercial"},{"height":"18"},{"amenity":"school"}]:
            b=plot()
            b.tags.update(attrs)
            self.assertIsNone(use(b,[],[0,0],10,14))

    def test_wide_wings_keep_actual_floor_area_and_use(self):
        lot=box(-25,-25,25,25)
        b=Building('w55.0',box(-11,-10.5,11,10.5).difference(box(.4,-2,14,14)),{'building':'yes'})
        self.assertLess(b.geom.area,335)
        self.assertEqual(use(b,[(lot,'residential')],[0,0],21,22)[0],'residential-land')
        self.assertIsNone(use(b,[],[0,0],21,22))
        self.assertIsNone(use(b,[(lot,'commercial')],[0,0],21,22))
        b.tags['building:levels']='4'
        self.assertIsNone(use(b,[(lot,'residential')],[0,0],21,22))

    def test_driveway_overrules_nearest_public_side(self):
        b=plot()
        near=way([(-24,11),(24,11)])
        actual=way([(23,-50),(23,48)],2)
        drive=way([(23,-2),(9,0)],3,"service",service="driveway",access="private")
        for tag in ({"bridge":"yes"},{"tunnel":"yes"},{"layer":"1"},{"covered":"yes"},
                    {"motorcar":"no"},{"junction":"roundabout"},{"maxspeed":"100"},
                    {"highway":"trunk"},{"highway":"motorway"},{"highway":"primary_link"}):
            w=way([(-40,-9),(40,-9)],4,**tag)
            self.assertFalse(street(w))
            index=StreetIndex([near,w,actual,drive],[b],terrain(),{})
            info=index.frontage(b,np.zeros(2),10)
            self.assertTrue(info["corner"])
            self.assertEqual(info["road"],2)
            self.assertGreater(info["front"][0],.95)
            self.assertEqual(info["evidence"]["front"][0],"osm-driveway")
            self.assertAlmostEqual(info["setback"],16-actual.width/2,delta=.01)

    def test_back_lot_without_visible_access_and_steep_cut(self):
        b=plot()
        obstacle=Building("w9.0",box(-8,8,8,16),{"building":"house"})
        route=way([(-42,22),(42,22)])
        samples=terrain()
        rear=StreetIndex([route],[b,obstacle],samples,{}).frontage(b,np.zeros(2),10)
        self.assertTrue(rear["rear"])
        self.assertIsNone(rear["front"])
        samples.ground.values[:52]=24
        cut=StreetIndex([route],[b],samples,{}).frontage(b,np.zeros(2),10)
        self.assertIsNone(cut["front"])

    def test_aerial_driveway_rejects_patio_tree_and_ditch(self):
        samples=terrain()
        a,b=np.array([[0.,7.]]),np.array([[0.,18.]])
        self.assertIsNone(paved(samples,a,b))
        rgb=samples.rgb
        x=rgb.w+(np.arange(rgb.cols)+.5)*rgb.step
        rgb.values[:,abs(x)>1.5]=[42,122,40]
        self.assertIsNotNone(paved(samples,a,b))
        samples.surface.values[:]=13
        self.assertIsNone(paved(samples,a,b))
        samples.surface.values[:]=10
        samples.ground.values[:,73:]=8
        self.assertIsNone(paved(samples,a,b))

    def test_single_owner_at_nztm_seam(self):
        a,b,c,d=extent((1,0))
        home=Building("w2.0",translate(plot().geom,xoff=c,yoff=b+124),{"building":"house"})
        roads=[way([(c-40,b+143),(c+41,b+143)]),way([(c-20,b+79),(c-20,b+165)],2)]
        samples=Samples((c-44,b+72,c+44,b+170),[],[],[])
        rows=[]
        for key in [(1,0),(2,0)]:
            homes,_,_=survey(key,[home,home],[],roads,samples,{})
            rows+=homes
        self.assertEqual([h["id"] for h in rows],[home.id])
        self.assertEqual(cell(c,b+124),(2,0))
        self.assertTrue(rows[0]["corner"])
        self.assertEqual(rows[0]["evidence"]["ring"][0],"osm")

    def test_concave_neighbour_across_a_core_seam_keeps_its_original_use(self):
        _,south,x,_=extent((1,0))
        y=south+100
        home=Building("w2.0",box(x-16,y-5,x-2,y+5),{"building":"house"})
        wing=box(x-1,y-8,x+14,y+8).difference(box(x-3,y-4,x+8,y+4))
        school=Building("w3.0",wing,{"building":"school"})
        route=way([(x-40,y+17),(x+42,y+17)])
        samples=Samples((x-42,y-35,x+42,y+35),[],[],[])
        rows,context,_=survey((1,0),[school,home],[],[route],samples,{})
        self.assertEqual([h["id"] for h in rows],["w2.0"])
        self.assertEqual(len(context),1)
        *_,ring,preserve,id_=context[0]
        self.assertEqual(id_,school.id)
        self.assertTrue(preserve)
        self.assertEqual(len(ring),16)
        projected=Polygon(np.array(ring).reshape(-1,2))
        self.assertTrue(projected.is_valid)
        self.assertLess(projected.area,projected.minimum_rotated_rectangle.area*.8)

    def test_adjacent_terraces_keep_common_nodes_and_compatible_perimeter_elevations(self):
        w,s,_,_=extent((2,2))
        x,y=w+100,s+268
        def half(i,offset):
            p=Polygon([(0,-6),(.055,0),(0,6),(offset,6),(offset,-6)])
            return Building(i,translate(p,xoff=x,yoff=y),{"building":"terrace"})
        rows=[half("w5.0",-7),half("w6.0",7)]
        route=way([(x-40,y+17),(x+42,y+17)])
        samples=Samples((x-42,y-35,x+42,y+35),[],[],[])
        dem=samples.ground
        dem.values[:]=10+.17*(dem.n-np.indices(dem.values.shape)[0]-.5-y)
        houses,_,stats=survey((2,2),rows,[],[route],samples,{})
        self.assertEqual(stats["sharedBoundary"],2)
        def corners(h):
            self.assertEqual(h["evidence"]["site"][0],"dem-perimeter")
            ring=np.array(h["ring"]).reshape(-1,2)+[h["x"],h["z"]]
            return {tuple(p.round(3)):v+h["ground"] for p,v in zip(ring,h["site"])}
        first,second=map(corners,houses)
        self.assertEqual(len(first.keys()&second.keys()),3)
        for point in first.keys()&second.keys():
            self.assertAlmostEqual(first[point],second[point],delta=.015)

    def test_cover_excludes_shadow_and_elevated_returns(self):
        rgb=np.repeat(np.array([[62,110,60],[121,121,121],[24,30,23],[63,124,60]])[:,None],4,axis=1)
        self.assertEqual(ground_labels(rgb,np.array([.1,.2,.05,2.5])).tolist(),[1,2,0,0])
        w,s,e,n=extent((3,4))
        bounds=(w,s,w+60,s+60)
        sample=Samples(bounds,[],[],[])
        sample.rgb.values[:]=[72,139,58]
        sample.ground.values.fill(1)
        sample.surface.values.fill(1)
        records,stats=ground_cover(sample,bounds,[way([(w,s+30),(w+60,s+30)])])
        self.assertTrue(records and stats["lawn"]>1500)
        self.assertEqual(stats["paving"],0)
        self.assertTrue(all(len(base64.b64decode(data))==6400 for _,_,data in records))

    def test_line_strokes_are_thin_and_supported(self):
        rgb=np.ones((150,150,3),np.uint8)*76
        mask=np.ones(rgb.shape[:2],np.uint8)
        rgb[47:49,22:106]=[220,204,48]
        rgb[80:101,35:86]=211
        lines=list(strokes(rgb,mask,.075))
        self.assertEqual(len(lines),1)
        self.assertEqual(lines[0][2],1)
        self.assertFalse(list(strokes(rgb,mask*0,.075)))

class CacheTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=(Path(self.tmp.name)/"managed").resolve()
        self.root.mkdir()

    def test_inspect_reports_actual_pixel_and_never_assigns_flight_dates_to_contours(self):
        dem=self.root/"maps/nz-dem8"
        audit=self.root/".map-cache/road-dem"
        dem.mkdir(parents=True)
        (audit/"coverage").mkdir(parents=True)
        block="BP30-53"
        tile="BP30_10000_0505"
        pixels=np.zeros((512,512),dtype="<i2")
        pixels[403,439]=-8303
        raw=gzip.compress(pixels.tobytes())
        (dem/(block+".gz")).write_bytes(raw)
        (dem/(block+".gz.rev")).write_text("test")
        (dem/"index.json").write_bytes(json_bytes(dict(files={block:[hashlib.sha256(raw).hexdigest(),"test"]})))
        (audit/"road-coverage.json").write_bytes(json_bytes(dict(sourceTiles={tile:["survey"]})))
        mask=np.zeros((512,512),dtype="uint8")
        mask[403,439]=1
        mask[403,438]=2
        (audit/"coverage"/(block+".gz")).write_bytes(gzip.compress(mask.tobytes()))
        point=terrain_at(self.root,1731999,5442001)
        self.assertEqual(point["heightMetres"],169.7)
        self.assertEqual(point["sheetCandidates"],[{"id":"survey"}])
        other=terrain_at(self.root,1731991,5442001)
        self.assertEqual(other["source"],"contour")
        self.assertNotIn("sheetCandidates",other)
        self.assertIsNone(terrain_at(self.root,1732000,5442001))

    def test_lru_preview_and_external_file_protection(self):
        root=self.root
        original=root.parent/"external.tiff"
        original.write_bytes(b"photo")
        with closing(RasterCache(root,8)) as files:
            managed=root/"windows"/"hash"
            managed.mkdir(parents=True)
            a,b,c,d,e=[managed/(name+".tiff") for name in "abcde"]
            for f in (a,b,c,d):
                f.write_bytes(b"data")
                files.touch(f,created=True)
            b.with_suffix(".sha256").write_text("old")
            files.touch(a)
            c.write_bytes(b"changed owner")
            d.unlink()
            d.symlink_to(original)
            e.write_bytes(b"borrowed")
            files.touch(e)
            files.touch(original,created=True)
            files.touch((root/"survey.sqlite"),created=True)
            self.assertEqual(files.trim(4,False,lambda msg: None),4)
            self.assertTrue(b.is_file())
            self.assertEqual(files.trim(4,True,lambda msg: None),4)
            self.assertTrue(a.is_file())
            self.assertFalse(b.exists() or b.with_suffix(".sha256").exists())
            self.assertTrue(c.exists() and d.is_symlink() and e.exists() and original.exists())
            self.assertEqual(files.status(),{"files":1,"bytes":4})

    def test_each_tile_drops_new_rasters_and_keeps_existing_inputs(self):
        self.assertEqual(arguments(["update"]).cache_mib,0)
        self.assertEqual(arguments(["build","--all"]).cache_mib,0)
        self.assertEqual(arguments(["update","--cache-mib","50"]).cache_mib,50)
        with closing(RasterCache(self.root,0)) as files:
            cache=Cache(self.root,offline=True,rasters=files)
            self.addCleanup(cache.http.close)
            borrowed=self.root/"nz-imagery"/"test"/"a.tiff"
            borrowed.parent.mkdir(parents=True)
            borrowed.write_bytes(b"photo")
            files.touch(borrowed,created=True)
            asset=Asset("rgb","nz-imagery/test/a.tiff",hashlib.sha256(b"photo").hexdigest(),
                        .1,(0,0,100,100),"title","author")
            for i in range(2):
                with tile_workspace(cache,False,lambda s:None) as tile:
                    self.assertEqual(tile.cached(asset),borrowed)
                    self.assertEqual(len(list(self.root.glob("raw-*"))),1)
                    path=tile.raw/"windows"/"hash"/"new.tiff"
                    path.parent.mkdir(parents=True)
                    path.write_bytes(b"new")
                    tile.rasters.touch(path,created=True)
                    tile.verified["test"]=path
                    path.with_suffix(".sha256").write_text(tile.checked_digest(path))
                self.assertFalse(tile.raw.exists())
                self.assertFalse(cache.verified or cache.checked)
                self.assertEqual(borrowed.read_bytes(),b"photo")
                self.assertEqual(files.status(),{"files":1,"bytes":5})
            with self.assertRaises(KeyboardInterrupt),tile_workspace(cache,False,print) as tile:
                (tile.raw/"failed.part").write_bytes(b"incomplete")
                raise KeyboardInterrupt()
            self.assertFalse(tile.raw.exists())
            self.assertEqual(cache.raw,self.root)
            self.assertTrue(borrowed.exists())

    def test_failed_readback_rolls_back_the_whole_tile(self):
        old=dict(algorithm=ALGORITHM,widths={},paint=[],stats={"paint":{}},houses=[],credits=[])
        key=(7,-9)
        with closing(TileStore(self.root)) as store:
            store.save(key,"sig",old,"before")
            with patch.object(store,"hit",return_value=False),self.assertRaisesRegex(ValueError,"写入校验"):
                store.save(key,"new",dict(old,widths={3:[[1,2,4.2]]}),"after")
            self.assertTrue(store.hit(key,"sig"))
            self.assertEqual(store.previous(key),old)
            self.assertEqual(store.known("before",ALGORITHM),{key})
            self.assertEqual(store.db.execute("SELECT count(*) FROM profiles").fetchone()[0],0)

    def test_temporary_refresh_preserves_a_previous_extract(self):
        path=self.root/PBF
        path.write_bytes(b"developer file")
        with self.assertRaises(InterruptedError):
            with workspace(self.root,True,20) as rasters:
                cache=Cache(self.root,refresh=True,rasters=rasters)
                self.addCleanup(cache.http.close)
                newer=b"new"
                cache.http.get=Mock(return_value=Mock(text=hashlib.md5(newer).hexdigest()))
                with patch("nz_linz.download",side_effect=lambda http,url,p,*args:p.write_bytes(newer)):
                    downloaded=cache.pbf()
                self.assertEqual(downloaded.parent,rasters.root)
                self.assertEqual(downloaded.read_bytes(),newer)
                self.assertEqual(path.read_bytes(),b"developer file")
                raise InterruptedError()
        self.assertFalse(downloaded.exists())
        self.assertEqual(path.read_bytes(),b"developer file")
        self.assertFalse(managed_pbf(self.root))

    def test_index_and_osm_pruning(self):
        path=self.root/PBF
        path.write_bytes(b"automatic input")
        stamp=fingerprint(path)
        (self.root/"downloaded-osm.json").write_text(json.dumps(stamp))
        self.assertFalse(managed_pbf(self.root))
        with closing(sqlite3.connect(self.root/"ways.sqlite")) as db,db:
            db.execute("CREATE TABLE source(key BLOB,sha256 TEXT)")
            db.execute("INSERT INTO source VALUES (?,?)",(json.dumps([INDEX_VERSION,*stamp]),"ok"))
        self.assertTrue(managed_pbf(self.root))
        prune_pbf(self.root,False,lambda s:None)
        self.assertTrue(path.exists())
        prune_pbf(self.root,True,lambda s:None)
        self.assertFalse(path.exists())
        cache=Cache(self.root,offline=True)
        self.addCleanup(cache.http.close)
        with closing(road_index(cache)) as db:
            self.assertEqual(db.execute("SELECT sha256 FROM source").fetchone()[0],"ok")

    def test_persistent_refresh_does_not_overwrite_supplied_extract(self):
        path=self.root/PBF
        path.write_bytes(b"developer file")
        newer=b"new automatic input"
        cache=Cache(self.root,refresh=True)
        self.addCleanup(cache.http.close)
        cache.http.get=Mock(return_value=Mock(text=hashlib.md5(newer).hexdigest()))
        def acquire(http,url,path,*args):
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(newer)
        with patch("nz_linz.download",side_effect=acquire):
            downloaded=cache.pbf()
        self.assertEqual(downloaded.read_bytes(),newer)
        self.assertEqual(path.read_bytes(),b"developer file")
        self.assertFalse(managed_pbf(self.root))
        self.assertNotEqual(path,downloaded)

    def test_skipped_tiles_are_resumable_and_reconsidered(self):
        with closing(TileStore(self.root)) as store:
            key=(7,-9)
            store.skip(key,"osm",ALGORITHM)
            self.assertIn(key,store.unavailable("osm",ALGORITHM))
            self.assertFalse(store.unavailable("new",ALGORITHM))
            self.assertFalse(store.unavailable("osm","new-algorithm"))
            store.save(key,"signature",{"algorithm":ALGORITHM,"houses":[],"widths":{},
                                       "stats":{"paint":{}},"paint":[],"credits":[]},"osm")
            self.assertFalse(store.unavailable("osm",ALGORITHM))
            self.assertIn(key,store.known("osm",ALGORITHM))

    def test_failed_range_read_switches_to_whole_file_only_online(self):
        from rasterio.errors import RasterioIOError
        asset=Asset("rgb","nz-imagery/test/a.tiff","f"*64,.1,(0,0,100,100),"title","author")
        cache=SurveyCache(self.root,report=lambda s:None)
        self.addCleanup(cache.http.close)
        roi=box(20,20,30,30)
        window=cache.window(asset,roi)
        with patch.object(Cache,"crop",side_effect=RasterioIOError("short read")):
            cache.offline=True
            with self.assertRaises(RasterioIOError):
                cache.crop(asset,window)
            self.assertFalse(cache.whole)
            cache.offline=False
            self.assertIsNone(cache.crop(asset,window))
            self.assertIsNone(cache.window(asset,roi))

    @staticmethod
    def partial(content,span,tag='"one"'):
        from unittest.mock import MagicMock
        result=MagicMock()
        result.__enter__.return_value=result
        result.status_code=206
        result.headers={"ETag":tag,"Content-Range":f"bytes {span}/{len(content)}"}
        a,b=map(int,span.split("-"))
        result.iter_content.return_value=[content[a:b+1]]
        return result

    def test_retry_starts_at_first_unread_byte_and_rejects_changed_sources(self):
        import requests
        from nz_cog import PinnedRangeReader
        session=Mock()
        reader=PinnedRangeReader(session,"https://example.org/imagery",'"one"',10)
        reader.seek(2)
        def broken():
            yield b"23"
            raise requests.ConnectionError("lost connection")
        data=b"0123456789"
        first=self.partial(data,"2-7")
        first.iter_content.side_effect=lambda _:broken()
        session.get.side_effect=[first,self.partial(data,"4-7")]
        self.assertEqual(reader.read(6),b"234567")
        ranges=[c.kwargs["headers"]["Range"] for c in session.get.call_args_list]
        self.assertEqual(ranges,["bytes=2-7","bytes=4-7"])
        for bad in [self.partial(data,"8-9",'"changed"'),self.partial(data,"1-2")]:
            session.get.side_effect=[bad]
            with self.assertRaises(OSError):
                reader.read(2)
            self.assertEqual(reader.tell(),8)

    def test_short_range_retry_preserves_partial_edges_mask_and_projection(self):
        import rasterio
        from rasterio.errors import RasterioIOError
        from rasterio.transform import from_origin
        from rasterio.windows import Window
        cache=SurveyCache(self.root,report=lambda s:None)
        self.addCleanup(cache.http.close)
        original=self.root/"photo.tiff"
        rgb=np.arange(3*47*67,dtype=np.uint8).reshape(3,47,67)
        valid=(rgb[0]%3!=0).astype(np.uint8)*255
        win=Window(5,11,56,30)
        transform=from_origin(1800000,5400000,.1,.1)
        with rasterio.open(original,"w",driver="GTiff",count=3,width=67,height=47,dtype="uint8",
                           crs="EPSG:2193",transform=transform,tiled=True,blockxsize=16,blockysize=16) as f:
            f.write(rgb)
            f.write_mask(valid)
            asset=Asset("rgb","nz-imagery/test/a.tiff","a"*64,.1,tuple(f.bounds),"title","author")
            placement=f.window_transform(win)
        cache.etags[asset.checksum]='"one"'
        data=original.read_bytes()
        def fetch(url,headers,**kw):
            self.assertEqual(headers["If-Match"],'"one"')
            return self.partial(data,headers["Range"][6:])
        cache.http.get=Mock(side_effect=fetch)
        with patch.object(Cache,"crop",side_effect=RasterioIOError("truncated")), \
                patch.object(cache,"size",return_value=len(data)):
            path=cache.crop(asset,win)
        self.assertTrue(cache.valid_chip(path))
        self.assertFalse(cache.whole)
        with rasterio.open(path) as f:
            self.assertEqual(f.transform,placement)
            self.assertEqual(f.crs.to_epsg(),2193)
            np.testing.assert_array_equal(f.read(),rgb[:,11:41,5:61])
            np.testing.assert_array_equal(f.dataset_mask(),valid[11:41,5:61])
        cache.offline=True
        self.assertEqual(cache.crop(asset,win),path)

    def test_changed_etag_during_gdal_read_rejects_partial_chip(self):
        from rasterio.errors import RasterioIOError
        from rasterio.windows import Window
        cache=SurveyCache(self.root,report=lambda s:None)
        self.addCleanup(cache.http.close)
        asset=Asset("rgb","nz-imagery/test/a.tiff","b"*64,.1,(0,0,100,100),"title","author")
        cache.etags[asset.checksum]='"original"'
        win=Window(1,2,3,4)
        path=cache.chip_path(asset,win)
        path.parent.mkdir(parents=True)
        path.with_suffix(".part").write_bytes(b"partial")
        cache.http.get=Mock(return_value=self.partial(bytes(1000),"0-999",'"changed"'))
        with patch.object(Cache,"crop",side_effect=RasterioIOError("short read")), \
                patch.object(cache,"size",return_value=1000):
            self.assertIsNone(cache.crop(asset,win))
        self.assertTrue(cache.http.get.called)
        self.assertIn(asset.checksum,cache.whole)
        self.assertFalse(path.with_suffix(".part").exists())
        self.assertFalse(cache.valid_chip(path))

    def test_corrupted_and_enclosing_chips(self):
        from rasterio.windows import Window
        cache=Cache(self.root,offline=True)
        self.addCleanup(cache.http.close)
        asset=Asset("rgb","nz-imagery/test/a.tiff","f"*64,.1,(0,0,100,100),"title","author")
        path=cache.chip_path(asset,Window(5,2,200,300))
        path.parent.mkdir(parents=True)
        path.write_bytes(b"larger chip")
        path.with_suffix(".sha256").write_text(hashlib.sha256(path.read_bytes()).hexdigest())
        self.assertEqual(cache.crop(asset,Window(10,4,32,28)),path)
        path.write_bytes(b"corrupt")
        with self.assertRaises(FileNotFoundError):
            cache.crop(asset,Window(10,4,32,28))

    def test_country_inventory_requires_capture_and_sheet_and_prioritises_visible_bridges(self):
        import shapely
        area=box(0,0,500,500)
        def layer(key,res,end,extent):
            return Mock(key=key,gsd=res,title=key,bounds=area,area=area,index=shapely.STRtree([extent]),
                        data={"extent":{"temporal":{"interval":[[None,end]]}}})
        layers={"fine":layer("fine",.075,"2025",box(0,0,250,500)),
                "wide":layer("wide",.3,"2026",area),"dem":layer("dem",1,"2025",area),
                "dsm":layer("dsm",1,"2025",area)}
        catalog=Mock(regions=[{"id":"test"}],collections={},collection=lambda item:layers[item[0]])
        catalog.candidates={"rgb":[((0,.075),"test",[("fine","a")]),((1,.3),"test",[("wide","b")])],
                            "dem":[((0,1),"test",[("dem","c"),("dsm","d")])]}
        stations=[[0,0,1,50,100,0,0,2],[1,0,2,100,100,0,1,1],[2,0,3,300,100,0,1,3],[3,0,4,600,100,0,0,2]]
        fallback=np.array([[30,100,11],[30,102,11],[45,100,16],[800,100,23]])
        result=inventory(catalog,stations,lambda s:None,fallback)
        self.assertEqual(result["stats"]["contourSamples"],4)
        self.assertEqual(result["stats"]["reviewSamples"],3)
        self.assertEqual(result["contourOverlaps"],[dict(key="dem",count=3,ways=[11,16])])
        self.assertEqual(result["stats"]["imagery"],3)
        self.assertEqual(result["stats"]["paintCandidates"],2)
        self.assertEqual(result["stats"]["contour"],2)
        self.assertEqual(result["stats"]["reviewDem"],1)
        self.assertEqual(result["tiles"][0][8:10],[1,0])
        self.assertEqual(expand_inventory(result,set(),2),[(1,0),(0,0)])
        self.assertEqual(expand_inventory(result,{(1,0)},1),[(0,0)])
        self.assertEqual(arguments(["update","--expand","5"]).expand,5)

    def test_expansion_rotates_regions_even_for_small_repeated_batches(self):
        layers=[dict(key=f"nz-imagery/{name}/test",gsd=.1) for name in ("north","south","west")]
        rows=[[i,r,1,0,0,0,i==1,1,r,r,1,1] for r in range(3) for i in range(3)]
        result=dict(layers=layers,tiles=rows)
        self.assertEqual(expand_inventory(result,set(),3),[(1,0),(1,1),(1,2)])
        self.assertEqual(expand_inventory(result,{(1,0)},1),[(1,1)])
        self.assertEqual(expand_inventory(result,{(1,0),(1,1)},1),[(1,2)])
        self.assertEqual(len(set(expand_inventory(result,{(1,0)},99))),8)

    def test_catalog_prefers_capture_year_over_outdated_directory(self):
        def link(stem,title):
            return {"rel":"child","href":"./west-coast/"+stem+"/dem_1m/2193/collection.json",
                    "file:checksum":"1220"+"0"*64,"title":title}
        cache=Mock()
        cache.metadata.side_effect=lambda key:{"links":[] if "imagery" in key else [
            link("rural_2020-2022","West Coast (2020-2024)"),link("city_2023","Town (2023)")]}
        choices=Catalog(cache,[]).candidates["dem"]
        self.assertIn("rural_2020-2022",choices[0][2][0][0])

    def test_overlapping_imagery_only_uses_old_paint_in_holes_and_uncovered_margins(self):
        from rasterio.transform import Affine
        newer=Mock(bounds=(1,0,3,2),transform=Affine(1,0,1,0,-1,2),width=2,height=2,
                   valid=np.array([[255,0],[255,255]],dtype=np.uint8))
        old=Mock(bounds=(0,0,3,2),transform=Affine(.5,0,0,0,-.5,2),width=6,height=4,
                 valid=np.full((4,6),255,dtype=np.uint8))
        old.valid[0,0]=0
        prioritise_imagery([newer,old])
        np.testing.assert_array_equal(old.valid>0,[[0,1,0,0,1,1],[1,1,0,0,1,1],
                                                    [1,1,0,0,0,0],[1,1,0,0,0,0]])
        edge=Mock(bounds=(2,0,4,2),transform=Affine(1,0,2,0,-1,2),width=2,height=2,
                  valid=np.full((2,2),255,dtype=np.uint8))
        prioritise_imagery([newer,edge])
        np.testing.assert_array_equal(edge.valid>0,[[1,1],[0,1]])

    def test_same_year_dem_prefers_the_latest_capture_interval(self):
        catalog=Mock()
        catalog.candidates={"dem":[((-2024,1,-2024),area,[name]) for area,name in
                                   [("auckland","north"),("auckland","south"),("otago","irrelevant")]]}
        dates={"north":"2024-06-26T12:00:00Z","south":"2024-11-03T11:00:00Z"}
        catalog.collection=lambda key:Mock(data={"extent":{"temporal":{"interval":[[None,dates[key]]]}}})
        choices=ordered_collections(catalog,"dem",["auckland"])
        self.assertEqual([files[0] for _,_,files in choices],["south","north"])

    def test_catalog_selects_fresh_ground_independently_from_paired_canopy(self):
        area=box(0,0,100,100)
        catalog=Catalog.__new__(Catalog)
        catalog.regions=[dict(id="west-coast",bounds=area)]
        catalog.candidates={"dem":[((0,1),"west-coast",["new"]),((1,1),"west-coast",["old","twin"])],
                            "rgb":[((0,.1),"west-coast",["ortho"])]}
        def collection(key):
            item=Mock(bounds=area,area=area,items={area.bounds:None})
            item.kind={"new":"dem","old":"dem","twin":"dsm","ortho":"rgb"}[key]
            item.intersecting.return_value=[area.bounds]
            item.asset.return_value=key
            return item
        catalog.collection=collection
        self.assertEqual(catalog.select(area),dict(dem=["new","old"],dsm=["twin"],rgb=["ortho"]))

    def test_incomplete_cache_cannot_erase_nearby_surveys_or_claim_another_graph(self):
        folder=self.root/"maps"
        payload={"algorithm":ALGORITHM,"houses":[],"widths":{3:[[1,2,4.2]]},
                 "stats":{"paint":{}},"paint":[],"credits":[]}
        with closing(TileStore(self.root)) as first,closing(TileStore(self.root/"new")) as second:
            for key in [(1,1),(2,1)]:
                first.save(key,"v1",payload)
            first.pack(folder,lambda s:None)
            before={p:p.read_bytes() for p in folder.glob("*.gz")}
            second.save((1,1),"v2",payload)
            with self.assertRaisesRegex(ValueError,"已安装测区"):
                second.pack(folder,lambda s:None)
            self.assertTrue(all(p.read_bytes()==b for p,b in before.items()))
            (folder/"nz-source.json").write_bytes(json_bytes(dict(osm=dict(sha256="new"))))
            second.save_streets("v1",b'{"format":"NZST1","osmSha256":"old"}')
            with self.assertRaisesRegex(ValueError,"OSM"):
                second.pack(folder,lambda s:None,streets_only=True)
            self.assertFalse((folder/"nz-streets.gz").exists())

    def test_damage_is_detected_and_repair_is_idempotent(self):
        key=(10,-12)
        folder=self.root/"out"
        payload={"algorithm":ALGORITHM,"houses":[],"widths":{3:[[1,2,4.2]]},
                 "stats":{"paint":{}},"paint":[],"credits":[]}
        with closing(TileStore(self.root)) as store:
            store.save(key,"signature",payload,"osm")
            store.save_streets("v1",b'{"format":"NZST1","lamps":[],"signals":[],"stats":{}}')
            self.assertTrue(store.hit(key,"signature"))
            self.assertIn(key,store.known("osm",ALGORITHM))
            self.assertFalse(store.known("other",ALGORITHM))
            def pack(verify=False):
                return store.pack(folder,lambda s:None,verify)
            self.assertEqual(pack(),3)
            self.assertEqual(pack(),0)
            path=folder/(block_name(key)+".gz")
            path.write_bytes(b"truncated gzip")
            with self.assertRaises(ValueError):
                pack(True)
            self.assertEqual(pack(),1)
            self.assertEqual(pack(True),0)
            with store.db:
                store.db.execute("UPDATE tiles SET data=?",(b"corrupt",))
            self.assertFalse(store.hit(key,"signature"))
            self.assertFalse(store.known("osm",ALGORITHM))
            with self.assertRaises(ValueError):
                pack(True)
            store.save(key,"signature",payload,"osm")
            self.assertEqual(pack(True),0)

    def test_osm_lamp_height_tags(self):
        self.assertEqual(lamp_height({"height":"7.5 m"}),7.5)
        self.assertEqual(lamp_height({"height":"8meters"}),8)
        self.assertEqual(lamp_height({"height":"25 m"}),0)
        self.assertEqual(lamp_height({"height":"unknown"}),0)
        self.assertEqual(lamp_height({"height":"7 ft"}),0)

    def test_directional_speed_and_motorcar_access(self):
        self.assertEqual(traffic_limits({"maxspeed":"NZ:urban"}),[50,50])
        self.assertEqual(traffic_limits({"maxspeed":"80","maxspeed:backward":"30 km/h"}),[80,30])
        self.assertEqual(traffic_limits({"oneway":"-1","maxspeed:backward":"25 mph"}),[40,0])
        self.assertEqual(traffic_limits({"maxspeed":"50kmh","maxspeed:conditional":"30 @ (Mo-Fr)"}),[30,30])
        self.assertEqual(traffic_limits({"vehicle":"no","motorcar":"yes"}),[0,0])
        self.assertEqual(traffic_limits({"access":"private","maxspeed":"30"}),[-1,-1])
        self.assertEqual(traffic_limits({"motor_vehicle:forward":"no"}),[-1,0])

    def test_directional_lanes_preserve_passenger_access_and_arrows(self):
        def rules(**fields):
            return list(lane_rules(fields))
        self.assertEqual(rules(oneway="yes", lanes="2", **{"bus:lanes": "designated|yes"}), [[1, 0, 7]])
        self.assertEqual(rules(oneway="yes", lanes="3", **{
            "bus:lanes": "yes|yes|designated", "turn:lanes": "left|through|through"}), [[1, 1, 2, 0]])
        self.assertEqual(rules(oneway="-1", lanes="2", **{
            "turn:lanes:backward": "through;left|right"}), [[1, 3, 4]])
        self.assertEqual(rules(lanes="3", **{"lanes:forward": "1", "lanes:backward": "2"}), [[-1, 7, 7]])
        self.assertEqual(rules(lanes="3", **{"turn:lanes:forward": "left|through;right"}), [[1, 1, 6]])
        self.assertEqual(rules(oneway="yes", lanes="2", **{"vehicle:lanes": "no|yes",
                         "motorcar:lanes": "yes|no"}), [[1, 7, 0]])
        self.assertEqual(rules(oneway="yes", lanes="2", **{"bus:lanes": "yes|yes|designated"}), [])
        self.assertEqual(rules(lanes="2"), [])

    def test_street_rules_preserve_via_node_and_via_way_restrictions(self):
        source=self.root/"rules.osm"
        source.write_text("""<osm version="0.6" generator="nz-map-test">
          <node id="1" lat="-41" lon="174"/>
          <node id="2" lat="-41" lon="174.0001"><tag k="highway" v="stop"/>
            <tag k="direction" v="backward"/></node>
          <node id="3" lat="-41" lon="174.0002"/>
          <node id="4" lat="-41" lon="174.0003"><tag k="highway" v="give_way"/></node>
          <way id="10"><nd ref="3"/><nd ref="2"/><nd ref="1"/>
            <tag k="highway" v="residential"/><tag k="oneway" v="-1"/>
            <tag k="maxspeed:backward" v="30"/></way>
          <way id="20"><nd ref="3"/><nd ref="4"/><tag k="highway" v="primary"/></way>
          <relation id="50"><member type="way" ref="10" role="from"/>
            <member type="node" ref="3" role="via"/><member type="way" ref="20" role="to"/>
            <tag k="type" v="restriction"/><tag k="restriction" v="only_left_turn"/></relation>
          <relation id="51"><member type="way" ref="10" role="from"/>
            <member type="way" ref="20" role="via"/><member type="way" ref="30" role="to"/>
            <tag k="type" v="restriction"/><tag k="restriction" v="no_right_turn"/></relation>
        </osm>""")
        data=generate(source,"test")["traffic"]
        self.assertEqual(data["limits"],[[10,30,0]])
        self.assertEqual([row[3:] for row in data["stops"]],[[1,1],[1,0]])
        self.assertEqual(data["turns"][0][:3],[10,20,1])
        self.assertEqual(data["chains"],[[0,10,20,30]])
        self.assertEqual(data["unresolved"],0)

    def test_national_streets_need_no_rasters_and_preserve_node_roles(self):
        source=self.root/"roads.osm"
        source.write_text("""<osm version="0.6" generator="nz-map-test">
          <node id="1" lat="-41" lon="174"><tag k="man_made" v="street_lamp"/><tag k="height" v="7.5m"/></node>
          <node id="2" lat="-41" lon="174.0001"><tag k="highway" v="traffic_signals"/>
            <tag k="traffic_signals:direction" v="forward"/><tag k="crossing" v="traffic_signals"/></node>
          <node id="3" lat="-41" lon="174.0002"><tag k="crossing" v="traffic_signals"/></node>
          <node id="4" lat="-41" lon="174.0003"><tag k="highway" v="street_lamp"/></node>
          <node id="5" lat="-41.01" lon="174.0003"><tag k="highway" v="traffic_signals"/></node>
          <way id="23"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/>
            <tag k="highway" v="residential"/></way>
          <way id="24"><nd ref="5"/><nd ref="2"/><nd ref="3"/>
            <tag k="highway" v="trunk"/><tag k="bridge" v="yes"/></way>
        </osm>""")
        sha=hashlib.sha256(source.read_bytes()).hexdigest()
        data=generate(source,sha)
        self.assertEqual([(p[0],p[3]) for p in data["lamps"]],[(1,7.5),(4,0)])
        signals=data["signals"]
        self.assertEqual(data["stats"]["sharedNodes"],1)
        self.assertEqual(signals[0][3],3)
        self.assertEqual(signals[0][5],"forward")
        self.assertEqual([link[0] for link in signals[0][6]],[23])
        self.assertAlmostEqual(signals[0][6][0][1],90,delta=3)
        self.assertEqual(signals[1][3],2)
        self.assertEqual(len(signals[1][6]),2)
        self.assertEqual(signals[2][6],[])
        with closing(TileStore(self.root)) as store,closing(sqlite3.connect(":memory:")) as db:
            db.execute("CREATE TABLE source(key,sha256)")
            db.execute("INSERT INTO source VALUES(?,?)",(json.dumps([1,str(source)]),sha))
            cache=Mock()
            cache.pbf.side_effect=FileNotFoundError
            ensure_streets(db,store,cache,lambda msg:None)
            self.assertEqual(store.block("nz-streets"),data)
            self.assertEqual(store.status()["streets"],data["stats"])
            from nz_road_widths import TO_NZTM
            self.assertEqual(len(store.street_tile(cell(*TO_NZTM.transform(174,-41)))["lamps"]),2)
            source.unlink()
            ensure_streets(db,store,cache,lambda msg:None)
            cache.pbf.assert_not_called()
            folder=self.root/"out"
            self.assertEqual(store.pack(folder,lambda msg:None),1)
            self.assertEqual(store.pack(folder,lambda msg:None,True),0)
            db.execute("UPDATE source SET sha256='new'")
            with self.assertRaises(FileNotFoundError):
                ensure_streets(db,store,cache,lambda msg:None)
            self.assertEqual(store.block("nz-streets"),data)
            with store.db:
                store.db.execute("UPDATE streets SET data=?",(b"bad",))
            with self.assertRaises(ValueError):
                store.pack(folder,lambda msg:None,True)

    def test_mapped_signs_need_a_known_direction_and_an_approaching_road(self):
        self.assertEqual(list(regulatory_signs({"traffic_sign":"NZ:R1-1[30],R1-8.1",
            "traffic_sign:direction":"forward"})),[("speed",30,"forward")])
        self.assertEqual(list(regulatory_signs({"highway":"speed_camera","maxspeed":"80"})),[])
        self.assertEqual(list(regulatory_signs({"traffic_sign":"maxspeed","maxspeed":"80",
            "traffic_sign:direction":"backward"})),[("speed",80,"backward")])
        source=self.root/"signs.osm"
        source.write_text("""<osm version="0.6" generator="nz-map-test">
          <node id="1" lat="-41" lon="174"/>
          <node id="2" lat="-41" lon="174.0001"><tag k="highway" v="stop"/></node>
          <node id="3" lat="-41" lon="174.0002"><tag k="highway" v="give_way"/>
              <tag k="direction" v="backward"/></node>
          <node id="4" lat="-41" lon="174.0003"><tag k="traffic_sign:forward" v="maxspeed[80]"/></node>
          <node id="5" lat="-41" lon="174.0004"><tag k="highway" v="stop"/></node>
          <node id="6" lat="-41" lon="174.0005"><tag k="traffic_sign" v="maxspeed[60]"/></node>
          <node id="7" lat="-41" lon="174.0006"><tag k="traffic_sign" v="maxspeed[60]"/>
              <tag k="direction" v="180"/></node>
          <way id="8"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="5"/>
            <tag k="highway" v="primary"/><tag k="maxspeed" v="50"/></way>
        </osm>""")
        pack=generate(source,"fixture")
        self.assertEqual([(r[0],r[3],r[4]) for r in pack["signs"]],
                         [(3,"give_way",0),(4,"speed",80),(5,"stop",0),(7,"speed",60)])
        self.assertEqual(pack["signs"][-1][6:],[[],180])
        self.assertAlmostEqual(pack["signs"][0][-1][0][1],-90,delta=4)
        self.assertEqual(pack["stats"]["roadSigns"],4)
        self.assertEqual(pack["stats"]["stopApproaches"],2)
        self.assertEqual(arguments(["build","--spot-check"]).limit,0)
        self.assertEqual(arguments(["build","--all"]).limit,8)

    def test_release_has_only_game_files_is_repeatable_and_rejects_damage(self):
        from nz_streets import ALGORITHM as street_algorithm
        folder=self.root/"maps"
        output=self.root/"release"
        with closing(TileStore(self.root)) as store,patch("nz_release.registry",return_value=[{"id":"otago"}]):
            store.save_streets("abc",json_bytes(dict(format="NZST1",algorithm=street_algorithm,
                               osmSha256="0"*64,lamps=[],signals=[],stats={})))
            store.save_tracks("abc",b'{"format":"NZRL1","lines":[]}')
            store.pack(folder,lambda s:None)
            for name in ("trunk","dem-900","addr-index","otago","addr-otago","detail-otago","ignore","trunk-nz.part"):
                (folder/("nz-"+name+".gz")).write_bytes(gzip.compress(name.encode(),mtime=0))
            (folder/"source.osm.pbf").write_bytes(b"private input")
            def make():
                return release(folder,output,store,"test",lambda s:None)
            path=make()
            original=path.read_bytes()
            self.assertEqual(make().read_bytes(),original)
            with ZipFile(path) as z:
                manifest=json.loads(z.read("nz-map.json"))
                self.assertEqual(set(z.namelist()),set(manifest["files"])|{"nz-map.json"})
                self.assertEqual(len(manifest["files"]),8)
                self.assertNotIn("maps/nz-ignore.gz",manifest["files"])
                self.assertIn("maps/nz-streets.gz",manifest["files"])
                for name,row in manifest["files"].items():
                    self.assertEqual(hashlib.sha256(z.read(name)).hexdigest(),row["sha256"])
            fine=folder/"nz-fine-4598-3745.gz"
            values=np.full((577,577),-32768,dtype="<i2")
            values[32+(-179326)%512,32+257431%512]=-6536
            header=struct.pack("<4siiI",b"NZF1",502,-351,577)
            fine.write_bytes(gzip.compress(header+values.tobytes(),mtime=0))
            self.assertEqual(fine_terrain_at(self.root,257431,-179326)["nearestGroundMetres"],346.4)
            self.assertIsNone(fine_terrain_at(self.root,257432,-179326)["nearestGroundMetres"])
            self.assertIsNone(fine_terrain_at(self.root,0,0))
            with ZipFile(make()) as z:
                self.assertEqual(z.read("maps/"+fine.name),fine.read_bytes())
            fine.write_bytes(gzip.compress(header[:-1],mtime=0))
            with self.assertRaisesRegex(ValueError,"局部地形区块格式异常"):
                make()
            fine.unlink()
            dem=folder/"nz-dem8"
            dem.mkdir()
            block=dem/"BP31-4.gz"
            revision=dem/"BP31-4.gz.rev"
            block.write_bytes(gzip.compress(bytes(512*512*2),mtime=0))
            version='["known",null]'
            revision.write_text(version)
            index={"source":"fixture","files":{"BP31-4":[hashlib.sha256(block.read_bytes()).hexdigest(),version]}}
            (dem/"index.json").write_bytes(json_bytes(index))
            with ZipFile(make()) as z:
                self.assertEqual(json.loads(z.read("nz-map.json"))["builder"],"test")
                self.assertEqual(z.read("maps/nz-dem8/BP31-4.gz"),block.read_bytes())
                self.assertEqual(z.read("maps/nz-dem8/BP31-4.gz.rev").decode(),version)
            revision.write_text('["unknown",null]')
            with self.assertRaisesRegex(ValueError,"来源校验失败"):
                make()
            revision.write_text(version)
            (folder/"nz-otago.gz").write_bytes(b"bad region")
            with self.assertRaises(OSError):
                make()
            self.assertEqual(path.read_bytes(),original)
            (folder/"nz-otago.gz").unlink()
            with self.assertRaises(ValueError):
                make()

    def test_controller_axes_and_ramp_separation(self):
        rows=[[i+1,x,0,1,kind,"",[[15,a]]] for i,(x,kind,a) in enumerate([
            (0,"",0),(12,"",180),(8,"",90),(1,"ramp_meter",0),(92,"",90)])]
        assign_controllers(rows)
        self.assertEqual([r[7] for r in rows],[1,1,1,4,5])
        self.assertEqual([r[6][0][2] for r in rows],[0,0,1,0,0])
        self.assertEqual([r[8] for r in rows],[2,2,2,1,1])

    def test_selection_requires_area_and_accepts_crossing_lines(self):
        region=box(*extent((-2,3)))
        w,s,e,n=region.bounds
        self.assertEqual(sheet_bounds("BQ31_1000_0101"),extent((0,-1)))
        with closing(sqlite3.connect(":memory:")) as db:
            db.executescript("CREATE TABLE ways(id INTEGER,geom BLOB,eligible INTEGER);"
                             "CREATE TABLE bounds(id INTEGER,west REAL,east REAL,south REAL,north REAL);")
            db.execute("INSERT INTO ways VALUES(1,?,1)",(LineString([(w-55,s+8),(e+98,s+8)]).wkb,))
            db.execute("INSERT INTO bounds VALUES(1,?,?,?,?)",(w-55,e+98,s+8,s+8))
            self.assertEqual(select_tiles(db,region,None),[(-2,3)])
            db.execute("DELETE FROM ways")
            self.assertEqual(select_tiles(db,region,None),[])


if __name__=="__main__":
    unittest.main()
