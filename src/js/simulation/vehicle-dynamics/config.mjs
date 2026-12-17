import {rimStyles} from './rim-styles.mjs';

// One policy for the driver, capability probes, AI rivals and network slots.
// The garage sliders belong to the human driver. ABS remains a vehicle option.
// lean = 骑手辅助档（settings.rider，0 真实 · 1 低 · 2 标准 · 3 街机）：倾角软上限/滑移护栏/
// 自动骑手，消费端在 490 的 riderSteer。摩托车专属，汽车忽略该字段。标定/AI/联机与玩家同口径，
// 档位改动经 setAssist 的"重算行车计划"保持一致。
export function drivingAssists(settings,manual){
  return {manual,esc:manual?assistLevel(settings.esc):3,tc:manual?assistLevel(settings.tc):3,abs:settings.abs!==false,
    lean:Math.min(3,assistLevel(settings.rider??2))};
}
function assistLevel(v){return typeof v==='number'?(v<0?0:v>3?3:Math.round(v)):v?2:0}
// 调校字段与范围（Garage 滑条 / MFD 的合法域；loadSettings 与 545-garage 共用这一张表）。
// tire = 配方序号（310 的 TYRE_COMPOUNDS：0 硬质 / 1 标准 / 2 软质 / 3 雨用 / 4 砂石）；
// wF/wR = 胎宽步数（±10 mm/格，相对 310 的原型宽度 tyreW）
// susp/damp：悬挂弹簧刚度 / 避震阻尼的倍率（写回 spec 的 suspK/suspD，防倾杆在 490 里按弹簧刚度比例联动）。
// 软悬挂颠簸路面接地好、姿态慢；硬悬挂响应快、侧倾小，但颠簸路面接地差——能力标定（440 跑真实物理）自动把这些算进 AI 判断
// tire：-1=按车型原厂装车配方（310 的 tire 序号，真实轮胎品类），0–12=车库替换配方（TYRE_COMPOUNDS 序号）
// toeF/toeR/camF/camR：四轮定位（度，GT 同款恒可调）。束角正=内束负=外束，外倾负=负外倾（默认 0=原厂名义定位，
// 物理上零漂移）；camF 上限留 +1 供实验。ride：离地间隙（mm，0=原厂，负=降车身；s1 起解锁）。
// suspF/suspR/dampF/dampR/arbF/arbR：每轴弹簧/阻尼/防倾杆细调倍率（s2 绞牙起解锁），默认 1=与整轴值逐位一致
const SETUP_FIELDS={bias:[.5,.72,.62],migrate:[0,1,.5],psi:[21,30,25.5],tire:[-1,12,-1],wF:[-3,3,0],wR:[-3,3,0],
  rimStep:[-2,3,0],rimF:[0,13,0],rimR:[0,13,0],rimStyle:[0,rimStyles.length-1,0],susp:[.75,1.3,1],damp:[.6,1.5,1],down:[.7,1.3,1],steer:[.8,1.2,1],drive:[-.08,.08,0],
  toeF:[-3,3,0],toeR:[-3,3,0],camF:[-4,1,0],camR:[-4,1,0],ride:[-40,0,0],
  suspF:[.8,1.25,1],suspR:[.8,1.25,1],dampF:[.7,1.4,1],dampR:[.7,1.4,1],arbF:[.6,1.6,1],arbR:[.6,1.6,1]};
const defaultSetup=()=>{const s={};for(const k in SETUP_FIELDS)s[k]=SETUP_FIELDS[k][2];return s};
// 改装档位持久化域（315 的 UPGRADE_CATALOG 是内容权威，这里只管合法域与默认值——loadSettings 在 315 载入前执行）
const UPGRADE_MAXES={p:3,w:2,b:2,l:3,s:3};
const defaultUpgrades=()=>({p:0,w:0,b:0,l:0,s:0});

export { assistLevel, SETUP_FIELDS, defaultSetup, UPGRADE_MAXES, defaultUpgrades };
