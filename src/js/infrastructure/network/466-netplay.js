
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
  buf:new Map(),ctlIn:new Map(),off:null,dt:1/60,seq:0,sendT:0,inT:0,resetSeq:0,err:'',status:'',
  challenge:null};
function netV2Enabled(){return typeof params!=='undefined'&&params.get('roomV2')==='1'}
function netSite(){return window.WELLINGTON_HD?'nz':window.WEB_SITE==='japan'?'japan':'main'}
function netDescriptor(stage,mode){
  // Source revision and map package revisions must agree before taking a seat.
  const packages=Object.entries(window.CITY_WEB_PACKS||{}).filter(([name])=>mode==='road'&&
    (name.includes('wellington')||name==='nz-streets'||name==='nz-trunk')).sort();
  let hash=2166136261;
  for(const ch of JSON.stringify([window.BUILD?.hash,stage,packages,CAR_ORDER]))
    hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  return {v:2,mode,stage,site:netSite(),region:mode==='road'?'wellington':'',
    build:(window.BUILD?.hash||'local')+'.'+(hash>>>0).toString(16)};
}
function netRoomCommand(type,fields={}){
  if(!net.roomV2||net.recovering)return;
  netSend({t:type,version:net.version,round:net.preparing?.round??net.pl?.round,build:net.roomV2.build,...fields});
}
function netLocalOptions(road){
  const weather=(['dry','wet','cloudy','rain'].includes(settings.weather)||road&&settings.weather==='live')?settings.weather:'dry';
  // 房主设置里的"指定时刻"原样带进房间：房间的时段由房主决定。
  const time=settings.daylight==='custom'&&Number.isFinite(settings.daylightAt)?'custom':
    ['day','night','dusk','dawn'].includes(settings.daylight)||road&&['live','cycle'].includes(settings.daylight)?settings.daylight:
    road&&settings.traffic==='live'?'live':'day';
  const timeAt=time==='custom'?{timeAt:Math.round(settings.daylightAt)}:{};
  return road?{time,...timeAt,weather,traffic:settings.traffic==='live'?'auto':settings.traffic||'auto',meeting:'lambton'}
    :{time,...timeAt,weather,ai:settings.raceOpp||0,laps:settings.raceLaps||3,skill:settings.raceSkill||'amateur'};
}
function netV2Start(){
  if(!net.members.length||!net.members.every(p=>p.ready&&!p.away)||net.pendingStart)return;
  const count=Math.min(net.config.ai||0,8-net.members.length);
  const base=CAR_ORDER.indexOf(settings.car);
  const ai=Array.from({length:count},(_,i)=>({type:CAR_ORDER[(base+i+1)%CAR_ORDER.length],
    name:RIVAL_NAMES[i%RIVAL_NAMES.length]}));
  net.pendingStart=true;
  netRoomCommand('prepare',{ai});
  renderNetPanel();
}
async function netPrepare(message){
  net.preparing=message;
  net.pendingStart=false;
  net.state='loading';
  net.err='';
  const current=()=>net.preparing===message&&(message.boarding||net.version===message.version);
  const loading=resource=>{if(current()&&!message.boarding)netRoomCommand('loading',{resource})};
  renderNetPanel();
  try{
    const stage=STAGES.find(s=>s.id===message.stage);
    if(!stage||!stageAvailable(stage))throw Error('map');
    if(stage.cityMap&&game.stageDef.id!==stage.id){
      loading('map');
      await prepareStageMap(stage);
      if(!current())return;
    }
    if(!netGotoStage(message.stage))throw Error('map');
    const me=message.slots.find(s=>s.id===net.id);
    if(!me||me.type!==settings.car||message.slots.some(s=>!CAR_SPECS[s.type]))throw Error('car');
    if(game.prewarmer&&!game.track.roam){
      loading('cars');
      if(!await game.prewarmer.warm(message.slots.map(s=>s.type)))throw Error('cars');
    }
    if(message.room.mode==='road'){
      loading('road');
      await prepareRoadWorld(message,current);
    }
    if(current()){
      if(message.boarding){
        net.boarding.ready=true;
        tryRoadBoarding();
      }else netRoomCommand('loaded');
    }
  }catch(error){
    if(!current())return;
    console.warn('Room loading',error);
    loading(String(error.message||'map').slice(0,40));
    net.err=t('net.loadFailed');
    renderNetPanel();
  }
}
function netResetPrepare(){
  net.preparing=net.slow=null;
  net.pendingStart=false;
}
function netApplyLobby(message){
  if(!message.room||message.t==='inspection')return;
  if(message.version<net.version)return;
  net.roomV2=message.room;
  net.config=message.config;
  net.challenge=message.room.challenge??null;
  const w=game.roadWorld;
  if(w&&net.challenge&&net.challenge.revision>(w.challenge?.revision??0))
    roadChallengeApply(w,net.challenge);
  net.version=message.version;
  if(!game.roadWorld||message.state==='lobby')roomEnvironment(message);
  if(message.state==='lobby'){
    if(net.roadPlan)clearRoadWorld();
    netResetPrepare();
  }
  if(message.list)net.members=message.list;
}
function netRelayUrl(){
  const q=params.get('relay');
  if(q)return q;
  const base=typeof window.NET_RELAY==='string'&&window.NET_RELAY?localSiteUrl(window.NET_RELAY):(location.protocol.indexOf('http')===0?location.origin:'');
  return base?base.replace(/^http/,'ws')+'/ws':null;
}
function netMyName(){return (settings.netName||t('net.defaultName')).replace(/\s+/g,' ').trim().slice(0,12)||t('net.defaultName')}
// 物理口径随人走:驾驶模式(手动/自动)与 ESC/TC/ABS 档位进房时上报,房主建队时落到该成员的
// 条目上(r.netAssists)——副本替他跑物理时同口径,否则手动车按自动变速箱跑,轨迹系统性偏
function netPhys(){return RallyRuntime.drivingAssists(settings,!(demo&&demo.on),game.car)}
function netSend(o){if(net.ws&&net.ws.readyState===1)net.ws.send(JSON.stringify(o))}
function netMenuPause(paused){
  if(!net.on||net.state!=='racing'||net.recovering)return;
  if(game.roadWorld){
    if(paused&&net.role==='guest'&&!game.roadWorld.observing)netSendInput({brake:1},true);
    return;
  }
  if(net.role==='host')netSend({t:'hostPause',paused,round:net.pl?.round});
  else if(net.role==='guest'){
    net.inT=0;
    if(paused)netSendInput({brake:90/255},true);
  }
}
function netSetHostPaused(paused){
  if(net.roomV2?.mode==='road'){
    if(game.roadWorld)game.roadWorld.clock.paused=paused;
    if(net.boarding)net.boarding.paused=paused;
    roadMenuState(paused);
  }else if(net.role!=='guest')return;
  if(paused===net.hostPaused)return;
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
    if(reconnect)netSend({...net.roomV2,t:'resume',ticket:net.ticket,id:net.id,code:net.code});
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
    if(net.role==='host')netBinHost(bin);
    else if(net.roomV2?.mode==='road')receiveRoadFrame(bin);
    else netBin(bin);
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
    if(game.roadWorld)roadBreak(game.roadWorld);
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
  const road=!!game.roadWorld;
  netTeardown();
  if(road){
    game.input?.release?.();
    showHome();
    openNetPanel();
  }
  net.err=reason;
  game.race?.message(reason,3);
  renderNetPanel();
}
function netTeardown(){
  net.boarding=null;
  if(net.roadPlan||game.roadWorld)clearRoadWorld();
  clearTimeout(net.retryTimer);
  const ws=net.ws;
  net.ws=null;
  if(ws)try{ws.close(1000)}catch{}
  netSetHostPaused(false);
  net.on=false;net.role=null;net.code='';net.id=0;net.paint=0;net.hostId=0;net.state='lobby';
  net.members=[];net.pl=null;net.fleetReady=false;net.buf.clear();net.ctlIn.clear();
  net.off=null;net.seq=0;net.sendT=0;net.inT=0;net.err='';net.status='';
  net.corr=net.lastSeq=net.ticket=net.retryTimer=null;
  net.recovering=net.hostAway=net.hostPaused=false;
  net.retry=net.deadline=0;
  if(net.roomV2)exitRoomEnvironment();
  net.roomV2=net.inspection=net.config=null;
  net.version=0;net.challenge=null;
  netResetPrepare();
}
// —— 控制面(文本帧) ——
function netMsg(m){
  if(m.room&&m.t!=='inspection'&&m.version<net.version)return;
  if(m.room?.handover===1&&m.t!=='inspection'&&m.room.hostTerm<(net.roomV2?.hostTerm??0))return;
  const was=net.config; // 时段/天气改没改，要和确认前的房间配置比
  netApplyLobby(m);
  switch(m.t){
    case 'hostSave':roadReceiveStandby(m);break;
    case 'hostSaved':roadStandbyReceipt(m);break;
    case 'hostChanged':roadHostChanged(m);break;
    case 'inspection':{
      net.inspection=m;
      if(m.room){
        if(m.room.site!==netSite()){
          net.redirect=roomLink(m.code,m.stage,m.room.site);
          netLost(t('net.noStageHere',{id:m.stage}));return;
        }
        if(!netV2Enabled()||m.room.mode==='road'&&params.get('roadRoom')!=='1'){
          netLost(t('net.versionMismatch'));return;
        }
        const desc=netDescriptor(m.stage,m.room.mode);
        if(desc.site!==m.room.site||!STAGES.some(s=>s.id===m.stage&&stageAvailable(s))){
          netLost(t('net.noStageHere',{id:m.stage}));return;
        }
        if(desc.build!==m.room.build){netLost(t('net.versionMismatch'));return}
        netSend({...desc,t:'join',canResume:true,code:m.code,name:netMyName(),car:settings.car,...netPhys()});
      }else netSend({t:'join',canResume:true,code:m.code,name:netMyName(),car:settings.car,...netPhys()});
      break;
    }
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
      if(m.ticket)net.ticket=m.ticket;
      if(m.start?.room?.mode==='road'&&net.role==='host'&&(!game.roadWorld||game.roadWorld.clock.round!==m.start.round)){
        netSend({t:'leave',reason:'lostWorld'});netLost(t('net.worldLost'));break;
      }
      if(game.roadWorld&&m.start){
        if(net.role==='host')roadResync(game.roadWorld);
        else if(!m.pending)netRoomCommand('roadBase');
      }else if(net.roomV2&&net.role==='host')restoreRoomSurface();
      if(m.start?.room?.mode==='road'&&m.pending){
        if(game.roadWorld?.observing){
          game.roadWorld.confirmedBase=0;
          game.roadWorld.reader.needsBase=true;
          netRoomCommand('roadBase');
        }else beginRoadBoarding(m);
      }else if(net.role==='guest'&&m.finish&&net.fleetReady)netMsg(m.finish);
      else if(net.role==='guest'&&m.start&&(!net.fleetReady||game.race?.state==='finished'||m.start.round!==net.pl?.round))netMsg(m.start);
      else if(net.role==='host'&&m.state==='racing'&&game.race?.finalRows)netSendFinish(game.race.finalRows);
      else game.race?.message(t('net.resumed'),2);
      if(net.state==='racing'){
        const paused=game.race?.state==='paused';
        if(net.role==='guest'||game.roadWorld)netSetHostPaused(m.paused===true);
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
      if(m.start?.room?.mode==='road')beginRoadBoarding(m);
      else if(!m.room)netGotoStage(m.stage);
      renderNetPanel();break;
    case 'members':{
      if(m.room?.handover===1){
        if(m.room.hostId&&m.room.hostId!==net.hostId)roadHostChanged({...m,hostId:m.room.hostId});
        const w=game.roadWorld;
        if(w&&!w.host&&!w.promoting&&net.id!==m.room.standbyId)w.standby=w.decoding=null;
      }
      if(net.roomV2&&net.role==='host'&&net.state==='racing'&&
        net.lastAway?.some(id=>m.list.some(p=>p.id===id&&!p.away)))restoreRoomSurface();
      net.lastAway=m.list.filter(p=>p.away).map(p=>p.id);
      net.members=m.list||[];net.state=m.state||net.state;
      const hostAway=!!net.members.find(p=>p.host)?.away;
      if(net.role==='guest'&&hostAway!==net.hostAway){
        net.hostAway=hostAway;
        if(hostAway&&game.roadWorld)roadBreak(game.roadWorld);
        net.off=net.corr=net.lastSeq=null;
        net.buf.clear();
        game.race?.message(hostAway?t('net.hostReconnecting'):t('net.hostBack'),hostAway?15:2);
      }
      for(const p of net.members)if(p.away)net.ctlIn.delete(p.id);
      if(game.roadWorld)roadMemberUpdate(game.roadWorld);
      if(game.roadWorld?.host)roadSaveStandby(game.roadWorld);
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
    case 'removed':netLost(t('net.removed'));break;
    case 'residentRows':{
      const w=game.roadWorld;
      if(w?.resident&&w.host&&w.clock.round===m.round&&net.environment.traffic!=='off')
        game.traffic?.receiveResidents?.(m.rows,m.seconds,m.extensions);
      break;
    }
    case 'environment':
      if(game.roadWorld&&m.round===net.pl?.round){
        const w=game.roadWorld;
        if(w.climate.schedule(m)){
          w.sendBase=true;
          roadMenuState(net.hostPaused);
          // 行驶路径没有 syncSettings：时段高亮与指定时刻框跟着确认值刷新
          syncChoice('daylight',lightMode());
          syncDaylightCustom();
          // 只改了时段（天气模式照旧，含改到另一个指定时刻）：预告的是时刻切换，不是天气
          const timeOnly=(m.config.time!==was?.time||m.config.time==='custom'&&m.config.timeAt!==was?.timeAt)&&
            m.config.weather===was?.weather;
          game.race.message(t(timeOnly?'net.changeTime':'net.changeNotice',{condition:roomWeatherLabel(m.config.weather)}),3);
        }
      }
      break;
    case 'roadReady':
    case 'roadMeet':
      if(game.roadWorld?.host&&m.round===net.pl?.round)queueRoadArrival(game.roadWorld,m);
      break;
    case 'roadChallengeState':
      if(m.round!==net.pl?.round||!m.challenge)break;
      net.challenge=m.challenge;
      if(game.roadWorld){
        roadChallengeApply(game.roadWorld,m.challenge);
        roadMenuState(net.hostPaused);
      }
      break;
    case 'roadBase':
      if(game.roadWorld?.host&&m.round===net.pl?.round)roadResync(game.roadWorld,m.id);
      break;
    case 'prepare':netPrepare(m);break;
    case 'rubber':if(net.roomV2)receiveRoomSurface(m);break;
    case 'loadTimeout':
      if(m.round===net.preparing?.round){
        net.slow=m.missing;
        renderNetPanel();
      }
      break;
    case 'err':
      if(net.recovering){netLost(t('net.cannotResume'));break}
      net.pendingStart=false;
      net.err=m.reason?tOr('net.error.'+m.reason,m.m||t('net.serverDenied')):m.m||t('net.serverDenied');
      if(!net.role){netLost(net.err);break}
      if(m.state)net.state=m.state;
      net.status='';renderNetPanel();break;
    case 'hostPause':
      if(net.state==='racing'||net.boarding)netSetHostPaused(m.paused===true);
      break;
    case 'start': // 房主建队载荷原样落地:同一份 slots 在两端建出同一个发车格
      if(m.room&&m.round===net.pl?.round&&net.fleetReady)break;
      netResetPrepare();
      netSetHostPaused(false);
      net.state='racing';net.pl=m;net.fleetReady=false;net.laps=m.laps||3;
      if(m.stage&&m.stage!==game.stageDef.id)netGotoStage(m.stage);
      if(m.room?.mode==='road'){
        net.resetSeq=net.inputSeq=0;
        net.ctlIn.clear();
      }else if(m.room)startRoomSurface();
      if(game.race)game.race.start();
      break;
    case 'finish':
      if(net.roomV2?.mode==='road'){
        net.boarding=null;
        netResetPrepare();
        clearRoadWorld();
        net.fleetReady=false;
        game.race.state='title';
        menuShow('home');
        openNetPanel();
      }
      netSetHostPaused(false);
      if(net.role==='guest'&&game.race&&Array.isArray(m.rows)&&m.rows.length)game.race.finishRace(m.rows);
      net.state='lobby';renderNetPanel();
      break;
    case 'closed':{
      if(game.roadWorld){
        netLost(t(m.reason==='timeout'?'net.hostTimeout':m.reason==='lostWorld'?'net.worldLost':'net.roomClosed'));
        break;
      }
      const was=net.on;netTeardown();
      if(was){
        net.err=t(m.reason==='timeout'?'net.hostTimeout':m.reason==='lostWorld'?'net.worldLost':m.reason==='left'?'net.hostLeftRace':'net.roomClosed');
        if(game.race&&game.race.state==='racing')game.race.message(m.reason?net.err:t('net.hostLeftRace'),4);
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
  if(net.roomV2)return netV2Start();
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
    const r=rivalEntry(s.type,rivalColorOf(s.paint,s.ai?s.type:null),s.name,s.ai);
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
  net.inputSeq=net.resetSeq=net.sendT=net.inT=0;
  net.buf.clear();net.ctlIn.clear();
  rivalsGrid();
  if(game.ghost)game.ghost.root.visible=false;
  return true;
}
// —— 房主:把某台远端玩家的输入直写 controls(465 rivalDrive 的联机替身) ——
// 输入断流 1.5s → 松油滑行刹停(掉线保护);R 键复位由客机上行 resetSeq,房主对齐同一步
function netHostDrive(r,dt){
  const c=r.car,pk=net.ctlIn.get(r.peer);
  if(!pk||pk.menu||performance.now()-pk.at>1500){
    r.ctl.steer=0;r.ctl.throttle=0;r.ctl.brake=.35;r.ctl.handbrake=false;r.ctl.reverseRequest=false;
  }
  else{
    r.ctl.steer=pk.steer;r.ctl.throttle=pk.thr;r.ctl.brake=pk.brk;r.ctl.handbrake=pk.hb;
    if(net.roomV2){
      r.netAssists=pk.assists;
      r.ctl.digitalSteer=pk.digitalSteer;r.ctl.digitalThrottle=pk.digitalThrottle;
      r.ctl.reverseRequest=pk.reverseRequest;r.ctl.lean=pk.lean;r.ctl.motoAid=pk.motoAid;
      if(pk.manual)r.ctl.brake=c.brakePedal=stepBrakePressure(c.brakePedal||0,pk.brk,dt);
    }else delete r.ctl.reverseRequest;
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
  const length=14+n*30;
  const buf=new ArrayBuffer(length+(net.roomV2?8:0)),v=new DataView(buf);
  v.setUint8(0,net.roomV2?2:1);v.setUint8(1,1);
  if(net.roomV2){v.setUint32(length,net.pl.round);v.setUint32(length+4,Math.round(game.race.time*1000))}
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
  if(v.byteLength<14||v.getUint8(0)!==(net.roomV2?2:1)||v.getUint8(1)!==1)return;
  const seq=v.getUint16(2),tHost=v.getFloat64(4),n=v.getUint8(13),local=performance.now()/1000;
  const length=14+n*30;
  if(!n||n>8||v.byteLength!==length+(net.roomV2?8:0)||!Number.isFinite(tHost))return;
  if(net.roomV2&&v.getUint32(length)!==net.pl?.round)return;
  if(net.lastSeq!=null){
    const delta=(seq-net.lastSeq)&65535;
    if(!delta||delta>=32768)return;
  }
  for(let i=0;i<n;i++)for(let j=0;j<6;j++)if(!Number.isFinite(v.getFloat32(16+i*30+j*4)))return;
  net.lastSeq=seq;
  if(net.roomV2&&v.getUint8(12)===1){
    const hostTime=v.getUint32(length+4)/1000;
    if(Math.abs(game.race.time-hostTime)>.15&&game.race.state==='racing')game.race.time=hostTime;
  }
  net.off=net.off==null?local-tHost:net.off+((local-tHost)-net.off)*.08;
  for(let i=0;i<n;i++){
    const id=v.getUint8(i*30+14),flags=v.getUint8(i*30+15);
    const x=v.getFloat32(i*30+16),y=v.getFloat32(i*30+20),z=v.getFloat32(i*30+24),
      yaw=v.getFloat32(i*30+28),sp=v.getFloat32(i*30+32),s=v.getFloat32(i*30+36),laps=v.getUint8(i*30+40);
    if(id===net.id){net.corr={x,y,z,yaw,v:sp,age:0};continue} // 自车锚点只存不施:每帧统一施加(见 netGuestFrame 尾)
    const r=game.rivals.list.find(e=>e.peer===id);
    if(!r)continue;
    let b=net.buf.get(id);
    if(!b){b=[];net.buf.set(id,b)}
    b.push({t:tHost,x,y,z,yaw,v:sp,s,laps,fin:!!(flags&1),started:!!(flags&2)});
    if(b.length>40)b.splice(0,b.length-40);
    if((flags&1)&&r.finishTime==null)r.finishTime=game.race.time;
  }
}
// Correct the entire pose after a reset. Moving the chassis alone leaves a
// mismatched yaw and kinetic energy that push the driver away again.
function netCorrect(hx,hz,hyaw,hv,dt,hy){
  const c=game.car;
  if(!c||!game.race||!dt||(game.race.state!=='racing'&&game.race.state!=='countdown'))return;
  const dx=hx-c.position.x,dz=hz-c.position.z,d=Math.hypot(dx,dz);
  const dy=hy==null?0:hy-c.position.y,angle=wrapA(hyaw-c.yaw);
  const hvx=Math.sin(hyaw)*hv,hvz=Math.cos(hyaw)*hv,rb=c.rb;
  if(d>5||Math.abs(dy)>2||Math.abs(angle)>1.3){
    if(rb){
      rb.p[0]+=dx;rb.p[1]+=dy;rb.p[2]+=dz;
      rb.q=qMul(qYawA(angle),rb.q);
      rb.v[0]=hvx;rb.v[1]=0;rb.v[2]=hvz;
      rb.w.fill(0);
    }
    c.position.x=hx;c.position.z=hz;
    if(hy!=null)c.refY=c.position.y=hy;
    c.root.position.x=hx;c.root.position.y=c.position.y;c.root.position.z=hz;
    c.yaw=hyaw;c.speed=hv;c.lateral=c.yawRate=0;
    c.velocity?.set(hvx,0,hvz);
    if(c.wheels&&c.wheelOmega)for(let i=0;i<c.wheelOmega.length;i++)
      c.wheelOmega[i]=hv/c.wheels[c.spec.bike?i>>1:i].rolling;
    return;
  }
  if(!rb)return;
  // A bounded critically damped correction preserves normal tyre movement.
  const blend=1-Math.exp(-dt*8);
  if(Math.abs(angle)>.02){
    const turn=angle*blend;
    c.yaw+=turn;
    rb.q=qMul(qYawA(turn),rb.q);
  }
  if(d<.15&&Math.abs(c.speed-hv)<.8)return;
  let ax=dx*36+(hvx-rb.v[0])*12,az=dz*36+(hvz-rb.v[2])*12;
  const am=Math.hypot(ax,az);
  if(am>35){ax*=35/am;az*=35/am}
  rb.v[0]+=ax*dt;rb.v[2]+=az*dt;
  if(game.roadWorld){
    // Keep the controller and tyres on the same velocity as the predicted
    // rigid body. A correction to the chassis alone looks like a skid.
    const dv=(ax*Math.sin(c.yaw)+az*Math.cos(c.yaw))*dt;
    c.speed+=dv;
    c.velocity?.set(...rb.v);
    if(c.wheels&&c.wheelOmega)for(let i=0;i<c.wheelOmega.length;i++){
      const r=c.wheels[c.spec.bike?i>>1:i]?.rolling;
      if(r>0)c.wheelOmega[i]+=dv/r;
    }
  }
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
  if(net.corr){
    const p=net.corr,travel=p.v*Math.min(.10,p.age);
    if(p.age<.25)netCorrect(p.x+Math.sin(p.yaw)*travel,p.z+Math.cos(p.yaw)*travel,p.yaw,p.v,dt,p.y);
    p.age+=dt;
  }
}
// Original input stays 6 bytes. V2 carries the round, sequence number and
// control intent. A menu brake must never engage reverse when the car stops.
function netSendInput(s,menu=false){
  const ws=net.ws;
  if(!ws||ws.readyState!==1)return;
  const data=new Uint8Array(net.roomV2?16:6);
  data.set([2,Math.round(clamp(s.throttle||0,0,1)*255),Math.round(clamp(s.brake||0,0,1)*255),
    Math.round(clamp(s.steer||0,-1,1)*127),s.handbrake?1:0,net.resetSeq&255]);
  if(net.roomV2){
    const v=new DataView(data.buffer);
    v.setUint32(6,net.pl.round);
    net.inputSeq=((net.inputSeq||0)+1)&65535;
    v.setUint16(10,net.inputSeq);
    const w=game.roadWorld;
    if(w&&!w.host){
      w.sentInputs.set(net.inputSeq,w.predict.tick);
      if(w.sentInputs.size>64)w.sentInputs.delete(w.sentInputs.keys().next().value);
    }
    data[12]=(s.digitalSteer?1:0)|(s.reverseRequest?2:0)|(menu?4:0)|(!demo.on?8:0)|
      (settings.motoAid?16:0)|(s.digitalThrottle?32:0);
    data[13]=Math.round(clamp(s.lean?.x||0,-1,1)*127);
    data[14]=Math.round(clamp(s.lean?.y||0,-1,1)*127);
    data[15]=(settings.esc&3)|((settings.tc&3)<<2)|(settings.abs!==false?16:0)|(game.car?.rsDrift?32:0);
  }
  ws.send(data);
}
function netGuestInput(dt){
  net.inT-=dt;
  if(net.inT>0)return;
  net.inT=.033;
  netSendInput(game.input.state);
}
function netBinHost(data){
  let b;
  try{b=new Uint8Array(data)}catch{return}
  if(b.length!==(net.roomV2?17:7)||b[1]!==2||net.state!=='racing')return;
  const peer=b[0];
  if(peer===net.id||!net.members.some(m=>m.id===peer&&!m.away))return;
  const pk=net.ctlIn.get(peer)||{at:0,reset:-1};
  if(net.roomV2){
    const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
    if(v.getUint32(7)!==net.pl?.round)return;
    const seq=v.getUint16(11),delta=(seq-pk.seq)&65535;
    if(pk.seq!=null&&(!delta||delta>=32768))return;
    pk.seq=seq;
    pk.digitalSteer=!!(b[13]&1);
    pk.reverseRequest=!!(b[13]&2);
    pk.menu=!!(b[13]&4);
    pk.manual=!!(b[13]&8);
    pk.motoAid=!!(b[13]&16);
    pk.digitalThrottle=!!(b[13]&32);
    pk.lean={x:clamp(v.getInt8(14)/127,-1,1),y:clamp(v.getInt8(15)/127,-1,1)};
    pk.assists={manual:pk.manual,esc:pk.manual?b[16]&3:3,tc:pk.manual?(b[16]>>2)&3:3,abs:!!(b[16]&16),rsDrift:!!(b[16]&32)};
  }
  pk.at=performance.now();pk.thr=b[2]/255;pk.brk=b[3]/255;
  pk.steer=clamp(((b[4]<<24)>>24)/127,-1,1);
  pk.hb=!!b[5];pk.reset=b[6];
  net.ctlIn.set(peer,pk);
}
// 房主发送最终名次表，客机收到后结算。
function netSendFinish(rows){netSend({t:'finish',round:net.pl?.round,rows});if(!net.roomV2)net.state='lobby';renderNetPanel()}
function netEsc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// —— 大厅面板(#quick-net,主菜单真实赛道显示) ——
function netPanelOpen(){const el=$('quick-net');return !!el&&!el.classList.contains('hidden')}
let netPanelOpener=null;
function openNetPanel(opener=document.activeElement){
  netPanelOpener=opener;
  bindNet();renderNetPanel();
  const el=$('quick-net');
  el.classList.remove('hidden');
  for(const id of ['home-screen','finish-screen'])$(id).inert=true;
  const entry=game.input?.usingPad&&el.querySelector('#net-body :is(input,select,button):enabled');
  (entry||el).focus({preventScroll:true});
  el.scrollTop=0;
}
function closeNetPanel(){
  const el=$('quick-net');
  if(!el)return;
  const wasOpen=netPanelOpen();
  if(el.contains(document.activeElement))document.activeElement.blur();
  el.classList.add('hidden');
  for(const id of ['home-screen','finish-screen'])if($(id))$(id).inert=false;
  const opener=netPanelOpener;netPanelOpener=null;
  if(wasOpen&&opener?.isConnected&&opener.getClientRects().length)opener.focus({preventScroll:true});
}
function renderNetPanel(){
  const box=$('net-body');
  if(!box)return;
  bindNet();
  if(!netRelayUrl()){box.innerHTML='<div class="row"><p class="net-hint">'+t('net.hint.noRelay')+'</p></div>';return}
  if(netV2Enabled()&&(!net.role||net.roomV2))return renderRoomLobby(box);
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
  const rows=net.members.map(m=>'<div class="net-mem"><i style="background:'+rivalColorOf(m.paint)+'"></i><b>'+netEsc(m.name)+(m.id===net.id?t('net.you'):'')+'</b><span>'+netEsc(tOr('car.'+m.car+'.tag',CAR_SPECS[m.car]?CAR_SPECS[m.car].tag:m.car))+'</span>'+(m.away?'<em>'+t('net.away')+'</em>':m.host?'<em>'+t('net.hostTag')+'</em>':'')+'</div>').join('');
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
    if(netV2Enabled()&&roomLobbyClick(a,b))return;
    if(a==='close')closeNetPanel();
    else if(a==='create')netCreate();
    else if(a==='join')netJoin($('net-code')?.value||'');
    else if(a==='start')netStartRace();
    else if(a==='leave')netLeave();
  });
  el.addEventListener('change',e=>{if(netV2Enabled())roomLobbyChange(e.target)});
  el.addEventListener('input',e=>{
    if(e.target.id==='net-code')net.codeInput=e.target.value;
    if(e.target.id==='net-name'){settings.netName=e.target.value.slice(0,12);saveSettings()}
  });
  el.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.id==='net-code'){e.preventDefault();e.stopPropagation();netJoin(e.target.value)}
  });
}
function netCreate(){
  if(netV2Enabled()){
    net.redirect='';
    const stage=STAGES.find(s=>s.id===$('net-stage')?.value)||game.stageDef;
    const road=stage?.id==='nz-wellington'&&params.get('roadRoom')==='1';
    if(!stage?.real&&!road){net.err=t('net.realStageOnly');renderNetPanel();return}
    const desc=netDescriptor(stage.id,road?'road':'race');
    netConnect(()=>netSend({...desc,t:'create',config:netLocalOptions(road),stageTag:stage.tag,canResume:true,
      handover:road?1:undefined,capacity:road?4:8,name:netMyName(),car:settings.car,...netPhys()}));
    return;
  }
  if(!game.stageDef||!game.stageDef.real){net.err=t('net.realStageOnly');renderNetPanel();return}
  netConnect(()=>netSend(Object.assign({t:'create',canResume:true,stage:game.stageDef.id,tag:game.stageDef.tag,name:netMyName(),car:settings.car},netPhys())));
}
function netJoin(code){
  const c=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(c.length!==5){net.err=t('net.badCode');renderNetPanel();return}
  if(netV2Enabled()){net.codeInput=c;net.redirect='';netConnect(()=>netSend({t:'inspect',code:c}));return}
  netConnect(()=>netSend(Object.assign({t:'join',canResume:true,code:c,name:netMyName(),car:settings.car},netPhys())));
}
function netSync(){if(net.roomV2&&net.state==='racing')return;if(net.on&&net.role&&game.race&&game.race.state!=='racing'&&game.race.state!=='countdown')netSend(Object.assign({t:'sync',version:net.roomV2?net.version:undefined,name:netMyName(),car:settings.car},netPhys()))}
function netLeave(){
  if(!game.roadWorld?.host||!roadSaveStandby(game.roadWorld,true))netSend({t:'leave'});
  const was=net.on;
  netTeardown();
  if(was)renderNetPanel();
}
