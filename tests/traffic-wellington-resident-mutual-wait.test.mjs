import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficSameLevel} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';

// The first cycles in weak-2 and weak-4, with their recorded player obstacles.
// Routes retain the complete edges from 40 m behind to 150 m ahead of each car.
for(const name of ['bowen-street','waterloo-quay']){
  const recorded=JSON.parse(gunzipSync(readFileSync(new URL(
    './fixtures/wellington-'+name+'-mutual-wait.json.gz',import.meta.url))));
  for(const reverse of [false,true])test(
    name+' mutual wait clears safely within 60 seconds '+(reverse?'in reverse order':'in forward order'),()=>{
    const {cars,players,track,tick}=restoreTrafficScene(recorded.scene);
    const watched=recorded.ids.map(id=>cars.find(c=>c.id===id));
    assert.ok(watched.every(Boolean),'both recorded vehicles are present');
    const starts=watched.map(c=>c.at);
    const order=reverse?cars.slice().reverse():cars.slice();
    const pairs=[];
    const [rear,front]=watched;
    const tail=()=> (front.x-rear.x)*rear.fx+(front.z-rear.z)*rear.fz-
      front.halfLength*Math.abs(front.fx*rear.fx+front.fz*rear.fz)-
      front.halfWidth*Math.abs(front.fz*rear.fx-front.fx*rear.fz);
    let clearance=tail();
    const all=cars.concat(players);
    for(let i=0;i<cars.length;i++)for(let j=i+1;j<all.length;j++){
      const a=cars[i],b=all[j];
      const initial=trafficSameLevel(a,b,1.65)&&footprintContact(a,b,.035);
      pairs.push({a,b,initial:initial?.bestDepth||0,separated:!initial});
    }
    // Already overlapping when recorded. On a bend the minimum SAT axis
    // can rotate by a fraction of a millimetre as the bumper moves away.
    assert.ok(pairs.some(p=>p.initial>0),'recording must retain the initial conflict');
    const crossings=new Set();
    let separated=false;
    for(let step=1;step<=3600;step++){
      const previous=cars.map(c=>({x:c.x,z:c.z}));
      advanceTraffic(order,players,track,(tick+step)/60,1/60,event=>{
        if(!recorded.ids.includes(event.id))return;
        const key=event.id+'/'+event.node;
        assert.ok(!crossings.has(key),'duplicate crossing '+key);
        crossings.add(key);
      });
      assert.equal(cars.length,recorded.scene.cars.length,'no vehicles removed');
      for(const [i,c] of cars.entries()){
        assert.ok(Math.hypot(c.x-previous[i].x,c.z-previous[i].z)<.6,
          'vehicle teleported '+c.id);
      }
      for(const pair of pairs){
        const {a,b}=pair;
        const hit=trafficSameLevel(a,b,1.65)&&footprintContact(a,b,.035);
        if(!hit){pair.separated=true;continue}
        assert.ok(!pair.separated,'new contact '+a.id+'/'+b.id);
        assert.ok(hit.bestDepth<=pair.initial+.001,'increased penetration '+a.id+'/'+b.id);
        assert.equal(rear.at,starts[0],'the following car must wait');
        const next=tail();
        assert.ok(next>=clearance-1e-8,'the front car reversed into the queue');
        clearance=next;
      }
      separated=pairs.every(p=>p.separated);
      if(separated&&watched.every((c,i)=>c.at>starts[i]+12))break;
    }
    const progress=watched.map((c,i)=>c.at-starts[i]);
    assert.ok(separated&&progress.every(d=>d>12),JSON.stringify({reverse,separated,progress,
      vehicles:watched.map(c=>[c.id,c.reason,c.leaderId])}));
  });
  for(const obstacle of ['player','closure'])test(name+' keeps the queue behind a '+obstacle,()=>{
    const {cars,players,track,tick}=restoreTrafficScene(recorded.scene);
    const leader=cars.find(c=>c.id===recorded.ids[1]);
    const start=leader.at;
    if(obstacle==='player'){
      const {x,y,z,fx,fz}=leader,d=leader.halfLength+2.5;
      const player={id:-6,seat:5,x:x+fx*d,y,z:z+fz*d,fx,fz,halfLength:2.2,halfWidth:1,speed:0};
      assert.ok(!footprintContact(leader,player));
      players.push(player);
    }else{
      const {from,to}=leader.edge;
      track.reports.segments.set(Math.min(from,to),{closed:true});
    }
    for(let step=1;step<=360;step++){
      advanceTraffic(cars,players,track,(tick+step)/60,1/60);
      assert.equal(leader.at,start,'recovery cannot override a road control or a player');
    }
  });
}
