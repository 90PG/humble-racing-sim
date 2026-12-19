import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {launchRoadBrowser,openRoadPage,point} from './fixtures/road-page.mjs';

const output=process.env.OUT||'/tmp/road-window';
mkdirSync(output,{recursive:true});
const browser=await launchRoadBrowser(),baseline={},reports=[];
const record=()=>writeFileSync(join(output,'surfaces.json'),JSON.stringify({baseline,reports},null,2));
try{
  // Take each ordinary single-player sample first. The room cannot compare
  // a new surface to itself, even if there is only one client.
  for(const local of ['G','A','G']){
    const page=await openRoadPage(browser,local);
    console.log('display',local);
    if(!baseline[local]){
      baseline[local]=await page.evaluate(({position,observedRuntimeRoad})=>{
        const track=game.track;
        const way=observedRuntimeRoad.way;
        const r=track.roads.find(r=>r.id===way);
        const stations=[];
        for(let i=r._start+1;i<r._end;i++){
          const s=track.samples[i];
          if(s.patch||track.junctionBySample.has(i))continue;
          stations.push({i,d:Math.hypot(s.p.x-position.x,s.p.z-position.z)});
        }
        const tires=[];
        for(const {i} of stations.sort((a,b)=>a.d-b.d).slice(0,5)){
          const s=track.samples[i];
          for(const side of [-1,1])for(const axle of [-1,1]){
            const off=roamLaneOffset(s,r)+side*.76;
            const x=s.p.x+off*s.r.x+axle*1.21*s.t.x,z=s.p.z+off*s.r.z+axle*1.21*s.t.z;
            const y=contactHeight(x,z,i,s.p.y);
            tires.push({x,z,y,ref:s.p.y,way,layer:r.structure,lanes:s.lanes??r.lanes,offset:roamLaneOffset(s,r),
              station:{x:s.p.x,z:s.p.z},side,axle});
          }
        }
        return tires;
      },point(local));
      record();
      console.log('solo',local,baseline[local].length);
      assert.equal(baseline[local].length,20);
      if(local==='G'){await page.close();continue}
    }
    const remote=local==='A'?'G':'A';
    const seats=[{seat:1,...point(local).position},{seat:2,...point(remote).position}];
    const report=await page.evaluate(async({local,remote,baseline,seats})=>{
      game.race.pause();
      const display=game.track,displayStream=stream,roads=ROAM_ROADS;
      const windows=window.physicsTest=NATIONS.nz.createRoadWindows();
      const start=performance.now();
      await windows.update(seats);
      const data={local,remote,loadMs:performance.now()-start,stats:windows.stats(),points:{}};
      for(const [seat,id] of [[1,local],[2,remote]]){
        const track=windows.get(seat);
        const tires=baseline[id].map(({x,z,y,way,station,ref,offset,layer,lanes})=>{
          const near=track.samplesNear(station.x,station.z,12).filter(i=>track.roads[track.roadOf[i]].id===way);
          const distance=i=>Math.hypot(track.positions[i*4]-station.x,track.positions[i*4+2]-station.z);
          const i=near.sort((a,b)=>distance(a)-distance(b))[0],s=track.samples[i];
          if(!s)throw Error(id+' missing way '+way);
          const road=track.roads[s.road],normal=track.contactNormal(x,z,i,ref);
          const n=track.nearest(station.x,station.z,i,ref);
          return {i,way:road.id,expected:y,actual:normal.h,dy:Math.abs(normal.h-y),ny:normal.ny,
            layer:road.structure===layer,lane:(s.lanes??road.lanes)===lanes&&Math.abs(roamLaneOffset(s,road)-offset)<.02,
            nearest:track.roads[n.sample.road].id===way,surface:track.surface(i,0)};
        });
        const p=seats[seat-1],walls=new Set();
        for(let u=-64;u<=64;u+=8)for(let v=-64;v<=64;v+=8)
          for(const o of track.obstacleGrid.near(p.x+u,p.z+v))if(o.label==='建筑外墙')walls.add(o);
        data.points[id]={tires,roads:track.roads.length,walls:walls.size,max:Math.max(...tires.map(t=>t.dy))};
      }
      data.displayUnchanged=game.track===display&&stream===displayStream&&ROAM_ROADS===roads&&
        !tileHeightAt(seats[1].x,seats[1].z)&&!display.obstacleGrid.get(Math.floor(seats[1].x/8)*65536+Math.floor(seats[1].z/8));
      return data;
    },{local,remote,baseline,seats});
    reports.push(report);record();
    console.log('dual',local,report.loadMs,report.displayUnchanged,
      Object.entries(report.points).map(([id,p])=>[id,p.roads,p.walls,p.max]));
    assert.equal(report.displayUnchanged,true);
    assert.equal(report.stats.count,2);
    for(const p of Object.values(report.points)){
      assert.ok(p.walls>0);
      assert.ok(p.tires.every(t=>t.dy<=.02&&t.layer&&t.lane&&t.nearest&&t.ny>.7&&t.surface));
    }
    report.cycles=[];
    if(local==='A')for(let i=0;i<Number(process.env.CYCLES||10);i++){
      const cycle=await page.evaluate(async seats=>{
        const w=window.physicsTest;
        await w.update([seats[0],{...seats[0],seat:2,x:seats[0].x+60}]);
        const merged=w.stats();
        await w.update(seats);
        return {merged,split:w.stats(),heap:performance.memory?.usedJSHeapSize};
      },seats);
      report.cycles.push(cycle);record();
      console.log('cycle',i+1,cycle.heap);
      assert.equal(cycle.merged.resident,1);
      assert.equal(cycle.split.resident,2);
    }
    report.end=await page.evaluate(()=>{window.physicsTest.clear();return window.physicsTest.stats()});
    assert.equal(report.end.resident,0);
    record();await page.close();
  }
}finally{await browser.close()}
