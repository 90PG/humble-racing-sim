import test from 'node:test';
import assert from 'node:assert/strict';
import {saveRoadBody,restoreRoadBody,reconcileRoadMotion} from '../src/js/application/driver/road-body-state.mjs';
import {rbAttitude} from '../src/js/simulation/physics-world/rigid-body.mjs';

const sim={
  resetPowertrain(c){c.rb=null;c.gear=1;c.tyreState={t:[0,0,0,0],wear:[0,0,0,0],ta:0}},
  ensureRb(c){return c.rb??={I:[1,2,3],travel:[1,1,1,1]}}
};
test('newer driver motion corrects the checkpoint yaw and speed without losing suspension',()=>{
  const car={position:{x:9,y:2,z:8},yaw:0,speed:20,
    rb:{p:[9,2.5,8],q:[0,0,0,1],v:[.2,.5,20],travel:[.1,.2,.3,.4]}};
  const row={x:12,y:3,z:18,yaw:Math.PI/2,speed:15,steerAngle:.1};
  reconcileRoadMotion(car,row);
  assert.deepEqual(car.position,{x:12,y:3,z:18});
  assert.deepEqual(car.rb.p,[12,3.5,18]);
  assert.deepEqual(car.rb.travel,[.1,.2,.3,.4]);
  assert.ok(Math.abs(rbAttitude(car.rb.q).yaw-row.yaw)<1e-8);
  assert.ok(Math.abs(car.rb.v[0]-15)<1e-8&&Math.abs(car.rb.v[2]+.2)<1e-8);
  assert.equal(car.rb.v[1],.5);
  assert.equal(car.speed,15);
  assert.equal(car.steerAngle,.1);
});
test('road body round trip excludes references and restores physical state',()=>{
  const source={spec:{cgHeight:1},position:{x:4,y:2,z:8},gear:4,reverseGear:false,
    wheelOmega:[4,5,6,7],rb:{p:[4,3,8],q:[0,0,0,1],v:[2,0,3],w:[0,1,0],
      travel:[.1,.2,.3,.4],bodyX:.45,bodyY:-.8,rearPedal:.3,forkOffset:.012,forkRate:-.22,I:[8,9,10]},tyreState:{t:[20,21,22,23],wear:[0,0,0,0],ta:20},
    trailer:{x:9},fn(){},surface:{secret:true}};
  const state=JSON.parse(JSON.stringify(saveRoadBody(source)));
  assert.equal(state.spec,undefined);
  assert.equal(state.trailer,undefined);
  assert.equal(state.rb.I,undefined);
  const target={spec:{cgHeight:1},position:{x:0,y:0,z:0},trailer:{x:2}};
  assert.equal(restoreRoadBody(target,state,sim),true);
  assert.deepEqual(target.rb.v,[2,0,3]);
  assert.deepEqual(target.rb.I,[1,2,3]);
  assert.equal(target.rb.forkOffset,.012);
  assert.equal(target.rb.forkRate,-.22);
  assert.equal(target.rb.bodyX,.45);
  assert.equal(target.rb.bodyY,-.8);
  assert.equal(target.rb.rearPedal,.3);
  assert.deepEqual(target.position,{x:4,y:2,z:8});
  assert.deepEqual(target.wheelOmega,[4,5,6,7]);
  assert.equal(target.gear,4);
  assert.deepEqual(target.tyreState.t,[20,21,22,23]);
});
test('rejects invalid transforms without modifying the receiver',()=>{
  const target={spec:{},position:{}};
  assert.equal(restoreRoadBody(target,{version:1,rb:{p:[NaN,0,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0]}},sim),false);
  assert.equal(target.rb,undefined);
});

test('rejects malformed and out-of-range fields atomically',()=>{
  const target={spec:{cgHeight:1},position:{x:1,y:2,z:3},gear:7,rb:{original:true}};
  const valid={version:1,rb:{p:[0,1,2],q:[0,0,0,1],v:[1,2,3],w:[0,0,0]}};
  for(const change of [
    s=>s.rb.q=[0,0,0,0],
    s=>s.rb.v=[0,Infinity,0],
    s=>s.rb.travel=[1,,1,1],
    s=>s.rb.p=[1e12,0,0],
    s=>s.wheelOmega={0:1,length:4},
    s=>s.gear=2.5,
    s=>s.speed='10',
    s=>s.tyreState={wear:[0,0,-1,0]},
    s=>s.rb.ends=[{y:1,h:1,v:1},null],
    s=>Object.defineProperty(s,'speed',{get(){throw Error('getter ran')}})
  ]){
    const state=structuredClone(valid);
    change(state);
    assert.equal(restoreRoadBody(target,state,sim),false);
    assert.deepEqual(target,{spec:{cgHeight:1},position:{x:1,y:2,z:3},gear:7,rb:{original:true}});
  }
});
test('failed physics initialization leaves live body untouched',()=>{
  const target={spec:{cgHeight:1},position:{x:0,y:0,z:0},trailer:{x:4},gear:3};
  const broken={resetPowertrain(c){c.gear=1;c.trailer=null},ensureRb(){throw Error('failed')}};
  assert.equal(restoreRoadBody(target,{version:1,rb:{p:[0,1,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0]}},broken),false);
  assert.deepEqual(target,{spec:{cgHeight:1},position:{x:0,y:0,z:0},trailer:{x:4},gear:3});
});
test('mountain bike suspension and wheel controls survive a round trip',()=>{
  const source={rb:{p:[1,2,3],q:[0,0,0,1],v:[1,0,0],w:[0,0,0],
    ends:[{y:1,h:2,v:3},{y:4,h:5,v:6}],slipRate:.2,riderLeanX:.3},
    wheelOmega:[10,20,30,40],hopHeld:true,steerReq:.4};
  const target={spec:{cgHeight:1},position:{x:0,y:0,z:0}};
  assert.equal(restoreRoadBody(target,saveRoadBody(source),sim),true);
  assert.deepEqual(target.rb.ends,source.rb.ends);
  assert.equal(target.rb.slipRate,.2);
  assert.equal(target.hopHeld,true);
  assert.equal(target.steerReq,.4);
});
