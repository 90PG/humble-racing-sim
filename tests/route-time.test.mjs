import test from 'node:test';
import assert from 'node:assert/strict';
import {routeTime} from '../src/js/world/road-network/route-time.mjs';

function journey(limit=100){
  const points=Array.from({length:401},(_,i)=>({x:i*10,y:0,z:0}));
  const track={roads:[{id:1,rank:1}],samples:points.map(p=>({road:0,p})),
    streets:{traffic:{limit:()=>limit}}};
  const nav={points,cum:points.map(p=>p.x),total:4000,goal:points.at(-1),
    route:points.map((_,i)=>i),ptr:0,turns:[]};
  const car={position:{...points[0]},spec:{topSpeed:90},speed:0};
  const timing=routeTime(nav,track,car);
  function drive(speed,seconds){
    let result;
    car.speed=speed;
    for(let k=0;k<seconds*4;k++){
      car.position.x+=speed*.25;
      nav.ptr=Math.round(car.position.x/10);
      result=timing.update(car,.25);
    }
    return result;
  }
  return {nav,track,car,timing,drive};
}

test('baseline reacts to speed limits and new traffic reports before departure',()=>{
  const {track,car,timing,drive}=journey();
  const initial=timing.update(car,0);
  assert.equal(initial.normal,initial.seconds);
  assert.deepEqual(drive(0,30),initial);
  assert.ok(journey(50).drive(0,1).seconds>initial.seconds*1.9);
  track.reports={segments:new Map([[20,{factor:.34}]])};
  assert.ok(timing.update(car,0).seconds>initial.seconds);
});

test('equal progress reflects both trip pace and which driver accelerated most recently',()=>{
  const fast=journey(),slow=journey();
  const a=fast.drive(60,20),b=slow.drive(15,80);
  assert.equal(a.metres,b.metres);
  assert.ok(a.seconds<a.normal&&b.seconds>b.normal);
  const accelerating=journey(),braking=journey();
  accelerating.drive(15,20);braking.drive(60,20);
  const c=accelerating.drive(60,20),d=braking.drive(15,20);
  assert.equal(c.metres,d.metres);
  assert.ok(c.seconds<d.seconds);
  const stopped=fast.drive(0,60);
  assert.ok(stopped.seconds>a.seconds&&stopped.seconds<a.normal);
  assert.equal(fast.drive(0,20).seconds,stopped.seconds);
});

test('streaming and detours retain pace, teleports and new destinations do not inflate it',()=>{
  const {nav,track,car,timing,drive}=journey();
  drive(50,20);
  car.position.x=3500;nav.ptr=350;
  timing.update(car,.25);
  assert.equal(timing.pace.metres,1000);
  nav.continuation={distance:10000,seconds:450};
  nav.total+=10000;
  const replacement=routeTime(nav,track,car,timing);
  const current=replacement.update(car,0);
  assert.equal(current.metres,10500);
  assert.ok(current.normal>=450&&current.seconds<current.normal);
  nav.goal={x:9900,z:100};
  const fresh=routeTime(nav,track,car,replacement).update(car,0);
  assert.equal(fresh.seconds,fresh.normal);
});
