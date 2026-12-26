import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficSameLevel,trafficStation} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

function load(name){
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./fixtures/'+name+'.json.gz',import.meta.url))));
}

function assertNoContacts(cars){
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)
    assert.ok(!trafficSameLevel(cars[i],cars[j],1.65)||!footprintContact(cars[i],cars[j],.035),
      `contact ${cars[i].id}/${cars[j].id}`);
}

test('Khandallah multi-junction wait cycle clears with one small retreat in either update order',()=>{
  const scene=load('khandallah-cycle');
  const ids=[40,135,445,999,1152,1226,1800,2238,2303,2522];
  const runs=[];
  for(const reverse of [false,true]){
    const {cars,track,tick}=restoreTrafficScene(scene);
    const order=reverse?cars.slice().reverse():cars;
    const watched=ids.map(id=>cars.find(c=>c.id===id));
    const start=watched.map(c=>({x:c.x,z:c.z,at:c.at})),minAt=watched.map(c=>c.at);
    const events=[];
    for(let step=1;step<=3600;step++){
      advanceTraffic(order,[],track,(tick+step)/60,1/60,e=>events.push(e.id+'/'+e.node));
      assertNoContacts(cars);
      for(let i=0;i<watched.length;i++)minAt[i]=Math.min(minAt[i],watched[i].at);
    }
    const progress=watched.map((c,i)=>Math.hypot(c.x-start[i].x,c.z-start[i].z));
    const back=ids.map((_,i)=>start[i].at-minAt[i]);
    assert.ok(progress.every(d=>d>12),JSON.stringify({reverse,progress}));
    assert.ok(Math.max(...back)<=3.01,JSON.stringify(back));
    assert.ok(back.filter(b=>b>.05).length<=2,JSON.stringify(back));
    assert.equal(events.length,new Set(events).size,'duplicate crossing');
    runs.push(watched.map(c=>c.at));
  }
  for(let i=0;i<runs[0].length;i++)assert.ok(Math.abs(runs[0][i]-runs[1][i])<1,'order changed progress');
});

test('Khandallah starved approach and spillback queue clear in either update order',()=>{
  const scene=load('khandallah-starve');
  const ids=[1206,506,624];
  const runs=[];
  for(const reverse of [false,true]){
    const {cars,track,tick}=restoreTrafficScene(scene);
    const order=reverse?cars.slice().reverse():cars;
    const watched=ids.map(id=>cars.find(c=>c.id===id));
    const start=watched.map(c=>({x:c.x,z:c.z,at:c.at})),minAt=watched.map(c=>c.at);
    for(let step=1;step<=2700;step++){
      advanceTraffic(order,[],track,(tick+step)/60,1/60);
      assertNoContacts(cars);
      for(let i=0;i<watched.length;i++)minAt[i]=Math.min(minAt[i],watched[i].at);
    }
    const progress=watched.map((c,i)=>Math.hypot(c.x-start[i].x,c.z-start[i].z));
    assert.ok(progress.every(d=>d>40),JSON.stringify({reverse,progress}));
    assert.ok(minAt.every((m,i)=>start[i].at-m<.05),'no retreat needed to clear');
    runs.push(watched.map(c=>c.at));
  }
  for(let i=0;i<runs[0].length;i++)assert.ok(Math.abs(runs[0][i]-runs[1][i])<1,'order changed progress');
});

test('cycle recovery respects a permanent red signal, a closure and a stop sign on the retreat',()=>{
  const scene=load('khandallah-cycle');
  {
    const {cars,track,tick}=restoreTrafficScene(scene);
    const d=cars.find(c=>c.id===1226),start=d.at;
    const pt=d.path.points.reduce((best,p)=>Math.abs(p.at-(d.at+6))<Math.abs(best.at-(d.at+6))?p:best,d.path.points[0]);
    const edge=pt.edge;
    const h={controller:0,axes:1,phase:10,walk:0,ramp:0,fx:edge.fx,fz:edge.fz,sx:pt.x,sz:pt.z};
    track.signalStops.set(edge.road.id,[...(track.signalStops.get(edge.road.id)||[]),h]);
    const station=trafficStation(edge,h.sx,h.sz);
    assert.ok(Number.isFinite(station)&&station>d.at);
    for(let step=1;step<=3600;step++){
      advanceTraffic(cars,[],track,(tick+step)/60,1/60);
      assert.ok(d.at+d.halfLength<=station+1e-6,'crossed red signal');
      assertNoContacts(cars);
    }
    assert.ok(d.at<start+6);
  }
  {
    const {cars,track,tick}=restoreTrafficScene(scene);
    const d=cars.find(c=>c.id===1226),start=d.at;
    const e=d.path.edges.find(e=>e.start>d.at&&e.start<d.at+30);
    assert.ok(e);
    track.reports.segments.set(Math.min(e.from,e.to),{closed:true});
    for(let step=1;step<=3600;step++){
      advanceTraffic(cars,[],track,(tick+step)/60,1/60);
      assert.ok(d.at<e.start,'crossed closure');
      assertNoContacts(cars);
    }
    assert.equal(d.at,start);
  }
  for(const stop of [1,0]){
    const {cars,track,tick}=restoreTrafficScene(scene);
    const c=cars.find(c=>c.id===2522),start=c.at,signAt=start-2.5;
    c.path.signs.push({at:signAt,h:{stop}});
    for(let step=1;step<=3600;step++){
      advanceTraffic(cars,[],track,(tick+step)/60,1/60);
      assert.ok(c.at>=signAt,'centre crossed a traffic sign in reverse');
      assertNoContacts(cars);
    }
  }
});
