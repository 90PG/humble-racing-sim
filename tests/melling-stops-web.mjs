// 长停车归因台：Melling Link 固定步长回放，与 nz-traffic-web.py 的 SOAK 同口径
// （300 秒正常行驶 + 90 秒玩家停在路外净空点观察）。这里把回放做成可重复的：
// 地址包全部就绪后才开始读地址流，随机种子显式给出。
// 每辆车第一次停满 VERBOSE 秒（默认 55）时记下：前车与它的状态、受阻时长、此刻绕行
// 被拒的原因、40 m 内邻道占用。用来逐例解释超过 60 秒的停留（进度文档下一步第 1 项）。
//
// 用法：BASE=<发布包目录> OUT=<输出目录> [SEEDS=193,1,23,71] [SECONDS=300] [EXTRA=90] node tests/melling-stops-web.mjs
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {roomPages,report} from './fixtures/room-pages.mjs';

const seeds=(process.env.SEEDS||'193,1,23,71').split(',').map(Number);
const seconds=Number(process.env.SECONDS||300),extra=Number(process.env.EXTRA||90),verbose=Number(process.env.VERBOSE||55);
const out=process.env.OUT||'/tmp/melling-stops';
mkdirSync(out,{recursive:true});

const replay=({seed,seconds,extra,verbose})=>{
  const {track,car}=game;
  const loaded=[];
  return Promise.all(NATIONS.nz.resident.map(id=>NATIONS.nz.loadAddrPack(id).then(p=>loaded.push(!!p))))
    .then(async()=>{
  // 地址包到齐后再建流：包的到达顺序不再决定哪条街先登记。
  for(let i=0;i<5;i++)await new Promise(done=>setTimeout(done,0));
  const flow=RallyRuntime.createTraffic({track,lanePath:roamLanePath,nearby:citySamplesNear,
    addresses:trafficAddresses(NATIONS.nz),random:mulberry32(seed),ready:(x,z)=>tileHeightAt(x,z)!=null,
    massOf:type=>SPEC_BASE[type].mass});
  const used=new Set(),collided=new Set(),stops={},long=[],seen=new Set(),prev=new Map(),red=new Set(),restarts=new Set();
  let samples=0,over=0,expectedOver=0,reverse=0,redCrossings=0,longest=0,mostDelayed=null,playerContacts=0,moved=0;
  // 与 SOAK 相同：路外净空点，不挡任何路口的出口。
  const parked={...car,position:car.position.clone()};
  let clearance=0;
  for(const radius of [22,34,46,58])for(let i=0;i<24;i++){
    const x=car.position.x+radius*Math.cos(i*Math.PI/12),z=car.position.z+radius*Math.sin(i*Math.PI/12);
    const dist=cityNearest(x,z,-1,car.position.y).distance;
    if(dist>clearance){clearance=dist;parked.position.set(x,car.position.y,z)}
  }
  const fixed={x:parked.position.x,y:parked.position.y,z:parked.position.z,fx:Math.sin(parked.yaw),fz:Math.cos(parked.yaw),
    halfLength:car.spec.bodyLength/2,halfWidth:car.spec.tw/2+.15};
  const proxy=row=>({id:-1,x:row.position.x,y:row.position.y,z:row.position.z,fx:Math.sin(row.yaw),fz:Math.cos(row.yaw),
    speed:row.speed,halfLength:fixed.halfLength,halfWidth:fixed.halfWidth});
  function attribute(c,list,step,phase,row){
    if(seen.has(c.id))return;
    seen.add(c.id);
    const leader=list.find(b=>b!==c&&(b.id??-1)===c.leaderId)||((c.leaderId??-2)===-1?proxy(row):null);
    const others=[...list,proxy(row)];
    long.push({id:c.id,trip:c.tripId,type:c.type,road:c.edge.road.label,lane:c.edge.lane,lanes:c.edge.road.lanes,
      reason:c.reason,still:+c.still.toFixed(2),blocked:+(c.blockedFor||0).toFixed(2),step,phase,
      distPlayer:+Math.hypot(c.x-fixed.x,c.z-fixed.z).toFixed(0),
      x:+c.x.toFixed(1),z:+c.z.toFixed(1),at:+c.at.toFixed(1),
      leader:leader&&{id:leader.id,reason:leader.reason??null,speed:+(leader.speed||0).toFixed(2),still:leader.still!=null?+leader.still.toFixed(1):null,
        overtake:!!leader.overtake,bus:!!leader.busLine,trailer:!!leader.trailer,turning:!!leader.turning,impact:!!leader.impact},
      refusal:RallyRuntime.overtakeRefusal?RallyRuntime.overtakeRefusal(c,others,track):'unavailable',
      neighbours:others.filter(b=>b!==c&&Math.hypot(b.x-c.x,b.z-c.z)<40).slice(0,8).map(b=>({id:b.id,lane:b.edge?.lane,
        along:+((b.x-c.x)*c.fx+(b.z-c.z)*c.fz).toFixed(1),side:+((b.x-c.x)*c.fz-(b.z-c.z)*c.fx).toFixed(1),
        speed:+(b.speed||0).toFixed(1),reason:b.reason??null,overtake:!!b.overtake}))});
  }
  function one(step,phase,row){
    // 与 461-traffic 的规范调用同口径：车型质量表 + 早晨环境（驾驶档案按 hour 选）。
    flow.tick(.05,step*.05,row,'busy',null,{hour:8,rain:0,wet:0});
    const list=flow.cars;
    for(let i=0;i<list.length;i++){
      const c=list[i];
      samples++;moved+=c.speed*.05;used.add(c.id);
      if(c.edge.road.oneway&&c.edge.dir<0)reverse++;
      if(c.speed*3.6>c.limit+.001){
        over++;
        if(!c.edge.road.roundabout&&RallyRuntime.speedingDriver(c)&&c.speed*3.6<=c.limit*1.1+.001)expectedOver++;
      }
      const previous=prev.get(c.id);
      if(previous&&previous.path===c.path&&previous.at<c.at){
        const e=previous.edge;
        for(const h of track.signalStops?.get(e.road.id)||[]){
          if(h.walk||e.fx*h.fx+e.fz*h.fz<.7||RallyRuntime.nzSignalState(h,step*.05)!==0)continue;
          const dx=h.sx-e.origin.x,dz=h.sz-e.origin.z,u=dx*e.fx+dz*e.fz;
          if(u<0||u>e.length||Math.abs(dx*e.fz-dz*e.fx)>2.5)continue;
          const line=e.start+u/e.length*(e.end-e.start);
          if(previous.at<line&&c.at>=line)redCrossings++;
        }
      }
      prev.set(c.id,{path:c.path,at:c.at,edge:c.edge});
      if(c.still>longest){longest=c.still;mostDelayed=[c.id,c.edge.road.label,c.reason,c.leaderId,step]}
      if(c.still>=verbose)attribute(c,list,step,phase,row);
      if(c.speed<.1)stops[c.reason]=(stops[c.reason]||0)+1;
      else if(c.speed>2&&red.has(c.id))restarts.add(c.id);
      if(c.impact||c.body)collided.add(c.id);
      // 净空位从第 0 步生效（SOAK 口径）：玩家整个回放都在路外，接触数必须恒为 0。
      if(Math.abs(c.y-fixed.y)<1.65&&RallyRuntime.footprintContact(c,fixed))playerContacts++;
      for(let j=0;j<i;j++){
        const b=list[j];
        if(Math.abs(c.y-b.y)>1.65||!RallyRuntime.footprintContact(c,b))continue;
        collided.add(c.id);collided.add(b.id);
      }
    }
  }
  for(let step=0;step<seconds*20;step++)one(step,'rolling',parked);
  for(let i=0;i<extra*20;i++)one(seconds*20+i,'parked',parked);
  // 终局依赖图：still≥verbose 的车仍在场时，导出它们的让行/跟车链，用于定位
  // 车队的最终阻塞者（链尽头指向堵死集合之外的那辆车或那条约束线）。
  const byId=new Map(flow.cars.map(c=>[c.id,c]));
  const deps=flow.cars.filter(c=>c.still>=verbose).map(c=>{
    const b=byId.get(c.leaderId??NaN);
    return {id:c.id,road:c.edge.road.label,lane:c.edge.lane,at:+c.at.toFixed(1),still:+c.still.toFixed(1),
      reason:c.reason,gap:c.gap!=null&&Number.isFinite(c.gap)?+c.gap.toFixed(1):null,
      speed:+(c.speed||0).toFixed(2),target:c.target!=null?+c.target.toFixed(2):null,limit:c.limit,
      leaderId:c.leaderId??null,leader:b&&{id:b.id,reason:b.reason??null,speed:+(b.speed||0).toFixed(2),
        still:b.still!=null?+b.still.toFixed(1):null,road:b.edge?.road.label,at:b.at!=null?+b.at.toFixed(1):null}};
  });
  return {seed,loaded:loaded.filter(Boolean).length,packs:NATIONS.nz.resident.length,clearance:+clearance.toFixed(1),
    samples,vehicles:used.size,over,expectedOver,reverse,redCrossings,longest:+longest.toFixed(2),mostDelayed,
    stops,collided:collided.size,playerContacts,long,ended:flow.cars.filter(c=>c.still>=verbose).map(c=>[c.id,+c.still.toFixed(1)]),deps};
    });
};

await roomPages(async({open})=>{
  // Melling Link 出口净空点，坐标与 road-handover 的停放锚一致（点位表里没有这个名字）。
  const page=await open({stage:'nz-wellington',drive:'manual',autostart:'1',fast:'1',
    at:'-41.205474,174.908423',car:'c6z06',imagery:'0',traffic:'off',q:'low',light:'day',weather:'dry'});
  await page.waitForFunction(()=>game.race.state==='racing'&&!NATIONS.nz.building&&
    tileHeightAt(game.car.position.x,game.car.position.z)!=null,null,{timeout:120000});
  // 周边地形瓦片到齐：ready() 靠它放行详细车。
  await page.waitForTimeout(15000);
  const runs=[];
  for(const seed of seeds){
    const run=await page.evaluate(replay,{seed,seconds,extra,verbose});
    runs.push(run);
    console.log('MELLING-STOP',JSON.stringify({...run,long:run.long.map(l=>({id:l.id,still:l.still,road:l.road,reason:l.reason,
      leader:l.leader?.id,refusal:l.refusal,phase:l.phase}))}));
    writeFileSync(join(out,'seed-'+seed+'.json'),JSON.stringify(run,null,2));
  }
  report('melling-stops',{seconds,extra,verbose,runs});
},{road:true,solo:true});
console.log('MELLING-STOPS-WEB DONE');
