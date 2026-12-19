import {launchRoadBrowser,openRoadPage,point} from './fixtures/road-page.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const output=process.env.OUT||'/tmp/traffic-trips';
mkdirSync(output,{recursive:true});
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'A');
  const report=await page.evaluate(async ([A,G])=>{
    game.race.pause();
    const windows=NATIONS.nz.createRoadWindows();
    const p={...A,seat:1},q={...G,seat:2};
    await windows.update([p,q]);
    const flow=roomTraffic({role:'host',round:4,seed:81,windows});
    await flow.addressesLoaded;
    const player={position:{...A,y:2},yaw:Math.PI,speed:0};
    let time=0;
    const run=n=>{for(let k=0;k<n;k++){
      flow.tick(.05,time,player,'normal',null,{hour:8});
      time+=.05;
    }};
    run(210);
    const cars=flow.cars.length,total=flow.population.length;
    const sample=flow.cars.filter(c=>c.trip.length-c.mileage>150).slice(0,6);
    const traces=[],rows=()=>sample.map(c=>({id:c.id,trip:c.tripId,way:c.journey.spans[0].way,
      x:c.x,z:c.z,m:c.mileage,loaded:!!c.trip,active:flow.population.includes(c)}));
    traces.push(rows());
    for(let i=0;i<3;i++){
      await windows.update([q]);
      flow.bindWindows();
      player.position={...G,y:77};
      run(25);
      traces.push(rows());
      await windows.update([p,q]);
      flow.bindWindows();
      player.position={...A,y:2};
      run(20);
      traces.push(rows());
    }
    const replica=roomTraffic({role:'replica',round:4});
    replica.apply(4,flow.cars);
    game.traffic=replica;
    updateTraffic(.05);
    const retained=replica.cars.length;
    game.traffic=null;
    flow.dispose();windows.clear();
    return {total,cars,traces,retained,after:flow.cars.length,mode:settings.traffic,capacity:flow.tripCapacity()};
  },[point('A').position,point('G').position]);
  writeFileSync(output+'/trips.json',JSON.stringify(report,null,2));
  console.log(report.total,report.cars,report.retained,report.capacity);
  assert.equal(report.mode,'off');
  assert.ok(report.cars>0&&report.retained>0&&report.traces[0].length>0);
  assert.equal(report.retained,report.after);
  for(const [index,rows] of report.traces.entries())for(const [i,row] of rows.entries()){
    assert.equal(row.trip,report.traces[0][i].trip);
    assert.ok(row.active);
    assert.equal(row.loaded,index%2===0);
    if(index)assert.ok(row.m>=report.traces[index-1][i].m);
  }
}finally{await browser.close()}
