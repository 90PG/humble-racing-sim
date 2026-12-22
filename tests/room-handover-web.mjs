import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive,onAll} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

await roomPages(async({open})=>{
  const pages=[];
  for(let i=0;i<3;i++)pages.push(await openDriver(open,'A',{car:'c6z06'}));
  const [first,second,third]=pages;
  const code=await roadStart(pages,null,{time:'morning',traffic:'busy',weather:'rain'});
  const trace=[];
  async function snapshot(group,phase){
    const records=await onAll(group,()=>{
      const w=game.roadWorld;
      return {id:net.id,role:net.role,sameRoom:net.code===window.testRoom,round:w.clock.round,tick:w.clock.tick,
        handover:net.roomV2?.handover,hostTerm:net.roomV2?.hostTerm,standbyId:net.roomV2?.standbyId,
        saved:w.standby?.data.tick,adopted:w.adopted,bytes:w.savedBytes,stats:game.traffic?.tripFeed?.stats,
        host:w.host,config:{...net.config},members:net.members.map(m=>({id:m.id,loaded:m.loaded})),
        challenge:net.challenge?.phase,ai:w.players.filter(p=>p.challengeAi).map(p=>({
          id:p.id,route:p.challengeRoute?.length,index:p.challengeRouteIndex,x:p.car.position.x,z:p.car.position.z,
          speed:p.car.speed,yaw:p.car.yaw,controls:p.controls,waiting:p.waiting,way:p.track?.roads[p.track.samples[p.index]?.road]?.id})),
        players:w.players.map(p=>({id:p.id,x:p.car.position.x,y:p.car.position.y,z:p.car.position.z})),
        trips:(game.traffic?.cars||[]).map(c=>c.tripId).filter(id=>id!=null)};
    });
    trace.push({phase,records});
    report('handover',trace);
    for(const row of records){
      assert.ok(row.sameRoom);
      assert.equal(row.handover,1);
      assert.equal(row.config.time,'morning');
      assert.equal(row.config.traffic,'busy');
      assert.equal(row.config.weather,'rain');
      assert.ok(row.members.every(m=>m.loaded));
      assert.ok(row.players.every(p=>[p.x,p.y,p.z].every(Number.isFinite)));
      assert.equal(new Set(row.players.map(p=>p.id)).size,row.players.length);
      assert.equal(new Set(row.trips).size,row.trips.length);
      assert.equal(row.challenge,'active');
      if(row.host){
        assert.equal(row.ai.length,1);
        assert.ok(row.ai[0].route>10);
      }
    }
    return records;
  }
  async function step(host,steps=60){
    return host.evaluate(drive,{steps,input:{brake:1,handbrake:true}});
  }
  async function promote(page,term){
    await page.waitForFunction(term=>net.role==='host'&&game.roadWorld?.host===true&&net.roomV2?.hostTerm===term,
      term,{timeout:40000});
  }
  async function checkpoint(owner,standby){
    await owner.waitForFunction(()=>!!window.NZ_TRIPS);
    for(let i=0;i<90;i++){
      await step(owner,10);
      await delay(100);
      if(await standby.evaluate(()=>game.roadWorld?.standby?.data.traffic?.cars?.some(c=>c.detailed)))return;
    }
    throw Error('Missing detailed checkpoint '+JSON.stringify(await owner.evaluate(()=>({
      clock:game.roadWorld.clock.tick,vehicles:game.traffic.cars.length,source:game.traffic.tripFeed?.stats
    }))));
  }
  await onAll(pages,value=>{window.testRoom=value},code);
  await first.waitForFunction(()=>net.members.length===3&&net.members.every(m=>m.loaded));
  await checkpoint(first,second);
  await first.evaluate(()=>netRoomCommand('roadChallenge',{action:'start',id:'harbour-sprint',tick:game.roadWorld.clock.tick}));
  await first.waitForFunction(()=>game.roadWorld?.players.some(p=>p.challengeAi&&p.challengeRoute?.length),
    null,{timeout:60000});
  await step(first,90);
  await second.waitForFunction(()=>game.roadWorld?.lastRoster?.players.length===4);
  const initial=await snapshot(pages,'initial');
  const round=initial[0].round;
  assert.equal(initial[0].standbyId,initial[1].id);
  assert.ok(initial[0].trips.length&&initial[0].stats.accepted);
  assert.equal(initial[2].saved,undefined);
  await first.evaluate(()=>{netLeave();showHome();openNetPanel()});
  await promote(second,2);
  await third.waitForFunction(()=>net.roomV2?.hostTerm===2);
  const afterFirst=await snapshot([second,third],'first handover');
  assert.equal(afterFirst[0].round,round);
  assert.ok(afterFirst[0].tick>=initial[0].tick);
  assert.ok(afterFirst[0].adopted>0);
  assert.ok(afterFirst[0].trips.some(id=>initial[0].trips.includes(id)));
  assert.equal(afterFirst[0].ai[0].id,initial[0].ai[0].id);
  assert.ok(Math.hypot(afterFirst[0].ai[0].x-initial[0].ai[0].x,afterFirst[0].ai[0].z-initial[0].ai[0].z)<2);
  const firstTick=afterFirst[0].tick;
  await checkpoint(second,third);
  const beforeClose=await snapshot([second,third],'second host running');
  assert.ok(beforeClose[0].tick>firstTick);
  // Drop the socket without pagehide or leave and prevent this one test
  // browser from reclaiming its seat. A timeout is a different path from exit.
  const lostAt=Date.now();
  await second.evaluate(()=>{
    netConnect=()=>{};
    net.ws.close(4001);
  });
  await third.waitForFunction(()=>net.members.some(p=>p.host&&p.away)&&net.hostAway);
  assert.equal(await third.evaluate(()=>net.role),'guest');
  await promote(third,3);
  const elapsed=Date.now()-lostAt;
  assert.ok(elapsed>=Math.min(60000,Number(process.env.RELAY_RESUME_MS)||15000)-100);
  console.log('Host grace and promotion, ms',elapsed);
  await second.close();
  const afterSecond=await snapshot([third],'second handover');
  assert.equal(afterSecond[0].round,round);
  assert.ok(afterSecond[0].tick>=beforeClose[0].tick);
  assert.ok(afterSecond[0].adopted>0);
  assert.ok(afterSecond[0].trips.some(id=>beforeClose[0].trips.includes(id)));
  const lastTick=afterSecond[0].tick;
  for(let n=0;n<8;n++){
    const driven=await step(third,60);
    assert.equal(driven.tick,lastTick+60*(n+1));
    await delay(60);
    await snapshot([third],'last driver '+(n+1)+'s');
  }
  const final=await snapshot([third],'last driver');
  assert.equal(final[0].ai[0].id,initial[0].ai[0].id);
  assert.ok(Math.hypot(final[0].ai[0].x-afterSecond[0].ai[0].x,final[0].ai[0].z-afterSecond[0].ai[0].z)>2);
},{road:true,env:{RELAY_ROAD_CAPACITY:'4'}});
