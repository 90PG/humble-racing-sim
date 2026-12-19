// ===== 飞行器规格（调研报告 §6 阶段 B1）：仿 CAR_SPECS/motorcycleSpec 的 spec 对象模式 =====
// 机体轴系与车辆刚体一致：+x 右翼、+y 上、+z 机头（490 的 rb.q/rb.w 同款），滚转绕 z、俯仰绕 x、偏航绕 y。
// 动稳性导数按小型单发活塞机（Cessna 172 级）公开数据口径标定，bench（tests/flight-bench.test.mjs）
// 用 POH 量级窗口验收：巡航 ~62 m/s@75%、失速 ~26 m/s 干净构型、最大滑翔比 9-13、极速 ~67 m/s。
// 气动系数口径：
//   CL = CL0 + CLa·α（线性段），α>αClmax 后线性跌落到 .55·CLmax（失速涌现：机头下沉+下沉率爆增，不硬编码）；
//   CD = CD0 + flapCD·flaps + (1/(π·e·AR))·CL²（诱导项带地效修正，见 flight-motion）；
//   Cm = CM0 + CMa·α + CMDe·elev + CMQ·(q·c/2V)（CMa<0 纵向静稳定——松杆回俯仰）；
//   Cl = ClDa·ail + ClB·β + ClP·(p·b/2V)（上反角 ClB>0 侧滑回平）；Cn = CnDr·rud + CnB·β + CnR·(r·b/2V)（风标稳定）。
export const AIR_SPECS={
  sk172:{ // 单发活塞四座（172S 级口径）：屋面高翼、固定前三点起落架、定距螺旋桨
    id:'sk172',name:'SK-172 单发轻型机',mass:1090, // 空重+油+单人（原型 172S 级，展示一律用代称，与车库品牌隐名同口径）
    wing:16.17,span:11.0,chord:1.55, // 翼面积/翼展/平均气动弦
    CL0:.15,CLa:5.0,CLmax:1.55,alphaStall:.26,alphaBreak:.45, // 巡航配平 α=(.32−.15)/5≈3.4°，真实翼型口径
    CD0:.030,flapCL:.55,flapCD:.05,
    // CM0 与巡航配平自洽：无舵 α_trim=(CL_cruise−CL0)/CLa≈.034 → CM0=−CMa·α≈.032（58 m/s 平飞升力≈重力）
    // CMDe 与 CMa 同量级（文献 Cmδe≈1.28）：满舵能拉到失速 α，CMa=−.88 量级的纵向静稳定
    CM0:.032,CMa:-.95,CMDe:1.26,CMQ:-20, // Cmq≈−20（172 文献口径）：短周期阻尼比 ζ≥.5 的军标 1 级窗口
    ClDa:.14,ClB:.075,ClP:-.62, // ClDa/|ClP| 比给出满舵平衡滚转率 ~2.5 rad/s，舵量限幅后 ~1.5（≈88°/s，POH 口径）
    CnB:.065,CnR:-.11,CnDr:.055,
    power:99e3, // 可用轴功率 W（75% 巡航额定 × η 已并入）
    thrustStatic:2450,vThrustMin:8, // 静推力 N / 推力-功率切换的最低空速（防 V→0 除零爆推）
    // 惯量 [绕x 俯仰, 绕y 偏航, 绕z 滚转]：按 172 实测 slug·ft²（1825/2667/1285）×1.356 换算
    inertia:[2474,3616,1743],
    Vne:92, // 超速警告 m/s（170 kt）
    cgHeight:1.15, // 质心离地（静止时 position.y = rb.p[1]-cgHeight，与 car 契约同款）
    // 172S POH 图 1-1 轴距 1.651 m。弹簧自由长包含静载压缩量，静止轮底与模型 y=0 一致。
    gear:[ // 起落架触地点（质心系，机体轴）：前三点——鼻轮在重心前，主轮略后
      {x:-1.27635,y:-1.2503,z:-.35,steer:false}, // 右主轮
      {x: 1.27635,y:-1.2503,z:-.35,steer:false}, // 左主轮
      {x: 0,   y:-1.204,z:1.301,steer:true}, // 前轮（可控向）
    ],
    wheelR:.22,gearK:42000,gearC:5200, // 轮胎弹簧 N/m / 阻尼 N·s/m
    rollRange:1.55, // 辅助档最大滚转角速率指令 rad/s（≈88°/s，POH 满压杆口径）
    pitchRate:.55,yawRate:.4, // 俯仰/偏航指令上限 rad/s（三轴 2:1:4 重量比的手感口径：俯仰约为滚转 1.3 倍"重"）
    servoScale:{pitch:.42,roll:.62,yaw:.28}, // 舵量→舵效限幅（纯气动模式的手感限幅，防新手一把杆进入超失速）
  }
};
// 默认飞行器（477 按 settings.plane 选取，缺省 sk172）
export const AIR_DEFAULT='sk172';
