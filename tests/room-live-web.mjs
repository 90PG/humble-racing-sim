import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,onAll,drive} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';

await roomPages(async({open})=>{
  const ids=['A','G'];
  const pages=await Promise.all(ids.map(id=>openDriver(open,id)));
  const [h,b]=pages,requests=[[],[]];
  let offset=0,available=true;
  for(const [i,p] of pages.entries())await p.route('https://api.open-meteo.com/**',async route=>{
    requests[i].push(route.request().url());
    await route.fulfill({status:available?200:503,headers:{'access-control-allow-origin':'*'},
      json:{current:{time:Math.floor((Date.now()+offset)/1000),interval:900,temperature_2m:10,
        precipitation:1.6,snowfall:0,cloud_cover:90,wind_speed_10m:6,wind_direction_10m:210,visibility:4200}}});
  });
  await roadStart(pages,ids,{traffic:'off',weather:'live',meeting:'porirua'});
  await h.waitForFunction(()=>game.roadWorld.climate.save().active.to.source==='live');
  const samples=[];
  const step=async(n,source)=>{
    const {tick}=await h.evaluate(drive,{steps:n,input:{brake:1}});
    await b.waitForFunction(t=>game.roadWorld.lastTick>=t,tick);
    const result=await onAll(pages,()=>{
      const w=game.roadWorld,env=w.climate.sample(w.clock.tick);
      return {tick:w.clock.tick,source:env.source,reason:env.reason,updated:env.updated,
        rain:env.rain,wet:env.wet,wind:env.windX,temp:env.temp,lat:env.lat,lon:env.lon};
    });
    samples.push(result);
    report('samples',{requests,samples});
    assert.deepEqual(result[0],result[1]);
    assert.equal(result[0].source,source);
    console.log('weather',tick,source,result[0].reason,result[0].rain);
  };
  await step(60,'live');
  await step(840,'live');
  assert.ok(samples.at(-1)[0].rain>.2&&samples.at(-1)[0].rain<.6);
  await h.evaluate(()=>{window.realNow=Date.now});
  for(const [ms,status] of [[600100,'cached'],[1200200,'fallback'],[1800300,'live']]){
    offset=ms;
    available=status==='live';
    await h.evaluate(d=>{Date.now=()=>window.realNow()+d},offset);
    await h.evaluate(drive,{steps:60});
    await h.waitForFunction(s=>game.roadWorld.climate.save().active.to.source===s,status);
    await step(6,status);
  }
  assert.equal(requests[0].length,4);
  assert.equal(new Set(requests[0]).size,1);
  assert.ok(requests[0][0].includes('latitude=-41.13&longitude=174.84'));
  assert.equal(requests[1].length,0);
  await h.evaluate(()=>{Date.now=window.realNow;game.race.pause()});
  await h.selectOption('[data-road-field="weather"]','auto');
  await b.waitForFunction(()=>net.config.weather==='auto');
  await h.evaluate(()=>game.race.resume());
  await step(300,'dynamic');
  assert.equal(requests[0].length,4);
  await b.evaluate(()=>game.race.pause());
  assert.ok((await b.locator('#road-climate-now').innerText()).length>15);
},{road:true});
