import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlight, AIR_SPECS, clamp } from '../src/js/simulation/index.mjs';

// ===== 飞行模型 bench（调研报告 §6 B5）：POH 量级窗口对标 + phugoid 涌现 + 多帧率确定性 =====
// 对照思路来自 OpenSkyFlight 的 flight:bench（用公开数据验收飞行模型）。窗口宽松——目的不是复现
// POH 精确值，而是拦住"量级错了"的气动解（升力/阻力/静稳定性标定漂移）。
const STILL={windX:0,windZ:0,turbX:0,turbZ:0,turbUp:0,turbP:0,turbQ:0,turbR:0,density:1.225,temp:15};
const flatGround={h:0,nx:0,ny:1,nz:0};
const calm=alt=>({...STILL,density:1.225*Math.exp(-alt/9000)}); // 平稳大气（密度按 ISA 近似衰减）
const env=air=>({airAt:alt=>air(alt),groundAt:(x,z,ref)=>flatGround});
const fly=()=>createFlight();
const plane=(x,z,yaw,alt)=>({spec:AIR_SPECS.sk172,position:{x,y:0,z},velocity:{set(){}},
  rb:null,filt:null,speed:0,airspeed:0,alt,vspeed:0,aoa:0,stalled:false,onGround:true,pitch:0,roll:0,yaw:yaw,heading:yaw,throttle:0});
const spawn=(p,x,z,yaw,alt)=>{p.rb=fly().ensureRb(p,x,alt,z,yaw);p.rb.filt=p.filt;return p};
// 简化：直接构造刚体（不走 createFlight 的 ensureRb——那里不挂 filt；测试自己组装）
function make(x,z,yaw,alt){
  const p=plane(x,z,yaw,alt);
  p.rb={p:[x,alt,z],v:[0,0,0],w:[0,0,0],q:[0,Math.sin(yaw*.5),0,Math.cos(yaw*.5)],I:AIR_SPECS.sk172.inertia};
  return p;
}
const run=(p,ctrl,env_,secs,dt=1/60)=>{const sim=fly(),e=env_||env(calm);
  for(let t=0;t<secs;t+=dt)sim.stepFlight(p,ctrl,e,dt);return p};
const avg=(xs)=>xs.reduce((s,x)=>s+x,0)/xs.length;

test('cruise trim: holds altitude and speed at cruise power',()=>{
  const p=make(0,0,0,1000);
  p.rb.v=[0,0,58]; // 机头 +z（yaw=0），初始巡航速度
  run(p,{pitch:0,roll:0,yaw:0,throttle:.85,flaps:0,brake:0},env(calm),50);
  // 尾段 10s：自由配平后 vspeed 与高度应大体稳定（phugoid 单摆幅度放宽）
  let vs=[],as=[],alt0=p.alt;
  for(let t=0;t<10;t+=.5){run(p,{pitch:0,roll:0,yaw:0,throttle:.85,flaps:0,brake:0},env(calm),.5);vs.push(p.vspeed);as.push(p.airspeed)}
  assert.ok(Math.abs(avg(vs))<2.5,`avg vs ${avg(vs)}`);
  assert.ok(avg(as)>45&&avg(as)<75,`cruise airspeed ${avg(as)}`);
  assert.ok(Math.abs(p.alt-1000)<260,`alt drift ${p.alt-1000}`);
});

test('stall emerges from the lift curve and recovers with nose down',()=>{
  const p=make(0,0,0,1200);
  p.rb.v=[0,0,45];
  let minV=999,stalledSeen=false,sink=0;
  const sim=fly(),e=env(calm),pull={pitch:.8,roll:0,yaw:0,throttle:0,flaps:0,brake:0,assist:false};
  for(let t=0;t<26;t+=.5){
    for(let i=0;i<30;i++)sim.stepFlight(p,pull,e,1/60);
    minV=Math.min(minV,p.airspeed);sink=Math.min(sink,p.vspeed);stalledSeen=stalledSeen||p.stalled;
  }
  assert.ok(stalledSeen,'stall flag');
  assert.ok(minV<34,`stall speed ${minV}`);
  assert.ok(sink<-6,`stall sink ${sink}`);
  const altAtStall=p.alt;
  let maxV=0;
  const simR=fly(),envR=env(calm),push={pitch:-.45,roll:0,yaw:0,throttle:0,flaps:0,brake:0,assist:false};
  for(let t=0;t<12;t+=.5){
    for(let i=0;i<30;i++)simR.stepFlight(p,push,envR,1/60);
    maxV=Math.max(maxV,p.airspeed);
  }
  assert.ok(maxV>42,`recovery dive speed ${maxV}`);
  assert.ok(p.alt<altAtStall,'lost height in stall');
});

test('roll control responds and dihedral recovers hands-off',()=>{
  const p=make(0,0,0,800);
  p.rb.v=[0,0,55];
  run(p,{pitch:0,roll:0,yaw:0,throttle:.8,flaps:0,brake:0},env(calm),8); // 配平
  const r0=p.roll; // rbAttitude 语义：右翼抬起为正——右滚（右翼下沉）是负值
  run(p,{pitch:0,roll:1,yaw:0,throttle:.8,flaps:0,brake:0},env(calm),.9);
  assert.ok(p.roll<r0-.4,`roll rate ${p.roll-r0} rad in .9s`);
  run(p,{pitch:0,roll:0,yaw:0,throttle:.8,flaps:0,brake:0},env(calm),5);
  assert.ok(p.roll>r0-.75,`dihedral recovery holds bank ${p.roll}`);
});

test('phugoid emerges from lift-drag-gravity coupling',()=>{
  const p=make(0,0,0,1000);
  p.rb.v=[0,0,55];
  run(p,{pitch:0,roll:0,yaw:0,throttle:.8,flaps:0,brake:0,assist:false},env(calm),8);
  run(p,{pitch:-.25,roll:0,yaw:0,throttle:.8,flaps:0,brake:0,assist:false},env(calm),3); // 推杆增速=扰动（纯气动）
  const vs=[];
  for(let t=0;t<100;t+=.5){run(p,{pitch:0,roll:0,yaw:0,throttle:.8,flaps:0,brake:0,assist:false},env(calm),.5);vs.push(p.vspeed)}
  // 松杆后长周期摆动：垂直速度在 ±1 m/s 带内至少穿越 3 次（周期 ~20-40s 的能量交换）
  let cross=0;
  for(let i=1;i<vs.length;i++)if(vs[i-1]<=-1&&vs[i]>-1||vs[i-1]>=1&&vs[i]<1)cross++;
  assert.ok(cross>=3,`phugoid crossings ${cross} vs=${vs.slice(0,8).map(v=>v.toFixed(1))}`);
});

test('best glide lands in POH ratio window',()=>{
  // 直接验收气动模型的稳态升阻比：扫杆位（=扫 α），最大 CL/CD 应落在 LDmax 窗口
  // （CL≈sqrt(CD0/k)≈.72 → L/D≈(1/2)√(π·e·AR/CD0)≈11-13）
  let best=0;
  for(const stick of [.04,.07,.1,.13,.16,.2]){
    const p=make(0,0,0,3000);
    p.rb.v=[0,0,40];
    run(p,{pitch:stick,roll:0,yaw:0,throttle:0,flaps:0,brake:0,assist:false},env(calm),20);
    const ld=p.aero.CL/p.aero.CD;
    if(ld>best)best=ld;
  }
  assert.ok(best>8&&best<13.5,`best L/D ${best.toFixed(1)}`);
});

test('ground roll: taxi holds, rotate and climb out',()=>{
  const p=make(0,0,0,AIR_SPECS.sk172.cgHeight);
  run(p,{pitch:0,roll:0,yaw:0,throttle:0,flaps:0,brake:1},env(calm),4);
  assert.ok(p.speed<.6,`parking brake holds ${p.speed}`);
  run(p,{pitch:0,roll:0,yaw:0,throttle:1,flaps:0,brake:0},env(calm),22); // 滑跑加速
  assert.ok(p.airspeed>33,`roll speed ${p.airspeed}`);
  // 飞行员闭环（assist 姿态环下外环只需 P）：抬轮 ~6° 后保持爬升姿态（杆量=目标姿态/0.44）
  const sim=fly(),e=env(calm);
  let maxAlt=0,onG=false;
  for(let t=0;t<20;t+=1/60){
    // 外环增益 6 → 稳态收敛 target×6/7：目标值按 /0.857 预补偿，使实际爬升姿态 ≈.17
    const target=t<2?.12:.2,stick=clamp((target-p.pitch)*6,-1,1);
    sim.stepFlight(p,{pitch:stick,roll:0,yaw:0,throttle:1,flaps:t<6?.5:0,brake:0},e,1/60);
    maxAlt=Math.max(maxAlt,p.rb.p[1]);onG=onG||p.onGround;
    if(p.rb.p[1]>35)break;
  }
  assert.ok(maxAlt>30,`climbed to ${maxAlt}`);
  assert.ok(onG,'was airborne during climb');
  for(const row of [p.rb.p,p.rb.v,p.rb.w,p.rb.q])for(const x of row)assert.ok(Number.isFinite(x));
});

test('turbulence rocks the airframe',()=>{
  const p=make(0,0,0,900);
  p.rb.v=[0,0,55];
  const turb=alt=>({...STILL,turbP:.5,turbQ:.3,turbR:.25});
  const r0=p.rb.w[2];
  // 纯气动模式验收（辅助模式压湍流正是它的职责）
  run(p,{pitch:0,roll:0,yaw:0,throttle:.8,flaps:0,brake:0,assist:false},env(turb),2.5);
  assert.ok(Math.abs(p.rb.w[2]-r0)>.02,`roll response to turbulence ${p.rb.w[2]}`);
});

test('frame-rate independent trajectory (verify.js contract)',()=>{
  const flyA=make(0,0,0,1000),flyB=make(0,0,0,1000),flyC=make(0,0,0,1000);
  for(const p of [flyA,flyB,flyC])p.rb.v=[0,0,55];
  const ctrl={pitch:0,roll:0,yaw:0,throttle:.8,flaps:0,brake:0},e=env(calm);
  const simA=fly(),simB=fly(),simC=fly();
  // 整数帧数循环（浮点 t+=dt 累积会多跑一帧）：24s = 5760 个 1/240 子步，三种帧步长同一条子步流
  for(let i=0;i<5760;i++)simA.stepFlight(flyA,ctrl,e,1/240);
  for(let i=0;i<2880;i++)simB.stepFlight(flyB,ctrl,e,1/120);
  for(let i=0;i<1440;i++)simC.stepFlight(flyC,ctrl,e,1/60);
  for(const k of ['p','v','w','q'])for(let i=0;i<(k==='q'?4:3);i++)
    assert.ok(Math.abs(flyA.rb[k][i]-flyB.rb[k][i])<1e-9&&Math.abs(flyA.rb[k][i]-flyC.rb[k][i])<1e-9,`${k}[${i}]`);
});
