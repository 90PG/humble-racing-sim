import {test} from 'node:test';
import assert from 'node:assert/strict';
import {speedingDriver,trafficSpeedFactor} from '../src/js/world/road-network/traffic-speed.mjs';
import {lanePath,roadFixture} from './fixtures/traffic-world.mjs';
import {nzTrafficIndex} from '../src/js/world/streaming/nz-streets.mjs';
import {trafficPose,trafficRoute} from '../src/js/world/road-network/traffic-route.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {advanceJourney} from '../src/js/world/road-network/traffic-trips.mjs';
import {packTrafficCar,unpackTrafficCar} from '../src/js/world/road-network/traffic-handover.mjs';

const resident=Array.from({length:1000},(_,residentId)=>({residentId,pace:.9,basePace:.9})).find(speedingDriver);
function detailed(extra={},track=roadFixture()){
  const c={...resident,id:1,at:0,speed:0,still:0,waited:0,halfLength:2.25,halfWidth:.9,
    path:trafficRoute(track,0,1,lanePath,()=>0),...extra};
  trafficPose(c);return c;
}
function run(c,track={},seconds=20){for(let i=0;i<seconds*10;i++)advanceTraffic([c],[],track,i/10,.1)}
function journey(c,roundabout=false){return {...c,sourceTrip:5,type:'fit08',x:0,y:0,z:0,yaw:0,mileage:0,
  journey:{length:10000,points:new Float64Array([0,0,0,0,0,0,10000,10000]),spans:[{way:1,dir:1,limit:50,start:0,end:10000,first:0,last:1,roundabout}]}}}

test('one in ten ordinary identities have a deterministic preference, heavy vehicles excluded',()=>{
  const n=Array.from({length:10000},(_,residentId)=>speedingDriver({residentId})).filter(Boolean).length;
  assert.ok(n>900&&n<1100,`${n}/10000`);
  assert.equal(speedingDriver({...resident,cap:25}),false);
  assert.equal(speedingDriver({...resident,busLine:'bus'}),false);
  assert.equal(speedingDriver({...resident,trailer:{}}),false);
  assert.equal(speedingDriver({...resident,id:99}),speedingDriver({...resident,id:3}));
  assert.equal(speedingDriver({profileId:resident.residentId,id:19,tripId:'next'}),true);
  const ordinary=detailed({residentId:0});
  run(ordinary);
  assert.ok(ordinary.speed*3.6<=50&&ordinary.speed*3.6>40);
});

test('actual detailed and distant speeds agree and respond to weather',()=>{
  const c=detailed();run(c);
  assert.ok(c.speed>50/3.6&&c.speed<=50*1.1/3.6+1e-9);
  const far=journey({...resident,speed:0});
  for(let i=0;i<200;i++)advanceJourney(far,.1);
  assert.ok(Math.abs(far.speed-c.speed)<1e-8);
  const wet=detailed({pace:resident.basePace*.8});run(wet);
  assert.ok(wet.speed<c.speed*.81&&wet.speed>0);
  assert.ok(Math.abs(trafficSpeedFactor({...resident,pace:resident.basePace*.8})-.88)<1e-9);
});

test('curve, roundabout, closures and heavy caps continue to control actual speed',()=>{
  const curve=detailed();for(const p of curve.path.points){p.cap=p.fastCap=5;p.safetyCap=5}run(curve);
  assert.ok(curve.speed<=5*curve.pace);
  const ring=roadFixture({oneway:true});ring.roads[0].roundabout=true;
  const round=detailed({},ring);run(round,ring);
  assert.ok(round.speed<=6.1);
  const far=journey({...resident,speed:20},true);advanceJourney(far,.1);assert.ok(far.speed<=6.1);
  const heavy=detailed({cap:8});run(heavy);assert.ok(heavy.speed<=8);
  const closed=detailed();run(closed,{reports:{segments:new Map([[0,{closed:true}]])}},2);
  assert.equal(closed.speed,0);
});

test('the driver brakes ahead of a lower limit and obeys a red light even after ten seconds',()=>{
  const track=roadFixture({oneway:true,n:21,more:[[2,0,200,55]]});
  track.junctionBySample.set(20,[20,21]);track.junctionBySample.set(21,[20,21]);
  track.streets.traffic=nzTrafficIndex({format:'NZTR1',limits:[[1,70,70],[2,30,30]],stops:[],turns:[]});
  const c=detailed({speed:20},track);
  let peak=0,before=0;
  for(let i=0;i<180;i++){
    advanceTraffic([c],[],track,i*.1,.1);
    peak=Math.max(peak,c.speed*3.6);
    if(c.z<200)before=c.speed*3.6;
    else assert.ok(c.speed*3.6<=33.001);
  }
  assert.ok(peak>70&&peak<=77.001&&before<36&&c.z>210);
  const red=roadFixture({oneway:true});
  red.signalStops=new Map([[1,[{sx:0,sz:80,fx:0,fz:1,phase:0,controller:0,axes:2}]]]);
  const lead=detailed({speed:15},red),back=detailed({id:2},red);
  lead.at=30;trafficPose(lead);
  for(let i=0;i<320;i++){
    advanceTraffic([lead,back],[],red,21+i*.1,.1);
    assert.ok(!lead.overtake&&!back.overtake);
  }
  assert.equal(lead.speed,0);
  assert.equal(back.speed,0);
  assert.ok(lead.z<78&&back.z<lead.z-5&&back.still>10);
});

test('a distant journey entering the ring loses its extra speed on the same update',()=>{
  const c=journey({...resident,speed:15});
  c.journey.spans=[{end:1,limit:50},{end:10000,limit:50,roundabout:true}];
  assert.ok(advanceJourney(c,.4));
  assert.ok(c.mileage>1&&c.speed<=6.1*resident.pace);
});

test('handover preserves identity and optional roundabout flag',()=>{
  const original=journey({...resident,speed:5},true);
  const copy=unpackTrafficCar(JSON.parse(JSON.stringify(packTrafficCar(original))),{type:'fit08',halfWidth:1,halfLength:2});
  assert.equal(speedingDriver(copy),speedingDriver(original));
  assert.equal(copy.journey.spans[0].roundabout,true);
  advanceJourney(copy,10);assert.ok(copy.speed<=6.1);
});
