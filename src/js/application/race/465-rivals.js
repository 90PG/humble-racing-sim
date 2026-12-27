
// ===== 比赛模式：AI 对手车队（真实环形赛道通用）=====
// 每台对手 = lite 车（320 makeCar 只建一款壳）+ 自己的偏移走线（demo.line 横移一份 personality）+
// 自己的驾驶计划（445 buildDrivePlan）+ 自己的 controls，大脑就是玩家的自动驾驶链（450 planDriveCtx）：
// 同一套物理、同一套转向机/数字斜坡、同一份轮胎模型，无任何抓地特权——快慢全由速度剖面缩放（难度档）
// 与比赛智能（跟车封顶/超车偏线/并排避让）决定。车车碰撞是 OBB×OBB 双体冲量（本文件 collideCarPair），
// 本地和房主统一推进车队，在每个固定子步后按发车格顺序处理接触。
// 编排（发车格/计圈/名次/结算）在 480-race.js；本文件只管车队本身。
const RIVAL_NAMES=['陈骁','林悦','健一','Sofia','Marcus','阿依','Diego','Yuki'];
const RIVAL_PAINTS=[0xc9342e,0x2e5fc9,0xd8973c,0x2f9e5e,0x8e4ec9,0x2b9fa8,0xc9568e,0x9aa4a8];
const RIVAL_SKILLS={rookie:[.85,.03,.35],amateur:[.92,.02,.25],pro:[.985,.012,.12]}; // [剖面速度系数, 个体散布, 额外反应延迟 s]
// Only human multiplayer slots use the room identification colours.
function rivalColorOf(i,type){
  if(type!=null){
    const options=CAR_SPECS[type].paintOptions;
    return options[i%options.length].hex;
  }
  return '#'+RIVAL_PAINTS[i%RIVAL_PAINTS.length].toString(16).padStart(6,'0');
}
// 玩家是否处于比赛发车格（race.start 的竞速分支调）：只做真实赛道（stageDef.real），虚构拉力段/漫游不参赛；
// 面板对手数 0=单人计时
function raceModeWanted(){return !!game.stageDef&&!!game.stageDef.real&&!game.track.roam&&!!settings.raceOpp}
function rivalsActive(){return !!game.rivals}
// —— 对手走线：基础线（demo.line）按 smooth personality 横移 ±1.2 m ——
// 同场各车走线不完全重合，超车/并排才有空间；off 输出“该样点距中线的总横移”（445 边缘余量与
// 大脑的目标横向都按它算），qx/qz=基础线点+右法线×personality
function rivalLine(r,rng){
  const base=demo.line,n=base.n,S=game.track.samples,halfW=game.track.width*.5;
  const a1=.45+rng()*.85,p1=rng()*6.283184,f1=1+Math.floor(rng()*2),a2=.2+rng()*.4,p2=rng()*6.283184;
  const qx=new Float64Array(n+1),qz=new Float64Array(n+1),off=new Float64Array(n+1);
  for(let i=0;i<n;i++){
    const s=S[i],u=s.length/Math.max(1,game.track.length)*6.283184;
    let o=a1*Math.sin(f1*u+p1)+a2*Math.sin(3*u+p2);
    const room=Math.max(0,halfW-1.9-Math.abs(base.off[i]||0)); // 总横移不得把车顶到路缘（基础线已带 off）
    o=clamp(o,-room,room);
    off[i]=(base.off[i]||0)+o;
    qx[i]=base.qx[i]+s.r.x*o;qz[i]=base.qz[i]+s.r.z*o;
  }
  qx[n]=qx[0];qz[n]=qz[0];off[n]=off[0];
  return{qx,qz,off,n,key:base.key,lim:base.lim,time:0};
}
// —— 车队条目壳（465 AI 与 466 联机共用）：lite 车壳 + 空白比赛条目，强制互异涂装。
// AI 再补走线/计划/难度（rivalsBuild），联机真人条目只挂 r.peer 交网络驱动（466）——
function rivalEntry(type,color,name,ai=false){
  const c=makeCar(type,true);
  const r={car:c,ctl:{steer:0,throttle:0,brake:1,handbrake:false},ai:{},opts:{bias:0,vCap:null,speedFac:1},
    fac:1,speedFac:1,name,color,bias:0,biasT:0,vCap:null,line:null,plan:null,
    delay:0,started:false,armed:false,laps:0,finishTime:null,settled:false,disconnected:false,prevS:null,s:0,lat:0,progress:0,order:2,
    stuck:{t:0,s:0,x:0,z:0,i:-9999,n:0,cool:0,tip:0}};
  c.rivalPaint={paint:color};
  if(ai){
    const shape=CAR_SHAPES[type],spec=CAR_SPECS[type];
    const paired=spec.paintOptions.find(option=>option.hex===color);
    const matching=shape.roofMatchesPaint||shape.ndTop==='rf'||type==='majesta04'||type==='grs184';
    c.rivalPaint.factory=true;
    c.rivalPaint.roof=matching?color:(shape.roofColor??spec.accentColor??color);
    c.rivalPaint.rim=paired?.rimColor??shape.rimColor;
  }
  c.setType(type);
  return r;
}
// —— 建队（race.start 竞速分支调）：车型按 CAR_ORDER 从玩家车后顺次取（互不重复），
// 计划在倒计时里同步暖好（planCaps 首见车型会跑真实物理标定，有几百毫秒一次性的卡顿，倒计时消化）——
function localGridTypes(){
  const roster=CAR_ORDER.filter(id=>id===settings.car||!CAR_SPECS[id].bicycle);
  const player=Math.max(0,roster.indexOf(settings.car));
  const n=raceModeWanted()?clamp(Math.round(settings.raceOpp||0),0,7):0;
  return Array.from({length:n+1},(_,i)=>roster[(player+i)%roster.length]);
}
function rivalsBuild(){
  rivalsDispose();
  const n=clamp(Math.round(settings.raceOpp||0),0,7);
  if(!n||!raceModeWanted())return null;
  const SK=RIVAL_SKILLS[settings.raceSkill]||RIVAL_SKILLS.amateur;
  const rng=mulberry32(((stageSeed^0x5EED)>>>0)+n*31);
  const types=localGridTypes();
  const list=[],used=[];
  for(let i=0;i<n;i++){
    const type=types[i+1];
    let color=rivalColorOf(i,type);
    // 不同车型的出厂色板可能撞同色（如各系共有的 Alpine White），同场仍强制互异。
    for(let k=1;used.includes(color)&&k<=8;k++)color=rivalColorOf(i+k,type);
    used.push(color);
    const r=rivalEntry(type,color,RIVAL_NAMES[i%RIVAL_NAMES.length],true);
    const fac=clamp(SK[0]+(rng()-.5)*2*SK[1],.8,1.03);
    r.fac=fac;r.speedFac=fac;r.opts.speedFac=fac;
    r.delay=SK[2]+rng()*.3; // 发车反应差（真实发车不齐拍）
    r.line=rivalLine(r,rng);
    r.plan=buildDrivePlan(r.car.spec,r.line,r.car);planLapState(r.plan,r.car);
    list.push(r);
  }
  game.rivals={list,brainT:.2,standings:null,playerPos:n+1,playerSlot:n,raceLaps:clamp(Math.round(settings.raceLaps||1),1,9)};
  rivalsGrid();
  if(game.ghost)game.ghost.root.visible=false; // 比赛里幽灵车让位给实体对手
  return game.rivals;
}
function rivalsDispose(){
  if(!game.rivals)return;
  for(const r of game.rivals.list)disposeCar(r.car);
  game.rivals=null;
}
// —— 发车格：终点线前两列错位（F1 式），首格离线 7 m、排距 8 m、半格错位 4 m；
// 玩家的格子由 rivals.playerSlot 决定（单人=末位；联机房主=杆位，466 netFleetBuild）——
function rivalsGrid(){
  if(!game.rivals)return;
  const total=game.rivals.list.length+1,finIdx=game.track.checkpoints[game.track.checkpoints.length-1].index;
  const finLen=game.track.samples[Math.min(finIdx,game.track.count)].length;
  const slotAt=k=>{
    const back=7+Math.floor(k/2)*8+(k%2)*4,tgt=finLen-back;
    let lo=0,hi=game.track.count;
    while(lo<hi){const mid=(lo+hi)>>1;if(game.track.samples[mid].length<tgt)lo=mid+1;else hi=mid}
    return clamp(lo,1,game.track.count-2);
  };
  game.rivals.motionAcc=0;
  const entries=game.rivals.list.slice();
  entries.splice(clamp(game.rivals.playerSlot==null?game.rivals.list.length:game.rivals.playerSlot,0,game.rivals.list.length),0,null); // null=玩家占位
  for(let k=0;k<total;k++){
    const isPlayer=entries[k]==null,c=isPlayer?game.car:entries[k].car;
    c.gridSlot=k;
    c.motionAcc=0;
    const idx=slotAt(k),s=game.track.samples[idx];
    c.reset(idx); // 摆到基础线样点上、车头对线（rb 由 resetPowertrain 清掉，首步重建）
    const baseOff=demo.line&&demo.line.n===game.track.count?(demo.line.off[Math.min(idx,game.track.count-1)]||0):0;
    const shift=(k%2===0?-1:1)*game.track.width*.42-baseOff; // 左右两列，距中线 ±0.42×宽
    c.position.x+=s.r.x*shift;c.position.z+=s.r.z*shift;
    c.root.position.copy(c.position);
    if(!isPlayer){const r=entries[k];r.prevS=null;r.started=false;r.armed=false;r.laps=0;r.finishTime=null;r.settled=false;r.disconnected=false;r.bias=0;r.biasT=0;r.vCap=null}
    ensureRb(c); // 倒计时静止在格上也有刚体：第一帧车车碰撞（有人偷油顶车）就有质量
  }
}
// 绿旗（480 倒计时结束调）：各车按自己的反应时间放刹车
function rivalsGo(){if(!game.rivals)return;for(const r of game.rivals.list)r.goT=r.delay}
// —— 车车碰撞（双体冲量）：2D SAT 找最小穿透轴，位置按质量反比摊、
function prepareRivalMotion(r){
  const c=r.car;
  const refY=c.refY!=null?c.refY:c.position.y,forward=new T.Vector3(Math.sin(c.yaw),0,Math.cos(c.yaw));
  const right=new T.Vector3(forward.z,0,-forward.x);
  const wheelNear=[];
  const wheels=(r.sampleWheels??vehicleWheels)(c.spec,(x,z)=>{
    const near=game.track.nearest(c.position.x+forward.x*z+right.x*x,c.position.z+forward.z*z+right.z*x,c.trackIndex,refY);
    wheelNear.push(near);
    return game.track.surface(near.index,near.distance);
  });
  if(wheelNear.length===wheels.length&&lineGripFactor)for(let wi=0;wi<wheels.length;wi++)wheels[wi].grip*=lineGripFactor(wheelNear[wi].index,wheelNear[wi].distance);
  const surface=game.track.surface(c.trackIndex,c.distance),px=c.position.x,pz=c.position.z;
  const cn=contactNormal(px,pz,c.trackIndex,refY,{h:0,nx:0,ny:1,nz:0});
  const groundAt=(x,z)=>({h:contactHeight(x,z,c.trackIndex,refY),nx:cn.nx,ny:cn.ny,nz:cn.nz});
  // 联机真人条目用成员自己的口径（466 netFleetBuild 落盘），AI 与单机沿房主设置——默认值与旧版逐位一致
  const assists=r.netAssists||RallyRuntime.drivingAssists(settings,false);
  c.impactSpeed=0;
  return {car:c,wind:net.environment,controls:r.ctl,wheels,surface,assists,power:Math.min(1,game.stageDef.power),groundAt,refY,r};
}
function finishRivalMotion({car:c,refY},dt){
  const near=game.track.nearest(c.position.x,c.position.z,c.trackIndex,refY);
  c.trackIndex=near.index;c.distance=near.distance;
  c.surface=game.track.surface(near.index,near.distance);c.offroad=c.surface==='grass';
  c.refY=Math.max(c.position.y,refY-8*dt);
  c.ax=c.loadAx;c.ay=c.loadAy;
  c.slip=Math.abs(c.lateral)+c.wheelspin*2.4;
}
// 自愈（460 玩家版的对手简化）：翻覆 1.5 s / 陷住 3 s 或爬行 8 s → 就近回线重来；反复卡退 240 样点助跑，
// 再不行前跳 520 样点绕过坏路。不碰玩家 race.penalty——对手的成绩由他们自己吃亏
function rivalSelfHeal(r,dt){
  const c=r.car,sk=r.stuck;
  if(sk.cool>0)sk.cool-=dt;
  const tipped=vehicleTipped(c.rb);
  sk.tip=tipped?sk.tip+dt:0;
  if(sk.tip>1.5&&sk.cool<=0){sk.tip=0;sk.cool=2;rivalResetTo(r,Math.max(0,c.trackIndex-160));return}
  const dx=c.position.x-sk.x,dz=c.position.z-sk.z;
  if(dx*dx+dz*dz>.09){sk.t=0;sk.x=c.position.x;sk.z=c.position.z}
  else if(Math.abs(c.speed)<2)sk.t+=dt;
  if(Math.abs(c.speed)<3)sk.s+=dt;else sk.s=0;
  if((sk.t>3||sk.s>8)&&sk.cool<=0){
    sk.n=Math.abs(c.trackIndex-sk.i)<40?sk.n+1:1;sk.i=c.trackIndex;sk.t=0;sk.s=0;sk.cool=2;
    rivalResetTo(r,sk.n===1?Math.max(0,c.trackIndex-240):(c.trackIndex+520)%game.track.count);
  }
}
function rivalResetTo(r,idx){
  r.car.reset(idx); // 落在基础线上（car.reset 口径），自己 1–2 m 的偏移线由跟踪回线拉回
  r.bias=0;r.biasT=0;r.vCap=null;
  const s=game.track.samples[r.car.trackIndex];
  r.prevS=s.length; // 重置弧长基线：复位造成的倒退跳变不进计圈判定
  r.armed=false;
  r.stuck.cool=2;
}
// —— 大脑（8 Hz）：感知=对每台他车（含玩家）的弧长差+横向差；并排→横向撑开+贴速；
// 前方同走廊→更快且直道就超（往空侧偏 3.4 m），否则跟车封顶防追尾；空场→回自己线、不封顶 ——
// bias 逐帧以 ≤1.4 m/s 逼近目标（真车手换线的横向速度量级），planDriveCtx 的跟踪回线跟随它
function rivalBrains(){
  if(!game.rivals)return;
  const L=game.track.length,halfW=game.track.width*.5,maxLat=halfW-1.7;
  const pl=playerArcLat(),plV=Math.abs(game.car.speed);
  for(const r of game.rivals.list){
    if(!r.line||!r.plan)continue; // 联机真人条目没有走线/速度剖面(466):AI 只在下面的感知环里把他们当对象,不替他们算大脑
    const c=r.car,myIdx=c.trackIndex;
    const lineLat=r.line.off[Math.min(myIdx,r.line.n-1)]||0;
    const g=r.plan.geo,gN=g.n,avgDs=game.track.length/gN;
    const kAt=m=>{ // 前方 m 米处的平滑曲率（直线判据用）
      const x=((myIdx+Math.round(m/avgDs))%gN+gN)%gN;
      return Math.abs(g.k[x]);
    };
    let biasT=0,vCap=null;
    for(const o of game.rivals.list){
      if(o===r||o.disconnected)continue;
      let ds=o.s-r.s;if(ds<-L*.5)ds+=L;else if(ds>L*.5)ds-=L;
      const res=rivalPerceive(r,o.lat,Math.abs(o.car.speed),ds,lineLat,kAt,maxLat);
      if(res){if(res.bias!=null)biasT=res.bias;if(res.cap!=null)vCap=Math.min(vCap??1e9,res.cap)}
    }
    // 玩家也是要避/要超的对象（对手眼里玩家就是第 8 台车）
    let dsp=pl.s-r.s;if(dsp<-L*.5)dsp+=L;else if(dsp>L*.5)dsp-=L;
    const resp=rivalPerceive(r,pl.lat,plV,dsp,lineLat,kAt,maxLat);
    if(resp){if(resp.bias!=null)biasT=resp.bias;if(resp.cap!=null)vCap=Math.min(vCap??1e9,resp.cap)}
    // 目标横向不得出界：bias 相对自己线上的位置 clamp（bias+lineLat ∈ ±maxLat）
    r.biasT=clamp(biasT,-maxLat-lineLat,maxLat-lineLat);
    r.vCap=vCap!=null?Math.max(3,vCap):null;
  }
}
// 单个对象的避让/超车判定：返回 {bias}（相对自己走线的目标横移）与/或 {cap}（速度封顶），null=无感
function rivalPerceive(r,oLat,oV,ds,lineLat,kAt,maxLat){
  const dL=oLat-r.lat;
  if(ds>-5.5&&ds<7&&Math.abs(dL)<2.9){ // 并排/贴尾：横向撑开 + 贴住前车速度
    const dir=dL>=0?-1:1,tgt=clamp(oLat+dir*2.9,-maxLat,maxLat);
    return{bias:tgt-lineLat,cap:ds>-1?Math.max(4,oV*.96):null};
  }
  if(ds>=7&&ds<48&&Math.abs(dL)<2.6){ // 前方同走廊
    const myV=Math.abs(r.car.speed);
    if(myV>oV+1.2&&kAt(ds+14)<1/75){ // 直道且更快：往空侧超
      const roomR=maxLat-oLat,roomL=oLat+maxLat;
      const pass=roomR>roomL?1:-1,tgt=clamp(oLat+pass*3.4,-maxLat,maxLat);
      return{bias:tgt-lineLat};
    }
    // 跟车：按前车速度+距离+本车制动能力倒算安全速度封顶
    const sf=game.track.surface(r.car.trackIndex,0),cap=r.plan.caps.surf[sf];
    const br=cap?planAt(cap.br,myV)*.8:7,gap=3.4+oV*.12;
    return{cap:Math.sqrt(Math.max(0,oV*oV+2*br*Math.max(0,ds-gap)))};
  }
  return null;
}
// —— 计圈/进度（每帧）：终点线平面用样点弧长 wrap 判（过半程武装，防倒车刷圈）；
// 发车格在终点线前，第一冲线=开始计圈（与玩家 outLap 同语义），此后每冲线=完成一圈 ——
function rivalProgress(r){
  const c=r.car,near=game.track.nearest(c.position.x,c.position.z,c.trackIndex,c.refY);
  c.trackIndex=near.index;c.distance=near.distance;
  const sm=game.track.samples[near.index],s=sm.length,L=game.track.length;
  if(r.prevS!=null&&r.finishTime==null&&!r.settled){
    if(r.prevS-s>L*.5){ // 前向冲线
      if(!r.started){r.started=true;r.lapT0=game.race.time}
      else if(r.armed){
        r.laps++;r.armed=false;r.lapT0=game.race.time;
        if(r.laps>=game.rivals.raceLaps)r.finishTime=game.race.time;
      }
    }else if(s-r.prevS>L*.5)r.armed=false; // 倒车跨线：不计数
  }
  if(s>L*.5)r.armed=true;
  r.prevS=s;r.s=s;
  r.lat=(c.position.x-sm.p.x)*sm.r.x+(c.position.z-sm.p.z)*sm.r.z;
  r.progress=r.started?r.laps*L+s:s-L;
}
function playerArcLat(){
  const s=game.track.samples[game.car.trackIndex];
  return{s:s.length,lat:(game.car.position.x-s.p.x)*s.r.x+(game.car.position.z-s.p.z)*s.r.z};
}
// —— 兜底补时（只在「不可能再等到真冲线」时用）：联机断线后停摆的影子车、切后台断流的真人、
// 或等待超时仍卡死的车。正常流程一律等最后一台车真到线（480 playerCrossed / rivalsRaceOver）——
// 推算只是防挂死的保险，不是结算方式。AI 用自己计划的速度剖面沿剩余赛程积分，联机真人按配速。
function playerRaceProgress(){
  const s=game.track.samples[game.car.trackIndex].length;
  return game.race.outLap?s-game.track.length:Math.max(0,game.race.lap-1)*game.track.length+s;
}
function rivalPlanRemain(P,j,rem,fac){
  const n=P.n,ds=P.geo.ds,v=P.vFly||P.v;
  let t=0,left=rem,i=((j|0)%n+n)%n,guard=(game.rivals.raceLaps+2)*(n+2);
  while(left>1e-4&&guard-->0){ // 逐样点积分：段长 ds[i+1]（ds[1]=样点 0→1），目标速度乘本车速度系数
    const seg=Math.max(.02,ds[i+1]||1),vv=Math.max(3,(v[i]||0)*(fac||1)),step=Math.min(seg,left);
    t+=step/vv;left-=step;i=(i+1)%n;
  }
  return t;
}
function rivalPaceRemain(prog,now,speed){
  const L=game.track.length,rem=game.rivals.raceLaps*L-prog;
  if(rem<=0)return now;
  if(prog<=0&&Math.abs(speed)<2)return null; // 未起步且停着=退赛，不编成绩
  const avg=now>2?Math.max(0,prog)/now:0,v=Math.max(6,avg,Math.abs(speed)*.6);
  return now+rem/v;
}
function rivalProjectTime(r,now){
  if(r.finishTime!=null)return r.finishTime;
  const rem=game.rivals.raceLaps*game.track.length-r.progress;
  if(!(rem>0))return now;
  if(!r.started&&r.progress<=0&&Math.abs(r.car.speed)<2)return null;
  if(r.plan&&r.plan.v&&r.plan.geo)return now+rivalPlanRemain(r.plan,r.car.trackIndex,rem,r.speedFac);
  return rivalPaceRemain(r.progress,now,r.car.speed);
}
// 兜底补时：只结算 pred 选中的、还没到线的车（pred 省略=全部）。返回本次补了几台
function rivalsSettleRemaining(now,pred){
  if(!game.rivals)return 0;
  let n=0;
  for(const r of game.rivals.list)if(r.finishTime==null&&!r.settled&&(!pred||pred(r))){
    r.finishTime=rivalProjectTime(r,now);r.settled=true;n++;
  }
  if(n)rivalsOrder();
  return n;
}
// 比赛结束：本车冲线，且全场均已冲线或完成兜底结算。
function rivalsRaceOver(){
  if(!game.rivals||game.race.playerFin==null)return false;
  for(const r of game.rivals.list)if(r.finishTime==null&&!r.settled)return false;
  return true;
}
// —— 名次（8 Hz）：完赛者按成绩在前，未完赛按 (圈数×圈长+当前弧长) 排；gap 按分差/车速折秒 ——
function rivalsOrder(){
  if(!game.rivals)return;
  const rows=[];
  rows.push({player:true,name:net.on?netMyName():t('race.you'),tag:tOr('car.'+settings.car+'.tag',CAR_SPECS[settings.car].tag),fin:game.race.playerFin!=null?game.race.playerFin:null,
    prog:playerRaceProgress(),v:Math.abs(game.car.speed)});
  for(const r of game.rivals.list)rows.push({r,name:r.name,tag:tOr('car.'+r.car.spec.id+'.tag',r.car.spec.tag),fin:r.finishTime,prog:r.progress,v:Math.abs(r.car.speed)});
  const fin=rows.filter(e=>e.fin!=null).sort((a,b)=>a.fin-b.fin);
  const run=rows.filter(e=>e.fin==null).sort((a,b)=>Number(!!a.r?.settled)-Number(!!b.r?.settled)||b.prog-a.prog);
  const order=[...fin,...run];
  order.forEach((e,i)=>{
    e.pos=i+1;
    if(e.r)e.r.order=i+1;
    if(i){const prev=order[i-1];e.gap=Math.max(0,(prev.prog-e.prog)/Math.max(6,e.v))}
    else e.gap=0;
  });
  game.rivals.standings=order;
  game.rivals.playerPos=order.find(e=>e.player).pos;
}
// HUD（520）用：名次/圈数/前车差距
function raceHudInfo(){
  if(!game.rivals||!game.race)return null;
  const st=game.rivals.standings&&game.rivals.standings.find(e=>e.player);
  return{pos:st?st.pos:game.rivals.playerPos,total:game.rivals.list.length+1,
    lap:clamp(game.race.lap,1,game.rivals.raceLaps),laps:game.rivals.raceLaps,gap:st&&st.gap?st.gap:0};
}
// —— 每帧驱动（480 race.update 竞速分支调，玩家 updateCar 之后）。
// 联机真人条目（r.net，466）不跑大脑：房主把网络输入直写他们的 controls，物理/计圈与 AI 同一条 ——
function updateRivals(dt,includePlayer=false){
  if(!game.rivals||dt<=0)return;
  const player=includePlayer?preparePlayerMotion(dt):null;
  const motions=[];
  let hasAI=false;
  for(const r of game.rivals.list){
    if(r.disconnected||r.remote)continue;
    if(r.net)netHostDrive(r,dt);
    else{hasAI=true;rivalDrive(r,dt)}
    motions.push(prepareRivalMotion(r));
  }
  stepFleet(game.rivals,player?[player,...motions]:motions,dt);
  if(player)finishPlayerMotion(player,dt);
  for(const m of motions){
    finishRivalMotion(m,dt);
    rivalProgress(m.r);
  }
  for(const m of motions)m.car.updateVisual(dt,m.controls);
  game.rivals.brainT-=dt;
  if(game.rivals.brainT<=0){game.rivals.brainT=.12;if(hasAI)rivalBrains();rivalsOrder()}
}
function rivalDrive(r,dt){
  const c=r.car;
  // 计划保鲜：辅助开关/盘温桶变化时重算（与玩家 AI 460 同策略同键）
  if(r.plan?.key!==planKey(c.spec.id,c)){r.plan=buildDrivePlan(c.spec,r.line,c);planLapState(r.plan,c)}
  if(game.race.time<(r.goT||0)){ // 发车反应差：绿旗后各车按自己的反应时间放刹车
    r.ctl.steer=0;r.ctl.throttle=0;r.ctl.brake=1;return;
  }
  rivalSelfHeal(r,dt);
  const halfW=game.track.width*.5,maxLat=halfW-1.7;
  r.bias+=clamp(r.biasT-r.bias,-1.4*dt,1.4*dt);
  r.bias=clamp(r.bias,-maxLat,maxLat);
  r.opts.bias=r.bias;r.opts.vCap=r.vCap;r.opts.speedFac=r.fac;
  planDriveCtx(c,r.plan,r.line,r.ctl,dt,r.ai,null,r.opts);
}
