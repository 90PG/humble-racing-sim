// 桥面判定：另一段路（沿路 ≥ LONG_SELF）在近旁且更低，高差超过两块路基平台间的坡度所能消化（> 0.6 × 平台间距）→ 这一段是桥。
// 桥面样点不参与地形合成（桥下保持地面或下层路面）。短段补齐：两端各外扩 2 个样点（桥台），≤ 4 个样点的断开并成一段
function markDecks(st,samples){
  const n=samples.length-1,W=st.width,raw=new Uint8Array(n+1),tmp=[];
  for(let i=0;i<=n;i++){
    const p=samples[i].p,list=samplesNear(p.x,p.z,W+40,tmp);
    for(const j of list){
      if(Math.abs(j-i)<LONG_SELF)continue;const q=samples[j].p,dy=p.y-q.y;
      if(dy<3)continue;
      if(dy>.6*Math.max(0,Math.hypot(p.x-q.x,p.z-q.z)-W-2.8)){raw[i]=1;break}
    }
  }
  const deck=new Uint8Array(n+1);
  for(let i=0;i<=n;i++)for(let k=-2;k<=2;k++){const j=i+k;if(j>=0&&j<=n&&raw[j]){deck[i]=1;break}}
  for(let i=0;i<=n;){if(!deck[i]){i++;continue}let j=i;while(j<=n&&deck[j])j++;let k=j;while(k<=n&&k-j<=4){if(deck[k]){for(let m=j;m<=k;m++)deck[m]=1;j=k+1}k++}i=j}
  let runs=0,len=0;
  for(let i=0;i<=n;i++){samples[i].deck=deck[i];if(deck[i]){len++;if(!i||!deck[i-1])runs++}}
  return{runs:runs,samples:len};
}
// 两遍盒式滑动平均（≈三角窗）→ 前后向交替夹取到纵坡上限，全程不低于下界 LB。
// LB：每对 (a,b) 要求 y_b ≥ y_a + h0，按 maxGrade 向 a 回推（沿路距离足够时 a 处不受力），多对取最大。
// 每轮先用上一轮的 y 自后向前铺一遍下界，再在前向里用刚算出的 y_a 刷新（due），
// 后向只降不升：y 逐轮单调不降、有上界，下界不会发散
function buildRoadProfile(H,ds,halfWin,maxGrade,pa,pb,ph){
  const n=H.length-1,M=Math.max(1,Math.round(halfWin/ds));
  let y=H;
  for(let pass=0;pass<2;pass++){
    const pre=new Float64Array(n+2);for(let i=0;i<=n;i++)pre[i+1]=pre[i]+y[i];
    const out=new Float64Array(n+1);
    for(let i=0;i<=n;i++){const a=Math.max(0,i-M),b=Math.min(n,i+M);out[i]=(pre[b+1]-pre[a])/(b-a+1)}
    y=out;
  }
  const g=maxGrade*ds,LBb=new Float64Array(n+2),due=new Float64Array(n+1),LBf=new Float64Array(n+1),np=pa.length;
  let it=0;
  for(;it<200;it++){
    let moved=0;
    // 上一轮的下界：各对在 b 处的要求，按纵坡上限向前回推
    LBb[n+1]=-1e9;due.fill(-1e9); // -1e9 = 无要求（不能用 0：低于 0 的谷底会被整体抬平）
    for(let k=0;k<np;k++){const v=y[pa[k]]+ph[k];if(v>due[pb[k]])due[pb[k]]=v}
    for(let i=n;i>=1;i--){const back=LBb[i+1]-g;LBb[i]=due[i]>back?due[i]:back}
    // 前向：夹取到纵坡上限 → 抬到下界之上；刚算出的 y_a 立即刷新它作为前点的各对
    due.fill(-1e9);LBf[0]=-1e9;
    let k=0;while(k<np&&pa[k]<1)k++;
    for(let i=1;i<=n;i++){
      let lb=LBb[i];const fwd=LBf[i-1]-g;if(fwd>lb)lb=fwd;if(due[i]>lb)lb=due[i]; // 三者都可能是 -1e9
      const v=Math.max(clamp(y[i],y[i-1]-g,y[i-1]+g),lb);moved+=Math.abs(v-y[i]);y[i]=v;LBf[i]=lb;
      while(k<np&&pa[k]===i){const d=y[i]+ph[k];if(d>due[pb[k]])due[pb[k]]=d;k++}
    }
    for(let i=n-1;i>=0;i--){const v=Math.max(clamp(y[i],y[i+1]-g,y[i+1]+g),LBf[i]);moved+=Math.abs(v-y[i]);y[i]=v}
    if(moved<1e-3*n)break;
  }
  y.iters=it+1;
  return y;
}
function baseHeight(x,z){const st=game.stageDef,base=st.base(x+terrainOff.x,z+terrainOff.z);return land?base+landHeight(x,z,game.track.samples,terrainOff.x,terrainOff.z):base+(st.feat?st.feat(x,z):0)}
