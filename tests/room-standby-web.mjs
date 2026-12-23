// Exercise acknowledged path reuse, a lost acknowledgement, and takeover.
import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

await roomPages(async({open})=>{
  const host=await openDriver(open,'A',{car:'c6z06'});
  const standby=await openDriver(open,'D',{car:'c6z06'});
  const code=await roadStart([host,standby],['A','D'],{time:'morning',weather:'dry',traffic:'busy'});
  await standby.waitForFunction(()=>net.members.length===2&&net.members.every(m=>m.loaded)&&
    net.roomV2?.standbyId===net.id,null,{timeout:60000});
  const trace=[];
  // Save each accepted frame here, including its references after decoding.
  // The first reply we suppress is the only packet lost in this test.
  await standby.evaluate(()=>{
    window.checkpointTest={dropNext:false,dropped:null,rows:[]};
    const original=netSend;
    netSend=function(message,...args){
      if(message?.t==='hostSaved'){
        const state=window.checkpointTest;
        const d=game.roadWorld.standby.data;
        const cars=d.traffic?.cars||[];
        state.rows.push({seq:d.seq,base:d.base,tick:d.tick,cars:cars.length,
          paths:cars.every(c=>Array.isArray(c.path)),
          trips:cars.map(c=>[c.residentId,c.sourceTrip])});
        if(state.dropNext){state.dropNext=false;state.dropped=message.seq;return;}
      }
      return original.call(this,message,...args);
    };
  });
  async function pumpUntil(predicate,label,timeout=60000){
    const end=Date.now()+timeout;
    while(Date.now()<end){
      await host.evaluate(drive,{steps:10,input:{brake:1,handbrake:true}});
      const row=(await standby.evaluate(()=>window.checkpointTest.rows)).find(predicate);
      if(row){
        const bytes=await host.evaluate(()=>game.roadWorld.savedBytes);
        trace.push({phase:label,bytes,...row});return row;
      }
      await delay(100);
    }
    throw Error('Timed out waiting for '+label+' '+JSON.stringify(await standby.evaluate(()=>window.checkpointTest)));
  }
  const reused=await pumpUntil(r=>Number.isSafeInteger(r.seq)&&r.seq>0&&Number.isSafeInteger(r.base)&&r.cars>0&&r.paths,'reused');
  await standby.evaluate(()=>{window.checkpointTest.dropNext=true});
  const end=Date.now()+30000;
  while(Date.now()<end&&!await standby.evaluate(()=>window.checkpointTest.dropped)){
    await host.evaluate(drive,{steps:10,input:{brake:1,handbrake:true}});
    await delay(100);
  }
  const dropped=await standby.evaluate(()=>window.checkpointTest.dropped);
  assert.ok(Number.isSafeInteger(dropped)&&dropped>reused.seq);
  const full=await pumpUntil(r=>r.seq>dropped&&r.base==null&&r.cars>0&&r.paths,'after lost acknowledgement');
  const restored=await pumpUntil(r=>r.seq>full.seq&&Number.isSafeInteger(r.base)&&r.cars>0&&r.paths,'reuse restored');
  assert.equal(full.seq,dropped+1);
  assert.equal(restored.base,full.seq);
  await host.waitForFunction(seq=>{
    const pending=game.roadWorld.pendingStandby;
    return pending?.data.seq===seq&&pending.confirmed;
  },restored.seq,{timeout:5000});
  const paths=await host.evaluate(()=>JSON.stringify(game.roadWorld.pendingStandby.data.traffic.cars.map(c=>c.path)));
  assert.equal(await standby.evaluate(()=>JSON.stringify(game.roadWorld.standby.data.traffic.cars.map(c=>c.path))),paths);
  const before=await host.evaluate(()=>({round:game.roadWorld.clock.round,
    trips:game.traffic.cars.map(c=>c.tripId).filter(Boolean)}));
  assert.ok(before.trips.length);
  const lostAt=Date.now();
  await host.evaluate(()=>{netConnect=()=>{};net.ws.close(4001)});
  await standby.waitForFunction(()=>net.hostAway,null,{timeout:10000});
  await standby.waitForFunction(()=>game.roadWorld?.host&&!game.roadWorld.promoting&&net.roomV2?.hostTerm===2,
    null,{timeout:45000});
  assert.ok(Date.now()-lostAt>=1400);
  await host.close();
  const promoted=await standby.evaluate(code=>({same:net.code===code,round:game.roadWorld.clock.round,
    adopted:game.roadWorld.adopted||0,trips:game.traffic.cars.map(c=>c.tripId).filter(Boolean)}),code);
  assert.ok(promoted.same);
  assert.equal(promoted.round,before.round);
  assert.ok(promoted.adopted>0);
  assert.ok(promoted.trips.some(id=>before.trips.includes(id)));
  let motion;
  for(let i=0;i<30;i++){
    motion=await standby.evaluate(drive,{input:{throttle:.35},steps:12});
    await delay(100);
  }
  assert.ok(motion.players[0].speed>0);
  report('standby',{trace,dropped,restored,promoted,motion});
  await standby.evaluate(()=>netLeave());
},{road:true,env:{RELAY_RESUME_MS:'1500'}});
