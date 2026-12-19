import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {planTrip,trafficRoute,trafficPose} from '../src/js/world/road-network/traffic-route.mjs';

function testPair(reverse=false){
  const track=roadFixture({n:120,more:[[2,100,0,120]]});
  const cars=track.roads.map((r,i)=>{
    const path=trafficRoute(track,r._start,1,lanePath,()=>.05);
    const c={id:i,path,at:0,ptr:0,speed:7,pace:.94,still:0,halfLength:2.2,halfWidth:.95};
    trafficPose(c);
    path.nodes.push({id:i+19,at:40,width:5,point:{x:i*100,y:0,z:40},turn:0,
      rank:4,fx:0,fz:1,edge:path.edges[3]});
    return c;
  });
  const drivers=[1,2].map((seat,i)=>({seat,x:i*100+1.75,y:0,z:45,fx:0,fz:1,speed:0,halfLength:2.2,halfWidth:.95}));
  if(reverse)drivers.reverse();
  const frames=[];
  for(let j=0;j<400;j++){
    if(j===200)drivers.find(p=>p.seat===2).x+=50;
    advanceTraffic(cars,drivers,track,j*.05,.05);
    frames.push(cars.map(c=>[c.z,c.speed,c.reason]));
  }
  return frames;
}
test('both stopped players block separate exits, then only the released arm advances in either player order',()=>{
  const frames=testPair();
  assert.deepEqual(frames,testPair(true));
  for(const [z,speed] of frames[199])assert.ok(z>20&&z<40&&speed<.1);
  assert.ok(frames[399][0][0]<40&&frames[399][1][0]>80);
});

function spread(){
  const players=[0,1,2,3].map(i=>player(i+1,i*8000,0));
  const roads=[];
  for(const [i,p] of players.entries())for(let j=0;j<24;j++)
    roads.push([100+i*24+j,p.position.x+(j-12)*11,-120-i*41,140]);
  const track=roadFixture({x:-20000,n:2,more:roads});
  const flow=createTraffic({role:'host',track,lanePath,nearby,ready:()=>true,random:()=>.3});
  for(let i=0;i<roads.length;i++){
    const [,x,z]=roads[i],r=track.roads[i+1];
    const trip=planTrip(track,r._start,1,()=>.3);
    trip.edges.forEach((e,j)=>{e.meter=j*10;e.index=j});
    flow.population.push({id:i,tripId:'8/'+i,trip,x,y:0,z,index:0,offset:0,updated:0,pace:.9,
      halfLength:2,halfWidth:.9,speed:1,preference:0,still:0,mileage:0});
  }
  return {players,flow};
}

test('four isolated groups share 64 detailed slots, at least twelve each, no duplicates, no starvation',()=>{
  const {players,flow}=spread();
  for(let i=0;i<48;i++)flow.tickPlayers(.05,i*.05,players.toReversed(),'normal');
  const counts=players.map((p,i)=>flow.cars.filter(c=>Math.floor(c.id/24)===i).length);
  assert.ok(counts.every(n=>n>=12),counts.join(','));
  assert.equal(new Set(flow.cars.map(c=>c.id)).size,64);
  const last=flow.cars.at(-1);
  last.body={age:0,speed:0};
  flow.tickPlayers(.05,3,players.slice(0,2),'normal');
  assert.ok(flow.cars.includes(last)&&last.body);
  assert.ok(flow.cars.length<=64);
});

test('a second observer on the same trajectory cannot multiply demand, mileage, signals or departures in 60 seconds',()=>{
  function run(count){
    const track=roadFixture();
    let calls=0;
    const flow=createTraffic({role:'host',round:4,track,lanePath,random:()=>.3,
      nearby,ready:()=>true,addresses(budget,add){
        if(calls++)return;
        for(let i=1;i<550;i++)add({x:0,z:i*10,street:i<20?'Karori Road':'Lambton Quay'});
      }});
    const players=Array.from({length:count},(_,i)=>player(i,0,2150));
    for(let k=0;k<1200;k++)flow.tickPlayers(.05,k*.05,players,'auto',{hour:k?6.4:5});
    assert.equal(calls,1200);
    assert.ok(Math.abs(flow.elapsed-60)<1e-8);
    assert.ok(flow.population.length>0);
    return {next:flow.lines[0].next,rows:flow.population.map(c=>[c.id,c.serviceId,c.speed,c.mileage,c.at])};
  }
  assert.deepEqual(run(1),run(2));
});
