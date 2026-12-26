import {roomPages,report,joinRoom} from './fixtures/room-pages.mjs';
import {openDriver,roadStart} from './fixtures/road-room.mjs';
import {point} from './fixtures/road-page.mjs';
import {queueSeconds} from '../src/js/world/road-network/traffic-overtake.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

// M2 接任专项：客机玩家原位停在 Melling Link 挡路，后车按
// 5 秒解堵规则等待并绕行。在"等待中途"（blockedFor≥4.5s）与"借道中途"（overtake.progress
// >3m）两个时刻，分别触发房主主动退出（pagehide 移交）与断线超 15 秒（保座过期接任）。
// 接任后验证：车辆身份与 tripId 不变且不重复生成、等待计时不清零（绕行启动前不下降）、
// 借道进度延续并完成、无瞬移与接触、后车通过顺序不被插队、另一端 replica 视图一致。
const melling='-41.205474,174.908423';
const parked=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/melling-parked-entry.json.gz',import.meta.url)))).players[0];
// Set the clock and opening anchors before road windows are prepared on each page.
async function prepareMelling(page,seats){
  const anchors=['D','D','C','E'].map(id=>{
    const p=point(id).observedRuntimeRoad;
    return {...p.position,way:p.way};
  });
  anchors[1]={x:parked.x,y:parked.y,z:parked.z,way:145078319};
  anchors[2]={x:176748,y:6,z:-30613,way:5182190};
  const utc=Date.parse((seats===4?process.env.HANDOVER_UTC_4:process.env.HANDOVER_UTC)||(seats===4?'2026-12-16T07:59:28+13:00':'2026-12-16T07:54:56+13:00'));
  assert.ok(Number.isFinite(utc),'invalid HANDOVER_UTC');
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Pacific/Auckland',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(utc).map(p=>[p.type,p.value]));
  const hour=+parts.hour+(+parts.minute)/60+(+parts.second)/3600;
  return page.evaluate(({anchors,utc,hour})=>{
    if(!window.NZ_TRIPS)return false;
    const start=openRoadWorld;
    roadMeeting=slot=>anchors[slot.id-1]||anchors[0];
    openRoadWorld=message=>{
      net.environment={...net.environment,epoch:utc,utc,hour};
      return start({...message,seed:23,room:{...message.room,epoch:utc}});
    };
    return true;
  },{anchors,utc,hour});
}
async function stepPages(pages,n=15){
  for(const page of pages){
    if(page.isClosed())continue;
    await page.evaluate(n=>{
      if(!game.roadWorld)return;
      Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
      for(let j=0;j<n;j++)runRoadStep(1/60);
    },n);
  }
}

// Drop the first actual checkpoint containing the target car's pass.
async function interruptFirstPass(page,id){
  return page.evaluate(id=>{
    const ws=net.ws,send=ws.send.bind(ws);
    ws.send=data=>{
      const c=game.traffic.cars.find(c=>c.id===id);
      let msg;
      if(typeof data==='string')try{msg=JSON.parse(data)}catch{}
      if(msg?.t==='hostSave'&&c?.overtake&&c.at>c.overtake.start){
        // Inspect the actual outgoing checkpoint, including compressed frames.
        // A save computed before the pass may still be in flight.
        const decode=msg.data?.v===2?RallyRuntime.decompressCheckpoint(msg.data):Promise.resolve(msg.data);
        decode.then(packet=>{
          const row=packet?.traffic?.cars?.find(r=>r.residentId===id-0x40000000);
          if(!row?.overtake){if(ws.readyState===1)send(data);return}
          window.boundaryDrop={tick:game.roadWorld.clock.tick,id:c.id,trip:c.tripId,
            packetTick:packet.tick,packetPass:row.overtake,
            x:c.x,z:c.z,at:c.at,blocked:c.blockedFor||0,waited:c.waited,
            ov:{way:c.edge?.road?.id,dir:c.edge?.dir,lane:c.edge?.lane,
              progress:c.at-c.overtake.start}};
          window.ticketBefore=net.ticket;
          const connect=netConnect;
          window.reconnectAt=Date.now()+16000;
          netConnect=(fn,reconnect)=>reconnect&&Date.now()<window.reconnectAt?netRetry():connect(fn,reconnect);
          ws.close(4001);
        }).catch(()=>{if(ws.readyState===1)send(data)});
        return;
      }
      return send(data);
    };
  },id);
}

const boundary=process.env.BOUNDARY==='1';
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
    still:!!c.still,generation:c.generation,yaw:fin(c.yaw),way:c.edge?.road?.id??c.road,
    body:!!c.body,contact:!!c.contact,
    ov:c.overtake?{way:c.edge?.road?.id,dir:c.edge?.dir,lane:c.edge?.lane,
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
  assert.ok((await Promise.all(pages.map(p=>prepareMelling(p,seats)))).every(Boolean),
    run+': timetable hook unavailable');
  const code=await roadStart(pages,null,{traffic:'busy',time:'morning'});
  // Both the local driver and its host-side proxy use the surveyed parking pose.
  for(const page of pages.slice(0,2))await page.evaluate(pose=>{
    const w=game.roadWorld,p=w.players.find(p=>p.id===2);
    const i=p.track.nearest(pose.x,pose.z,-1,pose.y).index;
    roadLand(p,{point:{x:pose.x,y:pose.y,z:pose.z},index:i,yaw:Math.atan2(pose.fx,pose.fz)});
  },parked);
  const placement=await Promise.all(pages.slice(0,2).map(page=>page.evaluate(()=>{
    const p=game.roadWorld.players.find(p=>p.id===2),c=p.car;
    return {x:c.position.x,y:c.position.y,z:c.position.z,yaw:c.yaw,layer:p.roadLayer};
  })));
  assert.ok(placement.every(p=>Math.hypot(p.x-parked.x,p.z-parked.z)<1&&
    Math.cos(p.yaw-Math.atan2(parked.fx,parked.fz))>.999),'parking pose mismatch '+JSON.stringify(placement));
  const roles=await Promise.all(pages.map(p=>p.evaluate(()=>({role:game.traffic?.role,local:settings.traffic}))));
  assert.equal(roles[0].role,'host',run+': seat 0 must host the flow');
  report(run+' roles',roles);

  // 探测循环：锁定一辆受阻满 4 秒的后车持续跟随——绕行一启动 blockedFor 即清零，
  // 按"堵得最久"采样会永远切走，抓不到借道中途。
  let before=null,follow=null,armed=false;
  for(let i=0;i<140&&!before;i++){
    await stepPages(pages);
    const probe=await h.evaluate(follow=>{
      const w=game.roadWorld,gp=w.players.find(p=>p&&p.id===2).car.position;
      const near=game.traffic.cars.filter(c=>Math.hypot(c.x-gp.x,c.z-gp.z)<70);
      const f=follow?near.find(c=>c.id===follow)
        :near.filter(c=>c.leaderId===-3&&(c.reason==='yield'||c.reason==='follow'))
          .sort((a,b)=>(b.blockedFor||0)-(a.blockedFor||0))[0];
      return {tick:w.clock.tick,drop:window.boundaryDrop??null,near:near.length,
        hour:net.environment?.hour,pop:game.traffic?.population?.length,
        feed:!!game.traffic?.tripFeed,sched:game.traffic?.scheduled,
        f:f&&{id:f.id,trip:f.tripId,blocked:f.blockedFor||0,waited:f.waited,x:f.x,z:f.z,speed:f.speed,at:f.at,
          ov:f.overtake&&{way:f.edge?.road?.id,dir:f.edge?.dir,lane:f.edge?.lane,start:f.overtake.start,
            progress:f.overtake.start!=null?f.at-f.overtake.start:undefined}}};
    },follow);
    const f=probe.f;
    if(boundary){
      if(!follow&&f&&f.blocked>=4&&!f.ov){
        follow=f.id;console.log(run,'following',f.id,'blocked',f.blocked.toFixed(1));
        // Suppress the first real hostSave sent while this car is overtaking.
        // All earlier saves travel normally through the relay.
        await interruptFirstPass(h,follow);
        armed=true;
      }
      if(probe.drop)before=probe.drop;
    }else{
      if(!follow&&f&&f.blocked>=4&&!f.ov){follow=f.id;console.log(run,'following',f.id,'blocked',f.blocked?.toFixed(1))}
      if(f&&f.id===follow&&moment==='wait'&&f.blocked>=4.5&&!f.ov)before={...f};
      if(f&&f.id===follow&&moment==='overtake'&&f.ov&&f.ov.progress>3)before={...f};
    }
    if(i%20===0)console.log(run,'probe',probe.tick,probe.near,'hour',probe.hour?.toFixed?.(2),'pop',probe.pop,'feed',probe.feed,
      f&&[f.id,f.blocked?.toFixed(1),f.reason,f.ov?.progress?.toFixed(1)]);
    await delay(follow?250:70);
    if(i===119)console.log(run,'diag',JSON.stringify(probe));
  }
  if(boundary)assert.ok(armed&&before?.ov,run+': first overtaking checkpoint was not interrupted');
  else assert.ok(before,run+': no follower reached the '+moment+' trigger');
  console.log(run,'trigger',before.id,before.trip,'blocked',before.blocked?.toFixed(1),before.ov?.progress?.toFixed(1));

  const checkpoint=await pages[1].evaluate(id=>{
    const w=game.roadWorld,d=w.standby?.data,c=d?.traffic?.cars?.find(c=>c.residentId===id-0x40000000);
    return {tick:d?.tick,localTick:w.clock.tick,pass:c?.overtake??null,path:c?.path?.map(r=>[r[0],r[1]]),blocked:c?.blockedFor??0};
  },before.id);
  report(run+'-checkpoint',checkpoint);
  console.log(run,'checkpoint',JSON.stringify(checkpoint));
  if(boundary){
    assert.ok(Number.isSafeInteger(checkpoint.tick)&&checkpoint.blocked>0&&!checkpoint.pass,
      run+': expected a delivered waiting checkpoint '+JSON.stringify(checkpoint));
    assert.ok(checkpoint.tick<before.packetTick&&before.packetTick<=before.tick&&before.packetPass,
      run+': waiting checkpoint must predate the withheld overtaking checkpoint');
    console.log(run,'disconnect',JSON.stringify(before));
  }else{
    // 触发接任。exit=pagehide 移交；drop=断线且 16 秒内禁止重连（默认保座 15 秒过期）。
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
  }
  const rest=pages.slice(1);
  await Promise.any(rest.map(p=>p.waitForFunction(()=>net.role==='host'&&game.roadWorld?.host&&
    game.traffic?.role==='host',null,{timeout:60000})));
  await delay(800); // 快照恢复与首个 tick 落定
  const nhRole=await Promise.all(rest.map(p=>p.evaluate(()=>({host:net.role==='host',err:net.err}))));
  const nhIndex=nhRole.findIndex(r=>r.host);
  assert.equal(nhRole.filter(r=>r.host).length,1,run+': expected one new host');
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

  // 等它回到详细车队：身份与进度在回到那一刻必须延续，不许重置等待 5 秒。
  let reentry=null;
  for(let i=0;i<180&&!reentry;i++){
    await stepPages([nh,...rest.filter(p=>p!==nh)]);
    const s=await nh.evaluate(sample,{id:before.id,trip:before.trip});
    if(s.dup===1&&s.c)reentry=s;
    else{
      assert.ok(s.pop===1,run+': tracked car lost in regional layer '+JSON.stringify(s));
      if(i%20===0)console.log(run,'reentry',s.tick,'pop',s.pop);
      await delay(70);
    }
  }
  assert.ok(reentry&&reentry.c,run+': car never re-entered the detailed fleet');
  assert.equal(reentry.c.id,before.id,run+': car identity changed across handover');
  if(boundary){
    assert.ok(before.tick-checkpoint.tick<=180,run+': stale waiting checkpoint');
    if(!reentry.c.ov)assert.ok(reentry.c.blocked>=checkpoint.blocked-0.2,
      run+': waiting timer lost after takeover '+JSON.stringify({checkpoint,reentry:reentry.c}));
    report(run+'-takeover',{disconnect:before,checkpoint,afterTick:after.tick,
      after:after.c,reentryTick:reentry.tick,reentry:reentry.c});
    console.log(run,'restored waiting',reentry.c.blocked,'from',checkpoint.blocked);
  }else if(moment==='wait')
    assert.ok(reentry.c.blocked>=before.blocked-0.2,
      run+': blocked timer reset at handover ('+reentry.c.blocked+' < '+before.blocked+')');
  else{
    assert.ok(reentry.c.ov,run+': overtake state dropped at handover');
    assert.ok([reentry.c.ov,before.ov].every(o=>Number.isSafeInteger(o?.way)&&
      [-1,1].includes(o.dir)&&Number.isInteger(o.lane)),run+': missing road references');
    if(reentry.c.ov.way===before.ov.way){
      assert.equal(reentry.c.ov.dir,before.ov.dir,run+': overtake direction changed');
      assert.equal(reentry.c.ov.lane,before.ov.lane,run+': overtake lane changed');
    }else{
      const path=checkpoint.path||[];
      const from=path.findIndex(([way,dir])=>way===before.ov.way&&dir===before.ov.dir);
      const to=path.findIndex(([way,dir])=>way===reentry.c.ov.way&&dir===reentry.c.ov.dir);
      assert.ok(from>=0&&to>from,run+': overtake left its route');
    }
    // drop 接任走每秒一份的候补副本（W44 允许非逐帧无损）：进度容差按一份
    // 副本的节拍给 5 m；exit 移交带末帧，结构一致性照旧严格。
    const slack=leave==='drop'?5:0.2;
    assert.ok((reentry.c.ov.progress??before.ov.progress)>=before.ov.progress-slack,
      run+': overtake progress regressed');
  }

  // 完成观察：后车继续原动作直到越过客机并并回。全程盯重复/瞬移/接触/插队。
  const passLine=guest=>guest.half+2.2+2.5;
  const aheadAtStart=new Set(reentry.order.filter(r=>r.along>passLine(reentry.guest)).map(r=>r.id));
  const samples=[];let done=null,sawRestart=!!reentry.c.ov,restartTick=sawRestart?reentry.tick:null;
  for(let i=0;i<240&&!done;i++){
    await stepPages([nh,...rest.filter(p=>p!==nh)]);
    const s=await nh.evaluate(sample,{id:before.id,trip:before.trip});
    samples.push(s);
    if(s.c?.ov&&!sawRestart){sawRestart=true;restartTick=s.tick;}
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
      r.along>passLine(reentry.guest)){
      report(run+'-cut-ahead',{trigger:before,reentry,sample:s,previous:prev,other:r});
      throw Error(run+': car '+r.id+' cut ahead before the tracked pass finished');
    }
    if(s.c&&!s.c.ov&&s.c.along>passLine(reentry.guest))done=s.c;
    if(i%20===0||!s.c)console.log(run,'pass',s.tick,JSON.stringify(s.c));
  }
  assert.ok(done&&(!boundary||sawRestart),run+': tracked pass did not restart and complete');
  if(boundary){
    const elapsedFromReentry=(restartTick-reentry.tick)/60;
    if(!reentry.c.ov)assert.ok(elapsedFromReentry<=Math.max(0,queueSeconds-reentry.c.blocked)+1,
      run+': pass waited an extra full queue interval');
    report(run+'-restart',{restartTick,elapsedFromTakeover:(restartTick-after.tick)/60,elapsedFromReentry,done});
  }
  console.log(run,'passed',JSON.stringify(done));

  // 等待场景不变量：接任后直到起步绕行，受阻计时不下降（不许重置 5 秒）。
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
  // drop 场景：保座超时后由同一页重新入房，核对身份与行程。
  if(leave==='drop'){
    await h.waitForFunction(()=>!net.on&&net.state==='lobby'&&!game.roadWorld,null,{timeout:40000});
    const oldTicket=await h.evaluate(()=>window.ticketBefore);
    assert.ok(oldTicket,run+': missing old ticket');
    const joining=joinRoom(h,code);
    // The room host admits the returning driver on simulation ticks.
    let joined=false,joinError;
    joining.then(()=>{joined=true},e=>{joinError=e;joined=true});
    let admitted=false;
    for(let i=0;i<1200&&!admitted;i++){
      await stepPages([nh,...rest.filter(p=>p!==nh),h],3);
      await delay(150);
      if(joined&&joinError)throw joinError;
      if(joined)admitted=await h.evaluate(()=>net.fleetReady&&!!game.roadWorld&&!game.roadWorld.observing);
    }
    if(joinError)throw joinError;
    assert.ok(admitted,run+': rejoin admission timed out');
    assert.equal(await h.evaluate(()=>net.err),'');
    const returned=await h.evaluate(()=>({role:net.role,newTicket:!!net.ticket&&net.ticket!==window.ticketBefore,id:net.id}));
    assert.equal(returned.role,'guest',run+': old host reclaimed authority');
    assert.ok(returned.newTicket,run+': expired ticket reused');
    const hostState=await nh.evaluate(trip=>({host:net.role,pop:game.traffic.population.filter(c=>c.tripId===trip).length,
      dup:game.traffic.cars.filter(c=>c.tripId===trip).length}),before.trip);
    assert.equal(hostState.host,'host');
    assert.equal(hostState.pop,1,run+': tracked trip lost after rejoin');
    assert.ok(hostState.dup<=1,run+': duplicate after rejoin');
    report(run+'-rejoin',{returned,hostState});
    console.log(run,'expired seat rejoined as guest',returned.id);
  }
  report(run,{trigger:before,done,samples:samples.slice(-8)});
  console.log(run,'OK');
}

// 后车何时到达取决于房间调度，偶发 35 秒内没有后车堵到触发点——这是夹具没等到车，不是
// 产品断言失败。只对这一种情况重试（最多 3 次）并记录；连续性、重复生成、接触、插队等
// 断言失败照常判失败。
const settledIn=/no follower reached the \S+ trigger/;
const retries=[];
for(const [i,cfg] of (boundary?configs.filter(c=>c.leave==='drop'):configs).entries()){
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
console.log((boundary?'ROAD-BOUNDARY-WEB ALL OK':'ROAD-HANDOVER-WEB ALL OK')+(retries.length?' (retries: '+retries.join(' | ')+')':''));
