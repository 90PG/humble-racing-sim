import assert from 'node:assert/strict';
import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,onAll} from './fixtures/road-room.mjs';
assert.ok(!process.env.RELAY_RESIDENT_GRAPH&&!process.env.RELAY_RESIDENT_STATE);
await roomPages(async({open})=>{
  const ids=(process.env.SEATS||'ABCD').split('');
  const pages=await Promise.all(ids.map(id=>openDriver(open,id)));
  const requests=ids.map(()=>[]),sockets=ids.map(()=>[]);
  for(const [i,p] of pages.entries()){
    p.on('request',r=>{const path=new URL(r.url()).pathname;if(path.startsWith('/trips/'))requests[i].push(path)});
    p.on('websocket',s=>{s.on('framesent',m=>{if(typeof m.payload==='string'&&m.payload.includes('residentNear'))sockets[i].push('near')})});
  }
  await roadStart(pages,ids,{traffic:process.env.DENSITY||'auto',time:process.env.CLOCK||'morning'});
  const [host,guest]=pages;
  assert.ok(await host.evaluate(()=>game.roadWorld.resident));
  await onAll(pages,()=>{game.race.update=window.runRoadStep});
  await host.waitForFunction(()=>game.traffic.cars.some(c=>c.residentId!=null),null,{timeout:45000});
  await guest.waitForFunction(()=>game.traffic.cars.some(c=>c.tripId?.startsWith('region/')),null,{timeout:45000});
  await host.waitForFunction(()=>game.traffic.tripFeed.stats.accepted>=6||game.traffic.tripFeed.stats.failed,null,{timeout:180000});
  const results=await onAll(pages,()=>({
    role:game.traffic.role,
    clock:game.roadWorld.clock.seconds,
    demand:game.traffic.tripFeed?.stats,
    service:game.traffic.cars.filter(c=>c.serviceId).map(c=>c.serviceId),
    population:game.traffic.population.length,
    regional:game.traffic.cars.filter(c=>c.tripId?.startsWith('region/')).map(c=>c.tripId)
  }));
  report('trips',{results,requests,sockets});
  console.log('tile requests',requests.map(a=>a.length),'central NPC requests',sockets.map(a=>a.length));
  assert.ok(results[0].demand.accepted>=6&&requests[0].length>0);
  assert.ok(sockets.every(a=>!a.length));
  assert.equal(results[0].demand.failed,0);
  assert.ok(results.slice(1).every(r=>!r.demand&&r.role==='replica'));
  console.log(results.map(r=>[r.role,r.clock,r.population,r.regional.length,r.service.length,r.demand?.counters]));
  for(const [i,r] of results.entries())if(i>0){
    const shared=r.regional.filter(id=>results[0].regional.includes(id));
    console.log('ids visible to both',ids[i],shared.length,'of',r.regional.length);
    assert.equal(requests[i].length,0,'only host loads tiles');
    assert.ok(shared.length>0,'shared identity '+ids[i]);
  }
  for(const result of results)assert.equal(new Set(result.regional).size,result.regional.length);
},{road:true,env:{RELAY_ROAD_CAPACITY:'4'}});
