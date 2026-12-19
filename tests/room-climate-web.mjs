import {roomPages,report,action} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,onAll} from './fixtures/road-room.mjs';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';

await roomPages(async({open})=>{
  const pages=await Promise.all(['A','A'].map(id=>openDriver(open,id,{car:'c6z06'})));
  const [h,b]=pages;
  await roadStart(pages,null,{traffic:'busy',time:'morning',weather:'dry'});
  await h.evaluate(()=>game.traffic.addressesLoaded);
  const captures=[];
  async function advance(ticks){
    for(let i=0;i<ticks;i+=60){
      await h.evaluate(n=>{
        Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
        for(let j=0;j<n;j++)runRoadStep(1/60);
      },Math.min(ticks-i,60));
      await delay(170);
    }
  }
  async function change(key,value){
    await h.evaluate(()=>game.race.pause());
    await h.selectOption('[data-road-field="'+key+'"]',value);
    await Promise.all(pages.map(p=>p.waitForFunction(([k,v])=>net.config[k]===v,[key,value])));
    await h.evaluate(()=>game.race.resume());
  }
  async function compare(label){
    const tick=await h.evaluate(()=>game.roadWorld.clock.tick);
    await b.waitForFunction(n=>game.roadWorld.lastTick===n,tick);
    const sample=await onAll(pages,()=>{
      const {hour,rain,wet,serviceHour,version,traffic,mode}=net.environment;
      const w=game.roadWorld;
      const signal=game.track.signalStops.values().next().value?.values().next().value;
      const cars=w.host?game.traffic.cars:w.reader.sample();
      const buses=cars.filter(c=>c.serviceId).map(c=>c.serviceId).sort();
      return {tick:w.clock.tick,signal:game.race.signalTime,phase:signal&&RallyRuntime.nzSignalState(signal,game.race.signalTime),
        hour,rain,wet,serviceHour,version,traffic,mode,buses,cars:cars.length};
    });
    captures.push({label,sample});
    report('climate',captures);
    assert.deepEqual(sample[0],sample[1]);
    console.log(label,sample[0].tick,sample[0].rain,sample[0].wet,sample[0].hour,sample[0].cars);
    return sample[0];
  }
  await advance(300);
  await change('weather','rain');
  await advance(1080);
  const half=await compare('half');
  assert.ok(half.rain>.24&&half.rain<.26);
  await h.evaluate(()=>game.race.pause());
  await action(h,'hostPause');
  await b.waitForFunction(()=>net.hostPaused);
  const start=Date.now();
  await b.evaluate(()=>{window.beforeTicket=net.ticket;net.ws.close(4001)});
  await b.waitForFunction(()=>net.ticket&&net.ticket!==window.beforeTicket&&!net.recovering);
  await delay(Math.max(1,10050-(Date.now()-start)));
  await onAll(pages,()=>runRoadStep(.25));
  assert.deepEqual(await compare('paused-recovered'),half);
  await action(h,'hostPause');
  await Promise.all(pages.map(p=>p.waitForFunction(()=>!net.hostPaused)));
  await h.evaluate(()=>game.race.resume());
  await advance(900);
  const rain=await compare('rain');
  assert.equal(rain.rain,.5);
  assert.ok(rain.wet>half.wet);
  await change('traffic','off');
  await advance(180);
  const draining=await compare('off');
  assert.ok(draining.cars>0);
  assert.equal(draining.traffic,'off');
  await change('weather','dry');
  await change('time','late');
  await advance(1980);
  const late=await compare('late');
  assert.equal(late.hour,22);
  assert.ok(!late.rain&&late.wet>0);
  await change('time','morning');
  await advance(1980);
  const morning=await compare('morning');
  assert.ok(morning.wet<late.wet);
  assert.equal(morning.hour,8);
  assert.equal(await h.evaluate(()=>net.recovering),false);
},{road:true});
