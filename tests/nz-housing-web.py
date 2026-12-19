"""In-browser acceptance test of the generated national NZ survey packs."""
import argparse
import base64
import gzip
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from pathlib import Path
from threading import Thread
import time

from playwright.sync_api import sync_playwright

AREAS={
    "hutt": [
        "Lower Hutt",
        "wellington",
        -41.210789,
        174.911159
    ],
    "hill": [
        "Wellington",
        "wellington",
        -41.298619,
        174.784293
    ],
    "eden": [
        "Auckland",
        "auckland",
        -36.882192,
        174.753035
    ],
    "orangi": ["Wellington","wellington",-41.277686,174.762704],
    "chch": [
        "Christchurch",
        "canterbury",
        -43.528509,
        172.6599
    ]
}
INSPECT="""()=>{
 const {car,renderer,scene,track:t}=game;
 const tiles=Array.from(stream.tiles.values()).filter(o=>o.h);
 const {x,z}=car.position;
 const index=t.survey?.index;
 const buildings=tiles.flatMap(tile=>index?.tiles(tile.ix,tile.iz)||[]);
 const homes=new Map(buildings.map(b=>[b.id,b]));
 const seen=new Set(),issues=[],geom=[];
 // Some footprints straddle the outer edge of the active terrain window.
 // Test against the eventual neighbouring mesh, without changing the active
 // tile list, its performance counters, or the view used for the screenshots.
 const extraTiles=new Map();
 function terrain(px,pz){
   const h=tileHeightAt(px,pz);
   if(h!=null)return h;
   const i=Math.floor(px/TILE),j=Math.floor(pz/TILE),k=tileKey(i,j);
   if(!extraTiles.has(k)){
     // A synchronous probe cannot yield to a worker message. Use the
     // same immediate path as a synchronous game tile load.
     const deadline=stream.deadline;
     let next;
     try{
       stream.deadline=Infinity;
       next=runNow(buildTile(i,j));
     }finally{stream.deadline=deadline}
     extraTiles.set(k,next);
     tileUnload(next);
   }
   return tileSurfaceHeight(extraTiles.get(k),px,pz);
 }
 const skips=tiles.flatMap(t=>t.houseSkips||[]);
 let draws=0,tris=0,farTris=0,bytes=0,fronts=0,driveways=0,steps=0,retained=0,facadeSamples=0;
 const memory=geo=>geo?(geo.index?.array.byteLength||0)+Object.values(geo.attributes).reduce((sum,a)=>sum+a.array.byteLength,0):0;
 const buildingBytes=tiles.reduce((sum,t)=>sum+t.meshes.reduce((n,m)=>n+(m.name==='NZ buildings'?memory(m.geometry):0),0),0);
 const terrainBytes=tiles.reduce((sum,t)=>sum+memory(t.geos[0]),0);
 const refinedPoints=tiles.reduce((sum,t)=>sum+(t.roadBed?.points||0),0);
 const coverBytes=tiles.reduce((sum,t)=>sum+(t.nzCover?.image.data.byteLength||0),0);
 for(const tile of tiles)for(const mesh of tile.meshes){
   if(mesh.name!=='NZ houses')continue;
   draws++;
   const geo=mesh.geometry,pos=geo.attributes.position;
   tris+=(geo.userData.nearCount??geo.index.count)/3;
   farTris+=(geo.index.count-(geo.userData.farStart??0))/3;
   bytes+=geo.index.array.byteLength+Object.values(geo.attributes).reduce((n,a)=>n+a.array.byteLength,0);
   for(const r of geo.userData.houses||[]){
     const b=homes.get(r.id);
     if(seen.has(r.id)||!b){issues.push([r.id,'duplicate or non-owner']);continue}
     seen.add(r.id);
     let peak=-Infinity,lo=Infinity,hi=-Infinity,missing=0;
     for(let i=r.start;i<r.limit;i++){
       if(!Number.isFinite(pos.getX(i)+pos.getY(i)+pos.getZ(i)))issues.push([r.id,'vertex',i]);
       if(i>=(r.roofStart??r.start)&&i<r.end)peak=Math.max(peak,pos.getY(i));
     }
     const ring=b.ring;
     for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
       const dx=ring[i]-ring[j],dz=ring[i+1]-ring[j+1],n=Math.ceil(Math.hypot(dx,dz)/.4);
       for(let k=0;k<n;k++){
         const px=b.x+ring[j]+dx*k/n,pz=b.z+ring[j+1]+dz*k/n;
         const h=terrain(px,pz);
         if(h==null){missing++;continue}
         lo=Math.min(lo,h);hi=Math.max(hi,h);
       }
     }
     if(lo<r.bottom-.025)issues.push([r.id,'floating',r.bottom-lo]);
     facadeSamples+=ring.length/2;
     if(missing)issues.push([r.id,'unloaded terrain',missing]);
     // A split-level house may have a blind retaining wall on the uphill
     // side. Check the minimum exposed wall, and every actual entrance.
     if(hi>r.base+.32)retained++;
     if(hi>r.base+b.eave-2.05)issues.push([r.id,'buried wall',hi-r.base]);
     if(r.entry){
       const [x,y,z]=r.entry;
       const delta=y-terrain(x,z);
       if(delta<-.09||(!r.steps&&delta>.25))issues.push([r.id,'door',delta]);
       if(r.steps)steps++;
     }
     if(Math.abs(peak-r.base-b.ridge)>.01)issues.push([r.id,'roof',peak-r.base-b.ridge]);
     if(r.front){
       fronts++;
       const alignment=b.front&&b.front[0]*r.front.x+b.front[1]*r.front.y;
       if(!alignment||alignment<.455)issues.push([r.id,'front',alignment]);
     }
     if(r.limit>r.end)driveways++;
     geom.push({id:r.id,base:r.base,low:lo,high:hi,missing,bottom:r.bottom,peak,front:r.front,entry:r.entry,
       drive:r.limit>r.end,steps:r.steps,road:b.road});
   }
 }
 const rejected=new Set(skips.map(([id])=>id));
 for(const b of buildings)if(!seen.has(b.id)&&!rejected.has(b.id))issues.push([b.id,'missing']);
 const road=t.roads[t.samples[car.trackIndex].road];
 const geo=nationAeqdToGeo(x,-z,NZ_AEQ);
 const auto=renderer.info.autoReset;
 renderer.info.autoReset=false;
 renderer.info.reset();
 game.post.render();
 const render={...renderer.info.render};
 renderer.info.autoReset=auto;
 return {center:[x,z],geo,road:road.label,yaw:car.yaw,tiles:tiles.length,blocks:tiles.reduce((n,o)=>n+(t.blocks.get(tileKey(o.ix,o.iz))?.length||0),0),
  fine:tiles.reduce((n,o)=>n+(t.details||[]).reduce((v,d)=>v+(d.tiles[tileKey(o.ix,o.iz)]?.[0]?.length||0),0),0),
  batches:draws,tris,farTris,bytes,coverBytes,buildingBytes,terrainBytes,refinedPoints,loaded:index?.size,planned:homes.size,drawn:seen.size,fronts,driveways,steps,retained,facadeSamples,skips,issues,geom,render,adjacentTerrain:extraTiles.size};
}"""

MESHES="""()=>{
 const meshes={asphalt:[],shoulder:[],legacy:[],homes:{},paint:[],walks:[]};
 const index=game.track.survey?.index,walks=new Set();
 const TILES=Array.from(stream.tiles.values()).filter(t=>t.h);
 const render=(o,target,pick)=>{
   const g=o.geometry,idx=g.index?.array,p=g.attributes.position;
   const count=g.userData.nearCount??(idx?idx.length:p.count);
   for(let i=0;i<count;i+=3){
     const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
     if(pick&&!pick(a,b,c))continue;
     const v=[a,b,c].flatMap(j=>[p.getX(j)+o.position.x,p.getZ(j)+o.position.z]);
     if(Math.abs((v[2]-v[0])*(v[5]-v[1])-(v[4]-v[0])*(v[3]-v[1]))>.0001)target.push(v);
   }
 };
 stream.chunkRoot.traverse(o=>{
   if(!o.isMesh||!o.userData.roadDeck)return;
   if(o.name==='NZ road paint')render(o,meshes.paint);
   else if(o.geometry.attributes.laneMark)render(o,meshes.asphalt);
   else if(o.material===streamAssets.get('shMat:'+game.stageDef.id))render(o,meshes.shoulder);
 });
 for(const t of TILES){
   for(let x=t.x0;x<t.x0+160;x+=16)for(let z=t.z0;z<t.z0+160;z+=16)
     for(const row of index?.paths(x,z)||[])walks.add(row);
   for(const o of t.meshes){
     const g=o.geometry;
     if(o.name==='NZ houses'){
       const ids=g.userData.houses;
       // The first draw range orders details and shared shells independently.
       const byVertex=new Array(g.attributes.position.count);
       for(const r of ids)byVertex.fill(r,r.start,r.limit);
       render(o,meshes.legacy,(a,b,c)=>{
         const r=byVertex[a];
         if(r){
           if(byVertex[b]!==r||byVertex[c]!==r)throw Error('cross-house face');
           const p=g.attributes.position;
           const tri=[a,b,c].flatMap(j=>[p.getX(j)+o.position.x,p.getZ(j)+o.position.z]);
           (meshes.homes[r.id]??=[]).push(tri);
           return false;
         }
         // Also test the porches of houses in the old, unmeasured pack.
         return true;
       });
     }else if(g.attributes.facade){
       render(o,meshes.legacy,a=>g.attributes.facade.getZ(a)===1);
     }else if(o.isInstancedMesh&&g.attributes.wallHeight){
       o.updateWorldMatrix(true,false);
       const m=new T.Matrix4();
       for(let i=0;i<o.count;i++){
         o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
         const p=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,z])=>new T.Vector3(x,0,z).applyMatrix4(m));
         for(const tri of [[0,1,2],[0,2,3]])meshes.legacy.push(tri.flatMap(k=>[p[k].x,p[k].z]));
       }
     }
   }
 }
 meshes.walks=Array.from(walks);
 return meshes;
}"""

CAPTURE="""view=>{
 const {car,renderer,scene,camera}=game,v=car.position;
 const p=camera.position.clone(),q=camera.quaternion.clone(),f=camera.fov;
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw);
 if(view==='top'){
   const aspect=renderer.domElement.width/renderer.domElement.height;
   const height=112;
   const ortho=new T.OrthographicCamera(-height*aspect/2,height*aspect/2,height/2,-height/2,.1,260);
   ortho.position.set(v.x,v.y+115,v.z);
   ortho.up.set(0,0,-1);ortho.lookAt(v.x,v.y,v.z);
   ortho.updateProjectionMatrix();
   renderer.render(scene,ortho);
 }else{
   if(view!=='drive'){
     const [right,forw,up,aimR,aimF,aimY,fov]=({
       left:[0,4,1.85,-13,13,2.2,55],right:[0,4,1.85,13,13,2.2,55],
       bird:[17,-24,32,0,15,0,55],hood:[0,3,1.6,0,30,1.6,58]
     })[view];
     camera.position.set(v.x+s*forw+c*right,v.y+up,v.z+c*forw-s*right);
     camera.lookAt(v.x+s*aimF+c*aimR,v.y+aimY,v.z+c*aimF-s*aimR);
     camera.fov=fov;
     camera.updateProjectionMatrix();
   }
   game.post.render();
 }
 const url=renderer.domElement.toDataURL('image/png');
 camera.position.copy(p);camera.quaternion.copy(q);camera.fov=f;camera.updateProjectionMatrix();
 return url;
}"""

class Server(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def run(opts):
    opts.out.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=opts.site)) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(headless=True,channel=opts.channel,args=['--enable-unsafe-swiftshader'])
        failures=[]
        for name in opts.areas or ("hutt","hill","eden","chch"):
            label,region,lat,lon=AREAS[name]
            page=browser.new_page(viewport=dict(width=opts.width,height=opts.height))
            if opts.baseline or opts.benchmark:
                def without_survey(route):
                    data=route.fetch().text()
                    def exclude(match):
                        packs=json.loads(match[1])
                        return 'window.CITY_WEB_PACKS='+json.dumps({k:v for k,v in packs.items()
                              if k!='nz-rail' and not k.startswith(('nz-survey-','nz-width-'))})+';'
                    route.fulfill(body=re.sub(r'window\.CITY_WEB_PACKS=(\{[^\n]*?\});',exclude,data) if opts.baseline else data,
                                  content_type='text/html; charset=utf-8')
                page.route(re.compile(r"^http://127\.0\.0\.1:\d+/\?stage="),without_survey)
            page.set_default_timeout(120000)
            errors,files=[],[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("request",lambda req:files.append(req.url))
            page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
            url=f"http://127.0.0.1:{server.server_port}/?stage=nz-{region}&drive=manual&autostart=1&fast=1&weather=dry&q=high&at={lat},{lon}&imagery={int(opts.imagery)}"
            start=time.monotonic()
            page.goto(url,wait_until='domcontentloaded')
            page.wait_for_function("window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden')")
            ready=time.monotonic()-start
            page.wait_for_function("!__RALLY.nations.nz.building&&!__RALLY.stream.jobs.length")
            elapsed=time.monotonic()-start
            if opts.imagery:
                page.wait_for_timeout(3200)
            result=page.evaluate(INSPECT)
            if opts.edges:
                e=result["edges"]=page.evaluate(Path(__file__).with_name("nz-road-edge.js").read_text())
                if (e["count"]<500 or e["missing"] or e["penetrations"] or
                        e["gapMm"]["p95"]>10 or e["over30"] or e["contactOver30"] or e["contactMm"]["p95"]>16):
                    errors.append("road and terrain edge mismatch")
            if opts.clearance:
                clearance=result["clearance"]=page.evaluate(Path(__file__).with_name("nz-road-clearance.js").read_text())
                if not clearance["road"].get("near",{}).get("count") or clearance["covered"]:
                    errors.append("missing road samples or visible backdrop under active terrain")
                for surface in ("road","shoulder"):
                    for band,stats in clearance[surface].items():
                        if stats["above"]:
                            errors.append(f"terrain above {band} {surface} at {stats['worst']}")
            if opts.benchmark:
                # Report renderer wall time on the same backend and resolution.
                # Include GPU completion so a deep command queue can't hide work.
                result['renderMedianMs']=page.evaluate("""()=>{
                  const gl=game.renderer.getContext(),times=[],pixel=new Uint8Array(4);
                  const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
                  sync();
                  for(let i=0;i<15;i++){
                    const start=performance.now();
                    game.post.render();
                    sync();
                    if(i>=4)times.push(performance.now()-start);
                  }
                  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback failed');
                  return times.sort((a,b)=>a-b)[5];
                }""")
            if opts.meshes:
                with gzip.open(opts.out/(name+'.mesh.json.gz'),'wt',compresslevel=3) as out:
                    json.dump(page.evaluate(MESHES),out,separators=(',',':'))
            raw=[p for p in files if re.search(r'(linz\.govt\.nz|nz-(imagery|elevation)\.|geofabrik\.de|overpass-api\.|\.tiff)',p)]
            if raw:
                errors.append("runtime requested raw imagery or OSM")
            loaded=[p for p in files if re.search(r'/nz-(survey-|width-|rail\.)',p)]
            if opts.baseline and loaded:
                errors.append("unexpected survey in legacy test")
            result.update(ready=ready,elapsed=elapsed,errors=errors,packs=loaded)
            print(name,{k:v for k,v in result.items() if k not in ('geom','errors','skips','issues')},
                  'skips',len(result['skips']),'issues',len(result['issues']),result['issues'][:3],errors[:2],flush=True)
            if errors or result['issues'] or bool(result['drawn'])==opts.baseline:
                failures.append(name)
            for view in opts.views:
                data=page.evaluate(CAPTURE,view)
                (opts.out/(name+'-'+view+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
            (opts.out/(name+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=1))
            page.close()
        browser.close()
        server.shutdown()
        if failures:
            raise ValueError(f"检查未通过 {failures}")


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--channel',default='chrome',help='Playwright browser channel, e.g. chromium')
    p.add_argument('--site',type=Path,default=Path('.zcode-site/stage-wellington'))
    p.add_argument('--out',type=Path,default=Path('.map-cache/nz-survey/qa'))
    p.add_argument('--imagery',action='store_true')
    p.add_argument('--baseline',action='store_true')
    p.add_argument('--benchmark',action='store_true',help='time a fixed render view with identical route interception')
    p.add_argument('--meshes',action='store_true',help='export final projected triangles for an independent GIS audit')
    p.add_argument('--edges',action='store_true',help='sample the terrain and tyre contacts across the residential street edges')
    p.add_argument('--clearance',action='store_true',help='check visible pavement, junction and shoulder triangles against loaded terrain within 300 m')
    p.add_argument('--width',type=int,default=1440)
    p.add_argument('--height',type=int,default=900)
    p.add_argument('--areas',choices=AREAS.keys(),nargs='+')
    p.add_argument('--views',nargs='*',default=['drive','top','left','right'])
    run(p.parse_args())
