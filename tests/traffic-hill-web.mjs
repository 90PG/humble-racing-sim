import {launchRoadBrowser,openRoadPage} from './fixtures/road-page.mjs';
import {report} from './fixtures/room-pages.mjs';
import assert from 'node:assert/strict';
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'B',{traffic:'busy',farTraffic:'1'});
  await page.waitForFunction(()=>game.traffic?.population.length>3200,null,{timeout:90000});
  const evidence=await page.evaluate(()=>{
    const f=game.traffic,p=game.car.position,camera=game.camera.clone();
    game.race.pause();
    const target=f.cars.find(c=>Math.hypot(c.x-p.x,c.z-p.z)>100&&c.y<p.y);
    if(!target)throw Error('No downhill detailed vehicle');
    const frames=[],bearing=Math.atan2(p.x-target.x,p.z-target.z);
    const sample=(distance,turn=false)=>{
      const x=target.x+Math.sin(bearing)*distance,z=target.z+Math.cos(bearing)*distance;
      camera.position.set(x,p.y+3,z);
      camera.lookAt(target.x,target.y,target.z);
      if(turn)camera.rotateY(Math.PI);
      f.selectVisible(f.view.visibility(camera),{x,z},true);
      f.view.render(f.rendered,{x,z},game.race.signalTime,0);
      const ids=f.rendered.map(c=>c.tripId);
      return {distance,lod:f.rendered.find(c=>c.tripId===target.tripId)?.lod,count:ids.length,unique:new Set(ids).size};
    };
    for(const d of [650,450,380,150,380,450,650])frames.push(sample(d));
    return {height:p.y,trip:target.tripId,hill:sample(Math.hypot(p.x-target.x,p.z-target.z)),
      frames,behind:!!sample(650,true).lod};
  });
  report('hill',evidence);
  console.log(evidence);
  assert.ok(evidence.height>100);
  assert.equal(evidence.frames[0].lod,'far');
  assert.equal(evidence.frames.at(-1).lod,'far');
  assert.equal(evidence.frames[3].lod,'near');
  assert.ok(evidence.frames.every(f=>f.count===f.unique));
  assert.equal(evidence.behind,false);
}finally{await browser.close()}
