import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

// Captured W20 routes. Bowen has a straight log truck and a turning Swift.
// The Terrace has a straight tractor and a van already leaving its turn.
const scenes=JSON.parse(fs.readFileSync(new URL('./fixtures/shared-node-queues.json',import.meta.url)));
function sharedNodeQueue(name){
 const roads=new Map();
 return structuredClone(scenes[name]).map(c=>{
  const edges=[],points=[];
  for(const [x,y,z,at,id,from,to] of c.points){
   if(!roads.has(id))roads.set(id,{id,rank:3});
   let edge=edges.at(-1);
   if(!edge||edge.from!==from||edge.to!==to){edge={from,to,road:roads.get(id),index:edges.length,dir:Math.sign(to-from),limit:50,lane:0,start:at,end:at};edges.push(edge)}
   edge.end=at;points.push({x,y,z,at,edge,cap:7});
  }
  for(const edge of edges){
    const run=points.filter(p=>p.edge===edge),a=run[0],b=run.at(-1);
    edge.origin={x:a.x,z:a.z};edge.length=Math.hypot(b.x-a.x,b.z-a.z)||1;
    edge.fx=(b.x-a.x)/edge.length;edge.fz=(b.z-a.z)/edge.length;
  }
  const nodes=c.nodes.map(n=>{const edge=edges.find(e=>Math.abs(e.end-n.at)<.02&&e.road.id===n.way)||edges[0];edge.dir=n.dir;edge.lane=n.lane;return {...n,edge,rank:3,point:{x:n.point[0],y:c.points[0][1],z:n.point[1]}}});
  c.path={points,edges,nodes,changes:[],signs:[],length:points.at(-1).at};Object.assign(c,{ptr:0,pace:1,waited:5,controlGap:Infinity});trafficPose(c);return c;
 });
}

function step(pair,tick,track={},players=[]){
  advanceTraffic(pair,players,track,tick/60,1/60);
  assert.ok(!footprintContact(...pair,.035),'body clearance at '+tick);
  for(const car of pair)for(const player of players)assert.ok(!footprintContact(car,player));
}

function active(name,phase){
  const pair=sharedNodeQueue(name),driver=pair[0];
  for(let tick=0;tick<1200;tick++){
    step(pair,tick);
    if(driver.nodeSpace?.phase===phase)return {pair,driver,car:pair[1],tick:tick+1};
  }
  assert.fail('missing '+name+' '+phase);
}

function redAt(car){
  // A local signal line just beyond the nose, red throughout this test.
  const {x,z,fx,fz,at}=car,d=car.halfLength+.65;
  const edge={road:car.edge.road,from:car.edge.from,to:car.edge.to,start:at-1,end:at+10,
    length:11,origin:{x:x-fx,z:z-fz},fx,fz,limit:50};
  const h={controller:0,axes:2,phase:1,fx,fz,sx:x+fx*d,sz:z+fz*d};
  car.path.edges=[edge];
  return {signalStops:new Map([[edge.road.id,[h]]])};
}

for(const name of ['bowen','terrace']){
  test(name+' shared node clears with a verified small manoeuvre in either update order',()=>{
    const results=[];
    for(const reverse of [false,true]){
      const pair=sharedNodeQueue(name),[driver,car]=pair,start=pair.map(c=>c.at),events=[];
      assert.equal(driver.path.nodes.find(n=>n.id===(name==='bowen'?43922:35579)).turn,0);
      assert.ok(car.path.nodes.some(n=>n.turn));
      const order=reverse?[...pair].reverse():pair;
      let backwards=0,previous=car.at;
      for(let tick=0;tick<2400;tick++){
        advanceTraffic(order,[],{},tick/60,1/60,e=>events.push(e.id+'/'+e.node));
        assert.ok(!footprintContact(...pair,.035),'clearance at '+tick);
        backwards+=Math.max(0,previous-car.at);previous=car.at;
        if(pair.every((c,i)=>c.at-start[i]>12))break;
      }
      assert.ok(pair.every((c,i)=>c.at-start[i]>12),JSON.stringify(pair.map(c=>[c.id,c.at,c.reason])));
      assert.equal(events.length,new Set(events).size);
      assert.ok(name==='bowen'?backwards>.9&&backwards<=1.001:backwards===0);
      results.push(pair.map(c=>c.at));
    }
    assert.deepEqual(...results);
  });

  test(name+' legal upstream approaches clear at different positions and speeds',()=>{
    let checked=0;
    const driverOffsets=name==='bowen'?[12,12.5,13]:[14,18,22];
    for(const driverBack of driverOffsets)for(const carBack of [14,18,22])for(const driverSpeed of [0,2,5])for(const carSpeed of [0,2,5])for(const reverse of [false,true]){
      const pair=sharedNodeQueue(name);
      pair.forEach((c,i)=>{
        c.at-=i?carBack:driverBack;c.speed=i?carSpeed:driverSpeed;c.still=c.waited=0;trafficPose(c);
      });
      assert.ok(!footprintContact(...pair,.035));
      for(const c of pair)assert.ok(c.path.nodes.every(n=>Math.abs(n.at-c.at)>n.width+(c.rearLength||c.halfLength)+3));
      const order=reverse?[...pair].reverse():pair;
      const cleared=c=>c.at>40+(c.rearLength||c.halfLength)+3;
      for(let tick=0;tick<3600;tick++){
        step(order,tick);
        if(pair.every(cleared))break;
      }
      assert.ok(pair.every(cleared),JSON.stringify({driverBack,carBack,driverSpeed,carSpeed,reverse,
        rows:pair.map(c=>[c.id,c.at,c.reason,c.leaderId])}));
      checked++;
    }
    assert.equal(checked,162);
  });

  test(name+' clearing obeys a new red light, closure and bus dwell on every step',()=>{
    for(const phase of [name==='bowen'?'reverse':'forward','pass'])for(const control of ['signal','closure','dwell']){
      const {pair,driver,car,tick}=active(name,phase);
      const moving=phase==='pass'?driver:car;
      moving.speed=0;
      let track={};
      if(control==='signal')track=redAt(moving);
      if(control==='closure')track={reports:{segments:new Map([[Math.min(moving.edge.from,moving.edge.to),{closed:true}]])}};
      if(control==='dwell'){moving.haltAt=[moving.at];moving.haltUntil=100}
      const before=moving.at;
      for(let i=0;i<120;i++)step(pair,tick+i,track);
      assert.ok(Math.abs(moving.at-before)<1e-8,phase+' '+control);
    }
  });

  test(name+' clears stale permissions after a changed route, removed partner or impact',()=>{
    for(const change of ['driver-route','car-route','removed','impact']){
      const {pair,driver,car,tick}=active(name,name==='bowen'?'reverse':'forward');
      if(change==='driver-route')driver.path={...driver.path};
      if(change==='car-route')car.path={...car.path};
      if(change==='impact')car.impact={x:0,z:0,vx:0,vz:0};
      if(change==='removed')pair.pop();
      // Prevent a fresh reservation from hiding whether the old one expired.
      driver.nodeCheckAt=100;
      advanceTraffic(pair,[],{},tick/60,1/60);
      assert.equal(driver.nodeSpace,null,change);
    }
  });

  test(name+' rechecks an arriving player before continuing the manoeuvre',()=>{
    const {pair,driver,car,tick}=active(name,name==='bowen'?'reverse':'forward');
    const sign=name==='bowen'?-1:1;
    const player={...car,id:-1,seat:0,at:car.at+sign*(2*car.halfLength+.55),speed:0};
    trafficPose(player);
    assert.ok(!footprintContact(car,player));
    const before=car.at;
    for(let i=0;i<120;i++)step(pair,tick+i,{},[player]);
    assert.equal(car.at,before);
    assert.equal(driver.nodeSpace,null);
  });

  test(name+' keeps the body guard when a waiting driver starts moving',()=>{
    const {pair,driver,car,tick}=active(name,'pass');
    car.speed=1;driver.nodeCheckAt=100;
    step(pair,tick);
    assert.equal(driver.nodeSpace,null);
  });

  test(name+' retains collision protection when a player enters the reserved exit',()=>{
    const {pair,driver,tick}=active(name,'pass');
    const player={...driver,id:-1,seat:0,halfLength:2,halfWidth:.9,trailer:null,type:'zc31s',
      at:driver.at+driver.halfLength+2+.6,speed:0};
    trafficPose(player);
    const before=driver.at;
    for(let i=0;i<240;i++)step(pair,tick+i,{},[player]);
    assert.ok(driver.at-before<.7);
  });
}
