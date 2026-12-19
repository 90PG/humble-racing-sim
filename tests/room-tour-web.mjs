import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive} from './fixtures/road-room.mjs';
import {point} from './fixtures/road-page.mjs';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';

const [from,to]=process.env.LEG||'FG';
const driver=Number(process.env.DRIVER||0),lengthLimit=Number(process.env.LIMIT||5400);
const traffic=process.env.TRAFFIC||'normal';
await roomPages(async({open})=>{
  const ids=driver?['A',from]:[from,'A'];
  const pages=await Promise.all(ids.map(id=>openDriver(open,id,{car:'c6z06'})));
  const [h,b]=pages,d=pages[driver];
  for(const page of pages){
    page.on('pageerror',e=>console.log('Page error',String(e)));
    page.on('console',e=>{if(e.type()==='warning'&&!/WebGL|GPU|deprecated|sigmaRadians/.test(e.text()))console.log('Warning',e.text().slice(0,140))});
  }
  await Promise.race([roadStart(pages,ids,{traffic,time:'day'}),...pages.map(p=>
    p.waitForFunction(()=>!!net.err,null,{timeout:180000}).then(async()=>{throw Error(await p.evaluate(()=>net.err))}))]);
  await b.waitForFunction(()=>game.roadWorld.lastTick>=0);
  const goal=point(to).observedRuntimeRoad.position;
  await Promise.all(pages.map(page=>page.evaluate(()=>{
    // The test clock drives the same simulation separately from rendering.
    game.post.render=()=>{};
  })));
  const route=await d.evaluate(async q=>{
    const w=game.roadWorld;
    await navSetTarget(q.x,q.z,'Road test',false,-1,q.y,-1,'wellington');
    if(!nav.active)throw Error('No legal route to target');
    const c=game.car;
    demo.on=true;
    const road=i=>game.track.roads[game.track.samples[i].road];
    const roads=new Map();
    for(const i of nav.route){const r=road(i);roads.set(r.id,r.label)}
    const path=nav.mapPoints.map(p=>[p.x,p.z]);
    const outside=path.filter(([x,z])=>RallyRuntime.roadRegionStatus(w.outline,{x,z},{ready:true,layer:0})==='outside');
    return {total:nav.total,local:nav.cum.at(-1),from:road(c.trackIndex).label,roads:[...roads],outside:outside.length,
      path:path.filter((p,i)=>!(i%5)),goal:q,continued:!!nav.continuation};
  },goal);
  report('route',route);
  console.log('Route',from,to,route.total,route.local,route.from,route.outside);
  assert.equal(route.outside,0);
  assert.ok(route.total>(from==='J'?250:5000));
  if(from==='E'&&to==='H')assert.ok(route.total<42000,'use the legal northbound trunk link');
  if(process.env.PLAN)return;
  const sample=async({n,index,goal})=>{
    const w=game.roadWorld,p=w.players[index],s=game.input.state;
    if(!demo.on)Object.assign(s,{throttle:0,brake:1,handbrake:true,steer:0});
    let minY=Infinity,maxY=-Infinity,air=0,off=0,peak=0,stepCost=0,wait=0;
    for(let i=0;i<n;i++){
      const before=performance.now();
      runRoadStep(1/60);
      stepCost+=performance.now()-before;
      if(w.host){
        const tr=p.track,c=p.car,{x,y,z}=c.position;
        const dy=y-tr.contactHeight(x,z,p.index,c.refY);
        minY=Math.min(minY,dy);maxY=Math.max(maxY,dy);
        if(Math.abs(dy)>1.5)air++;
        if(c.offroad)off++;
        if(c.roadBoundary?.state==='waiting'||p.waiting)wait++;
        peak=Math.max(peak,c.impactSpeed||0);
      }
    }
    if(w.host&&w.windows.stats().pending)await updateRoadWindows(w);
    const c=p.car,{x,y,z}=c.position;
    const r=p.track?.roads[p.track.samples[p.index].road];
    return {tick:w.clock.tick,x,y,z,speed:c.speed,road:r?.label,way:r?.id,layer:r?.structure,
      window:p.track?.physicsWindow?.id,windows:w.windows.stats().count,trip:game.race.trip,
      remain:Math.hypot(x-goal.x,z-goal.z),active:nav.active,progress:nav.pilot?.at,goalSpeed:nav.pilot?.speedGoal,
      leader:nav.pilot?.blocker?.id,stop:nav.pilot?.stopTime,gap:nav.pilot?.gap,
      length:nav.cum?.at(-1),pointer:nav.ptr,continuation:nav.continuation?.distance,
      steeringError:nav.pilot?.crossTrack,goalHeading:nav.pilot?.heading,
      revision:p.revision,boundary:c.roadBoundary?.state,minY,maxY,air,off,peak,stepCost,wait,env:w.clock.environmentVersion,
      cars:game.traffic.cars.length,pop:game.traffic.population.length,stalled:w.stalled,seq:p.seq,
      ids:game.traffic.cars.map(v=>v.tripId),events:w.events.filter(e=>e.type==='collision').map(e=>e.eventId),
      netError:net.err,layout:game.track.nation,throttle:s.throttle,steer:s.steer,brake:s.brake};
  };
  const samples=[],seen=new Set();
  let last,stationary=0,noFlow=0;
  for(let i=0;i<lengthLimit;i++){
    const started=Date.now();
    const n=driver?6:60;
    if(driver){
      let summary;
      for(let k=0;k<10;k++){
        const [remote,authority]=await Promise.all([b.evaluate(sample,{n,index:1,goal}),h.evaluate(sample,{n,index:1,goal})]);
        if(summary){
          for(const key of ['air','off','wait','stepCost'])authority[key]+=summary[key];
          authority.peak=Math.max(authority.peak,summary.peak);
          authority.minY=Math.min(authority.minY,summary.minY);
          authority.maxY=Math.max(authority.maxY,summary.maxY);
        }
        summary=authority;
        last={...authority,remote:{x:remote.x,y:remote.y,z:remote.z,trip:remote.trip,nav:remote.active,
          ptr:remote.pointer,speed:remote.speed,stalled:remote.stalled,goal:remote.goalSpeed,error:remote.steeringError}};
      }
    }else last=await h.evaluate(sample,{n,index:0,goal});
    const previous=samples.at(-1);
    if(previous){
      assert.ok(last.env>=previous.env);
      assert.ok(last.tick>=previous.tick&&last.tick<=previous.tick+60);
      if(last.tick===previous.tick)assert.ok(last.x===previous.x&&last.z===previous.z);
      if(previous.ids&&last.ids.length&&previous.ids.length)assert.ok(previous.ids.some(id=>last.ids.includes(id)),'traffic continuity');
    }
    if(previous&&Math.hypot(previous.x-last.x,previous.z-last.z)<.45)stationary++;
    else stationary=0;
    if(last.cars)seen.add('traffic');
    if(!last.pop&&seen.has('traffic'))noFlow++;
    if(stationary===10||stationary===45||last.air>0||last.revision!==1){
      const details=await Promise.all(pages.map(p=>p.evaluate(idx=>{
        const w=game.roadWorld,c=w.players[idx].car,{x,z}=c.position;
        const p=w.players[idx],plan=c.roadBoundary,packet=net.ctlIn.get(p.id);
        return {x,z,yaw:c.yaw,gear:c.gear,spin:c.wheelspin,reverse:c.roamAutoReverse,controls:p.controls,
          boundary:plan?.state,limit:plan?.speedLimit,water:p.water,tip:p.tip,waiting:p.waiting,
          incoming:packet&&{...packet,age:performance.now()-packet.at},turn:nav.pilot?.turn,
          recovery:[roamCtl.stuckT,roamCtl.lowT,roamCtl.revT,roamCtl.tries],
          goal:nav.goal,building:NATIONS.nz.building,active:nav.active,total:nav.total,ptr:nav.ptr,
          look:nav.points?.slice(nav.ptr,nav.ptr+6),speed:nav.pilot?.speedGoal,block:nav.pilot?.blocked,
          gap:nav.pilot?.gap,leader:nav.pilot?.blocker?.id,station:nav.pilot?.at,
          nearby:game.traffic.cars.filter(b=>Math.hypot(b.x-x,b.z-z)<100).map(b=>({x:b.x,y:b.y,z:b.z,id:b.id,
            yaw:b.yaw,speed:b.speed,reason:b.reason,leader:b.leaderId,stop:b.still,type:b.type,contact:!!b.body})),
          events:w.events.filter(e=>e.type==='collision').slice(-4)};
      },driver)));
      report('observation-'+i,details);
    }
    if(previous?.window!==last.window||i%30===0||stationary===15){
      console.log('Drive',i,last.tick,last.road,last.window,Math.round(last.speed*3.6),Math.round(last.remain),
        last.cars,last.pop,'reset',last.revision,'Δy',last.minY.toFixed(2),last.maxY.toFixed(2));
      try{report('progress',samples.slice(-60).concat(last))}
      catch(error){if(error.code!=='ENOSPC')throw error}
    }
    assert.equal(new Set(last.ids).size,last.ids.length);
    assert.equal(new Set(last.events).size,last.events.length);
    if(previous&&i%10!==1)delete previous.ids;
    delete last.events;
    samples.push(last);
    if(last.revision!==1||last.netError||last.air>3||stationary>105||last.remain<28)break;
    await delay(Math.max(1,265-(Date.now()-started)));
  }
  report('drive',samples);
  console.log('Last',JSON.stringify(last).slice(0,750));
  assert.equal(noFlow,0);
  assert.equal(last.revision,1);
  assert.ok(last.remain<30);
  if(from==='J')assert.ok(samples.some(p=>p.way===34734541));
  else assert.ok(new Set(samples.map(p=>p.window)).size>3);
  assert.ok(!samples.some(p=>p.air>3||p.netError));
  await b.waitForFunction(t=>game.roadWorld.lastTick>=t-3,last.tick);
  await b.evaluate(drive,{steps:3});
  await h.evaluate(()=>netRoomCommand('roadMeet'));
  await b.evaluate(()=>netRoomCommand('roadMeet'));
  await h.waitForFunction(()=>game.roadWorld.arrivals.size===2);
  await h.evaluate(()=>updateRoadWindows(game.roadWorld));
  const both=await h.evaluate(drive,{steps:6});
  report('returned',both);
  assert.ok(both.players.every(c=>Math.hypot(c.x-165275,c.z+22536)<245));
},{road:true});
