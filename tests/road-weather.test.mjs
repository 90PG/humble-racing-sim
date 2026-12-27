import test from 'node:test';
import assert from 'node:assert/strict';
import {roomConfig} from '../server/room.mjs';
import {roadWeather} from '../src/js/application/weather/road-weather.mjs';
import {fixedEnvironment,roadClimate} from '../src/js/application/weather/room-environment.mjs';
const anchor={lon:174.775813,lat:-41.280619,zone:'Pacific/Auckland'};
const epoch=Date.UTC(2026,11,18,20);
const cfg={weather:'live',traffic:'normal',time:'morning'};
const observation=at=>({time:at,rain:.8,temp:8,cloud:.85,visibility:3500,windX:8,windZ:2,snow:false,snowFraction:0});
test('the new host continues the dynamic sequence without an extra weather roll',()=>{
  const a=[],b=[];
  const first=roadWeather({seed:63,anchor,publish:e=>a.push(e)});
  const next=roadWeather({seed:63,anchor,publish:e=>b.push(e)});
  first.update('auto',0,epoch);
  const state=JSON.parse(JSON.stringify(first.save(epoch+60000)));
  assert.ok(next.restore(state,3600,epoch+60000));
  next.update('auto',3600,epoch+60000);
  assert.equal(b.length,0);
  for(const tick of [10800,21600,32400]){
    first.update('auto',tick,epoch+tick*1000/60);
    next.update('auto',tick,epoch+tick*1000/60);
  }
  assert.equal(a.length,4);
  assert.deepEqual(b,a.slice(1));
});
test('host migration retains the live observation and its expiry on a different clock',async()=>{
  const first=roadWeather({seed:12,anchor,publish:()=>{},request:()=>observation(epoch)});
  await first.update('live',0,epoch);
  const messages=[];
  const second=roadWeather({seed:12,anchor,publish:e=>messages.push(e),request:()=>{throw Error('offline')}});
  const now=epoch-500000;
  assert.ok(second.restore(first.save(epoch+590000),35400,now));
  await second.update('live',35400,now+1000);
  assert.equal(messages.length,0);
  await second.update('live',36060,now+11000);
  assert.equal(messages.at(-1).source,'cached');
  assert.equal(messages.at(-1).observationAt,epoch);
  await second.update('live',72060,now+611000);
  assert.equal(messages.at(-1).source,'fallback');
});
test('the road host pins the anchor, waits ten minutes and falls back after twenty, then resumes',async()=>{
  const calls=[],messages=[];
  let fail=false;
  const owner=roadWeather({anchor,seed:171,request:async(site,now)=>{
    calls.push({...site});
    if(fail)throw Error('offline');
    return observation(now);
  },publish:e=>messages.push(e)});
  await owner.update('live',0,epoch);
  await owner.update('live',60,epoch+599999);
  assert.equal(messages[0].source,'live');
  assert.equal(calls.length,1);
  fail=true;
  await owner.update('live',120,epoch+600000);
  assert.equal(messages.at(-1).source,'cached');
  await owner.update('live',180,epoch+1200001);
  assert.equal(messages.at(-1).source,'fallback');
  assert.equal(messages.at(-1).reason,'expired');
  fail=false;
  await owner.update('live',360,epoch+1800002);
  assert.equal(messages.at(-1).source,'live');
  assert.equal(calls.length,4);
  assert.ok(calls.every(c=>c.lat===anchor.lat&&c.lon===anchor.lon));
});
test('a late response after disconnect or switching to a preset cannot enter the active round',async()=>{
  for(const exit of [true,false]){
    const messages=[];
    let release;
    const owner=roadWeather({anchor,seed:1,request:()=>new Promise(resolve=>release=resolve),publish:e=>messages.push(e)});
    const response=owner.update('live',1,epoch);
    await Promise.resolve();
    if(exit)owner.close();else owner.update('dry',30,epoch+500);
    release(observation(epoch));
    await response;
    assert.deepEqual(messages,[]);
  }
});
test('a room pins an exact instant only together with it, and drops it once the time moves on',()=>{
  const at=Date.UTC(2026,5,20,19,30);
  const road=roomConfig('road',{time:'custom',timeAt:at});
  assert.deepEqual(road,{time:'custom',timeAt:at,weather:'dry',meeting:'lambton',traffic:'auto'});
  for(const bad of [{time:'custom'},{time:'custom',timeAt:at+.5},{time:'custom',timeAt:'2026-06-21'},
    {time:'custom',timeAt:Date.UTC(1999,11,31)},{timeAt:at+'x'}])assert.equal(roomConfig('road',bad),null);
  assert.equal(roomConfig('road',{timeAt:at}),null);
  assert.equal(roomConfig('road',{weather:'rain'},road).timeAt,at);
  assert.equal('timeAt' in roomConfig('road',{time:'day'},road),false);
  assert.equal(roomConfig('road',{time:'custom'},roomConfig('road',{time:'day'},road)),null);
  assert.deepEqual(roomConfig('race',{time:'custom',timeAt:at}),
    {time:'custom',timeAt:at,weather:'dry',laps:3,skill:'amateur',ai:0});
  assert.equal(roomConfig('race',{time:'custom',timeAt:at,meeting:'lambton'}),null);
});
test('dynamic weather is repeatable, real weather requires a road anchor and uses a shared transition',async()=>{
  for(const weather of ['live','auto']){
    assert.ok(roomConfig('road',{weather}));
    assert.equal(roomConfig('race',{weather}),null);
  }
  const series=async()=>{
    const messages=[];
    const host=roadWeather({anchor,seed:51,request:()=>assert.fail(),publish:e=>messages.push(e)});
    for(const tick of [0,60,10800,21600])await host.update('auto',tick,epoch);
    return messages;
  };
  const a=await series();
  assert.ok(a.length>1);
  assert.deepEqual(a,await series());
  const init=()=>roadClimate(fixedEnvironment(cfg,epoch,anchor,8),cfg);
  const h=init(),b=init();
  const event={source:'live',updated:epoch,weather:{rain:.8,wet:.9,overcast:1,windX:2,windZ:3,visibility:5000,temp:11}};
  assert.ok(h.observe(1,event));
  assert.ok(b.restore(structuredClone(h.save())));
  const half=h.sample(901);
  assert.ok(half.rain>0&&half.rain<.8);
  assert.deepEqual(half,b.sample(901));
  assert.equal(b.sample(1801).rain,.8);
  assert.equal(b.sample(1801).source,'live');
  assert.equal(b.sample(1801).version,8);
});
