import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,onAll,useLambtonTimetable,lambtonBus} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

await roomPages(async({open})=>{
  const pages=await Promise.all(['A','B'].map(id=>openDriver(open,id,{traffic:'off',car:'c6z06',worldReplay:'0'})));
  const [h,b]=pages;
  const scheduled=(await Promise.all(pages.map(useLambtonTimetable))).every(Boolean);
  await roadStart(pages,['A','B'],{traffic:'auto',time:'morning'});
  const roles=await onAll(pages,()=>({role:game.traffic?.role,mode:net.config.traffic,local:settings.traffic,clock:net.environment.hour}));
  report('roles',roles);
  assert.deepEqual(roles.map(r=>r.role),['host','replica']);
  assert.equal(roles[1].local,'off');
  await h.evaluate(()=>game.traffic.addressesLoaded);
  const first=await h.evaluate(()=>{
    Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
    runRoadStep(1/60);
    const line=game.traffic.lines[0];
    return {a:line.a.length,b:line.b.length,hour:net.environment.hour,feed:!!game.traffic.tripFeed};
  });
  assert.equal(first.hour,scheduled?7+57.5/60:8);
  if(scheduled)assert.ok(first.feed);
  else assert.ok(first.a&&first.b);
  console.log('Termini',first);
  const traces=[];
  let stop,leave;
  for(let i=0;i<1000;i++){
    const step=await h.evaluate(service=>{
      const w=game.roadWorld;
      Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
      for(let j=0;j<15;j++)runRoadStep(1/60);
      const bus=game.traffic.cars.find(c=>service?c.serviceId===service:c.busLine==='Metlink 21');
      const events=w.events.filter(e=>e.type.startsWith('bus-')&&e.serviceId?.startsWith('Metlink 21'));
      return {tick:w.clock.tick,events,trip:bus?.tripId,x:bus?.x,z:bus?.z,speed:bus?.speed,
        count:game.traffic.cars.length,reason:bus?.reason,closed:!net.on};
    },scheduled?lambtonBus:null);
    if(i%4===0||step.events.length&&!stop)traces.push(step);
    if(i%80===0){report('trace',traces);console.log('Track',step.tick,step.trip,step.reason,step.count)}
    if(step.closed)throw Error('Unexpected disconnect');
    stop=step.events.find(e=>e.type==='bus-stop'&&e.tripId===step.trip&&e.stop===(scheduled?299:5012));
    if(stop)leave=step.events.find(e=>e.type==='bus-leave'&&e.tripId===step.trip&&e.stop===stop.stop);
    if(leave)break;
    // Keep the real socket below its control and binary burst ceiling.
    await delay(72);
  }
  report('trace',traces);
  assert.ok(leave,'21 did not complete its normal service stop');
  await b.waitForFunction(t=>game.roadWorld.events.some(e=>e.type==='bus-leave'&&e.tick===t),leave.tick);
  const history=await onAll(pages,trip=>{
    const w=game.roadWorld;
    if(!w.host)runRoadStep(1/60);
    const cars=w.host?game.traffic.cars:w.reader.sample();
    const c=cars.find(c=>c.tripId===trip);
    const head=game.track.signalStops?.values().next().value?.values().next().value;
    return {id:c?.id,trip:c?.tripId,service:c?.serviceId,x:c?.x,z:c?.z,events:w.events.filter(e=>
      (e.tripId===trip&&e.type.startsWith('bus-'))||e.type==='crossing'),count:cars.length,
      sample:head&&{controller:head.controller,phase:head.phase,axes:head.axes,ramp:head.ramp},bytes:w.bytes};
  },stop.tripId);
  report('history',history);
  assert.equal(history[0].trip,stop.tripId);
  assert.equal(history[1].trip,stop.tripId);
  assert.equal(history[0].service,history[1].service);
  if(scheduled)assert.equal(history[0].service,lambtonBus);
  assert.equal(leave.tick-stop.tick,600);
  const select=row=>row.events.filter(e=>e.tick<=leave.tick);
  assert.deepEqual(select(history[0]),select(history[1]));
  assert.ok(select(history[0]).some(e=>e.type==='crossing'));
  console.log('Scheduled stop',stop,leave,'wire',history[0].bytes);
  const head=history[0].sample;
  const phases=await onAll(pages,({head,from})=>Array.from({length:120},(_,i)=>
    RallyRuntime.nzSignalState(head,(from+i*20)/60)),{head,from:stop.tick});
  assert.deepEqual(phases[0],phases[1]);
  assert.ok(new Set(phases[0]).size>1);

  const observe=({trip,side,away})=>{
    const w=game.roadWorld;
    if(!w.host)sampleRoadTraffic(w);
    const flow=game.traffic,c=flow.cars.find(c=>c.tripId===trip);
    if(!c)throw Error('No mutual bus '+trip);
    const camera=game.camera;
    camera.position.set(c.x+c.fx*side*15,c.y+2.5,c.z+c.fz*side*15);
    const d=away?side*40:0;
    camera.lookAt(c.x+c.fx*d,c.y+1.4,c.z+c.fz*d);
    renderTraffic();
    return {side,away,trip:c.tripId,id:c.id,visible:flow.rendered.some(r=>r===c),
      x:c.x,z:c.z,contact:!!(c.contact||c.body),tick:w.clock.tick};
  };
  const front=await h.evaluate(observe,{trip:stop.tripId,side:1});
  const back=await b.evaluate(observe,{trip:stop.tripId,side:-1});
  assert.ok(front.visible&&back.visible&&front.id===back.id);
  assert.ok((await h.evaluate(observe,{trip:stop.tripId,side:1,away:true})).visible===false);
  const target=await h.evaluate(trip=>{
    const w=game.roadWorld,c=game.traffic.cars.find(c=>c.tripId===trip);
    const p=w.players[1],a=p.car,dist=c.halfLength+a.spec.bodyLength*.5+.45;
    const point={x:c.x-dist*c.fx,y:c.y,z:c.z-dist*c.fz};
    const i=p.track.nearest(point.x,point.z,-1,point.y).index;
    roadLand(p,{point,index:i,yaw:c.yaw});
    a.speed=c.speed+9;ensureRb(a);
    return {id:c.id,trip,dist,startingSpeed:a.speed};
  },stop.tripId);
  await b.evaluate(()=>netSendInput({throttle:1}));
  await h.waitForFunction(()=>net.ctlIn.get(2)?.thr===1);
  const hit=await h.evaluate(id=>{
    const w=game.roadWorld;
    let peak=0;
    for(let i=0;i<24;i++){
      runRoadStep(1/60);
      peak=Math.max(peak,w.players[1].car.impactSpeed);
    }
    const c=game.traffic.cars.find(c=>c.id===id);
    return {tick:w.clock.tick,x:c.x,z:c.z,id,body:!!c.body,peak,
      events:w.events.filter(e=>e.type==='collision'&&e.otherKind==='player'&&e.otherId===2&&e.id===id)};
  },front.id);
  report('contact',{front,back,target,hit});
  assert.ok(hit.body&&hit.peak>1);
  assert.ok(hit.events.length);
  assert.equal(new Set(hit.events.map(e=>e.eventId)).size,hit.events.length);
  await b.waitForFunction(tick=>game.roadWorld.events.some(e=>e.type==='collision'&&e.tick===tick),hit.events[0].tick);
  const turned=await h.evaluate(observe,{trip:stop.tripId,side:1});
  const accident=await b.evaluate(observe,{trip:stop.tripId,side:-1});
  const remoteEvents=await b.evaluate(id=>game.roadWorld.events.filter(e=>e.type==='collision'&&
    e.id===id&&e.otherId===2&&e.otherKind==='player'),front.id);
  report('contact',{front,back,target,hit,turned,accident,remoteEvents,phases});
  assert.deepEqual(remoteEvents,hit.events);
  assert.ok(turned.visible&&turned.contact&&accident.visible&&accident.contact);
  assert.ok(Math.hypot(turned.x-accident.x,turned.z-accident.z)<1);
  console.log('Contact seen after turning',hit.peak,hit.events.length);
},{road:true});
