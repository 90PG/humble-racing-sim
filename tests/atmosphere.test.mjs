import test from 'node:test';
import assert from 'node:assert/strict';
import {createAtmosphere,isaAtmosphere} from '../src/js/application/weather/atmosphere.mjs';

const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`expected ${a} ≈ ${b} ±${tol}`);

test('ISA standard atmosphere matches reference values',()=>{
  const sea=isaAtmosphere(0);
  near(sea.tempK,288.15,1e-9);          // 15 °C
  near(sea.pressure,101325,1e-6);
  near(sea.density,1.2250,.002);
  near(sea.sound,340.29,.3);
  const topo=isaAtmosphere(11000);      // 对流层顶
  near(topo.tempK,216.65,.01);
  near(topo.pressure,22632,30);
  near(isaAtmosphere(5500).pressure,50500,60);
  // 热天偏差只进温度/密度/声速，气压跟标准走
  const hot=isaAtmosphere(0,10);
  near(hot.tempK,298.15,1e-9);
  near(hot.pressure,101325,1e-6);
  assert.ok(hot.density<sea.density);
  let prevD=Infinity,prevS=Infinity;
  for(let h=0;h<=10500;h+=500){ // 对流层内严格递减；11000 以上等温，声速不再降
    const a=isaAtmosphere(h);
    assert.ok(a.density<prevD&&a.sound<prevS,`monotonic at ${h} m`);
    prevD=a.density;prevS=a.sound;
  }
});

test('wind profile anchors at 10 m, follows power law, veers by hemisphere',()=>{
  const nh=createAtmosphere({seed:1});
  nh.step(1,{windX:0,windZ:10,lat:40,alt:10});
  near(nh.airAt(0).windZ,10,1e-9);       // 贴地恒等于锚点——车辆侧消费不变
  near(nh.airAt(10).windZ,10,1e-9);
  near(Math.hypot(nh.airAt(300).windX,nh.airAt(300).windZ),10*30**.14,.01);
  const up=nh.airAt(600);                 // 北半球 veer：北风转东（east 分量为正）
  assert.ok(up.windX>.1&&up.windZ>5,`NH veer ${up.windX},${up.windZ}`);
  const sh=createAtmosphere({seed:1});
  sh.step(1,{windX:0,windZ:10,lat:-41,alt:10}); // 新西兰：南半球 back，方向相反
  assert.ok(sh.airAt(600).windX<-.1);
  // 全高度扫描：无 NaN、相邻采样无跳变（分层与 veer 都要连续）
  let prev=null;
  for(let h=0;h<=15000;h+=13){
    const a=nh.airAt(h);
    for(const [k,v] of Object.entries(a))if(typeof v==='number')assert.ok(Number.isFinite(v),`${k} at ${h}`);
    const sp=Math.hypot(a.windX,a.windZ);
    if(prev!==null)assert.ok(Math.abs(sp-prev)<6,`jump at ${h} m`);
    prev=sp;
  }
});

test('Dryden turbulence is seed-deterministic and frame-rate independent',()=>{
  const run=(seed,frameDt,frames,sampleEvery)=>{
    const a=createAtmosphere({seed});
    const rows=[];
    for(let i=0;i<frames;i++){
      a.step(frameDt,{windX:3,windZ:8,temp:14,rain:.3,lat:-41,alt:150,airspeed:45});
      if((i+1)%sampleEvery===0)rows.push(a.airAt(150));
    }
    return {rows,gusts:a.gusts,substeps:a.substeps};
  };
  const A=run(7,1/60,600,10),B=run(7,1/60,600,10),C=run(8,1/60,600,10);
  assert.equal(A.substeps,B.substeps);
  assert.deepEqual(A.rows,B.rows);       // 同种子同序列（含阵风抽签）
  assert.equal(A.gusts,B.gusts);
  assert.notDeepEqual(A.rows,C.rows);    // 不同种子不同
  // 帧率无关：1/240 / 1/120 / 1/60 三种帧步长都落到同一物理子步流（verify.js 合约），
  // 采样节奏按墙钟对齐（10s / 每 0.25s 采一次 → 各 40 样本）
  const F=run(7,1/240,2400,60),G=run(7,1/120,1200,30);
  assert.equal(A.substeps,2400);assert.equal(F.substeps,2400);assert.equal(G.substeps,2400);
  assert.equal(F.rows.length,40);assert.equal(G.rows.length,40);
  for(let i=0;i<40;i++)for(const k of Object.keys(F.rows[i]))
    assert.ok(Math.abs(F.rows[i][k]-G.rows[i][k])<1e-12,`${i} ${k}`);
});

test('turbulence magnitude matches MIL-F-8785C low-altitude model',()=>{
  // 100 m 高度、10 m/s 风：σ_w=0.1·V20≈0.94 m/s，σ_u≈1.30 m/s（军标低空模型闭式解）
  const a=createAtmosphere({seed:42});
  const env={windX:0,windZ:10,temp:15,rain:0,lat:-41,alt:100,airspeed:40};
  a.step(10,env); // 10s 预热，滤波器进入平稳段
  const ups=[],ns=[];
  for(let i=0;i<24000;i++){
    a.step(1/240,env);
    if(i%24===23){const s=a.airAt(100);ups.push(s.turbUp);ns.push(s.turbZ)}
  }
  const std=xs=>Math.sqrt(xs.reduce((s,x)=>s+x*x,0)/xs.length);
  const su=std(ups),sn=std(ns);
  assert.ok(su>.35&&su<2.2,`vertical σ ${su}`);
  assert.ok(sn>.5&&sn<2.6,`lateral σ ${sn}`);
});

test('turbulence dies above the POE cutoff for light intensity',()=>{
  // 档 2（无雨微风）在 15000ft 以上 POE=0：39370ft（12 km）处从零状态起步的输出严格为 0
  const a=createAtmosphere({seed:5});
  a.step(2,{windX:0,windZ:10,lat:-41,alt:12000,airspeed:60});
  const s=a.airAt(12000);
  assert.equal(s.turbX,0);assert.equal(s.turbZ,0);assert.equal(s.turbUp,0);
});

test('1-cos gusts fire in storms, stay bounded, and fold into wind output',()=>{
  const a=createAtmosphere({seed:99});
  const env={windX:20,windZ:0,temp:18,rain:1,lat:-41,alt:200,airspeed:50};
  let peakGust=0,fired=false;
  for(let i=0;i<18000;i++){ // 600 s：暴雨 20 m/s 风，泊松节奏必起阵风
    a.step(1/30,env);
    const s=a.airAt(200);
    peakGust=Math.max(peakGust,Math.hypot(s.gustX,s.gustZ));
    if(s.gustOn)fired=true;
    for(const [k,v] of Object.entries(s))if(typeof v==='number')assert.ok(Number.isFinite(v),`${k} at ${i}`);
  }
  assert.ok(a.gusts>0,`gust count ${a.gusts}`);
  assert.ok(fired);
  assert.ok(peakGust<=1.4*20*1.001,`gust peak ${peakGust}`); // 幅值 ≤ (.5+.9)·|锚点风|
});

test('no blowup across extreme env ranges',()=>{
  const a=createAtmosphere({seed:3});
  let i=0;
  for(const alt of [0,500,3000,9000,20000])for(const V of [5,80,300])for(const w of [0,50])
    a.step(.09,{windX:w,windZ:w*.5,temp:35,rain:.8,lat:i++%2?70:-70,alt,airspeed:V});
  const s=a.airAt(5000);
  for(const [k,v] of Object.entries(s))if(typeof v==='number')assert.ok(Number.isFinite(v),k);
  assert.ok(Math.abs(s.turbZ)<60&&Math.abs(s.turbUp)<60,`turb ${s.turbZ},${s.turbUp}`);
});
