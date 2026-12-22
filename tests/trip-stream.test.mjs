import test from 'node:test';
import assert from 'node:assert/strict';
import {local,needed,nearby,serviceTime} from '../src/js/world/road-network/trip-stream.mjs';

test('Auckland calendar handles UTC day and DST changes',()=>{
  const day=Date.UTC(2026,8,27)/86400000;
  assert.deepEqual(local(Date.parse('2026-09-26T12:00:00Z')),{day,hour:0,weekday:0});
  assert.equal(local(Date.parse('2026-09-26T13:00:00Z')).hour,1);
  assert.equal(local(Date.parse('2026-09-26T14:00:00Z')).hour,3);
  assert.equal(local(Date.parse('2026-04-04T13:00:00Z')).hour,2);
  assert.equal(local(Date.parse('2026-04-04T14:00:00Z')).hour,2);
  assert.throws(()=>local(NaN),RangeError);
});

test('tile keys and reconstructed vehicles are deterministic and deduplicated',()=>{
  const centres=[{x:0,z:0},{x:0,z:0}];
  assert.deepEqual(needed(centres,1),['-1,-1','-1,0','0,-1','0,0']);
  assert.throws(()=>needed(centres,-1),RangeError);
  const tile={frags:[[1,3600000,['ordinary',4,0,'urban',600],[0,0,3600000,0]]],
    edges:[[0,0,100,0,1,42]]};
  const ms=Date.parse('2026-12-17T00:00:00Z');
  let instant=ms;
  while(!nearby([tile],null,instant).length && instant<ms+86400000)instant+=600000;
  const cars=nearby([tile],null,instant);
  assert.ok(cars.length>0);
  assert.deepEqual(nearby([tile,tile],null,instant),cars);
  assert.deepEqual(nearby([tile],null,instant),cars);
});

test('service times use civil hours on both DST transition dates',()=>{
  const day=s=>Date.parse(s+'T00:00:00Z')/86400000;
  assert.equal(serviceTime(day('2026-09-27'),8*3600),Date.parse('2026-09-26T19:00:00Z'));
  assert.equal(serviceTime(day('2026-04-05'),8*3600),Date.parse('2026-04-04T20:00:00Z'));
});

test('ordinary returns require the paired outbound demand',()=>{
  const tile=leg=>({frags:[[leg,300000,['ordinary',4,leg,'urban',600],[0,0,300000,0]]],
    edges:[[0,0,100,0,1,42]]});
  const start=Date.parse('2026-12-17T00:00:00Z');
  let checked=0;
  for(let t=start;t<start+86400000;t+=60000){
    for(const car of nearby([tile(1)],null,t)){
      const pair=car.tripId-1;
      const outbound=nearby([tile(0)],null,car.dep-600000+50000);
      // Probe the full outbound slot to account for departure jitter.
      let found=outbound.some(c=>c.tripId===pair);
      for(let delta=0;!found&&delta<600000;delta+=10000){
        found=nearby([tile(0)],null,car.dep-600000+delta).some(c=>c.tripId===pair);
      }
      assert.ok(found);
      checked++;
    }
  }
  assert.ok(checked>0);
});
