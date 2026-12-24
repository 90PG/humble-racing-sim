import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {lanePath} from './fixtures/traffic-world.mjs';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';
import {nzTrafficIndex} from '../src/js/world/streaming/nz-streets.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {saveOvertake,restoreOvertake} from '../src/js/world/road-network/traffic-overtake.mjs';
import {laneGeometry,trafficPose,trafficRoute} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

// Plan view of Melling Link / Rutherford Street from the bundled NZ map
// and nz-streets. Coordinates are [x,z,shared node]. Queues are simulated.
function mellingLink(){
  const {roads,traffic}=JSON.parse(readFileSync(new URL('./fixtures/melling-link.json',import.meta.url)));
  const samples=[],nodes=new Map(),junctionBySample=new Map();
  for(const [road,r] of roads.entries()){
    r._start=samples.length;
    for(const [i,[x,z,node]] of r.points.entries()){
      const a=r.points[Math.max(0,i-1)],b=r.points[Math.min(i+1,r.points.length-1)];
      const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(node){
        if(!nodes.has(node))nodes.set(node,[]);
        nodes.get(node).push(samples.length);
      }
      samples.push({road,p:{x,y:0,z},t:{x:(b[0]-a[0])/d,z:(b[1]-a[1])/d},w:r.w,lanes:r.lanes,roundabout:r.roundabout});
    }
    r._end=samples.length-1;
  }
  for(const group of nodes.values())if(group.length>1)for(const i of group)junctionBySample.set(i,group);
  return {roads,samples,junctionBySample,cityId:'nz',nation:'nz',streets:{traffic:nzTrafficIndex(traffic)}};
}
const track=mellingLink();
const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function pathFor(way,seed){
  return trafficRoute(track,track.roads.find(r=>r.id===way)._start,1,lanePath,random(seed));
}
function car([id,way,seed,at,halfLength,halfWidth,speed=0]){
  const c={id,path:pathFor(way,seed),at,ptr:0,speed,pace:.98,still:0,halfLength,halfWidth};
  trafficPose(c);
  return c;
}

// Start from the two blocked poses, without any prior agreement or waiting
// time. Fields are ID, entry road, route seed, station and body half sizes.
const pairs=[
  [[3,145078316,1554249651,105.740181,2.241554,.878834],[8,478218327,4062028442,47.931399,1.982244,.870656]],
  [[10,145858529,2383685223,22.166503,2.133777,.949514],[12,478218319,2856958111,59.099836,2.383968,.988206]],
  [[10,145858529,728739942,24.219875,2.442395,.912233],[12,478218319,2856958111,54.885421,2.376392,.999829]],
  [[7,478218327,4062028442,53.247770,2.190769,.861194],[9,145858529,2017082072,65.284494,2.090660,.916620]],
  [[6,478218327,2129638563,29.760814,2.393133,.835003],[8,145858529,2017082072,44.619046,2.328130,.829041]]
];

test('Melling entries and converging exits clear in either update order without passing inside the ring',()=>{
  for(const pair of pairs)for(const reverse of [false,true]){
    const cars=pair.map(car),order=reverse?cars.slice().reverse():cars;
    const crossings=new Set(),retreat=[0,0];
    for(let i=0;i<35*60;i++){
      const at=cars.map(c=>c.at);
      advanceTraffic(order,[],track,i/60,1/60,e=>{
        const key=e.id+'/'+e.node;
        assert.ok(!crossings.has(key),'duplicate crossing '+key);
        crossings.add(key);
      });
      assert.ok(!footprintContact(...cars,.035));
      for(const [j,c] of cars.entries()){
        assert.ok(!c.overtake);
        retreat[j]+=Math.max(0,at[j]-c.at);
        if(i<299)assert.equal(retreat[j],0);
      }
      if(cars.every((c,j)=>c.at>pair[j][3]+12))break;
    }
    assert.ok(cars.every((c,j)=>c.at>pair[j][3]+12),'stalled on '+pair[0][2]);
    assert.ok(retreat[0]+retreat[1]<=1.0001&&Math.min(...retreat)===0);
  }
});

test('Melling will not reverse into a player or across a mandatory stop',()=>{
  for(const obstruction of ['player','stop']){
    const cars=pairs[1].map(car),[entry]=cars;
    const players=[];
    if(obstruction==='stop')entry.path.signs.push({at:entry.at-.15,h:{stop:1}});
    else{
      const rear={...entry,id:-1,seat:1,at:entry.at-entry.halfLength*2-.12};
      trafficPose(rear);
      delete rear.path;
      assert.ok(!footprintContact(rear,entry,.035));
      players.push(rear);
    }
    for(let i=0;i<350;i++){
      advanceTraffic(cars,players,track,i*.05,.05);
      if(players.length)assert.ok(!footprintContact(players[0],entry,.035));
      assert.ok(entry.at>=pairs[1][0][3]);
    }
  }
});

// Browser capture at -41.205474,174.908423. Only the first 40 m beyond
// the stopped BMW are needed. A stationary player's residual speed is
// nonzero, and its rear corner intrudes into the normal turning arc.
const exitScene=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/melling-parked-exit.json.gz',import.meta.url))));
test('a parked car beside the Melling exit permits a small correction within the intended lane',()=>{
  const {cars,players,track}=restoreTrafficScene(exitScene);
  const [c]=cars,start=c.at,events=[];
  c.still=c.waited=c.blockedFor=c.retryPassAt=0;
  let adjusted=false;
  for(let i=0;i<1200;i++){
    advanceTraffic(cars,players,track,i/60,1/60,e=>events.push(e.node));
    if(i<299)assert.ok(!c.overtake);
    if(c.overtake){
      adjusted=true;
      assert.ok(c.overtake.exit&&Math.abs(c.overtake.shift)<=.5);
      const copy=restoreOvertake(c,c.edge,saveOvertake(c));
      assert.ok(copy&&Math.abs(copy.start-start)<1e-6);
    }
    assert.ok(!footprintContact(c,players[0],.1));
    if(c.at-start>17)break;
  }
  assert.ok(adjusted&&!c.overtake&&c.at-start>17);
  assert.equal(c.edge.road.id,145078319);
  assert.equal(c.edge.lane,1);
  assert.deepEqual(events,[198840]);
});

test('the small exit correction never borrows an occupied lane or bypasses controls',()=>{
  for(const mode of ['both lanes','closure','signal','same lane','turning','narrow']){
    const {cars,players,track}=restoreTrafficScene(exitScene);
    const [c]=cars,[p]=players,e=c.path.edges[16];
    if(mode==='both lanes')players.push({...p,id:-2,seat:1,x:p.x-2.8*p.fz,z:p.z+2.8*p.fx});
    if(mode==='closure')track.reports.segments.set(e.from,{closed:true});
    if(mode==='signal')track.signalStops.set(e.road.id,[
      {sx:e.origin.x,sz:e.origin.z,fx:e.fx,fz:e.fz,phase:1,controller:0,axes:3}]);
    if(mode==='same lane'){p.x-=3.4*p.fz;p.z+=3.4*p.fx}
    if(mode==='turning')p.turning=true;
    if(mode==='narrow')e.road.w=4.5;
    for(let i=0;i<260;i++){
      advanceTraffic(cars,players,track,i*.05,.05);
      assert.ok(!c.overtake&&c.edge.road.roundabout,mode);
      for(const b of players)assert.ok(!footprintContact(c,b,.035),mode);
    }
  }
});

const approach=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/melling-parked-entry.json.gz',import.meta.url))));
test('Rutherford checks the parked exit before entering the ring and still obeys the approach signal',()=>{
  for(const signal of [true,false]){
    const {cars,players,track}=restoreTrafficScene(approach),[c]=cars;
    const start=c.at,events=[];
    const e=c.path.edges[c.edge.index+2];
    if(signal)track.signalStops.set(e.road.id,[{sx:e.origin.x,sz:e.origin.z,fx:e.fx,fz:e.fz,phase:2,controller:0,axes:3}]);
    let planned=false;
    for(let i=0;i<580;i++){
      advanceTraffic(cars,players,track,i*.05,.05,e=>events.push(e.node));
      if(c.overtake&&c.at<c.overtake.start){
        planned=true;
        assert.ok(restoreOvertake(c,c.edge,saveOvertake(c))?.exit);
      }
      assert.ok(!footprintContact(c,players[0],.1));
      if(c.at-start>34)break;
    }
    if(signal){
      assert.ok(c.at-start<1);
      assert.deepEqual(events,[]);
    }else{
      assert.ok(planned&&!c.overtake&&c.at-start>34);
      assert.deepEqual(events,[199118,198840]);
    }
  }
});

test('a driver assigned to the parked player’s lane passes on the right and merges back ahead',()=>{
  const {cars,players,track}=restoreTrafficScene(approach),[c]=cars,[p]=players;
  // Rebuild the recorded approach with a left turn at the next junction.
  // That assigns the same outbound lane as the parked player.
  const {edges,nodes}=c.path;
  Object.assign(track,{samples:[],roads:[],cityId:'nz',streets:{traffic:{stops:new Map()}}});
  for(const e of edges){
    if(!track.roads.includes(e.road))track.roads.push(e.road);
    const sample={road:track.roads.indexOf(e.road),lanes:e.road.lanes,w:e.road.w,p:e.origin};
    track.samples[e.from]=sample;
    track.samples[e.to]={...sample,p:{x:e.origin.x+e.fx*e.length,y:e.origin.y,z:e.origin.z+e.fz*e.length}};
    if(e.road.id===145078319)e.lane=0;
    e.node=nodes.find(n=>n.edge===e);
  }
  c.path=laneGeometry(track,edges,lanePath,()=>0);
  c.at=c.path.nodes[0].at-8.52;
  c.still=c.waited=c.blockedFor=c.retryPassAt=0;
  trafficPose(c);
  const along=()=>(c.x-p.x)*p.fx+(c.z-p.z)*p.fz;
  const lateral=()=>(c.x-p.x)*p.fz-(c.z-p.z)*p.fx;
  let alongside=false,commitAt=null;
  for(let i=0;i<650;i++){
    advanceTraffic(cars,players,track,i*.05,.05);
    if(commitAt==null){
      if(c.overtake){commitAt=i;assert.equal(c.overtake.shift,-3.4)}
      else if(i<90)assert.ok(!c.overtake);
    }
    if(Math.abs(along())<.12&&lateral() < -2.5)alongside=true;
    assert.ok(!footprintContact(c,p,.1));
    if(along()>18&&!c.overtake)break;
  }
  const originalLane={...c,overtake:null};
  trafficPose(originalLane);
  assert.ok(alongside&&along()>18);
  assert.ok(Math.hypot(originalLane.x-c.x,originalLane.z-c.z)<.01);
  assert.equal(c.edge.lane,0);
  assert.equal(c.overtake,null);
});

// One seed per distinct route through each of the four approaches.
// MELLING_CASES=400 node --test tests/traffic-melling.test.mjs
test('simultaneous Melling queues avoid contacts and minute-long standstills',t=>{
  const variants=[
    [145078316,[3266258300,2095670031,1554249651,1995842711,3325303506]],
    [478218327,[1784637224,4062028442,935563569,3494208110,1363678969,2129638563,1565827964]],
    [145858529,[589969940,728739942,2017082072,2383685223]],
    [478218319,[3576154688,2856958111,919578414,353682613,3307902202]]
  ].map(([way,seeds])=>seeds.map(seed=>({way,seed,entry:pathFor(way,seed).nodes.find(n=>n.entering).at})));
  const rand=random(154895169),cases=Number(process.env.MELLING_CASES||12);
  assert.ok(Number.isSafeInteger(cases)&&cases>0);
  let total=0,longest=0;
  for(let i=0;i<cases;i++){
    let cars=[];
    for(const arm of variants)for(let k=0;k<5;k++){
      const {way,seed,entry}=arm[Math.floor(rand()*arm.length)];
      const at=entry-(k*7.6+rand()*8+(i%2?6:0));
      if(at<0)continue;
      const speed=rand()*8;
      const c=car([cars.length+1,way,seed,at,1.9+rand()*.6,.82+rand()*.19,speed]);
      if(!cars.some(b=>footprintContact(c,b,.35)))cars.push(c);
    }
    total+=cars.length;
    for(let j=0;j<1900&&cars.length;j++){
      advanceTraffic(cars,[],track,j*.05,.05);
      cars=cars.filter(c=>c.path.length-c.at>3.01);
      for(const c of cars){
        assert.ok(!cars.some(b=>b.id<c.id&&footprintContact(c,b)),'contact in case '+i);
        if(c.reason!=='end')longest=Math.max(longest,c.still);
        assert.ok(longest<60,'stalled in case '+i+' at way '+c.edge.road.id);
      }
    }
  }
  t.diagnostic(cases+' cases, '+total+' vehicles, longest stop '+longest.toFixed(2)+' s');
});
