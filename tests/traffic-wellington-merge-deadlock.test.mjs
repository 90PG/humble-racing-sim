import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose,trafficSameLevel} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';

const recorded=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/wellington-bowen-merge.json.gz',import.meta.url))));

test('mutual Bowen merge yields one controlled retreat and clears in either order',()=>{
  const outcomes=[];
  for(const reverse of [false,true]){
    const {cars,players,track,tick}=restoreTrafficScene(recorded.scene);
    const watched=cars.filter(car=>recorded.ids.includes(car.id));
    const start=new Map(watched.map(car=>[car,car.at]));
    const order=reverse?cars.slice().reverse():cars.slice();
    let previous=watched[1].at,reverseMetres=0;
    const crossings=[];
    for(let step=1;step<=3600;step++){
      advanceTraffic(order,players,track,(tick+step)/60,1/60,event=>{
        if(recorded.ids.includes(event.id)&&event.node===51854)crossings.push(event.id);
      });
      reverseMetres+=Math.max(0,previous-watched[1].at);
      previous=watched[1].at;
      for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
        const a=cars[i],b=cars[j];
        if(trafficSameLevel(a,b,1.65))assert.ok(!footprintContact(a,b,.035),`contact ${a.id}/${b.id}`);
      }
      if(watched.every(car=>car.at-start.get(car)>12))break;
    }
    assert.ok(watched.every(car=>car.at-start.get(car)>12),JSON.stringify(watched.map(car=>[
      car.id,car.at-start.get(car),car.reason,car.leaderId,
    ])));
    assert.deepEqual(crossings,[10520]);
    assert.ok(reverseMetres>0&&reverseMetres<=.501,'retreat limited to one half metre');
    outcomes.push(watched.map(car=>car.at-start.get(car)));
  }
  assert.equal(outcomes.length,2);
  for(let i=0;i<outcomes[0].length;i++)
    assert.ok(Math.abs(outcomes[0][i]-outcomes[1][i])<1,
      `update order changed movement for ${recorded.ids[i]}`);
});

test('an exit blocked by a parked player never starts a rolling reverse target',()=>{
  const {cars,players,track,tick}=restoreTrafficScene(recorded.scene);
  const [first,second]=recorded.ids.map(id=>cars.find(c=>c.id===id));
  const parked={...first,id:-1,seat:8,at:first.at+7,speed:0};
  trafficPose(parked);
  assert.ok(!cars.some(c=>footprintContact(c,parked,.035)));
  players.push(parked);
  const start=second.at;
  for(let step=1;step<=1080;step++){
    advanceTraffic(cars,players,track,(tick+step)/60,1/60);
    assert.ok(!footprintContact(first,second,.035));
    assert.equal(second.at,start,'do not reverse if the leading car cannot clear the conflict');
  }
});
