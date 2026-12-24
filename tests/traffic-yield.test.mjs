import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

test('a steep lane does not let a queued car creep through a stationary trailer',()=>{
  for(const grade of [-.22,.22])for(const bridge of [false,true]){
    const road={id:18757117,rank:5};
    const edge={road,dir:1,lane:0,from:0,to:1,limit:50,start:0,end:130};
    function lane(c,level){
      const points=Array.from({length:66},(_,i)=>({x:0,y:level+2*i*grade,z:2*i,at:2*i,edge,cap:7}));
      Object.assign(c,{ptr:0,pace:1,still:0,path:{points,nodes:[],signs:[],changes:[],edges:[edge],length:130}});
      trafficPose(c);
      return c;
    }
    const truck=lane({id:404,type:'fv2653',at:52,speed:0,halfLength:3.415,halfWidth:1.245,rearLength:13.94,
      haltAt:[52],haltUntil:60},0);
    const car=lane({id:3875,type:'zc31s',at:26,speed:5,halfLength:1.95,halfWidth:.8475},bridge?6:0);
    for(let i=0;i<840;i++){
      advanceTraffic([truck,car],[],{},i/60,1/60);
      if(!bridge)assert.ok(!footprintContact(truck,car),'car entered the trailer at step '+i);
    }
    assert.equal(truck.at,52);
    assert.ok(bridge?car.at>70:car.at>30&&car.at<36.11,'car stopped at '+car.at);
  }
});

// Lane-centre coordinates relative to the 08:00 queue at The Terrace /
// Aurora Terrace (room seed 1296732051). Keep both edges at the corner
// so the outgoing direction is unambiguous to the reservation logic.
function aurora(truckDistance,riderDistance){
  const main={id:467842067,rank:3},side={id:18757117,rank:5};
  function turn(car,incoming,outgoing,dir,fx,fz,coords,corner,distance){
    const edge={road:incoming,dir,fx,fz,limit:30,from:0,to:1,index:0,start:0};
    const next={road:outgoing,dir,limit:30,from:2,to:3,index:1};
    const points=[];
    let length=0;
    for(const [x,z] of coords){
      const last=points.at(-1);
      if(last)length+=Math.hypot(x-last.x,z-last.z);
      const point={x,z,y:0,at:length,cap:7,edge:points.length<=corner?edge:next};
      points.push(point);
      if(points.length-1===corner)points.push({...point,edge:next});
    }
    edge.end=next.start=points[corner].at;
    next.end=length;
    const node={id:44538,point:{x:3.218,y:0,z:-2.795},width:3.4,at:edge.end,rank:incoming.rank,
      edge,turn:dir,fx,fz};
    car.path={edges:[edge,next],nodes:[node],signs:[],changes:[],points,length};
    Object.assign(car,{at:node.at-distance,ptr:0,still:0,pace:1,speed:7});
    trafficPose(car);
    return car;
  }
  const truck=turn({id:598,type:'milktruck',halfLength:6.76,halfWidth:1.245},main,side,1,.245,-.97,[
    [-7.3,54],[-1.366,14.46],[-.749,10.305],[-.132,6.156],[.223,4.069],[.314,2.275],
    [.035,1.026],[-.016,.203],[.047,-.604],[-1.136,-1.02],[-2.277,-1.659],
    [-3.951,-2.262],[-6.263,-2.645],[-10.858,-3.408],[-45.587,-9.13]
  ],8,truckDistance);
  const rider=turn({id:3006,type:'mt03',halfLength:1.107,halfWidth:.378},side,main,-1,.986,.164,[
    [-54,-14],[-19.504,-8.288],[-12.598,-7.142],[-8.004,-6.381],[-5.707,-5.999],
    [-3.395,-5.616],[-1.303,-4.916],[.753,-3.847],[2.843,-2.539],[3.173,-.977],
    [3.404,.571],[3.698,2.61],[3.579,4.615],[2.927,8.729],[2.305,12.884],[-1.79,36.252]
  ],8,riderDistance);
  return [truck,rider];
}
test('a long rigid tanker must leave a safe waiting position on the opposing arm of its turn',()=>{
  for(const reversed of [false,true])for(const [truck,rider] of [[30,28],[35,14],[25,44]]){
    const pair=aurora(truck,rider),cars=reversed?[...pair].reverse():pair;
    let first;
    for(let i=0;i<1200;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(...pair));
      first??=cars.find(c=>c.at>c.path.nodes[0].at);
    }
    assert.ok(pair.every(c=>c.at>=c.path.nodes[0].at+18),
      JSON.stringify({truck,rider,cars:cars.map(c=>[c.id,c.reason,c.leaderId,c.path.nodes[0].at-c.at])}));
    assert.equal(first.id,rider===14?3006:598);
  }
});
test('Bowen Street trailer clearance is the same from both adjacent lanes',()=>{
  const rig={x:0,z:0,fx:.134,fz:.991,halfLength:3.415,halfWidth:1.245,rearLength:13.94,
    trailer:{x:-2.326,z:-6.707,fx:.382,fz:.924,halfLength:6.8,halfWidth:1.25}};
  const car={x:-7.661,z:-13.917,fx:.545,fz:.838,halfLength:2.003,halfWidth:.838};
  for(let i=-20;i<=20;i++){
    car.z=-13.917+i*.001;
    assert.ok(!footprintContact(rig,car));
    assert.equal(!!footprintContact(rig,car,.035),!!footprintContact(car,rig,.035));
  }
});

function bowen(left,right){
  const exit={id:1444087767,rank:3};
  function approach(id,turn,halfLength,halfWidth,fx,fz,coords,distance){
    const incoming={road:{id,rank:3},from:id,to:id+1,limit:30,fx,fz,dir:turn,start:0};
    const outgoing={road:exit,from:44079,to:44078,limit:30,fx:-.2,fz:.98,dir:-1};
    const points=[];
    let length=0;
    function point([x,z],edge){
      const last=points.at(-1);
      if(last)length+=Math.hypot(x-last.x,z-last.z);
      points.push({x,z,y:0,at:length,edge,cap:7});
    }
    for(const p of coords)point(p,incoming);
    const node={id:44017,edge:incoming,point:{x:0,z:0,y:0},turn,fx,fz,rank:3,width:5.05,at:length};
    incoming.end=outgoing.start=length;
    const bend=turn>0?[[2.12,4.56],[1.24,5.45]]:[[-.39,2.62],[.16,4.73]];
    for(const p of [coords.at(-1),...bend,[.38,6.88],[-.06,9.07],[-.45,11.06],[-7.4,46]])point(p,outgoing);
    outgoing.end=length;
    const path={points,edges:[incoming,outgoing],nodes:[node],changes:[],signs:[],length};
    const car={path,id,halfLength,halfWidth,at:node.at-distance,ptr:0,still:0,speed:7,pace:1};
    trafficPose(car);
    return car;
  }
  return [
    approach(3641,1,1.95,.8475,-.986,-.167,[[50,11.8],[16.89,6.26],[5.3,4.32],[4.4,4.32],[3.55,4.17],[2.63,3.8]],left),
    approach(5792,-1,2.3575,.8785,.969,.247,[[-50,-12.73],[-13.05,-3.34],[-7.81,-2],[-6.08,-1.56],[-4.71,-1.05],[-2.95,-.29],[-1.03,.64]],right)
  ];
}

test('opposite turns into one Terrace lane reserve space for the first car to leave',()=>{
  for(const reverse of [false,true])for(const [left,right] of [[10,8],[9.5,9],[18,18],[14,13],[10,10],[16,9],[9,16]]){
    const pair=bowen(left,right),cars=reverse?pair.slice().reverse():pair;
    const order=[];
    for(let i=0;i<720;i++){
      advanceTraffic(cars,[],{},i/60,1/60,e=>order.push(e.id));
      assert.ok(!footprintContact(...pair));
    }
    assert.ok(pair.every(c=>c.at>c.path.nodes[0].at+12),
      JSON.stringify({left,right,reverse,order,cars:cars.map(c=>[c.id,c.reason,c.leaderId,c.path.nodes[0].at-c.at])}));
    assert.deepEqual(order,left===16&&right===9?[5792,3641]:[3641,5792]);
  }
});

test('conflicting approaches at one junction are arbitrated as a crossing, not as mutual lane leaders',()=>{
  function approach(id,axis){
    const incoming={road:{id,rank:3},dir:1,lane:0,limit:30,from:id,to:id+1,index:0,start:0};
    const outgoing={road:{id:id+10,rank:3},dir:1,lane:0,limit:30,from:id+2,to:id+3,index:1};
    const points=Array.from({length:121},(_,i)=>{
      const d=i-60,edge=i<=60?incoming:outgoing;
      return {x:axis==='x'?d:0,y:0,z:axis==='z'?d:0,at:i,cap:7,edge};
    });
    incoming.end=outgoing.start=60;outgoing.end=120;
    const node={id:91,point:{x:0,y:0,z:0},width:6,at:60,rank:3,fx:axis==='x'?1:0,
      fz:axis==='z'?1:0,turn:0,entering:false,circulating:false,edge:incoming};
    const car={id,path:{points,nodes:[node],edges:[incoming,outgoing],signs:[],changes:[],length:120},
      at:48,ptr:0,still:0,pace:1,speed:0,halfLength:2.3,halfWidth:.9,waited:0};
    trafficPose(car);
    return car;
  }
  const pair=[approach(1,'x'),approach(2,'z')];
  let longestCycle=0,started;
  for(let tick=0;tick<1800;tick++){
    advanceTraffic(pair,[],{},tick/60,1/60);
    const waiting=pair.filter(c=>c.still>=2&&c.leaderId!=null);
    if(waiting.length===2&&waiting[0].leaderId===waiting[1].id&&waiting[1].leaderId===waiting[0].id){
      started??=tick;
      longestCycle=Math.max(longestCycle,(tick-started)/60);
    }else started=undefined;
    assert.ok(!footprintContact(...pair));
  }
  assert.ok(longestCycle<1,JSON.stringify({longestCycle,cars:pair.map(c=>[c.id,c.reason,c.leaderId,c.at])}));
  assert.ok(pair.every(c=>c.at>90),JSON.stringify(pair.map(c=>[c.id,c.reason,c.leaderId,c.at])));
});

// The two lane centres meet about 8 m past the survey node on Lambton
// Quay. Measure actual travel, even if the wait reason changes.
function lambton(through,turning,distance,speed,fromOpposite=false){
  function lane([id,type,halfLength,halfWidth,rearLength],turn,coords,index,gap,velocity){
    const edge={road:{id,rank:turn?4:3},dir:turn?1:-1,lane:0,limit:50,from:id,to:id+1,start:0};
    const exit={...edge,road:{id:id+100000,rank:3},from:id+2,to:id+3};
    const points=[];
    let length=0;
    for(const [i,[x,z]] of coords.entries()){
      const p=points.at(-1);
      if(p)length+=Math.hypot(x-p.x,z-p.z);
      points.push({x,y:0,z,at:length,edge:i<=index?edge:exit,cap:8});
      if(i===index){
        edge.end=exit.start=length;
        points.push({...points.at(-1),edge:exit});
      }
    }
    exit.end=length;
    const [fx,fz]=turn<0?[-.299,-.954]:turn?[.92855,-.37121]:[.28268,.95921];
    const node={id:52114,point:{x:0,y:0,z:0},width:8.3,at:edge.end,rank:edge.road.rank,
      fx,fz,turn,edge,offset:turn?3.96:6.61};
    const path={edges:[edge,exit],nodes:[node],points,changes:[],signs:[],length};
    const c={id,type,halfLength,halfWidth,rearLength,path,at:node.at-gap,ptr:0,speed:velocity,
      still:velocity?0:2,waited:0,pace:1};
    trafficPose(c);
    return c;
  }
  const entry=fromOpposite?
    [[12,40],[1.467,6.794],[1.327,5.086],[.925,3.484],[.315,1.79],[-.244,-.044],[.171,-2.394],[.738,-4.866]]:
    [[-39,15],[-5.185,-1.839],[-3.835,-2.578],[-2.462,-3.29],[-1.14,-4.558],[.227,-5.791]];
  return [
    lane(through,0,[[-6,-55],[-2.161,-25.669],[-1.676,-23.821],[-1.153,-22.008],[-.793,-20.735],
      [-.431,-19.475],[.233,-17.774],[.875,-16.097],[1.497,-14.45],[2.366,-12.417],
      [3.214,-10.368],[4.039,-8.288],[4.854,-6.177],[5.611,-4.07],[6.326,-1.937],
      [6.864,-.312],[7.391,1.317],[8.421,4.456],[9.455,7.587],[24,45]],14,distance,speed),
    lane(turning,fromOpposite?-1:1,[...entry,[1.668,-7.139],[3.262,-8.797],[4.937,-10.437],[6.587,-12.049],
      [8.489,-13.518],[10.393,-14.978],[11.776,-16.068],[14.539,-18.079],[49,-45]],fromOpposite?5:3,fromOpposite?-7.19:-5,0)
  ];
}
test('a departing Lambton Quay car clears the nose on Bowen Street before the waiting lane starts',()=>{
  for(const [through,turning,opposite] of [
    [[8400,'hiace200',2.36,.8475],[8623,'sedan05',2.32,.88]],
    [[5786,'nc',2.055,.86],[5932,'gti7',2.1855,.8995]],
    [[4140,'fv2653',3.415,1.245,13.94],[1417,'e46330ci',2.3575,.8785]],
    [[9224,'fv2653',3.415,1.245,13.94],[9113,'zc31s',1.95,.8475],true]
  ])for(const reverse of [false,true])for(const [distance,speed] of [[8.3+Math.max(through[2],2.25)+(through[4]?2.25:1),0],[26,7],[18,3]]){
    const pair=lambton(through,turning,distance,speed,opposite);
    const cars=reverse?pair.slice().reverse():pair;
    for(let i=0;i<1080;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(...pair));
      if(pair.every(c=>c.at>c.path.nodes[0].at+17))break;
    }
    assert.ok(pair.every(c=>c.at>c.path.nodes[0].at+17),
      JSON.stringify({distance,speed,reverse,cars:cars.map(c=>[c.id,c.reason,c.leaderId,c.at-c.path.nodes[0].at,c.still])}));
  }
});

// Observed at The Terrace / Aurora Terrace, road room seed 1296732051,
// tick 30960. The sedan's rear corner clears the side of the trailer as
// it drives away, but advancing the truck first closes the gap.
function terracePair(){
  const road={id:467842067,rank:3};
  function lane(car,dir,points){
    const edge={road,dir,lane:0,from:0,to:1,limit:50,start:0,end:points.at(-1)[2]+5};
    const path={nodes:[],signs:[],changes:[],edges:[edge],length:edge.end,
      points:points.map(([x,z,at])=>({x,z,y:0,at:at+5,edge,cap:7}))};
    Object.assign(car,{path,at:car.at+5,ptr:0,speed:0,still:0,pace:1});
    trafficPose(car);
    return car;
  }
  const truck=lane({id:9331,type:'fv2653',at:.1095,halfLength:3.415,halfWidth:1.245,rearLength:13.94,
    trailer:{px:-1.96593,pz:1.147687,heading:2.944433,yaw:2.972317,travel:183.65}},1,[
    [-2.30165,2.68225,-3.08109],[-1.990302,1.174927,-1.541947],[-1.668876,-.333146,0],
    [-1.225409,-2.690198,2.398407],[-.756858,-5.014549,4.769514],[-.276996,-7.338025,7.142024],
    [.190128,-9.675336,9.525557],[1.113525,-14.345801,14.286445],[6.66,-42.38,42.86]
  ]);
  const sedan=lane({id:11213,type:'e46330ci',at:4.117688,halfLength:2.3575,halfWidth:.8785},-1,[
    [-.374559,.256339,0],[-.044649,1.818455,1.596573],[.186558,3.366098,3.161392],
    [.480115,5.40512,5.221437],[.361316,7.410501,7.230333],[.01339,9.452654,9.301913],
    [-.290821,11.523842,11.395323],[-.603359,13.60195,13.496802],[-1.221151,17.757185,17.697712],
    [-6.833,48.192,48.65]
  ]);
  return [truck,sedan];
}

test('a turning car can clear a stationary oncoming trailer when its lane is open',()=>{
  for(const reverse of [false,true]){
    const [truck,sedan]=terracePair(),cars=reverse?[sedan,truck]:[truck,sedan];
    const start=[truck.at,sedan.at];
    for(let i=0;i<720;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(truck,sedan));
      if(i===60){
        assert.equal(truck.leaderId,sedan.id);
        assert.equal(sedan.leaderId,truck.id);
      }
    }
    assert.ok(truck.at>start[0]+15&&sedan.at>start[1]+15,
      JSON.stringify(cars.map(c=>[c.id,c.at,c.reason,c.leaderId])));
  }
});

test('a stopped player in the exit lane prevents passing the same trailer',()=>{
  const pair=terracePair(),[truck,sedan]=pair;
  const player={id:-1,x:.013,y:0,z:9.45,fx:0,fz:1,halfLength:2.3,halfWidth:.9,speed:0};
  const start=sedan.at;
  for(let i=0;i<360;i++){
    advanceTraffic(pair,[player],{},i/60,1/60);
    assert.ok(!footprintContact(truck,sedan)&&!footprintContact(player,sedan));
  }
  assert.equal(sedan.at,start);
});

// The last sample of the inbound lane is before junction 44538. The
// short trip therefore has no node in common with the right-turning car.
function auroraArrival(back=0){
  const [,turn]=terracePair();
  const out=turn.edge,edge={road:{id:18757117,rank:5},dir:-1,lane:0,limit:30,start:0,end:15};
  const points=[
    [-11.2217712,-3.5857218,-8.7025544],[-8.9249391,-3.2036112,-6.3741545],
    [-6.6125377,-2.821191,-4.0303444],[-4.5201799,-2.1208816,-1.8239006],
    [-2.4643256,-1.0518469,.4932899],[-.3745591,.2563388,2.958746]
  ].map(([x,z,d])=>({x,z,at:edge.end+(d-2.958746),y:0,edge,cap:7}));
  points.push(...turn.path.points.map(p=>({...p,at:p.at+10})));
  out.start=15;out.end=points.at(-1).at;
  const node={id:44538,at:15,edge,width:3.4,rank:5,turn:-1,point:{x:0,z:0,y:0},
    fx:.9863939,fz:.164399,offset:.314428};
  Object.assign(turn,{id:24226,type:'e90',halfWidth:.9085,halfLength:2.385,at:15-2.958746-back,ptr:0,
    path:{points,nodes:[node],edges:[edge,out],signs:[],changes:[],length:out.end}});
  const incoming={road:out.road,dir:1,lane:0,limit:50,start:0,end:11.4326692};
  const approach=[
    [-3.6535839,11.0220202,-8.5277342],[-3.3493731,8.9508319,-6.4343243],
    [-3.0023751,6.8655928,-4.3204109],[-2.6984182,4.7816356,-2.2144035],
    [-2.3973046,2.6942899,-.1054508],[-2.0500065,1.1958918,1.4326692]
  ].map(([x,z,d])=>({x,z,at:10+d,y:0,edge:incoming,cap:7}));
  const arrival={id:25950,type:'nb1',halfWidth:.84,halfLength:2.025,at:10-back,ptr:0,pace:1,still:0,speed:0,
    path:{points:approach,nodes:[],edges:[incoming],signs:[],changes:[],length:incoming.end}};
  if(back)arrival.speed=turn.speed=3;
  trafficPose(turn);trafficPose(arrival);
  return [turn,arrival];
}

test('a short trip on The Terrace and a right turn out of Aurora Terrace both finish',()=>{
  for(const reversed of [false,true])for(const back of [0,1,3,6]){
    const cars=auroraArrival(back),[turn,arrival]=cars;
    if(reversed)cars.reverse();
    const order=[];
    for(let i=0;i<1200;i++){
      advanceTraffic(cars,[],{},i/60,1/60,e=>order.push(e.node));
      assert.ok(!footprintContact(turn,arrival,.035));
      if(cars.includes(arrival)&&arrival.path.length-arrival.at<.4)cars.splice(cars.indexOf(arrival),1);
      if(!cars.includes(arrival)&&turn.at>27)break;
    }
    assert.ok(turn.at>27&&arrival.path.length-arrival.at<.4,
      JSON.stringify({back,reversed,rows:cars.map(c=>[c.id,c.at,c.reason,c.leaderId])}));
    assert.deepEqual(order,[44538]);
  }
});

test('a following car cannot squeeze the short trip back into a moving turn',()=>{
  for(const reversed of [false,true]){
    const cars=auroraArrival(),[turn,arrival]=cars;
    const [rear]=terracePair();
    const edge=rear.edge;
    edge.road=arrival.edge.road;
    rear.path.points.unshift(...[
      [-4.2753277,15.1804322,-3.9869997],[-3.9661258,13.1001502,-1.8838642],
      [-3.6535839,11.0220202,.2176369],[-3.3493731,8.9508319,2.3110468],
      [-2.9944405,6.8637842,4.4280602],[-2.6380983,4.7701652,6.551788]
    ].map(([x,z,d])=>({x,z,at:5-11.747727+d,y:0,edge,cap:7})));
    edge.start=rear.path.points[0].at;
    Object.assign(rear,{id:23484,type:'zc31s',speed:1.58165,halfWidth:.8475,halfLength:1.95,
      rearLength:null,trailer:null,at:5-11.747727,ptr:0});
    trafficPose(rear);
    turn.still=arrival.still=7.45;
    cars.push(rear);
    if(reversed)cars.reverse();
    let minimum=arrival.at;
    for(let i=0;i<1200;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      for(const a of cars)for(const b of cars)if(a.id<b.id)assert.ok(!footprintContact(a,b,.035));
      minimum=Math.min(minimum,arrival.at);
      if(turn.at<16)assert.ok(arrival.at<=minimum,'short trip resumed before the turn');
      if(cars.includes(arrival)&&arrival.path.length-arrival.at<.4)cars.splice(cars.indexOf(arrival),1);
      if(!cars.includes(arrival)&&turn.at>27&&rear.at>6)break;
    }
    assert.ok(minimum<10&&minimum>=7);
    assert.ok(!cars.includes(arrival)&&turn.at>27&&rear.at>6);
  }
});

test('an occupied lane behind the short trip prevents reversing to help the right turn',()=>{
  const cars=auroraArrival(),[turn,arrival]=cars;
  const rear={...arrival,id:-1,seat:0,at:5.15};
  trafficPose(rear);
  for(let i=0;i<480;i++){
    advanceTraffic(cars,[rear],{},i/60,1/60);
    assert.equal(arrival.at,10);
    assert.ok(!footprintContact(turn,arrival,.035));
  }
});

// Park Road at Memorial Square, reunion tick 21900. Both vehicles
// have crossed the junction centre, but the bus tail is still turning.
function parkRoad(approach=0){
  const road={id:51865209,rank:5};
  function lane(car,d,coords,turn,dir,fx,fz){
    const edge={road,dir,lane:0,start:0,end:20-d,from:3,to:3+dir,limit:50};
    const out={...edge,road:turn?{id:51570056,rank:5}:road,start:edge.end,from:edge.to,to:edge.to+dir};
    const points=coords.map(([x,z,dist])=>({x,z,y:0,at:20+dist,edge:dist> -d?out:edge,cap:7}));
    const i=points.findIndex(p=>p.at===edge.end);
    points.splice(i+1,0,{...points[i],edge:out});
    out.end=points.at(-1).at;
    const node={id:186495,edge,at:edge.end,point:{x:0,y:0,z:0},width:3.4,rank:5,turn,fx,fz,
      offset:turn?2.668:1.655};
    Object.assign(car,{ptr:0,at:20-approach,pace:1,still:approach?0:7,speed:approach?3:0,
      path:{nodes:[node],signs:[],changes:[],points,edges:[edge,out],length:out.end}});
    trafficPose(car);
    return car;
  }
  const car=lane({id:10211,type:'wrxsti',halfLength:2.32,halfWidth:.8975},1.680008,[
    [-10.492056,-10.656831,-16.562239],[-8.557699,-9.09795,-14.07792],[-6.636182,-7.543767,-11.606541],
    [-4.712877,-5.991147,-9.134754],[-2.790547,-4.425116,-6.655277],[-.8597,-2.846611,-4.161315],
    [1.058209,-1.272284,-1.680008],[2.939406,.319559,.78431],[4.832057,1.912068,3.257812],
    [6.700632,3.509031,5.715832],[8.573733,5.108983,8.179235],[10.435009,6.708252,10.633214],
    [12.309074,8.310982,13.099154],[14.169382,9.907468,15.550585],[36.55,29.13,45]
  ],0,-1,.777466,.628925);
  const bus=lane({id:16869,type:'bus',halfLength:5.75,halfWidth:1.235},1.548012,[
    [11.956494,12.489542,-16.091293],[10.09669,10.892717,-13.640024],[8.222703,9.290053,-11.174185],
    [6.361351,7.69072,-8.720107],[4.488325,6.090833,-6.256804],[2.804064,4.986396,-4.242724],
    [1.49591,4.508553,-2.850029],[.375616,3.845086,-1.548012],[-.675379,4.699457,-.19356],
    [-1.950837,5.457194,1.290002],[-3.482863,6.74121,3.288953],[-5.050238,8.506347,5.64954],
    [-6.644051,10.237763,8.002845],[-8.24223,12.071243,10.435092],[-9.840864,13.90435,12.867356],
    [-11.428178,15.771642,15.318141],[-31.1,38,45]
  ],1,1,-.757681,-.652625);
  return [car,bus];
}

test('a bus clears Park Road without sending the oncoming car back across the junction',()=>{
  for(const [approach,turn] of [[0,0],[8,8],[14,14],[1,3],[1,7],[3,9],[5,11]])for(const reverse of [false,true]){
    const cars=parkRoad(approach),[car,bus]=cars;
    bus.at=20-turn;
    trafficPose(bus);
    if(reverse)cars.reverse();
    const crossings=[];
    for(let i=0;i<1500;i++){
      const from=car.at;
      advanceTraffic(cars,[],{},i/60,1/60,e=>crossings.push(e.id));
      assert.ok(!footprintContact(car,bus,.035));
      assert.ok(from-car.at<=.007501);
      if(from>=car.path.nodes[0].at)assert.ok(car.at>=car.path.nodes[0].at);
      if(car.at>32&&bus.at>32)break;
    }
    assert.ok(car.at>32&&bus.at>32,JSON.stringify({approach,reverse,car:car.at,bus:bus.at}));
    assert.deepEqual(crossings.sort(),approach===0?[]:approach===1?[16869]:[10211,16869]);
  }
});

test('Park Road does not allow a retreat through a control, lane change or blocked space',()=>{
  for(const kind of ['sign','node','lane','closure','player','roundabout','bus-stop','signal']){
    const cars=parkRoad(),[car,bus]=cars,track={},players=[];
    if(kind==='sign')car.path.signs.push({at:18.5,h:{stop:true},served:true});
    if(kind==='node')car.path.nodes.push({...car.path.nodes[0],id:5,at:19.5});
    if(kind==='lane')car.path.changes.push({start:18.5,end:19});
    if(kind==='closure')track.reports={segments:new Map([[Math.min(car.edge.from,car.edge.to),{closed:true}]])};
    if(kind==='roundabout')car.path.nodes[0].circulating=true;
    if(kind==='bus-stop')bus.haltAt=[bus.at];
    if(kind==='signal'){
      const {fx,fz,x,z,at,edge}=car;
      for(const e of car.path.edges){
        const d=at-e.start;
        Object.assign(e,{origin:{x:x-d*fx,z:z-d*fz},fx,fz,length:e.end-e.start});
      }
      Object.assign(bus.path.edges[0],{fx:-fx,fz:-fz});
      track.signalStops=new Map([[edge.road.id,[{controller:0,axes:2,phase:0,fx,fz,sx:x-fx,sz:z-fz}]]]);
    }
    if(kind==='player'){
      const player={...car,id:-1,seat:0,at:14.45};
      trafficPose(player);
      players.push(player);
    }
    for(let tick=0;tick<300;tick++)advanceTraffic(cars,players,track,tick/60,1/60);
    assert.equal(car.at,20,kind);
    assert.equal(bus.at,20,kind);
  }
});

test('an approaching player cancels a Park Road retreat in progress',()=>{
  const cars=parkRoad(),[car,bus]=cars;
  for(let i=0;i<25;i++)advanceTraffic(cars,[],{},i/60,1/60);
  assert.ok(car.at<20&&bus.turnSpace);
  const rear={...car,id:-1,seat:0,at:car.at-5.4};
  trafficPose(rear);
  const from=car.at;
  for(let i=25;i<175;i++){
    advanceTraffic(cars,[rear],{},i/60,1/60);
    assert.equal(car.at,from);
    assert.ok(!footprintContact(rear,car,.5));
  }
  assert.ok(!bus.turnSpace);
});

// Barnard Street, way 26600335, reunion seed 3604040467, tick 17940.
// A window transfer removed both drivers from the trace after 48 s. Keep
// their actual opposing lane centres and distances in a stationary window.
function barnard(){
  const road={id:26600335,rank:5,lanes:2};
  function lane(car,dir,coords){
    const edge={road,dir,lane:0,from:0,to:1,limit:50,start:0,end:coords.at(-1)[2]+15};
    const points=coords.map(([x,z,d])=>({x,z,at:d+15,y:0,edge,cap:7}));
    Object.assign(car,{at:15,ptr:0,pace:1,speed:0,still:7.45,waited:5,reason:'yield',
      path:{points,nodes:[],edges:[edge],length:edge.end,changes:[],signs:[]}});
    trafficPose(car);
    return car;
  }
  const sedan=lane({id:2587,type:'e90323',leaderId:8124,halfLength:2.39,halfWidth:0.9075},1,[
    [15.9499,9.3653,-12.7057],[13.6232,8.8739,-10.3277],[11.2828,8.3399,-7.9272],
    [8.9491,7.7653,-5.5238],[7.0079,7.1089,-3.4746],[5.0585,6.4139,-1.405],
    [3.1374,5.6753,0.6532],[1.7494,4.9055,2.2403],[0.3779,4.0985,3.8316],
    [-0.9829,3.2674,5.4262],[-2.2829,2.3547,7.0146],[-3.5556,1.0629,8.828],
    [-4.7983,-0.2956,10.6692],[-5.9823,-1.6874,12.4964],[-6.9525,-3.3156,14.3918],
    [-7.7617,-5.0447,16.3009],[-8.5383,-6.7922,18.2132],[-9.1911,-8.5547,20.0927],
    [-9.5827,-10.3913,21.9706],[-9.8706,-12.2793,23.8804],[-10.1285,-14.1704,25.789],
    [-10.2852,-16.0403,27.6654],[-10.2391,-17.7746,29.4003],[-10.1505,-19.5133,31.1413]
  ]);
  const truck=lane({id:8124,type:'stocktruck',leaderId:2587,halfLength:6.76,halfWidth:1.245},-1,[
    [-6.5051,-12.7627,-12.6426],[-6.2648,-11.134,-10.9962],[-5.9225,-9.4906,-9.3175],
    [-5.3347,-7.931,-7.6508],[-4.6663,-6.4514,-6.0272],[-3.9912,-4.9863,-4.4141],
    [-3.1767,-3.608,-2.8131],[-2.1862,-2.472,-1.3059],[-1.1673,-1.357,0.2045],
    [-0.1331,-0.2795,1.698],[0.9501,0.4704,3.0155],[2.1229,1.1805,4.3865],
    [3.3093,1.8844,5.766],[4.5171,2.5678,7.1537],[6.2767,3.2396,9.0372],
    [8.0722,3.8797,10.9434],[9.8638,4.4906,12.8363],[12.0779,5.0342,15.1161],
    [14.3122,5.5445,17.408],[16.5831,6.0247,19.729],[18.8992,6.4892,22.0913],
    [21.2275,6.9712,24.469],[23.5568,7.4823,26.8537],[25.3637,7.9635,28.7236],
    [27.185,8.4678,30.6134]
  ]);
  return [sedan,truck];
}
test('a rigid truck and an opposing car clear the Barnard Street bend in either update order',()=>{
  for(const reversed of [false,true])for(const offset of [0,-2.5,2.5,-5,5]){
    const cars=barnard(),[sedan,truck]=cars;
    if(reversed)cars.reverse();
    sedan.at+=offset;
    trafficPose(sedan);
    const start=cars.map(c=>c.at);
    for(let i=0;i<720;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(sedan,truck),'bodies must stay separated');
      if(cars.every((c,j)=>c.at>start[j]+15))break;
    }
    assert.ok(cars.every((c,j)=>c.at>start[j]+15),JSON.stringify({reversed,offset,
      progress:cars.map((c,j)=>[c.id,c.at-start[j],c.reason,c.leaderId])}));
  }
});

test('long rigid axle fitting preserves impact offsets, route station and the full collision box',()=>{
  const [,truck]=barnard();
  const nominal={...truck,type:'e90323'};
  trafficPose(nominal);
  const dx=truck.x-nominal.x,dz=truck.z-nominal.z;
  assert.ok(Math.hypot(dx,dz)>.01&&Math.hypot(dx,dz)<=.250001);
  assert.ok(Math.abs(truck.fx*dx+truck.fz*dz)<1e-8);
  const hit={...truck,impact:{x:-.31,z:.26}};
  trafficPose(hit);
  assert.ok(Math.abs(hit.x-truck.x+.31)<1e-8&&Math.abs(hit.z-truck.z-.26)<1e-8);
  assert.equal(hit.at,15);
  assert.equal(hit.halfLength,6.76);
  assert.equal(hit.halfWidth,1.245);
  for(const p of [truck.path.points[0],truck.path.points.at(-1)]){
    truck.at=p.at;
    trafficPose(truck);
    assert.ok(Math.hypot(truck.x-p.x,truck.z-p.z)<1e-8);
  }
});

// Lambton Quay, seed 1174824705. A motorcycle fits between nodes 44295
// and 45011 while cross traffic holds the second junction.
function lambtonLink(large=false){
  const main={road:{id:328895013,rank:3},dir:1,lane:1,limit:40};
  const link={road:{id:1087098538,rank:3},dir:1,lane:0,limit:40};
  const exit={road:{id:362515215,rank:3},dir:1,lane:1,limit:40};
  const points=[
    [6.13,-10.63,-6.6],[5.06,-9.02,-4.68],[4.20,-7.35,-2.79],[4.01,-5.31,-.74],
    [3.62,-3.45,1.15],[3.36,-1.70,2.93],[3.09,.12,4.76],[2.66,1.96,6.65],
    [1.72,3.93,8.84],[.65,5.82,11.01],[-.4,7.06,12.63],[-1.74,8.01,14.28],
    [-2.7,8.18,15.25],[-3.5,8.24,16.05],[-4.14,7.98,16.74],[-4.65,7.87,17.26],
    [-4.09,6.95,18.34],[-3.78,5.93,19.4],[-3.55,4.55,20.8],[-2.95,2.39,23.04],[-.1,-22,48.6]
  ].map(([x,z,d])=>({x,y:0,z,at:10+d,cap:7,edge:d<6.65?main:d<17.26?link:exit}));
  const nodes=[
    {id:44295,at:16.65,edge:main,point:{x:3.969,y:0,z:2.625},offset:1.44,width:3.4,rank:3,turn:0,fx:-.261,fz:.965},
    {id:45011,at:27.26,edge:link,point:{x:-7.1875,y:0,z:10.111},offset:2.36,width:3.4,rank:3,turn:-1,fx:-.999,fz:-.048}
  ];
  const path={points,nodes,edges:[main,link,exit],changes:[],signs:[],length:points.at(-1).at};
  const v={id:16529,at:10,ptr:0,speed:0,still:45,pace:1,path,
    ...(large?{type:'hiace200',halfLength:2.36,halfWidth:.8475}:{type:'monkey125',halfLength:.8891,halfWidth:.3775})};
  trafficPose(v);
  return v;
}
test('Lambton Quay releases the upstream queue only when the entire waiting body fits between junctions',()=>{
  for(const large of [false,true])for(const occupied of [false,true]){
    const v=lambtonLink(large),events=[];
    const blocker={id:-1,seat:1,x:-7.19,z:10.11,y:0,fx:0,fz:-1,speed:0,halfWidth:.9,halfLength:2.2};
    const players=[blocker];
    if(occupied)players.push({...blocker,id:-2,seat:2,x:0,z:6.6});
    const step=(t,ps)=>advanceTraffic([v],ps,{},t/60,1/60,e=>events.push(e.node));
    for(let t=0;t<600;t++){
      step(t,players);
      for(const p of players)assert.ok(!footprintContact(v,p,.035));
    }
    if(large||occupied)assert.deepEqual(events,[]);
    else{
      assert.deepEqual(events,[44295]);
      assert.equal(v.speed,0);
      for(const n of v.path.nodes)assert.ok(Math.hypot(v.x-n.point.x,v.z-n.point.z)>n.width+v.halfLength);
    }
    for(let t=600;t<1080;t++)step(t,[]);
    assert.deepEqual(events,[44295,45011]);
  }
});

test('a short link taken while the first junction is blocked cannot be claimed later from a stale check',()=>{
  const v=lambtonLink(),events=[];
  const post=(n,seat)=>({...n.point,x:n.point.x-2,id:-seat,seat,fx:1,fz:0,speed:0,halfLength:1,halfWidth:.5});
  const first=post(v.path.nodes[0],1),next=post(v.path.nodes[1],2);
  const occupied={...first,id:-3,seat:3,x:1.8,z:7,fx:0,fz:1,halfLength:2.3,halfWidth:1};
  function step(players,count){
    for(let i=0;i<count;i++)advanceTraffic([v],players,{},i/60,1/60,e=>events.push(e.node));
  }
  step([first,next],60);
  assert.equal(v.at,10);
  step([next,occupied],300);
  assert.deepEqual(events,[]);
  assert.ok(v.at<10.1);
  step([next],420);
  assert.deepEqual(events,[44295]);
  step([],480);
  assert.deepEqual(events,[44295,45011]);
});

// Huia Place, seed 3604040467, tick 3960. The small car's journey
// terminates three metres ahead on a separate way, before the shared node.
function huia(start=0,loop=false){
  function lane(c,coords,split,ids){
    const edges=ids.map(id=>({road:{id,rank:5},dir:1,lane:0,limit:30}));
    const points=coords.map(([x,z,d],i)=>({x,z,at:15+d,y:4,edge:edges[+(i>split)],cap:7}));
    edges[0].start=points[0].at;
    edges.at(-1).end=points.at(-1).at;
    const nodes=[];
    if(edges.length===2){
      const edge=edges[0],at=points[split].at;
      edge.end=edges[1].start=at;
      points.splice(split+1,0,{...points[split],edge:edges[1]});
      nodes.push({id:123415,edge,at,width:3.4,point:{x:3.78125,y:4,z:-.30859},
        turn:1,fx:.198824,fz:-.980035,rank:5,offset:2.014});
    }
    Object.assign(c,{at:15-start,ptr:0,pace:1,still:start?0:7,speed:start?3:0,
      reason:start?'':'yield',path:{nodes,points,edges,changes:[],signs:[],length:edges.at(-1).end}});
    trafficPose(c);
    return c;
  }
  const truck=lane({id:2638,leaderId:2131,type:'milktruck',halfLength:6.76,halfWidth:1.245},[
    [-.198,10.912,-10.016],[.267,8.601,-7.658],[.724,6.291,-5.304],[1.043,4.064,-3.053],
    [1.311,1.928,-.901],[1.691,-.137,1.199],[1.578,-1.471,2.538],[1.526,-2.914,3.981],
    [1.368,-4.053,5.132],[1.186,-5.306,6.398],[.109,-7.389,8.742],[-.996,-9.233,10.892],
    [-2.09,-11.013,12.981],[-2.944,-12.587,14.772],[-3.41,-14.047,16.305],[-3.408,-15.447,17.704],
    [-2.985,-16.813,19.135],[-2.141,-17.972,20.569],[-.998,-18.776,21.966],[.337,-19.203,23.368],
    [1.822,-19.127,24.855],[3.25,-18.626,26.368],[4.297,-17.619,27.821],[5.061,-16.31,29.336],
    [5.448,-15,30.702],[5.439,-13.286,32.416],[5.25,-11.566,34.146],[4.934,-9.858,35.884],
    [4.433,-8.063,37.747],[3.863,-6.255,39.642],[3.3,-4.442,41.541]
  ],5,[1429645978,1429645980]);
  const car=lane({id:2131,leaderId:2638,type:'zc31s',halfLength:1.95,halfWidth:.8475},[
    [4.297,-17.619,-10.678],[5.061,-16.31,-9.163],[5.448,-15,-7.798],[5.439,-13.286,-6.083],
    [5.25,-11.566,-4.353],[4.934,-9.858,-2.616],[4.433,-8.063,-.752],[3.863,-6.255,1.143],[3.3,-4.442,3.042]
  ],8,[1429645979]);
  if(loop){
    // Both routes follow the same block. In the full capture the Swift
    // has already crossed 123415, 37.30 m before its current position.
    const delta=38.499059387;
    const outgoing={...truck.path.edges[1],end:car.path.points[0].at+delta};
    const prefix=truck.path.points.filter(p=>p.at<outgoing.end-.01)
      .map(p=>p.edge===truck.path.edges[1]?{...p,edge:outgoing}:p);
    const points=prefix.concat(car.path.points.map(p=>({...p,at:p.at+delta})));
    const edge=car.edge;
    car.at+=delta;
    car.path={...car.path,points,nodes:truck.path.nodes.map(n=>({...n})),
      edges:[truck.path.edges[0],outgoing,edge],length:points.at(-1).at};
    edge.start+=delta;edge.end+=delta;
    trafficPose(car);
  }
  return {car,truck};
}

test('a Huia Place arrival leaves space for a tanker even without a common route node',()=>{
  for(const start of [0,6])for(const reverse of [false,true]){
    const {car,truck}=huia(start),cars=reverse?[car,truck]:[truck,car];
    const crossings=[];
    let closest=car.at,backed=0;
    for(let tick=0;tick<1200;tick++){
      const prev=car.at;
      advanceTraffic(cars,[],{},tick/60,1/60,e=>crossings.push(e.node));
      assert.ok(!footprintContact(car,truck),'body overlap at '+tick);
      assert.ok(prev-car.at<=.01,'retreated too fast');
      backed+=Math.max(0,prev-car.at);
      closest=Math.min(closest,car.at);
      if(car.at>=car.path.length-.4&&truck.at>28)break;
    }
    assert.ok(car.at>=car.path.length-.4&&truck.at>28,
      JSON.stringify({start,reverse,truck:truck.at,car:car.at,closest}));
    assert.ok(start?backed===0:backed>0&&backed<=3);
    assert.deepEqual(crossings,[123415]);
  }
});

test('a previous Huia Place crossing does not disqualify an arrival on the return arm',()=>{
  for(const start of [0,6])for(const reverse of [false,true]){
    const {car,truck}=huia(start,true),cars=reverse?[car,truck]:[truck,car];
    const crossings=[];
    let backed=0;
    for(let tick=0;tick<1500;tick++){
      const before=car.at;
      advanceTraffic(cars,[],{},tick/60,1/60,e=>crossings.push([e.id,e.node]));
      if(cars.includes(car))assert.ok(!footprintContact(car,truck));
      backed+=Math.max(0,before-car.at);
      if(cars.includes(car)&&car.path.length-car.at<.4)cars.splice(cars.indexOf(car),1);
      if(!cars.includes(car)&&truck.at>28)break;
    }
    assert.ok(!cars.includes(car)&&truck.at>28,JSON.stringify({start,reverse,truck:truck.at,car:car.at}));
    assert.ok(start?backed===0:backed>0&&backed<=3);
    assert.deepEqual(crossings,[[2638,123415]]);
  }
});

test('a current or upcoming visit still reserves the shared junction',()=>{
  for(const distance of [-3,1]){
    const {car,truck}=huia(0,true);
    car.path.nodes.push({...truck.path.nodes[0],edge:car.edge,at:car.at+distance,turn:0,fx:car.fx,fz:car.fz});
    const before=car.at;
    for(let i=0;i<60;i++)advanceTraffic([truck,car],[],{},i/60,1/60);
    assert.ok(car.at>=before);
    assert.equal(car.backTo,null);
  }
});

test('a wedged arrival cannot reverse across a junction, another vehicle or a player',()=>{
  for(const kind of ['node','npc','player']){
    const {car,truck}=huia();
    const cars=[truck,car],players=[];
    const rear={...car,id:999,at:car.at-4.7,haltAt:[car.at-4.7],haltUntil:100};
    trafficPose(rear);
    if(kind==='node')car.path.nodes.push({id:1,at:car.at-.75,edge:car.edge,point:rear,width:2,turn:0,fx:car.fx,fz:car.fz});
    if(kind==='npc')cars.push(rear);
    if(kind==='player')players.push({...rear,seat:0,id:-1});
    for(let tick=0;tick<240;tick++)advanceTraffic(cars,players,{},tick/60,1/60);
    assert.equal(car.at,15,kind);
    assert.ok(!footprintContact(car,truck));
  }
});

// The Terrace joins the outer lane of Bowen Street at an acute angle.
// The following car used to enter while the bus waited for the first car.
function bowenMerge(busBack,mainBack,speed){
  const terrace={id:165375278,rank:3},bowen={id:412602258,rank:3};
  function approach(car,turn,distance,coords){
    const road=turn?terrace:bowen;
    const edge={road,dir:1,lane:0,start:0,end:40,from:1,to:2,limit:50};
    const out={...edge,road:bowen,from:2,to:3,start:40,end:140};
    const points=coords.map(([x,z,d])=>({x,z,y:0,at:40+d,edge:d>0?out:edge,cap:7}));
    // Continue the exit past the recording so the first car can leave.
    points.push({x:-96,z:-25,y:0,at:140,edge:out,cap:7});
    const corner=points.find(p=>p.at===40);
    points.splice(points.indexOf(corner)+1,0,{...corner,edge:out});
    const node={id:43922,at:40,point:{x:0,z:0,y:0},edge,turn,rank:3,width:5.05,
      fx:turn?-.695158:-.968953,fz:turn?-.718857:-.247243,offset:turn?2.395:3.354};
    Object.assign(car,{at:40-distance,ptr:0,still:0,waited:0,speed,pace:1,
      path:{points,nodes:[node],edges:[edge,out],length:out.end,signs:[],changes:[]}});
    trafficPose(car);
    return car;
  }
  const turn=[
    [19.6491,27.8906,-34.308],[18.8627,25.6001,-31.8862],[18.0403,23.3163,-29.4589],
    [17.3151,21.9572,-27.9184],[16.5755,20.5957,-26.369],[15.8469,19.2387,-24.8287],
    [15.1044,17.8861,-23.2858],[13.7208,15.8993,-20.8647],[12.3237,13.9363,-18.4553],
    [10.8606,12.0108,-16.0369],[9.3806,10.1076,-13.626],[8.0879,8.6439,-11.6731],
    [6.7937,7.1793,-9.7187],[5.4887,5.7127,-7.7556],[4.1097,4.2973,-5.7795],
    [2.2469,3.5118,-3.7578],[0.4478,2.8095,-1.8266],[-1.2545,2.1475,0.0],
    [-1.9493,2.0521,0.7013],[-3.9536,1.889,2.7123],[-5.8565,1.7479,4.6204],
    [-7.4911,1.4129,6.2889],[-9.2765,0.8989,8.1468],[-11.0618,0.3847,10.0047],
    [-12.8215,-0.1414,11.8413],[-14.5708,-0.6716,13.6693],[-16.3313,-1.2212,15.5135],
    [-18.119,-1.823,17.3999],[-19.9186,-2.4339,19.3003],[-21.6864,-3.0304,21.166]
  ];
  const straight=[
    [26.7283,16.1091,-34.1128],[27.1637,13.9197,-31.8806],[26.895,12.2454,-30.1849],
    [26.4255,11.0584,-28.9084],[26.2371,10.1372,-27.9681],[25.0889,10.0544,-26.817],
    [24.1176,9.7527,-25.7999],[23.2095,9.3893,-24.8218],[21.4779,8.9549,-23.0366],
    [19.301,8.3723,-20.783],[17.7714,7.9909,-19.2066],[16.2397,7.6087,-17.6279],
    [14.3594,7.1225,-15.6857],[12.4571,6.6365,-13.7224],[10.5615,6.1582,-11.7674],
    [8.6554,5.6742,-9.8008],[6.7644,5.1935,-7.8496],[4.8564,4.7061,-5.8804],
    [2.9589,4.2152,-3.9204],[1.0584,3.7389,-1.9611],[-0.84,3.247,0.0],
    [-1.5424,3.0299,0.7352],[-3.6373,2.4848,2.8998],[-5.7324,1.9397,5.0647],
    [-7.4911,1.4129,6.9006],[-9.2765,0.8989,8.7585],[-11.0618,0.3847,10.6164],
    [-12.8215,-0.1414,12.453],[-14.5708,-0.6716,14.2809],[-16.3313,-1.2212,16.1252],
    [-18.119,-1.823,18.0115],[-19.9186,-2.4339,19.912],[-21.6864,-3.0304,21.7777]
  ];
  return [
    approach({id:14938,type:'bus',halfLength:5.75,halfWidth:1.235},1,15.73+busBack,turn),
    approach({id:12233,type:'gtir',halfLength:2.03,halfWidth:.845},0,11.198+mainBack,straight),
    approach({id:14029,type:'e87120i',halfLength:2.158,halfWidth:.874},0,17.09+mainBack,straight)
  ];
}

// Two cars stopped at the same merge in the four-seat run at tick 23400.
// The through lane has just over 5 cm to clear the stationary turning car.
function bowenQueue(){
  const cars=bowenMerge(0,0,0);
  const poses=[
    [5479,'zc31s',1.95,.8475,11.15983154],
    [4176,'dc5',2.21,.865,9.165],
    [7195,'zc31s',1.95,.8475,15.42927905]
  ];
  for(const [i,c] of cars.entries()){
    const [id,type,halfLength,halfWidth,distance]=poses[i];
    Object.assign(c,{id,type,halfLength,halfWidth,at:40-distance});
    trafficPose(c);
  }
  return cars;
}

test('passenger cars reaching the Bowen Street taper clear the junction in either update order',()=>{
  for(const reversed of [false,true])for(const [speed,turnBack,straightBack] of [
    [0,0,0],[0,.2,-.05],[0,.5,-.05],[3,0,0],[3,.5,0],[6,.1,0],[6,2,3],[0,0,2],[3,.5,2],
    [0,-.035,0],[0,-.035,1.4],[0,0,1.6],[3,.05,1.6]
  ]){
    const cars=bowenQueue(),[turn]=cars,order=[];
    for(const c of cars){
      c.at-=c===turn?turnBack:straightBack;
      c.speed=speed;
      trafficPose(c);
    }
    if(reversed)cars.reverse();
    for(let tick=0;tick<1200;tick++){
      advanceTraffic(cars,[],{},tick/60,1/60,e=>order.push(e.id));
      for(const [i,c] of cars.entries())for(const b of cars.slice(i+1))assert.ok(!footprintContact(c,b,.035));
      if(cars.every(c=>c.at>52))break;
    }
    assert.ok(cars.every(c=>c.at>52),JSON.stringify({speed,turnBack,straightBack,
      cars:cars.map(c=>[c.id,c.at,c.reason,c.leaderId])}));
    if(straightBack<=0)assert.equal(order[0],4176);
    assert.deepEqual(order.toSorted(),[4176,5479,7195]);
  }
});

test('a tight merge checks the whole sweep with the same clearance as a normal step',()=>{
  for(const wider of [.018,.022]){
    const cars=bowenQueue(),[turn,through]=cars;
    through.halfWidth+=wider;
    const start=through.at,probe={...through,at:start+2.95};
    trafficPose(probe);
    assert.ok(!footprintContact(turn,through,.035));
    const blocked=!!footprintContact(turn,probe,.035);
    assert.equal(blocked,wider===.022);
    for(let i=0;i<480;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(turn,through,.035));
    }
    if(blocked)assert.ok(through.at<40&&Math.abs(through.at-start)<5,
      'blocked merge may only creep past, never clear at speed');
    else assert.ok(through.at>40);
  }
});

test('the merge clearance respects a red light and a stopped player',()=>{
  for(const block of ['red','player']){
    const cars=bowenQueue(),[turn,through]=cars;
    assert.ok(!footprintContact(turn,through,.035));
    const at=through.at,start=turn.at;
    const player={...through,id:-1,seat:0,at:at+7};
    trafficPose(player);
    const {fx,fz,x,z}=through;
    for(const car of cars)for(const edge of car.path.edges){
      const d=edge.start-at;
      Object.assign(edge,{origin:{x:x+fx*d,z:z+fz*d},fx,fz,length:edge.end-edge.start});
    }
    const d=through.halfLength+.65;
    const h={controller:0,axes:2,phase:1,fx,fz,sx:x+fx*d,sz:z+fz*d};
    const track=block==='red'?{signalStops:new Map([[through.edge.road.id,[h]]])}:{};
    for(let tick=0;tick<360;tick++){
      advanceTraffic(cars,block==='player'?[player]:[],track,tick/60,1/60);
      assert.ok(Math.abs(through.at-at)<1e-6,block);
      assert.ok(Math.abs(turn.at-start)<.05,block);
      assert.ok(!footprintContact(turn,through,.035));
    }
  }
});

test('the tight merge sweep is invalidated when the waiting driver moves',()=>{
  for(const speed of [.05,1]){
    const cars=bowenQueue(),[turn,through]=cars;
    for(let tick=0;tick<95;tick++)advanceTraffic(cars,[],{},tick/60,1/60);
    assert.ok(through.at>30.835&&through.clearUntil>through.at);
    turn.speed=speed;
    advanceTraffic(cars,[],{},95/60,1/60);
    assert.ok(!(through.clearUntil>through.at));
    assert.ok(!footprintContact(turn,through,.035));
  }
});

test('a bus and two mainline cars take turns at the Bowen Street merge without trapping a second driver',()=>{
  for(const reversed of [false,true])for(const [a,b,v] of [[0,0,0],[0,2,5],[2,4,0],[8,8,5],[12,4,5],[4,12,5]]){
    const cars=bowenMerge(a,b,v);
    if(reversed)cars.reverse();
    const order=[];
    for(let i=0;i<1200;i++){
      advanceTraffic(cars,[],{},i/60,1/60,e=>order.push(e.id));
      for(const [j,c] of cars.entries())for(const other of cars.slice(j+1))assert.ok(!footprintContact(c,other));
      if(cars.every(c=>c.at>52))break;
    }
    assert.ok(cars.every(c=>c.at>52),JSON.stringify({a,b,v,reversed,order,
      rows:cars.map(c=>[c.id,c.at,c.reason,c.leaderId])}));
    assert.equal(new Set(order).size,3);
    assert.ok(order.indexOf(12233)<order.indexOf(14029));
  }
});

test('the merge reservation respects a bus dwell, and releases traffic after the bus departs',()=>{
  const cars=bowenMerge(0,0,0),[bus]=cars;
  const start=bus.at;
  bus.haltAt=[start];
  const order=[];
  for(let i=0;i<1800;i++){
    advanceTraffic(cars,[],{},i/60,1/60,e=>order.push(e.id));
    if(i<600)assert.equal(bus.at,start);
    for(const [j,c] of cars.entries())for(const other of cars.slice(j+1))assert.ok(!footprintContact(c,other));
    if(cars.every(c=>c.at>52))break;
  }
  assert.equal(bus.haltAt.length,0);
  assert.equal(order[0],12233);
  assert.equal(new Set(order).size,3);
  assert.ok(cars.every(c=>c.at>52));
});

// Lambton Quay, two separate OSM ways. A tractor has almost finished
// turning, but its bogie has not passed the oncoming car's front corner.
function lambtonRig(back=0){
  function lane(car,way,coords){
    const edge={road:{id:way,rank:3},dir:1,lane:1,start:0,end:50,limit:50};
    const points=coords.map(([x,z,d])=>({x,z,at:d+20,y:0,cap:7,edge}));
    Object.assign(car,{ptr:0,still:0,waited:0,speed:0,pace:1,
      path:{points,nodes:[],edges:[edge],signs:[],changes:[],length:points.at(-1).at}});
    trafficPose(car);
    return car;
  }
  const truck=lane({id:13219,type:'fp1640',at:20,halfLength:3.27,halfWidth:1.245,rearLength:12.92,
    trailer:{px:-.9458199553,pz:-3.503337548,heading:-3.03641532,yaw:-2.761113926,travel:54.1656}},362515215,[
    [-0.037678,4.465959,-9.671192],[-0.331833,3.154716,-8.32736],
    [-0.454655,1.288233,-6.45684],[-0.625883,-0.565984,-4.594734],
    [-0.826294,-2.411725,-2.738144],[-1.027534,-4.253706,-0.885203],
    [-1.216919,-6.097273,0.968066],[-1.419092,-7.939702,2.821554],
    [-1.621324,-9.78302,4.675933],[-1.81058,-11.62463,6.527242],
    [-2.011949,-13.468566,8.38214],[-2.211581,-15.30889,10.233261],
    [-2.402902,-17.153271,12.087538],[-2.603902,-18.995181,13.940383],
    [-2.796238,-20.836814,15.792032],[-2.979824,-22.577147,17.542022],
    [-3.167296,-24.317425,19.292368],[-3.3519,-26.057733,21.04244],
    [-3.528122,-27.796899,22.79051],[-3.715622,-29.537133,24.540816]
  ]);
  const car=lane({id:9597,type:'s2000',at:20-back,halfLength:2.135,halfWidth:.875},328895013,[
    [3.040643,-7.548709,-8.348236],[3.195322,-5.681394,-6.474526],
    [3.340551,-3.814385,-4.601877],[3.494109,-1.945075,-2.726271],
    [3.651428,-0.076547,-0.851132],[3.801669,1.79425,1.025688],
    [3.958421,3.66253,2.900532],[4.128918,5.653564,4.898854],
    [4.239985,7.614579,6.863011],[4.347096,9.574568,8.825924],
    [4.456424,11.531543,10.785951],[4.446958,13.619175,12.873604],
    [4.33882,15.63894,14.896262],[4.202506,17.649799,16.911737],
    [4.013906,19.692365,18.962991],[3.618893,21.551497,20.863624],
    [3.202598,23.387165,22.745904],[2.788546,25.224622,24.629435]
  ]);
  return [truck,car];
}

test('an angled trailer reserves its tail on the opposite carriageway before the oncoming car reaches it',()=>{
  for(const back of [.5,1,2,3,5])for(const reverse of [false,true]){
    const cars=lambtonRig(back),[truck,car]=cars;
    if(reverse)cars.reverse();
    car.speed=5;
    truck.speed=2;
    for(let i=0;i<720;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(truck,car,.035));
      if(truck.at>35&&car.at>35)break;
    }
    assert.ok(truck.at>35&&car.at>35,JSON.stringify({back,reverse,truck:truck.at,car:car.at}));
  }
});

test('a stopped articulated pair only creeps past a clear swept path and keeps the opposing driver still',()=>{
  for(const reverse of [false,true]){
    const cars=lambtonRig(),[truck,car]=cars;
    if(reverse)cars.reverse();
    for(let i=0;i<1200;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(truck,car,.01));
      if(footprintContact(truck,car,.035)){
        assert.ok(truck.speed<=.5);
        assert.equal(car.speed,0);
      }
      if(truck.at>35&&car.at>35)break;
    }
    assert.ok(truck.at>35&&car.at>35,JSON.stringify({reverse,truck:truck.at,car:car.at}));
  }
});

test('a stopped vehicle in the tractor exit and inadequate clearance both prevent a close pass',()=>{
  for(const blocked of [true,false]){
    const cars=lambtonRig(),[truck,car]=cars;
    const player={...truck,id:-1,type:'s2000',halfLength:2.135,halfWidth:.875,at:28,trailer:null};
    trafficPose(player);
    if(!blocked){
      car.halfWidth+=.012;
      assert.ok(!footprintContact(truck,car));
    }
    for(let i=0;i<480;i++){
      advanceTraffic(cars,blocked?[player]:[],{},i/60,1/60);
      assert.ok(!footprintContact(truck,car));
      if(blocked)assert.ok(!footprintContact(truck,player));
    }
    assert.equal(truck.at,20);
    assert.equal(car.at,20);
  }
});

// Bowen Street, 60 s into the stopped pair at tick 30480. Advancing
// the tractor swings the trailer toward the E90. Only the E90 can go.
function bowenTail(){
  const road={id:76492292,rank:3};
  function lane(car,dir,coords){
    const edge={road,dir,lane:dir>0?0:1,limit:50,from:dir,to:dir*2,start:0,end:40};
    const points=coords.map(([x,z,d])=>({x,z,at:d+10,y:0,cap:7,edge}));
    Object.assign(car,{ptr:0,still:0,waited:0,speed:0,pace:1,at:10,
      path:{points,nodes:[],edges:[edge],signs:[],changes:[],length:points.at(-1).at}});
    trafficPose(car);
    return car;
  }
  const car=lane({id:7715,type:'e90',halfWidth:.9085,halfLength:2.385},1,[
    [4.4658000,4.9032966,-6.5815224],[3.5938604,3.6734931,-5.0739762],[2.6072027,2.4161274,-3.4757079],
    [1.4146797,1.1623566,-1.7453748],[.1775081,.1917049,-.1728742],[-1.1378647,-.7387314,1.4383109],
    [-2.4627871,-1.5930936,3.0148115],[-4.1540885,-2.4666464,4.9183857],[-5.9043413,-3.2619483,6.8408555],
    [-7.9633275,-4.0087872,9.0311049],[-10.0844178,-4.6998508,11.2619327],[-11.9373303,-5.1822343,13.1766073],
    [-13.8419667,-5.6430836,15.1362047],[-15.6311692,-6.0381440,16.9685033],[-38,-10,40]
  ]);
  const truck=lane({id:10397,type:'fp1640',halfLength:3.27,halfWidth:1.245,rearLength:12.92,
    trailer:{px:7.392339333,pz:3.040298763,heading:.471384013,yaw:.899139804,travel:63.95855}},-1,[
    [3.6756582,-1.3321213,-7.3695557],[5.0634973,.1137242,-5.3654183],[6.3026258,1.6742349,-3.3727736],
    [7.3628727,3.1882416,-1.5244393],[8.3159680,4.8048358,.3521980],[8.9129394,6.3411846,2.0004524],
    [9.4953767,7.8977687,3.6624353],[10.0573685,9.4612469,5.3238500],[10.4244935,10.9701421,6.8767651],
    [10.7260928,12.5022989,8.4383242],[11.0372789,14.0372394,10.0044912],[11.3358935,15.5734246,11.5694307],
    [11.5858752,17.4360705,13.4487765],[11.8406134,19.3020385,15.3320524],[14,44,40]
  ]);
  return [car,truck];
}

test('a stopped car can pass an articulated tail on Bowen Street while the tractor stays still',()=>{
  for(const reversed of [false,true]){
    const cars=bowenTail(),[car,truck]=cars;
    if(reversed)cars.reverse();
    assert.ok(!footprintContact(car,truck,.035));
    for(let i=0;i<1500;i++){
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(!footprintContact(car,truck,.01));
      if(footprintContact(car,truck,.035)){
        assert.ok(car.speed<=.45);
        assert.equal(truck.at,10);
      }
      if(car.at>22&&truck.at>22)break;
    }
    assert.ok(car.at>22&&truck.at>22,JSON.stringify(cars.map(c=>[c.id,c.at,c.reason,c.leaderId])));
  }
});

function bowenTailQueue(){
  const [car,truck]=bowenTail(),at=22;
  const points=[
    [8.5029179,19.7427582,-10.2665263],[8.2522509,17.9065948,-8.4133318],[8.0063528,16.0720253,-6.562356],
    [7.7196544,14.6097877,-5.0722773],[7.4243736,13.1603977,-3.5931146],[7.1404381,11.7113733,-2.1165337],
    [6.8095445,10.3478601,-.7134447],[6.3016489,8.9629197,.7616884],[5.7908382,7.6009178,2.2163281],
    [5.2928057,6.2863666,3.6220597]
  ].map(([x,z,d])=>({x,z,at:at+d,y:0,cap:7,edge:car.edge}));
  points.push(...car.path.points.map(p=>({...p,at:p.at-10+at+11.8150476})));
  const second={...car,id:3539,type:'zc31s',halfLength:1.95,halfWidth:.8475,at,ptr:0,
    path:{...car.path,points,nodes:[],length:points.at(-1).at}};
  trafficPose(second);
  return [car,truck,second];
}

test('the next Bowen Street car leaves room for the articulated tail to finish the bend',()=>{
  for(const reversed of [false,true]){
    const cars=bowenTailQueue(),[car,truck,second]=cars;
    if(reversed)cars.reverse();
    let min=second.at;
    for(let i=0;i<2700;i++){
      const before=second.at;
      advanceTraffic(cars,[],{},i/60,1/60);
      assert.ok(before-second.at<=.45/60+1e-8);
      min=Math.min(min,second.at);
      for(const [j,c] of cars.entries())for(const b of cars.slice(j+1))assert.ok(!footprintContact(c,b,.01));
      if(car.at>22&&truck.at>22&&second.at>34)break;
    }
    assert.ok(min>=17.5);
    assert.ok(car.at>22&&truck.at>22&&second.at>34,JSON.stringify(cars.map(c=>[c.id,c.at,c.reason,c.leaderId])));
  }
});

test('the second car cannot back across a player, a lane change or a control point to free a trailer',()=>{
  for(const kind of ['player','sign','signal','lane','node']){
    const cars=bowenTailQueue(),[,,second]=cars;
    const rear={...second,id:-1,seat:0,at:16};
    trafficPose(rear);
    if(kind==='sign')second.path.signs=[{at:19,h:{stop:true},served:true}];
    if(kind==='node')second.path.nodes=[{id:3,at:19,point:rear,width:2,turn:0,fx:rear.fx,fz:rear.fz,edge:rear.edge}];
    if(kind==='lane')second.path.changes=[{start:16,end:20}];
    const track={};
    if(kind==='signal'){
      const {fx,fz,x,z,at}=second;
      Object.assign(second.edge,{origin:{x:x-at*fx,z:z-at*fz},fx,fz,length:40});
      Object.assign(cars[1].edge,{fx:-fx,fz:-fz});
      const signal={controller:0,axes:2,phase:0,fx,fz,sx:x-3*fx,sz:z-3*fz};
      track.signalStops=new Map([[second.edge.road.id,[signal]]]);
    }
    for(let i=0;i<1500;i++){
      advanceTraffic(cars,kind==='player'?[rear]:[],track,i/60,1/60);
      assert.ok(second.at>=22,kind);
    }
  }
});

test('a late arrival behind the queue cancels an active reverse manoeuvre',()=>{
  const cars=bowenTailQueue(),[,truck,second]=cars;
  for(let i=0;i<1500&&second.at>21.5;i++)advanceTraffic(cars,[],{},i/60,1/60);
  assert.ok(truck.turnSpace&&second.at<22);
  const rear={...second,id:-1,seat:0,at:16};
  trafficPose(rear);
  const start=second.at;
  for(let i=0;i<240;i++){
    advanceTraffic(cars,[rear],{},25+i/60,1/60);
    assert.equal(second.at,start);
    assert.ok(!footprintContact(second,rear,.5));
  }
  assert.ok(!truck.turnSpace);
});

test('a car cannot squeeze past a trailer into a player, a closure or an inadequate gap',()=>{
  for(const blocked of ['player','closure','clearance']){
    const cars=bowenTail(),[car,truck]=cars;
    const player={...car,id:-1,seat:0,at:16};
    trafficPose(player);
    if(blocked==='clearance')car.halfWidth+=.01;
    const track=blocked==='closure'?{reports:{segments:new Map([[car.edge.from,{closed:true}]])}}:{};
    for(let i=0;i<360;i++)advanceTraffic(cars,blocked==='player'?[player]:[],track,i/60,1/60);
    assert.equal(car.at,10,blocked);
    assert.equal(truck.at,10,blocked);
    assert.ok(!footprintContact(car,truck));
  }
});

test('the trailer crawl is cancelled when a stopped driver becomes a moving obstacle',()=>{
  const cars=lambtonRig(),[truck,car]=cars;
  for(let i=0;i<150;i++)advanceTraffic(cars,[],{},i/60,1/60);
  assert.ok(truck.at>20&&truck.speed>0);
  car.speed=1;
  const before=truck.at;
  advanceTraffic(cars,[],{},3,1/60);
  assert.equal(truck.at,before);
  assert.equal(truck.speed,0);
  assert.ok(!footprintContact(truck,car));
});

// W20, 44580. The motorcycle is already at the reserved setback.
// Its centre projects onto the turning car's lane, but the swept bodies
// can pass without either vehicle backing up.
function auroraMotorcycle(){
  const pair=auroraArrival(),[turn,rider]=pair;
  turn.at=15-5.04276856748;
  Object.assign(rider,{type:'cf450sr',halfLength:1.0146,halfWidth:.3575,
    at:rider.path.length-1,reason:'yield',leaderId:turn.id});
  for(const c of pair){c.still=c.waited=7;trafficPose(c)}
  return pair;
}

test('the Aurora Terrace right turn clears a stationary motorcycle at its arrival setback',()=>{
  for(const reverse of [false,true])for(const extra of [false,true]){
    const cars=auroraMotorcycle(),[turn,rider]=cars,events=[],start=rider.at;
    if(extra){
      const rear={...turn,id:3,at:turn.at-7};
      trafficPose(rear);cars.push(rear);
    }
    if(reverse)cars.reverse();
    let arrived=false;
    for(let i=0;i<1800;i++){
      advanceTraffic(cars,[],{},i/60,1/60,e=>events.push(e.id));
      for(const a of cars)for(const b of cars)if(a.id<b.id)assert.ok(!footprintContact(a,b,.035));
      if(turn.at<16)assert.equal(rider.at,start,'rider left the reservation before the turn cleared');
      if(!arrived&&rider.path.length-rider.at<.4){arrived=true;cars.splice(cars.indexOf(rider),1)}
      if(arrived&&cars.every(c=>c.at>27))break;
    }
    assert.ok(arrived&&cars.every(c=>c.at>27),JSON.stringify(cars.map(c=>[c.at,c.reason,c.leaderId])));
    assert.deepEqual(events,extra?[turn.id,3]:[turn.id]);
  }
});

test('the arrival pass rechecks the traffic signal, closure, player and stationary partner',()=>{
  for(const kind of ['red','closure','player','motion','impact']){
    const cars=auroraMotorcycle(),[turn,rider]=cars,players=[];
    advanceTraffic(cars,players,{},0,1/60);
    assert.ok(turn.mergePass&&turn.clearPast===rider.id);
    const start=turn.at,edge=turn.edge;
    let track={};
    if(kind==='closure'){
      edge.from=470;edge.to=471;
      track={reports:{segments:new Map([[470,{closed:true}]])}};
    }
    if(kind==='red'){
      const {x,z,fx,fz}=turn,d=turn.halfLength+.65;
      Object.assign(edge,{origin:{x:x-fx*start,z:z-fz*start},fx,fz,length:edge.end});
      const h={controller:0,axes:2,phase:1,fx,fz,sx:x+fx*d,sz:z+fz*d};
      track={signalStops:new Map([[edge.road.id,[h]]])};
    }
    if(kind==='player'){
      const player={...turn,id:-1,seat:1,at:turn.at+5.2,speed:0};
      trafficPose(player);
      assert.ok(!footprintContact(turn,player));
      players.push(player);
    }
    if(kind==='motion')rider.speed=1;
    if(kind==='impact')rider.impact={x:0,z:0,vx:0,vz:0};
    for(let i=1;i<=(['motion','impact'].includes(kind)?1:120);i++){
      advanceTraffic(cars,players,track,i/60,1/60);
      assert.ok(!footprintContact(turn,rider,.035));
      for(const player of players)assert.ok(!footprintContact(turn,player,.035));
    }
    if(['motion','impact'].includes(kind))assert.ok(!turn.mergePass,kind);
    else assert.ok(turn.at-start<1e-6,kind+' '+(turn.at-start));
  }
});
