import {launchRoadBrowser,openRoadPage,point} from './fixtures/road-page.mjs';
import {report} from './fixtures/room-pages.mjs';
import assert from 'node:assert/strict';

const browser=await launchRoadBrowser();
const duration=1200,seed=172;
try{
  const page=await openRoadPage(browser,'A');
  page.on('console',m=>{if(m.text().startsWith('weekday'))console.log(m.text())});
  await page.evaluate(async anchors=>{
    game.race.pause();
    game.post.render=()=>{};
    const windows=NATIONS.nz.createRoadWindows();
    await windows.update(anchors);
    window.weekday={windows,players:anchors.map(p=>({seat:p.seat,position:p,yaw:Math.PI,speed:0}))};
  },['A','G'].map((id,i)=>({...point(id).observedRuntimeRoad.position,seat:i+1})));
  for(const hour of [8,13,23]){
    const result=await page.evaluate(async({hour,duration,seed})=>{
      const {windows,players}=weekday;
      const flow=roomTraffic({role:'host',round:5,seed,windows});
      await flow.addressesLoaded;
      const seen=new Map(),repeats=new Set(),samples=[];
      let peak=0;
      for(let second=0;second<duration;second++){
        for(let i=0;i<60;i++){
          const time=second+i/60;
          flow.tickPlayers(1/60,time,players,'auto',{serviceHour:hour+time/3600,hour,wet:0,rain:0});
          if(flow.cars.length>64||flow.profiles.active!==flow.population.length)throw Error('profile count');
        }
        const active=new Set();
        for(const c of flow.population){
          if(active.has(c.profileId))throw Error('duplicate vehicle');
          active.add(c.profileId);
          const identity=[c.type,c.style,c.plate,c.preference].join('/');
          const prev=seen.get(c.profileId);
          if(prev&&prev.identity!==identity)throw Error('identity drift');
          if(prev&&prev.trip!==c.tripId)repeats.add(c.profileId);
          seen.set(c.profileId,{trip:c.tripId,identity});
        }
        peak=Math.max(peak,active.size);
        if(second%60===59){
          samples.push({second:second+1,population:flow.population.length,detail:flow.cars.length,profiles:flow.profiles.size});
          console.log('weekday',hour,second+1,flow.population.length,flow.cars.length,repeats.size);
        }
      }
      const data={hour,duration,seed,steps:duration*60,samples,peak,reused:repeats.size,stats:flow.demand.snapshot()};
      flow.dispose();
      return data;
    },{hour,duration,seed});
    report('weekday-'+hour,result);
    for(const key of ['urban','suburban','rural']){
      const zone=result.stats[key];
      assert.ok(zone.sent>0,key+' trips');
      assert.equal(zone.requests,zone.sent+Object.values(zone.rejected).reduce((a,b)=>a+b,0));
      assert.equal(zone.sent,Object.values(zone.types).reduce((a,b)=>a+b,0));
    }
    assert.ok(result.reused>0);
  }
}finally{await browser.close()}
