import {launchRoadBrowser,openRoadPage} from './fixtures/road-page.mjs';
import {report} from './fixtures/room-pages.mjs';
import assert from 'node:assert/strict';

const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'E');
  const samples=await page.evaluate(async()=>{
    game.race.pause();
    game.post.render=()=>{};
    const w=NATIONS.nz.createRoadWindows();
    await w.update([{seat:2,x:171180,z:-37520}]);
    const tr=w.get(2);
    const stations=[];
    // A neutral park height forces the full terrain path for comparison.
    // Probe the deck, the ground under it and the verges on both sides.
    const park=tr.park;
    const full={height:(x,z,h,ref)=>park?park.height(x,z,h,ref):h};
    function check(x,z,i,ref){
      const actual=tr.contactHeight(x,z,i,ref);
      tr.park=full;
      try{
        const expected=tr.contactHeight(x,z,i,ref);
        if(!Number.isFinite(actual)||actual!==expected)throw Error(JSON.stringify({x,z,i,ref,expected,actual}));
      }finally{tr.park=park}
      return actual;
    }
    for(const id of [1013913321,1013913319]){
      const road=tr.roads.find(r=>r.id===id);
      if(road?.structure!==1)throw Error('missing Kenepuru Link bridge '+id);
      for(let i=road._start+1;i<road._end-1;i++){
        const s=tr.samples[i],t=tr.samples[i+1];
        const side=roamLaneOffset(s,road);
        for(const dx of [-.72,0,.72]){
          const a=s.p.clone().addScaledVector(s.r,side+dx),b=t.p.clone().addScaledVector(t.r,side+dx);
          const {x,y,z}=a.lerp(b,.5);
          const ref=y-.14;
          const actual=check(x,z,i,ref);
          const p=tr.physicsTerrain,ground=cityGroundHeight(x,z,null,tr,p);
          const below=ground<y-3?check(x,z,i,ground):null;
          if(!dx)for(const d of [-10,-5,5,10])check(x+s.r.x*d,z+s.r.z*d,i,ref);
          stations.push({id,i,x,y,z,dx,actual,ground,dem:p.terrain(x,z),error:actual-y,deck:s.deck,below});
        }
      }
    }
    w.clear();
    return stations;
  });
  report('deck',samples);
  const sorted=samples.sort((a,b)=>Math.abs(b.error)-Math.abs(a.error));
  const bad=sorted.filter(s=>Math.abs(s.error)>.15);
  console.log('tested',samples.length,'outliers',bad.length,JSON.stringify(sorted.slice(0,3)));
  assert.ok(samples.length>90);
  assert.equal(bad.length,0);
  const lower=samples.filter(r=>r.below!=null);
  assert.ok(lower.length>0);
  assert.ok(lower.every(r=>r.below<r.y-2),'a driver below the deck stays below it');
}finally{await browser.close()}
