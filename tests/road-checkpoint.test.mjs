import test from 'node:test';
import assert from 'node:assert/strict';
import {boundedCheckpoint,compressCheckpoint,decompressCheckpoint,restoreCheckpointPaths} from '../src/js/application/driver/road-checkpoint.mjs';

function snapshot(n=60){
  return {v:1,tick:138,drivers:[{id:1,revision:2}],events:[{type:'collision',id:7}],contacts:[['1/3',8]],
    traffic:{cars:Array.from({length:n},(_,i)=>({id:i,tripId:'region/'+i+'/41792',type:'fit08',name:'惠灵顿',
      x:300.3*i,y:1.3,z:32.46,points:Array.from({length:10},(_,j)=>[i+j,i+1,j+.3])}))}};
}
test('periodic checkpoint compression preserves the exact selected state',async()=>{
  const data=snapshot(),bytes=boundedCheckpoint(data);
  const packet=await compressCheckpoint(data,bytes);
  assert.equal(packet.v,2);
  assert.ok(JSON.stringify(packet).length<bytes.length*.6);
  assert.deepEqual(await decompressCheckpoint(packet),data);
  const tiny=snapshot(0);
  assert.equal(await compressCheckpoint(tiny,boundedCheckpoint(tiny)),tiny);
});
test('oversized, truncated, stale and incorrectly labelled checkpoints are ignored',async()=>{
  const original=snapshot(),packet=await compressCheckpoint(original,boundedCheckpoint(original));
  for(const change of [{bytes:-1},{bytes:300000},{bytes:packet.bytes-1},{bytes:packet.bytes+1},
    {zip:packet.zip.slice(0,-8)},{zip:'not gzip'},{tick:139},{v:1}]){
    assert.equal(await decompressCheckpoint({...packet,...change}),null);
  }
});
test('a bounded checkpoint retains high priority cars first and never cuts an object in half',()=>{
  const data=snapshot(2000);
  const bytes=boundedCheckpoint(data);
  assert.ok(bytes.length<160*1024);
  const result=JSON.parse(new TextDecoder().decode(bytes));
  assert.equal(result.traffic.cars[0].id,0);
  assert.ok(result.traffic.cars.length<2000);
  assert.deepEqual(result,data);
  assert.equal(boundedCheckpoint({events:['1'.repeat(170000)]}),null);
});

test('unchanged paths reuse only a confirmed full journey, even after reordering',async()=>{
  const path=Array.from({length:6},(_,i)=>[781555+i,1,0,13.888,177245+i,-25374+i,.12*i,35*i]);
  const one={residentId:9,sourceTrip:92,x:12,path};
  const two={residentId:3,sourceTrip:33,path:structuredClone(path)};
  const old={v:1,tick:40,seq:1,traffic:{cars:[one,two]}};
  const next={v:1,tick:99,seq:2,traffic:{cars:[{...two,sourceTrip:34},{...one,x:15}]}};
  const bytes=boundedCheckpoint(next);
  const full=await compressCheckpoint(next,bytes);
  assert.equal(full,next);
  const delta=await compressCheckpoint(next,bytes,old);
  assert.equal(delta.base,1);
  assert.equal(delta.traffic.cars[0].path,two.path);
  assert.equal(delta.traffic.cars[1].path,0);
  assert.equal(next.traffic.cars[1].path,path);
  assert.deepEqual(restoreCheckpointPaths(structuredClone(delta),structuredClone(old)),{...next,base:1});
  assert.equal(restoreCheckpointPaths(structuredClone(delta),null),null);
  assert.equal(restoreCheckpointPaths(structuredClone(delta),{...old,seq:2}),null);
  for(const path of [1,2,-1,1.5,null]){
    const bad=structuredClone(delta);
    bad.traffic.cars[1].path=path;
    assert.equal(restoreCheckpointPaths(bad,old),null);
  }
  const repeated=structuredClone(delta);
  repeated.traffic.cars.push({...repeated.traffic.cars[1]});
  assert.equal(restoreCheckpointPaths(repeated,old),null);
  const large=structuredClone(delta);
  large.label='a'.repeat(163700);
  assert.equal(restoreCheckpointPaths(large,old),null);
});

test('gzip shares paths across successive saves and restores each without older history',async()=>{
  const old=snapshot();
  old.seq=44;
  for(const car of old.traffic.cars){
    car.residentId=car.id;car.sourceTrip=9;
    car.path=car.points;
    delete car.points;
  }
  let received=structuredClone(old),sent=old;
  for(let i=1;i<=3;i++){
    const data={...sent,tick:sent.tick+60,seq:sent.seq+1,traffic:{cars:sent.traffic.cars.map(car=>({...car,x:car.x+i}))}};
    const raw=boundedCheckpoint(data),packet=await compressCheckpoint(data,raw,sent);
    assert.equal(packet.v,2);
    assert.equal(packet.seq,data.seq);
    assert.equal(await decompressCheckpoint({...packet,seq:0}),null);
    const decoded=await decompressCheckpoint(packet);
    assert.equal(decoded.base,received.seq);
    assert.ok(decoded.traffic.cars.every((car,j)=>car.path===j));
    assert.ok(packet.bytes<raw.length*.7);
    received=restoreCheckpointPaths(decoded,received);
    assert.deepEqual(received,{...data,base:sent.seq});
    sent=data;
  }
});
