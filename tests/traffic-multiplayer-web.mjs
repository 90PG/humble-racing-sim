import {launchRoadBrowser,openRoadPage,point} from './fixtures/road-page.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const output=process.env.OUT||'/tmp/traffic-multiplayer';
mkdirSync(output,{recursive:true});
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'A');
  const report=await page.evaluate(async positions=>{
    game.race.pause();
    const windows=NATIONS.nz.createRoadWindows();
    const players=positions.map((position,i)=>({seat:i+1,position,speed:0,yaw:Math.PI}));
    await windows.update(players.map(({seat,position})=>({seat,...position})));
    const flow=roomTraffic({role:'host',round:6,seed:172,windows});
    await flow.addressesLoaded;
    const signals=windows.values().map(t=>t.signalStops?.size||0);
    const stops=positions.map(()=>new Set()),peak=positions.map(()=>0),frames=[],times=[];
    for(let i=0;i<1200;i++){
      const start=performance.now();
      flow.tickPlayers(.05,i*.05,i%2?players:players.toReversed(),'busy',{hour:8});
      times.push(performance.now()-start);
      if(new Set(flow.cars.map(c=>c.id)).size!==flow.cars.length||flow.cars.length>64)throw Error('identity/capacity');
      const counts=positions.map((p,j)=>{
        const cars=flow.cars.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<400);
        for(const c of cars)if(c.reason==='signal')stops[j].add(c.id);
        peak[j]=Math.max(peak[j],cars.length);
        return cars.length;
      });
      if(i%100===0||i===1199)frames.push({i,counts,population:flow.population.length});
    }
    const p95=times.sort((a,b)=>a-b)[Math.floor(.95*times.length)];
    const result={frames,peak,signals,stops:stops.map(s=>s.size),p95,elapsed:flow.elapsed};
    flow.dispose();windows.clear();
    return result;
  },['A','D','G','H'].map(id=>point(id).observedRuntimeRoad.position));
  writeFileSync(output+'/drivers.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  assert.ok(report.peak.every(n=>n>0));
  assert.ok(report.signals[0]>0&&report.signals[1]>0);
  assert.ok(report.stops[0]>0);
  assert.ok(Math.abs(report.elapsed-60)<1e-7);
}finally{await browser.close()}
