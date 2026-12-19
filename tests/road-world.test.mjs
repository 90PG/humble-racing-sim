import test from 'node:test';
import assert from 'node:assert/strict';
import {roadInput,roadPlacement,roadMotion,roadDriversFrame,readRoadDrivers} from '../src/js/application/driver/road-world.mjs';

const fresh=()=>({id:2,lastReset:0,assists:{manual:true,tc:1}});
test('road input holds brake in the menu and after disconnect, consumes resets once per seat',()=>{
  const a=fresh(),b=fresh(),assists={manual:true,tc:3,abs:false};
  const packet={seq:10,reset:1,thr:1,brk:0,steer:.45,reverseRequest:true,assists,at:1500};
  const first=roadInput(a,packet,1520);
  assert.equal(first.controls.steer,.45);
  assert.equal(first.controls.throttle,1);
  assert.equal(first.reset,true);
  assert.equal(a.assists.tc,3);
  assert.equal(b.assists.tc,1);
  assert.equal(roadInput(a,packet,1530).reset,false);
  for(const s of [roadInput(b,null,1540),roadInput(a,packet,3000),roadInput(a,{...packet,menu:true},1520)]){
    assert.equal(s.controls.throttle,0);
    assert.equal(s.controls.reverseRequest,false);
    assert.ok(s.controls.brake>0);
  }
  assert.equal(b.lastReset,0);
});
function trackAt(y){
  const samples=Array.from({length:32},(_,i)=>({road:0,p:{x:12,y,z:-i*4},r:{x:-1,z:0},t:{x:0,z:-1},w:8}));
  return {count:samples.length,roads:[{id:45,structure:0,w:8,lanes:2,rank:5,_start:0,_end:31}],
    junctionBySample:new Map(),samples,samplesNear:()=>samples.map((s,i)=>i),nearest:()=>({index:3,distance:0}),
    surface:()=> 'gravel',contactNormal:()=>({h:y,nx:0,ny:1,nz:0}),contactHeight:()=>y};
}
test('wheel contacts, spawn point and static collisions all follow the seat window',()=>{
  const tr=trackAt(144),anchor={x:12,z:-12,y:144,way:45};
  const pose=roadPlacement(tr,anchor,[],{bodyLength:5});
  assert.equal(pose.point.y,144);
  const next=roadPlacement(tr,anchor,[{position:pose.point}],{bodyLength:5});
  assert.ok(Math.abs(pose.point.z-next.point.z)>=7);
  const sim={vehicleWheels:(spec,at)=>[at(-1,1),at(1,1),at(-1,-1),at(1,-1)],
    stepBrakePressure:()=>0,resolveVehicleContacts:(c,x,z,track)=>track};
  const car={spec:{},position:pose.point,yaw:0,refY:144};
  const m=roadMotion({car,track:tr,index:3,assists:{}},{},1/60,sim);
  assert.equal(m.groundAt(11,-11).h,144);
  assert.equal(m.resolveContacts(car,0,1),tr);
  assert.equal(m.wheels.length,4);
  tr.contactHeight=()=>NaN;
  assert.equal(roadPlacement(tr,anchor,[],{bodyLength:5}),null);
});
test('absolute human frames are round scoped, finite and independent of circuit packets',()=>{
  const drivers=[1,3].map(id=>({id,seq:32769,lastReset:255,car:{position:{x:229016,y:77,z:-49266},yaw:3.14,speed:11}}));
  const encoded=roadDriversFrame({tick:600,round:3},drivers);
  const decoded=readRoadDrivers(encoded,3,599);
  assert.equal(decoded.tick,600);
  assert.deepEqual(decoded.players.map(p=>[p.id,p.seq,p.reset,p.x,p.z]),[[1,32769,255,229016,-49266],[3,32769,255,229016,-49266]]);
  assert.equal(readRoadDrivers(encoded,2,10),null);
  assert.equal(readRoadDrivers(encoded,3,600),null);
  assert.equal(readRoadDrivers(encoded.slice(0,-1),3,0),null);
  const view=new DataView(encoded);
  view.setUint8(1,1);
  assert.equal(readRoadDrivers(encoded,3,0),null);
});

test('a slow local map draw expires continuous inputs without losing an acknowledged reset',()=>{
  const d=fresh(),p={seq:77,reset:1,thr:1,at:10};
  const stale=roadInput(d,p,1000);
  assert.equal(stale.reset,true);
  assert.equal(stale.controls.throttle,0);
  assert.equal(roadInput(d,p,1001).reset,false);
  assert.equal(roadInput(d,{...p,at:1002},1003).reset,false);
  assert.equal(d.seq,77);
});

test('meeting places exclude fast lanes and wrong decks, reserve safe approach distance',()=>{
  const anchor={x:12,y:12,z:-12},spec={bodyLength:5};
  for(const flags of [{rank:0},{rank:1},{speed:100},{structure:1},{rank:8}]){
    const tr=trackAt(12);
    Object.assign(tr.roads[0],flags);
    assert.equal(roadPlacement(tr,anchor,[],spec),null,JSON.stringify(flags));
  }
  const tr=trackAt(12);
  assert.equal(roadPlacement(tr,{...anchor,y:24},[],spec),null);
  const occupied=[{x:10,y:12,z:8,speed:15,yaw:Math.PI,halfLength:5}];
  const pose=roadPlacement(tr,anchor,occupied,spec);
  assert.ok(pose.point.z<-28);
  occupied[0].y=27;
  assert.equal(roadPlacement(tr,anchor,occupied,spec).point.z,-12);
  assert.equal(roadPlacement(tr,anchor,tr.samples.map(s=>s.p),spec),null);
});

test('a guest autopilot can reverse out of a jam, with no stuck reverse after stale controls',()=>{
  const car={spec:{},position:{x:12,y:2,z:-12},yaw:0},driver={car,index:3,track:trackAt(2),...fresh()};
  const sim={vehicleWheels:()=>[]};
  const packet={seq:3,reset:0,thr:0,brk:.45,steer:0,reverseRequest:true,assists:{manual:false},at:10};
  for(const now of [15,800]){
    const {controls}=roadInput(driver,packet,now);
    roadMotion(driver,controls,1/60,sim);
    assert.equal(car.roamAutoReverse,now===15);
  }
});
