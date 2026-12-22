import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createResidentTraffic} from '../server/resident-traffic.mjs';
const graph={version:1,edges:[{id:0,way:1,from:0,to:1,x:0,z:0,endX:100,endZ:0,speed:10,length:100,zone:'a',signal:true},{id:1,way:2,from:1,to:0,x:100,z:0,endX:0,endZ:0,speed:10,length:100,zone:'a',service:'fuel'}]};
test('zero-player simulation restores exactly with fractional time',()=>{const a=createResidentTraffic(graph,{count:20,seed:7});a.advance(12.5);const b=createResidentTraffic(graph,{state:a.save()});a.advance(24.5);b.advance(24.5);assert.deepEqual(a.save(),b.save());assert.equal(a.stats().seconds,37);assert.ok(a.near(50,0,100).length);});
test('queued traffic progresses and large population advances',()=>{const a=createResidentTraffic(graph,{count:20});a.advance(10);assert.equal(a.stats().count,20);assert.ok(a.save().vehicles.some(v=>v.speed>0));});
test('entry occupancy prevents overlap and dead ends restart trips',()=>{
 const g={version:1,edges:[{...graph.edges[0],signal:false},{...graph.edges[1],from:1,to:2,service:undefined}]};
 const vehicle=(id,edgeId,distance)=>({id,edgeId,distance,type:'dc5',tripId:0,wait:0,speed:0});
 const a=createResidentTraffic(g,{state:{seconds:0,remainder:0,random:1,vehicles:[vehicle(0,0,100),vehicle(1,1,1)]}});
 a.advance(1); assert.equal(a.save().vehicles[0].edgeId,0);
 a.advance(30); const v=a.save().vehicles; assert.ok(v.some(x=>x.tripId>0));
 for(const x of v) for(const y of v) if(x.id<y.id && x.edgeId===y.edgeId) assert.ok(Math.abs(x.distance-y.distance)>=6);
});

test('continues on the same way over short edges without changing trip', () => {
 const edges = [
  {id:0,way:7,from:0,to:1,x:0,z:0,endX:2,endZ:0,speed:10,length:2,zone:'a'},
  {id:1,way:7,from:1,to:2,x:2,z:0,endX:4,endZ:0,speed:10,length:2,zone:'a'},
  {id:2,way:8,from:1,to:0,x:2,z:0,endX:0,endZ:0,speed:10,length:2,zone:'a'},
  {id:3,way:7,from:2,to:3,x:4,z:0,endX:104,endZ:0,speed:10,length:100,zone:'a'}
 ];
 const state={seconds:0,remainder:0,random:1,vehicles:[{id:0,edgeId:0,distance:0,type:'dc5',tripId:3,wait:0,speed:0}]};
 const a=createResidentTraffic({version:1,edges},{state}); a.advance(1);
 assert.equal(a.save().vehicles[0].edgeId,3); assert.equal(a.save().vehicles[0].distance,6); assert.equal(a.save().vehicles[0].tripId,3);
});
test('near returns nearest vehicles before applying limit',()=>{
 const vehicles=[90,10,50].map((distance,id)=>({id,edgeId:0,distance,type:'dc5',tripId:0,wait:0,speed:0}));
 const a=createResidentTraffic(graph,{state:{seconds:0,remainder:0,random:1,vehicles}});
 assert.deepEqual(a.near(0,0,100,2).map(v=>v.id),[1,2]);
});
test('finished trips park outside traffic and restart without players', () => {
 const state={seconds:0,remainder:0,random:1,vehicles:[{id:0,edgeId:0,distance:99,type:'dc5',tripId:0,wait:0,speed:0,tripDistance:10,tripTarget:10}]};
 const a=createResidentTraffic(graph,{state}); a.advance(1);
 assert.equal(a.stats().parked,1); assert.equal(a.near(0,0,1000).length,0);
 const b=createResidentTraffic(graph,{state:a.save()}); a.advance(700); b.advance(700);
 assert.deepEqual(a.save(),b.save()); assert.ok(a.save().vehicles[0].tripId>0);
});
test('signal phase and prohibited turns control transitions',()=>{
 const edges=[{...graph.edges[0],signal:true,phase:15,cycle:46,blockedWays:[2]}, {...graph.edges[1],way:2}, {...graph.edges[1],id:2,way:3}];
 const state={seconds:3,remainder:0,random:1,vehicles:[{id:0,edgeId:0,distance:100,type:'dc5',tripId:0,wait:0,speed:0,tripDistance:0,tripTarget:1000}]};
 const a=createResidentTraffic({version:1,edges},{state}); a.advance(1); assert.equal(a.save().vehicles[0].edgeId,0);
 a.advance(28); assert.equal(a.save().vehicles[0].edgeId,2);
});
test('assigned buses follow route and expose line identity',()=>{
 const route={line:'Metlink 21',edges:[0,1],stops:[1],distance:200};
 const state={seconds:0,remainder:0,random:1,vehicles:[{id:0,edgeId:0,distance:99,type:'bus',tripId:0,wait:0,speed:0,busRoute:0,busIndex:0,tripDistance:0,tripTarget:1000}]};
 const a=createResidentTraffic(graph,{state,busRoutes:[route]}); a.advance(1);
 assert.equal(a.near(0,0,1000)[0].line,'Metlink 21'); assert.equal(a.save().vehicles[0].wait,10);
});

test('only a closed wait cycle can be cleared, a red light alone is protected',()=>{
  const edges=graph.edges.map(e=>({...e,length:4,signal:false}));
  const vehicles=edges.map(({id})=>({id,edgeId:id,distance:4,type:'fit08',tripId:0,wait:0,speed:0}));
  const sim=createResidentTraffic({edges},{state:{vehicles}});
  sim.advance(44);
  assert.equal(sim.stats().recoveries,0);
  sim.advance(1);
  assert.equal(sim.stats().recoveries,1);
  const stop=createResidentTraffic({edges:[{...edges[0],signal:true,phase:25,cycle:200}]},{state:{vehicles:vehicles.slice(0,1)}});
  stop.advance(100);
  assert.equal(stop.stats().recoveries,0);
  assert.equal(stop.stats().parked,0);
});
test('schedule initializes, dispatches, stops and handles arrivals without players', () => {
 const route={line:'L',purpose:'work',edges:[0,1],stops:[1]};
 let arrivals=0;
 const schedule={initialize(v){v[0].parked=1;},tick(){},route(){return route;},arrive(v){arrivals++;v.parked=20;}};
 const a=createResidentTraffic(graph,{count:1,schedule});
 a.advance(1); assert.equal(a.near(0,0,1000)[0].routeIndex,0);
 a.advance(10); assert.equal(a.near(0,0,1000)[0].line,'L');
 a.advance(50); assert.equal(arrivals,1); assert.equal(a.stats().parked,1);
});
test('conflicting approaches cannot enter one intersection in same tick',()=>{
 const edge=(id,from,to,way)=>({id,way,from,to,x:0,z:0,endX:10,endZ:0,speed:10,length:10,zone:'urban'});
 const edges=[edge(0,0,2,1),edge(1,1,2,2),{...edge(2,2,3,3),length:100}, {...edge(3,2,4,4),length:100}];
 const vehicles=[0,1].map(id=>({id,edgeId:id,distance:10,type:'dc5',tripId:0,wait:0,speed:0,tripDistance:0,tripTarget:1000}));
 const a=createResidentTraffic({version:1,edges},{state:{seconds:0,remainder:0,random:2,vehicles}});
 a.advance(1); assert.equal(a.save().vehicles.filter(v=>v.edgeId>=2).length,1);
 a.advance(1); assert.equal(a.save().vehicles.filter(v=>v.edgeId>=2).length,2);
});
test('multi-way restrictions prohibit complete sequences and enforce only chains',()=>{
 const edge=(id,from,to,way)=>({id,way,from,to,x:id*10,z:0,endX:id*10+10,endZ:0,speed:10,length:10,zone:'urban'});
 const edges=[edge(0,0,1,10),edge(1,1,2,20),{...edge(2,2,3,30),length:100},{...edge(3,2,4,40),length:100}];
 const vehicle={id:0,edgeId:1,distance:10,type:'dc5',tripId:0,wait:0,speed:0,tripDistance:0,tripTarget:1000,wayHistory:[10,20]};
 for (const turnChains of [[[0,10,20,30]],[[1,10,20,40]]]) {
  const a=createResidentTraffic({version:1,edges,turnChains},{state:{seconds:0,remainder:0,random:1,vehicles:[vehicle]}});
  a.advance(1); assert.equal(a.save().vehicles[0].edgeId,3);
 }
});
test('short connector remains clear when downstream is occupied',()=>{
 const edge=(id,from,to,length)=>({id,way:id,from,to,x:0,z:0,endX:length,endZ:0,speed:10,length,zone:'urban'});
 const edges=[edge(0,0,1,10),edge(1,1,2,3),edge(2,2,3,100)];
 const v=(id,edgeId,distance,wait=0)=>({id,edgeId,distance,type:'dc5',tripId:0,wait,speed:0,tripDistance:0,tripTarget:1000});
 const a=createResidentTraffic({version:1,edges},{state:{seconds:0,remainder:0,random:1,vehicles:[v(0,0,10),v(1,2,0,10)]}});
 a.advance(1); assert.equal(a.save().vehicles[0].edgeId,0);
});
test('opposing straight movements coexist while crossing movements wait',()=>{
 const edge=(id,from,to,x,z,endX,endZ)=>({id,way:id,from,to,x,z,endX,endZ,speed:10,length:10,zone:'urban'});
 const edges=[edge(0,0,4,-10,0,0,0),edge(1,1,4,10,0,0,0),edge(2,2,4,0,-10,0,0),edge(3,4,5,0,0,10,0),edge(4,4,6,0,0,-10,0),edge(5,4,7,0,0,0,10)];
 const routes=[{edges:[0,3],stops:[]},{edges:[1,4],stops:[]},{edges:[2,5],stops:[]}];
 const vehicles=[0,1,2].map(id=>({id,edgeId:id,distance:10,type:'bus',busRoute:id,busIndex:0,tripId:0,wait:0,speed:0,tripDistance:0,tripTarget:1000}));
 const a=createResidentTraffic({version:1,edges},{busRoutes:routes,state:{seconds:0,remainder:0,random:1,vehicles}});
 a.advance(1); const result=a.save().vehicles; assert.equal(result[0].edgeId,3); assert.equal(result[1].edgeId,4); assert.equal(result[2].edgeId,2);
});
test('fixed route short connector checks its own downstream exit',()=>{
 const edge=(id,from,to,length)=>({id,way:id,from,to,x:0,z:0,endX:length,endZ:0,speed:10,length,zone:'urban'});
 const edges=[edge(0,0,1,10),edge(1,1,2,3),edge(2,2,3,100),edge(3,2,4,100)];
 const route={edges:[0,1,2],stops:[]};
 const v=(id,edgeId,distance,wait=0)=>({id,edgeId,distance,type:'bus',tripId:0,wait,speed:0,tripDistance:0,tripTarget:1000});
 const bus={...v(0,0,10),busRoute:0,busIndex:0};
 const a=createResidentTraffic({version:1,edges},{busRoutes:[route],state:{seconds:0,remainder:0,random:1,vehicles:[bus,v(1,2,0,10)]}});
 a.advance(1); assert.equal(a.save().vehicles[0].edgeId,0);
});
test('a trip with no legal exit terminates instead of blocking traffic',()=>{
 const edges=[{...graph.edges[0],signal:false,blockedWays:[2]},graph.edges[1]];
 const v={id:0,edgeId:0,distance:100,type:'dc5',tripId:0,wait:0,speed:0,tripDistance:0,tripTarget:1000};
 const a=createResidentTraffic({version:1,edges},{state:{seconds:0,remainder:0,random:1,vehicles:[v]}});
 a.advance(1);assert.equal(a.stats().parked,1);assert.equal(a.near(0,0,1000).length,0);
});
test('lazy spatial queries match a full scan across ticks and extreme bounds',()=>{
 const a=createResidentTraffic(graph,{count:20,seed:5});
 const compare=(x,z,radius)=>{
  const expected=a.save().vehicles.filter(v=>!v.parked).map(v=>{
   const e=graph.edges[v.edgeId],t=Math.min(1,v.distance/e.length);
   return {id:v.id,x:e.x+(e.endX-e.x)*t,z:e.z+(e.endZ-e.z)*t};
  }).filter(p=>(p.x-x)**2+(p.z-z)**2<=radius**2)
   .sort((a,b)=>((a.x-x)**2+(a.z-z)**2)-((b.x-x)**2+(b.z-z)**2)||a.id-b.id).map(p=>p.id);
  assert.deepEqual(a.near(x,z,radius,100).map(v=>v.id),expected);
 };
 for(const [x,z,r] of [[25,0,15],[50,0,1e9],[1e100,-1e100,1],[1e100,-1e100,1e101]]) compare(x,z,r);
 a.advance(1);compare(25,0,15);compare(50,0,1e9);
});
