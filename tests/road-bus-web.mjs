import {launchRoadBrowser,openRoadPage,point} from './fixtures/road-page.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const output=process.env.OUT||'/tmp/road-bus';
mkdirSync(output,{recursive:true});
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'A');
  const config={positions:[...(process.env.POINTS||'AB')].map(id=>point(id).observedRuntimeRoad.position),
    steps:+(process.env.STEPS||3200),seed:+(process.env.SEED||172)};
  const data=await page.evaluate(async({positions,steps,seed})=>{
    game.race.pause();
    const windows=NATIONS.nz.createRoadWindows();
    const players=positions.map((position,i)=>({seat:i+1,position,speed:0,yaw:Math.PI}));
    await windows.update(players.map(({seat,position})=>({seat,...position})));
    const events=[],stamps=[];
    const flow=roomTraffic({role:'host',round:6,seed,windows,onEvent:e=>{
      if(e.reason==='scheduled-departure'||e.type.startsWith('bus-'))events.push(e);
    }});
    await flow.addressesLoaded;
    const times=[];
    let seen,peak=0;
    for(let i=0;i<steps;i++){
      const start=performance.now();
      flow.tickPlayers(.05,i*.05,players,'auto',{hour:8});
      times.push(performance.now()-start);
      const c=flow.population.find(c=>c.busLine==='Metlink 21');
      if(c&&!seen){
        const roads=c.trip.edges.map(e=>e.road.label).filter((s,i,a)=>!i||a[i-1]!==s);
        seen={tick:i,origin:c.origin,destination:c.destination,tripId:c.tripId,service:c.serviceId,
          roads,from:c.trip.edges[0].road.id,to:c.trip.edges.at(-1).road.id,
          length:c.trip.length,stops:c.serviceStops};
      }
      peak=Math.max(peak,flow.cars.length);
      if(c&&i%20===0)stamps.push([i/20,c.id,c.x,c.y,c.z,c.speed,c.mileage,!!c.path,c.reason,c.haltAt?.[0]]);
    }
    const line=flow.lines[0];
    const info=id=>({id,p:flow.track.samples[id].p,road:flow.track.roads[flow.track.samples[id].road].label});
    const out={windows:windows.stats(),a:line.a.map(info),b:line.b.map(info),next:line.next,unavailable:line.unavailable,
      seen,events,peak,stamps,first:times[0],p95:times.sort((a,b)=>a-b)[Math.floor(.95*times.length)]};
    flow.dispose();windows.clear();
    return out;
  },config);
  writeFileSync(join(output,'bus.json'),JSON.stringify(data,null,2));
  console.log(JSON.stringify({...data,a:data.a.length,b:data.b.length,stamps:data.stamps.slice(0,3)}));
  assert.ok(data.a.length&&data.b.length,'both termini must register');
  assert.ok(data.seen?.service?.startsWith('Metlink 21/'));
  assert.equal(data.seen.roads[0],'Lambton Quay');
  assert.equal(data.seen.roads.at(-1),'Karori Road');
  assert.ok(data.stamps.some(s=>s[7]));
  const stop=data.events.find(e=>e.type==='bus-stop'&&e.tripId===data.seen.tripId&&
    data.stamps.some(s=>s[7]&&s[8]==='bus-stop'&&s[0]>=e.time&&s[0]<e.time+10));
  assert.ok(stop,'an actual 21 bus must stop');
  const leave=data.events.find(e=>e.type==='bus-leave'&&e.tripId===stop.tripId&&e.stop===stop.stop);
  assert.ok(leave,'a promoted bus must finish its ten-second stop');
  assert.ok(Math.abs(leave.time-stop.time-10)<.051);
}finally{await browser.close()}
