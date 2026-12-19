import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {planTrip,trafficPose,trafficSameLevel} from '../src/js/world/road-network/traffic-route.mjs';
import {journeyFor} from '../src/js/world/road-network/traffic-trips.mjs';

function fleet(ready,rows,options={}){
  const track=roadFixture({way:700,x:20000,n:2,more:rows.map(([x,z],i)=>[i+1,x,z,120])});
  const flow=createTraffic({role:'host',round:1,track,lanePath,nearby,ready,random:()=>.3,...options});
  for(const [id,[x,z,dir=1]] of rows.entries()){
    const road=track.roads[id+1];
    const trip=planTrip(track,dir>0?road._start:road._end,dir,()=>.3);
    let d=0;
    trip.edges.forEach((e,i)=>{e.index=i;e.meter=d;d+=e.length});
    flow.population.push({id,tripId:'1/'+id,trip,index:0,offset:0,updated:0,x,y:0,z:z+(dir>0?0:1190),pace:.94,
      mileage:0,preference:0,halfLength:2.16,halfWidth:.9,still:0,speed:5});
  }
  return flow;
}
test('B: twenty blocked trips get stable staggered retries and no more than two ordinary promotions per step',()=>{
  const rows=Array.from({length:20},(_,i)=>[i*18-170,-195]);
  let ready=false,checks=0;
  const flow=fleet(()=>{checks++;return ready},rows),p=player(1,0,0);
  flow.tick(.05,0,p,'busy');
  const retry=flow.population.map(c=>c.retryAt);
  assert.ok(retry.every(t=>t>=.35&&t<=.95));
  assert.ok(new Set(retry).size>=10);
  assert.equal(checks,20);
  for(let i=0;i<5;i++)flow.tick(.05,.05*(i+1),p,'busy');
  assert.equal(checks,20);
  assert.deepEqual(flow.population.map(c=>c.retryAt),retry);
  const replay=fleet(()=>false,rows);
  replay.tick(.05,0,p,'busy');
  assert.deepEqual(replay.population.map(c=>c.retryAt),retry);
  ready=true;
  let previous=0;
  for(let i=0;i<40;i++){
    flow.tick(.05,.3+i*.05,p,'busy');
    assert.ok(flow.cars.length-previous<=2);
    previous=flow.cars.length;
  }
  assert.equal(previous,20);
});

test('C: a second driver teleporting over 80 m never authorizes a new car 50 m in front of the first',()=>{
  const flow=fleet(()=>true,[[0,-175],[12,50],[30,-190]]);
  const a=player(1,0,0),b=player(2,4000,0);
  flow.tick(.05,0,[a,b],'normal');
  const first=flow.cars.find(c=>c.id===0);
  assert.ok(first);
  const at=first.at;
  assert.ok(!flow.cars.some(c=>c.id===1));
  b.position.x+=99;
  flow.tick(.05,.05,[b,a],'normal');
  assert.deepEqual(flow.movedSeats,[2]);
  assert.ok(!flow.cars.some(c=>c.id===1));
  assert.equal(flow.cars.find(c=>c.id===0),first);
  assert.ok(first.at>at);
  flow.tick(.05,.1,[a],'normal');
  assert.deepEqual(flow.movedSeats,[]);
  assert.ok(!flow.cars.some(c=>c.id===1));
});

test('a vehicle leaving the detailed window drops turn reservations on the old path',()=>{
  for(const change of ['distance','window']){
    const flow=fleet(()=>true,[[0,-175]]);
    flow.tick(.05,0,player(1,0,0),'normal');
    const c=flow.cars[0];
    assert.ok(c.path);
    const id=c.tripId;
    c.journey=journeyFor(flow.track,c.trip);
    c.linkWait={path:c.path,at:c.at+5};
    c.tailPass={path:c.path,waiting:{id:2}};
    c.turnSpace={path:c.path,car:{id:3}};
    c.nodeSpace={path:c.path,car:{id:4}};
    c.mergePass=true;
    if(change==='distance')flow.tick(.05,.05,player(1,0,4000),'normal');
    else flow.rebind(roadFixture({way:2,x:12000}));
    assert.equal(c.tripId,id);
    assert.ok(!c.linkWait&&!c.tailPass&&!c.mergePass&&!c.turnSpace&&!c.nodeSpace,change+' retained the previous lane or driver');
  }
});

test('A: an observer facing an arrival blocks sudden promotion even when the host looks away',()=>{
  const flow=fleet(()=>true,[[0,159],[0,324],[20,-160]]);
  const host=player(1,0,0,0,Math.PI),guest=player(2,1,0,12,0);
  flow.tick(.05,0,[host,guest],'normal');
  assert.ok(!flow.cars.some(c=>c.id===0));
  assert.ok(!flow.cars.some(c=>c.id===2));
  const distant=flow.cars.find(c=>c.id===1);
  assert.ok(distant,'a long straight is populated from outside the visible corridor');
  guest.position.z=225;
  flow.tick(.05,.05,[host,guest],'normal');
  assert.equal(flow.cars.find(c=>c.id===1),distant);
  assert.ok(distant.z>324);
});

test('A: approaching a tunnel exit at speed needs reliable cover plus safe time to meet',()=>{
  const pair=[player(1,0,0,48),player(2,0,490,48,Math.PI)];
  for(const cover of [undefined,()=>undefined,()=>false,()=>true]){
    const flow=fleet(()=>true,[[0,235],[20,-190]],{occluded:cover});
    flow.tick(.05,0,pair,'normal');
    assert.ok(!flow.cars.some(c=>c.id===0),'do not pop in just before a high speed encounter');
    assert.ok(flow.cars.some(c=>c.id===1));
  }
  const flow=fleet(()=>true,[[0,165],[0,346]],{occluded:()=>true});
  flow.tick(.05,0,[player(1,0,0,5)],'normal');
  assert.equal(flow.cars.length,2);
});

// Aurora Terrace, seed 1174824705. At tick 12180 the two centres were
// 10.56 m apart and 2.32 m apart vertically, on the same downhill lane.
test('a coarse trip cannot become a detailed car inside a trailer on a grade',()=>{
  for(const grade of [-.22,.22])for(const bridge of [false,true])for(const reversed of [false,true]){
    const rows=[[0,-180],[0,-190.56]];
    if(reversed)rows.reverse();
    const flow=fleet(()=>true,rows);
    const truck=flow.population[reversed?1:0];
    Object.assign(truck,{type:'fv2653',halfLength:3.415,rearLength:13.94,halfWidth:1.245});
    for(const s of flow.track.samples){
      const above=s.road!==truck.id+1&&bridge;
      s.p.y=(s.p.z+180)*grade+(above?6:0);
    }
    flow.tick(1/60,0,player(1,0,0),'normal');
    assert.equal(flow.cars.length,bridge?2:1,JSON.stringify({grade,bridge,reversed}));
    if(!bridge)assert.ok(flow.population.find(c=>!c.path)?.retryAt>0);
  }
});

test('two semitrailers on either side of a crest or dip share a deck in either update order',()=>{
  for(const sign of [-1,1]){
    const points=Array.from({length:41},(_,i)=>({x:0,z:i,at:i,y:sign*.25*Math.abs(i-17),edge:{limit:50}}));
    function rig(at,level=0){
      const c={type:'fv2653',at,path:{points},ptr:0,rearLength:13.94,speed:0};
      trafficPose(c);
      c.y+=level;
      if(level)c.path={points:points.map(p=>({...p,y:p.y+level}))};
      return c;
    }
    const front=rig(18),rear=rig(5),bridge=rig(5,6*sign);
    for(const [a,b] of [[rear,front],[front,rear]])assert.ok(trafficSameLevel(a,b,1.65));
    for(const [a,b] of [[bridge,front],[front,bridge]])assert.equal(trafficSameLevel(a,b,1.65),false);
  }
});
