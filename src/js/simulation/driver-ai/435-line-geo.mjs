import { clamp } from '../math.mjs';

export function createGeometry(context){
  // ===== 赛车线几何（驾驶计划要读的几何量；点对点与环线同一套）=====
  // 赛车线是地图的一部分（430 算出来的）。这里只做一件事：从线上量出沿途每个样点的段长 / 弧长 / 曲率 / 纵坡，挂在走线对象上缓存。
  // 只管几何，与车型无关，不含任何速度——“在这条线上能开多快”是驾驶计划（445）的事。
  // 赛车线几何（与车型无关，挂在走线上）：段长 / 弧长 / 有符号曲率（朝路右为正）/ 纵坡 / |曲率| 沿弧长的累计积分。
  // 环线闭合：下标 0 与 n 是同一个点，前后邻居绕回；s[n] = 一圈长度
  const GEO_KWIN=6; // 峰值曲率的窗口半宽（m）
  function lineGeo(L){
    if(L.geo&&L.geo.n===L.n)return L.geo;
    const S=context.track.samples,n=L.n,LP=!!context.track.loop,wr=i=>LP?(i%n+n)%n:clamp(i,0,n),ds=new Float64Array(n+1),s=new Float64Array(n+1),k=new Float64Array(n+1),g=new Float64Array(n+1),gw=new Float64Array(n+1);
    for(let i=1;i<=n;i++){ds[i]=Math.hypot(L.qx[i]-L.qx[i-1],L.qz[i]-L.qz[i-1]);s[i]=s[i-1]+ds[i]}
    for(let i=1;i<n;i++){
      const ux=L.qx[i]-L.qx[i-1],uz=L.qz[i]-L.qz[i-1],vx=L.qx[i+1]-L.qx[i],vz=L.qz[i+1]-L.qz[i],den=Math.sqrt((ux*ux+uz*uz)*(vx*vx+vz*vz)*((L.qx[i+1]-L.qx[i-1])**2+(L.qz[i+1]-L.qz[i-1])**2));
      k[i]=den>1e-6?2*(uz*vx-ux*vz)/den:0;
    }
    for(let i=0;i<=n;i++){
      let a=S[Math.max(0,i-1)],b=S[Math.min(n,i+1)],span=b.length-a.length;
      if(LP&&(i===0||i===n)){a=S[n-1];b=S[1];span=context.track.length-a.length+b.length}
      const slope=(b.p.y-a.p.y)/Math.max(.01,span);
      g[i]=clamp(slope,-.35,.35);
      gw[i]=clamp(slope,-1.5,1.5); // 曲率计算保留陡坡变化，避免被纵向受力使用的 .35 上限截平。
    }
    // 三点离散曲率逐样点有 ±15% 的锯齿（走线上两厘米的折线就会让曲率翻倍），先光顺一处：k = 光顺后的有符号曲率（控制器前馈用）。
    // kp = ±GEO_KWIN m 窗口内的峰值，偏保守：驾驶计划第一遍用它估出各点车速，第二遍才按车速取时间窗内的平均曲率（见 445）。
    // kg = 纵向曲率的带符号窗口峰值（坡度 gw 的差分再光顺）：坡顶为负，坡底为正。
    // 6-DOF 真实腾空后，驾驶计划要在坡顶限速（v²·|kg| 超过重力车就飞出去）——平面物理时代不需要这个量
    const ks=new Float64Array(n+1),kp=new Float64Array(n+1),ak=new Float64Array(n+1),kgRaw=new Float64Array(n+1),kg=new Float64Array(n+1),hw=Math.max(1,Math.round(GEO_KWIN*n/Math.max(1,S[n].length)));
    for(let i=0;i<=n;i++)ks[i]=.25*k[wr(i-1)]+.5*k[i]+.25*k[wr(i+1)];
    for(let i=0;i<=n;i++){let mx=0;for(let d=-hw;d<=hw;d++){const v=Math.abs(ks[wr(i+d)]);if(v>mx)mx=v}kp[i]=mx}
    for(let i=0;i<=n;i++){
      const incoming=i>0?ds[i]:LP?ds[n]:0,outgoing=i<n?ds[i+1]:LP?ds[1]:0;
      // 曲率是坡度沿弧长的变化率（1/m），恒定陡坡只产生沿路分量，曲率为零。
      kgRaw[i]=(gw[wr(i+1)]-gw[wr(i-1)])/Math.max(.01,incoming+outgoing);
    }
    const kgSmooth=i=>.25*kgRaw[wr(i-1)]+.5*kgRaw[wr(i)]+.25*kgRaw[wr(i+1)];
    for(let i=0;i<=n;i++){let peak=0;for(let d=-hw;d<=hw;d++){const v=kgSmooth(i+d);if(Math.abs(v)>Math.abs(peak))peak=v}kg[i]=peak}
    for(let i=1;i<=n;i++)ak[i]=ak[i-1]+.5*(Math.abs(ks[i-1])+Math.abs(ks[i]))*ds[i]; // ∫|κ| ds 的累计值：任意弧长窗口内的平均曲率 = 两端累计值之差 / 窗长
    return L.geo={n:n,ds:ds,s:s,k:ks,kp:kp,ak:ak,grade:g,kg:kg,lap:LP?s[n]:0};
  }
  // 弧长 x 处 ∫|κ| ds 的累计值：环线可以越过起终点（不足 / 超出一圈的部分按整圈累计），点对点夹在 [0, s[n]]；hint = 与 x 相近的样点下标（省去从头找）
  function lineAbsK(geo,x,hint){
    const n=geo.n,L=geo.lap;let m=0;
    if(L){m=Math.floor(x/L);x-=m*L}else x=clamp(x,0,geo.s[n]);
    let i=clamp(hint??0,0,n-1);
    while(i>0&&geo.s[i]>x)i--;
    while(i<n&&geo.s[i+1]<x)i++;
    return m*geo.ak[n]+geo.ak[i]+(x-geo.s[i])*(geo.ak[i+1]-geo.ak[i])/Math.max(1e-9,geo.ds[i+1]);
  }

  return { lineGeo, lineAbsK };
}
