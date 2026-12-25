import test from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';

// 窗口重建与行程区边界都不清场：车流对象不换，只换路网采样号或新行程的来源。
// 三条平行的单行大道（9 km）：本地生成的行程跑完全程，地址只在起点与终点。
function avenues(prefix=0){
  return roadFixture({way:1,x:0,z:0,n:901,oneway:true,prefix,
    more:[[2,100,0,901,{oneway:true}],[3,200,0,901,{oneway:true}]]});
}
function addresses(track){
  const rows=[];
  for(const rd of track.roads){
    if(rd.id===888)continue;
    for(let i=0;i<12;i++)rows.push(track.samples[rd._start].p);
    rows.push(track.samples[rd._end].p);
  }
  let at=0;
  const consume=(budget,add)=>{while(budget-->0&&at<rows.length)add(rows[at++])};
  consume.rewind=()=>{at=0};
  return consume;
}
function run(flow,frames,z=0,mode='busy'){
  for(let i=0;i<frames;i++)
    flow.tickPlayers(1/60,100+flow.elapsed,[player(1,0,z)],mode,{hour:8});
}
// 全国路网把样点坐标压成 typed array，行程图（graphForTrips）据此另建精简对象。
// 单机的近邻查询靠 track.spatial 在压缩坐标上索引：精简图必须把它带上，否则
// 窗口重建后玩家身边一有详细车，重绑定每帧抛异常。
function packed(track){
  const n=track.samples.length,positions=new Float64Array(n*4),roadOf=new Uint32Array(n);
  track.samples.forEach((s,i)=>{positions.set([s.p.x,s.p.y,s.p.z,0],i*4);roadOf[i]=s.road});
  Object.assign(track,{positions,roadOf,spatial:{owner:track}});
  return track;
}
const spatialNearby=(x,z,r,out,t)=>{
  if(!t.spatial||t.spatial.owner.samplesNear!==t.samplesNear)throw Error('journey graph lost the spatial index');
  return t.samplesNear(x,z,r,out);
};
const row={id:4,tripId:52,rid:16,type:'fit08',x:0,z:302,way:1,layer:0,yaw:0,speed:5};

test('a local flow keeps every car through a window rebuild',()=>{
  const track=packed(avenues());
  const flow=createTraffic({track,lanePath,nearby:spatialNearby,random:()=>.99999,ready:()=>true,massOf:()=>1200,
    addresses:addresses(track)});
  run(flow,150);
  assert.ok(flow.cars.length>0&&flow.population.length>flow.cars.length);
  assert.ok(flow.population.every(c=>c.journey?.length>0),'every trip saves its centreline');
  const before=flow.cars.map(c=>[c,c.x,c.z,c.at,c.mileage]);
  const total=flow.population.length,capacity=flow.tripCapacity();
  const next=packed(avenues(40));
  assert.equal(flow.rebind(next),true);
  assert.equal(flow.track,next);
  assert.equal(flow.population.length,total,'no car is dropped at the rebuild');
  run(flow,6);
  assert.equal(flow.tripCapacity(),capacity,'the address pass restarts for the new window');
  for(const [c,x,z,at] of before){
    assert.ok(flow.cars.includes(c),'a detailed car stays under the player');
    assert.ok(Math.hypot(c.x-x,c.z-z)<4,'it continues from its own pose');
    assert.ok(c.at>0&&c.path.edges[0].from>=40,'rebound on the new sample numbers');
  }
  run(flow,120);
  assert.ok(flow.cars.length>0&&flow.population.length>0);
});

test('leaving the trip region keeps the cars and hands new journeys to the local generator',()=>{
  const track=avenues();
  const flow=createTraffic({role:'solo',resident:true,track,lanePath,nearby,random:()=>.5,
    ready:()=>true,massOf:()=>1250,addresses:addresses(track)});
  // 观察者站在居民车行程（302 m 起、长 1200 m）中段：既看得见它上车，
  // 也看得见它开到行程终点——视野外的车到站按设计移除，这里要测的是续程。
  flow.receiveResidents([{...row,id:3,tripId:1}],.1);
  run(flow,120,600);
  const car=flow.population.find(c=>c.residentId===3);
  assert.ok(flow.cars.includes(car));
  assert.equal(flow.population.some(c=>c.residentId==null),false,'no local trips inside the region');
  const pose={x:car.x,z:car.z};
  assert.equal(flow.switchRegion(track,false),true);
  run(flow,60,600);
  assert.ok(flow.cars.includes(car),'the resident keeps its lane');
  assert.ok(Math.hypot(car.x-pose.x,car.z-pose.z)<30,'and its place on the road');
  const local=flow.population.filter(c=>c.residentId==null);
  assert.ok(local.length>0,'the local generator takes over');
  assert.ok(local.every(c=>c.id<0x40000000&&c.profileId!=null&&c.tripId==='0/'+c.id));
  // 区域外没有基线续程：居民车到行程终点照常续一段本地行程，不是停死或消失。
  car.at=car.path.length-.2;car.speed=8;trafficPose(car);
  run(flow,30,600);
  assert.ok(flow.population.includes(car)&&car.mileage<400,'continued onto a new local trip');
  assert.equal(flow.receiveResidents([{...row,id:8,tripId:1}],flow.elapsed),undefined);
  run(flow,30,600);
  assert.equal(flow.population.some(c=>c.residentId===8),false,'no resident admitted outside');
  assert.equal(flow.switchRegion(avenues(40),true),true);
  flow.receiveResidents([{...row,id:8,tripId:1}],flow.elapsed);
  run(flow,120,600);
  assert.ok(flow.population.includes(car));
  assert.ok(flow.population.some(c=>c.residentId===8),'the feed is accepted again');
  assert.ok(local.some(c=>flow.population.includes(c)),'local cars stay after re-entering');
});

test('entering the trip region adopts the shared rulebook without clearing local cars',()=>{
  const track=avenues();
  const flow=createTraffic({track,lanePath,nearby,random:()=>.99999,ready:()=>true,massOf:()=>1200,
    addresses:addresses(track)});
  run(flow,150);
  const before=flow.population.map(c=>[c,c.x,c.z]);
  assert.ok(flow.cars.length>0&&before.length>flow.cars.length);
  assert.equal(flow.switchRegion(track,true),true);
  assert.equal(flow.profiles.active,before.length,'existing trips are registered');
  assert.ok(before.every(([c])=>c.profileId!=null&&c.plate&&c.journey));
  assert.equal(flow.fallbackToAddresses(),true,'a failed feed may still fall back');
  assert.equal(flow.switchRegion(track,true),true);
  run(flow,1);
  for(const [c,x,z] of before)if(flow.cars.includes(c))assert.ok(Math.hypot(c.x-x,c.z-z)<4,c.tripId);
  run(flow,60);
  flow.receiveResidents([{...row,id:9,tripId:1}],flow.elapsed);
  run(flow,120);
  assert.ok(flow.population.some(c=>c.residentId===9));
  assert.ok(before.some(([c])=>flow.population.includes(c)),'local cars stay');
  assert.equal(flow.fallbackToAddresses(),false,'never replace a running resident world');
});

test('rooms never switch source and a replica has no such path',()=>{
  const track=avenues();
  const flow=createTraffic({role:'host',resident:true,track,lanePath,nearby,random:()=>.5,
    ready:()=>true,massOf:()=>1250});
  assert.equal(flow.switchRegion(track,false),false);
  assert.equal(flow.switchRegion(track,'true'),false);
  const local=createTraffic({track,lanePath,nearby,random:()=>.5,ready:()=>true});
  assert.equal(local.switchRegion(track,false),true);
  assert.equal(local.switchRegion(track,true),true);
});
