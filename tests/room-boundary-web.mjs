import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive} from './fixtures/road-room.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';
import assert from 'node:assert/strict';

await roomPages(async({open})=>{
  const [a,b]=await Promise.all(['A','I'].map(id=>openDriver(open,id,{car:'c6z06'})));
  await roadStart([a,b],['A','I'],{traffic:'off'});
  const start=await a.evaluate(({way,turnaround})=>{
    const w=game.roadWorld,p=w.players[1],tr=p.track;
    const road=tr.roads.find(r=>r.id===way),points=[];
    for(let i=road._start;i<=road._end;i++){
      const s=tr.samples[i],d=Math.hypot(s.p.x-turnaround.x,s.p.z-turnaround.z);
      if(s.p.x<turnaround.x)points.push({i,d});
    }
    const {i}=points.sort((a,b)=>Math.abs(a.d-65)-Math.abs(b.d-65))[0],s=tr.samples[i];
    roadLand(p,{index:i,point:s.p.clone().addScaledVector(s.r,-roamLaneOffset(s,road)),yaw:Math.atan2(-s.t.x,-s.t.z),way});
    const plan=p.boundary.inspect(p.car,{ready:()=>true,free:()=>true});
    return {way,warning:plan.warning?.way,turn:plan.turnaround?.way,revision:p.revision,exit:plan.exitDistance};
  },WELLINGTON_ROOM.boundary);
  console.log('SH1',start);
  report('plan',start);
  assert.equal(start.turn,83013831);
  const samples=[];
  for(let i=0;i<180;i++){
    await b.evaluate(drive,{steps:4,input:{throttle:.75,throttleTarget:.75}});
    if(!i)await a.waitForFunction(()=>net.ctlIn.get(2)?.thr>.7);
    const data=await a.evaluate((revision)=>{
      const w=game.roadWorld,p=w.players[1],c=p.car;
      Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
      for(let i=0;i<10&&revision===p.revision;i++)runRoadStep(1/60);
      const {x,y,z}=c.position;
      return {tick:w.clock.tick,revision:p.revision,localRevision:w.me.revision,speed:c.speed,
        x,y,z,exit:c.roadBoundary?.exitDistance,state:c.roadBoundary?.state,way:p.track.roads[p.track.roadOf[p.index]].id};
    },start.revision);
    samples.push(data);
    if(data.revision!==start.revision)break;
  }
  const end=samples.at(-1);
  await a.evaluate(()=>sendRoadDrivers(game.roadWorld));
  await b.waitForFunction(r=>game.roadWorld.me.revision===r,end.revision);
  const received=await b.evaluate(drive,{steps:1});
  report('crossing',{start,end,samples,received});
  console.log('SH1 return',end);
  assert.equal(end.way,83013831);
  assert.equal(end.revision,start.revision+1);
  assert.equal(end.localRevision,1);
  assert.ok(samples.some(p=>p.state==='brake'));
  assert.ok(Math.min(...samples.map(p=>p.exit??Infinity))>0);
  assert.ok(Math.max(...samples.map(p=>p.speed))>4);
  const replica=received.players[1];
  assert.ok(Math.hypot(replica.x-end.x,replica.z-end.z)<.5);
},{road:true});
