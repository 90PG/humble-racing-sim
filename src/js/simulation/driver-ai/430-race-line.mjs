import { clamp, wrapA } from '../math.mjs';

export function createRacingLine(context){
  const { SURFACE_PARAMS, withDryParams } = context;
  // ===== 赛车线（地图生成时一次算完；点对点与环线同一套）=====
  // 第一段：贪心压平——在可用路宽内迭代压平局部转角，得到外-内-外的雏形。
  // 第二段：时间下降——整条路线一起做，不分窗、不在行驶中补。时间代理与车型无关：
  //   过弯速度上限 LINE_LAT·μg（±LINE_KWIN m 弧长窗口的峰值曲率）+ 制动 LINE_BRAKE·μ·路面制动系数 + 加速 LINE_ACC m/s²。
  // 求值是增量式的：挪一个点只改变它前后 3 个曲率和 (2·HW+1) 个窗口峰值；速度剖面的约束链
  //   vv[i] = min(vlim[i], √(vv[i−1]² + 2a·dl[i]), √(vv[i+1]² + 2b·dl[i+1]))
  // 只在受影响的加速链 / 制动链上重新松弛（工作表法；这个不动点是唯一的，从上限出发向下松弛就收敛到它），
  // 时间 T 增量更新；不采纳就按日志回滚结构量与剖面——单点试探约 1 µs，18 km 的路线整条优化半秒。
  // 环线是一条闭合的链：出弯的加速链、入弯前的制动链都会跨过起终点，没有“两端”可言。工作数组按三圈展开存
  //   （下标 i 对应样点 i mod n），时间只累计中间那一圈——中间圈的每个点前后都有一整圈的上下文，它的剖面就是这条
  //   闭合路线唯一的周期解；挪一个点 = 三份拷贝一起挪。
  const LINE_ACC=9,LINE_LAT=.9,LINE_BRAKE=.8,LINE_KWIN=10,LINE_EDGE=1.5,LINE_EDGE_FAST=2.2,LINE_EDGE_SLIP=2.0; // 时间代理的曲率窗口半宽 LINE_KWIN（m）；走线离路缘留出的余量（m）：慢弯 LINE_EDGE，快弯 LINE_EDGE_FAST（偏差随车速涨）；冰 / 雪 / 泥路段及其前后 24 m 至少 LINE_EDGE_SLIP
  // 时间代理的车型参数：赛车线几何按本车的加速/横向能力优化。旧实现固定 9 m/s² + 0.9μg——
  // 那是大马力车的代理，S2000/NA8 这种低功率车会被优化成"晚刹紧线"：出弯没有马力把紧线的时间补回来。
  // 现在按本车功率重量比与抓地给 acc/lat，功率越小越偏向保持弯速的宽线（demoLine 按车型缓存）
  let _lineAcc=LINE_ACC,_lineLat=LINE_LAT,_lineBrake=LINE_BRAKE;
  let LINE_SMOOTH=0,LINE_DBG=false; // 收尾光顺遍数
  // 工作数组：x / z / 偏移 / 段长 / 曲率 / 窗口峰值 / 过弯上限² / 速度剖面；回滚日志记 (数组号, 下标, 旧值)
  // _rep：工作链展开了几圈（开放路线 1，环线 3）；_n0：样点数；[_l0, _l1]：计入时间的段 (i−1, i]，i ∈ (_l0, _l1]
  let _lx,_lz,_lo,_ld,_lk,_lm,_lq,_lv,_lg,_lb,_ln=0,_lhw=3,_ja,_ji,_jv,_jcap=0,_jp=0,_lt=0,_qa,_qf,_qh,_qt,_qn,_s1,_s2,_stamp=0,_tou=[],_moves=0,_rep=1,_n0=0,_l0=0,_l1=0;
  const _src=i=>_rep===1?i:i%_n0;
  const _inLap=i=>i>_l0&&i<=_l1;
  function lineAlloc(n){
    if(_ln===n&&_lx)return;
    _ln=n;const m=n+1;
    _lx=new Float64Array(m);_lz=new Float64Array(m);_lo=new Float64Array(m);_ld=new Float64Array(m);_lk=new Float64Array(m);_lm=new Float64Array(m);
    _lq=new Float64Array(m);_lv=new Float64Array(m);_lg=new Float64Array(m);_lb=new Float64Array(m);
    _jcap=4*m+4096;_ja=new Uint8Array(_jcap);_ji=new Int32Array(_jcap);_jv=new Float64Array(_jcap);
    _qa=new Int32Array(m);_qf=new Uint8Array(m);_s1=new Float64Array(m);_s2=new Float64Array(m);
  }
  function journal(a,i,v){if(_jp===_jcap){_jcap*=2;const A=new Uint8Array(_jcap),I=new Int32Array(_jcap),V=new Float64Array(_jcap);A.set(_ja);I.set(_ji);V.set(_jv);_ja=A;_ji=I;_jv=V}_ja[_jp]=a;_ji[_jp]=i;_jv[_jp]=v;_jp++}
  function lineRollback(mark){while(_jp>mark){_jp--;const a=_ja[_jp],i=_ji[_jp],v=_jv[_jp];if(a===0)_lx[i]=v;else if(a===1)_lz[i]=v;else if(a===2)_lo[i]=v;else if(a===3)_ld[i]=v;else if(a===4)_lk[i]=v;else if(a===5)_lm[i]=v;else if(a===6)_lq[i]=v;else _lv[i]=v}}
  // 三点外接圆曲率
  function lineCurv(i){const ux=_lx[i]-_lx[i-1],uz=_lz[i]-_lz[i-1],vx=_lx[i+1]-_lx[i],vz=_lz[i+1]-_lz[i],den=Math.sqrt((ux*ux+uz*uz)*(vx*vx+vz*vz)*((_lx[i+1]-_lx[i-1])**2+(_lz[i+1]-_lz[i-1])**2));return den>1e-6?Math.abs(2*(ux*vz-uz*vx))/den:0}
  function lineEnq(x){if(x<0||x>_ln||_qf[x])return;_qf[x]=1;_qa[_qt]=x;_qt=_qt===_ln?0:_qt+1;_qn++}
  // 速度剖面松弛：队列里的点取“三个上限的最小值”，变了就把前后邻居入队；T 同步增量更新（只累计计入圈内的段）
  function lineRelax(){
    while(_qn>0){
      const j=_qa[_qh];_qh=_qh===_ln?0:_qh+1;_qn--;_qf[j]=0;
      let q=_lq[j];
      if(j>0){const f=_lv[j-1],c=f*f+_lineAcc*_ld[j];if(c<q)q=c}
      if(j<_ln){const b=_lv[j+1],c=b*b+2*_lb[j+1]*_ld[j+1];if(c<q)q=c}
      const v=Math.sqrt(q),old=_lv[j];
      if(v===old)continue;
      if(_inLap(j))_lt+=_ld[j]*(1/Math.max(1,(v+_lv[j-1])*.5)-1/Math.max(1,(old+_lv[j-1])*.5));
      if(_inLap(j+1))_lt+=_ld[j+1]*(1/Math.max(1,(_lv[j+1]+v)*.5)-1/Math.max(1,(_lv[j+1]+old)*.5));
      journal(7,j,old);_lv[j]=v;lineEnq(j-1);lineEnq(j+1);
    }
  }
  function lineTimeExact(){let t=0;for(let i=_l0+1;i<=_l1;i++)t+=_ld[i]/Math.max(1,(_lv[i]+_lv[i-1])*.5);return t}
  // 把一条现成的线装进工作数组并整条重算（从上限出发松弛到不动点）
  function lineLoad(off,qx,qz){
    const n=_ln;_qf.fill(0);_qn=0;_qh=_qt=0;_jp=0;
    for(let i=0;i<=n;i++){const p=_src(i);_lo[i]=off[p];_lx[i]=qx[p];_lz[i]=qz[p];const sf=context.track.surface(p,0);_lg[i]=SURFACE_PARAMS[sf].mu*9.81;_lb[i]=_lg[i]*SURFACE_PARAMS[sf].brake*_lineBrake}
    for(let i=1;i<=n;i++)_ld[i]=Math.hypot(_lx[i]-_lx[i-1],_lz[i]-_lz[i-1]);
    _lk[0]=_lk[n]=0;for(let i=1;i<n;i++)_lk[i]=lineCurv(i);
    for(let i=0;i<=n;i++){let mx=0;for(let k=-_lhw;k<=_lhw;k++){const v=_lk[clamp(i+k,0,n)];if(v>mx)mx=v}_lm[i]=mx;_lq[i]=_lineLat*_lg[i]/Math.max(mx,1e-5);_lv[i]=Math.sqrt(_lq[i]);lineEnq(i)}
    _lt=0;lineRelax();_lt=lineTimeExact();
  }
  // 段 i−1→i 的长度变了：路径本身变长 / 变短的时间直接计入，两端的速度也要重新松弛
  function lineSeg(i){
    let d=0;
    if(_inLap(i)){d=_ld[i];_lt-=d/Math.max(1,(_lv[i]+_lv[i-1])*.5)}
    const dx=_lx[i]-_lx[i-1],dz=_lz[i]-_lz[i-1],v=Math.sqrt(dx*dx+dz*dz);
    journal(3,i,d);_ld[i]=v;
    if(_inLap(i))_lt+=v/Math.max(1,(_lv[i]+_lv[i-1])*.5);
    lineEnq(i-1);lineEnq(i);
  }
  // 挪点（pts = [i, 新偏移, i, 新偏移, …]），返回挪动后的全程时间；不采纳用 lineReject 回滚
  function lineApply(pts,m){
    const S=context.track.samples,n=_ln,st=++_stamp;_jp=0;_tou.length=0;
    for(let k=0;k<m;k+=2){const i=pts[k],s=S[_src(i)],o=pts[k+1];journal(2,i,_lo[i]);journal(0,i,_lx[i]);journal(1,i,_lz[i]);_lo[i]=o;_lx[i]=s.p.x+s.r.x*o;_lz[i]=s.p.z+s.r.z*o}
    for(let k=0;k<m;k+=2){
      const i=pts[k];
      if(i>0)lineSeg(i);
      if(i<n&&pts[k+2]!==i+1)lineSeg(i+1); // 下一个被挪的点会更新自己前面那段
      for(let d=-1;d<=1;d++){const j=i+d;if(j<1||j>=n||_s1[j]===st)continue;_s1[j]=st;journal(4,j,_lk[j]);_lk[j]=lineCurv(j);_tou.push(j)}
    }
    for(let t=0;t<_tou.length;t++){
      const j=_tou[t];
      for(let m2=j-_lhw;m2<=j+_lhw;m2++){
        const i=clamp(m2,0,n);if(_s2[i]===st)continue;_s2[i]=st;
        journal(5,i,_lm[i]);let mx=0;for(let k=-_lhw;k<=_lhw;k++){const v=_lk[clamp(i+k,0,n)];if(v>mx)mx=v}_lm[i]=mx;
        const q=_lineLat*_lg[i]/Math.max(mx,1e-5);if(q!==_lq[i]){journal(6,i,_lq[i]);_lq[i]=q;lineEnq(i)}
      }
    }
    lineRelax();
    if(++_moves%4096===0)_lt=lineTimeExact(); // 增量累计的舍入漂移定期清零
    return _lt;
  }
  // 回滚：按日志逆序恢复结构量与速度剖面，T 恢复到挪动前的值（剖面恢复后队列必然为空，不必再松弛）
  function lineReject(t0){lineRollback(0);_lt=t0}
  function buildRaceLine(opts={}){
    _lineAcc=opts.acc??LINE_ACC;_lineLat=opts.lat??LINE_LAT;_lineBrake=opts.brake??LINE_BRAKE;
    const {samples:S,count:n,width}=context.track,LP=!!context.track.loop,lim=Math.max(1,width*.5-LINE_EDGE),HW=Math.max(3,Math.round(LINE_KWIN*n/Math.max(1,S[n].length))),t00=performance.now();
    const at=i=>LP?(i%n+n)%n:clamp(i,0,n); // 样点下标：环线绕回
    // 冰 / 雪 / 泥：车身侧偏角大（十几度），路面突变时姿态要摆 1 m 量级才稳得住——走线在这里离路缘再远一点
    const limS=Math.max(1,width*.5-LINE_EDGE_SLIP),SP=Math.max(2,Math.round(24*n/Math.max(1,S[n].length))),slipAt=new Uint8Array(n+1);
    for(let i=0;i<=n;i++)if(SURFACE_PARAMS[context.track.surface(i,0)].mu<.72)for(let j=Math.max(0,i-SP);j<=Math.min(n,i+SP);j++)slipAt[at(j)]=1;
    // 中线的弯道半径 → 余量：半径 60 m 以内用 LINE_EDGE，250 m 以上的快弯用 LINE_EDGE_FAST
    const lim0=Math.max(1,width*.5-LINE_EDGE),limF=Math.max(1,width*.5-LINE_EDGE_FAST),ds0=context.track.length/n,hE=8,limAt=new Float64Array(n+1);
    for(let i=0;i<=n;i++){
      const a=S[at(i-hE)],b=S[at(i+hE)],da=Math.abs(wrapA(Math.atan2(b.t.x,b.t.z)-Math.atan2(a.t.x,a.t.z))),span=b.length-a.length;
      const R=da>1e-6?Math.max(0,LP?(span<0?span+context.track.length:span):(i===n?n*ds0:span))/da:1e4,f=clamp((R-60)/190,0,1),limI=lim0+(limF-lim0)*f*f*(3-2*f);
      limAt[i]=slipAt[i]?Math.min(limI,limS):limI;
    }
    const L={off:new Float64Array(n+1),qx:new Float64Array(n+1),qz:new Float64Array(n+1),lim:limAt,key:context.stageSeed+'.'+context.stageIndex+'.'+n+'.'+width,n:n};
    const off=L.off,qx=L.qx,qz=L.qz;
    // 发车格与终点格都在中线上，两端各 40 个样点内把可用宽度淡出为 0；
    // 环线没有两端：起终点线在大直道中部，赛车线照常过线（发车时车直接摆在线上）
    const roomAt=i=>LP?limAt[i]:limAt[i]*clamp((Math.min(i,n-i)-12)/40,0,1);
    const place=i=>{const s=S[i];qx[i]=s.p.x+s.r.x*off[i];qz[i]=s.p.z+s.r.z*off[i]};
    for(let i=0;i<=n;i++)place(i);
    for(let pass=0;pass<320;pass++){
      for(let k=0;k<n;k++){
        const i=LP?k:k+1,room=roomAt(i);
        if(room<.02)continue;
        const im=at(i-1),ip=at(i+1),s=S[i];
        const ux=qx[i]-qx[im],uz=qz[i]-qz[im],vx=qx[ip]-qx[i],vz=qz[ip]-qz[i];
        const bend=ux*vz-uz*vx,slope=s.r.x*(uz+vz)-s.r.z*(ux+vx); // 局部转角；bend 随 off[i] 的一阶变化率
        if(Math.abs(bend)<1e-6||Math.abs(slope)<.02)continue;
        let next=off[i]-bend*.3/slope;
        if(next>room)next=room;else if(next<-room)next=-room;
        if(next===off[i])continue;
        off[i]=next;place(i);
      }
      if(pass%10===9){ // 周期性光顺，抑制锯齿并保持可驾驶的连续路径
        const prev=Float64Array.from(off);
        for(let k=0;k<n;k++){
          const room=roomAt(k);
          off[k]=room<.02?0:clamp(.12*prev[at(k-1)]+.76*prev[k]+.12*prev[at(k+1)],-room,room);
          place(k);
        }
      }
    }
    if(LP)off[n]=off[0];
    for(let i=0;i<=n;i++)place(i);
    // 调试/试验开关：只跑"压平"阶段，看纯几何最小曲率线（不做时间下降的晚刹紧线）
    if(opts.greedyOnly){L.off.set(off);L.qx.set(qx);L.qz.set(qz);L.time=0;return L}
    // —— 第二段：时间下降（整条路线）——
    const phase=nm=>{if(LINE_DBG)console.log('   phase',nm,_lt.toFixed(3),'ms',Math.round(performance.now()-t00))};
    _rep=LP?3:1;_n0=n;_l0=LP?n:0;_l1=LP?2*n:n; // 环线：三圈展开的链，只计中间一圈
    lineAlloc(_rep*n);_lhw=HW;_stamp=0;_moves=0;_s1.fill(0);_s2.fill(0); // 计数全部归零：同一种子每次生成的走线逐位相同
    lineLoad(off,qx,qz);
    let best=_lt;phase('greedy');
    const pts=new Float64Array(2*(3*(96+1)+1));
    let acc=0;
    const tryMove=(pts,m)=>{const t0=_lt,t=lineApply(pts,m);if(t<best-1e-10){best=t;acc++;return true}lineReject(t0);return false};
    const cur=i=>_lo[LP?n+i:i]; // 样点 i 当前的偏移（环线读中间圈的拷贝）
    // 挪动列表：开放路线就是这段下标本身；环线是中间圈的一段，三份拷贝一起挪（样点 0 的第四份在链尾）
    const sweep=(i0,Lw,sgn,amp)=>{
      let m=0;
      if(!LP){for(let t=0;t<=Lw;t++){const i=i0+t;if(i>n)break;pts[m++]=i;pts[m++]=clamp(_lo[i]+sgn*amp*Math.sin(Math.PI*t/Lw),-roomAt(i),roomAt(i))}return m}
      for(let k=0;k<3;k++)for(let t=0;t<=Lw;t++){
        const p=(i0+t)%n,i=k*n+p,o=clamp(cur(p)+sgn*amp*Math.sin(Math.PI*t/Lw),-roomAt(p),roomAt(p));
        pts[m++]=i;pts[m++]=o;
        if(p===0&&k===0){pts[m++]=3*n;pts[m++]=o}
      }
      return m;
    };
    const step=(i,o)=>{
      if(!LP){pts[0]=i;pts[1]=o;return 2}
      let m=0;for(let k=0;k<3;k++){pts[m++]=k*n+i;pts[m++]=o}
      if(i===0){pts[m++]=3*n;pts[m++]=o}
      return m;
    };
    // 5 点轻光顺后整条重装（环线在样点上绕回）
    const smoothLoad=()=>{
      if(!LP){
        const src=Float64Array.from(_lo);
        for(let i=0;i<=n;i++){
          let s=0,w=0;
          for(let k=-2;k<=2;k++){const j=at(i+k),wt=3-Math.abs(k);s+=src[j]*wt;w+=wt}
          _lo[i]=clamp(s/w,-roomAt(i),roomAt(i));
        }
        for(let i=0;i<=n;i++){const s=S[i];_lx[i]=s.p.x+s.r.x*_lo[i];_lz[i]=s.p.z+s.r.z*_lo[i]}
        lineLoad(_lo,_lx,_lz);return;
      }
      const src=Float64Array.from(_lo.subarray(n,2*n+1)),o=new Float64Array(n+1),ox=new Float64Array(n+1),oz=new Float64Array(n+1);
      for(let i=0;i<n;i++){
        let s=0,w=0;
        for(let k=-2;k<=2;k++){const j=at(i+k),wt=3-Math.abs(k);s+=src[j]*wt;w+=wt}
        o[i]=clamp(s/w,-roomAt(i),roomAt(i));
      }
      o[n]=o[0];
      for(let i=0;i<=n;i++){const s=S[i];ox[i]=s.p.x+s.r.x*o[i];oz[i]=s.p.z+s.r.z*o[i]}
      lineLoad(o,ox,oz);
    };
    // 整段扫描：半正弦窗口把一段线一起挪出去/进来——贪心缺的正是这个全局自由度
    for(const Lw of[96,48,24])for(const amp of[2.2,.8]){acc=0;
      for(let i0=1;i0<n;i0+=6)for(const sgn of[1,-1]){
        const m=sweep(i0,Lw,sgn,amp);
        if(m)tryMove(pts,m);
      }
      if(LINE_DBG)console.log('    scan',Lw,amp,'accepted',acc,'T',best.toFixed(2));
    }
    phase('scans');
    // 逐点降阶梯
    for(const d of[.35,.15,.06]){
      for(let round=0;round<2;round++){
        let improved=false;
        for(let i=LP?0:1;i<n;i++){
          const room=roomAt(i);
          if(room<.5)continue;
          for(const sgn of[1,-1]){
            const o=clamp(cur(i)+sgn*d,-room,room);
            if(o===cur(i))continue;
            if(tryMove(pts,step(i,o)))improved=true;
          }
        }
        if(!improved)break;
      }
    }
    phase('descent');
    // 降下来的偏移带台阶，做 5 点轻光顺；随后重新以光顺后为基准继续精修
    smoothLoad();best=_lt;phase('smoothed');
    for(const d of[.1,.04]){
      let improved=true,guard=0;
      while(improved&&guard++<1){
        improved=false;
        for(let i=LP?0:1;i<n;i++){
          const room=roomAt(i);
          if(room<.5)continue;
          for(const sgn of[1,-1]){
            const o=clamp(cur(i)+sgn*d,-room,room);
            if(o===cur(i))continue;
            if(tryMove(pts,step(i,o)))improved=true;
          }
        }
      }
    }
    phase('fine');
    // 收尾光顺（可选）：逐点降阶梯留下的小台阶，真车跟着打方向会左右找（ESC 介入收油），时间代理却看不出来
    for(let pass=0;pass<LINE_SMOOTH;pass++)smoothLoad();
    L.off.set(_lo.subarray(_l0,_l1+1));L.qx.set(_lx.subarray(_l0,_l1+1));L.qz.set(_lz.subarray(_l0,_l1+1));L.time=best;
    return L;
  }
  // 本赛段的赛车线：换了赛段 / 种子才重算（驾驶计划挂在它上面）。
  // 烘焙在干燥基准下进行（withDryParams）：走线几何与天气无关，天气的行车影响由 450 的运行时补偿承担。
  // 试验记录：按低功率参数（acc 3.7 / lat .714）重建的"保弯速宽线"在筑波反而慢 0.8 s——
  // 线宽已受路缘余量约束，降低时间代理的 acc/lat 只会让弯心更保守，并不会自动长出更快的出弯线。
  // 低功率车的圈速靠控制器增益（450 的前看/误差增益）和计划横向占用，不是改线型。
  // 动力保持原厂（310 无赛道化加扭）：车库马力即现实马力，圈速与真车的差距是模型口径差，不靠隐藏倍率追
  function racingLine(previous){
    const key=context.stageSeed+'.'+context.stageIndex+'.'+context.track.count+'.'+context.track.width;
    return previous?.key===key ? previous : withDryParams(buildRaceLine);
  }

  return { buildRaceLine, racingLine };
}
