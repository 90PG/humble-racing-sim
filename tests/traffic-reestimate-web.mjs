// A controlled road-closure injection on the local Wellington map. This uses
// the live browser traffic flow and real graph, while keeping the map files
// unchanged. SITE, OUT, PLAYWRIGHT_MODULE, and CHROME may be supplied by caller.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const site=process.env.SITE||'http://127.0.0.1:8137';
const out=process.env.OUT||'/tmp/wellington-w22-web';
assert.ok(['127.0.0.1','localhost'].includes(new URL(site).hostname),'SITE must be a loopback preview');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const page=await browser.newPage({viewport:{width:980,height:660}});
const pageErrors=[];
page.on('pageerror',error=>pageErrors.push(String(error.stack||error).slice(0,1200)));
const report={site,browser:browser.version(),startedAt:new Date().toISOString(),status:'running',pageErrors};
let injection;
try{
  const url=new URL(site);
  url.search=new URLSearchParams({stage:'nz-wellington',drive:'manual',autostart:'1',fast:'1',q:'low',
    imagery:'0',traffic:'busy',light:'day',weather:'dry'});
  report.url=String(url);
  await page.goto(String(url),{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'),null,{timeout:150000});
  await page.waitForFunction(()=>!NATIONS.nz.building&&game.track?.roam&&game.traffic?.population.length>100,
    null,{timeout:150000});
  // Let address registration and the actual traffic loop warm up on the
  // Lambton Quay anchor before choosing a safely-injectable city connector.
  await page.waitForFunction(()=>game.traffic?.population.some(c=>!c.path&&c.trip?.edges?.some(
    e=>e.road.id===25636395&&game.track.junctionBySample.get(e.from)?.length>=3)),null,{timeout:90000});
  injection=await page.evaluate(async()=>{
    const flow=game.traffic,track=game.track,player=game.car.position;
    if(!flow||flow.role!=='solo'||track.nation!=='nz')throw Error('expected the single-player Wellington traffic flow');
    const ranked=flow.population.filter(c=>!c.path&&c.trip?.edges?.length&&!c.busLine)
      .map(c=>({c,d:Math.hypot(c.x-player.x,c.z-player.z)}))
      .filter(row=>row.d>=90).sort((a,b)=>a.d-b.d);
    let chosen=null;
    for(const {c,d} of ranked){
      const end=Math.min(c.trip.edges.length,c.trip.edges.length);
      for(let at=c.index;at<end;at++){
        const edge=c.trip.edges[at],group=track.junctionBySample.get(edge.from);
        if(edge.road.id!==25636395||!group||group.length<3)continue;
        chosen={car:c,distance:d,index:at,edge,groupSize:group.length};break;
      }
      if(chosen)break;
    }
    if(!chosen)throw Error('no nearby multi-arm junction exists in a coarse trip');
    game.race.pause();
    const oldReports=track.reports;
    const reports={segments:new Map(oldReports?.segments||[])};
    window.__w22OriginalReports=oldReports;
    window.__w22InjectedReports=reports;
    track.reports=reports;
    const {car,index,edge}=chosen;
    const saved={index:car.index,offset:car.offset,mileage:car.mileage,x:car.x,y:car.y,z:car.z,
      yaw:car.yaw,speed:car.speed,updated:car.updated,trip:car.trip};
    const closedKey=Math.min(edge.from,edge.to);
    const originalRoute=car.trip.edges.map(e=>[e.from,e.to,e.road.id]);
    const bus=flow.population.find(c=>c.busLine&&c.serviceId);
    const busBefore=bus?{id:bus.id,tripId:bus.tripId,serviceId:bus.serviceId,line:bus.busLine,
      nextStop:bus.nextStop,atStop:!!bus.atStop,stopCount:bus.serviceStops?.length??0}:null;
    // Advance a non-bus NPC to the selected real, directed connector and put
    // it at its stop line. The graph, trip, traffic loop, and reroute search
    // remain the production implementation.
    car.index=index;car.offset=0;car.mileage=edge.meter??car.mileage;
    const p=track.samples[edge.from].p;
    car.x=p.x;car.y=p.y;car.z=p.z;car.yaw=Math.atan2(edge.fx,edge.fz);car.speed=0;
    car.updated=flow.elapsed;
    reports.segments.set(closedKey,{closed:true,factor:0});
    window.stepIncident=()=>{
      if(game.traffic!==flow)throw Error('map changed');
      flow.tick(1/60,game.race.signalTime+flow.elapsed,game.car,'busy',null,{hour:12});
    };
    return {carId:car.id,tripId:car.tripId,distance:chosen.distance,targetIndex:index,
      junctionArms:chosen.groupSize,closedKey,closedWay:edge.road.id,closedRoad:edge.road.label,
      from:edge.from,to:edge.to,originalRoute,oldReports,saved,busBefore};
  });

  await page.evaluate(()=>{
    const flow=game.traffic,queue=flow.reestimate,enqueue=queue.enqueue.bind(queue);
    queue.enqueue=(id,job,now)=>enqueue(id,budget=>{
      const result=job(budget);
      if(result?.pending)return result;
      window.__w22LastRouteResult=result?{reason:result.reason||null,
        edges:result.route?.map(e=>[e.from,e.to,e.road.id])||null}:null;
      return result;
    },now);
  });
  report.injection={carId:injection.carId,tripId:injection.tripId,distance:Math.round(injection.distance),
    junctionArms:injection.junctionArms,closedWay:injection.closedWay,closedRoad:injection.closedRoad,
    closedKey:injection.closedKey,from:injection.from,to:injection.to};
  const result=await page.waitForFunction(({tripId,closedKey,from,to})=>{
    const flow=game.traffic;
    // The live feed may refresh the report container while this controlled
    // incident is running. Reassert the injected closure so the vehicle is
    // always evaluated against the same production reroute path.
    game.track.reports??={segments:new Map()};
    game.track.reports.segments??=new Map();
    game.track.reports.segments.set(closedKey,{closed:true,factor:0});
    window.stepIncident();
    const c=flow?.population.find(row=>row.tripId===tripId);
    if(!c?.trip?.edges)return false;
    const stillClosed=c.trip.edges.some(e=>Math.min(e.from,e.to)===closedKey);
    const changed=c.trip.edges.length>0&&!(c.index===0&&c.trip.edges[0].from===from&&c.trip.edges[0].to===to&&c.offset===0);
    return !stillClosed&&changed?{id:c.id,index:c.index,offset:c.offset,x:c.x,y:c.y,z:c.z,
      speed:c.speed,edges:c.trip.edges.map(e=>[e.from,e.to,e.road.id]),destination:c.destination,
      queue:flow.reestimate.size,elapsed:flow.elapsed}:false;
  },{tripId:injection.tripId,closedKey:injection.closedKey,from:injection.from,to:injection.to},{timeout:45000}).then(h=>h.jsonValue());
  report.detour={...result,usesClosedConnector:result.edges.some(e=>Math.min(e[0],e[1])===injection.closedKey),
    routeChanged:JSON.stringify(result.edges)!==JSON.stringify(injection.originalRoute)};
  assert.equal(report.detour.usesClosedConnector,false,'detour must exclude the closed directed connector');
  assert.ok(report.detour.routeChanged,'re-estimation must replace the original route');
  assert.ok(report.detour.edges.length>0,'replacement route must retain a destination');

  // Keep the bus on the same service while the injected NPC drives for five
  // more seconds, then remove the temporary closure from the live page.
  await page.evaluate(()=>{for(let i=0;i<300;i++)window.stepIncident()});
  const after=await page.evaluate(({id,serviceId,tripId,closedKey})=>{
    const flow=game.traffic,bus=flow.population.find(c=>c.id===id);
    const c=flow.population.find(row=>row.tripId===tripId);
    const uniqueIds=new Set(flow.population.map(row=>row.id));
    const data={bus:bus?{id:bus.id,tripId:bus.tripId,serviceId:bus.serviceId,line:bus.busLine,
      nextStop:bus.nextStop,atStop:!!bus.atStop,haltUntil:bus.haltUntil??null,
      stopCount:bus.serviceStops?.length??0}:null,
      reestimated:c?{index:c.index,offset:c.offset,speed:c.speed,
        usesClosedConnector:c.trip?.edges?.some(e=>Math.min(e.from,e.to)===closedKey)}:null,
      queue:flow.reestimate.size,uniquePopulationIds:uniqueIds.size,population:flow.population.length};
    const current=game.track.reports;
    current?.segments?.delete(closedKey);
    if(current===window.__w22InjectedReports||current==null)
      game.track.reports=window.__w22OriginalReports;
    return data;
  },{id:injection.busBefore?.id,serviceId:injection.busBefore?.serviceId,tripId:injection.tripId,closedKey:injection.closedKey});
  report.after=after;
  if(injection.busBefore){
    assert.ok(after.bus,'the same bus remains in the population after incident recovery');
    assert.equal(after.bus.serviceId,injection.busBefore.serviceId);
    assert.equal(after.bus.tripId,injection.busBefore.tripId);
    assert.equal(after.bus.stopCount,injection.busBefore.stopCount);
  }
  assert.ok(after.reestimated,'re-estimated NPC remains registered after five seconds');
  assert.equal(after.reestimated.usesClosedConnector,false);
  assert.equal(after.uniquePopulationIds,after.population,'population contains no duplicate IDs');
  assert.equal(after.queue,0,'completed re-estimation leaves no pending job');
  report.status='passed';
}catch(error){
  report.status='failed';report.failure=String(error.stack||error);
  if(injection)report.diagnostic=await page.evaluate(({tripId,closedKey})=>{
    const flow=game.traffic,c=flow?.population.find(row=>row.tripId===tripId);
    return {elapsed:flow?.elapsed,queue:flow?.reestimate?.size,population:flow?.population?.length,
      car:c?{id:c.id,index:c.index,offset:c.offset,speed:c.speed,
        current:c.trip?.edges?.[c.index]&&[c.trip.edges[c.index].from,c.trip.edges[c.index].to],
        closed:c.trip?.edges?.some(e=>Math.min(e.from,e.to)===closedKey)}:null,
      segment:game.track?.reports?.segments?.get(closedKey),reportsPresent:!!game.track?.reports,
      lastRouteResult:window.__w22LastRouteResult};
  },{tripId:injection.tripId,closedKey:injection.closedKey}).catch(e=>({error:String(e)}));
  await page.evaluate(closedKey=>{
    const current=game.track?.reports;
    current?.segments?.delete(closedKey);
    if(current===window.__w22InjectedReports||current==null)
      game.track.reports=window.__w22OriginalReports||null;
  },injection?.closedKey).catch(()=>{});
}finally{
  report.completedAt=new Date().toISOString();
  writeFileSync(join(out,'traffic-reestimate.json'),JSON.stringify(report,null,2));
  await browser.close();
}
console.log(JSON.stringify({status:report.status,out:join(out,'traffic-reestimate.json'),
  injection:report.injection,detour:report.detour&&{routeChanged:report.detour.routeChanged,
    usesClosedConnector:report.detour.usesClosedConnector,elapsed:report.detour.elapsed,queue:report.detour.queue},
  after:report.after,failure:report.failure?.split('\n')[0]},null,2));
if(report.status!=='passed')process.exitCode=1;
