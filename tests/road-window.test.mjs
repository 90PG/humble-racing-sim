import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRoadWindows, roadWindowRequests} from '../src/js/world/road-network/road-window.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

const at=(seat,id,more={})=>({seat,...WELLINGTON_ROOM.samples.find(p=>p.id===id).position,...more});
const A=at(1,'A'),G=at(2,'G');

test('A + G retain independent physics, five seconds ahead, deterministic across seat order',async()=>{
  const moving={...A,vx:45,vz:-14};
  const plan=roadWindowRequests([G,moving]);
  assert.deepEqual(plan,roadWindowRequests([moving,G]));
  assert.equal(plan.length,2);
  const first=plan.find(p=>p.seats.includes(1));
  assert.ok(first.bounds[2]>=A.x+225+390&&first.bounds[1]<=A.z-70-390);
  const built=[],freed=[];
  const w=createRoadWindows({load:async p=>{built.push(p);return {x:p.x,z:p.z}},release:d=>freed.push(d)});
  await w.update([A,G]);
  const city=w.get(1),rural=w.get(2);
  assert.notEqual(city,rural);
  await w.update([{...G,seat:1},{...A,seat:2}]);
  assert.equal(w.get(2),city);
  assert.equal(w.get(1),rural);
  assert.equal(built.length,2);
  assert.deepEqual(w.stats().references,[1,1]);
  for(let i=0;i<10;i++){
    await w.update([A,{...A,x:A.x+115,seat:2}]);
    assert.equal(w.get(1),city);
    assert.equal(w.get(2),city);
    assert.deepEqual(w.stats().references,[2]);
    await w.update([G,A]);
    assert.equal(w.stats().count,2);
    assert.equal(w.get(1),city);
  }
  assert.equal(freed.length,10);
  await w.update([G]);
  assert.equal(w.get(1),null);
  assert.equal(freed.at(-1),city);
  w.clear();
  assert.equal(freed.length,built.length);
  assert.equal(w.stats().count,0);
});

test('stale async load never commits after a new centre or clear, leaving an old usable surface until ready',async()=>{
  const jobs=[],freed=[];
  const w=createRoadWindows({load:(p,current)=>new Promise(resolve=>jobs.push({current,resolve})),release:d=>freed.push(d)});
  const pending=w.update([A]);
  await Promise.resolve();
  jobs[0].resolve('A');
  assert.equal(await pending,true);
  const obsolete=w.update([at(1,'G')]);
  await Promise.resolve();
  assert.equal(w.get(1),'A');
  const next=w.update([at(1,'H')]);
  await Promise.resolve();
  assert.equal(jobs[1].current(),false);
  jobs[2].resolve('H');
  await next;
  jobs[1].resolve('G');
  assert.equal(await obsolete,false);
  assert.equal(w.get(1),'H');
  assert.deepEqual(freed,['A','G']);
  const last=w.update([A]);
  await Promise.resolve();
  w.clear();
  jobs.at(-1).resolve('late');
  assert.equal(await last,false);
  assert.equal(w.get(1),null);
  assert.deepEqual(freed,['A','G','H','late']);
});

test('moving inside the envelope shares the in-flight request; failures roll back only new resources',async()=>{
  const jobs=[],freed=[];
  const w=createRoadWindows({load:p=>new Promise((resolve,reject)=>jobs.push({p,resolve,reject})),release:d=>freed.push(d)});
  const a=w.update([A]);
  const b=w.update([{...A,x:A.x+1}]);
  await Promise.resolve();
  assert.equal(jobs.length,1);
  jobs[0].resolve('A');
  await Promise.all([a,b]);
  assert.equal(w.get(1),'A');
  const next=w.update([A,G,at(3,'E')]);
  await Promise.resolve();
  jobs[1].resolve('G');
  jobs[2].reject(new Error('offline'));
  await assert.rejects(next,/offline/);
  assert.equal(w.get(1),'A');
  assert.deepEqual(freed,['G']);
  assert.equal(w.stats().count,1);
  assert.throws(()=>roadWindowRequests([A,A]),/seat/);
  assert.throws(()=>roadWindowRequests([{...G,x:NaN}]),/position/);
});

test('a wall crossing a cell boundary and a tunnel face are available without a scene',async()=>{
  const {roadStaticGrid}=await import('../src/js/world/road-network/road-window.mjs');
  let visits=0;
  const wall={x:229017,y:84,z:-49265,r:.12,rail:{x:47,y:0,z:0,height:4}};
  const face={face:true,lo:[229008,82,-49265],hi:[229011,89,-49260]};
  const grid=roadStaticGrid(()=>{visits++;return [wall,face]});
  assert.deepEqual(grid.near(229009,-49265),[wall,face]);
  assert.deepEqual(grid.near(229009,-49265),[wall,face]);
  assert.equal(visits,1);
  assert.deepEqual(grid.near(229054,-49265),[wall]);
  assert.deepEqual(grid.near(229101,-49265),[]);
  grid.clear();
  assert.equal(grid.size,0);
});
