import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';

const source=JSON.parse(fs.readFileSync(new URL('./fixtures/bolton-opposing-stall.json',import.meta.url)));

function bolton(){
  const {cars,track}=restoreTrafficScene(source);
  return {cars,track};
}

function tick(cars,track,step,players=[],events=[]){
  advanceTraffic(cars,players,track,step/60,1/60,event=>{
    if(event.node===29481)events.push(event.id);
  });
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)
    assert.ok(!footprintContact(cars[i],cars[j],.035),'full vehicle bodies retain the 35 mm clearance');
  for(const car of cars)for(const player of players)
    assert.ok(!footprintContact(car,player,.035),'traffic retains the player clearance');
}

function activeReverse(){
  const {cars,track}=bolton(),[truck,turn]=cars;
  for(let i=0;i<180;i++){
    tick(cars,track,i);
    if(turn.nodeSpace?.phase==='reverse')return {cars,track,truck,turn,step:i+1};
  }
  assert.fail('the stopped turning car did not receive a verified reverse-space reservation');
}

test('Bolton opposing rigid truck yields within its lane and the short turning car clears once',()=>{
  const outcomes=[];
  for(const reverse of [false,true]){
    const {cars,track}=bolton(),[truck,turn]=cars,order=reverse?[...cars].reverse():cars.slice();
    const before=truck.at,events=[];
    let retreat=0,previous=truck.at,cleared=false;
    for(let i=0;i<3600;i++){
      tick(order,track,i,[],events);
      retreat+=Math.max(0,previous-truck.at);previous=truck.at;
      if(turn.at>47&&truck.at>45){cleared=true;break}
    }
    assert.ok(cleared,JSON.stringify(cars.map(c=>[c.id,c.at,c.reason,c.leaderId,c.nodeSpace?.phase])));
    assert.ok(retreat>0&&retreat<=.501,'the rigid truck retreats only the minimum verified distance');
    assert.ok(truck.at>before+20,'the truck proceeds after the turning vehicle clears');
    assert.deepEqual(events,[truck.id]);
    outcomes.push(cars.map(c=>c.at));
  }
  assert.deepEqual(...outcomes);
});

test('Bolton reverse-space is rechecked against controls, changed routes and people',()=>{
  for(const change of ['stop','red','closure','dwell','player','path','impact','remove','trailer','bus']){
    const {cars,track,truck,turn,step}=activeReverse();
    const before=truck.at,players=[];
    if(change==='stop')truck.path.signs.push({at:truck.at-.1,h:{stop:1}});
    if(change==='red'){
      const d=truck.halfLength*.4;
      const edge={road:truck.edge.road,from:truck.edge.from,to:truck.edge.to,start:truck.at-4,end:truck.at+1,
        length:5,origin:{x:truck.x-4*truck.fx,z:truck.z-4*truck.fz},fx:truck.fx,fz:truck.fz,limit:50};
      truck.path.edges.push(edge);
      track.signalStops=new Map([[edge.road.id,[{controller:0,axes:2,phase:1,fx:truck.fx,fz:truck.fz,
        sx:truck.x-truck.fx*d,sz:truck.z-truck.fz*d}]]]);
    }
    if(change==='closure')track.reports={segments:new Map([[Math.min(truck.edge.from,truck.edge.to),{closed:true}]])};
    if(change==='dwell'){truck.haltAt=[truck.at];truck.haltUntil=100}
    if(change==='player'){
      const player={...truck,id:-1,seat:0,halfLength:2,halfWidth:.9,at:truck.at-truck.halfLength-2-.1,speed:0};
      player.ptr=0;player.path=truck.path;
      trafficPose(player);players.push(player);
    }
    if(change==='path')truck.path={...truck.path};
    if(change==='impact')truck.impact={x:0,z:0,vx:0,vz:0};
    if(change==='remove')cars.splice(cars.indexOf(truck),1);
    if(change==='trailer')truck.trailer={x:truck.x,z:truck.z,fx:truck.fx,fz:truck.fz,halfLength:4,halfWidth:1.2};
    if(change==='bus')truck.busLine={id:'test'};
    turn.nodeCheckAt=100;
    const start=truck.at;
    for(let i=0;i<120;i++)tick(cars,track,step+i,players);
    assert.equal(truck.at,start,change);
    assert.equal(turn.nodeSpace,null,change);
    assert.ok(Math.abs(before-start)<1e-8);
  }
});
