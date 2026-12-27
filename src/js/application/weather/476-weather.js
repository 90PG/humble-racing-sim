
// ===== 动态天气：回合制天气控制 / 路面活参数 / 橡胶线·干燥线 / 环境视觉 =====
// 天气时间线由 stageSeed 播种（auto 模式同种子同天气序列，成绩可比）。状态机输出三个量：
//   rain（降雨强度 0..1）、wet（地面湿滑度 0..1，随雨升、随晴干）、temp（环境温度，喂轮胎模型）。
// auto 是回合制控制器，不是每 20-65s 重抽的掷骰——重抽单次概率小、次数多，累计下来赛段里几乎总在下雨
// （竹林 rain=.65 时 >99% 赛段有雨）。改为两态回合：干燥期长驻（时长按气候"雨时预算"平衡拉长）+
// 阵雨自成回合（18s 起势 → 峰值平台 → 18s 收势），雨时占比 ≈ cl.rain×.35：竹林 ~23%、雪山 ~14%、
// 高原 ~5%、红岩 ~2%——多雨赛段一场也就 1-2 场阵雨，干爽赛段几乎永远晴天。
// 抓地的实现方式是"活参数表"：SURFACE_PARAMS 的 dry 基准在本文件加载时快照，此后每帧按 wet 改写 live 值——
// 物理（490 逐轮）、跟踪控制器（450 每帧 GN）、赛车线的 mu<.72 判定全部自动一致，无需各自感知天气。
// AI 的三层缓存（赛车线/能力标定/驾驶计划）按干燥基准烘焙（withDryParams），行驶中由 450 的 gScale 按实时/基准比补偿。
// 固定模式（dry/cloudy/wet/rain，030 存储、550「画面」面板切换）：雨势目标钉死，wet 按自然速率蒸发/吸湿，
// 切换后 10s 快速过渡（雨势 ~5s 到位、积水加速蒸发）——不用等自然干燥的 3 分钟。
const SURFACE_BASE=JSON.parse(JSON.stringify(SURFACE_PARAMS));
// 各表面对湿滑的敏感度（光头胎最怕水；草地实测干湿差最高 ~40%）。wet=.05：湿地柏油类型本身已经
// 是"湿"的状态，雨再叠加的只是积水增量——砍 10% 会把 baseSurf='wet' 的赛段叠乘出真实的积水路都不该有的低抓地
const WET_MU={circuit:.34,tarmac:.36,wet:.05,gravel:.1,snow:.06,mud:.05,ice:.03,grass:.3};
const WEATHER_MODES=['live','auto','dry','cloudy','wet','rain'];
const weatherMode=()=>net.environment?.mode||(WEATHER_MODES.includes(settings.weather)?settings.weather:'auto');
let weather=null,dryLock=0,roadMatRef=null,rubberGuides=[]; // dryLock>0=烘焙期锁干燥；roadMatRef=路面材质（140 存）；rubberGuides=橡胶线条带注册表
// 天气专用的确定性随机流（不与赛道生成的 rnd 共享，避免互相挪动消耗顺序）
// 阵雨包络：起势 18s → 峰值平台（轻微起伏）→ 收势 18s。init 与状态机共用，保证同一段落形状一致
function showerEnv(e,peak,dur){
  const up=18,dn=18;
  return e<up?peak*e/up:e>dur-dn?peak*Math.max(0,(dur-e)/dn):peak*(.8+.2*Math.sin(e*.7));
}
// 气候"雨时预算"：auto 模式下雨占全程时间的期望比例 ≈ cl.rain×.35
function rainBudget(cl){return (cl.rain||.2)*.35}
// Standalone circuits use the venue's position, not the car's local x/z
// (the circuit mesh has been translated to its own origin).
function circuitWeatherSite(id){
  for(const key of ['nz','japan']){
    const circuit=NATION_TRACKS[key]?.find(c=>c.id===id);
    if(!circuit)continue;
    // The circuit catalogue also ships to the base site, without the national map indices.
    const aeq=SAT_GEO[key]?.aeqd||(key==='nz'?{lat0:-41.5,lon0:172.8}:{lat0:36.5,lon0:137.5});
    const [lon,lat]=nationAeqdToGeo(circuit.start[0],-circuit.start[1],aeq);
    return {lon,lat,timeZone:key==='japan'?'Asia/Tokyo':'Pacific/Auckland'};
  }
  const site={
    'laguna-seca':[36.584,-121.754,'America/Los_Angeles'],
    bathurst:[-33.448,149.556,'Australia/Sydney'],
    spa:[50.437,5.971,'Europe/Brussels'],
    interlagos:[-23.703,-46.699,'America/Sao_Paulo'],
    nordschleife:[50.352,6.951,'Europe/Berlin'],
    goldenport:[40.015,116.561,'Asia/Shanghai']
  }[id];
  if(site)return {lat:site[0],lon:site[1],timeZone:site[2]};
}
// Keep room choices separate from both the driver's save and URL overrides.
function roomEnvironment(message){
  const {config,room,version}=message;
  if(!config||!room||!Number.isFinite(room.epoch))return;
  if(net.environment?.version===version)return;
  net.personalClimate??={daylight:settings.daylight,weather:settings.weather,traffic:settings.traffic};
  const meeting=room.mode==='road'&&RallyRuntime.ROAD_MEETINGS[config.meeting||'lambton'];
  const site=room.mode==='road'&&meeting?{lat:meeting.lat,lon:meeting.lon,timeZone:'Pacific/Auckland'}:
    circuitWeatherSite(room.stage||game.stageDef.id);
  if(!site)return;
  game.roomEnvironment=net.environment=RallyRuntime.fixedEnvironment(config,room.epoch,
    {lat:site.lat,lon:site.lon,zone:site.timeZone},version);
  if(weather){
    weather.observation=null;
    weather.swayPhase=0;
    if(game.track)game.track.reports=null;
    updateWeather(0);
    if(typeof syncSettings==='function')syncSettings();
  }
}
function exitRoomEnvironment(){
  if(!net.personalClimate)return;
  Object.assign(settings,net.personalClimate);
  net.personalClimate=net.environment=game.roomEnvironment=net.rubber=null;
  if(weather){
    const guides=rubberGuides;
    weatherInit();
    rubberGuides=guides;
    game.track.rubber?.fill(0);
    rubberStripTint();
    applyWeatherVisual(0);
    if(typeof syncSettings==='function')syncSettings();
  }
}
function startRoomSurface(){
  const R=game.track.rubber;
  if(!R)return;
  R.fill(0);
  net.rubber={timer:0,changed:new Set(),sent:new Uint8Array(R.length)};
}
function roomSurfaceFrame(dt){
  const state=net.rubber,R=game.track.rubber;
  if(!R||!state||net.state!=='racing'||net.role!=='host'||net.recovering)return;
  for(const car of [game.car,...(game.rivals?.list||[]).filter(r=>!r.disconnected).map(r=>r.car)])
    rubberDeposit(dt,car,state.changed);
  state.timer-=dt;
  if(state.timer>0||!net.ws||net.ws.readyState!==1||net.ws.bufferedAmount>32768)return;
  state.timer=.2;
  const values=[];
  for(const i of state.changed){
    const value=Math.round(R[i]*255);
    state.changed.delete(i);
    if(state.sent[i]===value)continue;
    state.sent[i]=value;
    values.push(i,value);
    if(values.length>=1024)break;
  }
  if(values.length)netSend({t:'rubber',round:net.pl.round,values});
}
function restoreRoomSurface(){
  if(!net.rubber||net.role!=='host')return;
  net.rubber.sent.fill(0);
  game.track.rubber?.forEach((value,i)=>{if(value)net.rubber.changed.add(i)});
}
function receiveRoomSurface({values,round}){
  const R=game.track.rubber;
  if(!R||net.role!=='guest'||net.pl?.round!==round||net.state!=='racing'||!net.rubber)return;
  for(let i=0;i<values.length;i+=2)if(values[i]<R.length)R[values[i]]=values[i+1]/255;
}
function stageWeatherGeo(){
  const map=game.track.cityId||game.track.nation;
  return SAT_GEO[map]||(game.stageDef.real?circuitWeatherSite(game.stageDef.id):null);
}
// 赛段所在时区：天空时钟、HUD 时钟与"指定时刻"输入框共用，墙钟口径一致。
function stageTimeZone(){
  const map=game.track.cityId||game.track.nation;
  return stageWeatherGeo()?.timeZone??(map==='japan'?'Asia/Tokyo':map==='beijing'?'Asia/Shanghai':'Pacific/Auckland');
}
function weatherInit(){
  const cl=game.stageDef.weather||{rain:.2,temp:16,fog:.4};
  let s=(stageSeed^game.stageIndex*2654435761^0x9e3779b9)>>>0;
  const rng=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
  const mode=weatherMode(),f=rainBudget(cl);
  let startRain=0,startWet=Math.min(.15,cl.fog*.12),phase='dry',ep=0,dur=1,peak=0,timer=0;
  if(mode==='auto'||mode==='live'){
    if(rng()<f){ // 按平稳分布起手：少数场次正在阵雨中段开局（雨时占比越高越多见）
      phase='shower';dur=45+rng()*65;ep=rng()*dur;peak=.3+.6*rng()*rng(); // 峰值偏小：多为小雨，偶发大雨
      startRain=showerEnv(ep,peak,dur);
      startWet=.3+.35*rng();
    }else timer=(45+65*.5)*(1-f)/f*(0.7+.6*rng()); // 干燥期：平衡时长 ± 抖动（红岩 ~50 分钟≈永不雨，竹林 ~4 分钟）
  }else if(mode==='rain'){startRain=.55;startWet=.6}
  else if(mode==='wet'){startWet=.55}
  if(mode==='live'){startRain=0;startWet=0}
  const geo=stageWeatherGeo(),zone=stageTimeZone();
  weather={rng,snow:!!cl.snow,snowFraction:Number(!!cl.snow),cover:0,
    windX:0,windZ:0,liveWeight:0,visibility:100000,observation:null,forecast:'fallback',
    skyClock:RallyRuntime.createSkyClock(Date.now(),zone),geo,zone,
    // 大气层（湍流/阵风/ISA，weather/atmosphere.mjs）：种子并入 stageSeed 但换常数——独立随机流，
    // 不与天气状态机/赛道生成互相挪动消耗顺序。飞行器每帧 step() 后 airAt(alt) 取空气状态
    atmo:RallyRuntime.createAtmosphere({seed:(stageSeed^game.stageIndex*2654435761^0x51ed270b)>>>0}),
    rain:startRain,rainT:startRain,timer,phase,ep,dur,peak,
    wet:startWet,fastT:0, // fastT>0=刚切换固定模式，收敛加速中
    temp:cl.temp+(rng()-.5)*3,fogK:cl.fog||.4,
    baseFog:game.stageDef.fog[1],baseSun:game.stageDef.sun.intensity,
    fogC:new T.Color(game.stageDef.fog[0]).lerp(new T.Color(0x9ebed9),game.stageDef.cityMap?.28:0),
    // 天空 shader 的 lowColor/highColor uniform 是 Vector3（100-renderer addSky）：这里存同型向量，
    // copy/lerp 才不会把 undefined 读进 uniform（Color.copy 读 .r/.g/.b 会得到 NaN——天空与环境反射全黑）
    skyLow:new T.Vector3(...game.stageDef.sky.low),skyHigh:new T.Vector3(...game.stageDef.sky.high),
    grayLow:new T.Vector3(.31,.345,.37),grayHigh:new T.Vector3(.112,.135,.16),
    diffuse:new T.Color(0xd0d8dd),overcast:mode==='cloudy'?1:1-(1-clamp(startRain*2,0,1))**2,shade:1,
    clearLow:new T.Vector3(.5,.73,.98),clearHigh:new T.Vector3(.024,.18,.49),
    rose:new T.Vector3(1.05,.53,.48),apricot:new T.Vector3(1.4,.52,.17),
    nightLow:new T.Vector3(.034,.059,.12),nightHigh:new T.Vector3(.002,.006,.024),
    twilight:new T.Vector3(.09,.12,.29),gold:new T.Color(0xffae68),peach:new T.Color(0xffc5ad),
    moon:new T.Color(0x92b8ff),darkFog:new T.Color(0x203454),haze:new T.Color(0x93bcdc),
    envCover:0,envNight:0,envT:0,swayPhase:rng()*6.28,rubberT:0};
  rubberGuides=[];
  weather.baseTemp=weather.temp;
  weather.baseSnow=weather.snow;
  // loadStage resets the car after building the sky. Start at the new
  // track's spawn, never at the last track's car or the projection origin.
  const start=game.track.samples[game.track.startIndex??9]?.p;
  updateObserver(weather,start);
  if(net.environment)RallyRuntime.applyRoomConditions(weather,net.environment);
  else RallyRuntime.updateConditions(weather,0,mode);
  applySurfaceWetness();
}
// 用户切换天气模式（550「画面」面板）：立即生效于当前赛段。固定模式把雨势目标钉住并开 10s 快速过渡；
// auto 交还状态机（时间线仍是种子序列，不做跳变）
function setWeatherMode(mode){
  if(net.environment)return;
  if(!WEATHER_MODES.includes(mode))return;
  settings.weather=mode;saveSettings();
  if(weather){
    weather.fastT=mode==='live'||mode==='auto'?0:10;
    if(mode!=='auto')weather.rainT=mode==='live'?weather.rain:mode==='rain'?.5:0;
  }
  if(typeof syncSettings==='function')syncSettings();
  if(game.race&&weather){game.race.message(t('weatherMode.toast',{mode:t('weatherMode.'+mode)}),1.6);game.audio.beep(560,.1)}
}
// —— 活参数表：dry 基准 × f(湿滑度)。烘焙期（dryLock）强制 dry ——
function applySurfaceWetness(){
  const wet=dryLock?0:weather?weather.wet:0;
  for(const sf in SURFACE_PARAMS){
    const b=SURFACE_BASE[sf],p=SURFACE_PARAMS[sf],k=WET_MU[sf]??.15;
    p.mu=b.mu*(1-wet*k);
    if(!dryLock&&weather?.cover)p.mu*=1-.48*weather.cover;
    p.slide=b.slide+wet*.045;
    p.slideGrip=Math.max(.55,b.slideGrip-wet*.13);
    p.rollDrag=b.rollDrag+wet*.1;
    p.brake=Math.max(.4,b.brake-wet*.16);
  }
}
// 干燥基准烘焙窗口：赛车线 / 能力标定 / 驾驶计划在里面算出的抓地恒为干燥口径
function withDryParams(fn){dryLock++;applySurfaceWetness();try{return fn()}finally{if(!--dryLock)applySurfaceWetness()}}
// —— 线抓地：橡胶线增益 + 湿天干燥线（雨停后 racing line 先干）。中心=赛车线横向偏移，σ≈1.15 m 高斯 ——
function lineGripFactor(i,d){
  if(!weather||!game.track.rubber)return 1;
  const L=demo.line;
  if(!L||L.n!==game.track.count||i>L.n||i<0)return 1;
  const dx=d-L.off[i],prox=Math.exp(-dx*dx/2.6);
  if(prox<.02)return 1;
  const dry=Math.min(1,weather.wet*(1-weather.rain*1.4)); // 雨停之后线才开始"干"
  return 1+game.track.rubber[i]*prox*.06+dry*prox*.12;
}
// 橡胶沉积：车跑过的地方留胶（雨大会缓慢冲掉）。靠近赛车线的沉积才对线抓地有意义——AI 与熟练玩家本来就在线上
function rubberDeposit(dt,car=game.car,changed=null){
  const R=game.track.rubber;
  if(!R||!car)return;
  const v=Math.abs(car.speed);
  if(v<6)return;
  const wash=weather&&weather.rain>.5?.03:0,i0=car.trackIndex,n=game.track.count;
  const amt=smooth(Math.min(1,(v-6)/24))*dt*.045;
  for(let d=-6;d<=6;d++){
    const j=game.track.loop?(i0+d+n)%n:i0+d;
    if(j<0||j>n)continue;
    const prox=1-Math.abs(d)/7.5;
    R[j]=clamp(R[j]+(amt*prox-wash*dt*prox),0,1);
    changed?.add(j);
  }
}
// —— 状态机与环境 ——
const reality={feeds:null,next:0,track:null,rows:[]};
function updateObserver(w,p){
  const geo=w.geo;
  if(!geo||geo.timeZone||!p){
    w.lat=geo?.lat??SAT_GEO.wellington.lat;
    w.lon=geo?.lon??SAT_GEO.wellington.lon;
    w.north=0;
    return;
  }
  if(geo.zone&&!w.origin)w.origin=satUtmFwd(geo.zone,geo.lon,geo.lat);
  [w.lon,w.lat]=coordXZToLatLon(geo,p.x,p.z,...(w.origin||[]));
  // Grid north differs from true north away from the map centre.
  const a=coordLatLonToWorld(geo,w.lon,w.lat),b=coordLatLonToWorld(geo,w.lon,w.lat+.001);
  w.north=Math.atan2(b.x-a.x,a.z-b.z);
}
function updateReality(w){
  const track=game.track,now=Date.now();
  const mode=weatherMode(),selection=mode+'/'+settings.traffic;
  if(w===reality.weather&&selection===reality.selection&&now<reality.next&&now>=reality.next-1000)return;
  const changed=track!==reality.track;
  reality.track=track;reality.selection=selection;reality.next=now+1000;reality.weather=w;
  if(!track)return;
  if(settings.traffic!=='live'||!trafficAvailable()){track.reports=null;reality.rows=[]}
  if(game.car)updateObserver(w,game.car.position);
  if(mode!=='live'||!w.geo){
    w.observation=null;w.forecast='fallback';
  }else{
    w.sampleWeather??=RallyRuntime.createWeatherSampler(reality.feeds??=RallyRuntime.createFeeds());
    const {observation,status}=w.sampleWeather(w.lon,w.lat,now);
    w.observation=observation;w.forecast=status;
  }
  if(track.nation!=='nz'||!game.car)return;
  const {lon,lat,geo}=w;
  if(settings.traffic==='live'&&trafficAvailable()){
    const feeds=reality.feeds??=RallyRuntime.createFeeds();
    const sources=RallyRuntime.dataSources(+lon.toFixed(1),+lat.toFixed(1));
    const rows=['counts','incidents','corridors'].map(k=>feeds.get(k,sources[k]).value);
    if(changed||rows.some((r,i)=>r!==reality.rows[i])){
      reality.rows=rows;
      const [counts,incidents,corridors]=rows;
      const previous=track.reports;
      track.reports=RallyRuntime.roadReports(track,{counts,incidents,corridors},
        (x,y)=>coordLatLonToWorld(geo,x,y),citySamplesNear,now);
      if(nav.active&&nav.goal&&nav.route?.some(i=>track.reports.segments.get(i)?.closed&&!previous?.segments.get(i)?.closed)){
        const g=nav.goal;navSetTarget(g.x,g.z,g.n,false,nav.poi,g.y,-1,g.region);
      }
    }
  }
}
function advanceLocalWeather(w,dt){ // 烘焙期冻结状态机（loadStage 串行调用本来也不会并发）
  updateReality(w);
  const mode=weatherMode(),obs=w.observation;
  if(obs)w.rainT=obs.rain;
  else if(mode==='live'&&w.forecast==='pending')w.rainT=w.rain;
  else if(mode==='auto'||mode==='live'){
    w.timer-=dt;
    // 回合制控制：干燥期与阵雨各自成回合，只有回合边界才做决定，雨形由包络给出（见 showerEnv）
    const cl=game.stageDef.weather||{rain:.2,temp:16};
    if(w.phase==='shower'){
      w.ep+=dt;
      w.rainT=showerEnv(w.ep,w.peak,w.dur);
      if(w.ep>=w.dur){ // 收势：转入干燥期，时长按气候雨时预算平衡拉长（雨越多干燥期越短）
        w.phase='dry';w.rainT=0;
        const f=rainBudget(cl);
        w.timer=w.dur*(1-f)/f+w.rng()*120;
      }
    }else if(w.timer<=0){ // 干燥期结束：起一场阵雨
      w.phase='shower';w.ep=0;w.dur=45+w.rng()*65;
      w.peak=.3+.6*w.rng()*w.rng(); // 峰值偏小：多为小雨，偶发大雨
      w.rainT=0;
    }else w.rainT=0;
  }else w.rainT=mode==='rain'?.5:0; // 固定模式：目标钉死，不抽签
  // 固定模式刚切换（fastT）时收敛加速：雨势 .1/s（~5s 到位）、积水蒸发 ×8（十几秒见干，不等自然晾干的 3 分钟）
  const rate=w.fastT>0?.1:mode==='live'?.045:.02;
  if(w.fastT>0)w.fastT-=dt;
  const dr=w.rainT-w.rain;
  w.rain+=clamp(dr,-rate*dt,rate*dt); // 雨势斜坡：雨不会瞬起瞬停
  RallyRuntime.updateConditions(w,dt,mode);
  // 大气层按 1/240 固定子步推进（atmosphere.mjs 内部累积）。飞行时把所在高度/空速喂给湍流
  // 滤波器（MIL 分层的 σ/L 随高度切换）；车辆侧不消费湍流，行为不变
  w.atmo.step(dt,{windX:w.windX,windZ:w.windZ,temp:w.temp,rain:w.rain,lat:w.lat,
    alt:flying?Math.max(0,plane.alt):100,airspeed:flying?Math.max(15,plane.airspeed):40});
  const raining=w.rain>.05,dry=.007+(w.temp>12?.003:0);
  w.wet=clamp(w.wet+(raining?w.rain*.045:-dry*(w.fastT>0?8:1))*dt,0,1); // 柏油 ~3 分钟吸湿、~3 分钟见干
  if(mode==='wet')w.wet=Math.max(w.wet,.5); // 湿地模式：练习场恒湿，不晾干
  w.swayPhase+=dt*.05;
}
function updateWeather(dt){
  if(!weather||dryLock)return;
  const w=weather,mode=weatherMode();
  if(net.environment)RallyRuntime.applyRoomConditions(w,net.environment);
  else advanceLocalWeather(w,dt);
  const obs=w.observation;
  cityLight.wind.value.set(w.windX,w.windZ);
  cityLight.snow.value=w.cover;
  applySurfaceWetness();
  applyWeatherVisual(dt);
  const panel=$('quick-view');
  if(panel&&!panel.classList.contains('hidden')){
    const mins=Math.floor(worldHour()*60);
    const clock=[Math.floor(mins/60),mins%60].map(v=>String(v).padStart(2,'0')).join(':');
    const sky=w.snow&&w.rain>.05?'hud.wx.snow':'view.wx.'+(w.rain>.05?'rain':w.overcast>.65?'cloudy':w.wet>.25?'wet':'dry');
    const count=game.traffic?.population.length||0;
    const parts=[clock,t(sky)];
    if(trafficAvailable())parts.push(t('view.fleet',{n:count}));
    const fmt=h=>[Math.floor(Math.round(h*60)/60)%24,Math.round(h*60)%60].map(v=>String(v).padStart(2,'0')).join(':');
    if(cityLight.sunNow)parts.push(t('view.sun',{rise:fmt(cityLight.sunNow.rise),set:fmt(cityLight.sunNow.set)}));
    if(mode==='live'){
      if(obs)parts.push((w.forecast==='cached'?t('view.wxCached'):'Open-Meteo')+' '+obs.temp.toFixed(1)+' °C · '+Math.round(Math.hypot(obs.windX,obs.windZ))+' m/s');
      else parts.push(t(w.forecast==='pending'?'view.wxPending':'view.wxFallback'));
    }
    if(settings.traffic==='live'&&trafficAvailable()){
      const r=game.track.reports;
      parts.push(reality.rows.some(Boolean)?'NZTA '+t('view.stations',{n:r.volumes.size,e:r.events}):t('view.trafficFallback'));
    }
    const label=parts.join(' · ');
    const live=$('environment-live');
    if(live&&live.textContent!==label)live.textContent=label;
  }
  if(net.environment)roomSurfaceFrame(dt);
  else rubberDeposit(dt);
  // 橡胶线条带 alpha 低频刷新
  w.rubberT-=dt;
  if(w.rubberT<=0){w.rubberT=.5;rubberStripTint()}
}
// 固定雨天稳态强度为 .5，大雨从 .4 开始。积水退得慢，不能让晴空一直跟着路面变暗。
function updateAtmosphere(w,dt){
  const rain=clamp(w.rain,0,1);
  const sway=((Math.sin(w.swayPhase)*.5+.5)*w.fogK*.8+w.fogK*rain*.4)*(1-w.liveWeight);
  // 全国地图的远山要隐入雨幕，短视距赛段按各自的雾浓度增加。
  const range=stream?.range;
  const clearFog=range?lerp(Math.min(w.baseFog,1.9/range),w.baseFog,cityLight.night.value):w.baseFog;
  const mist=clearFog*(1+w.wet*.25+sway);
  const precipitationFog=Math.max(w.baseFog*.9,lerp(.0025,.0038,w.snowFraction))*rain;
  // 高度分层雾（C 阶段）：地面口径照旧（exp0=1），爬升时霾指数变薄——3000 m 只剩 12%，
  // 远景从机舱里看得见地平线（FogExp2 是全局密度，无法真分层，这一因子就是"飞高变清"的近似）
  const flightAlt=flying?Math.max(0,plane.alt):0;
  game.scene.fog.density=Math.max(mist+precipitationFog*(1-w.liveWeight),1.98/w.visibility)*Math.exp(-flightAlt/1400);
  game.scene.fog.color.copy(w.fogC);
  if(skyMesh)lightRig(dt,w);
  // 近景的独立积云逐渐并入阴云。
  for(const {im} of (stream||propsAnim)?.clouds||[]){
    im.material.opacity=(1-smooth(w.overcast))*lerp(1,smooth(w.overcast/.3),w.liveWeight);
    im.visible=im.material.opacity>.001;
  }
}
function applyWeatherVisual(dt){
  const w=weather;
  updateAtmosphere(w,dt);
  // 路面湿滑视觉：粗糙度降（镜面反光）、顶点色调暗
  const wet=clamp(w.wet*1.2,0,1);
  if(roadMatRef){roadMatRef.roughness=lerp(.94,.38,wet);roadMatRef.color.setScalar(lerp(1,.58,wet))}

  // 降水粒子（雪段为雪，其余为雨）
  if(game.particles&&game.particles.rain)game.particles.rain(dt,w.rain*(1-.2*w.snowFraction));
  // env 反射低频重烘（天空色变了，镜面反射跟着变）
  w.envT-=dt;
  if(w.envT<=0||Math.abs(w.envCover-w.overcast)>.18||Math.abs(w.envNight-cityLight.night.value)>.18){
    w.envT=6;w.envCover=w.overcast;w.envNight=cityLight.night.value;envFromSky();
  }
}
// —— 橡胶线条带：与行车线同几何的暗色条带，顶点 alpha=橡胶量（onBeforeCompile 注入，粒子系统同款写法）——
// 环线整条建（buildRubberGuide，weatherInit 调）；长地图按块建（226 buildLineGuideChunk 顺带），都注册进 rubberGuides
function rubberStripMaterial(){
  const m=new T.MeshBasicMaterial({color:0x17181a,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float rubberA;\n'+shader.vertexShader.replace('void main() {','varying float vRubber;\nvoid main() {vRubber=rubberA;');
    shader.fragmentShader='varying float vRubber;\n'+shader.fragmentShader.replace('#include <dithering_fragment>','if(vRubber<.004)discard;\ngl_FragColor.a*=vRubber;\n#include <dithering_fragment>');
  };
  return m;
}
function rubberStripFromRange(a,b,build){
  const line=demo.line,{samples}=game.track,half=.55,pos=[],idx=[],al=[];
  for(let i=a;i<=b;i++){
    const s=samples[i],y=s.p.y+.045;
    pos.push(line.qx[i]-s.r.x*half,y,line.qz[i]-s.r.z*half,line.qx[i]+s.r.x*half,y,line.qz[i]+s.r.z*half);
    al.push(0,0);
  }
  for(let i=a;i<b;i++){const k=(i-a)*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));
  g.setAttribute('rubberA',new T.BufferAttribute(new Float32Array(al),1).setUsage(T.DynamicDrawUsage));
  g.setIndex(idx);
  const mesh=new T.Mesh(g,asset('mat:rubberStrip',rubberStripMaterial));
  mesh.renderOrder=4;mesh.frustumCulled=false;
  build(mesh);
  const entry={mesh,attr:g.attributes.rubberA,a:a,b:b};
  rubberGuides.push(entry);
  return entry;
}
// 环线：进场整条建一次（几何沿赛车线，不随橡胶量变——只有 alpha 刷新）；长地图由分块建（226），这里跳过
function buildRubberGuide(){
  if(stream){
    rubberGuides=Array.from(stream.chunks.values(),c=>c.ctx.rubberStrip).filter(Boolean);
    return;
  }
  for(const e of rubberGuides)if(e.mesh.parent)e.mesh.parent.remove(e.mesh);
  rubberGuides=[];
  if(!demo.line||demo.line.n!==game.track.count)return;
  rubberStripFromRange(0,game.track.count,m=>game.stageGroup.add(m));
  rubberStripTint();
}
// alpha 刷新：橡胶量→条带不透明度（0.9 峰值，最黑处 opacity 合成后 ~0.45）
function rubberStripTint(){
  const R=game.track.rubber;
  if(!R)return;
  for(const e of rubberGuides){
    const arr=e.attr.array;
    for(let i=e.a;i<=e.b;i++)arr[(i-e.a)*2]=arr[(i-e.a)*2+1]=.9*smooth(Math.min(1,R[i]*1.4));
    e.attr.needsUpdate=true;
  }
}
// loadStage 末尾调用：换段初始化（天气状态机重置、rubber 数组分配、橡胶条带重建）
function weatherStageReset(){
  weatherInit();
  applyWeatherVisual(0);
  game.track.rubber=game.track.cityMap?null:new Float32Array(game.track.count+1);
  buildRubberGuide();
}

function updateRoadClimate(w){
  const env=w.climate.sample(w.clock.tick);
  if(w.forecast&&(w.weatherMode!==env.mode||w.clock.tick%60===0)){
    w.weatherMode=env.mode;
    w.forecast.update(env.mode,w.clock.tick,Date.now());
  }
  net.environment=game.roomEnvironment=env;
  w.clock.environmentVersion=env.version;
  if(weather){
    RallyRuntime.applyRoomConditions(weather,env);
    applySurfaceWetness();
  }
  if(game.race.state==='paused'&&w.clock.tick%15===0)roadClimateReadout();
}
