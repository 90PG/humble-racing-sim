import { clamp, smooth } from '../math.mjs';
import { assistLevel } from '../vehicle-dynamics/config.mjs';

export function createPlanning(context, { upgradeSig, setupSig, brakeFadeNow, lineGeo, planCaps, tireGrip, tyreSuspFac, planTightU, planFastU, planDown, planAt, planLong, lineAbsK }){
  const { settings, withDryParams, SURFACE_PARAMS } = context;
  // ===== 驾驶计划：速度剖面（开赛前按本车参数算好“怎么开”；点对点与环线同一套）=====
  // 输入是两样现成的东西：地图的赛车线（几何量来自 435）和本车的能力标定（440）。这里沿赛车线算出全程速度剖面 v(s) 与各点加速度上限；
  // 行驶时控制器（450）只管贴着线、照着剖面开——不是边开边试。路线是点对点还是环线、弯多弯急、什么路面，全都体现在这份计划里。
  //   横向占用 u = 本车在这条路面上标定出的稳态极限 × PLAN_UFRAC，绝对不超过 PLAN_LAT_CAP；冰 / 雪 / 泥另有上限 PLAN_LAT_SLIP；路面突变处降额。
  //   弯道：v²κ ≤ u·μg × 下压力系数。κ 取“车速 × PLAN_KT 秒走过的弧长”内的平均曲率——车对线的响应有滞后，
  //        比这更短的弯跟不住、也不必跟（车会切掉它，偏离不超过 a·PLAN_KT²/8 ≈ 0.1 m 量级）；
  //        坡道上保住车速要用的纵向力（重力分量 ± 滚阻）按摩擦圆从横向额度里扣掉。
  //   倒推（制动）/ 正推（加速）：弯中的纵向余量与控制器调同一个函数（planLong），再受本车制动 / 加速能力限制（同样扣坡度）。
  //   环线有飞驰圈剖面（绕圈倒推 / 正推到收敛）和发车圈剖面（静止起步那一圈：只在起步段比飞驰圈低），过一次起终点后由控制器换成飞驰圈。
  // 横向占用：绝对封顶 / 占本车稳态极限的比例 / 湿滑路面占用下限 / 冰雪泥上限；制动·加速余量；路面突变降速带。
  // 旧值 .96/.97/.88（再乘 440 的 uM .97）等于只用了稳态极限的 90%：AI 在干燥柏油上给自己留了 10% 抓地不用，
  // 低功率车（S2000/NA8）每一寸弯速都差这一截——S2000 计划 71.2 s，实际车能跑 74.6 s，而真车 1:08。
  // 干燥高附着路面现在用到稳态极限的 100%（umax 本身就是"连续两档稳不住"前的最后一档，已含容差），
  // 湿滑路面仍保留下限 .90 的余量
  const PLAN_LAT_CAP=.99,PLAN_UFRAC=1,PLAN_U_SG=.90,PLAN_LAT_SLIP=.66,PLAN_BRAKE=.99,PLAN_ACC=1,PLAN_TU=.55,PLAN_TU0=6,PLAN_TUT=.7; // 横向占用：绝对封顶 / 占本车稳态极限的比例 / 低附占用下限 / 冰雪泥上限；制动·加速余量；路面突变降速带
  const PLAN_EDGE_M0=2.5,PLAN_EDGE_M1=1.0,PLAN_EDGE_U=.72,PLAN_EDGE_MU=1.0; // 边缘余量占用封顶：全额余量 / 贴边余量 / 贴边占用 / 启用路面 μ 上限（干柏油不受影响）
  const PLAN_KT=+(typeof process!=='undefined'&&process.env&&process.env.PLAN_KT||.45),PLAN_KMIN=1; // 弯道曲率的时间窗（s）与最小半宽（m）。
  // ±v·PLAN_KT/2 的弧长窗平均曲率。0.45（2025-12-08 扫描定案，0.35/0.30 无更多收益）：窗太窄会把持续弯（发卡要稳住 ~2.6 s）的曲率平台抹低 11%，
  // 弯心目标超出稳态物理极限 ~5%（实测 Manfeild 发卡弯心瞬时占用 0.955 vs 可稳住 0.85），车被迫漂移出弯再救。
  // 拉宽到 ±0.3 s 后长弯趋向平台值，短促弯折仍被稀释（车切得掉，原设计保留）
  // 紧凑/中弯（|κ| > 1/45 → R < 45 m，门槛常量 PLAN_TIGHT_K 在 440）的横向占用经 planTightU（440）按弯道实际
  // 半径封顶。40 m 定圆的稳态极限在中弯上偏高（前轮侧偏角逼近轮胎峰值，f458 实测 R40 .850 / R32 .825 /
  // R20 .725），只按 R40 平延定速会让车推头冲出路面（实测 Manfeild 一号弯 R30–37 计划 aLat 14.5 vs 可稳
  // 13.1–13.4；R≈16 m 发卡连续复位）；R40/R32/R20/R13 四锚点分段 1/R 插值见 440 planTightU
  // 计划缓存键：种子·赛段·车型·改装签名·调校指纹·辅助开关（改装改 spec，与调校并列进键）+ 制动热桶（.b 段）——
  // Garage/开关改动后 460/455 的帧内比对会自动重算计划；盘温衰减跨过 1/20 桶时也触发重建（490 brakeFadeNow，
  // 冷车桶值恒 .b20——原厂冷态计划键与历史逐位兼容）。桶值量化自带迟滞：fadeMul 平滑漂移，每桶只重建一次
  function planKey(id,carX){return context.stageSeed+'.'+context.stageIndex+'.'+id+'.'+upgradeSig(id)+'.'+setupSig(id)+'.'+assistLevel(settings.esc)+assistLevel(settings.tc)+Number(settings.abs!==false)+'.b'+Math.round(brakeFadeNow(carX)*20)}
  // carX：计划归属的车（对手车队的每台车按自己的盘温/键烘焙；缺省=玩家全局 car，玩家口径逐位不变）
  function buildDrivePlan(sp,L,carX){
    return withDryParams(()=>buildDryDrivePlan(sp,L,carX));
  }
  // 天气由 450 的运行时 gScale 补偿。
  function buildDryDrivePlan(sp,L,carX){
    const PLAN_BRFAC=brakeFadeNow(carX); // 盘温热衰减收紧计划制动倒推（热衰减圈的刹车点整体提前，AI 像真车手一样管理衰减）
    const geo=lineGeo(L),caps=planCaps(sp),n=L.n,LP=!!context.track.loop,wr=i=>LP?(i%n+n)%n:clamp(i,0,n),v=new Float64Array(n+1),G=new Float64Array(n+1),amax=new Float64Array(n+1),sf=new Array(n+1),grav=9.81;
    // dsIn(i)：进入样点 i 的那一段（环线的 n−1 → 0），dsOut(i)：离开样点 i 的那一段（环线的 0 → 1）
    const dsIn=i=>LP?geo.ds[i||n]:geo.ds[i],dsOut=i=>geo.ds[i<n||LP?i+1:1],span=LP?2*n:n;
    for(let i=0;i<=n;i++){sf[i]=context.track.surface(wr(i),0);G[i]=tireGrip(sp,sf[i])*9.81*tyreSuspFac(sp,sf[i])} // 颠簸路面含悬挂接地折减（485），与 440 标定同口径
    // 路面突变处前后降低横向占用：两边的稳态姿态差得很远（泥地上车身侧偏十几度、柏油上两三度），带满占用冲过界线时姿态要摆 1–2 m 才稳得住。
    // 界线两侧 PLAN_TU0 m 内用 PLAN_TU 倍占用，之后按行驶时间（PLAN_TUT 秒）恢复到正常——直道上不受影响（那里本就不受横向占用限速）
    const tb=new Float64Array(n+1); // 每个样点到最近一条路面界线的沿路距离（m）
    for(let q=span-1;q>=0;q--){const i=LP?q%n:q,j=LP?(i+1)%n:i+1;tb[i]=sf[i]!==sf[j]?dsOut(i)*.5:Math.min(1e4,tb[j]+dsOut(i))}
    for(let q=1;q<=span;q++){const i=LP?q%n:q,h=LP?(i+n-1)%n:i-1;tb[i]=Math.min(tb[i],sf[h]!==sf[i]?dsIn(i)*.5:Math.min(1e4,tb[h]+dsIn(i)))}
    // 弯道上限：v²κ ≤ u·μg×下压力系数。坡道上保住车速本身要用的纵向力（滚阻 + 重力分量）按摩擦圆从横向额度里扣掉；
    // 下压力随车速涨，从低速起迭代三次自下方逼近（偏保守）。
    // 冰 / 雪 / 泥整段另设横向占用上限 PLAN_LAT_SLIP：这些路面在 .66 以上车身侧偏角涨得很快，弯中一收油 / 一带刹，后轴就没了侧向余量，
    // 车会带着十几度的侧偏在线外漂 1–2 m 好几秒才回来
    const limits=k=>{
      for(let i=0;i<=n;i++){
        const g=geo.grade[i],hold=Math.abs(SURFACE_PARAMS[sf[i]].rollDrag+grav*g),v0=k[i]>1e-6?Math.min(sp.topSpeed,Math.sqrt(PLAN_LAT_CAP*G[i]/k[i])):sp.topSpeed,fT=smooth(clamp((tb[i]-PLAN_TU0)/Math.max(10,PLAN_TUT*v0),0,1));
        // 辅助档位也是判断输入：ESC 关掉后没有"推回正轨"的兜底，横向占用收一档——
        // 旧 .94/.96 与跟踪器的防推头限幅、挤出走线降额（450）叠加后余量重复，关档 AI 在干柏油上
        // 每个弯都白让 3–4% 弯速（实测 na8 Manfeild 1:39→目标 1:35 里最大的一块）。收窄到 .97/.98；
        // 标准/全档标定里的稳态极限就是带 ESC 量出来的，照常贴
        const aidU=[.97,.98,1,1][assistLevel(settings.esc)];
        // 低附路面的占用余量按"滑出去之后还能收回多少抓地"收窄：过峰后的残存抓地（slideGrip）干柏油还有八成、
        // 湿柏油只剩七成——湿地上贴 97% 稳态极限开，一个载荷波动 / 一脚晚刹就是推头出弯（实测 SS02 湿地弯三次同一处冲出）。
        // 占用从 UFRAC（场地 / 干柏油）收到 .88×UFRAC（湿柏油），碎石雪泥另有 PLAN_LAT_SLIP 封顶
        const uM=PLAN_UFRAC*(PLAN_U_SG+(1-PLAN_U_SG)*clamp((SURFACE_PARAMS[sf[i]].slideGrip-.7)/.1,0,1));
        // 紧凑/中弯按弯道实际曲率经 planTightU（R40/R32/R20/R13 四锚点插值 × 跟踪余量）封顶；uM 的余量口径与常规弯相同。
        // 常规弯（κ≤门槛）planTightU 返回 1：不乘 uM——占用余量只在紧弯门内收。
        // 常规弯占用经 planFastU 按弯道实际半径在 R40/R100 双锚点间取值：占用随半径的变化各车不同
        // （m3g80 走高 gryaris 走低，R40 平延在纽北大弯上 m3g80 低估 2.6%、gryaris 高估 1.5%）
        const uT=planTightU(caps.surf[sf[i]],k[i]),uTight=uT===1?1:uM*uT;
        // 边缘余量占用封顶（泛化机制）：占用封顶原来只看「滑出去还能收回多少抓地」（slideGrip），不看「路还剩
        // 多少米给你滑」——8.6 m 窄路 apex 走线离边 1.5 m 时贴稳态占用的 90-104%，任何 1 m 级瞬态（路面带
        // 抓地不连续 / 载荷波动）直接下路进草，muchen 1/15 完赛、14 车同位迷航实测。低附路面（mu<1.0，拉力
        // 面族）按「线到路缘的横向余量」收占用：≥2.5 m 全额，≤1.0 m 收到 PLAN_EDGE_U，之间线性——余量在弯心
        // 最小直道全额，代价集中在走线切深的弯心；干柏油（1.25-1.42）零影响，环线 parity 不受扰动
        const margin=(context.track.width||12)*.5-Math.abs(L.off[i]||0);
        const edge=SURFACE_PARAMS[sf[i]].mu>=PLAN_EDGE_MU?1:margin>=PLAN_EDGE_M0?1:margin<=PLAN_EDGE_M1?PLAN_EDGE_U:PLAN_EDGE_U+(margin-PLAN_EDGE_M1)/(PLAN_EDGE_M0-PLAN_EDGE_M1)*(1-PLAN_EDGE_U);
        const u=Math.min(PLAN_LAT_CAP*(PLAN_TU+(1-PLAN_TU)*fT)*aidU,SURFACE_PARAMS[sf[i]].mu<.72?PLAN_LAT_SLIP:1,uM*planFastU(caps.surf[sf[i]],k[i])*edge,uTight*edge);
        let lat=Math.max(.12*G[i],Math.sqrt(Math.max(0,(u*G[i])**2-hold*hold))),vi=k[i]>1e-6?Math.sqrt(lat/k[i]):sp.topSpeed;
        const kv=geo.kg[i];
        // 坡顶/坡底竖向载荷因子（与下压力同口径，来源是竖向曲率）：坡顶 kg<0 时轮胎载荷按 1+kg·v²/g 卸载，
        // 抓地同比例缩——飞坡上限（下一行）只保证不离地，"贴着地但只剩两三成载荷"时照样转不动弯
        //（实测 SS04 坡顶发卡：计划 14 m/s 过坡顶，载荷 0.15，紧跟着的 0.074 曲率要 3 倍于可用抓地，直接犁出去）。
        // 取 min 单调收敛（载荷因子对 v 的反馈会振荡，从上方压下来偏保守）；坡底增载只计 1.3 倍（悬挂吃掉一部分）
        for(let it=0;it<3;it++){const d=planDown(sp,vi),fv=clamp(1+kv*vi*vi/grav,.25,1.3);lat=Math.max(.12*G[i],Math.sqrt(Math.max(0,(u*G[i]*d*fv)**2-hold*hold)));vi=Math.min(vi,k[i]>1e-6?Math.sqrt(lat/k[i]):sp.topSpeed)}
        // 坡顶/坡底竖向曲率上限（6-DOF 真实腾空后新增）：v²·|kg| 超过重力车就离地飞坡。坡顶（kg<0）限到
        // 0.85g 当量贴地通过，坡底限到 1.8g 当量（悬挂能吃住的重压）——平面物理时代车贴地走，不需要这一条
        if(Math.abs(kv)>1e-5)vi=Math.min(vi,Math.sqrt((kv<0?.85:1.8)*grav/Math.abs(kv)));
        v[i]=Math.min(sp.topSpeed,vi);
      }
    };
    const ends=()=>{if(!LP){v[0]=0;v[n]=Math.min(v[n],16)}}; // 点对点：发车静止起步，冲线限速
    // 三遍：倒推（本车制动能力扣坡度）+ 正推（本车加速能力扣坡度），弯中的纵向余量按 planLong（与控制器同一个函数，按这一遍的速度估横向占用）。
    // 只降不升，收敛后偏保守。环线两圈下标绕着推：跨过起终点的制动链 / 加速链照样传得到。
    // 【实验定案 2025-12-08】链自洽化（横向需求按本链车速而非遗留剖面速度）试了三种曲率口径全部净回归，已回退：
    // kEff 口径——占用悬崖（入弯 κ 被 kEff 窗稀释 30–40%）不可见，gryaris/na8 Manfeild 六号发卡每圈同位冲出；
    // kp 口径（±6 m 峰）——发卡干净但每段入弯提前 6 m 被饱和带咬住，m3g80 纽北 +44 s、gryaris 短道 +1.3–2.2 s；
    // geo.k 口径——又崩（跟踪器瞬态曲率尖峰超出走线局部 κ，±6 m 峰值的提前量是必要保守）。
    // 根因：倒推链的遗留 al≈稳态极限横向 → 饱和带把扫弯刹车压到 3–5 成，意外构成"提前刹车"的执行余量；
    // 链自洽化在抬高计划的同时跟踪器交付不了（ws 锁存 + 驱动帽），v-vp 差滚雪球（m3g80 纽北 2.9→7.7）。
    // 标定测的是稳态能力，计划不能超过跟踪器可执行的包络——宁可用辅助档/接受慢，别再动纵向链（备忘录⑩同训）
    const passes=k=>{
      for(let pass=0;pass<3;pass++){
        for(let q=span-1;q>=0;q--){
          const i=LP?q%n:q,j=LP?(i+1)%n:i+1,al=v[i]*v[i]*k[i];
          const a=Math.max(.3,Math.min(planAt(caps.surf[sf[i]].br,v[j])*PLAN_BRAKE*PLAN_BRFAC,planLong(sp,G[i]*planDown(sp,v[i]),al,true))+grav*geo.grade[i]),c=Math.sqrt(v[j]*v[j]+2*a*dsOut(i));
          if(c<v[i])v[i]=c;
        }
        for(let q=1;q<=span;q++){
          const i=LP?q%n:q,h=LP?(i+n-1)%n:i-1,al=v[i]*v[i]*k[i],acc=planAt(caps.surf[sf[i]].acc,v[h]);
          const a=Math.max(.2,Math.min(acc*PLAN_ACC,planLong(sp,G[i]*planDown(sp,v[i]),al,false,acc))-grav*geo.grade[i]),c=Math.sqrt(v[h]*v[h]+2*a*dsIn(i));amax[i]=a; // 最后一遍 = 这个样点自己的加速度上限
          if(c<v[i])v[i]=c;
        }
      }
    };
    // 第一遍用峰值曲率（435 量好的，偏保守）算出剖面，得到各点车速；第二遍曲率改取“车速 × PLAN_KT 秒走过的弧长”内的平均，重算。
    // 窗口用第一遍的车速定：偏慢 → 窗口偏窄 → 曲率偏大，仍然偏保守
    limits(geo.kp);ends();passes(geo.kp);
    const kEff=new Float64Array(n+1);
    for(let i=0;i<=n;i++){const W=Math.max(PLAN_KMIN,v[i]*PLAN_KT*.5);kEff[i]=Math.max(0,(lineAbsK(geo,geo.s[i]+W,i)-lineAbsK(geo,geo.s[i]-W,i))/(2*W))}
    limits(kEff);ends();passes(kEff);
    // 环线：上面收敛出来的是飞驰圈剖面，留一份；发车圈从静止起步，只在起步段被加速链压低（之后与飞驰圈重合）
    let vFly=null,amaxFly=null,startEnd=0;
    if(LP){
      vFly=Float64Array.from(v);amaxFly=Float64Array.from(amax);
      v[0]=0;
      for(let q=1;q<=n;q++){
        const i=q%n,h=(i+n-1)%n,al=v[i]*v[i]*kEff[i],acc=planAt(caps.surf[sf[i]].acc,v[h]);
        const a=Math.max(.2,Math.min(acc*PLAN_ACC,planLong(sp,G[i]*planDown(sp,v[i]),al,false,acc))-grav*geo.grade[i]),c=Math.sqrt(v[h]*v[h]+2*a*dsIn(i));amax[i]=a;
        if(c<v[i])v[i]=c;
      }
      v[n]=vFly[n];
      for(let i=0;i<n;i++)if(v[i]<vFly[i]-.05)startEnd=i;
    }
    const P={v:v,amax:amax,geo:geo,caps:caps,sf:sf,G:G,n:n,key:planKey(sp.id,carX),sid:sp.id,ci:0,fly:false,kEff:kEff};
    if(LP){P.vFly=vFly;P.amaxFly=amaxFly;P.startEnd=startEnd}
    return P;
  }

  return { PLAN_BRAKE, PLAN_KT, PLAN_KMIN, planKey, buildDrivePlan };
}
