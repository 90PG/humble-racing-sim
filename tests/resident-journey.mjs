// Exercise the deployed service, including actual JSON checkpoints and a cold restart.
// Run with: node tests/resident-journey.mjs path/to/wellington-traffic.gz
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openResidentService} from '../server/resident-service.mjs';

const dir=await mkdtemp(join(tmpdir(),'resident-journey-'));
let now=0,service;
const statePath=join(dir,'state.json');
const options={graphPath:process.argv[2],statePath,count:8192,autoStart:false,now:()=>now,
  onError:error=>{throw error}};
const step=()=>{now+=1000;service.tick()};
const rows=()=>service.near(164000,-22000,10000,8192);
try{
  service=await openResidentService(options);
  for(let i=0;i<30;i++)step();
  const trip=rows().find(c=>c.serviceId==='Metlink 21/a/0/28800');
  assert.ok(trip,'08:00 outbound Metlink 21');
  const seen=new Set(),writes=[];
  let restarted=false,last=trip.routeIndex;
  for(let i=0;i<1500;i++){
    step();
    if(i%30===0){
      const start=performance.now();
      await service.checkpoint();
      writes.push(performance.now()-start);
    }
    if(i%4)continue;
    const car=rows().find(c=>c.serviceId===trip.serviceId);
    if(!car)break;
    assert.equal(car.id,trip.id);
    assert.equal(car.tripId,trip.tripId);
    assert.ok(car.routeIndex>=last);
    last=car.routeIndex;
    if(!car.wait)continue;
    seen.add(last);
    if(!restarted){
      await service.close();
      service=await openResidentService(options);
      assert.equal(service.stats().seconds,now/1000);
      assert.deepEqual(rows().find(c=>c.id===trip.id),car);
      restarted=true;
    }
  }
  assert.ok(restarted&&seen.size>=3);
  await service.checkpoint();
  const snapshot=JSON.parse(await readFile(statePath,'utf8'));
  const bus=snapshot.state.vehicles[trip.id];
  assert.equal(bus.completed,1);
  assert.ok(bus.parked);
  const arrival=now/1000;
  // Leave the service unobserved for ten minutes, then inspect the next shift.
  for(let i=0;i<600;i++)step();
  const next=rows().filter(c=>c.line===trip.line);
  assert.ok(next.length&&next.every(c=>c.serviceId!==trip.serviceId));
  console.log({service:trip.serviceId,stops:seen.size,arrival,restoredAtStop:restarted,
    seconds:service.stats().seconds,skipped:service.stats().skippedSeconds,
    next:next.map(c=>c.serviceId),p95WriteMs:writes.sort((a,b)=>a-b)[Math.ceil(writes.length*.95)-1]});
}finally{
  await service?.close();
  await rm(dir,{recursive:true,force:true});
}
