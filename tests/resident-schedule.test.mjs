import test from 'node:test';
import assert from 'node:assert/strict';
import {residentSchedule} from '../server/resident-schedule.mjs';
import {createResidentTraffic} from '../server/resident-traffic.mjs';

function fixture(){
  const edges=[
    {id:0,way:1,from:0,to:1,x:0,z:0,endX:100,endZ:0,length:100,speed:10},
    {id:1,way:1,from:1,to:0,x:100,z:0,endX:0,endZ:0,length:100,speed:10},
  ];
  return {version:1,edges,
    busRoutes:[
      {line:'Metlink 21',direction:'a',edges:[0],departures:[28801,28901]},
      {line:'Metlink 21',direction:'b',edges:[1],departures:[28802,28902]},
    ],
    freightRoutes:[{type:'containertruck',edges:[0],departures:[28803]}],
    commutes:[{out:[0],back:[1],depart:28804,returnAt:28830}]};
}

test('independent duties select direction, freight and home after work',()=>{
  const s=residentSchedule(fixture());
  const vehicles=Array.from({length:s.size},(_,id)=>({id,type:'fit08'}));
  s.initialize(vehicles);
  assert.equal(s.route(vehicles[0]).direction,'a');
  assert.equal(s.route(vehicles[2]).direction,'b');
  assert.equal(vehicles[4].type,'containertruck');
  assert.equal(s.route(vehicles[5]).purpose,'work');
  s.tick(vehicles,4);
  assert.equal(vehicles[0].parked,1);
  s.arrive(vehicles[5],5);
  assert.equal(s.route(vehicles[5]).purpose,'home');
  assert.equal(vehicles[5].departAt,28830);
  s.tick(vehicles,86400+30);
  assert.ok(vehicles[5].departAt>=28800+86400+30);
});

test('traffic restart preserves delayed and parked duties across day boundaries',()=>{
  const graph=fixture(), schedule=residentSchedule(graph);
  const sim=createResidentTraffic(graph,{count:8,schedule});
  sim.advance(40);
  const state=JSON.parse(JSON.stringify(sim.save()));
  const resumed=createResidentTraffic(graph,{count:8,schedule:residentSchedule(graph),state});
  sim.advance(86400);
  resumed.advance(86400);
  assert.deepEqual(resumed.save(),sim.save());
});

test('a blocked departure is missed instead of launching an obsolete trip',()=>{
  const s=residentSchedule(fixture()), vehicles=Array.from({length:s.size},(_,id)=>({id,type:'fit08'}));
  s.initialize(vehicles);
  s.tick(vehicles,2);
  assert.equal(vehicles[0].parked,1);
  s.tick(vehicles,185);
  assert.equal(vehicles[0].missed,1);
  assert.equal(vehicles[0].departAt,115201);
  assert.equal(vehicles[0].parked,2);
});
