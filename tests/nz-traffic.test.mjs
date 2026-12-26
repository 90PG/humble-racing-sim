import {test} from 'node:test';
import {createRoamNav} from '../src/js/world/road-network/roam-nav.mjs';
import {createRoamDrive} from '../src/js/application/driver/ai-drive.mjs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {CAR_ORDER,resolveSettings} from '../src/js/application/settings.mjs';
import {nzTrafficIndex,nzAttachStops} from '../src/js/world/streaming/nz-streets.mjs';
import {trafficEdge,trafficPose,trafficRoute,planTrip} from '../src/js/world/road-network/traffic-route.mjs';
import {rearObstructed} from '../src/js/application/driver/roam-motion.mjs';
import {pilotPlan,avoidTraffic,startTurn,reverseForRoom} from '../src/js/application/driver/roam-pilot.mjs';
import {advanceTraffic,trafficLeader} from '../src/js/world/road-network/traffic-control.mjs';
import {createTraffic,trafficModel,trafficModelFor,trafficValues,trafficConditions,departureChance,npcSpeedCaps} from '../src/js/world/road-network/traffic.mjs';

test('commute peaks, rain, road density and independent overrides affect departures',()=>{
  const goal=hour=>trafficConditions('auto',{hour}).goal;
  assert.ok(goal(8)>goal(12)&&goal(17)>goal(12)&&goal(12)>goal(3));
  const rainy={hour:8,rain:.5,wet:.8};
  assert.ok(trafficConditions('auto',rainy).goal<goal(8));
  assert.equal(trafficConditions('normal',rainy).goal,4096);
  assert.ok(trafficConditions('normal',rainy).caution>0);
  assert.ok(departureChance({rank:6},14)>departureChance({rank:6},1));
  assert.ok(departureChance({rank:2},3)>departureChance({rank:7},3));
});
import {footprintContact,resolveTrafficContacts} from '../src/js/simulation/collision-system/car-pair.mjs';
import {tailReach,trailers} from '../src/js/simulation/vehicle-dynamics/articulation.mjs';

test('street traffic includes every motor vehicle, excludes bicycles and scales inversely with value',()=>{
  const motors=CAR_ORDER.filter(id=>!['mtb','xtrada7'].includes(id));
  assert.deepEqual(Object.keys(trafficValues).sort(),motors.sort());
  assert.equal(trafficValues.mtb,undefined);
  const counts=new Map(),samples=100000;
  for(let i=0;i<samples;i++){
    const {type,halfLength,halfWidth}=trafficModel((i+.5)/samples);
    assert.ok(halfLength>halfWidth&&halfWidth>0);
    counts.set(type,(counts.get(type)||0)+1);
  }
  const total=Object.values(trafficValues).reduce((sum,v)=>sum+1/v,0);
  for(const id of motors){
    assert.ok(Math.abs(counts.get(id)-samples/trafficValues[id]/total)<1,id);
  }
});

test('context spawn weights keep tractors rural, tankers at dawn and campervans off CBD streets',()=>{
  const pick=(road,streets,hour,samples=6000)=>{
    const counts=new Map();
    for(let i=0;i<samples;i++){
      const {type}=trafficModelFor((i+.5)/samples,road,streets,hour);
      counts.set(type,(counts.get(type)||0)+1);
    }
    return counts;
  };
  const highway={rank:2},rural={rank:7},urban={rank:4};
  // 奶罐车清晨在乡村出没，白天几乎收班。
  const dawn=pick(rural,2,6),day=pick(rural,2,14);
  assert.ok((dawn.get('milktruck')||0)>(day.get('milktruck')||0)*3);
  // 拖拉机只从乡村支路出发；城市与干线起点为零。
  assert.ok((dawn.get('tractor')||0)>0);
  assert.ok(!pick(urban,12,8).has('tractor'));
  assert.ok(!pick(highway,3,8).has('tractor'));
  // 房车偏爱乡村公路，城市 CBD 罕见。
  assert.ok((pick(rural,2,12).get('campervan')||0)>(pick(urban,12,12).get('campervan')||0)*4);
  // 集装箱车集中在城市干道；原木车走乡村。
  assert.ok((pick(urban,12,12).get('containertruck')||0)>(pick(urban,12,12).get('logtruck')||0)*2);
  assert.ok((pick(rural,2,12).get('logtruck')||0)>(pick(rural,2,12).get('containertruck')||0)*2);
  // 巴士在城区比乡村常见。
  assert.ok((pick(urban,12,12).get('bus')||0)>(pick(rural,2,12).get('bus')||0)*2);
});

test('scheduled buses depart on real-corridor timetables and cap their speed',()=>{
  const t=network();
  t.road(1,line(0,0,0,10,560));
  const pairs=[[1,'Karori Road'],[2,'Karori Road'],[550,'Lambton Quay'],[551,'Lambton Quay']];
  let at=0;
  const flow=createTraffic({track:t,lanePath,random:()=>.3,ready:()=>false,
    nearby:(x,z,r,buf)=>pairs.map(p=>p[0]),
    addresses(budget,add){while(budget-->0&&at<pairs.length)add({...t.samples[pairs[at][0]].p,street:pairs[at++][1]})}});
  const player={position:{x:300,y:0,z:2800},yaw:0,speed:0};
  // 05:00 激活时刻表；首班按 span 6:12 发出（Metlink 21 的 Karori 线）。
  flow.tick(.05,0,player,'auto',null,{hour:5});
  assert.ok(flow.population.every(c=>c.type!=='bus'));
  flow.tick(.05,1,player,'auto',null,{hour:6.4});
  const buses=flow.population.filter(c=>c.type==='bus');
  assert.ok(buses.length>=1,'首班应已发出');
  assert.ok(buses.every(c=>c.busLine&&c.cap===npcSpeedCaps.bus/3.6));
  assert.ok(buses.every(c=>c.origin===1||c.origin===2||c.origin===550||c.origin===551));
});

test('a merge without a junction marker reserves the shared outgoing lane',()=>{
  const t=network();
  const main=t.road(1,line(0,0,0,5,80),{rank:2});
  const link=t.road(2,line(13,0,-1,5,14),{rank:5});
  t.join(main+13,link+13);
  const a=vehicle(t,main,1,42,9,1),b=vehicle(t,link,1,40,9,2);
  a.path.nodes.length=b.path.nodes.length=0;
  step(t,[a,b],10);
  assert.equal(b.reason,'yield');
  step(t,[a,b],210);
  assert.ok(a.z>b.z+5&&b.z>70);
});

test('shallow merges hold the ramp until the mainline has space for a second car',()=>{
  const t=network();
  const a=t.road(1,line(0,0,0,5,80),{rank:2});
  const b=t.road(2,line(13,0,-1,5,14),{rank:5});
  t.join(a+13,b+13);
  const main=vehicle(t,a,1,42,9,1),ramp=vehicle(t,b,1,40,9,2);
  step(t,[main,ramp],10);
  assert.ok(ramp.speed<main.speed);
  assert.equal(ramp.reason,'yield');
  step(t,[main,ramp],200);
  assert.ok(main.z>80&&ramp.z>70&&main.z>ramp.z+5);
});

test('a short link keeps a waiting car before both crossings until the exit clears',()=>{
  const t=network();
  t.road(1,line(0,0,0,10,50));
  const c=vehicle(t,0,1,12,5);
  const node=(id,z)=>({id,at:z,point:{x:1.75,y:0,z},width:3.4,turn:0,fx:0,fz:1,rank:4});
  c.path.nodes.push(node(1,40),node(2,46.5));
  step(t,[c],135,{...outside,x:4.75,z:46.5});
  assert.ok(c.z<=33.4&&c.z>31&&c.speed<.1);
  step(t,[c],125);
  assert.ok(c.z>49);
});
const lanePath=createRoamNav({}).roamLanePath;
const outside={x:2000,y:0,z:2000,fx:0,fz:1,speed:0};
const rules=(fields={})=>nzTrafficIndex({format:'NZTR1',stops:[],turns:[],limits:[],...fields});
function network(fields={}){
  const samples=[],roads=[],junctionBySample=new Map();
  function road(id,points,extra={}){
    const i=samples.length;
    const r={id,_start:i,_end:i+points.length-1,rank:4,w:7,lanes:2,...extra};
    for(const [x,z,y=0] of points)
      samples.push({road:roads.length,p:{x,y,z},t:{x:0,z:1},w:r.w,lanes:r.lanes});
    roads.push(r);
    return i;
  }
  function join(...indices){for(const i of indices)junctionBySample.set(i,indices)}
  return {roads,samples,road,join,junctionBySample,cityId:'nz',streets:{traffic:rules(fields)}};
}
const line=(x,z,dx,dz,n)=>Array.from({length:n},(_,i)=>[x+i*dx,z+i*dz]);
function vehicle(track,start,dir=1,at=0,speed=0,id=1){
  const path=trafficRoute(track,start,dir,lanePath,()=>.05);
  const car={id,path,at,ptr:0,speed,pace:.98,still:0,halfLength:2.16};
  trafficPose(car);
  return car;
}
function step(t,cars,n,player=outside,time=0){
  for(let i=0;i<n;i++)advanceTraffic(cars,player,t,time+i*.05,.05);
}

test('the traffic selector validates saved state, URL overrides and defaults',()=>{
  assert.equal(resolveSettings({}).traffic,'auto');
  assert.equal(resolveSettings({}).daylight,'auto');
  assert.equal(resolveSettings({traffic:'normal',environmentV1:true}).traffic,'normal');
  assert.equal(resolveSettings({traffic:'off'}).traffic,'off');
  assert.equal(resolveSettings({traffic:'wild'}).traffic,'auto');
  assert.equal(resolveSettings({traffic:'light'},{params:new URLSearchParams('traffic=busy')}).traffic,'busy');
});
test('forward and backward travel stay on the left with directional caps and access',()=>{
  const t=network({limits:[[1,50,30],[2,-1,30]]});
  t.road(1,line(0,0,0,10,41));
  const single=t.road(2,line(10,0,0,10,4),{oneway:1});
  const a=vehicle(t,0),b=vehicle(t,40,-1);
  assert.equal(trafficEdge(t,single,1),undefined);
  assert.equal(trafficEdge(t,single+2,-1),undefined);
  for(let k=0;k<480;k++){
    step(t,[a,b],1);
    assert.ok(a.x>1.7&&b.x< -1.7&&a.speed*3.6<=50&&b.speed*3.6<=30);
  }
  assert.ok(b.z<a.z);
});
test('an opposing-lane trailer does not become a false following leader',()=>{
  const t=network();t.road(1,line(0,0,0,10,41),{w:6.8});
  const bike=vehicle(t,0,1,20,0,1),truck=vehicle(t,40,-1,380,0,2);
  bike.halfLength=1.05;bike.halfWidth=.35;
  truck.halfLength=3.5;truck.halfWidth=1.25;truck.rearLength=10;
  truck.trailer={x:bike.x-2.05,y:bike.y,z:bike.z+2,fx:truck.fx,fz:truck.fz,halfLength:6.8,halfWidth:1.25};
  step(t,[bike,truck],1);
  assert.notEqual(bike.reason,'follow');
  assert.ok(bike.at>20,'the opposing-lane vehicle should continue past the clear trailer');
});

test('a cab in the opposite lane still warns of a trailer crossing the rider’s lane',()=>{
  const t=network();t.road(1,line(0,0,0,10,41),{w:6.8});
  const bike=vehicle(t,0,1,20,6,1),truck=vehicle(t,40,-1,375,0,2);
  bike.halfLength=1.05;bike.halfWidth=.35;
  truck.halfLength=3.415;truck.halfWidth=1.245;truck.rearLength=tailReach(trailers.fv2653);
  truck.trailer={x:bike.x,y:bike.y,z:bike.z+11,fx:-.6,fz:-.8,halfLength:6.8,halfWidth:1.25};
  step(t,[bike,truck],1);
  assert.equal(bike.leaderId,truck.id);
  assert.ok(bike.speed<6);
});

// Lane centre samples in metres relative to Featherston St / Ballance St.
// Replaying the two actual approaches keeps this regression independent of
// the number and order of trips selected from the Wellington address pack.
function ballanceTurn(bikeDistance){
  const featherston={id:1,rank:3},ballance={id:2,rank:6},exit={id:3,rank:6};
  function approach(car,incoming,outgoing,dir,turn,fx,fz,coords,corner,distance){
    const edge={road:incoming,dir,limit:30,fx,fz,from:0,to:1,index:0,start:0};
    const next={road:outgoing,dir:turn,limit:30,from:2,to:3,index:1};
    const points=[];
    let length=0;
    for(const [x,z,cap=30/3.6] of coords){
      const last=points.at(-1);
      if(last)length+=Math.hypot(x-last.x,z-last.z);
      points.push({x,z,y:0,at:length,cap,edge:points.length<corner?edge:next});
    }
    edge.end=next.start=points[corner].at;
    next.end=length;
    const node={id:1,point:{x:0,y:0,z:0},width:3.4,at:edge.end,rank:incoming.rank,edge,turn,fx,fz};
    car.path={edges:[edge,next],nodes:[node],signs:[],changes:[],points,length};
    car.at=node.at-distance;car.ptr=0;car.still=0;
    trafficPose(car);
    return car;
  }
  const truck=approach({id:1,type:'fv2653',halfLength:3.415,halfWidth:1.245,
    rearLength:tailReach(trailers.fv2653),speed:7.93,pace:.952},featherston,ballance,1,-1,-.434,.901,[
    [18.77,-42.71],[5.24,-14.73],[4.39,-12.98,7.97],[2.70,-9.49,6.64],[1.06,-6.06,5],
    [.31,-3.88,3.68],[-.34,-2.47,2.4],[-2.05,-2.65,4.96],[-4.13,-3.11,3.73],[-5.98,-4.36,4.4],
    [-7.52,-6.23],[-10.89,-10.93],[-14.04,-15.67],[-20.31,-25.14],[-28,-36.8]
  ],6,42.93);
  const bike=approach({id:2,type:'r1',halfLength:1.053,halfWidth:.345,speed:7.71,pace:.925},
    ballance,exit,1,1,.663,.749,[
      [-31,-47.4],[-22.71,-34.91],[-11.21,-17.54],[-9.11,-14.39],[-4.83,-8.3,8.24],
      [-3.35,-6.51,7.5],[-1.82,-4.87,6.72],[-.24,-3.38,5.85],[1.38,-1.9,4.83],
      [3.37,-.78],[7.5,1.4],[35.63,13.83]
    ],8,bikeDistance);
  return [truck,bike];
}

test('the Ballance Street turn leaves space for the trailer before committing either vehicle',()=>{
  for(const distance of [20.7,48]){
    for(const reverseOrder of [false,true]){
      const [truck,bike]=ballanceTurn(distance);
      const cars=reverseOrder?[bike,truck]:[truck,bike];
      let first;
      for(let i=0;i<480;i++){
        step({},cars,1,outside,i*.05);
        assert.ok(!footprintContact(truck,bike),'cab and trailer must both stay clear');
        first??=cars.find(c=>c.at>=c.path.nodes[0].at);
      }
      assert.equal(first?.id,distance<30?bike.id:truck.id,'only the distant rider can stop before the swept turn');
      for(const car of cars)assert.ok(car.at>car.path.nodes[0].at+25,car.type+' must clear the turn');
    }
  }
});

test('a follower inside an upstream junction cannot reserve the next crossing against its own leader',()=>{
  const t=network();t.road(1,line(0,0,0,5,81));
  const lead=vehicle(t,0,1,26,0,1),back=vehicle(t,0,1,20,0,2);
  for(const c of [lead,back]){
    c.still=c.waited=18;c.waitAt=c.at;
    for(const at of [20,22,39.45]){
      c.path.nodes.push({id:at,point:{x:0,y:0,z:at},at,width:5.05,rank:4,
        fx:0,fz:1,turn:at===22?0:1,edge:c.path.edges[Math.floor(at/5)]});
    }
  }
  step(t,[back,lead],180);
  assert.ok(lead.at>50&&back.at>40);
});
test('a losing turn stops before the priority vehicle clears the junction',()=>{
  const t=network(),start=t.road(1,Array.from({length:101},(_,i)=>[0,i]),{w:6.8,lanes:2});
  const a=vehicle(t,start,1,35,8,1),b=vehicle(t,start+100,-1,52,0,2);
  for(const car of [a,b]){
    const last=car.path.points.at(-1);
    last.cap=27;
    car.path.points.push({...last,at:last.at+100,x:last.x+car.fx*100,z:last.z+car.fz*100,cap:27});
    car.path.length+=100;car.path.deadEnd=false;
  }
  const crossing={id:99,point:{x:0,y:0,z:50},width:3.4,fx:0,fz:1,rank:4};
  a.path.nodes.push({...crossing,at:50,turn:-1});
  b.path.nodes.push({...crossing,at:50,turn:1,fz:-1});
  step(t,[a,b],30);
  assert.ok(a.at<40,'the losing approach must keep clear of the active turn');
  assert.ok(b.at<56,'the priority vehicle is still clearing the junction');
});
test('the lower speed applies at the boundary, with braking already in progress',()=>{
  const t=network({limits:[[1,100,100],[2,30,30]]});
  t.road(1,line(0,0,0,10,21));
  const next=t.road(2,line(0,200,0,10,35));
  t.join(20,next);
  const a=vehicle(t,0,1,0,23);
  let before=0;
  for(let k=0;k<300;k++){
    step(t,[a],1);
    if(a.z<200)before=a.speed;
    else assert.ok(a.speed*3.6<=30);
  }
  assert.ok(a.z>210&&before<9);
});
test('a rendered red head stops a queue before the line, then both cars leave on green',()=>{
  const t=network();t.road(1,line(0,0,0,10,50));
  const a=vehicle(t,0,1,35,8),b=vehicle(t,0,1,0,10,2);
  const detach=nzAttachStops(t,[{way:1,sx:0,sz:80,fx:0,fz:1,phase:0,controller:0,axes:2}]);
  step(t,[a,b],690,outside,21);
  assert.ok(a.z<=77.2&&a.z>76&&a.speed===0);
  assert.ok(b.z<a.z-5&&b.z>a.z-7&&b.speed<.01);
  step(t,[a,b],150,outside,57);
  assert.ok(a.z>b.z&&b.z>80);
  detach();
});
test('stop signs demand a complete stop once and only in the signed direction',()=>{
  const t=network({stops:[[1,0,50,1,1]]});t.road(1,line(0,0,0,10,25));
  const a=vehicle(t,0,1,0,8),b=vehicle(t,24,-1);
  let stopped=0;
  for(let k=0;k<260;k++){
    step(t,[a,b],1);
    if(a.z>46&&a.z<50&&a.speed===0)stopped++;
  }
  assert.equal(b.path.signs.length,0);
  assert.ok(stopped>=19&&a.z>55);
});
test('only-turn, no-turn and via-way controls do not bleed onto nearby junctions',()=>{
  const t=network({turns:[[1,2,1,0,50],[2,3,0,40,50]],chains:[[0,10,11,12],[1,20,21,22]]});
  t.road(1,line(0,0,0,10,10));
  const j=t.road(2,line(0,50,10,0,11));
  const k=t.road(3,line(40,50,0,10,8));
  t.join(5,j);t.join(j+4,k);
  const a=vehicle(t,0),r=t.streets.traffic;
  assert.equal(a.path.edges[5].road.id,2);
  assert.ok(!a.path.edges.some(e=>e.road.id===3));
  assert.ok(r.allows(1,3,{x:0,z:75}));
  assert.ok(!r.allows(11,12,{},[10])&&r.allows(11,12,{},[9]));
  assert.ok(!r.allows(20,25,{})&&r.allows(20,21,{}));
  assert.ok(!r.allows(21,25,{},[20])&&r.allows(21,22,{},[20]));
});
test('circulating traffic has priority at the entrance to a roundabout',()=>{
  const t=network();
  const i=t.road(1,line(0,0,0,10,6),{oneway:true});
  const j=t.road(2,line(-50,50,10,0,16),{roundabout:true,oneway:1,lanes:1,w:4});
  t.join(i+5,j+5);
  const entry=vehicle(t,i,1,35,4),ring=vehicle(t,j,1,35,4,2);
  step(t,[entry,ring],1);
  assert.equal(entry.reason,'yield');
  assert.notEqual(ring.reason,'yield');
  step(t,[entry,ring],160);
  assert.ok(ring.x>15&&entry.x>0,JSON.stringify([ring,entry].map(c=>[c.x,c.z,c.speed,c.reason,c.edge.road.id])));
});
test('a saturated roundabout leaves an opening from upstream for a waiting arm',()=>{
  for(const reverse of [false,true]){
    const t=network();
    const a=t.road(1,line(0,0,0,10,6),{oneway:true});
    const b=t.road(2,line(30,0,0,10,6),{oneway:true});
    const ring=t.road(3,line(-50,50,10,0,23),{roundabout:true,oneway:1,lanes:1,w:4});
    t.join(a+5,ring+5);t.join(b+5,ring+8);
    const upstream=vehicle(t,a,1,35,3,1),queued=vehicle(t,b,1,32,5,2);
    const passing=vehicle(t,ring,1,70,5,3);
    step(t,[queued],100,{...outside,x:30,z:50});
    queued.still=queued.waited=14;queued.waitAt=queued.at;
    const cars=[upstream,queued,passing];
    if(reverse)cars.reverse();
    step(t,cars,1);
    assert.equal(upstream.reason,'yield','make a gap before entering the ring');
    assert.equal(queued.reason,'yield','circulating traffic still goes first');
    assert.notEqual(passing.reason,'yield');
    // 5 秒阈值改变了入口放行相位：排队车进入环岛比 10 秒版晚约 1-2 秒，窗口放宽
    for(let i=0;i<480;i++){
      step(t,cars,1);
      for(const a of cars)for(const b of cars)if(a.id<b.id)assert.ok(!footprintContact(a,b));
    }
    assert.ok(queued.x>42&&upstream.x>0,JSON.stringify(cars.map(c=>[c.id,c.x,c.z,c.speed,c.at,c.reason,c.leaderId])));
  }
});
test('curved approaches keep the waiting body outside the crossing envelope',()=>{
  const t=network();
  t.road(1,line(0,0,0,10,50));
  const approaching=vehicle(t,0,1,20,6),point={x:1.75,y:0,z:41};
  // The smoothed turn has another 3 m of arc inside the junction.
  approaching.path.nodes.push({id:4,point,at:44,width:5,turn:-1,fx:0,fz:1,rank:4});
  const crossing={...outside,...point};
  step(t,[approaching],100,crossing);
  assert.ok(approaching.z<=30.01&&approaching.z>29.5&&approaching.speed<.1);
  step(t,[approaching],110);
  assert.ok(approaching.z>46);
});

test('follow the player, ignore another deck, release the queue without any reset',()=>{
  const t=network();t.road(1,line(0,0,0,10,60));
  const a=vehicle(t,0,1,0,10);
  const player={...outside,x:1.75,y:0,z:45};
  step(t,[a],300,player);
  assert.ok(a.z>38&&a.z<40&&a.speed<.01,JSON.stringify([a.z,a.speed,a.gap]));
  const points=line(1.75,0,0,10,59).map(([x,z])=>({x,z,y:0}));
  const nav={points,cum:points.map(p=>p.z),ptr:1};
  assert.ok(trafficLeader([a],nav,{position:points[1]})<30);
  player.y=6;
  step(t,[a],125,player);
  assert.ok(a.z>55);
  assert.equal(trafficLeader([a],{...nav,points:points.map(p=>({...p,y:6}))},{position:points[1]}),Infinity);
});
test('moving car contact preserves lateral velocity and rejects bridge traffic',()=>{
  const car={position:{x:0,y:0,z:0},spec:{tw:1.6,bodyLength:4.3},rb:{v:[1,0,12],p:[0,.5,0]}};
  const npc={x:0,y:5,z:4,fx:0,fz:1,halfLength:2.11,speed:4};
  resolveTrafficContacts(car,0,1,[npc]);
  assert.equal(car.rb.v[2],12);
  npc.y=0;resolveTrafficContacts(car,0,1,[npc]);
  assert.ok(car.position.z<-.12&&npc.z>4.12&&car.rb.p[2]===car.position.z);
  assert.equal(car.rb.v[0],1);
  assert.ok(car.rb.v[2]>4&&car.rb.v[2]<12&&npc.braking);
  assert.ok(npc.impact.vz>0);
  assert.ok(Math.abs(car.rb.v[2]+npc.speed+npc.impact.vz-16)<1e-8);
});

test('automatic navigation waits behind a stopped NPC and resumes when it moves',()=>{
  const t=network();t.road(1,line(0,0,0,10,41));
  const points=t.samples.map(s=>({...s.p,x:1.75}));
  const nav={active:true,points,ptr:2,route:points.map((_,i)=>i),cum:points.map(p=>p.z),hd:points.map(()=>0)};
  const queue=[vehicle(t,0,1,26.8,0)];
  const player={position:{...points[2]},speed:0,yaw:0,yawRate:0,spec:{wheelbase:2.5},
    reset:()=>assert.fail('reset in a queue')};
  t.nation='nz';
  const game={track:t,car:player,input:{state:{}},race:{state:'racing'},
    traffic:{track:t,cars:queue}};
  const drive=createRoamDrive({game,nav,window:{},steeringRange:()=>1}).roamDrive;
  for(let i=0;i<900;i++){
    drive(.05);
    assert.equal(game.input.state.throttle,0);
    assert.equal(game.input.state.reverseRequest,false);
    assert.ok(game.input.state.brake>0);
  }
  queue[0].at+=12;trafficPose(queue[0]);drive(.05);
  assert.ok(game.input.state.throttle>0&&!game.input.state.brake);
});
function addressFixture(t,indices=t.samples.map((_,i)=>i)){
  let at=0;
  return {nearby:()=>indices,addresses(budget,add){
    while(budget-->0&&at<indices.length)add(t.samples[indices[at++]].p);
  }};
}
test('busy traffic shares planning work across ticks without shortening long trips',()=>{
  const t=network(),indices=[];
  for(let i=0;i<8;i++){
    const start=t.road(i+1,line(i*100,0,0,10,901),{oneway:true});
    indices.push(...Array(12).fill(start),start+900);
  }
  const flow=createTraffic({track:t,lanePath,random:()=>.99999,ready:()=>false,...addressFixture(t,indices)});
  const player={position:{x:-500,y:0,z:0},yaw:0,speed:0};
  assert.equal(flow.tripCapacity(),0);
  flow.tick(.05,0,player,'busy');
  assert.equal(flow.tripCapacity(),Math.ceil(indices.length/12));
  assert.equal(flow.population.length,2);
  flow.tick(.05,.05,player,'busy');
  assert.equal(flow.population.length,4);
  assert.ok(flow.population.every(c=>c.trip.length===9000));
});
test('the same origin can produce both local and long address trips',()=>{
  const t=network();
  t.road(1,line(0,0,0,10,550),{oneway:true});
  for(const [sample,destination] of [[.1,30],[.98,480]]){
    let first=true;
    const random=()=>{if(first){first=false;return .7}return sample};
    const flow=createTraffic({track:t,lanePath,random,ready:()=>false,...addressFixture(t,[0,30,480])});
    flow.tick(.05,0,{position:{x:500,y:0,z:0},yaw:0,speed:0},'normal');
    assert.equal(flow.population[0].origin,0);
    assert.equal(flow.population[0].destination,destination);
  }
});
test('a mountain road only carries through trips between reachable addresses',()=>{
  const t=network();
  t.road(1,line(0,0,0,10,180),{oneway:true});
  const player={position:{x:500,y:0,z:0},yaw:0,speed:0};
  for(const indices of [[],[5],[5,160]]){
    const flow=createTraffic({track:t,lanePath,random:()=>.3,ready:()=>false,...addressFixture(t,indices)});
    flow.tick(.05,0,player,'busy');
    assert.equal(flow.population.length,indices.length===2?1:0);
    if(indices.length<2)continue;
    const [car]=flow.population;
    assert.equal(car.origin,5);
    assert.equal(car.destination,160);
    flow.tick(30,30,player,'busy');
    assert.ok(car.z>50&&car.z<1600);
    flow.tick(500,530,player,'busy');
    assert.ok(!flow.population.includes(car));
  }
});
test('trips persist outside loaded tiles and across teleports until traffic switches off',()=>{
  const t=network();t.road(1,line(0,-1000,0,10,320));
  const flow=createTraffic({track:t,lanePath,random:()=>.3,...addressFixture(t),ready:()=>true});
  const car={position:{x:1.75,z:0,y:0},trackIndex:100,yaw:0,speed:0};
  for(let k=0;k<30;k++)flow.tick(.05,k*.05,car,'light');
  assert.ok(flow.cars.length>0&&flow.cars.length<=64);
  const far=flow.population.find(c=>c.z>1300&&c.z<1500);
  assert.ok(far&&!far.path&&far.origin!==far.destination);
  const before=far.z;
  for(let k=0;k<10;k++)flow.tick(.05,2+k*.05,car,'light');
  assert.notEqual(far.z,before);
  const frozen=flow.cars.map(c=>c.at);
  flow.tick(0,3,car,'light');
  assert.deepEqual(flow.cars.map(c=>c.at),frozen);
  car.position.z=1400;car.trackIndex=240;flow.tick(.05,4,car,'normal');
  assert.ok(flow.cars.length&&flow.cars.every(c=>Math.abs(c.z-1400)<390));
  assert.ok(flow.population.includes(far));
  flow.tick(.05,5,car,'off');
  assert.equal(flow.population.length,0);
  assert.equal(flow.cars.length,0);
});

test('a hidden vehicle keeps rigid physics until it can safely continue the same trip',()=>{
  const t=network();t.road(1,line(0,0,0,10,80));
  const flow=createTraffic({track:t,lanePath,random:()=>.3,ready:()=>true});
  const c=vehicle(t,0,1,45,6,9);
  const path=c.path,at=c.at;
  flow.cars.push(c);
  c.body={speed:6,age:1.2,lateral:0,yawRate:0,rb:{v:[0,0,0],travel:[1,1,1,1],q:[0,0,0,1]}};
  flow.selectVisible(()=>true);
  assert.equal(flow.rendered[0],c);
  assert.ok(c.body);
  flow.selectVisible(()=>false);
  assert.equal(flow.rendered.length,0);
  assert.ok(c.body);
  step(t,flow.cars,10);
  assert.equal(c.body,null);
  assert.ok(c.at>at);
  flow.selectVisible(()=>true);
  assert.equal(flow.rendered[0],c);
  assert.equal(c.path,path);
});

test('a nearer arrival cannot materialize inside a car already in a queue',()=>{
  const t=network();
  t.road(1,line(0,0,0,10,60),{oneway:true,lanes:1,w:3.5});
  const flow=createTraffic({track:t,lanePath,random:()=>.3,...addressFixture(t),ready:()=>true});
  const player={position:{x:0,y:0,z:0},yaw:0,speed:0};
  const waiting=vehicle(t,0,1,81,0,42);
  const trip=planTrip(t,8,1,()=>.3);
  trip.edges.forEach((e,i)=>e.index=i);
  const next={id:41,trip,index:0,offset:0,updated:0,x:0,y:0,z:80,pace:.95,
    preference:0,halfLength:2.16,halfWidth:.9,still:0,speed:0};
  flow.population.push(next,waiting);
  flow.tick(.05,0,player,'busy');
  assert.ok(flow.cars.includes(waiting));
  assert.ok(!flow.cars.includes(next));
  assert.ok(!waiting.impact);
  assert.equal(waiting.x,0);
});

test('traffic lifecycle reports stable spawn IDs and explicit switch-off removals',()=>{
  const t=network();t.road(1,line(0,0,0,10,550),{oneway:true});
  const events=[];
  const flow=createTraffic({track:t,lanePath,random:()=>.3,ready:()=>false,
    ...addressFixture(t),onEvent:event=>events.push(event)});
  const player={position:{x:0,y:0,z:0},yaw:0,speed:0};
  for(let step=0;step<5;step++)flow.tick(.05,step*.05,player,'normal');
  const ids=flow.population.map(c=>c.id);
  assert.ok(ids.length>0);
  assert.deepEqual(events.filter(e=>e.type==='spawn').map(e=>e.id),ids);
  flow.tick(.05,.3,player,'off');
  assert.deepEqual(events.filter(e=>e.type==='remove').map(e=>e.id),ids);
  assert.ok(events.filter(e=>e.type==='remove').every(e=>e.reason==='traffic-off'));
});

test('solo phone detail limit keeps other journeys in the coarse population',()=>{
  const t=network();t.road(1,line(0,-1000,0,10,320));
  const flow=createTraffic({track:t,lanePath,random:()=>.3,...addressFixture(t),ready:()=>true,detailLimit:1});
  const car={position:{x:1.75,z:0,y:0},trackIndex:100,yaw:0,speed:0};
  for(let k=0;k<40;k++){
    flow.tick(.05,k*.05,car,'busy');
    assert.ok(flow.cars.length<=1);
  }
  assert.equal(flow.cars.length,1);
  assert.ok(flow.population.length>1);
});
