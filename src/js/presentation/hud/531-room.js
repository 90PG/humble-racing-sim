// Room state shown here always comes from a relay acknowledgement.
function roomStageName(stage){
  return stage.id==='nz-wellington'?t('net.road'):tOr('stage.'+stage.id+'.name',stage.name);
}
function roomLink(code,stage,site=netSite()){
  const target=site===netSite()?location.origin:localSiteUrl((window.WORLD_SITES||[]).find(s=>s.id===site)?.url);
  if(!target||!/^https?:/.test(target))return '';
  const url=new URL(target);
  url.searchParams.set('roomV2','1');
  url.searchParams.set('room',code);
  url.searchParams.set('stage',stage);
  if(stage==='nz-wellington')url.searchParams.set('roadRoom','1');
  return url.href;
}
function roomOptions(values,selected,label=v=>v){
  return values.map(v=>'<option value="'+netEsc(v)+'"'+(selected===v?' selected':'')+'>'+netEsc(label(v))+'</option>').join('');
}
function roomButton(action,key,disabled=false,extra=''){
  return '<button class="btn'+(['start','create','ready'].includes(action)?' primary':'')+'" data-net="'+action+'" '+
    (disabled?'disabled ':'')+extra+'>'+t(key)+'</button>';
}
function roomWelcome(){
  const stages=STAGES.filter(s=>stageAvailable(s)&&
    (s.real&&siteStageOk(s)||s.id==='nz-wellington'&&netSite()==='nz'&&params.get('roadRoom')==='1'));
  const selected=net.stageChoice||STAGES[homeStage]?.id||game.stageDef.id;
  const code=(net.codeInput??params.get('room')??'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
  const busy=!!(net.status||net.ws);
  return '<div class="row"><label for="net-name">'+t('net.name.label')+'</label>'+
    '<input id="net-name" maxlength="12" value="'+netEsc(netMyName())+'" autocomplete="off"></div>'+
    '<div class="row"><label for="net-code">'+t('net.join.label')+'</label><div class="net-join">'+
    '<input id="net-code" maxlength="5" value="'+code+'" placeholder="'+t('net.code')+'" autocomplete="off" spellcheck="false">'+
    roomButton('join','net.join.btn',busy)+'</div><p class="net-hint">'+t('net.joinHint')+'</p>'+
    (net.redirect?'<a class="btn" href="'+netEsc(net.redirect)+'">'+t('net.openSite')+'</a>':'')+'</div>'+
    (stages.length?'<div class="row net-btns"><label for="net-stage">'+t('net.pickStage')+'</label>'+
      '<select id="net-stage">'+roomOptions(stages.map(s=>s.id),selected,id=>roomStageName(stages.find(s=>s.id===id)))+
      '</select>'+roomButton('create','net.createHere',busy)+'</div>':'');
}
function roomRules(host,road){
  const cfg=net.config;
  const field=(k,title,values,label)=>'<label>'+t(title)+'<select data-room-field="'+k+'"'+
    (host&&net.state==='lobby'&&!net.recovering?'':' disabled')+'>'+roomOptions(values,cfg[k],label)+'</select></label>';
  const meetings={lambton:'Lambton Quay',hutt:'Lower Hutt',porirua:'Porirua',carterton:'Carterton'};
  return '<div class="row net-rules">'+
    field('time','view.daylight',roomTimes(road),roomTimeLabel)+
    field('weather','view.weather',road?roadWeatherModes:['dry','cloudy','wet','rain'],roomWeatherLabel)+
    (road?field('meeting','net.meeting',Object.keys(meetings),v=>meetings[v])+
      field('traffic','view.traffic',['auto','off','light','normal','busy'],v=>t((['auto','off'].includes(v)?'common.':'view.traffic.')+v)):
      field('laps','home.race.laps',[1,2,3,4,5,6,7,8,9])+field('ai','net.requestAi',[0,1,2,3,4,5,6,7])+
      field('skill','home.race.skill',['rookie','amateur','pro'],v=>t('home.skill.'+v)))+
    '<label>'+t('net.car')+'<select id="net-car" '+(net.state==='lobby'?'':'disabled')+'>'+
    roomOptions(CAR_ORDER,settings.car,k=>tOr('car.'+k+'.tag',CAR_SPECS[k]?.tag||k))+'</select></label></div>';
}
function roomMembers(host){
  const rows=net.members.map(m=>{
    const state=m.away?'net.away':m.loaded?'net.loaded':net.state==='loading'?'net.loading':m.ready?'net.ready':'net.waiting';
    return '<div class="net-mem"><i style="background:'+rivalColorOf(m.paint)+'"></i><b>'+netEsc(m.name)+
      (m.id===net.id?t('net.you'):'')+(m.host?' · '+t('net.hostTag'):'')+'</b><span>'+netEsc(tOr('car.'+m.car+'.tag',CAR_SPECS[m.car]?.tag||m.car))+
      '</span><em>'+t(state)+'</em>'+(host&&!m.host&&net.state==='lobby'?roomButton('kick','net.kick',false,'data-peer="'+m.id+'"'):'')+'</div>';
  }).join('');
  return '<div class="row"><label>'+t('net.seats',{n:net.members.length,max:net.roomV2.capacity})+'</label>'+rows+'</div>';
}
function renderRoomLobby(box){
  const host=net.role==='host',road=net.roomV2?.mode==='road';
  const self=net.members.find(p=>p.id===net.id);
  $('quick-net-title').textContent=t('net.online');
  let body='';
  if(!net.role)body=roomWelcome();
  else{
    const stage=STAGES.find(s=>s.id===net.roomV2.stage);
    const capacity=road?'':t('net.actualAi',{n:net.members.length,ai:Math.min(net.config.ai,8-net.members.length)});
    body='<div class="row net-heading"><div><strong>'+netEsc(stage?roomStageName(stage):net.roomV2.stage)+
      '</strong><b class="net-code">'+netEsc(net.code)+'</b></div>'+roomButton('invite','net.invite')+'</div>'+
      roomRules(host,road)+(road?'':'<strong id="net-grid-count">'+capacity+'</strong>')+roomMembers(host);
    body+='<div class="row net-btns">';
    if(net.state==='lobby'){
      body+=roomButton('ready',self?.ready?'net.unready':'net.ready',!self||net.recovering);
      if(host)body+=roomButton('start','net.confirmStart',net.pendingStart||!self||net.members.some(m=>!m.ready||m.away));
    }else if(net.state==='loading'){
      if(net.slow){
        const slow=net.slow.filter(x=>!net.members.find(m=>m.id===x.id)?.loaded)
          .map(x=>(net.members.find(m=>m.id===x.id)?.name||x.id)+' ('+x.resource+')').join(', ');
        if(slow)body+='<p class="net-hint">'+netEsc(t('net.slow',{who:slow}))+'</p>';
        if(host)body+=roomButton('wait','net.wait');
      }
      if(host)body+=roomButton('cancel','net.cancel');
    }
    const canTransfer=road&&net.roomV2.handover===1&&net.members.length>1;
    body+=roomButton('leave',host&&!canTransfer?'net.dissolve':'net.leave')+'</div>';
  }
  const focused=box.contains(document.activeElement)&&document.activeElement.id;
  box.innerHTML=(net.err?'<p role="alert" class="net-err">'+netEsc(net.err)+'</p>':'')+
    (net.status?'<p class="net-hint">'+netEsc(net.status)+'</p>':'')+body;
  enhanceMenuChoices(box);
  if(focused)$(focused)?.focus({preventScroll:true});
}
function roomLobbyChange(target){
  if(target.id==='net-stage'){net.stageChoice=target.value;return}
  if(!net.roomV2)return;
  if(target.id==='net-car'&&net.state==='lobby'){selectCar(target.value);return}
  const k=target.dataset.roomField;
  if(!k||net.role!=='host')return;
  const value=typeof net.config[k]==='number'?Number(target.value):target.value;
  target.value=String(net.config[k]);
  net.err='';
  netRoomCommand('roomConfig',{config:k==='time'?roomTimePick(value):{[k]:value}});
}
function roomLobbyClick(action,button){
  if(!net.roomV2)return false;
  const self=net.members.find(m=>m.id===net.id);
  if(action==='ready')netRoomCommand('ready',{ready:!self?.ready});
  else if(action==='kick')netRoomCommand('kick',{id:Number(button.dataset.peer)});
  else if(action==='cancel'||action==='wait')netRoomCommand(action);
  else if(action==='invite'){
    const link=roomLink(net.code,net.roomV2.stage);
    if(link)navigator.clipboard?.writeText(link).then(()=>{button.textContent=t('net.copied')}).catch(()=>{button.textContent=net.code});
  }else return false;
  return true;
}

function roadMenuState(paused){
  const box=$('road-room-controls'),w=game.roadWorld;
  if(!box)return;
  box.classList.toggle('hidden',!w);
  if(!w)return;
  const host=w.host;
  const challenge=net.challenge?.round===w.clock.round?net.challenge:null;
  const self=challenge?.participants?.some(p=>String(p.id)===String(net.id))||false;
  const challengeStatus=challenge?'<div class="net-challenge"><b>'+
    netEsc(tOr('net.roadChallenge.'+challenge.phase,challenge.phase))+'</b> '+
    '<span>'+netEsc(tOr('net.roadChallenge.participants','Participants')+': '+challenge.participants.length)+'</span>'+
    (challenge.results||[]).map(row=>'<small>'+netEsc(String(row.id))+' · '+
      (Number(row.time)/60).toFixed(2)+' min</small>').join('')+
    (w.challenge?.aiError?'<small role="alert">'+netEsc(w.challenge.aiError)+'</small>':'')+'</div>':'';
  const challengeButton=host?roomButton('challengeStart',challenge?.phase==='active'
    ?'net.roadChallenge.running':'net.roadChallenge.start',paused||net.recovering||challenge?.phase==='active'):
    challenge?.phase==='active'&&!self?roomButton('challengeJoin','net.roadChallenge.join',paused||net.recovering):'';
  const focused=box.contains(document.activeElement)&&document.activeElement.id;
  box.innerHTML='<strong>'+t('net.code')+' '+netEsc(net.code)+'</strong>'+
    roadClimatePanel(host)+roomButton('roadMeet',w.observing?'net.retrySpace':'net.returnMeeting',paused||net.recovering)+
    challengeStatus+challengeButton+
    (host?roomButton('hostPause',paused?'net.playAll':'net.pauseAll')+roomButton('finish','net.endDrive'):'');
  enhanceMenuChoices(box);
  if(focused)$(focused)?.focus({preventScroll:true});
  box.onchange=e=>{
    const k=e.target.dataset.roadField;
    if(!host||!k)return;
    const value=typeof net.config[k]==='number'?Number(e.target.value):e.target.value;
    netRoomCommand('environment',{tick:w.clock.tick,config:k==='time'?roomTimePick(value):{[k]:value}});
    e.target.value=net.config[k];
  };
  box.onclick=e=>{
    const action=e.target.closest('[data-net]')?.dataset.net;
    if(action==='hostPause')netRoomCommand('hostPause',{paused:!net.hostPaused});
    if(action==='finish')netRoomCommand('finish');
    if(action==='challengeStart')netRoomCommand('roadChallenge',{action:'start',id:'harbour-sprint',tick:w.clock.tick});
    if(action==='challengeJoin')netRoomCommand('roadChallenge',{action:'join'});
    if(action==='roadMeet'){
      if(w.observing){w.confirmedBase=0;netRoomCommand('roadBase')}
      else netRoomCommand('roadMeet');
      game.race.resume();
    }
  };
}

const roadWeatherModes=['dry','cloudy','wet','rain','auto','live'];
function roomWeatherLabel(v){return t(v==='live'?'weatherMode.live':'view.wx.'+v)}
const roadTimes=['dawn','morning','day','dusk','late','night','cycle','live'];
// "指定"（房主钉住一个精确时刻）始终可选；选中即钉在当前时刻，之后可用日期/时间框微调
function roomTimes(road){
  const list=road?roadTimes:['dawn','morning','day','dusk','night'];
  return [...list,'custom'];
}
// 从下拉里选"指定"：把房间钉在当前时刻（与设置面板"指定"按钮同一起点）
function roomTimePick(value){
  return value==='custom'?{time:'custom',timeAt:Math.round(net.environment?.utc??Date.now())}:{time:value};
}
function roomTimeLabel(v){
  if(v==='custom'){
    const at=net.config?.timeAt;
    return t('view.dl.custom')+(Number.isFinite(at)?' '+RallyRuntime.zonedParts(at,net.environment?.zone??'Pacific/Auckland').time.slice(0,5):'');
  }
  if(v==='late')return '22:00';
  if(v==='live')return t('view.live');
  if(v==='morning')return t('net.morning');
  return t('view.dl.'+v);
}
function roadClimateText(){
  const e=net.environment;
  const hour=Math.floor(e.hour*60);
  const clock=[Math.floor(hour/60),hour%60].map(n=>String(n).padStart(2,'0')).join(':');
  const updated=e.updated?new Date(e.updated).toLocaleTimeString('en-NZ',{hour:'2-digit',minute:'2-digit',
    hourCycle:'h23',timeZone:e.zone}):'';
  const label={live:'Open-Meteo',cached:t('view.wxCached'),pending:t('view.wxPending'),
    fallback:t('view.wxFallback'),dynamic:t('view.wx.auto')}[e.source];
  return t('net.climateNow',{time:clock,rain:Math.round(100*e.rain),wet:Math.round(100*e.wet),
    wind:Math.round(Math.hypot(e.windX,e.windZ)),visibility:Math.round(e.visibility/100)/10})+
    (label?' · '+label:'')+(updated?' · '+t('net.updated',{time:updated}):'')+
    (e.reason?' · '+t('net.weather.'+e.reason):'')+
    (e.traffic==='off'&&game.traffic?.cars.length?' · '+t('net.draining'):'');
}
function roadClimateReadout(){
  const el=$('road-climate-now');
  if(el)el.textContent=roadClimateText();
}
function roadClimatePanel(host){
  const field=(k,label,values,display)=>'<label>'+t(label)+' <select data-road-field="'+k+'"'+
    (host?'':' disabled')+'>'+roomOptions(values,net.config[k],display)+'</select></label>';
  return '<span id="road-climate-now">'+netEsc(roadClimateText())+'</span>'+
    field('time','view.daylight',roomTimes(true),roomTimeLabel)+
    field('weather','view.weather',roadWeatherModes,roomWeatherLabel)+
    field('traffic','view.traffic',['auto','off','light','normal','busy'],v=>t((['auto','off'].includes(v)?'common.':'view.traffic.')+v));
}
