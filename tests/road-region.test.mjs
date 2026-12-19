import test from 'node:test';
import assert from 'node:assert/strict';
import * as region from '../src/js/world/road-network/road-region.mjs';
import {clipRoadToRegion, roadRouteInRegion, roadRegionStatus, roadBoundaryPlan, roadRegionNeighbours} from '../src/js/world/road-network/road-region.mjs';

const outline = [[0,0, 10,0, 10,10, 7,10, 7,3, 3,3, 3,10, 0,10, 0,0]];

test('the live boundary controller warns one junction early and returns only to an empty side road',()=>{
  const polygon=[[-100,-50, 95,-50, 95,50, -100,50]];
  const points=[[0,0],[20,0],[40,0],[60,0],[80,0],[100,0],[20,0],[20,25],[60,0],[60,25],[80,0],[80,20]];
  const track={positions:points.flatMap(([x,z])=>[x,0,z,0]),roadOf:[0,0,0,0,0,0,1,1,2,2,3,3],
    junctionBySample:new Map([[1,[1,6]],[3,[3,8]],[4,[4,10]]]),
    roads:[[0,5],[6,7],[8,9],[10,11]].map(([start,end],i)=>({_start:start,_end:end,
      structure:0,id:i+10,w:7,lanes:2,oneway:i===3,rank:i?5:1,label:'road'+i}))};
  const guard=region.createRoadBoundary(track,polygon);
  const car={position:{x:0,y:0,z:0},yaw:Math.PI/2,trackIndex:0,speed:16,spec:{bodyLength:4.5}};
  assert.equal(guard.inspect(car,{ready:()=>false}).state,'waiting');
  const options={ready:()=>true,free:()=>true};
  const early=guard.inspect(car,options);
  assert.equal(early.warning.way,11);
  assert.equal(early.turnaround.way,12);
  assert.ok(Math.abs(early.exitDistance-95)<.1);
  car.position.x=48;car.trackIndex=2;
  const brake=guard.inspect(car,options);
  assert.equal(brake.state,'brake');
  assert.ok(brake.speedLimit>0&&brake.speedLimit<8);
  assert.equal(region.boundaryControls({throttle:1,brake:0},brake,car.speed).throttle,0);
  car.position.x=55;car.trackIndex=3;car.speed=0;
  assert.equal(guard.inspect(car,{...options,free:()=>false}).state,'waiting');
  const returned=guard.inspect(car,options);
  assert.equal(returned.state,'return');
  assert.ok(returned.pose.point.z>6&&returned.pose.point.z<25);
  assert.ok(Math.cos(returned.pose.yaw)>0);
  assert.equal(guard.inspect({...car,yaw:-Math.PI/2},options).state,'inside');
  track.roads[0].structure=null;
  assert.equal(guard.inspect(car,options).state,'waiting');
});

test('live track neighbours preserve one-way, explicit junctions and region geometry', () => {
  const track = {
    positions: new Float64Array([1,0,5,0, 9,0,5,8, 1,0,1,0, 2,0,1,1, 2,8,1,0]),
    roadOf: [0,0,1,1,2],
    roads: [
      {_start:0,_end:1,structure:0,oneway:0},
      {_start:2,_end:3,structure:0,oneway:1},
      {_start:4,_end:4,structure:1,oneway:0},
    ],
    junctionBySample: new Map([[3,[3,4]]]),
  };
  assert.deepEqual(roadRegionNeighbours(track, outline, 0), []);
  assert.deepEqual(roadRegionNeighbours(track, outline, 2), [3]);
  assert.deepEqual(roadRegionNeighbours(track, outline, 3), []);
  track.positions[17] = 0;
  assert.deepEqual(roadRegionNeighbours(track, outline, 3), [4]);
  track.roads[2].structure = null;
  assert.deepEqual(roadRegionNeighbours(track, outline, 3), []);
});

test('clip cross-boundary roads and reject routes borrowing an outside section', () => {
  const road = [[1,5],[9,5]];
  assert.deepEqual(clipRoadToRegion(outline, road).map(part => [part.from, part.to]), [[0,.25],[.75,1]]);
  assert.equal(roadRouteInRegion(outline, road), false);
  assert.equal(roadRouteInRegion(outline, [[1,5],[1,1],[9,1],[9,5]]), true);
  assert.equal(roadRouteInRegion(outline, [[-1,1],[11,1]]), false);
});

test('unknown road layers and incomplete data wait, boundary jitter stays in a braking band', () => {
  assert.equal(roadRegionStatus(outline, {x:1,z:1}, {ready:false,layer:0}), 'waiting');
  assert.equal(roadRegionStatus(outline, {x:1,z:1}, {ready:true,layer:null}), 'waiting');
  assert.equal(roadRegionStatus(null, {x:1,z:1}, {ready:true,layer:0}), 'waiting');
  assert.equal(roadRegionStatus(outline, {x:1,z:1}, {ready:true,layer:0}), 'inside');
  for (const x of [-.1,0,.1]) {
    assert.equal(roadRegionStatus(outline, {x,z:1}, {ready:true,layer:0}), 'boundary');
  }
  assert.equal(roadRegionStatus(outline, {x:-1,z:1}, {ready:true,layer:0}), 'outside');
});

test('collinear edges, tangent vertices, repeated points and islands remain deterministic', () => {
  assert.equal(roadRouteInRegion(outline, [[0,0],[10,0]]), true);
  assert.equal(roadRouteInRegion(outline, [[1,1],[1,1],[2,1]]), true);
  assert.equal(roadRouteInRegion(outline, [[1,1]]), false);
  assert.equal(roadRouteInRegion(outline, [[NaN,1],[2,1]]), false);
  const islands = [[0,0,2,0,2,2,0,2], [4,0,6,0,6,2,4,2]];
  assert.equal(roadRouteInRegion(islands, [[1,1],[5,1]]), false);
  assert.deepEqual(clipRoadToRegion(outline, [[-1,1],[1,-1]]), []);
});

test('warn at the previous junction and brake for a legal turnaround before exiting', () => {
  const route = [[1,1],[12,1]];
  const junctions = [
    {id:'warning',distance:1,x:2,z:1,canTurn:true},
    {id:'turn',distance:5,x:6,z:1,canTurn:true},
    {id:'oneway',distance:7,x:8,z:1,canTurn:false},
    {id:'outside',distance:10,x:11,z:1,canTurn:true},
  ];
  const plan = roadBoundaryPlan(outline, route, junctions, {ready:true,layer:0,deceleration:2});
  assert.equal(plan.state, 'turnaround');
  assert.equal(plan.warning.id, 'warning');
  assert.equal(plan.turnaround.id, 'turn');
  assert.equal(plan.exitDistance, 9);
  assert.equal(plan.speedLimit, Math.sqrt(20));
  assert.deepEqual(roadBoundaryPlan(outline, route, junctions, {ready:false,layer:0}), {state:'waiting',speedLimit:0});
  assert.deepEqual(roadBoundaryPlan(outline, route, [], {ready:true,layer:0}), {state:'waiting',speedLimit:0});
  assert.deepEqual(roadBoundaryPlan(outline, [[1,1],[2,1]], [], {ready:true,layer:0}), {state:'inside'});
});

test('A* may not cross a bay by skipping anchors, ignore a turn ban or reverse a one-way street',()=>{
  const track={positions:[1,0,6,0, 5,0,6,4, 1,0,4,8, 1,0,4,0, 1,0,2,2],
    roadOf:[0,0,0,1,1],roads:[
      {id:1,structure:0,_start:0,_end:2},{id:2,structure:0,_start:3,_end:4,oneway:true}],
    junctionBySample:new Map([[2,[2,3]]]),streets:{traffic:{allows:()=>false}}};
  assert.equal(region.roadLinkInRegion(outline,track,0,2),false);
  assert.equal(region.roadLinkInRegion(outline,track,2,3),false);
  assert.equal(region.roadLinkInRegion(outline,track,4,3),false);
  assert.equal(region.roadLinkInRegion(outline,track,3,4),true);
  track.streets.traffic.allows=()=>true;
  assert.equal(region.roadLinkInRegion(outline,track,2,3),true);
  track.positions[13]=7;
  assert.equal(region.roadLinkInRegion(outline,track,2,3),false);
});

test('a stationary driver past the last junction must not be sent to an unverified point',()=>{
  const regionShape=[[0,0,100,0,100,100,0,100]];
  const track={positions:[20,0,20,0,80,0,20,60,120,0,20,100],roadOf:[0,0,0],
    junctionBySample:new Map(),roads:[{id:1,structure:0,_start:0,_end:2,rank:1}]};
  const car={trackIndex:1,position:{x:98,z:20},speed:12,yaw:Math.PI/2};
  const guard=region.createRoadBoundary(track,regionShape);
  const state=guard.inspect(car,{ready:()=>true,free:()=>true});
  assert.equal(state.state,'waiting');
  const input={brake:0,throttle:1,reverseRequest:true};
  assert.equal(region.boundaryControls(input,state,12).brake,1);
  assert.equal(input.brake,0);
  assert.strictEqual(region.boundaryControls(input,null,12),input);
});

test('navigation takes the inland route only when the regional driving limit is active',async()=>{
  const {readFileSync}=await import('node:fs');
  const {routeGraph}=await import('../src/js/world/road-network/route-graph.mjs');
  const source=readFileSync(new URL('../src/js/world/road-network/061-city.js',import.meta.url),'utf8');
  const code=source.slice(source.indexOf('function cityNavPath('),source.indexOf('// Three batched strokes'));
  const track=routeGraph([
    [10,0,6,0,4,0,2,[1,6,0,1,5,6,0,0,9,6,0,2]],
    [11,0,6,0,4,0,2,[1,6,0,1,1,1,0,0,9,1,0,0,9,6,0,2]]
  ],['Bay'],()=>0);
  const game={track};
  const search=new Function('game','RallyRuntime','settings',code+';return cityNavPath;')(game,
    {...region,playerRoadCost:()=>null},{traffic:'off'});
  assert.deepEqual(search(0,2),[0,2]);
  game.roadRegion={outline};
  assert.deepEqual(search(0,2),[0,3,6,2]);
  game.roadRegion=null;
  assert.deepEqual(search(0,2),[0,2]);
});

test('a coastal highway remains drivable parallel to a nearby boundary, but stops on an outward departure',()=>{
  const polygon=[[-400,-600,400,-600,400,0,-400,0]];
  const track={positions:[-150,0,-5,0,0,0,-5,0,150,0,-5,0],roadOf:[0,0,0],junctionBySample:new Map(),
    roads:[{id:79138850,structure:0,_start:0,_end:2,rank:1,w:8}]};
  const boundary=region.createRoadBoundary(track,polygon);
  const car={trackIndex:1,position:{x:0,z:-4.9},speed:26,yaw:Math.PI/2};
  const inspect=()=>boundary.inspect(car,{ready:()=>true,free:()=>true}).state;
  assert.equal(inspect(),'inside');
  car.speed=0;
  assert.equal(inspect(),'inside');
  car.yaw=0;
  car.speed=5;
  assert.equal(inspect(),'waiting');
  car.yaw=Math.PI;car.speed=-6;
  assert.equal(inspect(),'waiting');
  car.speed=4;
  assert.equal(inspect(),'inside');
  car.position.z=2;
  assert.equal(inspect(),'waiting');
});

test('a shared road vertex can change elevation models but never change way, deck or region',()=>{
  const make=(y,x=2,z=5)=>({positions:[x,y,z,0],roadOf:[0],
    roads:[{id:1234,structure:1,_start:0,_end:0,oneway:true}]});
  const detailed=make(44),national=make(27,2.4);
  const link=()=>region.roadLinkInRegion(outline,detailed,0,0,national);
  assert.equal(link(),true);
  national.roads[0].structure=0;
  assert.equal(link(),false);
  national.roads[0].structure=1;
  national.roads[0].id=5678;
  national.positions[1]=44;
  assert.equal(link(),false);
  national.roads[0].id=1234;
  national.positions[0]=8;
  assert.equal(link(),false);
  national.positions[0]=3.2;
  detailed.positions[0]=2.8;
  assert.equal(link(),false);
});
