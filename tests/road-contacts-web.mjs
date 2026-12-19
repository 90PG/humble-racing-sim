import {launchRoadBrowser,openRoadPage} from './fixtures/road-page.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const output=process.env.OUT||'/tmp/road-contacts';
mkdirSync(output,{recursive:true});
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'A',{car:'taycan'});
  const report=await page.evaluate(()=>{
    game.race.pause();
    const car=game.car,i=car.trackIndex;
    const yaw=car.yaw,origin=car.position.clone();
    const trial=mode=>{
      car.reset(i,{point:origin.clone(),yaw});
      const fx=Math.sin(yaw),fz=Math.cos(yaw);
      car.speed=12;
      car.rb=null;
      ensureRb(car);
      const flow=game.traffic=RallyRuntime.createTraffic({track:game.track,lanePath:roamLanePath,
        ready:()=>true,random:()=>.3});
      const c={id:7,type:'sedan05',style:1,x:origin.x+4.1*fx,y:origin.y,z:origin.z+4.1*fz,yaw,
        speed:0,fx,fz,halfLength:2.31,halfWidth:.9,edge:{from:i}};
      flow.cars.push(c,{...c,id:8,y:c.y+7});
      const camera=game.camera.clone();
      camera.position.set(origin.x,origin.y+2,origin.z);
      const sign=mode==='front'?1:-1;
      camera.lookAt(origin.x+sign*fx*10,origin.y+1,origin.z+sign*fz*10);
      flow.view=trafficView();
      flow.selectVisible(mode==='hidden'?()=>false:flow.view.visibility(camera));
      const visible=flow.rendered.map(c=>c.id);
      Object.assign(game.input.state,{throttle:0,brake:0,steer:0});
      let peak=0;
      for(let j=0;j<12;j++){
        updateCar(1/60);peak=Math.max(peak,car.impactSpeed);
        if(j>2)flow.selectVisible(()=>false);
      }
      const result={visible,peak,player:[...car.rb.v],npc:c.body&&[...c.body.rb.v],
        bodies:flow.cars.filter(c=>c.body).map(c=>c.id)};
      clearTraffic();
      return result;
    };
    return ['front','back','hidden'].map(trial);
  });
  writeFileSync(output+'/impact.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  assert.ok(report[0].visible.includes(7)&&!report[1].visible.includes(7));
  for(const row of report){
    assert.ok(row.peak>1);
    assert.deepEqual(row.bodies,[7]);
    for(const key of ['player','npc'])for(const [i,v] of row[key].entries())
      assert.ok(Math.abs(v-report[0][key][i])<.0001);
  }
}finally{await browser.close()}
