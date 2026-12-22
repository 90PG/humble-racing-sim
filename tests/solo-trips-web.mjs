// A cold Wellington live session must not need a room, relay or remote feed.
import assert from 'node:assert/strict';
import {roomPages,report} from './fixtures/room-pages.mjs';
import {roadQuery} from './fixtures/road-page.mjs';

await roomPages(async({open})=>{
  const page=await open(roadQuery('A',{car:'c6z06',traffic:'off'}));
  await page.waitForFunction(()=>game.race.state==='racing'&&!NATIONS.nz.building&&
    tileHeightAt(game.car.position.x,game.car.position.z)!=null,null,{timeout:120000});
  const loads=[];
  let fail=false;
  await page.context().route('**/*',route=>{
    const u=new URL(route.request().url());
    if(!['127.0.0.1','localhost'].includes(u.hostname))return route.abort();
    if(u.pathname.startsWith('/trips/')){
      loads.push(u.pathname);
      if(fail&&u.pathname.endsWith('list.json'))return route.fulfill({status:503,body:''});
    }
    return route.continue();
  });
  const start=Date.parse('2026-12-16T19:00:00Z'); // Wellington 08:00
  await page.evaluate(start=>{
    const then=performance.now();
    Date.now=()=>start+Math.round(performance.now()-then);
    settings.traffic='live';
  },start);
  const state=()=>page.evaluate(()=>{
    const f=game.traffic;
    return {role:f?.role,active:f?.population.length,stats:f?.tripFeed?.stats,
      error:f?.tripFailure,ids:f?.cars.map(c=>c.tripId),network:net.on};
  });
  await page.waitForFunction(()=>game.traffic?.tripFeed?.stats.accepted>=2&&
    game.traffic.cars.some(c=>c.residentId!=null),null,{timeout:50000});
  const first=await state();
  assert.equal(first.network,false);
  assert.equal(first.role,'solo');
  assert.ok(first.stats.utc>=start&&first.stats.utc<start+60000);
  assert.ok(first.ids.length>0&&first.ids.every(id=>id.startsWith('region/')));
  assert.equal(new Set(first.ids).size,first.ids.length);
  assert.ok(loads.some(p=>p.includes('/tiles/')));
  await page.evaluate(()=>{settings.traffic='off'});
  await page.waitForFunction(()=>!game.traffic);
  fail=true;
  await page.evaluate(()=>{settings.traffic='live'});
  await page.waitForFunction(()=>game.traffic?.tripFailure&&game.traffic.population.length>0,null,{timeout:65000});
  const fallback=await state();
  assert.equal(fallback.stats,undefined);
  assert.match(fallback.error,/503/);
  assert.ok(fallback.ids.every(id=>!String(id).startsWith('region/')));
  fail=false;
  await page.evaluate(()=>{settings.traffic='normal'});
  await page.waitForFunction(()=>game.traffic&&!game.traffic.scheduled&&game.traffic.population.length>0);
  await page.evaluate(()=>{settings.traffic='live'});
  await page.waitForFunction(()=>game.traffic?.tripFeed?.stats.accepted&&game.traffic.cars.length>0,null,{timeout:45000});
  const restored=await state();
  assert.equal(restored.stats.failed,0);
  assert.equal(restored.network,false);
  report('solo-trips',{first,fallback,restored,loads});
  console.log('solo scheduled / fallback / restored',first.active,fallback.active,restored.active);
},{road:true,solo:true});
