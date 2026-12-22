import assert from 'node:assert/strict';
import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,onAll} from './fixtures/road-room.mjs';
assert.ok(process.env.RELAY_RESIDENT_GRAPH&&process.env.RELAY_RESIDENT_STATE);
await roomPages(async({open})=>{
  const pages=await Promise.all(['A','B'].map(id=>openDriver(open,id)));
  await roadStart(pages,['A','B'],{traffic:'busy',time:'morning'});
  const [host,guest]=pages;
  assert.ok(await host.evaluate(()=>game.roadWorld.resident));
  await onAll(pages,()=>{game.race.update=window.runRoadStep});
  await host.waitForFunction(()=>game.traffic.cars.some(c=>c.residentId!=null),null,{timeout:45000});
  await guest.waitForFunction(()=>game.traffic.cars.some(c=>c.tripId?.startsWith('region/')),null,{timeout:45000});
  const results=await onAll(pages,()=>({
    role:game.traffic.role,
    population:game.traffic.population.length,
    regional:game.traffic.cars.filter(c=>c.tripId?.startsWith('region/')).map(c=>c.tripId)
  }));
  report('resident',results);
  console.log(results);
  assert.ok(results[1].regional.some(id=>results[0].regional.includes(id)),'shared identity');
  for(const result of results)assert.equal(new Set(result.regional).size,result.regional.length);
},{road:true});
