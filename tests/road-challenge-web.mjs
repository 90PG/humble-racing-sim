// Three-window Wellington road challenge regression. It keeps the race room
// local and records browser-visible AI, late-join and bus-service state.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {roomPages,create,joinRoom,configure,readyAll,action,report} from './fixtures/room-pages.mjs';
import {useLambtonTimetable,lambtonBus} from './fixtures/road-room.mjs';

const out=process.env.OUT||'/tmp/wellington-w24-web';
mkdirSync(out,{recursive:true});
const evidence={startedAt:new Date().toISOString(),status:'running',steps:[]};
await roomPages(async({open,pages})=>{
  const [host,guest,late]=await Promise.all([open(),open(),open()]);
  const scheduled=(await Promise.all([host,guest,late].map(useLambtonTimetable))).every(Boolean);
  evidence.browser=await host.evaluate(()=>({version:navigator.userAgent,
    challengePresets:Object.keys(RallyRuntime.ROAD_CHALLENGES||{})}));
  const code=await create(host,'nz-wellington');
  await configure(host,{traffic:'busy'});
  await joinRoom(guest,code);
  await readyAll([host,guest]);
  await action(host,'start');
  await Promise.all([host,guest].map(page=>page.waitForFunction(()=>
    net.fleetReady&&game.roadWorld&&game.race.state==='racing'||net.err,null,{timeout:180000})));
  assert.equal(await host.evaluate(()=>net.err),'');
  await host.waitForFunction(service=>{
    const flow=game.traffic;
    if(!service)return flow?.population.length>=40&&flow.population.some(p=>p.busLine&&p.serviceId);
    // A time-based room only instantiates scheduled traffic in the current
    // window. Check a real bus and moving local traffic, not the old pool size.
    return flow?.tripFeed?.stats.accepted>=2&&flow.cars.some(p=>p.serviceId===service)&&
      flow.cars.some(p=>!p.busLine&&p.residentId!=null&&p.speed>2);
  },scheduled?lambtonBus:null,{timeout:180000});
  const before=await host.evaluate(()=>({traffic:game.traffic?.population.length||0,
    source:game.traffic?.tripFeed?.stats,regional:game.traffic.population.filter(p=>p.residentId!=null).length,
    buses:game.traffic?.population.filter(p=>p.busLine&&p.serviceId).map(p=>({id:p.id,
      serviceId:p.serviceId,tripId:p.tripId,stops:p.serviceStops?.length||0,
      nextStop:p.nextStop,atStop:!!p.atStop,
      distanceToNextStop:p.serviceStops?.[p.nextStop]?p.serviceStops[p.nextStop].meter-p.mileage:null}))||[],
    busStopCount:game.roadWorld.events.filter(e=>e.type==='bus-stop').length}));
  evidence.steps.push({step:'road-room-ready',before});
  if(scheduled){
    assert.ok(before.source.accepted>=2&&before.source.failed===0);
    assert.ok(before.regional===before.traffic&&before.regional>=2);
    assert.ok(before.buses.some(bus=>bus.serviceId===lambtonBus&&bus.stops>0));
  }else assert.ok(before.traffic>=40,'the shared social-traffic system should be running before the challenge');

  // 停站基线在挑战开始之前采样：班车随时可能停站，晚于它的基线会把唯一一次
  // 停站当旧事排除——取证两次记录在案（首次在加入流程之后，二次在 AI 出场+8 秒
  // 等待的尾巴上，都恰好错过 tick 1428 的停站）。
  const challengeTick=await host.evaluate(()=>game.roadWorld.clock.tick);
  const busId=(scheduled?before.buses.find(b=>b.serviceId===lambtonBus):before.buses[0])?.id;

  await host.locator('#hud-pause').click({timeout:15000});
  await host.locator('[data-net="challengeStart"]').waitFor({state:'visible',timeout:15000});
  await action(host,'challengeStart');
  await host.waitForFunction(()=>net.challenge?.phase==='active',null,{timeout:15000});
  await guest.waitForFunction(()=>net.challenge?.phase==='active',null,{timeout:15000});
  await host.locator('[data-action="resume"]').click({timeout:15000});
  await host.waitForFunction(()=>game.race.state==='racing',null,{timeout:15000});
  await host.waitForFunction(()=>game.roadWorld?.players.some(p=>p.challengeAi)||game.roadWorld?.challenge?.aiError,
    null,{timeout:180000});
  const aiReady=await host.evaluate(()=>{
    const w=game.roadWorld,p=w.players.find(row=>row.challengeAi),c=p?.car;
    return {error:w.challenge?.aiError,id:p?.id,type:c?.spec?.id,routePoints:p?.challengeRoute?.length,
      routeDistance:p?.challengeRouteDistance?.at(-1),position:c&&{x:c.position.x,y:c.position.y,z:c.position.z},
      challenge:net.challenge};
  });
  evidence.steps.push({step:'challenge-ai-spawned',aiReady});
  assert.equal(aiReady.error,undefined);
  assert.ok(aiReady.id>0&&aiReady.routePoints>10&&aiReady.routeDistance>5000);
  assert.equal(aiReady.challenge.participants.filter(p=>!p.ai).length,2);
  assert.equal(aiReady.challenge.participants.filter(p=>p.ai).length,1);
  const aiStart=aiReady.position;
  await host.waitForTimeout(8000);
  const aiMove=await host.evaluate(start=>{
    const p=game.roadWorld.players.find(row=>row.challengeAi),c=p.car;
    return {position:{x:c.position.x,y:c.position.y,z:c.position.z},speed:c.speed,
      displacement:Math.hypot(c.position.x-start.x,c.position.z-start.z),frames:game.roadWorld.clock.tick,
      id:p.id,visible:!!c.root.visible};
  },aiStart);
  evidence.steps.push({step:'challenge-ai-moving',aiMove});
  assert.ok(aiMove.displacement>2||Math.abs(aiMove.speed)>.5,'the racing AI should be following its real road route');
  await guest.waitForFunction(id=>game.roadWorld?.players.some(p=>p.id===id),aiReady.id,{timeout:20000});

  await joinRoom(late,code);
  await late.waitForFunction(()=>game.roadWorld&&net.fleetReady,null,{timeout:180000});
  await late.waitForFunction(()=>net.members.find(p=>p.id===net.id)?.loaded,null,{timeout:60000});
  assert.equal(await late.locator('[data-net="challengeJoin"]').count(),1);
  await late.locator('#hud-pause').click({timeout:15000});
  await late.locator('[data-net="challengeJoin"]').waitFor({state:'visible',timeout:15000});
  await action(late,'challengeJoin');
  await late.waitForFunction(()=>net.challenge?.waiting.includes(net.id),null,{timeout:15000});
  const waiting=await late.evaluate(()=>({id:net.id,waiting:net.challenge.waiting.slice(),
    participants:net.challenge.participants.map(p=>p.id),active:net.challenge.phase}));
  evidence.steps.push({step:'late-driver-waits',waiting});
  assert.ok(!waiting.participants.includes(waiting.id));

  try{
    // 无头软件渲染下模拟只跑到真实时间的 ~0.6 倍，180 墙钟秒不够走完一段真实路途。
    await host.waitForFunction(({id,afterTick})=>{
      const w=game.roadWorld,bus=game.traffic.population.find(p=>p.id===id);
      return !!bus?.atStop||w.events.some(e=>e.type==='bus-stop'&&e.id===id&&e.tick>=afterTick);
    },{id:busId,afterTick:challengeTick},{timeout:300000});
  }catch(error){
    // 超时时留下证据：这班车的停站表、里程、已停/已离站事件，以及其他在线巴士的状态。
    const seen=await host.evaluate(id=>{
      const flow=game.traffic,w=game.roadWorld,bus=flow.population.find(p=>p.id===id);
      const row=p=>({id:p.id,serviceId:p.serviceId,atStop:!!p.atStop,nextStop:p.nextStop,haltUntil:p.haltUntil??null,
        mileage:Math.round(p.mileage),speed:+p.speed.toFixed(1),path:!!p.path,reason:p.reason??null,
        stops:p.serviceStops?.slice(0,12).map(s=>Math.round(s.meter))});
      return {tick:w.clock.tick,seconds:Math.round(w.clock.seconds),challenge:{phase:w.challenge?.phase,started:w.challenge?.startedClock},
        bus:bus&&row(bus),inPopulation:!!bus,
        buses:flow.population.filter(p=>p.busLine).map(row),
        stopEvents:w.events.filter(e=>e.type==='bus-stop'||e.type==='bus-leave').map(e=>[e.tick,e.type,e.id,e.serviceId??null,e.stop??null]),
        removed:w.removed.get(id)??null,population:flow.population.length,cars:flow.cars.length,
        players:w.players.map(p=>[p.id,Math.round(p.car.position.x),Math.round(p.car.position.z),!!p.challengeAi])};
    },busId).catch(diagError=>({diagError:String(diagError)}));
    console.log('BUS-STOP-WAIT',JSON.stringify(seen));
    error.busStopWait=seen;
    throw error;
  }
  const social=await host.evaluate(busId=>{
    const flow=game.traffic,w=game.roadWorld;
    const bus=flow.population.find(p=>p.id===busId&&p.busLine&&p.serviceId);
    const ordinary=flow.population.find(p=>!p.busLine&&!p.challengeAi&&p.trip?.edges?.length>5&&p.speed>2);
    return {population:flow.population.length,ids:new Set(flow.population.map(p=>p.id)).size,
      bus:bus&&{id:bus.id,tripId:bus.tripId,serviceId:bus.serviceId,stops:bus.serviceStops?.length||0,
        nextStop:bus.nextStop,atStop:!!bus.atStop,haltUntil:bus.haltUntil??null},
      busStopEvents:w.events.filter(e=>e.type==='bus-stop').map(e=>({id:e.id,tripId:e.tripId,serviceId:e.serviceId})),
      ordinary:ordinary&&{id:ordinary.id,tripId:ordinary.tripId,mileage:ordinary.mileage,
        position:{x:ordinary.x,z:ordinary.z}},
      challenge:w.challenge.phase,elapsed:w.clock.seconds-w.challenge.startedClock};
  },busId);
  evidence.steps.push({step:'social-traffic-during-challenge',social});
  assert.ok(social.bus,'the active challenge must retain its existing scheduled bus');
  assert.ok(social.bus.stops>0,'the bus must retain its published stop schedule');
  assert.ok(social.bus.atStop||social.busStopEvents.some(e=>e.id===social.bus.id),
    'the existing scheduled bus must reach a real stop during the challenge');
  assert.equal(social.ids,social.population);
  assert.ok(social.ordinary,'ordinary social traffic must remain active during the challenge');
  await host.evaluate(()=>{
    const w=game.roadWorld,preset=RallyRuntime.ROAD_CHALLENGES[w.challenge.id];
    w.challenge.startedClock=w.clock.seconds-preset.duration-1;
  });
  await host.waitForFunction(()=>net.challenge?.phase==='finished',null,{timeout:15000});
  await host.waitForTimeout(2000);
  const after=await host.evaluate(({busId,ordinaryId})=>{
    const flow=game.traffic,w=game.roadWorld,bus=flow.population.find(p=>p.id===busId),
      ordinary=flow.population.find(p=>p.id===ordinaryId);
    return {challenge:w.challenge.phase,population:flow.population.length,
      bus:bus&&{id:bus.id,tripId:bus.tripId,serviceId:bus.serviceId,stops:bus.serviceStops?.length||0},
      ordinary:ordinary&&{tripId:ordinary.tripId,mileage:ordinary.mileage,position:{x:ordinary.x,z:ordinary.z}}};
  },{busId:social.bus.id,ordinaryId:social.ordinary.id});
  evidence.steps.push({step:'social-traffic-after-challenge',after});
  assert.equal(after.challenge,'finished');
  assert.ok(after.bus,'the scheduled bus continues after the challenge ends');
  assert.equal(after.bus.serviceId,social.bus.serviceId);
  assert.ok(after.ordinary&&after.ordinary.tripId===social.ordinary.tripId&&
    (after.ordinary.mileage>social.ordinary.mileage+.1||
      Math.hypot(after.ordinary.position.x-social.ordinary.position.x,
        after.ordinary.position.z-social.ordinary.position.z)>.1),
    'the existing social vehicle must continue its trip after the challenge ends');
  await host.waitForFunction(()=>!game.roadWorld.players.some(p=>p.challengeAi));
  await host.locator('#hud-pause').click();
  await action(host,'challengeStart');
  await host.locator('[data-action="resume"]').click();
  // 第二轮开赛要重新 spawn 挑战 AI：无头软渲染下 30 墙钟秒（≈15 模拟秒）不够。
  await host.waitForFunction(()=>net.challenge.phase==='active'&&game.roadWorld.players.some(p=>p.challengeAi),
    null,{timeout:90000});
  const next=await host.evaluate(()=>({participants:net.challenge.participants.map(p=>p.id),
    ai:game.roadWorld.players.filter(p=>p.challengeAi).length,waiting:net.challenge.waiting}));
  assert.ok(next.participants.includes(waiting.id));
  assert.equal(next.ai,1);
  assert.deepEqual(next.waiting,[]);
  evidence.steps.push({step:'next-round',next});
  evidence.status='passed';
},{road:true,env:{RELAY_ROAD_CAPACITY:'4'}});
evidence.completedAt=new Date().toISOString();
writeFileSync(join(out,'road-challenge.json'),JSON.stringify(evidence,null,2));
report('road-challenge',evidence);
console.log(JSON.stringify({status:evidence.status,out:join(out,'road-challenge.json'),steps:evidence.steps},null,2));
