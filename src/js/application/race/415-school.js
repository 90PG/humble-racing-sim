
// ===== 驾驶课程（GT 驾照式）：脚本化场景 + 奖牌评定 =====
// 课程是跑在现有赛道上的短场景（不起新 STAGES 条目）：指定车 + 固定数值门槛（铜/银/金）。
// 门判定用 crossedCheckpoint 同款解析式平面穿越（480），门上取车速；连续指标逐帧累计。
// 奖牌持久化走 pbKey('medal',…)（030 模式，独立于赛段 PB，不污染纪录键）。
// 课程同时是自动驾驶的能力验证网：harness --lesson <id> 让 AI 跑课，哪课掉金 = 哪个技能 regress。
// 复位/出界累计超 1 s/超时 = 本次无效（GT 式，不设罚时直接无牌）。
let lesson=null; // 运行态：{def, prevCar, gateIdx, t0, acc{...}, invalid, gatesResolved}

const LESSON_TIERS=['school.tier.basic','school.tier.advanced','school.tier.expert'];
const LESSON_MEDALS=['—','🥉','🥈','🥇'];
// 门槛数值为初值，由台架 AI 标定后写死（标定：harness --lesson ×12）
const LESSONS=[
 // —— 基础 ——
 {id:'launch',tier:0,name:'school.lesson.launch.name',car:'na8',stage:'manfeild',spawn:.01,
  gates:[.07],initV:0,metric:{kind:'gateSpeed',gate:0},thresholds:{bronze:90,silver:98,gold:105},better:'high',
  hint:'school.lesson.launch.hint',hud:'school.lesson.launch.metric'},
 {id:'brake',tier:0,name:'school.lesson.brake.name',car:'na8',stage:'manfeild',spawn:.055,initV:33,
  gates:[.092,.108],metric:{kind:'gateSpeed',gate:1},thresholds:{bronze:70,silver:78,gold:84},better:'high',
  hint:'school.lesson.brake.hint',hud:'school.lesson.brake.metric'},
 {id:'slalom',tier:0,name:'school.lesson.slalom.name',car:'gr86',stage:'manfeild',spawn:.28,initV:18,
  gates:[.30,.315,.33,.345],metric:{kind:'avgSpeed'},thresholds:{bronze:78,silver:86,gold:92},better:'high',
  hint:'school.lesson.slalom.hint',hud:'school.lesson.slalom.metric'},
 {id:'line',tier:0,name:'school.lesson.line.name',car:'e90',stage:'manfeild',spawn:.10,initV:22,
  gates:[.128,.148,.172],metric:{kind:'lineDev'},thresholds:{bronze:1.8,silver:1,gold:0.6},better:'low',
  hint:'school.lesson.line.hint',hud:'school.lesson.line.metric'},
 // —— 进阶 ——
 {id:'lateapex',tier:1,name:'school.lesson.lateapex.name',car:'gryaris',stage:'manfeild',spawn:.345,initV:26,
  gates:[.372,.385,.408],metric:{kind:'exitSpeed'},thresholds:{bronze:72,silver:80,gold:86},better:'high',
  hint:'school.lesson.lateapex.hint',hud:'school.lesson.lateapex.metric'},
 {id:'trail',tier:1,name:'school.lesson.trail.name',car:'m3g80',stage:'manfeild',spawn:.16,initV:36,
  gates:[.196,.218],metric:{kind:'smooth'},thresholds:{bronze:52,silver:64,gold:74},better:'high',
  hint:'school.lesson.trail.hint',hud:'school.lesson.trail.metric'},
 {id:'esses',tier:1,name:'school.lesson.esses.name',car:'gr86',stage:'tsukuba',spawn:.285,initV:22,
  gates:[.33,.35,.37,.39],metric:{kind:'minSpeed'},thresholds:{bronze:40,silver:46,gold:51},better:'high',
  hint:'school.lesson.esses.hint',hud:'school.lesson.esses.metric'},
 {id:'throttle',tier:1,name:'school.lesson.throttle.name',car:'c6z06',stage:'manfeild',spawn:.345,initV:26,
  gates:[.372,.385,.43],metric:{kind:'ftDelay'},thresholds:{bronze:1,silver:0.5,gold:0.2},better:'low',
  hint:'school.lesson.throttle.hint',hud:'school.lesson.throttle.metric'},
 // —— 高级 ——
 {id:'hairpin',tier:2,name:'school.lesson.hairpin.name',car:'gryaris',stage:'manfeild',spawn:.345,initV:24,
  gates:[.372,.385,.40],metric:{kind:'minSpeed'},thresholds:{bronze:33,silver:37,gold:40},better:'high',
  hint:'school.lesson.hairpin.hint',hud:'school.lesson.hairpin.metric'},
 {id:'lapmanfeild',tier:2,name:'school.lesson.lapmanfeild.name',car:'m3g80',stage:'manfeild',spawn:null,initV:'fly',
  gates:[],metric:{kind:'lapTime'},thresholds:{bronze:101,silver:94,gold:89},better:'low',
  hint:'school.lesson.lapmanfeild.hint',hud:'school.lesson.lapmanfeild.metric'},
 {id:'laptsukuba',tier:2,name:'school.lesson.laptsukuba.name',car:'gryaris',stage:'tsukuba',spawn:null,initV:'fly',
  gates:[],metric:{kind:'lapTime'},thresholds:{bronze:78,silver:73,gold:69.5},better:'low',
  hint:'school.lesson.laptsukuba.hint',hud:'school.lesson.laptsukuba.metric'},
 {id:'nordsect',tier:2,name:'school.lesson.nordsect.name',car:'f458italia',stage:'nordschleife',spawn:.002,initV:'fly',
  gates:[.032,.064,.096],metric:{kind:'timeGates'},thresholds:{bronze:63,silver:58,gold:54.5},better:'low',
  hint:'school.lesson.nordsect.hint',hud:'school.lesson.nordsect.metric'},
];
// 新西兰站从全国地图进入比赛，课程继续由主站提供。
if(window.WELLINGTON_HD)LESSONS.length=0;
function lessonById(id){return LESSONS.find(l=>l.id===id)}
// spawn/gate 下标解析：<1 视为里程分数（赛道重建后按 count 折算），≥1 当样点号
function lessonIdx(x){return Math.round(x<1?x*game.track.count:x)}

function lessonMedal(def,val){
  if(lesson&&lesson.invalid)return 0;
  const th=def.thresholds,hi=def.better!=='low';
  if(hi?val>=th.gold:val<=th.gold)return 3;
  if(hi?val>=th.silver:val<=th.silver)return 2;
  if(hi?val>=th.bronze:val<=th.bronze)return 1;
  return 0;
}

// —— 开课：装赛道→换指定车→摆位（可注入初速）→倒计时。ai=true 时自动驾驶跑课（验证/示范） ——
function startLesson(id,opts={}){
  const def=lessonById(id);if(!def||!def.car)return false;
  const stIdx=STAGES.findIndex(s=>s.id===def.stage);if(stIdx<0)return false;
  lessonPrevCar??=settings.car;
  lessonRetry=null;
  loadStage(stIdx); // 赛道重建（含赛车线/接触/场馆），race 计数清零
  selectCar(def.car);
  game.race.reset(); // 计数清零 + 默认摆位（随后我们重新摆）
  lessonPlace(def,opts);
  if(!opts.ai&&demo.on)setDriveMode(true,false); // 玩家课程默认手动（AI 示范另走 ai:true）
  game.race.state='countdown';game.race.countdown=1.6;
  menuShow(null); // 从主菜单/浮层开课都要收掉覆盖层（进赛场）
  $('hud').classList.add('on');
  game.race.message(t('school.banner',{name:t(def.name),hint:t(def.hint)}),3);
  return true;
}
// —— 课程原厂守卫：GT 式固定门槛不吃改装 ——
// 开课时保存并清零该车的改装档（applyUpgrades 回出厂 spec），按原厂口径重建计划与缓存；
// 恢复走 lessonUpgRestore（finishLesson 与 showHome 两条退出路径都会调）。台架 545 不装，
// applySpec 由 lap.js 桩成 applyUpgrades 委托（默认全零档）
let lessonUpgSave=null;
function lessonStockGuard(type){
  lessonUpgRestore(); // 链式开课：先还上一辆的
  const setup=settings.setup[type];
  lessonUpgSave={type,upg:settings.upgrades[type],setup};
  settings.upgrades[type]=defaultUpgrades();
  settings.setup[type]=defaultSetup();
  applySpec(type);
  game.car?.syncWheels?.(type);
  clearPerfCaches();
  demo.plan=null;demoPlanWarm(CAR_SPECS[type]); // 初速飞驰课的剖面必须按原厂 spec
}
function lessonUpgRestore(){
  if(!lessonUpgSave)return;
  const {type,upg,setup}=lessonUpgSave;
  settings.upgrades[type]=upg;
  settings.setup[type]=setup;
  applySpec(type);
  game.car?.syncWheels?.(type);
  clearPerfCaches();
  lessonUpgSave=null;
}
// 摆位 + 课程状态（游戏 startLesson 与无头台架共用；stage/车必须已就绪）
function lessonPlace(def,opts={}){
  const prevCar=settings.car;
  lessonStockGuard(def.car);
  const spawnIdx=def.spawn==null?null:lessonIdx(def.spawn);
  if(spawnIdx!=null)game.car.reset(clamp(spawnIdx,1,game.track.count-2));
  // 初速注入：reset 恒清零速度；rolling 课要手动写平动量并丢 rb 让 ensureRb 重建
  if(def.initV==='fly'&&!demo.plan)demo.plan=buildDrivePlan(game.car.spec); // fly 课要先有计划才有剖面速度
  if(def.initV==='fly'&&demo.plan){
    const i=game.car.trackIndex,v=(demo.plan.vFly?demo.plan.vFly[i]:demo.plan.v[i])*.96;
    injectSpeed(v);
  }else if(+def.initV>0)injectSpeed(+def.initV);
  if(demo.on&&demo.plan)planLapState(demo.plan); // 初速就位后再选站立/飞驰剖面
  lesson={def,prevCar,ai:!!opts.ai,gateIdx:0,t0:-1,acc:{minKmh:1e9,avg:0,avgN:0,dev:0,jerk:0,lastBrake:0,ftT:-1,minSpd:1e9,minT:-1},
    invalid:false,offT:0,resets0:game.race.resets,lastLapSeen:null,gates:def.gates.map(g=>lessonIdx(g)),tLimit:def.metric.kind==='lapTime'?180:def.metric.kind==='timeGates'?90:60};
  buildLessonGates();
  if(def.initV==='fly'&&demo.plan)demo.plan.fly=true; // 注入初速按飞驰剖面
}
function injectSpeed(v){
  const s=game.car.spec,yaw=game.car.yaw;
  game.car.speed=v;game.car.lateral=0;
  game.car.velocity.set(Math.sin(yaw)*v,0,Math.cos(yaw)*v);
  for(let k=0;k<4;k++)game.car.wheelOmega[k]=v/(s.wheelFit?.axles[k>>1].rolling??s.wheelR);
  game.car.rb=null; // ensureRb 按平动量重建
}
// 门视觉：buildGates 同款龙门架（纯视觉 + 相机避让），课程结束时随 stageGroup 销毁
function buildLessonGates(){
  if(!lesson||!game.track.gates)return;
  const postMat=new T.MeshStandardMaterial({color:0x22d3ee,roughness:.5});
  const orange=new T.MeshStandardMaterial({color:0xe07b2e,roughness:.6});
  lesson.gates.forEach((gi,n)=>{
    const s=game.track.samples[clamp(gi,0,game.track.count)];
    const g=new T.Group();g.position.copy(s.p);g.rotation.y=Math.atan2(s.t.x,s.t.z);
    for(const side of[-1,1]){
      const post=new T.Mesh(new T.BoxGeometry(.2,3.2,.2),postMat);
      post.position.set(side*(game.track.width*.5+.5),1.6,0);post.castShadow=true;g.add(post);
      const foot=new T.Mesh(new T.BoxGeometry(.55,.22,.55),orange);
      foot.position.set(side*(game.track.width*.5+.5),.11,0);g.add(foot);
    }
    const top=new T.Mesh(new T.BoxGeometry(game.track.width+1.2,.6,.14),
      new T.MeshStandardMaterial({map:bannerTexture(t('school.gate',{n:n+1})),roughness:.6}));
    top.position.y=3.1;g.add(top);
    // 相机避让契约与 buildGates 一致：Box3 数组 + sin/cos（500-camera 逐门读，缺了就是 NaN 炸渲染循环）
    const cameraPadding=new T.Vector3(.24,.55,.48);
    g.userData.cameraBounds=g.children.map(mesh=>{mesh.geometry.computeBoundingBox();const box=mesh.geometry.boundingBox.clone().translate(mesh.position);box.min.sub(cameraPadding);box.max.add(cameraPadding);return box});
    g.userData.sin=s.t.x;g.userData.cos=s.t.z;
    game.track.gates.push(g);game.stageGroup.add(g);
  });
}
function endLessonGates(){/* stageGroup 随 loadStage 销毁，无需手动清 */}

// —— 每帧评定（race.update racing 分支内调用，紧跟 updateRaceCheckpoints） ——
function updateLesson(r,dt,prevX,prevZ){
  const L=lesson;if(!L)return;
  if(r.state==='countdown')return; // GO 前不计
  if(L.t0<0)L.t0=r.time;
  const def=L.def,el=r.time-L.t0;
  // 失败条件：复位 / 出界累计 / 超时
  if(r.resets>L.resets0){L.invalid=true;finishLesson(r,t('school.invalid.reset'));return}
  if(game.car.offroad){L.offT+=dt;if(L.offT>1.2){L.invalid=true;finishLesson(r,t('school.invalid.offtrack'));return}}
  else L.offT=Math.max(0,L.offT-dt*2);
  if(el>L.tLimit){L.invalid=true;finishLesson(r,t('school.invalid.timeout'));return}
  const kind=def.metric.kind,idx=game.car.trackIndex;
  // 连续指标
  const kmh=Math.abs(game.car.speed)*3.6;
  if(kind==='minSpeed'&&inGateSpan(L))L.acc.minKmh=Math.min(L.acc.minKmh,kmh);
  if(kind==='avgSpeed'&&inGateSpan(L)){L.acc.avg+=kmh;L.acc.avgN++}
  if(kind==='lineDev'&&inGateSpan(L)&&demo.line&&demo.line.n===game.track.count){
    const smp=game.track.samples[idx],dx=game.car.position.x-smp.p.x,dz=game.car.position.z-smp.p.z;
    const dev=Math.abs(dx*smp.r.x+dz*smp.r.z-demo.line.off[idx]); // 带符号横距差（r 向量投影），跨侧不再假大
    L.acc.dev=Math.max(L.acc.dev,dev);
  }
  if(kind==='smooth'){
    const b=game.input.state.brake||0;
    if(b>.05||L.acc.lastBrake>.05)L.acc.jerk+=Math.abs(b-L.acc.lastBrake);
    L.acc.lastBrake=b;
  }
  if(kind==='ftDelay'&&inGateSpan(L)){
    const av=Math.abs(game.car.speed);
    if(av<L.acc.minSpd){L.acc.minSpd=av;L.acc.minT=el}
    if(L.acc.ftT<0&&L.acc.minT>0&&(game.input.state.throttle||0)>=.7)L.acc.ftT=el-L.acc.minT;
  }
  // 门穿越
  while(L.gateIdx<L.gates.length){
    const g={index:L.gates[L.gateIdx]};
    if(!crossedLessonGate(g,prevX,prevZ))break;
    const gv=Math.abs(game.car.speed)*3.6;
    L['gateV'+L.gateIdx]=gv;
    game.audio.beep(760,.15);
    r.showSplit(t('school.gate',{n:L.gateIdx+1})+' · '+Math.round(gv)+' km/h',null,false,1.4);
    L.gateIdx++;
  }
  // 完课
  const allGates=L.gates.length>0&&L.gateIdx>=L.gates.length;
  const lapDone=kind==='lapTime'&&r.lastLap!=null&&r.lastLap!==L.lastLapSeen;
  if(lapDone&&!r.lastLapValid){L.invalid=true;finishLesson(r,t('school.invalid.lap'));return}
  if(lapDone)L.lastLapSeen=r.lastLap;
  if(allGates||lapDone)finishLesson(r);
}
function inGateSpan(L){
  if(L.gates.length<2)return true;
  const a=L.gates[0],b=L.gates[L.gates.length-1],i=game.car.trackIndex;
  return i>=a-6&&i<=b+6;
}
function crossedLessonGate(cp,previousX,previousZ){
  return crossesGate(game.track.samples[cp.index],previousX,previousZ,game.car.position,game.track.width*.55);
}
function lessonMetricValue(L){
  const k=L.def.metric.kind,a=L.acc;
  if(k==='gateSpeed')return L['gateV'+L.def.metric.gate]||0;
  if(k==='exitSpeed')return L['gateV'+(L.gates.length-1)]||0;
  if(k==='avgSpeed')return a.avgN?a.avg/a.avgN:0;
  if(k==='minSpeed')return a.minKmh<1e8?a.minKmh:0;
  if(k==='lineDev')return a.dev;
  if(k==='smooth')return 100/(1+a.jerk*.15);
  if(k==='ftDelay')return a.ftT<0?null:a.ftT;
  if(k==='timeGates')return L.tEnd-L.t0;
  if(k==='lapTime')return L.lastLapSeen;
  return 0;
}
function fmtMetric(def,v){
  const k=def.metric.kind;
  if(k==='lapTime'||k==='timeGates'||k==='ftDelay')return fmt(v);
  if(k==='lineDev')return v.toFixed(2)+' m';
  if(k==='smooth')return t('school.pts',{n:Math.round(v)});
  return Math.round(v)+' km/h';
}
function finishLesson(r,reason){
  const L=lesson,def=L.def;
  if(!reason){L.tEnd=game.race.time}
  const v=lessonMetricValue(L);
  if(v==null){reason=reason||t('school.invalid.metric')}
  const medal=reason?0:lessonMedal(def,v);
  const best=Math.max(bestMedal(def.id),medal);
  setBestMedal(def.id,best);
  // 成绩面板（复用 finish-screen）
  $('finish-label').textContent=t('school.finishLabel',{name:t(def.name)});
  $('rating').textContent=LESSON_MEDALS[medal];
  $('rating').className='rating';
  $('finish-title').textContent=reason||(medal?t('school.result.medal',{r:fmtMetric(def,v)}):t('school.result.noMedal',{r:fmtMetric(def,v)}));
  $('final-time').textContent=reason||fmtMetric(def,v);
  $('final-best').textContent=t('school.best',{m:LESSON_MEDALS[best]});
  $('final-speed').textContent=tOr('car.'+def.car+'.name',CAR_SPECS[def.car].name);
  $('final-penalty').textContent=medal>=3?t('school.gold'):medal>=2?t('school.silver'):medal>=1?t('school.bronze'):'—';
  $('split-rows').innerHTML='';
  const nx=LESSONS[LESSONS.findIndex(x=>x.id===def.id)+1];
  const nb=$('next-lesson-btn');
  if(nb){nb.hidden=!nx;if(nx)nb.textContent=t('school.next',{name:t(nx.name),m:LESSON_MEDALS[bestMedal(nx.id)]})}
  game.race.state='finished';
  game.audio.beep(medal>=3?980:medal>=1?760:300,medal? .25:.4);
  const done=lesson;lesson=null;lessonUpgRestore(); // 先清再弹面板（重试按钮经 lessonRetry 重开）；课程结束还原改装档
  lessonRetry={def:done.def,v,medal,invalid:done.invalid,next:nx?nx.id:null}; // next=下一课 id（550 分发用）
  game.race.showResults();
}
// 课程成绩存储（030 pbKey 同款，kind='medal'）
function bestMedal(id){try{return +localStorage.getItem(pbKey('medal',id,0,'school'))||0}catch{return 0}}
function setBestMedal(id,m){try{localStorage.setItem(pbKey('medal',id,0,'school'),String(m))}catch{}}
// 课程列表渲染（课程 flyout 与主菜单课程页共用，550 分发 data-lesson）
function renderLessonList(box){
  box=box||$('lesson-pick');if(!box)return;
  box.innerHTML=LESSON_TIERS.map((tn,ti)=>{
    const ls=LESSONS.map((l,i)=>({l,i})).filter(x=>x.l.tier===ti);
    if(!ls.length)return '';
    return '<div class="stage-group">'+t(tn)+'</div>'+ls.map(({l,i})=>{
      const m=bestMedal(l.id),sp=CAR_SPECS[l.car];
      return '<button class="stage-btn" data-lesson="'+l.id+'"><b>'+LESSON_MEDALS[m]+' '+t(l.name)+'</b><span>'+tOr('car.'+l.car+'.name',sp.name)+' · '+t(l.hud)+'</span><em>'+t(l.hint)+'</em></button>';
    }).join('');
  }).join('');
}
// lessonRetry：成绩面板的「再次挑战」重开课程用；finishLesson 写入 {def,v,medal,invalid} 供重试与台架读取
let lessonRetry=null;
// lessonPrevCar：进课程前的玩家原车；链式开下一课沿用，正常开赛时还原
let lessonPrevCar=null;

function lessonSettings(){
  return RallyRuntime.settingsForSave(settings,lessonPrevCar,lessonUpgSave);
}

function exitLesson(){
  lesson=lessonRetry=null;
  lessonUpgRestore();
  if(lessonPrevCar){
    const car=lessonPrevCar;
    lessonPrevCar=null;
    selectCar(car);
  }
}
