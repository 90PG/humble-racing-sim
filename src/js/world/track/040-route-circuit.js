let stageSeed=0,terrainOff={x:0,z:0},activeSurfaces=[],activeLake=null;
function mulberry32(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function segDistSq(ax,az,bx,bz,cx,cz,dx,dz){
  const p2s=(px,pz,x1,z1,x2,z2)=>{const ux=x2-x1,uz=z2-z1,l2=ux*ux+uz*uz||1,t=clamp(((px-x1)*ux+(pz-z1)*uz)/l2,0,1);const ex=px-(x1+ux*t),ez=pz-(z1+uz*t);return ex*ex+ez*ez};
  const ccw=(x1,z1,x2,z2,x3,z3)=>(z3-z1)*(x2-x1)>(z2-z1)*(x3-x1);
  if(ccw(ax,az,cx,cz,dx,dz)!==ccw(bx,bz,cx,cz,dx,dz)&&ccw(ax,az,bx,bz,cx,cz)!==ccw(ax,az,bx,bz,dx,dz))return 0;
  return Math.min(p2s(ax,az,cx,cz,dx,dz),p2s(bx,bz,cx,cz,dx,dz),p2s(cx,cz,ax,az,bx,bz),p2s(dx,dz,ax,az,bx,bz));
}
function generateStagePoints(st,rng){
  // 点对点拉力赛段：长地图路线（见下方“长地图”模块）；环线走场地的 rejection 采样设计器
  if(!st.circuit)return generateLongRoute(st,rng);
  if(st.real)return st.points; // 真实赛道使用固定中心线
  if(st.circuit){
    // 场地赛道：星形环多边形 → 发卡湾 / 蛇形折点 / 双弯心 → 逐顶点变半径圆角化 → 等距密采样控制点。
    // 旧法是“顶点游走 + 低张力样条 + 极角单调”：弯只发生在稀疏顶点上、样条把曲率全堆在顶点处成了小折角，
    // 而且路径不许回头，成品只能是贴着外圈的圆团。新法每个弯的半径与转角都是设计值，直道与圆弧相切衔接，
    // 闭合由多边形精确保证；控制点沿中心线等距采样后用标准张力样条（.5）还原，不再出现顶点抖动
    // 张力取标准 Catmull-Rom（.5）：它只在控制点等距时保真，而下面正是按 5 m 等弧长采样的；st.curve 是手工兜底环的 .36 折角风格，不适用
    const tension=.5,NS=2160,AS=2.5,fold2=(st.width+11)**2,pre2=(st.width+10)**2,B=166;
    // A→V→C 的两段单位方向与有符号转角
    const dir=(A,V,C)=>{const l1=Math.hypot(V.x-A.x,V.z-A.z),l2=Math.hypot(C.x-V.x,C.z-V.z),u1x=(V.x-A.x)/l1,u1z=(V.z-A.z)/l1,u2x=(C.x-V.x)/l2,u2z=(C.z-V.z)/l2;return{u1x,u1z,u2x,u2z,del:Math.atan2(u1x*u2z-u1z*u2x,u1x*u2x+u1z*u2z)}};
    const rTan=t=>Math.tan(Math.abs(t)/2);
    const check=(pts,cap)=>{
      const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],0,p[1])),true,'catmullrom',tension);
      const raw=[];for(let i=0;i<NS;i++)raw.push(c.getPoint(i/NS));
      // 按弧长重采样：三点外接圆曲率需要近似等距的样点
      const rp=[[raw[0].x,raw[0].z]];let acc=0,walk=0;
      for(let i=0;i<NS;i++){
        const a=raw[i],b=raw[(i+1)%NS],seg=Math.hypot(b.x-a.x,b.z-a.z);
        while(acc+AS<=walk+seg){const f=(acc+AS-walk)/seg;rp.push([a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f]);acc+=AS;if(rp.length>1400)return null}
        walk+=seg;
      }
      const M=rp.length,tot=acc;
      if(M<120||tot<950||tot>2150)return null;
      const k=new Float64Array(M),ks=new Float64Array(M);
      for(let i=0;i<M;i++){
        const a=rp[(i-1+M)%M],b=rp[i],c2=rp[(i+1)%M];
        if(Math.abs(b[0])>172||Math.abs(b[1])>172)return null;
        const ux=b[0]-a[0],uz=b[1]-a[1],vx=c2[0]-b[0],vz=c2[1]-b[1];
        const den=Math.hypot(ux,uz)*Math.hypot(vx,vz)*Math.hypot(c2[0]-a[0],c2[1]-a[1]);
        k[i]=den>1e-9?2*(ux*vz-uz*vx)/den:0;
      }
      let kMax=0;
      for(let i=0;i<M;i++){
        ks[i]=.25*k[(i-1+M)%M]+.5*k[i]+.25*k[(i+1)%M];
        const a=Math.abs(ks[i]);
        if(a>cap)return null;
        if(a>kMax)kMax=a;
        // 折叠检查：沿程相距 110 m 以上的两段中心线不得贴得过近（发卡两腿在窗口内，天然豁免）
        for(let j=i+44;j<M-43;j++){const b=rp[j];if((rp[i][0]-b[0])**2+(rp[i][1]-b[1])**2<fold2)return null}
      }
      // 弯角分段：|κ|>1/150 的连续段，曲率回落超过 7.5 m 即断开——两弯之间只要夹着一小段直道就算两个弯；
      // 转角不足 15° 或长度不足 10 m 的碎段不计。累计曲率即该弯转角
      const runs=[];let run=null,gap=0,straightRun=0,bestStraight=0,bestAt=0;
      const close=()=>{if(run&&Math.abs(run.sum)>=.26&&(run.e-run.a)*AS>=10)runs.push(run);run=null};
      for(let i=0;i<M;i++){
        if(Math.abs(ks[i])>1/150){
          const neg=ks[i]<0;
          if(run&&run.neg===neg){run.e=i;run.sum+=ks[i]*AS;run.k=Math.max(run.k,Math.abs(ks[i]))}
          else{close();run={a:i,e:i,sum:ks[i]*AS,neg,k:Math.abs(ks[i])}}
          gap=0;
        }else if(run&&++gap*AS>=7.5)close();
        if(Math.abs(ks[i])<1/200){
          straightRun=i>0&&Math.abs(ks[i-1])<1/200?straightRun+AS:AS;
          if(straightRun>bestStraight){bestStraight=straightRun;bestAt=i-Math.floor(straightRun/AS/2)}
        }else straightRun=0;
      }
      close();
      if(runs.length>1){const f=runs[0],l=runs[runs.length-1];if(l.e>=M-6&&f.a<=5&&(M-1-l.a+f.e)*AS<10&&l.neg===f.neg){l.e+=f.e;l.sum+=f.sum;l.k=Math.max(l.k,f.k);runs.shift()}}
      const nR=runs.filter(r=>!r.neg).length,nL=runs.length-nR;
      let maxTurn=0,turnAll=0,hair=0,tight=0,flow=0;
      for(const r of runs){const a=Math.abs(r.sum);maxTurn=Math.max(maxTurn,a);turnAll+=a;if(a>2.4)hair++;if(r.k>1/40)tight++;if(r.k<1/48&&a>.5)flow++}
      // 门槛：弯够多、左右各有、至少两个 ≥137° 的发卡、四个 R≤40 m 的慢弯、两个 R≥48 m 的快弯、
      // 全圈绝对转向 ≥1000°、有 ≥90 m 大直道
      if(runs.length<10||runs.length>24||nL<2||nR<2||maxTurn<2.4||hair<2||tight<4||flow<2||turnAll<17.5||bestStraight<90)return null;
      const rot=((Math.round(bestAt/M*pts.length)%pts.length)+pts.length)%pts.length;
      return rot?pts.slice(rot).concat(pts.slice(0,rot)):pts;
    };
    // Rd：设计最小半径；cap：验收曲率上限。先按 25 m 设计 / 22 m 验收，凑不满再放宽到 19 m / 16 m
    const build=(Rd,rng)=>{
      const U=(a,b)=>a+rng()*(b-a);
      // 1) 基础环：极角递增的星形环（天然不自交）。顶点 4–7 个、半径大到顶在场地的方形边界上，边长 180–300 m，
      //    一个发卡湾沿边要占 100–160 m，边短了根本放不进去。三种版式：椭圆环 / 交替外凸内缩的星形环 / 带缺口的环——
      //    后两种让环自己出现反手弯，也给向外长的发卡湾腾出场地；缺口最深可缩到场心附近，相邻两条长边斜穿内场
      const nv=[4,4,5,5,5,6,7][Math.floor(rng()*7)],style=rng(),R0=style<.4?U(165,205):U(125,205),ecc=U(.05,.2),ephi=rng()*6.2832,gaps=[];let gs=0;
      for(let k=0;k<nv;k++){const g=.75+rng()*.5;gaps.push(g);gs+=g}
      let th=rng()*6.2832;const ring=[];
      for(let k=0;k<nv;k++){
        const r=R0*(style<.4?U(.92,1)*(1+ecc*Math.cos(2*(th-ephi))):style<.75?(k%2?U(.5,.8):U(.92,1)):(rng()<.5?U(.15,.85):U(.92,1)));
        ring.push({x:Math.cos(th)*r,z:Math.sin(th)*r});
        th+=gaps[k]/gs*6.2832;
      }
      for(const p of ring){const a=Math.atan2(p.z,p.x),f=Math.min(1,152/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)))/Math.hypot(p.x,p.z));p.x*=f;p.z*=f}
      const orient=ring.reduce((s,p,i)=>{const q=ring[(i+1)%nv];return s+p.x*q.z-q.x*p.z},0)>0?1:-1;
      const ringDir=ring.map((p,i)=>dir(ring[(i-1+nv)%nv],p,ring[(i+1)%nv]));
      const edgeLen=i=>Math.hypot(ring[(i+1)%nv].x-ring[i].x,ring[(i+1)%nv].z-ring[i].z);
      // 2) 编排：先定每条边长什么，再据此给环弯挑半径——特征要的长度优先留出，免得被大半径的弯挤没。
      //    主直道边取最长且两端切线之外还能留足 95 m 的一条，上面不长任何特征
      //    两端切线之外余量最大的边优先——这段余量决定主直道两端的弯能有多快
      const slack=i=>(edgeLen(i)-95)/Math.max(rTan(ringDir[i].del),rTan(ringDir[(i+1)%nv].del));
      const order=ring.map((_,i)=>i).sort((a,b)=>edgeLen(b)-edgeLen(a));
      let main=-1;
      for(const i of ring.map((_,k)=>k).sort((a,b)=>slack(b)-slack(a)))if(slack(i)>=2*Rd){main=i;break}
      if(main<0)return null;
      const ms=U(10,22),tech=U(.2,.6),plan=ring.map(()=>null);
      // 发卡湾 = 四边形指：沿边的嘴宽 W0、尖端宽 W1、深度 d。β 是喇叭角，四个角的转角都是 90°−β、尖端合计转 180°−2β：
      // β>0 是收口的 V 形湾，β=0 是标准发卡，β<0 嘴窄头宽、外张成钩（转 200° 上下）；tilt 是整条指相对边法线的偏斜。
      // 腿长刚好装下底角与尖端两段弧的切线长（可再带一段直腿），所以底角一出来就接发卡，是连贯的复合弯
      const mkBay=L=>{
        const Rt=U(Rd,Rd*1.3),beta=U(-.24,L>=215?.35:.1),tau=Math.tan(Math.PI/4-beta/2),flat=rng()<.6?0:U(3,12),RA=U(Rd,Rd*1.4),RB=U(Rd,Rd*1.4),leg=U(0,10)+(rng()<.35?U(0,22):0),tilt=rng()<.4?U(-.4,.4):0;
        const W1=2*Rt*tau+flat,tauB=Math.tan(Math.PI/4-(beta-Math.abs(tilt))/2),d=(Math.max(RA,RB)+Rt)*tau+leg+6;
        return{kind:'f',Rt,beta,tau,W1,W0:W1+2*d*Math.tan(beta),leg,tilt,RA,RB,tA:RA*tauB,tB:RB*tauB,ms:U(5,14)};
      };
      // 先在不相邻的边里挑发卡湾所在的边（湾会伸向场心，相邻边的湾容易撞在一起），不够再放宽
      const cand=order.filter(i=>i!==main&&edgeLen(i)>=150),picks=[],nf=Math.min(2+(rng()<.55?1:0)+(rng()<.25?1:0),cand.length);
      for(let pass=0;pass<2;pass++)for(const i of cand){if(picks.length>=nf)break;if(picks.includes(i)||(pass===0&&picks.some(p=>(p-i+nv)%nv===1||(i-p+nv)%nv===1)))continue;picks.push(i)}
      if(picks.length<2)return null;
      for(const i of picks)plan[i]=mkBay(edgeLen(i));
      // 蛇形折点：把边上的点横移出一个偏置，形成一左一右的 S 弯（k）；三折点交错偏置则是连续的 S-S（e）
      for(const i of order){
        if(i===main||plan[i]||edgeLen(i)<115)continue;
        const r=rng();
        if(edgeLen(i)>=170&&r<tech*.5)plan[i]={kind:'e',o:U(10,18)*(rng()<.5?1:-1),g1:U(34,50),g2:U(34,50),tK:U(Rd*1.1,Rd*1.7)*.5};
        else if(r<tech+.15)plan[i]={kind:'k',o:U(14,30)*(rng()<.5?1:-1),tK:U(Rd*1.1,Rd*2.6)*.75};
      }
      // 每条边扣掉特征占用后，两端环弯各能分到的切线长
      const cap=ring.map((_,i)=>{const L=edgeLen(i),p=plan[i];if(i===main)return[(L-95)/2,(L-95)/2];if(!p)return[(L-ms)/2,(L-ms)/2];
        const s=p.kind==='f'?p.ms+p.tA+p.W0+p.tB+p.ms:p.kind==='e'?ms+2*p.tK+p.g1+p.g2+ms:ms+2*p.tK+ms;return[(L-s)/2,(L-s)/2]});
      // 环弯的半径按转角分档挑：大转角有紧/中/快三档，小转角以中速为主；再压到边长允许的上限内（不低于设计下限，余量交给后面的求解）。
      // 主直道两端的弯优先给中高速半径，让每条赛道都有能全油门通过的部分
      const Rv=ring.map((_,k)=>{const d=ringDir[k].del,a=Math.abs(d),r=rng(),atMain=k===main||k===(main+1)%nv;
        const menu=atMain?U(Rd*2.2,Rd*4.5):Math.min(200,a>1?r<.4?U(Rd,Rd*2):r<.75?U(Rd*2,Rd*3.4):U(Rd*3.4,Rd*8):r<.5?U(Rd,Rd*2.2):U(Rd*2.2,Rd*5));
        return Math.max(Rd*.98,Math.min(menu,Math.min(cap[(k-1+nv)%nv][1],cap[k][0])/Math.max(1e-3,rTan(d))))});
      const tv=ringDir.map((d,i)=>Rv[i]*rTan(d.del));
      // 3) 展开成多边形：环顶点 → 该边上的特征。游标 c 是上一个弯的出弧点沿边位置
      const inField=(x,z,m)=>Math.abs(x)<=B-m&&Math.abs(z)<=B-m,poly=[];
      const tg=(R,A,V,C)=>R*rTan(dir(A,V,C).del);       // 顶点 V 处半径 R 的圆角切线长
      const bay=(p,P,ux,uz,ix,iz,c,end)=>{
        const ca=Math.cos(p.tilt),sa=Math.sin(p.tilt),nx=ix*ca-iz*sa,nz=ix*sa+iz*ca,vx=ux*ca-uz*sa,vz=ux*sa+uz*ca;
        const a=c+rng()*(end-c),M={x:P.x+ux*(a+p.W0/2),z:P.z+uz*(a+p.W0/2)},w0=p.W0/2,w1=p.W1/2;
        const shape=(sg,d)=>{const tx=nx*sg,tz=nz*sg;return{
          A:{x:M.x-ux*w0,z:M.z-uz*w0},T1:{x:M.x+tx*d-vx*w1,z:M.z+tz*d-vz*w1},T2:{x:M.x+tx*d+vx*w1,z:M.z+tz*d+vz*w1},
          B:{x:M.x+ux*w0,z:M.z+uz*w0},tip:{x:M.x+tx*(d+p.Rt),z:M.z+tz*(d+p.Rt)}}};
        const slack=q=>{
          const e1={x:q.A.x-ux,z:q.A.z-uz},e2={x:q.B.x+ux,z:q.B.z+uz};
          return[Math.hypot(q.T1.x-q.A.x,q.T1.z-q.A.z)-(tg(p.RA,e1,q.A,q.T1)+tg(p.Rt,q.A,q.T1,q.T2)+p.leg),
                 Math.hypot(q.B.x-q.T2.x,q.B.z-q.T2.z)-(tg(p.Rt,q.T1,q.T2,q.B)+tg(p.RB,q.T2,q.B,e2)+p.leg)];
        };
        // 定深度：两腿都要装下底角与尖端两段弧的切线长和直腿
        let d=(Math.max(p.RA,p.RB)+p.Rt)*p.tau+p.leg+6;
        for(let it=0;it<6;it++){const s=slack(shape(1,d));if(s[0]>=-1e-6&&s[1]>=-1e-6)break;d+=Math.max(0,s[0],s[1])+.5}
        // 向外长的湾：指尖两个角点与尖端都要留在场地内（向内的湾伸多深都行，撞没撞上别的路段由间距预检判断）
        const opts=[1];
        {const q=shape(-1,d);if(inField(q.T1.x,q.T1.z,4)&&inField(q.T2.x,q.T2.z,4)&&inField(q.tip.x,q.tip.z,4))opts.push(-1)}
        if(!opts.length)return c;
        const q=shape(opts[Math.floor(rng()*opts.length)],d),e2={x:q.B.x+ux,z:q.B.z+uz};
        poly.push({x:q.A.x,z:q.A.z,R:p.RA},{x:q.T1.x,z:q.T1.z,R:p.Rt},{x:q.T2.x,z:q.T2.z,R:p.Rt},{x:q.B.x,z:q.B.z,R:p.RB});
        return a+p.W0+tg(p.RB,q.T2,q.B,e2);
      };
      const kink=(p,P,ux,uz,ix,iz,c,end)=>{
        // 折点在沿边 q 处；S-S 的三个折点依次在 q、q+g1、q+g1+g2，偏置正负交错
        const RK=()=>U(Rd*1.1,Rd*2.6),q=c+rng()*(end-c);
        let o=p.o;
        const put=(s,r)=>{if(!inField(P.x+ux*s+ix*o,P.z+uz*s+iz*o,6))o=-o;poly.push({x:P.x+ux*s+ix*o,z:P.z+uz*s+iz*o,R:r})};
        if(p.kind==='k'){put(q,RK());return q+p.tK}
        put(q,RK());o=-o*U(.7,1.2);put(q+p.g1,RK());o=-o*U(.7,1.2);put(q+p.g1+p.g2,RK());
        return q+p.g1+p.g2+p.tK;
      };
      let mainA=0;
      for(let i=0;i<nv;i++){
        const V=ring[i],d=ringDir[i];
        // 环弯（三成概率拆成双弯心：先以 R1 转一部分，短直道后以 R2 转完，一紧一松；只在两条邻边都不长特征的顶点上拆）
        if(Math.abs(d.del)>.8&&!plan[i]&&!plan[(i-1+nv)%nv]&&i!==main&&i!==(main+1)%nv&&rng()<.3){
          const fr=U(.35,.65),um={x:d.u1x*Math.cos(d.del*fr)-d.u1z*Math.sin(d.del*fr),z:d.u1x*Math.sin(d.del*fr)+d.u1z*Math.cos(d.del*fr)},g=U(12,26);
          const det=d.u1x*d.u2z-d.u1z*d.u2x,s1=(um.x*d.u2z-um.z*d.u2x)*g/det,s2=(d.u1x*um.z-d.u1z*um.x)*g/det;
          const big=rng()<.5,R1=big?U(Rd*1.8,Rd*3.2):U(Rd,Rd*1.6),R2=big?U(Rd,Rd*1.6):U(Rd*1.8,Rd*3.2);
          poly.push({x:V.x-d.u1x*s1,z:V.z-d.u1z*s1,R:R1},{x:V.x+d.u2x*s2,z:V.z+d.u2z*s2,R:R2});
        }else poly.push({x:V.x,z:V.z,R:Rv[i]});
        if(i===main)mainA=poly.length-1;
        if(!plan[i])continue;
        const Q=ring[(i+1)%nv],L=edgeLen(i),ux=(Q.x-V.x)/L,uz=(Q.z-V.z)/L;
        const ix=orient>0?-uz:uz,iz=orient>0?ux:-ux,p=plan[i],end=L-tv[(i+1)%nv]-ms;
        if(p.kind==='f'){
          // 湾之后若还剩一大截，再补一个折点
          const c2=bay(p,V,ux,uz,ix,iz,tv[i]+p.ms+p.tA,end-p.ms-p.tB-p.W0);
          if(c2>tv[i]+p.ms+p.tA&&end-c2>=80&&rng()<.45){const q={kind:'k',o:U(14,30)*(rng()<.5?1:-1),tK:U(Rd*1.1,Rd*2.6)*.75};kink(q,V,ux,uz,ix,iz,c2+ms+q.tK,end-ms-q.tK)}
        }else kink(p,V,ux,uz,ix,iz,tv[i]+ms+p.tK,end-ms-p.tK-(p.kind==='e'?p.g1+p.g2+p.tK:0));
      }
      // 4) 半径可行性：每条边要装下两端切线长；装不下就按比例缩半径（不低于设计下限）。
      //    主直道边是硬约束：两端切线之外必须留足 95 m，缩不进去就放弃本次
      const n=poly.length,del=new Float64Array(n),tt=new Float64Array(n);
      const geo=()=>{for(let i=0;i<n;i++){const g=dir(poly[(i-1+n)%n],poly[i],poly[(i+1)%n]);del[i]=g.del;tt[i]=Math.abs(g.del)<.02?0:poly[i].R*rTan(g.del)}};
      const eLen=i=>Math.hypot(poly[(i+1)%n].x-poly[i].x,poly[(i+1)%n].z-poly[i].z);
      geo();
      for(let it=0;it<120;it++){
        let bad=false,changed=false;
        for(let i=0;i<n;i++){
          const j=(i+1)%n,E=eLen(i),keep=i===mainA?95:0;
          if(tt[i]+tt[j]+keep<=E)continue;
          bad=true;
          const f=Math.max(0,(E-keep)/Math.max(1e-6,tt[i]+tt[j]));
          for(const q of[i,j]){const R=keep?poly[q].R*f:Math.max(Rd*.98,poly[q].R*f);if(Math.abs(R-poly[q].R)>1e-6)changed=true;poly[q].R=R}
          if(poly[i].R<Rd*.98||poly[j].R<Rd*.98)return null;
          geo();
        }
        if(!bad||!changed)break;
      }
      for(let i=0;i<n;i++)if(tt[i]+tt[(i+1)%n]+(i===mainA?95:0)>eLen(i)+1e-6)return null;
      // 5) 圆角化 → 直线段 / 圆弧段序列，按约 5 m 等弧长取控制点。
      //    均匀 Catmull-Rom 只在控制点等距时保真：直道 10 m、圆弧 5 m 混采会在每个接缝处多出 20–25% 曲率
      //    （设计 25 m 的弯实测只有 19–20 m）；切点也不强制落点，样条自己把曲率台阶抹成几米长的过渡
      const segs=[];let px=0,pz=0,start=null;
      for(let i=0;i<n;i++){
        const V=poly[i];
        let ex=V.x,ez=V.z,xx=V.x,xz=V.z,arc=null;
        if(tt[i]>0){
          const g=dir(poly[(i-1+n)%n],V,poly[(i+1)%n]),s=g.del>0?1:-1;
          ex=V.x-g.u1x*tt[i];ez=V.z-g.u1z*tt[i];xx=V.x+g.u2x*tt[i];xz=V.z+g.u2z*tt[i];
          const cx=ex+(s>0?-g.u1z:g.u1z)*V.R,cz=ez+(s>0?g.u1x:-g.u1x)*V.R;
          arc={cx,cz,R:V.R,a0:Math.atan2(ez-cz,ex-cx),del:g.del,len:Math.abs(g.del)*V.R};
        }
        const len=Math.hypot(ex-px,ez-pz);
        if(i===0)start={x:ex,z:ez};else if(len>1e-6)segs.push({x0:px,z0:pz,x1:ex,z1:ez,len});
        if(arc)segs.push(arc);
        px=xx;pz=xz;
      }
      const tail=Math.hypot(start.x-px,start.z-pz);
      if(tail>1e-6)segs.push({x0:px,z0:pz,x1:start.x,z1:start.z,len:tail});
      const total=segs.reduce((s,g)=>s+g.len,0),cnt=Math.round(total/5),step=total/cnt,pts=[];
      let at=0,base=0;
      for(let q=0;q<cnt;q++){
        const along=(q+.5)*step;
        while(at<segs.length-1&&along>base+segs[at].len){base+=segs[at].len;at++}
        const g=segs[at],f=Math.min(1,(along-base)/g.len);
        pts.push(g.R?[g.cx+g.R*Math.cos(g.a0+g.del*f),g.cz+g.R*Math.sin(g.a0+g.del*f)]:[g.x0+(g.x1-g.x0)*f,g.z0+(g.z1-g.z0)*f]);
      }
      // 6) 折线级预检：出界或非相邻路段贴得太近直接放弃（省得跑样条）。
      //    另外给每段 ≥92 m 的直道在中段两侧各留 36 m 净空——发车区会把起点放在最长直道中部，
      //    维修区大楼、主看台和计时屏都摆在路旁，别的路段伸进来会把这些建筑挤没
      const N=pts.length;
      for(let i=0;i<N;i++){
        const p=pts[i];
        if(Math.abs(p[0])>B||Math.abs(p[1])>B)return null;
        for(let j=i+13;j<N;j++){
          if(N-(j-i)<=12)break;                  // 环形收口处的邻近点对同样豁免
          const q=pts[j];if((p[0]-q[0])**2+(p[1]-q[1])**2<pre2)return null;
        }
        for(const g of segs){
          if(g.R||g.len<92)continue;
          const ux=(g.x1-g.x0)/g.len,uz=(g.z1-g.z0)/g.len,dx=p[0]-g.x0,dz=p[1]-g.z0,along=dx*ux+dz*uz,side=Math.abs(dx*(-uz)+dz*ux);
          if(side>2&&along>g.len/2-24&&along<g.len/2+52&&side<36)return null;
        }
      }
      return pts;
    };
    // 两级半径都凑不满（3000 个随机种子实测 0 次），就用固定种子重走一遍——结果确定，离线验证过；仍不行才退回手工环。
    // 返回的点列表带上自己的样条张力，makeTrack 据此建曲线（手工环仍是 st.curve 的折角风格）
    for(const seed of[rng,mulberry32(20260404)])for(const[Rd,cap,tries]of[[25,1/22,60],[19,1/16,60]])for(let att=0;att<tries;att++){
      const pts=build(Rd,seed);if(!pts||pts.length<60)continue;
      const done=check(pts,cap);if(done){done.tension=.5;return done}
    }
    return st.points;
  }
}
