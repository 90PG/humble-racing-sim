// The first host can disappear before a periodic checkpoint or motion update.
// Test a real socket interruption and the last driver's independent recovery.
import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

await roomPages(async({open})=>{
  const [first,last]=await Promise.all(['A','D'].map(id=>openDriver(open,id,{car:'c6z06'})));
  const dropOpening=process.env.DROP_OPENING==='1';
  await first.evaluate(drop=>{
    roadSaveStandby=()=>false;
    if(drop)sendRoadDrivers=()=>{};
  },dropOpening);
  const code=await roadStart([first,last],['A','D'],{time:'morning',weather:'dry',traffic:'auto'});
  await last.waitForFunction(()=>net.members.length===2&&net.members.every(m=>m.loaded)&&
    net.roomV2?.standbyId===net.id);
  const before=await last.evaluate(()=>{
    const w=game.roadWorld;
    return {round:w.clock.round,id:net.id,tick:w.clock.tick,standby:!!w.standby,roster:!!w.lastRoster};
  });
  assert.equal(before.standby,false);
  assert.equal(before.tick,0);
  if(dropOpening)assert.equal(before.roster,false);
  await first.evaluate(()=>{netConnect=()=>{};net.ws.close(4001)});
  await last.waitForFunction(()=>net.hostAway);
  await last.waitForFunction(()=>game.roadWorld?.host&&!game.roadWorld.promoting&&net.roomV2?.hostTerm===2,
    null,{timeout:45000});
  await first.close();
  const promoted=await last.evaluate(code=>{
    const w=game.roadWorld;
    return {same:net.code===code,round:w.clock.round,id:net.id,role:net.role,adopted:w.adopted||0,
      alone:net.members.length===1&&w.players.length===1&&w.me===w.players[0]};
  },code);
  assert.deepEqual(promoted,{same:true,round:before.round,id:before.id,role:'host',adopted:0,alone:true});
  await last.evaluate(()=>game.race.pause());
  await last.selectOption('[data-road-field="weather"]','rain');
  await last.waitForFunction(()=>net.config.weather==='rain');
  await last.evaluate(()=>game.race.resume());
  let motion;
  for(let i=0;i<30;i++){
    motion=await last.evaluate(drive,{input:{throttle:.35},steps:12});
    await delay(100);
  }
  const after=await last.evaluate(()=>{
    const w=game.roadWorld,{x,y,z}=w.me.car.position;
    return {x,y,z,speed:w.me.car.speed,mode:net.environment.mode,traffic:game.traffic.role,
      tick:w.clock.tick,source:game.traffic.tripFeed?.stats};
  });
  report('early-handover',{before,promoted,motion,after});
  assert.ok([after.x,after.y,after.z,after.speed].every(Number.isFinite));
  assert.equal(after.tick,360);
  assert.equal(after.mode,'rain');
  assert.equal(after.traffic,'host');
  assert.ok(after.source?.accepted>0&&after.source.failed===0);
  assert.ok(motion.players[0].speed>0);
  await last.evaluate(()=>netLeave());
  console.log('Last driver promoted without a checkpoint',before,after);
},{road:true,env:{RELAY_RESUME_MS:'1500'}});
