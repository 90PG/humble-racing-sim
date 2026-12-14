
// ===== 联机房间赛(466):真人对手,房主权威模拟,中继在主站(server/relay.mjs) =====
// 拓扑:中继只做房间登记与字节路由,零游戏逻辑;每个世界的物理只在房主一台机器上跑——
// 房主自车=正常 updateCar,远端玩家=465 车队条目(r.net=true,大脑换成「网络输入直写 ctl」),
// 与 AI 补位共用同一条 rivalStep 物理与车车碰撞。客机只模拟自己那台(预测),其余车按房主
// 18Hz 快照插值渲染;自车输入 30Hz 上行(7 字节)。快照带房主时钟,客机 EMA 对齐后固定 120ms
// 插值缓冲——延迟藏在别人车里,自己永远跟手。房主与客机的车队都建成本地 rivals 对象
// (netFleetBuild),480 的发车格/计圈/名次/结算与 510/520 的小地图、名次条全部原样复用。
// 中继地址:?relay= 覆盖(本地调试)→ window.NET_RELAY(分站注入主站 URL)→ 本站同源。
// 差异收敛:房主把自车状态也广播进快照,客机对自己的条目做速度回拉校正(碰撞被推出去时
// 半秒内对齐房主权威位),偏差过大(>6m,如错过复位)直接吸附。
let net={on:false,role:null,ws:null,code:'',id:0,paint:0,hostId:0,state:'lobby',
  members:[],pl:null,fleetReady:false,laps:3,
  ticket:null,recovering:false,retry:0,deadline:0,retryTimer:null,hostAway:false,hostPaused:false,lastSeq:null,
  buf:new Map(),ctlIn:new Map(),off:null,dt:1/60,seq:0,sendT:0,inT:0,resetSeq:0,err:'',status:''};
function netRelayUrl(){
  const q=params.get('relay');
  if(q)return q;
  const base=typeof window.NET_RELAY==='string'&&window.NET_RELAY?localSiteUrl(window.NET_RELAY):(location.protocol.indexOf('http')===0?location.origin:'');
  return base?base.replace(/^http/,'ws')+'/ws':null;
}
function netMyName(){return (settings.netName||t('net.defaultName')).replace(/\s+/g,' ').trim().slice(0,12)||t('net.defaultName')}
// 物理口径随人走:驾驶模式(手动/自动)与 ESC/TC/ABS 档位进房时上报,房主建队时落到该成员的
// 条目上(r.netAssists)——副本替他跑物理时同口径,否则手动车按自动变速箱跑,轨迹系统性偏
function netPhys(){return{manual:!(demo&&demo.on),esc:assistLevel(settings.esc),tc:assistLevel(settings.tc),abs:settings.abs!==false}}
function netSend(o){if(net.ws&&net.ws.readyState===1)net.ws.send(JSON.stringify(o))}
function netMenuPause(paused){
  if(!net.on||net.state!=='racing'||net.recovering)return;
  if(net.role==='host')netSend({t:'hostPause',paused});
  else if(net.role==='guest'){
    net.inT=0;
    if(paused&&net.ws?.readyState===1)net.ws.send(new Uint8Array([2,0,90,0,0,net.resetSeq&255]));
  }
}
function netSetHostPaused(paused){
  if(net.role!=='guest'||paused===net.hostPaused)return;
  net.hostPaused=paused;
  net.off=net.corr=null;
  net.buf.clear();
  if(!game.race||game.race.state==='finished'||game.race.state==='title')return;
  if(game.race.state!=='paused'){
    if(paused)game.audio.pause();
    else game.audio.resume();
  }
  game.race.message(paused?t('net.hostPaused'):t('net.hostResumed'),2);
}
function netConnect(then,reconnect=false){
  const url=netRelayUrl();
  if(!url){net.err=t('net.noRelay');renderNetPanel();return}
  if(!reconnect)netTeardown();
  net.status=reconnect?t('net.recovering'):t('net.connecting');
  renderNetPanel();
  let ws;
  try{ws=new WebSocket(url)}catch{
    if(reconnect){netRetry();return}
    net.err=t('net.badRelay');renderNetPanel();return;
  }
  net.ws=ws;ws.binaryType='arraybuffer';
  ws.onopen=()=>{
    if(net.ws!==ws)return;
    if(reconnect)netSend({t:'resume',ticket:net.ticket,id:net.id,code:net.code});
    else {net.on=true;net.status='';then()}
  };
  ws.onmessage=e=>{
    if(net.ws!==ws)return;
    const d=e.data;
    if(typeof d==='string'){
      let message;
      try{message=JSON.parse(d)}catch{return}
      if(message?.t)netMsg(message);
      return;
    }
    if(net.recovering||!d||typeof d.byteLength!=='number')return;
    const bin=d.buffer||d;
    if(net.role==='host')netBinHost(bin);else netBin(bin);
  };
  ws.onclose=()=>{
    if(net.ws!==ws)return;
    net.ws=null;
    if(net.ticket&&net.role)netRetry();
    else netLost(t('net.relayLost'));
  };
  if(reconnect)net.retryTimer=setTimeout(()=>{
    if(net.ws===ws&&net.recovering){net.ws=null;ws.close();netRetry()}
  },Math.min(3000,Math.max(1,net.deadline-Date.now())));
}
function netRetry(){
  if(!net.recovering){
    net.recovering=true;
    net.deadline=Date.now()+14500;
    game.race?.message(t('net.reconnecting'),15);
  }
  clearTimeout(net.retryTimer);
  const remaining=net.deadline-Date.now();
  if(remaining<=0){netLost(t('net.resumeTimeout'));return}
  net.retryTimer=setTimeout(()=>{
    if(Date.now()>=net.deadline)netLost(t('net.resumeTimeout'));
    else netConnect(null,true);
  },Math.min(remaining,200*2**Math.min(net.retry++,3)));
}
function netLost(reason){
  netTeardown();
  net.err=reason;
  game.race?.message(reason,3);
  renderNetPanel();
}
function netTeardown(){
  clearTimeout(net.retryTimer);
  const ws=net.ws;
  net.ws=null;
  if(ws)try{ws.close(1000)}catch{}
  netSetHostPaused(false);
  net.on=false;net.role=null;net.code='';net.id=0;net.paint=0;net.hostId=0;net.state='lobby';
  net.members=[];net.pl=null;net.fleetReady=false;net.buf.clear();net.ctlIn.clear();
  net.off=null;net.seq=0;net.sendT=0;net.inT=0;net.err='';net.status='';
  net.corr=net.lastSeq=net.ticket=net.retryTimer=null;
  net.recovering=net.hostAway=false;
  net.retry=net.deadline=0;
}
// —— 控制面(文本帧) ——
function netMsg(m){
  switch(m.t){
    case 'resumeDenied':
      if(!net.recovering)break;
      if(m.busy){const ws=net.ws;net.ws=null;ws?.close();netRetry()}
      else netLost(t('net.resumeDenied'));
      break;
    case 'resumed':
      if(!net.recovering||m.id!==net.id||m.code!==net.code)break;
      clearTimeout(net.retryTimer);
      net.retryTimer=null;
      net.recovering=false;net.retry=0;net.status=net.err='';
      net.off=net.corr=net.lastSeq=null;
      net.buf.clear();net.ctlIn.clear();
      net.sendT=net.inT=0;
      net.state=m.state;
      if(net.role==='guest'&&m.finish&&net.fleetReady)netMsg(m.finish);
      else if(net.role==='guest'&&m.start&&(!net.fleetReady||game.race?.state==='finished'||m.start.round!==net.pl?.round))netMsg(m.start);
      else if(net.role==='host'&&m.state==='racing'&&game.race?.finalRows)netSendFinish(game.race.finalRows);
      else game.race?.message(t('net.resumed'),2);
      if(net.state==='racing'){
        const paused=game.race?.state==='paused';
        if(net.role==='guest')netSetHostPaused(m.paused===true);
        if(net.role==='host'&&paused!==!!m.paused||net.role==='guest'&&paused)netMenuPause(paused);
      }
      renderNetPanel();break;
    case 'created':
      net.ticket=m.ticket||null;
      net.role='host';net.code=m.code;net.id=m.id;net.paint=m.paint;net.hostId=m.id;net.state='lobby';
      net.err='';net.status='';renderNetPanel();break;
    case 'joined':
      net.ticket=m.ticket||null;
      net.role='guest';net.code=m.code;net.id=m.id;net.paint=m.paint;net.hostId=m.hostId;net.state='lobby';
      net.err='';net.status='';
      netGotoStage(m.stage);renderNetPanel();break;
    case 'members':{
      net.members=m.list||[];net.state=m.state||net.state;
      const hostAway=!!net.members.find(p=>p.host)?.away;
      if(net.role==='guest'&&hostAway!==net.hostAway){
        net.hostAway=hostAway;
        net.off=net.corr=net.lastSeq=null;
        net.buf.clear();
        game.race?.message(hostAway?t('net.hostReconnecting'):t('net.hostBack'),hostAway?15:2);
      }
      for(const p of net.members)if(p.away)net.ctlIn.delete(p.id);
      // 只有保留期结束且成员离场，才从场上移除车辆。
      if(game.rivals&&net.fleetReady&&game.race&&game.race.state!=='finished'){
        for(const r of game.rivals.list){
          if(r.peer>=220||r.disconnected||net.members.some(mm=>mm.id===r.peer))continue;
          r.disconnected=true;r.car.root.visible=false;net.ctlIn.delete(r.peer);net.buf.delete(r.peer);
          if(game.race.state==='racing')game.race.message(t('net.peerLeft',{name:r.name}),2.4);
        }
      }
      renderNetPanel();break;
    }
    case 'err':
      if(net.recovering){netLost(t('net.cannotResume'));break}
      net.err=m.m||t('net.serverDenied');net.status='';renderNetPanel();break;
    case 'hostPause':
      if(net.state==='racing')netSetHostPaused(m.paused===true);
      break;
    case 'start': // 房主建队载荷原样落地:同一份 slots 在两端建出同一个发车格
      netSetHostPaused(false);
      net.state='racing';net.pl=m;net.fleetReady=false;net.laps=m.laps||3;
      if(m.stage&&m.stage!==game.stageDef.id)netGotoStage(m.stage);
      if(game.race)game.race.start();
      break;
    case 'finish':
      netSetHostPaused(false);
      if(net.role==='guest'&&game.race&&Array.isArray(m.rows)&&m.rows.length)game.race.finishRace(m.rows);
      net.state='lobby';renderNetPanel();
      break;
    case 'closed':{
      const was=net.on;netTeardown();
      if(was){net.err=t('net.roomClosed');
        if(game.race&&game.race.state==='racing')game.race.message(t('net.hostLeftRace'),3);
        renderNetPanel()}
      break;
    }
  }
}
function netGotoStage(id){
  if(!id||game.stageDef.id===id)return true;
  const i=STAGES.findIndex(s=>s.id===id);
  if(i<0||!stageAvailable(STAGES[i])){net.err=t('net.noStageHere',{id});return false}
  net.fleetReady=false; // 旧赛道车队作废(新建房/换房路径,rivals 由 loadStage/race.start 清)
  loadStage(i);
  return true;
}
// —— 房主开赛:成员表 + AI 补位 → 同一份 slots(两端确定性地建出同一个发车格) ——
// 房主杆位,客机按加入顺序排,AI 垫后(与单人比赛「玩家末位」不同——联机先来后到)
function netStartRace(){
  if(!net.on||net.role!=='host'||net.recovering||net.state!=='lobby')return;
  const humans=net.members.filter(m=>m.id!==net.id);
  const fillN=clamp(Math.min(settings.raceOpp||0,7-humans.length),0,7);
  const slots=[];let k=0;
  slots.push(Object.assign({slot:k++,id:net.id,type:settings.car,name:netMyName(),paint:net.paint,ai:false},netPhys()));
  for(const m of humans)slots.push({slot:k++,id:m.id,type:m.car,name:m.name,paint:m.paint,ai:false,
    manual:!!m.manual,esc:m.esc,tc:m.tc,abs:m.abs!==false});
  const base=CAR_ORDER.indexOf(settings.car),pb=slots.length;
  for(let i=0;i<fillN;i++)slots.push({slot:k++,id:220+i,type:CAR_ORDER[(base+1+i)%CAR_ORDER.length],
    name:RIVAL_NAMES[i%RIVAL_NAMES.length],paint:(pb+i)%8,ai:true});
  net.laps=clamp(Math.round(settings.raceLaps||3),1,9);
  net.state='racing';
  net.pl={t:'start',stage:game.stageDef.id,tag:game.stageDef.tag,laps:net.laps,skill:settings.raceSkill,slots};
  netSend({t:'start',stage:net.pl.stage,tag:net.pl.tag,laps:net.laps,skill:net.pl.skill,slots});
  game.race.start();
}
// —— 建队(两端同构):房主=真人条目挂网络输入、AI 条目带完整走线/计划(与 465 同一套);
// 客机=全员条目 remote(只插值渲染,不跑物理)。车队本来就是 rivals,下游全复用 ——
function netFleetBuild(pl){
  rivalsDispose();
  if(game.stageDef.id!==pl.stage||!Array.isArray(pl.slots))return false;
  const me=pl.slots.find(s=>s.id===net.id);
  if(!me)return false;
  const list=[];
  for(const s of pl.slots){
    if(s.id===net.id)continue;
    const r=rivalEntry(s.type,rivalColorOf(s.paint),s.name);
    r.peer=s.id;r.lastReset=0; // 复位计数基线=客机开局的 resetSeq(0),首包不误触发复位
    if(net.role==='host'&&!s.ai){ // 真人:房主替他跑物理,大脑=网络输入,物理口径随他(驾驶模式+辅助档)
      r.net=true;
      r.netAssists={manual:!!s.manual,esc:Math.max(0,Math.min(3,Math.round(+s.esc||0))),
        tc:Math.max(0,Math.min(3,Math.round(+s.tc||0))),abs:s.abs!==false};
    }else if(net.role==='host'){ // AI 补位:走线/计划/难度与单人比赛同一套(只存在于房主侧)
      const rng=mulberry32(((stageSeed^0x5EED)>>>0)+s.slot*131);
      const SK=RIVAL_SKILLS[pl.skill]||RIVAL_SKILLS.amateur;
      const fac=clamp(SK[0]+(rng()-.5)*2*SK[1],.8,1.03);
      r.fac=fac;r.speedFac=fac;r.opts.speedFac=fac;r.delay=SK[2]+rng()*.3;
      r.line=rivalLine(r,rng);r.plan=buildDrivePlan(r.car.spec,r.line,r.car);planLapState(r.plan,r.car);
    }else{r.net=true;r.remote=true} // 客机:所有人(真人+AI)都是房主快照的插值影子
    list.push(r);
  }
  game.rivals={list,brainT:.2,standings:null,playerPos:me.slot+1,playerSlot:me.slot,raceLaps:pl.laps,netRace:true};
  net.fleetReady=true;net.laps=pl.laps;
  net.corr=net.off=net.lastSeq=null;
  net.resetSeq=net.sendT=net.inT=0;
  net.buf.clear();net.ctlIn.clear();
  rivalsGrid();
  if(game.ghost)game.ghost.root.visible=false;
  return true;
}
// —— 房主:把某台远端玩家的输入直写 controls(465 rivalDrive 的联机替身) ——
// 输入断流 1.5s → 松油滑行刹停(掉线保护);R 键复位由客机上行 resetSeq,房主对齐同一步
function netHostDrive(r,dt){
  const c=r.car,pk=net.ctlIn.get(r.peer);
  if(!pk||performance.now()-pk.at>1500){r.ctl.steer=0;r.ctl.throttle=0;r.ctl.brake=.35;r.ctl.handbrake=false}
  else{
    r.ctl.steer=pk.steer;r.ctl.throttle=pk.thr;r.ctl.brake=pk.brk;r.ctl.handbrake=pk.hb;
    if(pk.reset!==r.lastReset){r.lastReset=pk.reset;r.car.reset(Math.max(0,c.trackIndex-40));r.prevS=null;r.armed=false}
  }
  if(!isFinite(c.position.x+c.position.z+c.speed)){r.car.reset(Math.max(0,c.trackIndex||9));r.prevS=null;r.armed=false}
}
// —— 房主:全场快照(~250B@18Hz)广播,含自车(客机的校正锚点)与房主时钟(EMA 对齐用) ——
// 布局:ver(1)·kind(1)·seq(2)·tHost f64(4)·phase(12)·n(13),每车 30B:id·flags·x/y/z/yaw/v/s f32·laps·pad
function netRaceFrame(dt){
  if(!net.on||!game.rivals||net.role!=='host')return;
  net.sendT-=dt;
  if(net.sendT>0)return;
  net.sendT=.055;
  const ws=net.ws;
  if(!ws||ws.readyState!==1||ws.bufferedAmount>65536)return;
  const list=game.rivals.list,n=list.length+1;
  const buf=new ArrayBuffer(14+n*30),v=new DataView(buf);
  v.setUint8(0,1);v.setUint8(1,1);
  v.setUint16(2,net.seq++&0xffff);
  v.setFloat64(4,performance.now()/1000);
  v.setUint8(12,game.race.state==='countdown'?0:game.race.state==='racing'?1:2);
  v.setUint8(13,n);
  let o=14;
  const put=(c,id,r)=>{ // 每车 30B:id·flags·x/y/z/yaw/v/s f32·laps·pad2(与 netBin 的 i*30 步长严格一致)
    v.setUint8(o,id);o+=1;
    let flags=0;if(r){if(r.finishTime!=null)flags|=1;if(r.started)flags|=2}
    v.setUint8(o,flags);o+=1;
    v.setFloat32(o,c.position.x);o+=4;v.setFloat32(o,c.position.y);o+=4;v.setFloat32(o,c.position.z);o+=4;
    v.setFloat32(o,c.yaw);o+=4;v.setFloat32(o,c.speed);o+=4;
    v.setFloat32(o,r?r.s:0);o+=4;
    v.setUint8(o,r?Math.min(255,r.laps):0);o+=1;
    v.setUint16(o,0);o+=3; // pad 3B 凑满 30
  };
  // 房主自己不是 rivals 条目：按玩家比赛进度合成 s/laps/started，否则客机看到房主恒为负进度
  // （lap-1=已完成圈数；outLap=false 表示已越过起点线开始计圈，与 465 rivalProgress 的口径一致）
  put(game.car,net.id,{s:game.track.samples[game.car.trackIndex].length,laps:Math.max(0,game.race.lap-1),started:!game.race.outLap,finishTime:game.race.playerFin});
  for(const r of list)put(r.car,r.peer,r);
  ws.send(buf);
}
// —— 客机:快照落地 ——
// 时钟 EMA(net.off)对齐房主 perf 时钟;自己的条目(id===net.id)做校正,其余进插值缓冲
function netBin(data){
  if(!net.on||net.role!=='guest'||!game.rivals||!net.fleetReady||net.state!=='racing')return;
  let v;
  try{v=new DataView(data)}catch{return}
  if(v.byteLength<14||v.getUint8(0)!==1||v.getUint8(1)!==1)return;
  const seq=v.getUint16(2),tHost=v.getFloat64(4),n=v.getUint8(13),local=performance.now()/1000;
  if(!n||n>8||v.byteLength!==14+n*30||!Number.isFinite(tHost))return;
  if(net.lastSeq!=null){
    const delta=(seq-net.lastSeq)&65535;
    if(!delta||delta>=32768)return;
  }
  for(let i=0;i<n;i++)for(let j=0;j<6;j++)if(!Number.isFinite(v.getFloat32(16+i*30+j*4)))return;
  net.lastSeq=seq;
  net.off=net.off==null?local-tHost:net.off+((local-tHost)-net.off)*.08;
  for(let i=0;i<n;i++){
    const id=v.getUint8(i*30+14),flags=v.getUint8(i*30+15);
    const x=v.getFloat32(i*30+16),y=v.getFloat32(i*30+20),z=v.getFloat32(i*30+24),
      yaw=v.getFloat32(i*30+28),sp=v.getFloat32(i*30+32),s=v.getFloat32(i*30+36),laps=v.getUint8(i*30+40);
    if(id===net.id){net.corr={x,z,yaw,v:sp};continue} // 自车锚点只存不施:每帧统一施加(见 netGuestFrame 尾)
    const r=game.rivals.list.find(e=>e.peer===id);
    if(!r)continue;
    let b=net.buf.get(id);
    if(!b){b=[];net.buf.set(id,b)}
    b.push({t:tHost,x,y,z,yaw,v:sp,s,laps,fin:!!(flags&1),started:!!(flags&2)});
    if(b.length>40)b.splice(0,b.length-40);
    if((flags&1)&&r.finishTime==null)r.finishTime=game.race.time;
  }
}
// —— 客机:自车校正(速度回拉) ——
// 房主与客机各自模拟同一台车,分歧只有碰撞冲量与掉帧;弹簧-阻尼回拉让半秒内贴合房主权威位,
// 玩家手感不受影响(自车仍由本地物理预测)。>6m(复位错过/换车)直接吸附。
function netCorrect(hx,hz,hyaw,hv,dt){
  const c=game.car;
  if(!c||!game.race||!dt||(game.race.state!=='racing'&&game.race.state!=='countdown'))return;
  const dx=hx-c.position.x,dz=hz-c.position.z,d=Math.hypot(dx,dz);
  if(d>6){ // 大偏差(复位错过/换车):直接吸附
    if(c.rb){c.rb.p[0]+=hx-c.position.x;c.rb.p[2]+=hz-c.position.z}
    c.position.x=hx;c.position.z=hz;
    c.root.position.x=hx;c.root.position.z=hz;
    return;
  }
  if(d<.35||!c.rb)return;
  const hvx=Math.sin(hyaw)*hv,hvz=Math.cos(hyaw)*hv;
  let ax=dx*5+(hvx-c.rb.v[0])*3,az=dz*5+(hvz-c.rb.v[2])*3;
  const am=Math.hypot(ax,az);
  if(am>10){ax*=10/am;az*=10/am}
  c.rb.v[0]+=ax*dt;c.rb.v[2]+=az*dt;
}
// —— 客机:全场插值渲染(480 竞速分支的联机替身,代替 updateRivals) ——
// 120ms 缓冲追房主时钟;弧长/圈数直接取快照(房主权威),名次表用 465 rivalsOrder 原样算。
// 远端车的 rb.v 喂插值导数——本地的车车碰撞解算把它们当运动学刚体,撞上去的本地反馈成立
function netGuestFrame(dt){
  net.dt=dt;
  const rt=performance.now()/1000-(net.off||0)-.12,L=game.track.length;
  for(const r of game.rivals.list){
    if(r.disconnected)continue;
    const c=r.car,b=net.buf.get(r.peer);
    if(!b||!b.length){r.ctl.throttle=0;r.ctl.brake=1;continue} // 还没等到首帧快照:原地刹停
    let i=b.length-1;
    while(i>0&&b[i-1].t>rt)i--;
    const a0=b[Math.max(0,i-1)],a1=b[i],f=a1.t>a0.t?clamp((rt-a0.t)/(a1.t-a0.t),0,1):1;
    const x=a0.x+(a1.x-a0.x)*f,y=a0.y+(a1.y-a0.y)*f,z=a0.z+(a1.z-a0.z)*f;
    const dy=wrapA(a1.yaw-a0.yaw);
    // 运动学影子的刚体要跟着走:rb.p(质心)按建队时的质心-地面点偏移同步平移——
    // 否则 collideCarPair 的接触臂=质心偏移会被放大到几百米,冲量直接爆表;rb.v 喂插值导数(碰撞的动量来源)
    const ox=c.rb?c.rb.p[0]-c.position.x:0,oy=c.rb?c.rb.p[1]-c.position.y:0,oz=c.rb?c.rb.p[2]-c.position.z:0;
    c.position.set(x,y,z);
    c.yaw=a0.yaw+dy*f;
    c.root.position.set(x,y,z);c.root.rotation.y=c.yaw;
    if(c.rb)c.rb.q=qYawA(c.yaw);
    c.speed=a0.v+(a1.v-a0.v)*f;
    const inv=a1.t>a0.t?1/(a1.t-a0.t):0;
    if(c.rb){c.rb.p[0]=x+ox;c.rb.p[1]=y+oy;c.rb.p[2]=z+oz;c.rb.v[0]=(a1.x-a0.x)*inv;c.rb.v[1]=0;c.rb.v[2]=(a1.z-a0.z)*inv}
    const e=b[b.length-1];
    r.s=e.s;r.laps=e.laps;r.started=e.started||e.laps>0;
    if(e.fin&&r.finishTime==null)r.finishTime=game.race.time;
    r.progress=r.started?r.laps*L+r.s:r.s-L;
    const near=game.track.nearest(x,z,c.trackIndex,c.refY!=null?c.refY:y);
    c.trackIndex=near.index;c.distance=near.distance;c.refY=y;
    r.car.updateVisual(dt,r.ctl);
  }
  game.rivals.brainT-=dt;
  if(game.rivals.brainT<=0){game.rivals.brainT=.12;rivalsOrder()}
  if(net.corr)netCorrect(net.corr.x,net.corr.z,net.corr.yaw,net.corr.v,dt); // 自车校正每帧施加(60Hz 弹簧;快照到达只更新锚点)
}
// —— 客机:自车输入上行(7B@30Hz):thr·brk·steer(s8)·手刹·复位计数 ——
// 读 input.state 而不是 car 内部量:手动与自动驾驶(T 切)从这里走同一条上行
function netGuestInput(dt){
  net.inT-=dt;
  if(net.inT>0)return;
  net.inT=.033;
  const ws=net.ws;
  if(!ws||ws.readyState!==1)return;
  const s=game.input.state;
  ws.send(new Uint8Array([2,Math.round(clamp(s.throttle||0,0,1)*255),Math.round(clamp(s.brake||0,0,1)*255),
    Math.round(clamp(s.steer||0,-1,1)*127),s.handbrake?1:0,net.resetSeq&255]));
}
// —— 房主:客机输入落地(中继已前缀 1 字节 peerId) ——
function netBinHost(data){
  let b;
  try{b=new Uint8Array(data)}catch{return}
  if(b.length<7||b[0]!==2)return;
  const peer=b[1],pk=net.ctlIn.get(peer)||{at:0,reset:-1};
  pk.at=performance.now();pk.thr=b[2]/255;pk.brk=b[3]/255;
  pk.steer=((b[4]<<24)>>24)/127; // steer 是 s8:Uint8Array 里负值已回绕,算术移位符号扩展
  pk.hb=!!b[5];pk.reset=b[6];
  net.ctlIn.set(peer,pk);
}
// 房主发送最终名次表，客机收到后结算。
function netSendFinish(rows){netSend({t:'finish',rows});net.state='lobby';renderNetPanel()}
function netEsc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// —— 大厅面板(#quick-net,主菜单真实赛道显示) ——
function netPanelOpen(){const el=$('quick-net');return !!el&&!el.classList.contains('hidden')}
function openNetPanel(){
  bindNet();renderNetPanel();
  const el=$('quick-net');
  el.classList.remove('hidden');
  el.focus({preventScroll:true});
}
function closeNetPanel(){
  const el=$('quick-net');
  if(!el)return;
  if(el.contains(document.activeElement))document.activeElement.blur();
  el.classList.add('hidden');
}
function renderNetPanel(){
  const box=$('net-body');
  if(!box)return;
  bindNet();
  if(!netRelayUrl()){box.innerHTML='<div class="row"><p class="net-hint">'+t('net.hint.noRelay')+'</p></div>';return}
  if(!net.on){
    box.innerHTML='<div class="row"><label>'+t('net.name.label')+'</label><input id="net-name" maxlength="12" value="'+netEsc(netMyName())+'" autocomplete="off" spellcheck="false"></div>'
      +'<div class="row net-btns"><button class="btn primary" data-net="create">'+t('net.create')+'</button></div>'
      +'<div class="row"><label>'+t('net.join.label')+'</label><div class="net-join"><input id="net-code" maxlength="5" placeholder="'+t('net.code')+'" autocomplete="off" spellcheck="false"><button class="btn" data-net="join">'+t('net.join.btn')+'</button></div></div>'
      +(net.status?'<div class="row"><p class="net-hint">'+netEsc(net.status)+'</p></div>':'')
      +(net.err?'<div class="row"><p class="net-err">'+netEsc(net.err)+'</p></div>':'')
      +'<div class="row"><p class="net-hint">'+t('net.hint.lobby')+'</p></div>';
    const nm=$('net-name');
    if(nm)nm.focus({preventScroll:true});
    return;
  }
  const racing=net.state==='racing';
  const rows=net.members.map(m=>'<div class="net-mem"><i style="background:'+rivalColorOf(m.paint)+'"></i><b>'+netEsc(m.name)+(m.id===net.id?t('net.you'):'')+'</b><span>'+netEsc(CAR_SPECS[m.car]?CAR_SPECS[m.car].tag:m.car)+'</span>'+(m.away?'<em>'+t('net.away')+'</em>':m.host?'<em>'+t('net.hostTag')+'</em>':'')+'</div>').join('');
  let body='<div class="row"><label>'+t('net.code')+'</label><b class="net-code">'+netEsc(net.code)+'</b><p class="net-hint">'+t('net.hint.code')+'</p></div>'
    +'<div class="row"><label>'+t('net.drivers',{n:net.members.length})+'</label>'+rows+'</div>';
  if(net.role==='host'){
    body+=racing
      ?'<div class="row net-btns"><p class="net-hint">'+t('net.hint.racingHost')+'</p><button class="btn" data-net="leave">'+t('net.dissolve')+'</button></div>'
      :'<div class="row net-btns"><button class="btn primary" data-net="start">'+t('net.start',{label:netLapsLabel()})+'</button><button class="btn" data-net="leave">'+t('net.dissolve')+'</button></div>';
  }else{
    body+='<div class="row net-btns">'+(racing?'<p class="net-hint">'+t('net.hint.racing')+'</p>':'<p class="net-hint">'+t('net.waitHost')+'</p>')+'<button class="btn" data-net="leave">'+t('net.leave')+'</button></div>';
  }
  box.innerHTML=(net.recovering?'<p class="net-hint">'+t('net.recovering')+'</p>':'')+body;
}
// 开赛按钮上带一圈数/AI 摘要(房主的「比赛 · AI 对手」设置在这里生效:圈数直接用,补位数=对手数-已有人)
function netLapsLabel(){
  const humans=Math.max(0,net.members.length-1);
  const fill=clamp(Math.min(settings.raceOpp||0,7-humans),0,7);
  return t('net.laps',{n:clamp(Math.round(settings.raceLaps||3),1,9)})+(fill?t('net.aiFill',{n:fill}):t('net.humansOnly'));
}
function bindNet(){
  const el=$('quick-net');
  if(!el||el.dataset.bound)return;
  el.dataset.bound='1';
  el.addEventListener('click',e=>{
    const b=e.target.closest('[data-net]');
    if(!b)return;
    const a=b.dataset.net;
    if(a==='close')closeNetPanel();
    else if(a==='create')netCreate();
    else if(a==='join')netJoin($('net-code')?.value||'');
    else if(a==='start')netStartRace();
    else if(a==='leave')netLeave();
  });
  el.addEventListener('input',e=>{
    if(e.target.id==='net-name'){settings.netName=e.target.value.slice(0,12);saveSettings()}
  });
  el.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.id==='net-code'){e.preventDefault();netJoin(e.target.value)}
  });
}
function netCreate(){
  if(!game.stageDef||!game.stageDef.real){net.err=t('net.realStageOnly');renderNetPanel();return}
  netConnect(()=>netSend(Object.assign({t:'create',canResume:true,stage:game.stageDef.id,tag:game.stageDef.tag,name:netMyName(),car:settings.car},netPhys())));
}
function netJoin(code){
  const c=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(c.length!==5){net.err=t('net.badCode');renderNetPanel();return}
  netConnect(()=>netSend(Object.assign({t:'join',canResume:true,code:c,name:netMyName(),car:settings.car},netPhys())));
}
function netSync(){if(net.on&&net.role&&game.race&&game.race.state!=='racing'&&game.race.state!=='countdown')netSend(Object.assign({t:'sync',name:netMyName(),car:settings.car},netPhys()))}
function netLeave(){
  netSend({t:'leave'});
  const was=net.on;
  netTeardown();
  if(was)renderNetPanel();
}
