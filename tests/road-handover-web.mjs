import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,useLambtonTimetable} from './fixtures/road-room.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

// 接任专项（进度文档下一步第 2 项）：客机玩家原位停在 Melling Link 挡路，后车按
// 10 秒解堵规则等待并绕行。在"等待中途"（waited≥5s）与"借道中途"（overtake.progress
// >3m）两个时刻，分别触发房主主动退出（pagehide 移交）与断线超 15 秒（保座过期接任）。
// 接任后验证：车辆身份与 tripId 不变且不重复生成、等待计时不清零（绕行启动前不下降）、
// 借道进度延续并完成、无瞬移与接触、后车通过顺序不被插队、另一端 replica 视图一致。
const melling='-41.205474,174.908423';
const configs=[
  {seats:2,moment:'wait',leave:'exit'},
  {seats:2,moment:'overtake',leave:'drop'},
  {seats:4,moment:'wait',leave:'exit'},
  {seats:4,moment:'overtake',leave:'drop'},
];

// 房主页推进 15 tick 后取全场近旁样本；replica 页只读不推进（sampleRoadTraffic 刷新）。
// along：以停放客机的车头朝向为纵轴，车在客机前方为正——绕行完成与通过顺序都按它判定。
const sample=({id,trip,step}={})=>{
  const w=game.roadWorld,g=w.players.find(p=>p&&p.id===2),gp=g.car.position;
  const yaw=g.car.yaw??g.lastPose?.yaw??0;
  const guest={x:gp.x,z:gp.z,yaw,half:g.car.spec.bodyLength*.5};
  if(step&&w.host){
    Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
    for(let j=0;j<15;j++)runRoadStep(1/60);
  }else if(!w.host)sampleRoadTraffic(w);
  const near=game.traffic.cars.filter(c=>Math.hypot(c.x-gp.x,c.z-gp.z)<70);
  const along=c=>(c.x-gp.x)*Math.sin(yaw)+(c.z-gp.z)*Math.cos(yaw);
  const fin=v=>Number.isFinite(v)?+v.toFixed(3):null;
  const row=c=>({id:c.id,trip:c.tripId,waited:fin(c.waited),blocked:fin(c.blockedFor)||0,
    along:fin(along(c)),x:fin(c.x),z:fin(c.z),speed:fin(c.speed),reason:c.reason,
    still:!!c.still,generation:c.generation,
    body:!!c.body,contact:!!c.contact,
    ov:c.overtake?{way:c.overtake.way,dir:c.overtake.dir,lane:c.overtake.lane,
      start:c.overtake.start??null,at:fin(c.at),
      progress:fin(c.overtake.start!=null?c.at-c.overtake.start:c.overtake.progress),
      shift:fin(c.overtake.shift),
      out:c.overtake.out,back:c.overtake.back,end:c.overtake.end}:null});
  return {tick:w.clock.tick,total:game.traffic.cars.length,dup:near.filter(c=>c.tripId===trip).length,
    pop:(game.traffic.population||[]).filter(c=>c.tripId===trip).length,
    guest,
    c:(near.find(c=>c.tripId===trip&&c.id===id)||near.find(c=>c.tripId===trip))&&
      row(near.find(c=>c.tripId===trip&&c.id===id)||near.find(c=>c.tripId===trip)),
    order:near.map(row).sort((a,b)=>a.along-b.along),
    hits:w.events.filter(e=>e.type==='collision'&&e.id===id)};
};

async function scenario({seats,moment,leave},{open},run){
  const anchorOf=seats===2?['D','D']:['D','D','C','E'];
  const pages=await Promise.all(anchorOf.map((id,i)=>openDriver(open,id,
    i===0?{car:'c6z06',worldReplay:'0',seed:'23'}
    :i===1?{at:melling,car:'c6z06',worldReplay:'0',traffic:'off',seed:'23'}
    :{car:'c6z06',worldReplay:'0',traffic:'off',seed:'23'})));
  const [h]=pages;
  // 钉住工作日早晨时刻：排班随真实墙上时间变化，不钉则每次运行的后车不同
  assert.ok((await Promise.all(pages.map(useLambtonTimetable))).every(Boolean),
    run+': timetable hook unavailable');
  await roadStart(pages,null,{traffic:'busy',time:'morning'});
  // 客机落到单机 melling 用例采集的精确停放位（Melling Link 出口车道，最大净空点），
  // 默认出生位不保证横在车流车道上。pose 取自 melling-parked-entry.json.gz。
  const parked=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/melling-parked-entry.json.gz',import.meta.url)))).players[0];
  await h.evaluate(pose=>{
    const w=game.roadWorld,p=w.players[1];
    const i=p.track.nearest(pose.x,pose.z,-1,pose.y).index;
    roadLand(p,{point:{x:pose.x,y:pose.y,z:pose.z},index:i,yaw:Math.atan2(pose.fx,pose.fz)});
  },parked);
  const roles=await Promise.all(pages.map(p=>p.evaluate(()=>({role:game.traffic?.role,local:settings.traffic}))));
  assert.equal(roles[0].role,'host',run+': seat 0 must host the flow');
  report(run+' roles',roles);

  // 探测循环：锁定一辆堵到 5 秒的后车持续跟随——绕行一启动 blockedFor 即清零，
  // 按"堵得最久"采样会永远切走，抓不到借道中途。
  let before=null,follow=null;
  for(let i=0;i<140&&!before;i++){
    const probe=await h.evaluate(follow=>{
      const w=game.roadWorld,gp=w.players.find(p=>p&&p.id===2).car.position;
      Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
      for(let j=0;j<15;j++)runRoadStep(1/60);
      const near=game.traffic.cars.filter(c=>Math.hypot(c.x-gp.x,c.z-gp.z)<70);
      const f=follow?near.find(c=>c.id===follow)
        :near.filter(c=>c.reason==='yield'||c.reason==='follow'||c.overtake)
          .sort((a,b)=>(b.blockedFor||0)-(a.blockedFor||0))[0];
      return {tick:w.clock.tick,near:near.length,
        hour:net.environment?.hour,pop:game.traffic?.population?.length,
        feed:!!game.traffic?.tripFeed,sched:game.traffic?.scheduled,
        f:f&&{id:f.id,trip:f.tripId,blocked:f.blockedFor||0,waited:f.waited,x:f.x,z:f.z,speed:f.speed,at:f.at,
          ov:f.overtake&&{way:f.overtake.way,dir:f.overtake.dir,lane:f.overtake.lane,start:f.overtake.start,
            progress:f.overtake.start!=null?f.at-f.overtake.start:undefined}}};
    },follow);
    const f=probe.f;
    if(!follow&&f&&f.blocked>=4&&!f.ov){follow=f.id;console.log(run,'following',f.id,'blocked',f.blocked?.toFixed(1))}
    if(f&&f.id===follow&&moment==='wait'&&f.blocked>=4.5&&!f.ov)before={...f};
    if(f&&f.id===follow&&moment==='overtake'&&f.ov&&f.ov.progress>3)before={...f};
    if(i%20===0)console.log(run,'probe',probe.tick,probe.near,'hour',probe.hour?.toFixed?.(2),'pop',probe.pop,'feed',probe.feed,
      f&&[f.id,f.blocked?.toFixed(1),f.reason,f.ov?.progress?.toFixed(1)]);
    await delay(70);
    if(i===119)console.log(run,'diag',JSON.stringify(probe));
  }
  assert.ok(before,run+': no follower reached the '+moment+' trigger');
  console.log(run,'trigger',before.id,before.trip,'blocked',before.blocked?.toFixed(1),before.ov?.progress?.toFixed(1));

  // 触发接任。exit=pagehide 移交；drop=断线且 16 秒内禁止重连（默认保座 15 秒过期）。
  const rest=pages.slice(1);
  if(leave==='exit')
    await h.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));
  else
    await h.evaluate(()=>{
      window.ticketBefore=net.ticket;
      const connect=netConnect;
      window.reconnectAt=Date.now()+16000;
      netConnect=(fn,reconnect)=>{
        if(reconnect&&Date.now()<window.reconnectAt)return netRetry();
        return connect(fn,reconnect);
      };
      net.ws.close(4001);
    });
  await Promise.all(rest.map(p=>p.waitForFunction(()=>net.role==='host'&&game.roadWorld?.host&&
    game.traffic?.role==='host'||net.err,null,{timeout:60000}).catch(()=>null)));
  await delay(800); // 快照恢复与首个 tick 落定
  const nhRole=await Promise.all(rest.map(p=>p.evaluate(()=>({host:net.role==='host',err:net.err}))));
  const nhIndex=nhRole.findIndex(r=>r.host);
  assert.ok(nhIndex>=0,run+': nobody took over after host '+leave);
  assert.ok(nhRole.every(r=>!r.err),run+': net error during handover '+JSON.stringify(nhRole));
  const nh=rest[nhIndex];
  console.log(run,'seat',nhIndex+1,'took over via',leave);
  report(run+' handover',{leave,moment,trigger:before,nhSeat:nhIndex+1});

  // 接任快照：身份、等待、借道进度在第一步就要延续。
  const after=await nh.evaluate(sample,{id:before.id,trip:before.trip});
  // 接任瞬间允许区域层过渡（bindJourney 未绑定时的设计内降级），但全层必须恰好一份。
  assert.ok(after.dup<=1,run+': duplicated trip after handover '+JSON.stringify(after));
  assert.ok(after.pop===1,run+': tracked car lost after handover '+
    JSON.stringify({dup:after.dup,pop:after.pop,total:after.total,tick:after.tick}));
  if(after.dup===0)console.log(run,'car in regional layer after handover, waiting re-admission');

  // 等它回到详细车队：身份与进度在回到那一刻必须延续，不许重置等待 10 秒。
  let reentry=null;
  for(let i=0;i<180&&!reentry;i++){
    const s=await nh.evaluate(sample,{id:before.id,trip:before.trip,step:true});
    if(s.dup===1&&s.c)reentry=s;
    else{
      assert.ok(s.pop===1,run+': tracked car lost in regional layer '+JSON.stringify(s));
      if(i%20===0)console.log(run,'reentry',s.tick,'pop',s.pop);
      await delay(70);
    }
  }
  assert.ok(reentry&&reentry.c,run+': car never re-entered the detailed fleet');
  assert.equal(reentry.c.id,before.id,run+': car identity changed across handover');
  if(moment==='wait')
    assert.ok(reentry.c.blocked>=before.blocked-0.2,
      run+': blocked timer reset at handover ('+reentry.c.blocked+' < '+before.blocked+')');
  else{
    assert.ok(reentry.c.ov,run+': overtake state dropped at handover');
    assert.equal(reentry.c.ov.way,before.ov.way,run+': overtake way changed');
    assert.equal(reentry.c.ov.dir,before.ov.dir,run+': overtake direction changed');
    assert.equal(reentry.c.ov.lane,before.ov.lane,run+': overtake lane changed');
    // drop 接任走每秒一份的候补副本（W44 允许非逐帧无损）：进度容差按一份
    // 副本的节拍给 5 m；exit 移交带末帧，结构一致性照旧严格。
    const slack=leave==='drop'?5:0.2;
    assert.ok((reentry.c.ov.progress??before.ov.progress)>=before.ov.progress-slack,
      run+': overtake progress regressed');
  }

  // 完成观察：后车继续原动作直到越过客机并并回。全程盯重复/瞬移/接触/插队。
  const passLine=guest=>guest.half+2.2+2.5;
  const aheadAtStart=new Set(reentry.order.filter(r=>r.along>passLine(reentry.guest)).map(r=>r.id));
  const samples=[];let done=null;
  for(let i=0;i<240&&!done;i++){
    const s=await nh.evaluate(sample,{id:before.id,trip:before.trip,step:true});
    samples.push(s);
    const prev=samples[samples.length-2];
    assert.equal(s.dup,1,run+': duplicated trip mid-pass');
    assert.ok(s.c,run+': tracked car lost mid-pass');
    if(prev?.c){
      const d=Math.hypot(s.c.x-prev.c.x,s.c.z-prev.c.z);
      assert.ok(d<6,run+': teleport '+d.toFixed(1)+'m in 0.25s');
    }
    assert.ok(!s.c.body&&!s.c.contact,run+': contact on tracked car');
    assert.ok(!s.hits.length,run+': collision event on tracked car');
    for(const r of s.order)if(!aheadAtStart.has(r.id)&&r.id!==before.id&&
      r.along>passLine(reentry.guest))throw Error(run+': car '+r.id+' cut ahead before the tracked pass finished');
    if(s.c&&!s.c.ov&&s.c.along>passLine(reentry.guest))done=s.c;
    if(i%20===0||!s.c)console.log(run,'pass',s.tick,JSON.stringify(s.c));
  }
  assert.ok(done,run+': tracked pass did not complete in time');
  console.log(run,'passed',JSON.stringify(done));

  // 等待场景不变量：接任后直到起步绕行，受阻计时不下降（不许重置 10 秒）。
  // 起步后 blockedFor 按设计清零（traffic.mjs 移动即清），不计入比较。
  if(moment==='wait'){
    // 5 秒阈值下绕行提交可能抢在交接取样前发生：连续性以接任首样本为准，
    // 途中静止样本只做单调抽查，凑不齐不算失败。
    const blocked=[reentry.c.blocked,...samples.filter(s=>s.c&&s.c.still&&s.c.speed<0.1&&!s.c.ov)
      .map(s=>s.c.blocked)];
    assert.ok(blocked.length>=1,run+': no blocked samples recorded');
    for(let i=1;i<blocked.length;i++)assert.ok(blocked[i]>=blocked[i-1]-0.05,
      run+': blocked timer regressed mid block');
    assert.ok(Math.max(...blocked)>=before.blocked-0.2,run+': accumulated block lost');
  }

  // 另一端一致性：replica 视图同一辆车、位置贴合房主结果。
  const replica=rest.find(p=>p!==nh);
  if(replica){
    const remote=await replica.evaluate(sample,{id:before.id,trip:before.trip});
    assert.ok(remote.c,run+': replica lost the tracked car');
    assert.ok(Math.hypot(remote.c.x-done.x,remote.c.z-done.z)<5,
      run+': replica position diverges from host');
  }
  // drop 场景：断线页 16 秒后自动重连，世界继续且仍无重复。
  if(leave==='drop'){
    await h.waitForFunction(()=>net.on&&net.ws?.readyState===1,null,{timeout:40000});
    const back=await h.evaluate(sample,{id:before.id,trip:before.trip});
    assert.equal(back.dup,1,run+': duplicate trip after reconnect');
    console.log(run,'dropped seat reconnected, dup ok');
  }
  report(run,{trigger:before,done,samples:samples.slice(-8)});
  console.log(run,'OK');
}

// 后车何时到达取决于房间调度，偶发 35 秒内没有后车堵到触发点——这是夹具没等到车，不是
// 产品断言失败。只对这一种情况重试（最多 3 次）并记录；连续性、重复生成、接触、插队等
// 断言失败照常判失败。
const settledIn=/no follower reached the \S+ trigger/;
const retries=[];
for(const [i,cfg] of configs.entries()){
  for(let attempt=1;;attempt++){
    try{
      await roomPages(async({open})=>scenario(cfg,{open},'s'+i),{road:true});
      break;
    }catch(error){
      if(!settledIn.test(error.message)||attempt>=3)throw error;
      retries.push('s'+i+' attempt '+attempt+': '+error.message);
      console.log('s'+i,'retrying:',error.message);
    }
  }
}
report('road-handover-retries',{retries});
console.log('ROAD-HANDOVER-WEB ALL OK'+(retries.length?' (retries: '+retries.join(' | ')+')':''));
