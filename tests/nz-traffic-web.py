"""Playwright coverage of the offline NZ traffic settings and rendered fleet."""
import argparse
import base64
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


CASES = {
    "wellington": ("wellington", -41.286, 174.776),
    "lambton": ("wellington", -41.280619, 174.775813),
    "cecil": ("wellington", -41.261919, 174.774695),
    "auckland": ("auckland", -36.8483, 174.7633),
    "hutt": ("wellington", -41.2136, 174.9066),
    "christchurch": ("canterbury", -43.5321, 172.6362),
    "makara": ("wellington", -41.272, 174.710),
    "roundabout": ("wellington", -41.220665, 174.807793),
    "tunnel": ("wellington", -41.287542, 174.756223),
}

SNAPSHOT = """()=>{
 const rows=game.traffic?.rendered||[],p=game.car.position;
 const meshes=game.scene.children.filter(o=>o.name.startsWith('Traffic '));
 if(typeof parkedCarGeometry!=='undefined')throw Error('obsolete parked car shell');
 const counts=new Map();
 for(const c of rows){
   const shape=CAR_SHAPES[c.type];
   if(!CAR_ORDER.includes(c.type)||!CAR_PROTO[c.type]||!game.car.models[c.type]||!shape||
      c.halfLength!==Math.max((shape.spareDepth||0)-shape.body[0][0],shape.body.at(-1)[0])||
      c.halfWidth!==Math.max(...shape.body.map(b=>b[1])))throw Error('unknown or mismatched NPC '+c.type);
   counts.set(c.type,(counts.get(c.type)||0)+1);
 }
 let bodies=0;
 for(const m of meshes){
   if(['Traffic contact','Traffic indicators'].includes(m.name))continue;
   const [,type,part]=m.name.split(' ');
   if(!CAR_ORDER.includes(type)||!part||m.count!==(counts.get(type)||0))throw Error('unexpected batch '+m.name);
   if(part==='paint')bodies+=m.count;
 }
 return {cars:rows.map(c=>[c.id,Math.round(c.x-p.x),Math.round(c.z-p.z),+c.speed.toFixed(2),
     c.limit,c.reason,c.edge.road.label,c.edge.dir,Math.round(c.still)]),
   bodies,meshes:meshes.length,types:[...counts.keys()],
   time:game.race.signalTime,mode:settings.traffic,
   road:game.track.roads[game.track.samples[game.car.trackIndex].road].label};
}"""

FLEET = """()=>{
 const {car,traffic,race}=game;
 const draw=rows=>traffic.view.render(rows,car.position,race.signalTime,cityLight.lamps);
 // Material batching may reorder triangles. Compare the whole surface in
 // model coordinates, with steering and rotating wheel groups at rest.
 const vertex=new T.Vector3();
 function triangles(mesh,matrix,out){
   const geo=mesh.geometry,positions=geo.attributes.position;
   for(let i=0;i<(geo.index?.count??positions.count);i+=3){
     const face=[];
     for(let j=i;j<i+3;j++){
       vertex.fromBufferAttribute(positions,geo.index?.getX(j)??j);
       if(matrix)vertex.applyMatrix4(matrix);
       face.push(...vertex.toArray().map(v=>Math.round(Math.fround(v)*10000)));
     }
     out.push(face.join(','));
   }
 }
 try{
   for(const type of CAR_ORDER){
     const model=car.models[type];
     if(!model||!CAR_PROTO[type]||!CAR_SHAPES[type])throw Error('no prototype '+type);
     const {body,spareDepth=0}=CAR_SHAPES[type];
     const near={...traffic.cars[0],type,roadPlane:null,halfWidth:Math.max(...body.map(b=>b[1])),
       halfLength:Math.max(spareDepth-body[0][0],body.at(-1)[0])};
     draw([near,{...near,x:car.position.x+200}]);
     const parts=traffic.view.meshes.filter(m=>m.name.startsWith('Traffic '+type+' ')&&m.visible);
     const expected=[],actual=[];
     for(const source of [model.shell,model.wheelsGroup]){
       const root=source.clone();
       root.traverse(m=>{if(!m.isMesh)m.rotation.set(0,0,0)});
       // The active player's suspension follows the ground under each
       // tyre. Compare both meshes at the factory static ride height.
       if(source===model.wheelsGroup)root.children.forEach((pivot,i)=>{
         pivot.position.y=game.simulation.factoryWheel(CAR_SPECS[type],i>>1).radius;
       });
       root.updateMatrixWorld(true);
       root.traverse(m=>{if(m.isMesh)triangles(m,m.matrixWorld,expected)});
     }
     for(const part of parts){
       if(part.count!==2)throw Error('distance changed the model '+part.name);
       triangles(part,null,actual);
     }
     expected.sort();actual.sort();
     if(!expected.length||actual.length!==expected.length||actual.some((v,i)=>v!==expected[i])||
        !parts.some(m=>m.name.endsWith(' paint')))
       throw Error('fleet geometry mismatch '+type+' '+actual.length+'/'+expected.length);
   }
 }finally{draw(traffic.rendered)}
 return CAR_ORDER.length;
}"""

SOAK = """seconds=>{
 const {track,car}=game;
 const flow=RallyRuntime.createTraffic({track,lanePath:roamLanePath,
   nearby:citySamplesNear,addresses:trafficAddresses(NATIONS.nz),
   random:mulberry32(193),ready:(x,z)=>tileHeightAt(x,z)!=null});
 const used=new Set(),contacts=new Set(),stops={},red=new Set(),restarts=new Set();
 let samples=0,over=0,reverse=0,moved=0,worst=0,posted=0,taken=0,redCrossings=0;
 const prev=new Map();
 const close=[],collided=new Set();
 let nearestEntry=Infinity,longest=0,mostDelayed=null;
 for(let step=0;step<seconds*20;step++){
   const t=performance.now();
   flow.tick(.05,step*.05,car,'busy');
   const ms=performance.now()-t;
   taken+=ms;worst=Math.max(worst,ms);
   const list=flow.cars;
   for(let i=0;i<list.length;i++){
     const c=list[i];
     if(!Number.isFinite(c.x+c.y+c.z+c.speed+c.yaw+c.limit))throw Error('non-finite pose');
     samples++;moved+=c.speed*.05;used.add(c.id);
     if(c.edge.posted>0)posted++;
     if(c.speed*3.6>c.limit+.001)over++;
     if(c.edge.road.oneway&&c.edge.dir<0)reverse++;
     const previous=prev.get(c.id);
     if(c.impact||c.body)collided.add(c.id);
     if(c.still>longest){
       longest=c.still;
       mostDelayed=[c.id,c.edge.road.label,c.reason,c.leaderId];
     }
     if(step>40&&previous?.path!==c.path){
       nearestEntry=Math.min(nearestEntry,Math.hypot(c.x-car.position.x,c.z-car.position.z));
     }
     if(previous&&previous.path===c.path&&previous.at<c.at){
       const e=previous.edge;
       for(const h of track.signalStops?.get(e.road.id)||[]){
         if(h.walk||e.fx*h.fx+e.fz*h.fz<.7||RallyRuntime.nzSignalState(h,step*.05)!==0)continue;
         const dx=h.sx-e.origin.x,dz=h.sz-e.origin.z,u=dx*e.fx+dz*e.fz;
         if(u<0||u>e.length||Math.abs(dx*e.fz-dz*e.fx)>2.5)continue;
         const line=e.start+u/e.length*(e.end-e.start);
         if(previous.at<line&&c.at>=line)redCrossings++;
       }
     }
     prev.set(c.id,{path:c.path,at:c.at,edge:c.edge});
     if(c.speed<.1){
       stops[c.reason]=(stops[c.reason]||0)+1;
       if(c.reason==='signal')red.add(c.id);
     }else if(c.speed>2&&red.has(c.id))restarts.add(c.id);
     for(let j=0;j<i;j++){
       const b=list[j],dx=c.x-b.x,dz=c.z-b.z;
       if(Math.abs(c.y-b.y)>1.65||dx*dx+dz*dz>36)continue;
       if(!RallyRuntime.bodyOverlap(dx,dz,c.fx,c.fz,c.halfLength,c.halfWidth,
           b.fx,b.fz,b.halfLength,b.halfWidth))continue;
       const key=Math.min(c.id,b.id)+','+Math.max(c.id,b.id);
       if(!contacts.has(key)&&close.length<4)close.push([step/20,...[c,b].map(a=>[a.id,a.edge.road.label,a.speed,a.reason,a.x,a.z,a.yaw])]);
       contacts.add(key);
     }
   }
 }
 const queue=flow.cars.filter(c=>c.still>60);
 const waiting=queue.map(c=>[c.id,c.reason,c.leaderId]);
 // Keep the streaming window. Pick clear ground away from all approaches
 // so the parked test vehicle cannot obstruct the exit on another road.
 const parked={...car,position:car.position.clone()};
 let clearance=0;
 for(const radius of [22,34,46,58])for(let i=0;i<24;i++){
    const x=car.position.x+radius*Math.cos(i*Math.PI/12),z=car.position.z+radius*Math.sin(i*Math.PI/12);
    const dist=cityNearest(x,z,-1,car.position.y).distance;
    if(dist>clearance){clearance=dist;parked.position.set(x,car.position.y,z)}
 }
 for(let i=0;i<1800;i++)flow.tick(.05,seconds+i*.05,parked,'busy');
 const stalled=queue.filter(c=>flow.cars.includes(c)&&c.still>145).map(c=>{
   const next=c.path.nodes.filter(n=>n.at>c.at-12).slice(0,2).map(n=>[n.id,+(n.at-c.at).toFixed(1),n.width,n.turn]);
   const ahead=flow.cars.find(o=>o.id===c.leaderId);
   return [c.id,c.reason,c.leaderId,ahead&&[ahead.id,ahead.reason,ahead.leaderId,ahead.still],c.edge.road.label,Math.round(c.x-car.position.x),
     Math.round(c.z-car.position.z),+c.yaw.toFixed(2),Number.isFinite(c.gap)?c.gap:null,next,c.edge.dir,c.edge.road.lanes,c.edge.road.w,
     c.path.edges.filter(e=>e.end>=c.at-1&&e.start<c.at+20).map(e=>[e.road.id,e.road.roundabout===true,
       +(e.end-c.at).toFixed(1),e.node?.id,e.node?.turn])];
 });
 return {samples,over,reverse,redCrossings,posted,vehicles:used.size,metres:Math.round(moved),stops,
   reds:red.size,resumed:restarts.size,contacts:contacts.size,close,msPerStep:taken/(seconds*20),worst,
   waiting,stalled,clearance,collided:collided.size,longest,mostDelayed,
   nearestEntry:Number.isFinite(nearestEntry)?nearestEntry:null};
}"""

FORK = """()=>{
 const {track:t}=game,S=t.samples,r=t.roads.find(r=>r.id===145943043);
 const start=r._start,node=t.junctionBySample.get(start);
 const main=node.find(i=>t.roads[S[i].road].id===412602338);
 const tip=S[start+2],jumps=[];
 if(!tip.patch||tip.patch!==S[main].patch)throw Error('disconnected mouth of fork');
 for(const [i,n] of [[start,7],[main-6,10]]){
   const lane=roamLanePath(Array.from({length:n+1},(_,j)=>i+j),S,t.roads,t.cityId);
   for(const side of [-1,0,1]){
     let previous,jump=0;
     for(let j=0;j<n;j++)for(let k=0;k<100;k++){
       const pos=axis=>{
         const q=m=>S[i+m].p[axis]+side*(lane[m][axis]-S[i+m].p[axis]);
         return lerp(q(j),q(j+1),k/100);
       };
       const y=contactHeight(pos('x'),pos('z'),i+j,S[i+j].p.y);
       if(previous!=null)jump=Math.max(jump,Math.abs(y-previous));
       previous=y;
     }
     jumps.push(jump);
   }
 }
 let step=0;
 for(let w=-4.5;w<=4.5;w+=.25){
   const sample=d=>contactHeight(tip.p.x+w*tip.r.x+d*tip.t.x,
     tip.p.z+w*tip.r.z+d*tip.t.z,start+2,tip.p.y);
   step=Math.max(step,Math.abs(sample(-.02)-sample(.02)));
 }
 return {jumps,step};
}"""

DRIVE = """()=>{
 const {track,car,race}=game,s=track.samples[car.trackIndex];
 const goal=citySamplesNear(s.p.x,s.p.z,420,[]).map(i=>{
   const p=track.samples[i].p,x=p.x-s.p.x,z=p.z-s.p.z,along=x*s.t.x+z*s.t.z;
   return {i,p,score:along-2*Math.abs(x*s.t.z-z*s.t.x)};
 }).filter(g=>g.score>100).sort((a,b)=>b.score-a.score).find(g=>cityNavPath(car.trackIndex,g.i)?.length>2);
 if(!goal)throw Error('no forward route');
 navSetTarget(goal.p.x,goal.p.z,'drive test',false,-1,goal.p.y,goal.i);
 setDriveMode(false,false);
 let movement=0,held=0,waiting=0,impact=0,again=0,reverse=0,reset=0,near=Infinity;
 const length=nav.cum.at(-1),end=nav.points.at(-1);
 const flow=game.traffic;
 let contacts=0,off=0;
 for(let i=0;i<6000&&nav.active;i++){
   const x=car.position.x,z=car.position.z,leader=game.traffic.leader(nav,car);
   race.update(.05);
   updateCamera(.05,car);
   flow.selectVisible(flow.view.visibility(game.camera));
   const d=Math.hypot(x-car.position.x,z-car.position.z);
   if(game.traffic!==flow||d>5){reset++;break}
   if(leader<18)held++;
   if(leader<10&&Math.abs(car.speed)<.2)waiting++;
   if(waiting&&car.speed>2)again++;
   if(leader<near)near=leader;
   if(car.roamAutoReverse)reverse++;
   if(car.offroad)off++;
   for(const c of flow.cars){
     const dx=c.x-car.position.x,dz=c.z-car.position.z;
     if(dx*dx+dz*dz>49||Math.abs(c.y-car.position.y)>1.65)continue;
     if(RallyRuntime.bodyOverlap(dx,dz,Math.sin(car.yaw),Math.cos(car.yaw),
       car.spec.bodyLength*.5,car.spec.tw*.5+.15,c.fx,c.fz,c.halfLength,c.halfWidth))contacts++;
   }
   impact=Math.max(impact,car.impactSpeed||0);
   movement+=d;
 }
 return {length,movement,held,waiting,again,impact,reset,reverse,near:Number.isFinite(near)?near:null,contacts,off,
   finished:!nav.active,remaining:Math.hypot(car.position.x-end.x,car.position.z-end.z)};
}"""

CAPTURE = """near=>{
 const {camera,renderer,car}=game;
 const pos=camera.position.clone(),q=camera.quaternion.clone(),fov=camera.fov;
 if(near){
    const npc=game.traffic.cars.filter(c=>c.reason==='signal'||c.reason==='follow').sort((a,b)=>a.speed-b.speed)[0]||game.traffic.cars[0];
    camera.position.set(npc.x-9*npc.fx+1.6*npc.fz,npc.y+3.4,npc.z-9*npc.fz-1.6*npc.fx);
    camera.lookAt(npc.x+3*npc.fx,npc.y+1,npc.z+3*npc.fz);
    camera.fov=55;camera.updateProjectionMatrix();
 }
 renderTraffic();
 game.post.render();
 const canvas=renderer.domElement;
 const copy=document.createElement('canvas');copy.width=120;copy.height=70;
 const ctx=copy.getContext('2d');ctx.drawImage(canvas,0,0,120,70);
 const colors=new Set(new Uint32Array(ctx.getImageData(0,0,120,70).data.buffer)).size;
 const png=canvas.toDataURL().split(',')[1];
 camera.position.copy(pos);camera.quaternion.copy(q);camera.fov=fov;camera.updateProjectionMatrix();
 renderTraffic();
 return {png,colors};
}"""


def check(page, name, opts):
    region, lat, lon = CASES[name]
    url = (f"{opts.url}/?stage=nz-{region}&drive=manual&autostart=1&lang=zh&fast=1"
           f"&weather=dry&q=high&at={lat},{lon}&imagery=0&light={'night' if name=='auckland' else 'day'}")
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append([m.text,m.location["url"]]) if m.type == "error" else None)
    page.route("**/favicon.ico", lambda r: r.fulfill(status=204))
    page.on("request", lambda r: requests.append(r.url))
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden')")
    page.wait_for_function("!__RALLY.nations.nz.building&&!__RALLY.stream.jobs.length")
    page.wait_for_function("game.traffic?.population.length>=400")
    page.wait_for_function("game.traffic?.rendered.length>0")
    before = page.evaluate(SNAPSHOT)
    print(name, before["road"], before["bodies"], "visible", errors, flush=True)
    assert before["mode"] == "auto" and before["bodies"] == len(before["cars"])
    assert before["bodies"] > 0, (name, errors)
    if name == "cecil":
        fork = page.evaluate(FORK)
        assert max(fork["jumps"]) < .015 and fork["step"] < .01, fork
        (opts.out/"fork-profile.json").write_text(json.dumps(fork, indent=2))
    page.wait_for_function("t=>game.race.signalTime>=t+1", arg=before["time"])
    after = page.evaluate(SNAPSHOT)
    assert any(a[0] == b[0] and a[1:3] != b[1:3] for a in before["cars"] for b in after["cars"])
    page.evaluate("game.race.pause()")
    frozen = page.evaluate(SNAPSHOT)
    page.wait_for_timeout(180)
    assert frozen == page.evaluate(SNAPSHOT)
    page.evaluate("game.race.resume()")
    for view in ["drive", "near"]:
        image = page.evaluate(CAPTURE, view == "near")
        assert image["colors"] > 90
        (opts.out/f"{name}-{view}.png").write_bytes(base64.b64decode(image["png"]))
    report = page.evaluate(SOAK, opts.seconds)
    print(name, report, flush=True)
    (opts.out/f"{name}.json").write_text(json.dumps(report, indent=2))
    assert report["samples"] and not any(report[k] for k in ("over","reverse","redCrossings","contacts","collided"))
    assert report["nearestEntry"] is None or report["nearestEntry"] >= 55, report
    assert not report["stalled"], report["stalled"]
    if name == "wellington":
        print("garage models checked", page.evaluate(FLEET), flush=True)
        page.locator('[data-flyout-toggle="view"]').click()
        assert page.locator('[data-traffic="auto"]').get_attribute("aria-pressed") == "true"
        page.locator('[data-daylight="night"]').click()
        page.locator('[data-climate="rain"]').click()
        page.wait_for_function("cityLight.night.value>.9&&weather.rain>.02&&settings.traffic==='auto'")
        page.locator('[data-action="environment-auto"]').click()
        assert page.evaluate("lightMode()==='auto'&&weatherMode()==='auto'&&settings.traffic==='auto'")
        page.screenshot(path=opts.out/"settings.png")
        for mode, count in [("off", 0), ("busy", 8192), ("light", 1024)]:
            print("select",mode,flush=True)
            page.locator(f'[data-traffic="{mode}"]').click()
            # Let addresses finish loading before comparing a mode to the
            # road network's trip capacity. Busy must exceed normal traffic.
            page.wait_for_function("""n=>{
              const flow=game.traffic;
              if(!n)return !flow;
              if(!flow)return false;
              const goal=Math.min(n,flow.tripCapacity());
              return goal>=(n===8192?4097:n)&&flow.population.length>=goal*.99&&flow.population.length<=goal;
            }""",arg=count)
            if count:
                print("capacity and population",page.evaluate("[game.traffic.tripCapacity(),game.traffic.population.length]"),flush=True)
            state = page.evaluate(SNAPSHOT)
            assert state["bodies"] == len(state["cars"]) <= 64 and state["mode"] == mode, state
            if not count:
                assert state["meshes"] == 0
            assert page.locator(f'[data-traffic="{mode}"]').get_attribute("aria-pressed") == "true"
        page.set_viewport_size(dict(width=844, height=390))
        page.wait_for_function("game.camera.aspect>2")
        if not page.locator('#quick-view').is_visible():
            page.locator('[data-flyout-toggle="view"]').click()
        page.screenshot(path=opts.out/"mobile-before.png")
        page.locator('[data-traffic="off"]').click()
        page.screenshot(path=opts.out/"mobile-settings.png")
        assert not page.evaluate(SNAPSHOT)["meshes"]
        page.locator('[data-traffic="light"]').click()
        page.wait_for_function("game.traffic?.population.length>=1000")
        page.locator('#quick-view [data-action="close-flyout"]').click()
        mobile = page.evaluate(CAPTURE, False)
        assert mobile["colors"] > 90
        (opts.out/"mobile-drive.png").write_bytes(base64.b64decode(mobile["png"]))
        page.set_viewport_size(dict(width=390, height=844))
        page.wait_for_function("game.camera.aspect<.5")
        assert page.evaluate(CAPTURE,False)["colors"]>90
        page.set_viewport_size(dict(width=844, height=390))
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("window.__RALLY?.race.state==='racing'&&game.traffic?.population.length>=1000")
        assert page.evaluate(SNAPSHOT)["mode"] == "light"
        assert page.evaluate("""()=>{
          const {race,car,traffic}=game;
          const far=traffic.population.find(c=>!c.path);
          const target=traffic.cars[0]?.edge.from??car.trackIndex;
          race.pause();
          return race.teleportTo(target)&&race.state==='racing'&&game.traffic===traffic&&
            traffic.population.includes(far);
        }""")
        page.evaluate("showHome()")
        assert page.evaluate("game.race.state==='title'&&!game.traffic")
        page.evaluate("game.race.start()")
        page.wait_for_function("game.traffic?.population.length>=1000")
    if opts.drive:
        result = page.evaluate(DRIVE)
        print("auto",name,result,flush=True)
        (opts.out/f"{name}-drive.json").write_text(json.dumps(result,indent=2))
        assert result["movement"]>15 and not result["reset"] and not result["reverse"]
        assert result["finished"] and result["remaining"]<15, result
        assert not result["contacts"] and not result["impact"], result
    print("errors",errors,flush=True)
    assert not errors, errors
    assert not any("geofabrik" in url or ".pbf" in url or ".tiff" in url for url in requests)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", default="chrome", help="Playwright browser channel, e.g. chromium")
    parser.add_argument("--url", default="http://127.0.0.1:8147")
    parser.add_argument("--out", type=Path, default=Path(".map-cache/traffic-test"))
    parser.add_argument("--cases", nargs="+", choices=CASES)
    parser.add_argument("--seconds", type=int, default=120)
    parser.add_argument("--drive", action="store_true")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, channel=args.channel, args=["--enable-unsafe-swiftshader"])
        for city in args.cases or CASES:
            page = browser.new_page(viewport=dict(width=1360, height=800))
            page.set_default_timeout(90000)
            check(page, city, args)
            page.close()
        browser.close()
