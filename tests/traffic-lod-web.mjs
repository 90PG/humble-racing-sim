// Live Wellington rendering check for the optional distant traffic models.
// LOD selection is exercised with the production traffic flow and renderer.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const site=process.env.SITE||'http://127.0.0.1:8137';
const out=process.env.OUT||'/tmp/wellington-w23-web';
assert.ok(['127.0.0.1','localhost'].includes(new URL(site).hostname),'SITE must be a loopback preview');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const page=await browser.newPage({viewport:{width:1100,height:760}});
const report={site,browser:browser.version(),startedAt:new Date().toISOString(),status:'running'};
try{
  const url=new URL(site);
  url.search=new URLSearchParams({stage:'nz-wellington',drive:'manual',autostart:'1',fast:'1',
    q:'low',imagery:'0',traffic:'busy',light:'day',weather:'dry'});
  report.url=String(url);
  await page.goto(String(url),{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'),null,
    {timeout:180000});
  await page.waitForFunction(()=>!NATIONS.nz.building&&game.track?.roam&&game.traffic?.population.length>150,
    null,{timeout:180000});
  await page.waitForFunction(()=>game.traffic?.cars.some(c=>!c.busLine&&c.tripId&&c.trip?.length-c.mileage>500),
    null,{timeout:180000});

  const setup=await page.evaluate(()=>{
    const flow=game.traffic,view=flow.view;
    const target=flow.cars.find(c=>!c.busLine&&c.tripId&&c.trip?.length-c.mileage>500);
    const bus=flow.population.find(c=>c.busLine&&c.serviceId);
    if(!target||!bus||!view)throw Error('live traffic, bus, or renderer is missing');
    const originalRender=view.render;
    const tripId=target.tripId,id=target.id;
    const at=(distance)=>({x:target.x-distance,z:target.z});
    const select=distance=>{
      flow.selectVisible(()=>true,at(distance));
      const same=flow.rendered.filter(c=>c.tripId===tripId);
      const row=same[0];
      view.render(flow.rendered,at(distance),game.race.signalTime,0,0);
      return {count:same.length,id:row?.id,lod:row?.lod,distance:row?.lodDistance,
        opacity:row?.lodOpacity,farBodies:view.meshes.find(m=>m.name==='Traffic far simplified body')?.count||0,
        detailedBody:view.meshes.find(m=>m.name==='Traffic '+target.type+' paint')?.count||0};
    };
    const result={
      target:{id,tripId,type:target.type,remaining:target.trip.length-target.mileage,
        pose:{x:target.x,y:target.y,z:target.z}},
      bus:{id:bus.id,tripId:bus.tripId,serviceId:bus.serviceId,mileage:bus.mileage,
        nextStop:bus.nextStop,stopCount:bus.serviceStops?.length||0},
      phases:[select(520),select(370),select(280),select(440),select(760),select(1120)],
      duplicateCheck:(()=>{
        const duplicate={...target,id:target.id+1000000,x:target.x+40,z:target.z};
        flow.cars.push(duplicate);
        flow.selectVisible(()=>true,{x:target.x,z:target.z});
        const rows=flow.rendered.filter(c=>c.tripId===tripId);
        flow.cars.splice(flow.cars.indexOf(duplicate),1);
        return {count:rows.length,id:rows[0]?.id};
      })()
    };
    view.render=originalRender;
    return result;
  });
  report.setup=setup;
  assert.equal(setup.phases[0].lod,'far','the hilltop view should use simplified distant cars');
  assert.equal(setup.phases[1].lod,'near','approach should switch to detailed cars');
  assert.equal(setup.phases[3].lod,'far','turning away should return the journey to distant rendering');
  assert.ok(setup.phases[4].opacity<setup.phases[3].opacity,'distant models fade as the observer turns away');
  assert.equal(setup.phases[5].count,0,'fully faded journeys should not allocate a model');
  assert.equal(setup.duplicateCheck.count,1,'coarse and detailed rows for one trip render only once');
  assert.equal(setup.duplicateCheck.id,setup.target.id,'the nearer pose should win the duplicate-trip selection');

  const before=await page.evaluate(({id,tripId,busId})=>{
    const flow=game.traffic,target=flow.cars.find(c=>c.id===id&&c.tripId===tripId),
      bus=flow.population.find(c=>c.id===busId);
    return {population:flow.population.length,ids:new Set(flow.population.map(c=>c.id)).size,
      target:target&&{x:target.x,z:target.z,mileage:target.mileage},
      bus:bus&&{tripId:bus.tripId,serviceId:bus.serviceId,mileage:bus.mileage,
        stops:bus.serviceStops?.length||0,nextStop:bus.nextStop,atStop:!!bus.atStop},
      busEvents:game.worldReplayEvents?.filter(e=>e.type?.startsWith('bus-')).length??0};
  },{id:setup.target.id,tripId:setup.target.tripId,busId:setup.bus.id});
  const filterOn=await page.evaluate(()=>{
    const view=game.traffic.view,draw=view.render;
    window.__w23Restore=()=>{view.render=draw;delete window.__w23Restore};
    view.render=(rows,...args)=>draw(rows.filter(c=>c.lod!=='far'),...args);
    return true;
  });
  assert.equal(filterOn,true);
  await page.waitForTimeout(8000);
  await page.evaluate(()=>window.__w23Restore?.());
  const after=await page.evaluate(({id,tripId,busId})=>{
    const flow=game.traffic,target=flow.cars.find(c=>c.id===id&&c.tripId===tripId),
      bus=flow.population.find(c=>c.id===busId);
    return {population:flow.population.length,ids:new Set(flow.population.map(c=>c.id)).size,
      target:target&&{x:target.x,z:target.z,mileage:target.mileage},
      bus:bus&&{tripId:bus.tripId,serviceId:bus.serviceId,mileage:bus.mileage,
        stops:bus.serviceStops?.length||0,nextStop:bus.nextStop,atStop:!!bus.atStop}};
  },{id:setup.target.id,tripId:setup.target.tripId,busId:setup.bus.id});
  report.withFarRenderingDisabled={before,after};
  assert.equal(after.ids,after.population,'render filtering must not duplicate or remove simulation entities');
  assert.ok(after.bus,'the original scheduled bus remains active');
  assert.equal(after.bus.tripId,setup.bus.tripId);
  assert.equal(after.bus.serviceId,setup.bus.serviceId);
  assert.equal(after.bus.stops,setup.bus.stopCount);
  report.status='passed';
}catch(error){
  report.status='failed';report.failure=String(error.stack||error);
}finally{
  report.completedAt=new Date().toISOString();
  writeFileSync(join(out,'traffic-lod.json'),JSON.stringify(report,null,2));
  await browser.close();
}
console.log(JSON.stringify({status:report.status,out:join(out,'traffic-lod.json'),
  phases:report.setup?.phases,duplicateCheck:report.setup?.duplicateCheck,
  simulation:report.withFarRenderingDisabled,failure:report.failure?.split('\n')[0]},null,2));
if(report.status!=='passed')process.exitCode=1;
