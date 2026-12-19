import {roomPages,report,joinRoom,action} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive,onAll} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

await roomPages(async({open})=>{
  const pages=await Promise.all(['A','G'].map(id=>openDriver(open,id,{car:'c6z06'})));
  const [h,b]=pages;
  const code=await roadStart([h],null,{traffic:'auto',time:'morning'});
  await h.evaluate(()=>game.traffic.addressesLoaded);
  const begin=await h.evaluate(drive,{input:{throttle:.5},steps:90});
  assert.ok(begin.players[0].speed>0);
  await b.evaluate(()=>{
    const prepare=prepareRoadWorld;
    const gate=new Promise(resolve=>window.releaseAssets=resolve);
    prepareRoadWorld=async(...args)=>{await gate;return prepare(...args)};
  });
  await joinRoom(b,code);
  await b.waitForFunction(()=>net.boarding?.reader.base);
  console.log('First baseline');
  const old=await b.evaluate(()=>{
    window.oldTicket=net.ticket;
    net.ws.close(4001);
    return net.id;
  });
  await b.waitForFunction(()=>net.ticket&&net.ticket!==window.oldTicket&&net.boarding?.reader.base);
  assert.equal(await b.evaluate(()=>net.id),old);
  console.log('Seat recovered in load',old);
  // Send a short-lived bus through the real publisher while the map is blocked.
  const gone=await h.evaluate(()=>{
    const w=game.roadWorld;
    const bus={type:'bus',style:0,id:999999,tripId:'loading-bus',busLine:'Metlink 21',serviceId:'fixture',
      halfLength:6,halfWidth:1.2,x:165274,y:2,z:-22536,yaw:0,speed:4};
    game.traffic.cars.push(bus);
    publishRoadTraffic(w,false);

    return w.me.revision;
  });
  await b.waitForFunction(()=>net.boarding.reader.sample().some(c=>c.tripId==='loading-bus'));
  await h.evaluate(()=>{game.traffic.cars.pop();publishRoadTraffic(game.roadWorld,false)});
  await b.waitForFunction(()=>net.boarding.reader.sample().every(c=>c.tripId!=='loading-bus'));
  await h.evaluate(()=>game.race.pause());
  await action(h,'hostPause');
  await h.waitForFunction(()=>net.hostPaused);
  await b.waitForFunction(()=>net.boarding.paused);
  await b.evaluate(()=>releaseAssets());
  await b.waitForFunction(()=>game.roadWorld?.observing&&net.hostPaused||net.err,null,{timeout:90000});
  assert.equal(await b.evaluate(()=>net.err),'');
  await h.waitForFunction(()=>game.roadWorld.arrivals.size===1);
  const waiting=await h.evaluate(drive,{steps:90});
  assert.equal(waiting.tick,begin.tick);
  assert.equal(waiting.players.length,1);
  assert.ok(await b.evaluate(()=>game.roadWorld.reader.sample().every(c=>c.tripId!=='loading-bus')));
  console.log('Waiting while paused',waiting.tick);
  // Occupy the entire local street surface until the next retry.
  await h.evaluate(()=>{
    window.normalSpace=roadOccupied;
    roadOccupied=(w,p)=>p?normalSpace(w,p):[...normalSpace(w,p),
      ...w.me.track.samplesNear(165274,-22536,270).map(i=>w.me.track.samples[i].p)];
  });
  await action(h,'hostPause');
  await h.waitForFunction(()=>!net.hostPaused);
  await h.evaluate(()=>game.race.resume());
  const blocked=await h.evaluate(drive,{steps:36});
  assert.equal(blocked.players.length,1);
  assert.equal(await b.evaluate(()=>game.roadWorld.observing),true);
  await h.evaluate(()=>{roadOccupied=window.normalSpace});
  for(let i=0;i<10;i++){
    await h.evaluate(drive,{steps:15});
    await delay(100);
    if(await b.evaluate(()=>!game.roadWorld.observing))break;
  }
  await b.waitForFunction(()=>!game.roadWorld.observing);
  const joined=await onAll(pages,drive,{steps:3});
  assert.equal(joined[0].players[0].revision,gone);
  assert.equal(joined[0].players.length,2);
  assert.equal(joined[1].players.length,2);
  console.log('Admitted',joined.map(p=>p.players.map(v=>v.id)));
  await onAll(pages,()=>game.race.pause());
  await Promise.all(pages.map(page=>action(page,'roadMeet')));
  await h.waitForFunction(()=>game.roadWorld.arrivals.size===2);
  const returned=await h.evaluate(drive,{steps:6});
  const [a,c]=returned.players;
  assert.ok(Math.hypot(a.x-c.x,a.z-c.z)>7);
  assert.equal(a.revision,gone+1);
  assert.equal(c.revision,2);
  await b.waitForFunction(()=>game.roadWorld.me.revision===2);
  console.log('Two reservations',a.x,a.z,c.x,c.z);
  report('join',{begin,waiting,blocked,joined,returned});
  await h.evaluate(()=>game.race.pause());
  await action(h,'finish');
  await Promise.all(pages.map(p=>p.waitForFunction(()=>net.state==='lobby'&&!game.roadWorld&&!game.traffic)));
  assert.deepEqual(await onAll(pages,()=>net.members.map(m=>m.loaded)),[[false,false],[false,false]]);
},{road:true});
