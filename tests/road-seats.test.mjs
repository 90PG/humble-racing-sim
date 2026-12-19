import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {roadDriversFrame,readRoadDrivers} from '../src/js/application/driver/road-world.mjs';

const script=readFileSync('src/js/application/driver/468-road-seats.js','utf8');
function seatWorld(host){
  const players=[1,2,3,4].map(id=>({id,local:id===(host?1:2),samples:[],car:{
    velocity:{x:0,z:0},position:{x:10*id,y:1,z:0},yaw:0,speed:id===4?30:0}}));
  const members=[1,2,3,5].map(id=>({id,car:'e90',loaded:id!==5}));
  const net={members,id:host?1:2,roomV2:{capacity:4},ctlIn:new Map([[4,{thr:1}]])};
  const removed=[],admitted=[];
  const track={physicsWindow:{x:0,z:0,reach:1000}};
  const w={host,players,me:players.find(p=>p.local),arrivals:new Map(),clock:{tick:15,round:1},
    streams:{base:()=>1},windows:{get:()=>track,update:async()=>true}};
  const ctx=vm.createContext({net,CAR_SPECS:{e90:{}},game:{roadWorld:w},disposeCar:c=>removed.push(c),
    netRoomCommand:(type,{id})=>{if(type==='roadAdmit')admitted.push(id)},
    RallyRuntime:{createRoadBoundary:()=>({}),roadPlacement:()=>({point:{x:50,y:1,z:0}})},
    roadOccupied:()=>[],roadLand:(p,pose)=>{p.car.position=pose.point;p.car.speed=0;p.car.yaw=0},
    rivalColorOf:()=>0,rivalEntry:()=>({car:{velocity:{x:0,z:0}}})});
  vm.runInContext(script,ctx);
  return {ctx,net,w,removed,admitted};
}
test('a late driver waits until the previous fourth car has braked and really left the physical roster',()=>{
  const {ctx,net,w,removed,admitted}=seatWorld(true);
  const former=w.players[3];
  ctx.roadMemberUpdate(w);
  assert.equal(former.departing,true);
  assert.ok(!net.ctlIn.has(4));
  w.arrivals.set(5,{seat:5,anchor:{x:0,z:0},member:net.members.at(-1),base:1,next:0});
  ctx.placeRoadArrivals(w);
  assert.equal(w.players.length,4,'a fifth physical car invalidates the entire room frame');
  assert.deepEqual(admitted,[]);
  assert.equal(w.arrivals.size,1);
  assert.ok(readRoadDrivers(roadDriversFrame(w.clock,w.players),1));
  former.car.speed=.1;
  ctx.retireRoadDrivers(w);
  ctx.placeRoadArrivals(w);
  assert.deepEqual(removed,[former.car]);
  assert.deepEqual(admitted,[5]);
  assert.deepEqual(w.players.map(p=>p.id),[1,2,3,5]);
  assert.equal(w.arrivals.size,0);
});
test('other drivers keep seeing the braking car until the host omits it from a full driver frame',()=>{
  const {ctx,w,removed}=seatWorld(false);
  const former=w.players[3];
  ctx.roadMemberUpdate(w);
  assert.equal(w.players.length,4);
  assert.deepEqual(removed,[]);
  ctx.retireRoadDrivers(w,[{id:1},{id:2},{id:3},{id:4}]);
  assert.equal(removed.length,0);
  ctx.retireRoadDrivers(w,[{id:1},{id:2},{id:3},{id:5}]);
  assert.deepEqual(removed,[former.car]);
  assert.deepEqual(w.players.map(p=>p.id),[1,2,3]);
});
