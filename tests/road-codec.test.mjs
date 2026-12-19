import test from 'node:test';
import assert from 'node:assert/strict';
import {roadPublisher,roadReader} from '../src/js/infrastructure/network/road-codec.mjs';
import {localRelay,road} from './fixtures/room-relay.mjs';

function bus(extra={}){
  return {id:8,generation:2,type:'bus',style:5,tripId:'7/8',profileId:110,busLine:'21',serviceId:'21/b/28800',
    halfLength:5.4,halfWidth:1.26,x:165274.67,z:-22536.51,y:2.36,yaw:Math.PI-.001,
    speed:7.89,pitch:-.013,bank:.02,indicator:1,braking:true,roadLayer:-1,...extra};
}
const env={version:9,hour:8,rain:0,wet:.2};
const send=(pub,tick,rows,opts={})=>pub.publish({tick,rows,environment:env,windowVersion:'A',...opts});
test('one bus round trip at negative z, stable identity and short arc across ±π',()=>{
  const pub=roadPublisher(7),view=roadReader(7),car=bus();
  const [base]=send(pub,5,[car]);
  assert.equal(view.accept(base).kind,'base');
  assert.deepEqual(view.origin,{x:0,z:0,projection:'NZ-AEQD'});
  assert.deepEqual(view.environment,env);
  const first=view.sample(5)[0];
  for(const k of ['type','style','id','generation','tripId','profileId','busLine','serviceId','indicator','braking','roadLayer'])
    assert.equal(first[k],car[k]);
  assert.ok(Math.hypot(car.x-first.x,car.z-first.z,car.y-first.y)<.05);
  const [lost]=send(pub,10,[bus({x:car.x+5})]);
  const [latest]=send(pub,15,[bus({yaw:-Math.PI+.001,x:car.x+10})]);
  assert.equal(view.accept(latest).kind,'frame');
  assert.equal(view.accept(lost),null);
  const midpoint=view.sample(10)[0];
  assert.ok(Math.abs(Math.abs(midpoint.yaw)-Math.PI)<.001);
  assert.ok(Math.abs(car.x+5-midpoint.x)<.05);
  assert.equal(view.sample(15)[0].speed,car.speed);
});
test('short frames, unrecognised base, wrong round or generation never synthesize a vehicle',()=>{
  const pub=roadPublisher(7),view=roadReader(7);
  const [base]=send(pub,0,[bus()]);
  for(let n=0;n<base.byteLength;n++)assert.equal(view.accept(base.slice(0,n)),null);
  assert.equal(roadReader(8).accept(base),null);
  const [delta]=send(pub,5,[bus()]);
  assert.equal(view.accept(delta),null);
  assert.equal(view.needsBase,true);
  assert.equal(view.sample(5).length,0);
  view.accept(base);
  assert.equal(view.needsBase,false);
  const [next]=send(pub,10,[bus({generation:3,tripId:'7/9'})]);
  assert.equal(view.accept(next).kind,'change');
  assert.equal(view.sample(10)[0].tripId,'7/9');
  assert.equal(view.accept(delta),null);
  const [remove]=send(pub,15,[],{reason:()=> 'arrival'});
  assert.deepEqual(view.accept(remove).removed,[[8,3,'arrival']]);
  assert.equal(view.accept(remove),null);
  assert.deepEqual(view.sample(20),[]);
  const [far]=send(pub,20,[bus({x:229016.019,z:-49266.06})],{windowVersion:'G'});
  assert.equal(view.accept(far).kind,'base');
  assert.ok(Math.abs(view.sample(20)[0].x-229016.019)<.05);
  assert.equal(view.accept(base),null);
  assert.equal(view.accept(remove),null);
  assert.equal(view.sample(20).length,1);
});
test('a real road relay delivers a single test bus and keeps circuit bytes out',async t=>{
  const open=await localRelay(t),h=await open(),b=await open();
  const {code}=await h.ask({...road,t:'create'},'created');
  await b.ask({...road,t:'join',code},'joined');
  const common={build:road.build,version:2,round:1};
  for(const m of [h,b])m.send({...common,t:'ready',ready:true});
  await h.get('members',m=>m.list.length===2&&m.list.every(p=>p.ready));
  await h.ask({...common,t:'prepare'},'prepare');
  for(const m of [h,b])m.send({...common,t:'loaded'});
  await b.get('start');
  const pub=roadPublisher(1),view=roadReader(1);
  h.send(new Uint8Array([2,1,0,0,0,1]));
  for(let t=0;t<=60;t+=5){
    const [packet]=send(pub,t,[bus({x:165275+t/10})]);
    h.send(new Uint8Array(packet));
    const response=await b.get('bytes');
    assert.ok(view.accept(Uint8Array.from(response.bytes).buffer));
    assert.ok(Math.abs(view.sample(t)[0].x-165275-t/10)<.05);
  }
});

test('dictionary changes must arrive in order, repeats and invalid motion leave the world untouched',()=>{
  const pub=roadPublisher(7),reader=roadReader(7);
  const [base]=send(pub,0,[bus()]);
  reader.accept(base);
  const [pose]=send(pub,5,[bus({x:213456})]);
  const wrong=pose.slice(0);
  new DataView(wrong).setUint16(26,1);
  assert.equal(reader.accept(wrong),null);
  const nan=pose.slice(0);
  new DataView(nan).setFloat32(28,NaN);
  assert.equal(reader.accept(nan),null);
  assert.equal(reader.tick,0);
  assert.ok(reader.accept(pose));
  assert.equal(reader.accept(pose),null);
  send(pub,10,[]); // lost a reliable change
  const newBus=bus({id:9,generation:0});
  assert.equal(reader.accept(send(pub,15,[newBus])[0]),null);
  assert.equal(reader.needsBase,true);
  assert.equal(reader.sample()[0].id,8);
  assert.equal(reader.accept(send(pub,20,[newBus],{force:true})[0]).kind,'base');
  assert.equal(reader.sample()[0].id,9);
  assert.equal(reader.needsBase,false);
  assert.throws(()=>send(pub,30,[bus(),bus()]));
});
test('absolute traffic samples remain usable when a newer baseline replaces an old window at the same tick',()=>{
  const pub=roadPublisher(7),reader=roadReader(7);
  reader.accept(send(pub,5,[bus()])[0]);
  const [moved]=send(pub,5,[bus({x:-125000.04,z:-22536.89})],{windowVersion:'B'});
  assert.equal(reader.accept(moved).kind,'base');
  assert.ok(Math.abs(reader.sample()[0].x+125000.04)<.05);
  const [event]=send(pub,5,[bus({x:-125000.04})],{windowVersion:'B',events:[{type:'stop',id:8,tick:5}],include:()=>false});
  assert.equal(reader.accept(event).events.length,1);
  assert.equal(reader.accept(event),null);
});

for(const count of [24,48,64])test('measured road byte sizes and precision, '+count+' cars at A and G',async t=>{
  const pub=roadPublisher(7),reader=roadReader(7);
  const open=await localRelay(t),h=await open(),b=await open();
  const {code}=await h.ask({...road,t:'create'},'created');
  await b.ask({...road,t:'join',code},'joined');
  const common={build:road.build,version:2,round:1};
  for(const m of [h,b])m.send({...common,t:'ready',ready:true});
  await h.get('members',m=>m.list.length===2&&m.list.every(p=>p.ready));
  await h.ask({...common,t:'prepare'},'prepare');
  for(const m of [h,b])m.send({...common,t:'loaded'});
  await b.get('start');
  const sender=roadPublisher(1),receiver=roadReader(1);
  const cars=Array.from({length:count},(_,i)=>bus({id:i,generation:i%3,type:i===0?'bus':i===1?'fv2653':'e90',
    x:i%2?229015.91+i:165274.67+i,z:i%2?-49266.04-i:-22536.51-i,tripId:'1/'+i,profileId:i+101}));
  let bytes=0,peak=0,base,one=0,maxError=0;
  for(let tick=0;tick<=60;tick+=5){
    for(const c of cars){c.x+=.623;c.z-=.1234}
    const include=c=>c.id<24||tick%15===0;
    const [frame]=send(sender,tick,cars,{include});
    if(tick===0)base=frame.byteLength;
    else{bytes+=frame.byteLength;peak=Math.max(peak,frame.byteLength)}
    h.send(new Uint8Array(frame));
    const net=await b.get('bytes');
    assert.equal(net.bytes.length,frame.byteLength);
    assert.ok(receiver.accept(Uint8Array.from(net.bytes).buffer));
    const sample=receiver.sample(tick);
    assert.equal(sample.length,count);
    assert.ok(Number.isFinite(sample[1].trailer.x));
    for(const car of sample){
      const c=cars[car.id];
      if(!include(c))continue;
      maxError=Math.max(maxError,Math.hypot(car.x-c.x,car.y-c.y,car.z-c.z));
    }
  }
  const [initial]=send(pub,0,[bus()]);
  reader.accept(initial);
  one=send(pub,5,[bus()])[0].byteLength;
  console.log(JSON.stringify({count,base,one,steadyBytesPerSecond:bytes,peak,maxError}));
  assert.ok(maxError<=.05);
  assert.ok(bytes<30000);
  assert.equal(peak,22+count*32);
});

test('stopped oncoming traffic identifies its waiting seat, cause and duration across a snapshot',()=>{
  const pub=roadPublisher(7),view=roadReader(7);
  const car=bus({leaderId:-5,reason:'yield',still:3.5,speed:0});
  view.accept(send(pub,10,[car])[0]);
  const [copy]=view.sample(10);
  assert.equal(copy.leaderId,-5);
  assert.equal(copy.reason,'yield');
  assert.equal(copy.still,3.5);
  car.leaderId=null;car.still=0;car.reason='';car.speed=3;
  view.accept(send(pub,20,[car])[0]);
  assert.equal(view.sample(20)[0].leaderId,null);
});

test('reused profile keeps the plate across a replacement journey and a new baseline',()=>{
  const pub=roadPublisher(7),view=roadReader(7);
  const car=bus({plate:'W003AB'});
  for(const frame of send(pub,5,[car]))view.accept(frame);
  assert.equal(view.sample()[0].plate,car.plate);
  const other={...car,id:38,tripId:'7/38'};
  for(const frame of send(pub,10,[other],{force:true}))view.accept(frame);
  assert.deepEqual(view.sample().map(c=>[c.profileId,c.plate,c.tripId]),[[110,'W003AB','7/38']]);
});
