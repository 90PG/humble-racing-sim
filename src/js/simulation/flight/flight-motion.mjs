import { clamp } from '../math.mjs';
import { qRot, qRotInv, qInteg, v3Cross, v3Len, rbAttitude } from '../physics-world/rigid-body.mjs';

// ===== 飞行运动（调研报告 §6 阶段 B2）：6-DOF 刚体 + 风轴气动力 + 三点起落架 =====
// 与 stepVehicleMotion 同构：1/240 固定步长、F/T 累加 + 半隐式积分、子步末契约回填——但气动力由
// "空速口径"驱动：每子步向 env.airAt(alt) 问空气状态（weather/atmosphere.mjs：风剖面+Dryden+ISA），
// 机体系空速 va_b = qRotInv(q, v − wind − turb) 出迎角 α/侧滑 β/动压 q̄，升阻与力矩全部从系数表涌现。
// 失速不硬编码：α 越过 CLmax 后升力线性跌落——机头下沉/下沉率爆增是气动解（报告 §5.4 手感要点）；
// 长周期 phugoid 从升-阻-重耦合自然涌现，bench 里"有 phugoid"是升力模型正确性的免费验收测试。
// 地面：三点式起落架逐点弹簧-阻尼 + 轮胎侧向橡胶 + 前轮转向（方向舵低速增敏），
// groundAt(x,z,ref)→{h,nx,ny,nz} 复用 contactHeight 同款签名（多层接地/桥面直接受益）。
// 轴系与 490 一致：机体 +x 右翼/+y 上/+z 机头；rb.w 本体系角速度分量 [绕x,绕y,绕z]（对应俯仰/偏航/滚转）。
// 气动标量按"抬头(+pitch)/右偏(+yaw)/右滚(+roll)"语义定义后映射到机体轴——右手系里绕 +x 正旋转=低头、
// 绕 +y=右偏、绕 +z=左滚，故俯仰/滚转取负号进力矩向量、偏航取正（推导见力矩段注释）。
const FIXED_DT=1/240;
const G=9.81,RHO0=1.225;
const SIDE_YB=.28;      // 侧力系数 CYβ：小侧滑线性段，β>0（右侧来风）→ 机体 −x 方向力
const TURB_GAIN=4;      // 湍流角速度扰动的耦合增益（rad/s² per rad/s），一阶低通灌进角速度
const TURB_TAU=.25;     // （JSBSim 直接加角速度；这里近似成惯性注入以保证步长无关的确定性）
const K_TIRE=6000;      // 轮胎侧向刚度 N per m/s（侧滑不滑走的橡胶近似）

export function createFlight(){
  function stepFlight(f,controls,env,dtFrame){
    const fb=f.filt??={tp:0,tq:0,tr:0,acc:0,lastG:null,onG:false,stallT:0};
    fb.acc+=Math.min(dtFrame,.12); // 单帧 ≤.12s（~29 子步），积压超出放弃——与 490 MOTION_MAX_STEPS 同思路
    let steps=0;
    for(;steps<12&&fb.acc>=FIXED_DT;steps++,fb.acc-=FIXED_DT)substep(FIXED_DT);
    return f;

    function substep(h){
      const sp=f.spec,rb=f.rb,I=rb.I,q=rb.q,v=rb.v,w=rb.w,alt=rb.p[1];
      const air=env.airAt(alt);
      // —— 机体系空速：风 + Dryden 湍流（world→body）→ α/β/动压 ——
      const vb=qRotInv(q,[v[0]-air.windX-air.turbX,v[1]-air.turbUp,v[2]-air.windZ-air.turbZ]);
      const Va=v3Len(vb),qbar=.5*air.density*Va*Va;
      const alpha=Va>2?Math.atan2(-vb[1],vb[2]):0;
      const beta=Va>2?Math.atan2(vb[0],Math.hypot(vb[1],vb[2])):0;
      const fl=clamp(controls.flaps||0,0,1),aEff=alpha-fl*.025; // 襟翼微量低头配平（下洗）
      let CL;
      if(aEff<=sp.alphaStall)CL=sp.CL0+sp.CLa*aEff+sp.flapCL*fl;
      else{ // 失速：线性跌落到 .55·(CL@stall)
        const fall=clamp((aEff-sp.alphaStall)/(sp.alphaBreak-sp.alphaStall),0,1);
        CL=(sp.CL0+sp.CLa*sp.alphaStall+sp.flapCL*fl)*(1-.45*fall);
      }
      // 大姿态护轨（线性气动区外的物理钳制）：下表面失速 |CL|≤1.05；|α|>70° 机体近乎横在
      // 气流里，CL 挤向 0 阻力主导——没有这两条，翻滚正反馈会算出 CL=−9 的胡话
      if(CL<-1.05)CL=-1.05;
      const aAbs=Math.abs(aEff);
      if(aAbs>1.2)CL*=Math.max(0,1-(aAbs-1.2)/.6);
      const alphaM=clamp(alpha,-.6,.9); // 俯仰静稳定力矩同样只在近线性区成立（防 CM 正反馈抽翻）
      // 诱导阻力 + 地效（§5.5：h/b<1 诱导阻力显著降——进近拉平的"漂浮感"），agl 用最近触地高度参考
      const agl=fb.lastG!=null?Math.max(0,alt-fb.lastG):999;
      const kInd=(1/(Math.PI*.85*sp.span*sp.span/sp.wing))*Math.max(.55,1-.38*Math.exp(-((agl/(sp.span*.8))**2)));
      const CD=sp.CD0+sp.flapCD*fl+kInd*CL*CL;
      // —— 力（机体系）：升力在机体系对称面内严格⊥空速——解 l·ub=0、l_y>0 → [0,cosα,+sinα]
      // （z 分量若取负号会带 2α 的虚假后倾，等效阻力虚高数倍，bench 滑翔比直接露馅）；阻力反空速；
      // 侧力 −x；推力为静推力/可用功率两段式的最小值 × 密度比 ——
      const S=sp.wing,lift=qbar*S*CL,dg=qbar*S*CD,thr=Math.min(sp.thrustStatic,sp.power*clamp(controls.throttle||0,0,1)/Math.max(Va,sp.vThrustMin))*air.density/RHO0;
      const F=[-dg*vb[0]/(Va||1)-qbar*S*SIDE_YB*beta,
               lift*Math.cos(alpha)-dg*vb[1]/(Va||1),
               lift*Math.sin(alpha)-dg*vb[2]/(Va||1)+thr];
      // —— 力矩（机体系）——
      const c=sp.chord,b=sp.span,Vd=Math.max(Va,10),halfB=b/(2*Vd),halfC=c/(2*Vd);
      const rawRud=clamp(controls.yaw||0,-1,1);
      // —— 辅助稳定（flightAssist，默认开）：杆量解释为"目标角速度"的速率指令内环 ——
      // 摩托 balanceRider 同款思路：辅助开=电传式的姿态锚定（新手可飞，短周期/长周期耦合被内环压住），
      // 关=纯气动模式（舵量直通 servoScale 限幅，phugoid/失速等自然模态全保留——bench 开环验收用）。
      // 内环刚度只在正常包线内有效，失速区气动自然接管（辅助不掩盖失速）
      let elev,ail;
      const rud=rawRud*sp.servoScale.yaw;
      if(controls.assist!==false){
        // —— 辅助稳定（flightAssist，默认开）：街机姿态环 ——
        // 杆量=目标姿态角（±25° 俯仰 / ±45° 滚转，指令一阶缓跟随），内环 PD 跟踪；
        // vspeed 阻尼压制长周期摆（γ 摆动直接吃进杆量）；杆回中目标 bank=0 → 自动回平。
        // 失速区升力崩塌气动自然接管（辅助不掩盖失速）。关=纯气动特技模式（bench 开环验收用）
        fb.pT??=0;fb.bT??=0;
        fb.pT+=(clamp(controls.pitch||0,-1,1)*.44-fb.pT)*2.5*h;  // 目标俯仰（抬头+，±25°）
        fb.bT+=(clamp(controls.roll||0,-1,1)*-.79-fb.bT)*2.5*h;  // 目标 bank（左滚+ 语义=p.roll）
        // vs 基准慢跟随（τ≈25s）：阻尼 phugoid 的 vs 摆动而放过持续爬升/下降
        fb.vsRef??=f.vspeed||0;fb.vsRef+=((f.vspeed||0)-fb.vsRef)*.125*h;
        const vsDamp=clamp(-((f.vspeed||0)-fb.vsRef)*.06,-.18,.18);
        elev=clamp((fb.pT-(f.pitch||0))*2.5+w[0]*.35+vsDamp,-1,1);
        ail=clamp(-((fb.bT-(f.roll||0))*2.2+w[2]*.3),-1,1);
      }else{
        elev=clamp(controls.pitch||0,-1,1)*sp.servoScale.pitch;
        ail=clamp(controls.roll||0,-1,1)*sp.servoScale.roll;
      }
      // 俯仰：抬头力矩 Mp=+q̄Sc(CM0+CMa α+CMDe elev+CMQ·俯仰率)；绕 +x 正旋转=低头 → M_x=−Mp。
      // 俯仰率"抬头为正"=−w[0]（+x 正旋转=低头），CMQ 的军标符号（负=阻尼）配 −w[0] 才是抵抗
      const Mp=qbar*S*c*(sp.CM0+sp.CMa*alphaM+sp.CMDe*elev-sp.CMQ*w[0]*halfC);
      // 滚转：右滚 Mr=q̄Sb(ClDa ail+ClB β+ClP·右滚率)；绕 +z=左滚 → M_z=−Mr；右滚率=−w[2]
      const Mr=qbar*S*b*(sp.ClDa*ail+sp.ClB*beta+sp.ClP*(-w[2])*halfB);
      // 偏航：右偏=+y 方向**直接进** M_y（俯仰/滚转因右手系取负，偏航语义恰好同向——此前误加负号
      // 把 CnR 阻尼变成正反馈，yaw 一秒暴走 3 rad/s 带崩全机）
      const My=qbar*S*b*(sp.CnDr*rud+sp.CnB*beta+sp.CnR*w[1]*halfB);
      fb.elev=elev;fb.ail=ail; // Animate actual assisted surface commands.
      const M=[-Mp,My,-Mr];
      // 湍流角速度扰动（atmosphere 输出世界系 P/Q/R，世界/机体轴差为小角噪声，近似直用）低通注入
      const tb=qRotInv(q,[air.turbP,air.turbQ,air.turbR]);
      fb.tp+=(tb[0]*TURB_GAIN-fb.tp/TURB_TAU)*h;fb.tq+=(tb[1]*TURB_GAIN-fb.tq/TURB_TAU)*h;fb.tr+=(tb[2]*TURB_GAIN-fb.tr/TURB_TAU)*h;
      w[0]+=fb.tq*h;w[1]+=fb.tr*h;w[2]+=fb.tp*h;
      // —— 起落架：三轮逐点弹簧-阻尼 + 摩擦/侧向橡胶 + 前轮转向，世界系累加后再回机体系力矩 ——
      const brake=clamp(controls.brake||0,0,1),gs=Math.hypot(v[0],v[2]);
      let onG=false;
      const aglCheck=fb.lastG!=null?alt-fb.lastG:0;
      if(aglCheck<60){ // 高空跳过地面查询（contactHeight 的多层接地用 lastG 作参考层照常工作）
        const steer=rawRud*(Math.PI/18)*clamp(1-gs/30,.12,1); // 前轮角：原始舵量×低速增敏
        for(const gpt of sp.gear){
          const rB=[gpt.x,gpt.y,gpt.z],off=qRot(q,rB),px=rb.p[0]+off[0],py=rb.p[1]+off[1],pz=rb.p[2]+off[2];
          const g=env.groundAt(px,pz,fb.lastG!=null?fb.lastG:rb.p[1]);
          fb.lastG=g.h;
          const pen=g.h-py;
          if(pen<=0)continue;
          onG=true;
          const wB=v3Cross(w,rB),vw=qRot(q,wB),vp=[v[0]+vw[0],v[1]+vw[1],v[2]+vw[2]]; // 触点速度（世界）
          const n=[g.nx,g.ny,g.nz],vn=vp[0]*n[0]+vp[1]*n[1]+vp[2]*n[2];
          const N=clamp(sp.gearK*pen-sp.gearC*vn,0,4*sp.mass*G); // 弹簧只推不拉，单轮 ≤4g
          const Fw=[n[0]*N,n[1]*N,n[2]*N];
          const tx=vp[0]-n[0]*vn,tz=vp[2]-n[2]*vn,tl=Math.hypot(tx,tz)||1,mu=.02+brake*.55;
          Fw[0]-=tx/tl*mu*N;Fw[2]-=tz/tl*mu*N; // 滚阻 + 刹车（反水平切向速度）
          const axB=gpt.steer?[Math.cos(steer),0,-Math.sin(steer)]:[1,0,0],axW=qRot(q,axB);
          const side=vp[0]*axW[0]+vp[2]*axW[2],fSide=clamp(-side*K_TIRE,-.6*N,.6*N);
          Fw[0]+=axW[0]*fSide;Fw[2]+=axW[2]*fSide;
          v[0]+=Fw[0]/sp.mass*h;v[1]+=Fw[1]/sp.mass*h;v[2]+=Fw[2]/sp.mass*h;
          const twB=qRotInv(q,v3Cross(off,Fw));
          M[0]+=twB[0];M[1]+=twB[1];M[2]+=twB[2];
        }
      }
      fb.onG=onG;
      // 质心触地保护（490 车底保护同款）：硬坠毁的穿透弹簧管不住（弹跳极限环），钳位到离地
      // .6 m（机腹擦地高度）并只留 15% 回弹 + 水平刮擦——正常滑跑贴地 0.9+ 永不触发
      const ghC=env.groundAt(rb.p[0],rb.p[2],fb.lastG!=null?fb.lastG:rb.p[1]).h,floor=ghC+.6;
      if(rb.p[1]<floor){
        rb.p[1]=floor;if(rb.v[1]<0)rb.v[1]*=-.15;rb.v[0]*=.985;rb.v[2]*=.985;
        fb.lastG=ghC;
      }
      // —— 积分（半隐式欧拉，490 同族）+ 重力 ——
      w[0]+=M[0]/I[0]*h;w[1]+=M[1]/I[1]*h;w[2]+=M[2]/I[2]*h;
      qInteg(q,w,h);
      const Fw=qRot(q,F);
      v[0]+=Fw[0]/sp.mass*h;v[1]+=(Fw[1]-sp.mass*G)/sp.mass*h;v[2]+=Fw[2]/sp.mass*h;
      rb.p[0]+=v[0]*h;rb.p[1]+=v[1]*h;rb.p[2]+=v[2]*h;
      // —— 保险丝（490 同款量级）+ 子步末契约回填 ——
      const v2=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];
      if(v2>32400){const s=180/Math.sqrt(v2);v[0]*=s;v[1]*=s;v[2]*=s}
      const wl=v3Len(w);if(wl>30){const s=30/wl;w[0]*=s;w[1]*=s;w[2]*=s}
      const att=rbAttitude(q);
      // 气动遥测（HUD 仪表与 bench 调试消费）
      (f.aero??={}).alpha=alpha;f.aero.CL=CL;f.aero.CD=CD;f.aero.qbar=qbar;f.aero.Va=Va;f.aero.agl=agl;
      f.speed=Math.hypot(v[0],v[2]);f.airspeed=Va;f.alt=rb.p[1];f.vspeed=v[1];
      f.aoa=alpha;f.beta=beta;f.stalled=!onG&&Va>8&&aEff>sp.alphaStall;
      f.onGround=onG;f.yaw=att.yaw;f.pitch=att.pitch;f.roll=att.roll;
      f.density=air.density;f.throttle=clamp(controls.throttle||0,0,1);
      if(f.position){f.position.x=rb.p[0];f.position.y=rb.p[1]-sp.cgHeight;f.position.z=rb.p[2]}
      if(f.velocity){f.velocity.set(v[0],v[1],v[2])}
    }
  }
  // 刚体出厂：质心 p、速度/角速度清零、q=航向四元数（qYaw 语义与车同款：qRot(q,[0,0,1])=[sin,0,cos]）
  function ensureRb(f,x,y,z,yaw){
    return f.rb??={p:[x,y,z],v:[0,0,0],w:[0,0,0],q:[0,Math.sin(yaw*.5),0,Math.cos(yaw*.5)],I:f.spec.inertia};
  }
  return { stepFlight, ensureRb, FIXED_DT };
}
