import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trafficLodRows} from '../src/js/presentation/three-renderer/traffic-lod.mjs';

test('far and detailed rows of one journey render once and preserve the nearer pose',()=>{
  const coarse={id:1,tripId:'r/7',x:450,z:0};
  const detailed={id:7,tripId:'r/7',x:120,z:0};
  const other={id:2,tripId:'r/8',x:500,z:0};
  const rows=trafficLodRows([
    coarse,detailed,other
  ],{x:0,z:0});
  assert.deepEqual(rows.map(r=>[r.tripId,r.id,r.lod]),[['r/7',7,'near'],['r/8',2,'far']]);
  assert.equal(rows[0],detailed);
  assert.equal(rows[1],other);
  assert.ok(coarse!==rows[0]);
});

test('a hilltop view keeps one trip while its nearest representation changes during approach',()=>{
  const player={x:0,z:0};
  const coarse={id:31,tripId:'round/31',x:510,z:20,halfLength:2.2};
  const details={id:31,tripId:'round/31',x:488,z:20,halfLength:2.2};
  let rows=trafficLodRows([coarse],player);
  assert.equal(rows.length,1);
  assert.equal(rows[0],coarse);
  assert.equal(rows[0].lod,'far');
  rows=trafficLodRows([coarse,details],player);
  assert.deepEqual(rows,[details]);
  assert.equal(rows[0].lod,'far');
  assert.ok(rows[0].lodOpacity>0&&rows[0].lodOpacity<.78);
  const close={id:31,tripId:'round/31',x:85,z:20,halfLength:2.2};
  rows=trafficLodRows([close],player);
  assert.deepEqual(rows,[close]);
  assert.equal(close.lod,'near');
  assert.equal(close.lodOpacity,1);
});

test('turning away fades the far model and a journey never occupies two LODs',()=>{
  const player={x:0,z:0},a={id:4,tripId:'r/4',x:380,z:0},b={id:4,tripId:'r/4',x:430,z:0};
  assert.equal(trafficLodRows([a],player)[0].lod,'near');
  assert.equal(trafficLodRows([b],player)[0].lod,'far');
  assert.ok(b.lodOpacity<a.lodOpacity);
  const hidden={id:4,tripId:'r/4',x:1100,z:0};
  assert.deepEqual(trafficLodRows([hidden],player),[]);
});

test('LOD metadata leaves simulation position, service stop, and array membership intact',()=>{
  const bus={id:8,tripId:'r/8',x:460,y:2,z:12,speed:0,serviceId:'21/a/28800',
    haltUntil:28810,nextStop:3,mileage:812.5};
  const population=[bus],cars=[bus],before={...bus};
  const selected=trafficLodRows(population,{x:0,z:0});
  assert.equal(selected[0],bus);
  for(const key of ['x','y','z','speed','serviceId','haltUntil','nextStop','mileage'])
    assert.equal(bus[key],before[key]);
  assert.deepEqual(population,[bus]);
  assert.deepEqual(cars,[bus]);
});

test('unpromoted journeys fade smoothly inside the promotion band without a close phantom',()=>{
  const car={id:81,z:0};
  for(const [x,opacity] of [[390,.78],[300,.78],[225,.39],[150,0]]){
    car.x=x;
    const rows=trafficLodRows([car],{x:0,z:0},{coarseStart:0});
    assert.equal(car.lod,'far');
    assert.equal(car.lodOpacity,opacity);
    assert.equal(rows.length,Number(opacity>0));
  }
});
