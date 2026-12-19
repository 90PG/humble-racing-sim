// Reproduce a stopped queue on the same road graph. PRESSURE_INPUT can
// supply the host's exact final coordinates from a cluster or weak run.
import {readFileSync} from 'node:fs';
import {launchRoadBrowser,openRoadPage,point} from './fixtures/road-page.mjs';
import {observeQueues} from './fixtures/queue-monitor.mjs';
import {report} from './fixtures/room-pages.mjs';
import assert from 'node:assert/strict';

const input=process.env.PRESSURE_INPUT&&JSON.parse(readFileSync(process.env.PRESSURE_INPUT,'utf8'));
const recorded=input?.final?.[0]?.cars?.map(([, ,x,z])=>[x,z]);
if(input){
  assert.ok(['cluster','weak'].includes(input.group)&&[2,4].includes(recorded?.length));
  assert.ok(recorded.every(([x,z])=>Number.isFinite(x)&&Number.isFinite(z)));
}
const seconds=Number(process.env.SECONDS_RUN||1200);
const seed=Number(process.env.SEED||input?.input.seed||1296732051);
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'A');
  page.on('console',m=>{if(m.text().startsWith('queue'))console.log(m.text())});
  await page.evaluate(observeQueues);
  await page.exposeFunction('saveQueues',data=>report('pending-queues',data));
  const result=await page.evaluate(async({seed,seconds,anchor,weak,traffic,recorded})=>{
    game.race.pause();
    game.post.render=()=>{};
    const windows=NATIONS.nz.createRoadWindows();
    const positions=recorded||(weak?[[165273.04,-22538.58],[165273.88,-22547.07],[165272.98,-22529.64],[165273.28,-22522.79]]:
      [[165273.36,-22551.33],[165274.70,-22555.65],[165272.22,-22546.83],[165272.01,-22542.32]]);
    const players=positions.map(([x,z],i)=>({seat:i+1,spec:CAR_SPECS.c6z06,
      position:{x,y:anchor.y,z},yaw:Math.PI,speed:0}));
    await windows.update(players.map(p=>({seat:p.seat,x:anchor.x,z:anchor.z})));
    const flow=roomTraffic({role:'host',round:1,seed,windows});
    await flow.addressesLoaded;
    const records=[],progress=[],recent=[];
    let peak=0,stuck=0,stop,unobserved,entries;
    function inspect(c){
      const road=e=>({id:e.road.id,label:e.road.label,dir:e.dir,lane:e.lane,rank:e.road.rank});
      const {id,type,reason,leaderId,x,y,z,at,fx,fz,halfLength,halfWidth,rearLength,trailer,
        gap,controlGap,still,waited,speed,clearPast,clearUntil,previousYield,crossPast}=c;
      return {id,type,reason,leaderId,x,y,z,at,fx,fz,halfLength,halfWidth,rearLength,trailer,
        gap,controlGap,still,waited,speed,clearPast,clearUntil,previousYield,crossPast,
        road:road(c.edge),length:c.path.length,changes:c.path.changes.filter(m=>m.end>=at-8&&m.start<at+35),
        nodes:c.path.nodes.filter(n=>n.at>at-30&&n.at<at+50).map(n=>({
          id:n.id,at:n.at,width:n.width,fx:n.fx,fz:n.fz,turn:n.turn,offset:n.offset,skew:n.skew,setback:n.setback,point:[n.point.x,n.point.z],
          entering:n.entering,circulating:n.circulating,road:road(n.edge)})),
        points:c.path.points.filter(p=>p.at>at-15&&p.at<at+48).map(p=>[p.x,p.y,p.z,p.at,p.edge.road.id,p.edge.from,p.edge.to])};
    }
    for(let i=1;i<=seconds*60;i++){
      const time=i/60;
      flow.tickPlayers(1/60,time,players,traffic,{hour:8,serviceHour:8+time/3600,wet:0,rain:0});
      entries=window.observeEntries(i,flow.cars,RallyRuntime.footprintContact);
      if(i%60)continue;
      const measured=window.observeQueue(i,flow.cars);
      stuck=measured.peak.seconds;stop=measured.longest;unobserved=measured.unobserved;
      recent.push([time,flow.cars.map(c=>[c.id,c.at,c.speed,c.reason,c.leaderId,c.gap,c.controlGap,c.still])]);
      if(recent.length>24)recent.shift();
      for(const {key,age,ids:members} of measured.samples){
        const cycle=flow.cars.filter(c=>members.includes(c.id));
        const near=flow.cars.filter(b=>cycle.some(d=>Math.hypot(d.x-b.x,d.z-b.z)<32));
        const ids=new Set(near.map(c=>c.id));
        const history=recent.map(([tick,rows])=>[tick,rows.filter(r=>ids.has(r[0]))]);
        records.push({time,age,key,cars:near.map(inspect),history});
        if(age===60)await window.saveQueues({seconds,seed,records,progress});
        console.log('queue',time,key,age,cycle.map(b=>b.edge.road.label+' '+b.type+' '+b.reason).join(', '));
      }
      peak=Math.max(peak,flow.cars.length);
      if(time%30===0){
        progress.push([time,flow.population.length,flow.cars.length,flow.cars.filter(c=>c.still>60).length,stuck]);
        console.log('queue progress',...progress.at(-1));
      }
    }
    flow.dispose();windows.clear();
    return {seed,seconds,traffic,positions,stuck,stop,peak,records,progress,unobserved,entries};
  },{seed,seconds,recorded,weak:process.env.GROUP==='weak',
    traffic:process.env.PRESSURE_TRAFFIC||input?.input.climate.traffic||'auto',
    anchor:point('A').observedRuntimeRoad.position});
  report('queues',result);
  assert.ok(result.peak>30);
  assert.ok(result.entries.checked>0&&result.entries.overlaps===0,JSON.stringify(result.entries));
  assert.ok(result.stuck<60,'A motionless cycle of NPCs must not persist for a minute');
}finally{await browser.close()}
