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
    // Compare with the eager terrain path, including any park overlay.
    // Probe the deck, the ground under it and the verges on both sides.
    let queries=0,probes=0;
    const ground=cityGroundHeight;
    const counted=(...args)=>{queries++;return ground(...args)};
    function check(x,z,i,ref){
      probes++;
      let actual;
      cityGroundHeight=counted;
      try{actual=tr.contactHeight(x,z,i,ref)}finally{cityGroundHeight=ground}
      const base=physicsGroundHeight(x,z,i,ref,tr);
      const expected=layeredRoadHeight(x,z,i,ref,tr,base,false);
      if(!Number.isFinite(actual)||actual!==expected)throw Error(JSON.stringify({x,z,i,ref,expected,actual}));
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
          const p=tr.physicsTerrain,terrain=ground(x,z,null,tr,p);
          const below=terrain<y-3?check(x,z,i,terrain):null;
          if(!dx)for(const d of [-10,-5,5,10])check(x+s.r.x*d,z+s.r.z*d,i,ref);
          stations.push({id,i,x,y,z,dx,actual,ground:terrain,dem:p.terrain(x,z),error:actual-y,deck:s.deck,below});
        }
      }
    }
    w.clear();
    return {stations,queries,probes};
  });
  const {stations,queries,probes}=samples;
  report('deck',stations);
  report('terrain-queries',{queries,probes});
  console.log('terrain queries',queries,'of',probes);
  assert.ok(queries>0&&queries<=probes-stations.length);
  const sorted=stations.sort((a,b)=>Math.abs(b.error)-Math.abs(a.error));
  const bad=sorted.filter(s=>Math.abs(s.error)>.15);
  console.log('tested',stations.length,'outliers',bad.length,JSON.stringify(sorted.slice(0,3)));
  assert.ok(stations.length>90);
  assert.equal(bad.length,0);
  const lower=stations.filter(r=>r.below!=null);
  assert.ok(lower.length>0);
  assert.ok(lower.every(r=>r.below<r.y-2),'a driver below the deck stays below it');
}finally{await browser.close()}
