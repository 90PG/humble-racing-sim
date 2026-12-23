import test from 'node:test';
import assert from 'node:assert/strict';
import {observeQueues} from './fixtures/queue-monitor.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

test('an arrival overlapping the tail on Aurora Terrace is reported even when the cab is downhill',()=>{
  const host={};
  observeQueues(host);
  const cab={...stopped(404,3176),x:0,y:0,z:0,fx:0,fz:1,halfLength:3.415,halfWidth:1.245,
    rearLength:13.94,trailer:{x:0,z:-7.14,fx:0,fz:1,halfWidth:1.25,halfLength:6.8},
    edge:{road:{id:18757117,structure:0}}};
  const car={...stopped(3875,404),x:0,z:-10.56,y:2.32,fx:0,fz:1,halfLength:1.95,
    halfWidth:.8475,edge:{road:{id:18757117,structure:0}}};
  const overpass={...car,id:9,tripId:909,y:8.32,edge:{road:{id:12,structure:1}}};
  host.observeEntries(60,[cab],footprintContact);
  const result=host.observeEntries(61,[overpass,cab,car],footprintContact);
  assert.equal(result.checked,3);
  assert.equal(result.overlaps,1);
  assert.deepEqual(result.first.ids,[3875,404]);
  assert.equal(result.first.tick,61);
  assert.equal(host.observeEntries(62,[car,cab],footprintContact).overlaps,1);
  assert.equal(host.observeEntries(63,[{...car,tripId:1234},cab],footprintContact).overlaps,2);
});

test('a lane change under an existing ID is checked even when no car enters',()=>{
  const host={};
  observeQueues(host);
  const a={id:1,tripId:'1',x:0,y:0,z:0,fx:0,fz:1,path:{}};
  const b={...a,id:2,tripId:'2',x:3.5,path:{}};
  host.observeEntries(1,[a,b],footprintContact);
  a.path={};b.path={};b.x=0;
  host.observeEntries(2,[b,a],footprintContact);
  const result=host.observeEntries(3,[a,b],footprintContact);
  assert.equal(result.checked,2);
  assert.equal(result.overlaps,0);
  assert.equal(result.rebuilt,2);
  assert.equal(result.rebuildOverlaps,1);
  assert.equal(result.firstRebuild.tick,2);
});

function stopped(id,leaderId){
  return {id,tripId:100+id,at:8,x:3,z:id*6,still:2,reason:'yield',leaderId};
}
function observe(){
  const target={};
  observeQueues(target);
  return target.observeQueue;
}

test('a queue keeps its time when the leader changes without clearing the lane',()=>{
  const read=observe(),cars=[stopped(3,2),stopped(2,1),stopped(1,2)];
  read(60,cars);
  cars[1].leaderId=null;
  cars[2].at+=.5;
  assert.deepEqual(read(360,cars).samples,[{key:'1/2',age:5,ids:[1,2]}]);
  cars[2].reason='signal';
  cars[2].leaderId=null;
  assert.equal(read(3660,cars).peak.seconds,60);
  cars[2].z+=1.1;
  assert.equal(read(3720,cars).peak.seconds,60);
});
test('reused vehicle IDs do not inherit a previous trip’s mutual wait',()=>{
  const read=observe(),cars=[stopped(1,2),stopped(2,1)];
  read(0,cars);
  read(240,cars);
  cars[1].tripId++;
  cars[1].leaderId=-1;
  cars[1].still=85;
  const result=read(6000,cars);
  assert.equal(result.peak.seconds,4);
  assert.equal(result.longest.seconds,85);
  assert.equal(result.longest.leader,-1);
});
test('a stopped queue ending at a human or signal has no cycle',()=>{
  for(const leader of [-1,null]){
    const read=observe(),cars=[stopped(1,2),stopped(2,3),stopped(3,leader)];
    cars[2].reason=leader===null?'signal':'follow';
    read(0,cars);
    cars[0].still=92;
    const result=read(5400,cars);
    assert.equal(result.peak.seconds,0);
    assert.deepEqual(result.longest.queue.map(q=>q.id),[1,2,3]);
    assert.equal(result.longest.queue.at(-1).leader,leader);
  }
});

test('rebuilding a route does not count as physically moving out of a cycle',()=>{
  const read=observe(),cars=[stopped(1,2),stopped(2,1)];
  read(0,cars);
  cars[0].at=0;
  cars[0].leaderId=null;
  assert.equal(read(600,cars).peak.seconds,10);
  cars[0].x+=1.2;
  const result=read(1200,cars);
  assert.equal(result.peak.seconds,10);
  assert.equal(result.unobserved,null);
});

test('a cycle cut short by a window change is reported separately from a confirmed departure',()=>{
  const read=observe(),cars=[stopped(1,2),stopped(2,1)];
  read(600,cars);
  read(3480,cars);
  const result=read(3540,[cars[0]]);
  assert.deepEqual(result.unobserved,{ids:[1,2],tick:3480,seconds:48});
  assert.equal(result.peak.seconds,48);
  assert.equal(read(3600,[]).unobserved.seconds,48);
});

test('a shorter unresolved wait at the end is still visible after an older peak',()=>{
  const read=observe(),first=[stopped(1,2),stopped(2,1)],last=[stopped(4,3),stopped(3,4)];
  read(0,first);
  read(2400,first);
  first[0].z+=2;
  read(2700,last);
  last[0].leaderId=null;
  last[1].x+=.6;
  const result=read(3000,last);
  assert.equal(result.peak.seconds,40);
  assert.deepEqual(result.active,[{ids:[3,4],tick:3000,seconds:5}]);
  last[1].x+=.5;
  assert.deepEqual(read(3060,last).active,[]);
  assert.deepEqual(result.active,[{ids:[3,4],tick:3000,seconds:5}]);
});

test('a lost trip and a continuing wait at the same time have independent records',()=>{
  const read=observe(),first=[stopped(1,2),stopped(2,1)],next=[stopped(3,4),stopped(4,3)];
  read(0,[...first,...next]);
  read(120,[...first,...next]);
  const result=read(180,next);
  assert.deepEqual(result.unobserved,{ids:[1,2],tick:120,seconds:2});
  assert.deepEqual(result.active,[{ids:[3,4],tick:180,seconds:3}]);
});
