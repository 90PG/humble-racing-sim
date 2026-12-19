import {roomPages,report,joinRoom} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive,onAll} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

await roomPages(async({open})=>{
  const pages=[];
  for(let i=0;i<4;i++)pages.push(await openDriver(open,'A',{car:'c6z06'}));
  const [host,lead,a,b]=pages;
  const code=await roadStart([host,lead],null,{traffic:'normal'});
  const trace=[];
  async function snapshot(phase){
    const records=await onAll(pages,()=>{
      const w=game.roadWorld;
      return {id:net.id,tick:w.clock.tick,observing:w.observing,
        ready:net.members.map(m=>[m.id,m.loaded]),arrivals:[...w.arrivals.keys()],
        seats:w.players.map(p=>({id:p.id,departing:!!p.departing,revision:p.revision,
          x:p.car.position.x,z:p.car.position.z,speed:p.car.speed,length:p.car.spec.bodyLength})).sort((a,b)=>a.id-b.id),
        dictionary:w.reader?.base??w.streams.stats()};
    });
    report('seats',trace.concat({phase,records}));
    trace.push({phase,records});
    console.log(phase,records.map(r=>[r.tick,r.id,r.observing,r.seats.map(s=>s.id)]));
    return records;
  }
  async function settle(guests){
    for(let i=0;i<80;i++){
      await host.evaluate(drive,{steps:6,input:{brake:1,handbrake:true}});
      await delay(55);
      if((await onAll(guests,()=>!game.roadWorld.observing)).every(Boolean))break;
    }
    await Promise.all(guests.map(p=>p.waitForFunction(()=>!game.roadWorld.observing)));
    const {tick}=await host.evaluate(drive,{steps:6,input:{brake:1,handbrake:true}});
    await Promise.all(pages.slice(1).map(p=>p.waitForFunction(t=>game.roadWorld.lastTick===t,tick)));
    await onAll(pages.slice(1),drive,{steps:1,input:{brake:1}});
  }
  await host.evaluate(drive,{steps:36});
  const base=await lead.evaluate(()=>game.roadWorld.reader.base);
  await Promise.all([a,b].map(p=>joinRoom(p,code)));
  await host.waitForFunction(()=>game.roadWorld.arrivals.size===2,null,{timeout:120000});
  const pending=await snapshot('two observers');
  assert.equal(pending[0].seats.length,2);
  assert.equal(pending[1].dictionary,base);
  assert.ok(pending.slice(2).every(p=>p.observing));
  await settle([a,b]);
  const full=await snapshot('four active');
  assert.ok(full.every(r=>!r.observing&&r.seats.length===4));
  for(const r of full)assert.deepEqual(r.seats.map(p=>p.id),[1,2,3,4]);
  const seats=full[0].seats;
  for(const p of seats)for(const q of seats)if(p.id<q.id)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=(p.length+q.length)/2+2.5);

  await lead.evaluate(drive,{steps:4,input:{throttle:1}});
  await host.waitForFunction(()=>net.ctlIn.get(2)?.thr===1);
  const rolling=await host.evaluate(drive,{steps:72});
  assert.ok(rolling.players[1].speed>2);
  // Freeze the test clock while the departing page rejoins. The host still
  // has the old rolling body when it receives a fifth distinct seat number.
  await lead.evaluate(()=>{netLeave();showHome();openNetPanel()});
  await host.waitForFunction(()=>game.roadWorld.players.some(p=>p.id===2&&p.departing));
  await joinRoom(lead,code);
  await host.waitForFunction(()=>game.roadWorld.arrivals.has(5),null,{timeout:120000});
  const waiting=await host.evaluate(drive,{steps:3});
  assert.equal(waiting.players.length,4);
  await a.waitForFunction(t=>game.roadWorld.lastTick===t,waiting.tick);
  const braking=await snapshot('old seat braking');
  assert.ok(braking[1].observing);
  for(const row of [braking[0],...braking.slice(2)]){
    assert.ok(row.seats.some(p=>p.id===2&&p.departing));
    assert.equal(row.seats.length,4);
  }
  await settle([lead]);
  const final=await snapshot('replacement driving');
  for(const row of final){
    assert.deepEqual(row.seats.map(p=>p.id),[1,3,4,5]);
    assert.ok(!row.observing&&row.seats.every(p=>!p.departing));
  }
  assert.equal(final[0].dictionary.length,3);
  assert.equal(final[0].seats[0].revision,seats[0].revision);
},{road:true,env:{RELAY_ROAD_CAPACITY:'4'}});
