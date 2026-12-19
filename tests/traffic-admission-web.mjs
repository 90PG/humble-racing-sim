import {launchRoadBrowser,openRoadPage,point} from './fixtures/road-page.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';

const output=process.env.OUT||'/tmp/traffic-admission';
mkdirSync(output,{recursive:true});
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'B');
  const data=await page.evaluate(async position=>{
    game.race.pause();
    const windows=NATIONS.nz.createRoadWindows();
    await windows.update([{...position,seat:1}]);
    const flow=roomTraffic({role:'host',round:19,seed:360,windows});
    await flow.addressesLoaded;
    const rows=[],p=game.car.position;
    const drivers=[{seat:1,position:p,speed:0,yaw:0},{seat:2,position:{x:p.x+8,y:p.y,z:p.z},speed:0,yaw:Math.PI}];
    let nearest=Infinity,peak=0,incumbents=0,admissions=0;
    for(let k=0;k<1200;k++){
      if(k===600)drivers[1].position.x+=119;
      const earlier=new Set(flow.cars);
      flow.tick(.05,k*.05,drivers,'normal',null,{hour:8});
      let budget=0;
      for(const c of flow.cars){
        if(earlier.has(c)){incumbents++;continue}
        admissions++;
        for(const {position:q} of drivers)nearest=Math.min(nearest,Math.hypot(c.x-q.x,c.z-q.z));
        if(!c.busLine)budget++;
      }
      peak=Math.max(budget,peak);
      if(k%100===0||k===1199)rows.push({k,total:flow.population.length,detailed:flow.cars.length,moved:flow.movedSeats});
    }
    flow.dispose();windows.clear();
    return {nearest,peak,incumbents,admissions,rows};
  },point('B').position);
  console.log(JSON.stringify(data));
  writeFileSync(output+'/admission.json',JSON.stringify(data,null,2));
  assert.ok(data.nearest>=99&&data.peak<=2&&data.incumbents>0&&data.admissions>=5);
  assert.deepEqual(data.rows.find(r=>r.k===600).moved,[2]);
}finally{await browser.close()}
