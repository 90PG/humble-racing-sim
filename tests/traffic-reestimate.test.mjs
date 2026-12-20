import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficReestimateQueue} from '../src/js/world/road-network/traffic-reestimate.mjs';
import {directedTrafficTrip} from '../src/js/world/road-network/traffic-route.mjs';

function detourGraph(closed=true){
  const roads=[],samples=[],junctionBySample=new Map();
  const add=(id,points)=>{
    const start=samples.length,road={id,rank:4,structure:0,_start:start,_end:start+points.length-1,w:7,lanes:2,oneway:true};
    roads.push(road);
    points.forEach(([x,z])=>samples.push({road:roads.length-1,w:7,lanes:2,p:{x,y:0,z}}));
  };
  add(1,[[0,0],[0,10],[0,20],[0,30]]);
  add(2,[[0,10],[10,10],[10,20],[0,20]]);
  junctionBySample.set(1,[1,4]);junctionBySample.set(4,[1,4]);
  junctionBySample.set(2,[2,7]);junctionBySample.set(7,[2,7]);
  const segments=new Map();if(closed)segments.set(1,{closed:true,factor:0});
  const traffic={limit:()=>50,lanes:()=>undefined,allows:()=>true};
  return {roads,samples,junctionBySample,streets:{traffic},reports:{segments}};
}

test('incident re-estimation is deduplicated, budgeted, and cooled down',()=>{
  const q=createTrafficReestimateQueue({cooldown:10,max:3}),seen=[];
  assert.equal(q.enqueue('a',()=>{seen.push('a');return {route:[1,2]}},0),true);
  assert.equal(q.enqueue('a',()=>({route:[9]}),0),false);
  assert.equal(q.enqueue('b',()=>{seen.push('b');return {route:[3]}},0),true);
  assert.equal(q.enqueue('c',()=>({reason:'blocked'}),0),true);
  assert.equal(q.enqueue('d',()=>({route:[4]}),0),false);
  assert.deepEqual(q.drain({jobs:1,budget:8,now:1}),[{id:'a',route:[1,2]}]);
  assert.deepEqual(q.drain({jobs:4,budget:8,now:1}),[{id:'b',route:[3]},{id:'c',route:null,reason:'blocked'}]);
  assert.equal(q.enqueue('a',()=>({route:[5]}),5),false);
  assert.equal(q.enqueue('a',()=>({route:[5]}),11),true);
  assert.deepEqual(q.drain({jobs:1,budget:8,now:11}),[{id:'a',route:[5]}]);
  assert.deepEqual(seen,['a','b']);
});

test('all searches in a tick share one expansion budget and unfinished work remains queued',()=>{
  const q=createTrafficReestimateQueue(),seen=[];
  for(let id=0;id<4;id++){
    let left=700;
    q.enqueue(id,budget=>{
      const used=Math.min(left,budget.remaining);left-=used;budget.remaining-=used;
      if(left)return {pending:true};
      seen.push(id);return {route:[id]};
    });
  }
  assert.deepEqual(q.drain({jobs:4,budget:2048,now:1}),[
    {id:0,route:[0]},{id:1,route:[1]}]);
  assert.ok(q.size>0);
  assert.deepEqual(seen,[0,1]);
  assert.deepEqual(q.drain({jobs:4,budget:2048,now:2}),[
    {id:2,route:[2]},{id:3,route:[3]}]);
});

test('a blocked connector uses a legal detour and a blocked sole exit stays closed',()=>{
  const track=detourGraph(),planner=directedTrafficTrip(track,[1],[3],{limit:100,minLength:1});
  const result=planner.run({remaining:100});
  assert.ok(result?.edges);
  assert.ok(result.edges.some(edge=>edge.road.id===2));
  assert.ok(!result.edges.some(edge=>Math.min(edge.from,edge.to)===1));
  const isolated=detourGraph(false);
  isolated.junctionBySample.set(1,[1]);isolated.junctionBySample.set(4,[4]);
  isolated.junctionBySample.set(2,[2]);isolated.junctionBySample.set(7,[7]);
  isolated.reports.segments.set(1,{closed:true,factor:0});
  assert.equal(directedTrafficTrip(isolated,[1],[3],{limit:100,minLength:1}).run({remaining:100}),null);
});

test('long-road searches resume within one shared per-step budget without starvation',()=>{
  const count=7000,road={id:10,rank:4,structure:0,_start:0,_end:count,w:7,lanes:1,oneway:true};
  const track={roads:[road],samples:Array.from({length:count+1},(_,i)=>({road:0,w:7,lanes:1,p:{x:0,y:0,z:i*5}})),
    junctionBySample:new Map(),streets:{traffic:{limit:()=>50,lanes:()=>undefined,allows:()=>true}},
    reports:{segments:new Map()}};
  const queue=createTrafficReestimateQueue(),searches=[];
  for(let id=0;id<8;id++){
    const search=directedTrafficTrip(track,[id],[count],{limit:12000,minLength:1});
    searches.push(search);
    assert.equal(queue.enqueue(id,budget=>{
      const result=search.run(budget);
      return result===undefined?{pending:true}:result?{route:result.edges}:{reason:'no-legal-route'};
    }),true);
  }
  const completed=[];
  let ticks=0,previous=0;
  while(queue.size&&ticks<40){
    completed.push(...queue.drain({jobs:4,budget:2048,now:++ticks/60}));
    const total=searches.reduce((sum,search)=>sum+search.expansions,0);
    assert.ok(total-previous<=2048,'all jobs share the same expansion allowance');
    previous=total;
  }
  assert.equal(queue.size,0);
  assert.equal(completed.length,8);
  assert.ok(ticks>8,'long routes must yield across simulation steps');
  for(const result of completed){
    assert.ok(result.route.length>6900);
    assert.equal(result.route.at(-1).to,count);
  }
});

import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {laneGeometry,trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {roadFixture,lanePath,player} from './fixtures/traffic-world.mjs';

test('a parked human blocks the exit, only a legal upstream turn replaces the trip',()=>{
  for(const allowed of [true,false]){
    const track=roadFixture({n:40,oneway:true,more:[[2,0,0,6]]});
    [[0,150],[25,150],[25,180],[25,200],[25,220],[0,220]].forEach(([x,z],i)=>{
      track.samples[40+i].p={x,y:0,z};
    });
    for(const group of [[15,40],[22,45]])for(const i of group)track.junctionBySample.set(i,group);
    track.streets.traffic.allows=(a,b)=>allowed||b!==2;
    const flow=createTraffic({role:'host',track,lanePath,ready:()=>true,random:()=>.3});
    const trip=directedTrafficTrip(track,[0],[39]).run({remaining:500});
    trip.edges.forEach((e,i)=>{e.index=i;e.meter=i*10});
    const path=laneGeometry(track,trip.edges,lanePath,()=>.3);
    const c={trip,path,id:100,tripId:'0/100',destination:39,at:0,ptr:0,mileage:0,
      speed:0,pace:1,preference:.3,halfLength:2.2,halfWidth:.9,still:0,type:'sedan05'};
    trafficPose(c);
    flow.population.push(c);
    const human=player(1,c.x,170);
    const tick=i=>flow.tick(1/60,i/60,human,'busy');
    for(let i=1;i<=1800;i++)tick(i);
    assert.equal(c.trip.edges.some(e=>e.road.id===2),allowed);
    if(!allowed){assert.ok(c.z<170);assert.equal(c.speed,0)}
    const selected=c.trip;
    human.position.x=50;
    for(let i=1801;i<=2100;i++)tick(i);
    assert.equal(c.trip,selected);
    assert.ok(c.speed>0);
  }
});
