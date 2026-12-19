import {clamp} from '../../simulation/math.mjs';

// ===== 大气层（调研报告 §6 阶段 A）：ISA 标准大气 + 边界层风剖面 + Dryden 湍流 + 1-cos 阵风 =====
// 与"活参数表"对称的飞行侧大气通道：天气系统（auto/live/固定模式）原样复用，本模块只回答一个问题——
// "某高度上的空气是什么状态"。飞行器（未来 492）每帧 step(dt,env) 后 airAt(alt) 取风/湍流/密度，
// 气动力全部由空速 v_air = v − wind − turb 与密度驱动，绝不走 player-motion 侧风的"速度脉冲"近似。
// 湍流按 MIL-F-8785C 三段分层（<1000ft 低空 / 1000-2000ft 过渡 / >2000ft 高空 POE 表），
// 滤波器为 MIL-STD-1797A 离散式（JSBSim FGWinds.cpp eq.30-35 移植，Yeager 1998 报告）。
// 种子化 PRNG + 1/240 固定子步推进（与 490 主循环同频）：噪声只在物理步内按固定顺序消耗，
// 帧率变化不影响序列——verify.js 的多帧率确定性合约对湍流同样成立。
// 角速度扰动（p/q/r）是"颠簸中飞机自己滚"的来源（Yeager eq.8-17），对手感至关重要，不可省。

const FT=.3048; // ft→m（军标公式以 ft 为原生单位，内文沿用、出入口换算）
const ISA={T0:288.15,P0:101325,LAPSE:-.0065,R:287.0529,G:9.80665,GAMMA:1.4,H1:11000};
ISA.T1=ISA.T0+ISA.LAPSE*ISA.H1; // 216.65 K：平流层底等温
ISA.P1=ISA.P0*(ISA.T1/ISA.T0)**(ISA.G/(ISA.R*-ISA.LAPSE));
// MIL-F-8785C Fig.7（p.49）超越概率表：行=强度档 1(轻)…7(强)，列=高度(ft)，值=σ_w (ft/s)。
// 高空湍流强度只认这张表——档 1-2 在 15000ft 以上 σ=0，这正是"爬到高处突然安静"的物理来源
const POE_ALTS=[500,1750,3750,7500,15000,25000,35000,45000,55000,65000,75000,80000];
const POE_SIGMA=[
  [3.2,2.2,1.5,0,0,0,0,0,0,0,0,0],
  [4.2,3.6,3.3,1.6,0,0,0,0,0,0,0,0],
  [6.6,6.9,7.4,6.7,4.6,2.7,.4,0,0,0,0,0],
  [8.6,9.6,10.6,10.1,8,6.6,5,4.2,2.7,0,0,0],
  [11.8,13,16,15.1,11.6,9.7,8.1,8.2,7.9,4.9,3.2,2.1],
  [15.6,17.6,23,23.6,22.1,20,16,15.1,12.1,7.9,6.2,5.1],
  [18.7,21.5,28.4,30.2,30.7,31,25.2,23.1,17.5,10.7,8.4,7.2]];
// ISA：温度/气压/密度/声速。tDev=海平面温度偏差（K），恒温叠加；气压按标准温度算
// （真实大气里热天要几小时才把气压抬起来，游戏口径气压跟标准走，只让密度/声速吃到温度偏差）
export function isaAtmosphere(alt,tDev=0){
  const a=Math.max(0,+alt||0);
  let tK,p;
  if(a<=ISA.H1){
    tK=ISA.T0+ISA.LAPSE*a;
    p=ISA.P0*(tK/ISA.T0)**(ISA.G/(ISA.R*-ISA.LAPSE)); // 幂指数 ≈5.256
  }else{
    tK=ISA.T1;
    p=ISA.P1*Math.exp(-ISA.G*(a-ISA.H1)/(ISA.R*ISA.T1));
  }
  tK+=tDev;
  return {tempK:tK,pressure:p,density:p/(ISA.R*tK),sound:Math.sqrt(ISA.GAMMA*ISA.R*tK)};
}
// mulberry32：与 476 天气状态机同族的确定性随机流。大气用独立种子（476 里并入 stageSeed 但换常数），
// 不与赛道生成/阵雨抽签共享流——避免互相挪动消耗顺序（476:21 同款考虑）
function mulberry32(seed){
  let s=seed>>>0;
  return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
}
const FIXED_DT=1/240; // 湍流时间常数 τ=L/V 贴地最小 ~12ms，步长再粗会失真；与 490 stepVehicleMotion 同频
// POE 表线性插值（h_ft 限幅到表两端）
function poeSigma(idx,hft){
  const row=POE_SIGMA[clamp(idx,1,7)-1];
  if(hft<=POE_ALTS[0])return row[0];
  for(let i=1;i<POE_ALTS.length;i++){
    if(hft<POE_ALTS[i]){
      const f=(hft-POE_ALTS[i-1])/(POE_ALTS[i]-POE_ALTS[i-1]);
      return row[i-1]+(row[i]-row[i-1])*f;
    }
  }
  return row[POE_ALTS.length-1];
}
// 湍流强度档：雨 + 地表风的经验映射（MIL 档位天然就是游戏的"轻/中/强"旋钮，live 模式无需单独配置）。
// 无雨微风 10 m/s → 档 2；暴雨 25 m/s → 档 6
function turbIndex(rain,wind){return clamp(1+Math.round(rain*2.5+Math.min(wind,30)/12),1,7)}

export function createAtmosphere({seed=0,wingspan=9.15}={}){
  const rng=mulberry32(seed);
  const norm=()=>Math.sqrt(-2*Math.log(Math.max(1e-12,rng())))*Math.cos(6.283185307*rng()); // Box-Muller
  const b=wingspan/FT; // 翼展 ft：MIL 角速度扰动用的空间梯度尺度（JSBSim 缺省 30ft 同款兜底）
  // 滤波器状态（eq.30-35 的 x_{k-1}；全零起步——高空 POE=0 时输出严格为 0）
  let xu=0,xv=0,xvPrev=0,xw=0,xwPrev=0,xp=0,xq=0,xr=0,acc=0,t=0,gustTotal=0;
  const env={windX:0,windZ:0,temp:15,rain:0,lat:-41,alt:100,airspeed:40};
  const out={turbX:0,turbZ:0,turbUp:0,turbP:0,turbQ:0,turbR:0};
  const gust={active:false,t:0,dur:1,mag:0,dir:0};
  function substep(h){
    t+=h;
    const wind=Math.hypot(env.windX,env.windZ);
    // 1-cos 定型阵风（FGWinds CosineGust 的游戏化简化）：泊松节奏起风，包络 .5(1−cos πt/T) 0→1→0。
    // 幅值锚在地表风上，风向大体顺风 ±35°——雨越大风越大阵风越密
    if(gust.active){
      if((gust.t+=h)>=gust.dur)gust.active=false;
    }else if(rng()<(.02+env.rain*.06+Math.min(wind,25)*.004)*h){
      gust.active=true;gust.t=0;gust.dur=4+rng()*8;gustTotal++;
      gust.mag=(.5+.9*rng())*Math.max(wind,4);
      gust.dir=Math.atan2(env.windX,env.windZ)+(rng()-.5)*1.2;
    }
    // —— MIL-F-8785C 三段分层（FGWinds.cpp L285-299），内文全 ft / ft/s ——
    const V=Math.max(env.airspeed/FT,15); // 相对气流动速；下限防 τ→0（JSBSim 只挡 V=0，这里更保守）
    const hft=Math.max(env.alt/FT,10);    // 10 ft 以下贴地钳制（军标做法）
    const w20=Math.max(wind,1)/FT*(6.096/10)**.14; // 10 m 观测风折算到 20 ft 参考高度（ft/s，军标原生口径）
    let Lu,Lw,su,sw;
    if(hft<=1000){ // 低空模型：σ_w 由 20ft 风速决定（与雨无关，军标口径）
      Lu=hft/(0.177+0.000823*hft)**1.2;
      Lw=hft;
      sw=.1*w20;
      su=sw/(0.177+0.000823*hft)**.4;
    }else if(hft<=2000){ // 过渡带：低空模型 → 高空 POE 表线性插值
      Lu=Lw=1000+(hft-1000)/1000*750;
      sw=su=.1*w20+(hft-1000)/1000*(poeSigma(turbIndex(env.rain,wind),hft)-.1*w20);
    }else{ // 高空模型：长度恒 1750ft，强度只认 POE 表
      Lu=Lw=1750;
      sw=su=poeSigma(turbIndex(env.rain,wind),hft);
    }
    const Lp=Math.sqrt(Lw*b)/2.6,sp=1.9/Math.sqrt(Lw*b)*sw;
    const tu=Lu/V,tw=Lw/V,tp=Lp/V,tq=4*b/(Math.PI*V),tr=3*b/(Math.PI*V);
    const nu1=norm(),nu2=norm(),nu3=norm(),nu4=norm(); // 每子步固定顺序消耗 4 个正态（确定性关键）
    const u=(1-h/tu)*xu+su*Math.sqrt(2*h/tu)*nu1;                       // eq.30
    const v=(1-2*h/tu)*xv+su*Math.sqrt(4*h/tu)*nu2;                     // eq.31
    const w=(1-2*h/tw)*xw+sw*Math.sqrt(4*h/tw)*nu3;                     // eq.32
    const p=(1-h/tp)*xp+sp*Math.sqrt(2*h/tp)*nu4;                       // eq.33
    const q=(1-h/tq)*xq+Math.PI/4/b*(w-xwPrev);  // 俯仰扰动 = w 的空间梯度 eq.34
    const r=(1-h/tr)*xr+Math.PI/3/b*(v-xvPrev);  // 偏航扰动 = v 的空间梯度 eq.35
    xu=u;xv=v;xvPrev=v;xwPrev=xw;xw=w;xp=p;xq=q;xr=r;
    // 按风向方位角把 (u,v,w) 转到世界系（x=east,z=north；psiw=风吹向，JSBSim L369-371）。
    // u/v/w 是 ft/s 军标口径，线速度出口 ×FT 转 m/s；p/q/r 是 rad/s（1/ft·ft/s），不换算
    const psi=Math.atan2(env.windX,env.windZ),cp=Math.cos(psi),spp=Math.sin(psi);
    out.turbZ=(cp*u-spp*v)*FT; // north
    out.turbX=(spp*u+cp*v)*FT; // east
    out.turbUp=w*FT;           // 垂直分量（MIL eDown 的零均值噪声，符号约定对对称过程无影响）
    out.turbP=cp*p-spp*q;
    out.turbQ=spp*p+cp*q;
    out.turbR=r;               // 注：JSBSim 还转机体系（Tl2b）；这里无机体姿态，输出世界系，机体变换留给 492
  }
  return{
    get gusts(){return gustTotal},
    get time(){return t},
    get substeps(){return Math.round(t/FIXED_DT)},
    // env: {windX,windZ:10m 地表风 m/s｜temp:°C｜rain:0..1｜lat:纬度｜alt:所在高度 m｜airspeed:相对气流 m/s}
    step(dt,fresh){
      if(fresh)Object.assign(env,fresh);
      dt=Math.min(+dt||0,.12); // 防死亡螺旋：单帧最多 ~29 子步，超出积压放弃（490 MOTION_MAX_STEPS 同思路）
      for(acc+=dt;acc>=FIXED_DT;acc-=FIXED_DT)substep(FIXED_DT);
    },
    // 任意高度的空气状态。风剖面以 10 m 观测风为锚：h≤300m 幂律 (h/10)^.14 且贴地(h≤10m)恒等于
    // 锚点——车辆侧风/粒子/树摇若将来改读 airAt(0..10)，数值与现在完全一致；300m 以上再渐变增强
    // ~25%（FlightGear"高空风增强"启发式）。方向按科里奥利偏转：北半球顺时针 veer、南半球
    // 逆时针 back（新西兰在负半球），≤30°——FlightGear 边界层旋转思路的定常版
    airAt(alt){
      const wind=Math.hypot(env.windX,env.windZ);
      const h=Math.max(0,alt||0);
      const f=h<=10?1:h<=300?Math.pow(h/10,.14):Math.pow(30,.14)*(1+.25*(1-Math.exp(-(h-300)/4000)));
      const veer=(env.lat>=0?1:-1)*.5236*(1-Math.exp(-Math.max(0,h-10)/500)),cv=Math.cos(veer),sv=Math.sin(veer);
      const wx0=wind?env.windX/wind:0,wz0=wind?env.windZ/wind:1; // 锚点单位风向（风吹向）
      const dirX=wx0*cv+wz0*sv,dirZ=-wx0*sv+wz0*cv; // 顺时针旋转 θ（N→E）：x'=x cosθ+z sinθ
      const speed=f*wind;
      const ge=gust.active?gust.mag*.5*(1-Math.cos(Math.PI*gust.t/gust.dur)):0;
      const isa=isaAtmosphere(h,env.temp-15);
      return{windX:speed*dirX+ge*Math.sin(gust.dir),windZ:speed*dirZ+ge*Math.cos(gust.dir),
        windUp:0,gustX:ge*Math.sin(gust.dir),gustZ:ge*Math.cos(gust.dir),gustOn:gust.active,
        turbX:out.turbX,turbZ:out.turbZ,turbUp:out.turbUp,
        turbP:out.turbP,turbQ:out.turbQ,turbR:out.turbR,
        density:isa.density,pressure:isa.pressure,sound:isa.sound,temp:isa.tempK-273.15};
    }
  };
}
