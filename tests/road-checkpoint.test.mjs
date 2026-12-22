import test from 'node:test';
import assert from 'node:assert/strict';
import {boundedCheckpoint,compressCheckpoint,decompressCheckpoint} from '../src/js/application/driver/road-checkpoint.mjs';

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
