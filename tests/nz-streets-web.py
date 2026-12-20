"""Run against a generated local NZ site. No map-source or imagery requests."""
import argparse
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

CASES={
    "wellington": ("wellington",-41.286,174.776,"day"),
    "auckland": ("auckland",-36.8483,174.7633,"night"),
    "makara": ("wellington",-41.272,174.710,"night"),
}

INSPECT="""()=>{
 const {track,car,race}=game,tiles=Array.from(stream.tiles.values()).filter(t=>t.h);
 stream.tileRoot.updateMatrixWorld(true);
 const index=track.streets,violations=[],lamps=[],heads=[],signs=[],posts=[],seen=new Set();
 if(!index)throw Error("missing streets");
 for(const tile of tiles){
   const mapped=index.lamps(tile.ix,tile.iz);
   const poles=tile.meshes.filter(m=>m.name==='Street lamps');
   for(const batch of poles)for(let i=0;i<batch.count;i++){
     const matrix=new T.Matrix4();batch.getMatrixAt(i,matrix);matrix.premultiply(batch.matrixWorld);
     const x=matrix.elements[12],z=matrix.elements[14];
     const source=mapped.find(([a,b])=>Math.hypot(x-a,z-b)<.08);
     if(!source)violations.push('unmapped lamp');
     const key=x+','+z;
     if(seen.has(key))violations.push('duplicate lamp');
     seen.add(key);
     lamps.push([x,z]);
   }
   if(tile.signals?.some(s=>s.sign))violations.push("sign in traffic lights");
   const boards=tile.meshes.filter(m=>m.name.startsWith('NZ sign ')&&m.name!=='NZ sign posts');
   const mappedSigns=index.near(tile.ix,tile.iz).filter(n=>n.sign);
   for(const h of tile.streetPosts||[]){
     if(Math.floor(h.x/TILE)!==tile.ix||Math.floor(h.z/TILE)!==tile.iz)violations.push("wrong owner");
     if(posts.some(p=>Math.hypot(p.x-h.x,p.z-h.z)<.8))violations.push("coincident posts");
     posts.push(h);
     if(h.sign){
       signs.push(h);
       if(!mappedSigns.some(n=>n.id===h.id&&n.sign===h.sign&&n.limit===h.limit))
         violations.push("unmapped sign");
       const faces=boards.find(m=>m.name==='NZ sign '+h.sign+'-'+h.limit);
       let found=false;
       for(let i=0;i<(faces?.count||0);i++){
         const matrix=new T.Matrix4();faces.getMatrixAt(i,matrix);matrix.premultiply(faces.matrixWorld);
         const a=matrix.elements;
         if(Math.hypot(a[12]-h.x,a[14]-h.z)>.11)continue;
         found=true;
         if(h.way&&a[8]*h.fx+a[10]*h.fz>-.99)violations.push("reversed sign");
         if(Math.abs(a[13]-h.ground-2.28)>.01)violations.push("floating sign");
       }
       if(!found)violations.push("missing sign mesh");
     }else heads.push(h);
     const y=tileSurfaceHeight(tile,h.x,h.z);
     if(!Number.isFinite(h.ground)||Math.abs(y-h.ground)>.001)violations.push("floating signal");
     for(const i of citySamplesNear(h.x,h.z,45,[])){
       const j=nextInRoad(i);if(j<0)continue;
       const a=track.samples[i],b=track.samples[j];
       const r=track.roads[a.road];
       if(a.deck||r.structure||r.boreEnds||a.level<-.8)continue;
       if(cityStripHitsBox(a,b,h.x,h.z,1,0,.14,.14))violations.push("pole on road");
     }
   }
 }
 const {x,z}=car.position,dist=p=>Math.hypot(p.x-x,p.z-z);
 const vehicles=heads.filter(h=>!h.walk).sort((a,b)=>dist(a)-dist(b));
 const test=tiles.find(t=>t.signals?.some(h=>!h.walk&&!h.ramp));
 const colors=new Set();
 if(test){
    const lenses=test.meshes.filter(m=>m.name.startsWith('NZ car lens '));
    const head=test.signals.find(h=>!h.walk);
    const color=new T.Color();
    for(let t=0;t<125;t++){
      test.updateSignals(t);
      const active=lenses.filter(m=>{m.getColorAt(0,color);return Math.max(color.r,color.g,color.b)>.7});
      if(active.length!==1||!active[0].name.endsWith(String(RallyRuntime.nzSignalState(head,t))))
        violations.push("incorrect light");
      else colors.add(active[0].name.slice(-1));
    }
    test.updateSignals(race.signalTime);
 }
 return {indexed:index.count,stats:index.stats,clock:race.signalTime,at:[x,z],tiles:tiles.length,road:track.roads[track.samples[car.trackIndex].road].label,
   lamps:lamps.length,within300:lamps.filter(p=>Math.hypot(p[0]-x,p[1]-z)<300).length,
   signals:vehicles.length,peds:heads.length-vehicles.length,colors:[...colors].sort(),example:vehicles[0],
   signs:signs.length,sign:signs.filter(h=>h.way).sort((a,b)=>dist(a)-dist(b))[0],violations};
}"""

CAPTURE="""head=>{
  const {camera,car,renderer,scene}=game;
  const pos=camera.position.clone(),q=camera.quaternion.clone(),f=camera.fov;
  if(head){
    const {sx,sz,fx,fz,ground}=head;
    camera.position.set(sx-12*fx+1.4*fz,ground+1.65,sz-12*fz-1.4*fx);
    camera.lookAt((sx+head.x)*.5,ground+2.3,(sz+head.z)*.5);
    camera.fov=53;camera.updateProjectionMatrix();
  }
  game.post.render();
  const canvas=renderer.domElement,mini=document.createElement('canvas');
  mini.width=96;mini.height=60;
  const c=mini.getContext('2d');c.drawImage(canvas,0,0,96,60);
  const samples=c.getImageData(0,0,96,60).data,colors=new Set();
  for(let i=0;i<samples.length;i+=4)colors.add(samples[i]*65536+samples[i+1]*256+samples[i+2]);
  const data=canvas.toDataURL('image/png').split(',')[1];
  camera.position.copy(pos);camera.quaternion.copy(q);camera.fov=f;camera.updateProjectionMatrix();
  return {data,colors:colors.size};
}"""

class Server(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=="/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def log_message(self,*args):
        pass


def run(opts):
    opts.out.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Server,directory=opts.site)) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(headless=True,channel=opts.channel,args=["--enable-unsafe-swiftshader"])
        try:
            for name in opts.cases or CASES:
                region,lat,lon,light=CASES[name]
                page=browser.new_page(viewport=dict(width=1360,height=800))
                page.set_default_timeout(120000)
                errors,files=[],[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("console",lambda m:errors.append([m.text,m.location["url"]]) if m.type=="error" else None)
                page.on("response",lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
                page.on("request",lambda req:files.append(req.url))
                url=f"http://127.0.0.1:{server.server_port}/?stage=nz-{region}&drive=manual&autostart=1&fast=1&weather=dry&q=high&at={lat},{lon}&imagery=0&light={light}"
                page.goto(url,wait_until="domcontentloaded")
                page.wait_for_function("window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden')")
                page.wait_for_function("!__RALLY.nations.nz.building&&!__RALLY.stream.jobs.length")
                result=page.evaluate(INSPECT)
                result["requests"]=[x for x in files if "/nz-streets.gz" in x]
                for view in ("drive","signals","sign","mobile"):
                    target={"signals":"example","sign":"sign"}.get(view)
                    if target and target not in result:
                        continue
                    if view=="mobile":
                        page.set_viewport_size(dict(width=390,height=844))
                        page.wait_for_function("game.camera.aspect<.5")
                    frame=page.evaluate(CAPTURE,result.get(target))
                    (opts.out/f"{name}-{view}.png").write_bytes(base64.b64decode(frame["data"]))
                    assert frame["colors"]>60, (name,view,frame["colors"])
                page.wait_for_function("t=>game.race.signalTime>t",arg=result["clock"]+.1,timeout=5000)
                frozen=page.evaluate("()=>{game.race.pause();return game.race.signalTime}")
                page.wait_for_timeout(240)
                assert page.evaluate("game.race.signalTime")==frozen
                page.evaluate("game.race.resume()")
                page.wait_for_function("t=>game.race.signalTime>t",arg=frozen,timeout=5000)
                result["errors"]=errors
                (opts.out/f"{name}.json").write_text(json.dumps(result,indent=2))
                print(name,result,flush=True)
                assert not errors and not result["violations"]
                assert len(result["requests"])==1 and "?v=" in result["requests"][0]
                assert not any("geofabrik" in f or ".pbf" in f or ".tiff" in f for f in files)
                if name=="makara":
                    assert result["within300"]==0
                else:
                    assert result["signals"] and result["lamps"] and result["peds"] and result["signs"]
                    assert result["colors"]==["0","1","2"]
                page.close()
        finally:
            browser.close()
            server.shutdown()


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site",type=Path,default=Path(".zcode-site/stage-wellington"))
    parser.add_argument("--out",type=Path,default=Path(".map-cache/nz-survey/street-web"))
    parser.add_argument("--cases",nargs="+",choices=CASES)
    parser.add_argument("--channel",default="chrome",help="Playwright browser channel, e.g. chromium")
    run(parser.parse_args())
