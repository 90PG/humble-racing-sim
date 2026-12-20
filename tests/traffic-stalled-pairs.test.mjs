import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

const scenes=['stout-turn','barnard-bend'].map(name=>
  JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/'+name+'.json.gz',import.meta.url)))));
function replay(scene,reverse,obstruction){
  const {cars,players,track,tick}=restoreTrafficScene(scene);
  const [waiting,driver]=cars,order=reverse?[driver,waiting]:cars;
  const start=cars.map(c=>c.at),events=[];
  let retreat=0;
  if(obstruction==='player'){
    const player={...waiting,id:-1,seat:9,at:waiting.at-2*waiting.halfLength-.35};
    trafficPose(player);
    assert.ok(!cars.some(c=>footprintContact(c,player,.035)));
    players.push(player);
  }
  if(obstruction==='closure')track.reports.segments.set(Math.min(driver.edge.from,driver.edge.to),{closed:true});
  if(obstruction==='stop')waiting.path.signs.push({at:waiting.at-.2,h:{stop:1}});
  for(let i=1;i<=2400;i++){
    const prev=waiting.at;
    advanceTraffic(order,players,track,(tick+i)/60,1/60,e=>events.push(e.id+'/'+e.node));
    retreat+=Math.max(0,prev-waiting.at);
    assert.ok(!footprintContact(...cars,.035));
    for(const c of cars)for(const p of players)assert.ok(!footprintContact(c,p,.035));
    if(cars.every((c,j)=>c.at>start[j]+16))break;
  }
  if(obstruction){
    assert.equal(retreat,0);
    assert.equal(driver.at,start[1]);
  }else{
    assert.ok(cars.every((c,j)=>c.at>start[j]+16),JSON.stringify(cars.map((c,j)=>[c.id,c.at-start[j],c.reason,c.leaderId])));
    assert.equal(events.length,new Set(events).size);
  }
  return {retreat,events};
}

test('the committed Stout turn can clear its stationary neighbour without reversing',()=>{
  for(const reverse of [false,true]){
    const {retreat,events}=replay(scenes[0],reverse);
    assert.equal(retreat,0);
    assert.deepEqual(events,['7110/44477','7050/44477']);
  }
});
test('opposing Barnard traffic makes room for a rigid truck on a bend without a junction',()=>{
  for(const reverse of [false,true]){
    const {retreat,events}=replay(scenes[1],reverse);
    assert.ok(retreat>0&&retreat<=2);
    assert.deepEqual(events,[]);
  }
});
test('a blocked Barnard bend never authorises reverse across a sign, player or closure',()=>{
  for(const lock of ['stop','player','closure'])replay(scenes[1],false,lock);
});
test('a closure part way through a retreat stops the manoeuvre on that tick',()=>{
  for(const index of [0,1]){
    const {cars,players,track,tick}=restoreTrafficScene(scenes[1]);
    const [waiting,driver]=cars;
    const step=i=>advanceTraffic(cars,players,track,(tick+i)/60,1/60);
    step(1);
    assert.equal(driver.nodeSpace?.phase,'reverse');
    const before=waiting.at,{from,to}=cars[index].edge;
    track.reports.segments.set(Math.min(from,to),{closed:true});
    for(let i=2;i<=120;i++)step(i);
    assert.equal(waiting.at,before);
    assert.equal(driver.nodeSpace,null);
  }
});
