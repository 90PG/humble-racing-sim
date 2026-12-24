"""Playwright coverage of the offline NZ traffic settings and rendered fleet."""
import argparse
import base64
import json
import time
import traceback
from pathlib import Path

from playwright.sync_api import sync_playwright


CASES = {
    "wellington": ("wellington", -41.286, 174.776),
    "lambton": ("wellington", -41.280619, 174.775813),
    "cecil": ("wellington", -41.261919, 174.774695),
    "auckland": ("auckland", -36.8483, 174.7633),
    "hutt": ("wellington", -41.2136, 174.9066),
    "melling": ("wellington", -41.205474, 174.908423),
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
 let far=0;
 for(const c of rows){
   const shape=CAR_SHAPES[c.type];
   if(!CAR_ORDER.includes(c.type)||!CAR_PROTO[c.type]||!game.car.models[c.type]||!shape||
      c.halfLength!==Math.max((shape.spareDepth||0)-shape.body[0][0],shape.body.at(-1)[0])||
      c.halfWidth!==Math.max(...shape.body.map(b=>b[1])))throw Error('unknown or mismatched NPC '+c.type);
   if(c.lod==='far')far++;
   else counts.set(c.type,(counts.get(c.type)||0)+1);
 }
 let bodies=0;
 for(const m of meshes){
   if(['Traffic contact','Traffic indicators'].includes(m.name))continue;
   if(m.name==='Traffic far simplified body'||m.name==='Traffic far simplified cabin'){
     if(m.count!==far)throw Error('unexpected distant batch '+m.name);
     if(m.name.endsWith(' body'))bodies+=m.count;
     continue;
   }
   const [,type,part]=m.name.split(' ');
   if(!CAR_ORDER.includes(type)||!part||m.count!==(counts.get(type)||0))throw Error('unexpected batch '+m.name);
   if(part==='paint')bodies+=m.count;
 }
 return {cars:rows.map(c=>[c.id,Math.round(c.x-p.x),Math.round(c.z-p.z),+c.speed.toFixed(2),
     c.limit,c.reason,c.edge?.road.label,c.edge?.dir,Math.round(c.still)]),
   bodies,meshes:meshes.length,types:[...counts.keys()],
   time:game.race.signalTime,mode:settings.traffic,
   road:game.track.roads[game.track.samples[game.car.trackIndex].road].label};
}"""

FLEET_VALIDITY = """()=>{
 const {car,traffic,race}=game;
 const draw=rows=>traffic.view.render(rows,car.position,race.signalTime,cityLight.lamps);
 // Compare the surface independently of material ordering. Count one stock
 // mesh per axle type, then check the instance count for repeated axles.
 const vertex=new T.Vector3();
 function triangles(geo,matrix,out){
   const positions=geo.attributes.position;
   for(let i=0;i<(geo.index?.count??positions.count);i+=3){
     const face=[];
     for(let j=i;j<i+3;j++){
       vertex.fromBufferAttribute(positions,geo.index?.getX(j)??j);
       if(matrix)vertex.applyMatrix4(matrix);
       if(!Number.isFinite(vertex.x+vertex.y+vertex.z))throw Error('invalid fleet vertex');
       face.push(...vertex.toArray().map(v=>Math.round(Math.fround(v)*10000)));
     }
     out.push(face.join(','));
   }
 }
 function atRest(root,out,exclude=[]){
   const copy=root.clone();
   copy.traverse(n=>{if(!n.isMesh)n.rotation.set(0,0,0)});
   copy.updateMatrixWorld(true);
   copy.traverse(n=>{if(n.isMesh&&!exclude.includes(n.geometry))triangles(n.geometry,n.matrixWorld,out)});
 }
 try{
   const types=CAR_ORDER.filter(type=>!CAR_SPECS[type].bicycle);
   for(const type of types){
     const model=car.models[type];
     if(!model||!CAR_PROTO[type]||!CAR_SHAPES[type])throw Error('no prototype '+type);
     const {body,spareDepth=0}=CAR_SHAPES[type];
     const near={...traffic.cars[0],type,roadPlane:null,halfWidth:Math.max(...body.map(b=>b[1])),
       halfLength:Math.max(spareDepth-body[0][0],body.at(-1)[0])};
     if(model.shell.livestock)near.livestock='cattle';
     draw([near,{...near,x:car.position.x+200}]);
     const parts=traffic.view.meshes.filter(m=>m.name.startsWith('Traffic '+type+' ')&&m.visible);
     const expected=[],actual=[],cargo=model.shell.livestock;
     const loads=Object.values(cargo?.loads??{}).map(m=>m.geometry);
     atRest(model.shell,expected,loads);
     if(cargo)atRest(cargo.loads.cattle,expected);
     const stock=model.wheelsGroup.clone();
     stock.children.slice(4).forEach(wheel=>stock.remove(wheel));
     stock.children.forEach((pivot,i)=>{pivot.position.y=model.wheels[i].stock.radius});
     atRest(stock,expected);
     if(model.trailer){
       atRest(model.trailer.chassis,expected);
       for(const wheel of model.trailer.axles[0].children)atRest(wheel,expected);
     }
     for(const part of parts){
       const key=part.name.slice(('Traffic '+type+' ').length);
       const copies=key==='rearWheels'&&model.wheels.length===6?2:
         key==='bogie'?model.trailer.axles.length:1;
       if(part.count!==2*copies)throw Error('distance changed the model '+part.name);
       triangles(part.geometry,null,actual);
     }
     expected.sort();actual.sort();
     if(!expected.length||actual.length!==expected.length||actual.some((v,i)=>v!==expected[i])||
        !parts.some(m=>m.name.endsWith(' paint')))
       throw Error('fleet geometry mismatch '+type+' '+actual.length+'/'+expected.length);
   }
   return types.length;
 }finally{draw(traffic.rendered)}
}"""

SOAK = """({seconds,holdPosition})=>{
 const {track,car}=game;
 const flow=RallyRuntime.createTraffic({track,lanePath:roamLanePath,
   nearby:citySamplesNear,addresses:trafficAddresses(NATIONS.nz),
   random:mulberry32(193),ready:(x,z)=>tileHeightAt(x,z)!=null});
 const used=new Set(),contacts=new Set(),stops={},red=new Set(),restarts=new Set();
 let samples=0,over=0,expectedOver=0,reverse=0,moved=0,worst=0,posted=0,taken=0,redCrossings=0;
 const prev=new Map();
 const close=[],collided=new Set();
 const fixed={x:car.position.x,y:car.position.y,z:car.position.z,fx:Math.sin(car.yaw),fz:Math.cos(car.yaw),
   halfLength:car.spec.bodyLength/2,halfWidth:car.spec.tw/2+.15};
 const attempts=new Map(),passed=new Set();
 let lastBlock=0;
 function checkContact(list,i,step){
     const c=list[i];
     if(holdPosition){
       const dx=c.x-fixed.x,dz=c.z-fixed.z;
       const along=dx*fixed.fx+dz*fixed.fz,side=dx*fixed.fz-dz*fixed.fx;
       if(Math.abs(c.y-fixed.y)<1.65&&RallyRuntime.footprintContact(c,fixed))throw Error('player contact '+c.id);
       if(c.leaderId===-1&&c.still>0&&along<0&&Math.hypot(dx,dz)<32)lastBlock=Math.max(lastBlock,c.still);
       if(c.overtake&&along<0&&Math.hypot(dx,dz)<32&&!attempts.has(c.id))attempts.set(c.id,step);
       if(attempts.has(c.id)&&along>fixed.halfLength+c.halfLength&&Math.abs(side)<6&&
         c.fx*fixed.fx+c.fz*fixed.fz>.9&&c.edge.road.id===145078319)passed.add(c.id);
     }
     if(c.impact||c.body)collided.add(c.id);
     for(let j=0;j<i;j++){
       const b=list[j];
       if(Math.abs(c.y-b.y)>1.65||!RallyRuntime.footprintContact(c,b))continue;
       const key=Math.min(c.id,b.id)+','+Math.max(c.id,b.id);
       if(!contacts.has(key)&&close.length<4)close.push([step/20,...[c,b].map(a=>[a.id,a.edge.road.label,a.speed,a.reason,a.x,a.z,a.yaw])]);
       contacts.add(key);
     }
 }
 let nearestEntry=Infinity,longest=0,mostDelayed=null,continuations=0,maxContinuationStep=0;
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
     if(c.speed*3.6>c.limit+.001){
       over++;
       if(!c.edge.road.roundabout&&RallyRuntime.speedingDriver(c)&&c.speed*3.6<=c.limit*1.1+.001)expectedOver++;
     }
     if(c.edge.road.oneway&&c.edge.dir<0)reverse++;
     const previous=prev.get(c.id);
     if(c.still>longest){
       longest=c.still;
       mostDelayed=[c.id,c.edge.road.label,c.reason,c.leaderId];
     }
     // A car reaching an address can continue in the same frame. Check
     // its movement separately from a newly promoted or reappearing car.
     if(step>40&&(previous?.step!==step-1||previous.car!==c)){
       nearestEntry=Math.min(nearestEntry,Math.hypot(c.x-car.position.x,c.z-car.position.z));
     }else if(previous&&previous.path!==c.path&&previous.car===c&&previous.step===step-1){
       continuations++;
       maxContinuationStep=Math.max(maxContinuationStep,Math.hypot(c.x-previous.x,c.z-previous.z));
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
     prev.set(c.id,{car:c,step,x:c.x,z:c.z,path:c.path,at:c.at,edge:c.edge});
     if(c.speed<.1){
       stops[c.reason]=(stops[c.reason]||0)+1;
       if(c.reason==='signal')red.add(c.id);
     }else if(c.speed>2&&red.has(c.id))restarts.add(c.id);
     checkContact(list,i,step);
   }
 }
 const queue=flow.cars.filter(c=>c.still>60);
 const waiting=queue.map(c=>[c.id,c.reason,c.leaderId]);
 // Keep the streaming window. Pick clear ground away from all approaches
 // so the parked test vehicle cannot obstruct the exit on another road.
 const parked={...car,position:car.position.clone()};
 let clearance=0;
 if(!holdPosition)for(const radius of [22,34,46,58])for(let i=0;i<24;i++){
    const x=car.position.x+radius*Math.cos(i*Math.PI/12),z=car.position.z+radius*Math.sin(i*Math.PI/12);
    const dist=cityNearest(x,z,-1,car.position.y).distance;
    if(dist>clearance){clearance=dist;parked.position.set(x,car.position.y,z)}
 }
 for(let i=0;i<1800;i++){
   flow.tick(.05,seconds+i*.05,parked,'busy');
   for(let j=0;j<flow.cars.length;j++)checkContact(flow.cars,j,seconds*20+i);
 }
 const waitChain=queue.filter(c=>flow.cars.includes(c)&&c.still>145).map(root=>{
   const chain=[],seen=new Set();let current=root;
   while(current&&!seen.has(current.id)){
     seen.add(current.id);
     const leader=flow.cars.find(other=>other.id===current.leaderId);
     const dx=leader?leader.x-current.x:0,dz=leader?leader.z-current.z:0;
     chain.push({id:current.id,reason:current.reason,leader:current.leaderId,
       road:current.edge.road.label,speed:+current.speed.toFixed(2),still:+current.still.toFixed(1),
       waited:+current.waited.toFixed(1),at:+current.at.toFixed(1),
       gap:Number.isFinite(current.gap)?+current.gap.toFixed(1):null,
       controlGap:Number.isFinite(current.controlGap)?+current.controlGap.toFixed(1):null,
       previousYield:current.previousYield??null,crossPast:current.crossPast??null,
       leaderPose:leader&&{road:leader.edge.road.label,dx:+dx.toFixed(2),dz:+dz.toFixed(2),
         distance:+Math.hypot(dx,dz).toFixed(2),heading:current.fx*leader.fx+current.fz*leader.fz,
         overlap:RallyRuntime.bodyOverlap(dx,dz,current.fx,current.fz,current.halfLength,current.halfWidth,
           leader.fx,leader.fz,leader.halfLength,leader.halfWidth)},
       nodes:current.path.nodes.filter(n=>n.at>current.at-25&&n.at<current.at+45).map(n=>({
         id:n.id,distance:+(n.at-current.at).toFixed(1),width:n.width,turn:n.turn,
         entering:n.entering,circulating:n.circulating}))});
     current=leader;
   }
   return chain;
 });
 const stalled=queue.filter(c=>flow.cars.includes(c)&&c.still>145).map(c=>{
   const next=c.path.nodes.filter(n=>n.at>c.at-12).slice(0,2).map(n=>[n.id,+(n.at-c.at).toFixed(1),n.width,n.turn]);
   const ahead=flow.cars.find(o=>o.id===c.leaderId);
   const contenders=next.map(([id])=>[id,flow.cars.filter(other=>other!==c&&
     other.path.nodes.some(node=>node.id===id&&Math.abs(node.at-other.at)<35)).map(other=>({
       id:other.id,road:other.edge.road.label,reason:other.reason,leader:other.leaderId,
       still:+other.still.toFixed(1),waited:+other.waited.toFixed(1),speed:+other.speed.toFixed(2),
       distance:+(other.path.nodes.find(node=>node.id===id).at-other.at).toFixed(1),
       crossPast:other.crossPast??null
     }))]);
   return {id:c.id,reason:c.reason,leader:c.leaderId,
     ahead:ahead&&{id:ahead.id,reason:ahead.reason,leader:ahead.leaderId,still:ahead.still,waited:ahead.waited},
     road:c.edge.road.label,offset:[Math.round(c.x-car.position.x),Math.round(c.z-car.position.z)],
     yaw:+c.yaw.toFixed(2),speed:+c.speed.toFixed(2),still:+c.still.toFixed(1),waited:+c.waited.toFixed(1),
     gap:Number.isFinite(c.gap)?c.gap:null,nodes:next,contenders,dir:c.edge.dir,lanes:c.edge.road.lanes,width:c.edge.road.w,
     changes:c.path.changes.filter(change=>change.end>=c.at-12&&change.start<c.at+45).map(change=>({
       start:+(change.start-c.at).toFixed(1),end:+(change.end-c.at).toFixed(1),turn:change.turn,
       steps:change.steps,to:change.to,from:change.from
     })),
     crossings:c.path.edges.filter(e=>e.end>=c.at-1&&e.start<c.at+20).map(e=>[e.road.id,e.road.roundabout===true,
       +(e.end-c.at).toFixed(1),e.node?.id,e.node?.turn])};
 });
 return {samples,over,expectedOver,reverse,redCrossings,posted,vehicles:used.size,metres:Math.round(moved),stops,waitChain,
   reds:red.size,resumed:restarts.size,contacts:contacts.size,close,msPerStep:taken/(seconds*20),worst,
   passed:[...passed],lastBlock,pending:[...attempts].filter(([id,step])=>!passed.has(id)&&step<seconds*20),
   waiting,stalled,clearance,collided:collided.size,longest,mostDelayed,
   continuations,maxContinuationStep,nearestEntry:Number.isFinite(nearestEntry)?nearestEntry:null};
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
   const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw),offset=car.spec.bodyCenterZ||0;
   const player={x:car.position.x+fx*offset,z:car.position.z+fz*offset,fx,fz,
     halfLength:car.spec.bodyLength*.5,halfWidth:car.spec.tw*.5+.15,trailer:car.trailer};
   for(const c of flow.cars)
     if(Math.abs(c.y-car.position.y)<=1.65&&RallyRuntime.footprintContact(player,c))contacts++;
   impact=Math.max(impact,car.impactSpeed||0);
   movement+=d;
 }
 return {length,movement,held,waiting,again,impact,reset,reverse,near:Number.isFinite(near)?near:null,contacts,off,
   finished:!nav.active,remaining:Math.hypot(car.position.x-end.x,car.position.z-end.z)};
}"""

CAPTURE = """near=>{
 const {camera,renderer,car}=game;
 const pos=camera.position.clone(),q=camera.quaternion.clone(),fov=camera.fov;
 let nearCar=false;
 if(near){
    const npc=game.traffic.cars.filter(c=>c.reason==='signal'||c.reason==='follow').sort((a,b)=>a.speed-b.speed)[0]||game.traffic.cars[0];
    if(npc){
      nearCar=true;
      camera.position.set(npc.x-9*npc.fx+1.6*npc.fz,npc.y+3.4,npc.z-9*npc.fz-1.6*npc.fx);
      camera.lookAt(npc.x+3*npc.fx,npc.y+1,npc.z+3*npc.fz);
      camera.fov=55;camera.updateProjectionMatrix();
    }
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
 return {png,colors,nearCar};
}"""


def check(page, name, opts):
    region, lat, lon = CASES[name]
    url = (f"{opts.url}/?stage=nz-{region}&drive=manual&autostart=1&lang=zh&fast=1"
           f"&weather=dry&q={opts.quality}&at={lat},{lon}&imagery=0&light={'night' if name=='auckland' else 'day'}")
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append([m.text,m.location["url"]]) if m.type == "error" else None)
    page.route("**/favicon.ico", lambda r: r.fulfill(status=204))
    page.on("request", lambda r: requests.append(r.url))
    started = time.monotonic()
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden')")
    page.wait_for_function("""()=>{
      const track=game.track,car=game.car,stream=__RALLY.stream;
      const sample=track?.samples?.[car?.trackIndex];
      if(!sample||__RALLY.nations.nz.building)return false;
      const tile=stream.tiles.get(tileKey(Math.floor(car.position.x/TILE),Math.floor(car.position.z/TILE)));
      return !!tile?.h&&Number.isFinite(track.roads[sample.road]?.structure);
    }""")
    page.wait_for_function("game.traffic?.population.length>=400")
    page.wait_for_function("game.traffic?.rendered.length>0")
    # Keep two observations of the same rendered trip. In the countryside
    # there can be long gaps between vehicles, especially during a retrack.
    load_ms = (time.monotonic() - started) * 1000
    movement = page.evaluate("""()=>new Promise((resolve,reject)=>{
      const seen=new WeakMap();
      let step=0;
      function sample(){
        if(++step>2400)return reject(Error('no visible moving vehicle'));
        const flow=game.traffic;
        for(const c of flow?.rendered||[]){
          const prior=seen.get(c);
          if(!prior||prior.path!==c.path){seen.set(c,{x:c.x,z:c.z,path:c.path});continue}
          const metres=Math.hypot(c.x-prior.x,c.z-prior.z);
          if(metres>.5){
            game.race.pause();
            return resolve({id:c.id,metres,step});
          }
        }
        requestAnimationFrame(sample);
      }
      sample();
    })""")
    print(name, "visible motion", movement, flush=True)
    assert movement["metres"] > .5
    before = page.evaluate(SNAPSHOT)
    counts = page.evaluate("[game.traffic.population.length, game.traffic.cars.length]")
    assert any(c[0] == movement["id"] for c in before["cars"])
    page.wait_for_timeout(180)
    assert before == page.evaluate(SNAPSHOT)
    for view in ["drive", "near"]:
        image = page.evaluate(CAPTURE, view == "near")
        assert image["colors"] > 90 and (view != "near" or image["nearCar"])
        (opts.out/f"{name}-{view}.png").write_bytes(base64.b64decode(image["png"]))
    page.evaluate("game.race.resume()")
    frame_times = page.evaluate("""()=>new Promise(resolve=>{
      const frames=[];
      let previous;
      function sample(now){
        if(previous!==undefined)frames.push(now-previous);
        previous=now;
        if(frames.length===120)resolve(frames);
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    })""")
    ordered_frames = sorted(frame_times)
    baseline = {
        "url": url,
        "browser": page.context.browser.version,
        "viewport": page.viewport_size,
        "loadMs": load_ms,
        "visibleMotion": movement,
        "frameSamples": len(frame_times),
        "frameP95Ms": ordered_frames[int((len(ordered_frames) - 1) * .95)],
        "frameMaxMs": max(frame_times),
        "population": counts[0],
        "detailed": counts[1],
        "visible": before["bodies"],
        "quality": opts.quality,
        "imagery": False,
    }
    (opts.out/f"{name}-baseline.json").write_text(json.dumps(baseline, indent=2))
    print("baseline", name, baseline, flush=True)
    print(name, before["road"], before["bodies"], "visible", errors, flush=True)
    assert before["mode"] == "auto" and before["bodies"] == len(before["cars"])
    assert before["bodies"] > 0, (name, errors)
    if name == "cecil":
        fork = page.evaluate(FORK)
        assert max(fork["jumps"]) < .015 and fork["step"] < .01, fork
        (opts.out/"fork-profile.json").write_text(json.dumps(fork, indent=2))
    page.wait_for_function("!__RALLY.nations.nz.building")
    report = page.evaluate(SOAK, dict(seconds=opts.seconds, holdPosition=name == "melling"))
    print(name, {k:v for k,v in report.items() if k not in ("waitChain", "stalled")}, flush=True)
    (opts.out/f"{name}.json").write_text(json.dumps(report, indent=2))
    if name == "melling":
        assert report["clearance"] == 0 and not report["pending"], report
        if opts.seconds >= 120:
            assert report["passed"], report
    assert report["over"] == report["expectedOver"], report
    assert report["samples"] and not any(report[k] for k in ("reverse","redCrossings","contacts","collided"))
    assert report["nearestEntry"] is None or report["nearestEntry"] >= 55, report
    assert report["maxContinuationStep"] < 2, report
    assert not report["stalled"], [(c["id"], c["road"], c["leader"]) for c in report["stalled"]]
    if name == "wellington":
        print("fleet geometry validity checked", page.evaluate(FLEET_VALIDITY), flush=True)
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
            if count:
                # Advance the regular race loop while testing demand. Frame
                # throughput is measured independently before the soak.
                page.wait_for_function("game.traffic?.population.length > 0")
                capacity = page.evaluate("""n=>{
                  const {traffic:flow,race}=game;
                  for(let step=0;step<=6000;step++){
                    const cap=flow.tripCapacity(),goal=Math.min(n,cap),active=flow.population.length;
                    if(goal>=(n===8192?4097:n)&&active>=goal*.99&&active<=goal){
                      renderTraffic();
                      return {cap,goal,active,step};
                    }
                    if(step===6000)throw Error('unfilled demand '+JSON.stringify({cap,goal,active}));
                    race.update(.05);
                    if(game.traffic!==flow)throw Error('unexpected change of traffic world');
                  }
                }""", count)
                print("capacity and population", capacity, flush=True)
            else:
                page.wait_for_function("!game.traffic")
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
    terrain = [url for url in requests if ".tiff" in url.lower()]
    forbidden = [url for url in requests if "geofabrik" in url.lower() or ".pbf" in url.lower()]
    forbidden.extend(url for url in terrain if not url.startswith("https://nz-elevation.s3-ap-southeast-2.amazonaws.com/new-zealand/"))
    print(name, "LINZ terrain requests", len(terrain), flush=True)
    assert not forbidden, forbidden


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", default="chrome", help="Playwright browser channel, e.g. chromium")
    parser.add_argument("--executable-path", help="Use an existing local browser executable")
    parser.add_argument("--timeout-ms", type=int, default=90000)
    parser.add_argument("--quality", choices=["low", "medium", "high"], default="high")
    parser.add_argument("--url", default="http://127.0.0.1:8137")
    parser.add_argument("--out", type=Path, default=Path(".map-cache/traffic-test"))
    parser.add_argument("--cases", nargs="+", choices=CASES)
    parser.add_argument("--seconds", type=int, default=120)
    parser.add_argument("--drive", action="store_true")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True,
                                    channel=None if args.executable_path else args.channel,
                                    executable_path=args.executable_path,
                                    args=["--enable-unsafe-swiftshader"])
        for city in args.cases or CASES:
            page = browser.new_page(viewport=dict(width=1360, height=800))
            page.set_default_timeout(args.timeout_ms)
            try:
                check(page, city, args)
            except Exception as error:
                failure = {"case": city, "error": str(error), "traceback": traceback.format_exc()}
                try:
                    failure["runtime"] = page.evaluate("""()=>({
                      state:window.__RALLY?.race.state,
                      building:window.__RALLY?.nations.nz.building,
                      jobs:window.__RALLY?.stream.jobs.length,
                      population:typeof game==='undefined'?null:game.traffic?.population.length,
                      tripCapacity:typeof game==='undefined'?null:game.traffic?.tripCapacity(),
                      visibleCars:typeof game==='undefined'?null:game.traffic?.cars.length,
                      trafficMode:typeof settings==='undefined'?null:settings.traffic,
                      boot:document.querySelector('#boot')?.textContent
                    })""")
                except Exception as diagnostic_error:
                    failure["diagnosticError"] = str(diagnostic_error)
                failures.append(failure)
                (args.out/f"{city}-failure.json").write_text(json.dumps(failure, indent=2))
                print("failed", city, failure, flush=True)
            finally:
                page.close()
        browser.close()
    if failures:
        raise SystemExit(f"{len(failures)} traffic browser case(s) failed")
