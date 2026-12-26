// 手柄触觉输出。浏览器 Gamepad Haptics 只开放 dual-rumble（左右两颗偏心马达）；
// trigger-rumble（扳机马达）仅较新 Chrome + 新手柄支持，运行时探测、失败即缓存跳过。
// DualSense 的 HD 震动/自适应扳机走 USB 私有协议，网页不可达——分层只能靠双马达的
// 时机、左右配比和幅度表达：碰撞 > 落地 > 换挡 > 路面滚动（含引擎与打滑加重）> 重刹
// 扳机，菜单另有轻点通道。事件型各自冷却；连续型按 240ms 效果到期续期，一帧至多一条。
// settings.rumble=false 一律静默。
const CONTINUOUS_MS=240;
// 路面档次：强马达（低频）基础幅度，乘以车速因子。松软/颠簸路面更高。
const SURFACE_LEVELS={circuit:.05,tarmac:.07,wet:.11,ice:.07,gravel:.17,snow:.13,mud:.22,grass:.26};
// 打滑毛刺：slip（|横向速度|+2.4·轮滑）超过此值开始加重弱马达（高频）。
const SLIP_AT=3.5,SLIP_GAIN=.22,SLIP_MAX=.5;
const AIR_VY=2.2; // |垂直速度| 超过视为滞空（悬架抖动远低于此）
const IMPACT_AT=3.5;

export function createHaptics(getGame,getSettings,env=globalThis){
  // 冷却时间戳初始化为「很久以前」：时钟从 0 起步（可控时钟/部分浏览器）时首个事件必须能立即触发。
  let lastT=null,continuousUntil=-1e9,airT=0,peakVy=0,shiftHeld=false,triggerOk=null,trigT=-1e9;
  const fires={impact:-1e9,land:-1e9,shift:-1e9,tick:-1e9};
  const now=()=>{const v=env.performance?.now?.();return Number.isFinite(v)?v:Date.now()};
  const clamp01=v=>Math.max(0,Math.min(1,v));
  function actuator(){
    const game=getGame(),pad=game?.input?.gamepad;
    if(!pad?.connected)return null;
    const raw=env.navigator?.getGamepads?.()[pad.index];
    return raw?.vibrationActuator?.playEffect?raw.vibrationActuator:null;
  }
  function dual(act,ms,strong,weak){
    try{act.playEffect('dual-rumble',{duration:ms,strongMagnitude:clamp01(strong*(getSettings().padStrength??1)),weakMagnitude:clamp01(weak*(getSettings().padStrength??1))})}catch{}
  }
  // 扳机马达：新旧实现的参数名不一致，两套键一起给（未识别的成员按规范忽略）。
  function trigger(act,ms,level){
    if(triggerOk===false)return;
    level*=getSettings().padStrength??1;
    try{
      const p=act.playEffect('trigger-rumble',
        {duration:ms,startDelay:0,strongMagnitude:level,weakMagnitude:level,leftTrigger:level,rightTrigger:level});
      Promise.resolve(p).then(()=>{triggerOk=true}).catch(()=>{triggerOk=false});
      triggerOk=true;
    }catch{triggerOk=false}
  }
  // 游玩通道，每帧调用（照片/摆渡模式下上层短路不调）。
  function update(){
    const act=actuator();
    if(!act||getSettings().rumble===false)return;
    const game=getGame(),car=game?.car,t=now(),dt=lastT==null?.016:Math.min(.1,(t-lastT)/1000);
    lastT=t;
    const racing=game.race?.state==='racing';
    const speed=Math.abs(car?.speed||0);
    const vy=car?.rb?.v?.[1]||0;
    // 碰撞：合拢速度越阈值的上升沿，幅度随强度，并压掉随后的连续型
    const impact=racing?car?.impactSpeed||0:0;
    if(impact>=IMPACT_AT&&t-fires.impact>160){
      fires.impact=t;continuousUntil=t+160;
      const strong=Math.min(1,impact/18);
      dual(act,140,strong,strong*.7+.15);
      return;
    }
    // 滞空/落地：rb 垂直速度作判据（不依赖悬架间隙单位）。快速下坠积累峰值，
    // 触地（垂直速度归零）沿按滞空下坠速度给落地震。
    if(racing&&Math.abs(vy)>AIR_VY){
      airT+=dt;peakVy=Math.max(peakVy,Math.abs(vy));
    }else{
      if(airT>.18&&peakVy>AIR_VY&&racing&&t-fires.land>350){
        fires.land=t;continuousUntil=t+120;
        const strong=Math.min(.85,.3+Math.min(1,peakVy/9)*.55);
        dual(act,110,strong,.4+.3*strong);
      }
      airT=0;peakVy=0;
    }
    // 换挡：shiftT 计时器上升沿（310 换挡时置 shiftTime），升挡低频顿挫、降挡高频补油
    const shifting=racing&&(car?.shiftT||0)>.02;
    if(shifting&&!shiftHeld&&t-fires.shift>140){
      fires.shift=t;continuousUntil=t+90;
      const up=(car?.shiftDir||1)>0;
      dual(act,80,up?.45:.25,up?.15:.55);
    }
    shiftHeld=shifting;
    // 路面滚动（连续）：路面档次×车速定强马达；引擎转速并入弱马达（高频率），
    // 打滑（漂移/轮滑）叠加高频毛刺——弱马达=高频马达，正好表达"粗糙"。
    if(racing&&airT<=.18&&speed>1.5&&t>continuousUntil){
      const level=SURFACE_LEVELS[car.surface]||.06;
      const slip=car?.slip||0,rpm=clamp01(car?.rpm||0);
      const moto=car.spec?.bike&&!car.spec.bicycle;
      const fork=moto?clamp01(Math.abs(car.rb?.forkOffset||0)/.035):0;
      const rear=moto?clamp01((Math.abs(car.rearSlip||0)-.06)/.18):0;
      const strong=Math.max(.38*fork,level*(.45+.55*Math.min(1,speed/26)),rpm*.1);
      const weak=Math.max(.55*rear,strong*.45,rpm*.28,slip>SLIP_AT?Math.min(SLIP_MAX,(slip-SLIP_AT)*SLIP_GAIN):0);
      dual(act,CONTINUOUS_MS,strong,weak);
      continuousUntil=t+CONTINUOUS_MS-30;
    }
    // 重刹扳机（仅 trigger-rumble 手柄）：高速重刹时长振扳机，近似限位反馈
    const brake=racing?game.input?.state?.brake||0:0;
    if(brake>.2&&speed>8&&t-trigT>280){trigT=t;trigger(act,240,clamp01(brake*.9))}
  }
  // 菜单轻点：焦点移动=弱马达轻擦，确认=双马达短顿，返回=弱马达回擦。
  function tick(kind='move'){
    if(getSettings().rumble===false)return;
    const act=actuator();if(!act)return;
    const t=now();if(t-fires.tick<60)return; // 焦点快速连续移动时按帧节流
    fires.tick=t;
    if(kind==='confirm')dual(act,60,.3,.42);
    else if(kind==='back')dual(act,45,.08,.25);
    else dual(act,35,.04,.2);
  }
  return {update,tick};
}
