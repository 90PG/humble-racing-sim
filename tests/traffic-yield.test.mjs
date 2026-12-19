import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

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
