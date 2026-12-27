// 地形高度（长地图）：地面 = 大地貌（含抬升丘）+ 路基整形。
// 附近每个出路基的样点（非桥面）给出到路面折线的垂距 pd、该处路面高度 y 与过渡带宽度 o（挖填越大越宽）。
// 每个样点独立贡献，不分段（任何“按位置把样点分成几段”的硬规则，都会在某个样点进出列表时翻来覆去——
// 两段路差着几米高时就是台阶）：
//   核值 t = 1 − smooth(d/o)，d 取本层最近垂距：同一层的样点共享最近距离（单层路面才有精确的过渡带），
//   “同层”用坡度连续度量 L = f(|Δy| / 垂足间距)：坡度 ≤ 0.14 全同层，≥ 0.3 全异层。同一条路的纵坡 ≤ 0.11 → 同层；
//   发卡两臂（高差 / 间距 ≈ 0.15–0.2）基本同层；桥台与桥下路面、环路两臂（≈ 0.3 以上）异层。
//   权重 w = κ·t/N：κ = 按“比最近垂足远多少”的核（最近处为主，发卡弯心各臂等距时各臂平均，处处连续），
//   N = 同层样点的 κ 之和 → 每一层的核值之和就是它自己的 t（异层的两段各算各的带宽，再归一合成）。
//   屏蔽 m：别的层的平台 RAMP 米内把本样点的贡献压到 0（平台内严格是自己的路面高度）。
//   合成：h = base + Σ(m·w)·(ȳ − base)/max(1, Σ(m·w))，ȳ = 路面高度按 w×g 加权平均（g = 本样点自己带内的核值，
//   带外的远处路面几乎不参与高度）。单层时就是 base 向路面高度的渐变，多层时连续放坡成路堤 / 路堑边坡。
// 桥面样点不参与：桥下保持地面或下层路面。距离取垂距而不是最近样点，否则路堤边坡带 3 m 周期的波纹。
const GH_RAMP=4,GH_URAMP=10,GH_MAXOUT=21.75,GH_REACH=32,GH_LAM=3,GH_LM=.5,GH_MAX=256;
let circuitGroundTmp=[],ghTmp=[],ghP=null,ghY=null,ghO=null,ghX=null,ghZ=null,ghK=null,ghQ=null,ghE=null,ghIdx=null,ghDeck=null,ghDeckFor=null,footWidth=0,footD=0,footY=0,footX=0,footZ=0;
// 样点 k 前后两段折线里离 (x,z) 最近的垂足：水平距离 footD、该处路面高度 footY、垂足位置 footX/footZ
function roadFoot(k,x,z,track=game.track){
  const S=track.samples,n=track.count,p=S[k].p;
  let prev=track.loop?(k+n-1)%n:Math.max(0,k-1);
  let next=track.loop?(k+1)%n:Math.min(n,k+1);
  if(track.roam){
    const rd=(track.roads||ROAM_ROADS)[S[k].road];
    if(k===rd._start)prev=rd.loop?rd._end:k;
    if(k===rd._end)next=rd.loop?rd._start:k;
  }
  const here=S[k],a=S[prev],b=S[next];let bd=Infinity,by=p.y,bx=p.x,bz=p.z;
  for(let s=0;s<2;s++){
    let from=s?here:a;
    const to=s?b:here,inner=from.between?.(to),count=inner?.length||0;
    for(let j=0;j<=count;j++){
      const start=from,end=j<count?inner[j]:to;
      from=end;
      const u=start.p,q=end.p,ux=q.x-u.x,uz=q.z-u.z,L2=ux*ux+uz*uz;
      if(L2<1e-9)continue;
      let t=((x-u.x)*ux+(z-u.z)*uz)/L2;t=t<0?0:t>1?1:t;
      const fx=u.x+ux*t,fz=u.z+uz*t,dx=x-fx,dz=z-fz,d=dx*dx+dz*dz;
      if(d>=bd)continue;
      if(track.cityMap){
        const side=dx*start.r.x+dz*start.r.z<0?-1:1;
        footWidth=lerp(cityOuterHalfWidth(start,side),cityOuterHalfWidth(end,side),t);
      }
      bd=d;by=lerp(u.y,q.y,t);bx=fx;bz=fz;
      if(start.grade||end.grade||start.boundary||end.boundary){
        const scale=Math.min(1,footWidth/Math.max(.001,Math.sqrt(d)));
        by+=lerp(cityRoadHeight(start,u.x+dx*scale,u.z+dz*scale)-u.y,
          cityRoadHeight(end,q.x+dx*scale,q.z+dz*scale)-q.y,t);
      }
    }
  }
  footD=Math.sqrt(bd);footY=by;footX=bx;footZ=bz;
}
// 两处路面是否同层：高差 / 垂足间距（间距下限 3 m：相邻样点的纵坡 ≤ 0.11）
function ghLevel(dy,dx,dz){
  const sl=dy/Math.max(3,Math.sqrt(dx*dx+dz*dz));
  return sl<=.14?1:sl>=.3?0:1-smooth((sl-.14)/.16);
}
function groundHeight(x,z,near=null){
  if(game.track?.cityMap)return cityGroundHeight(x,z);
  const base=baseHeight(x,z);
  if(!stream||!game.track||!game.track.long){
    let n=near||nearestRaw(x,z,2);
    if(n.sample?.deck){
      // 桥面悬空。整形只取地面层，避免土坡堵住下穿路。
      let closest=null,distance=Infinity;
      for(const i of samplesNear(x,z,38,circuitGroundTmp)){
        const s=game.track.samples[i];
        if(s.deck)continue;
        const d=Math.hypot(s.p.x-x,s.p.z-z);
        if(d<distance){closest={index:i,sample:s,distance:d};distance=d}
      }
      if(!closest)return base;
      // 归一成与 near 同形状（verge 公式读 n.p.y/n.distance/n.index）：deck 分支只进 headless（游戏内走流式分支），修复台架拉力段
      n={distance:closest.distance,p:closest.sample.p,index:closest.index,sample:closest.sample};
    }
    const surveyedRoad=game.stageDef.roadHeight;
    // 纵坡较陡时，地形网格在铺装边缘外也需要贴着路基过渡，避免三角面穿出路面。
    const margin=surveyedRoad?(stream?Math.SQRT2*FINE_CELL:TERRAIN_SIZE/TERRAIN_DIVISIONS):1.4;
    const inner=(game.track?game.track.width*.5:4.5)+margin;
    const blend=game.stageDef.vergeBlend||5.8+2.2*Math.min(n.sample&&n.sample.cut||0,8);
    const outer=inner+blend;
    if(n.distance>=outer+1)return base;
    if(surveyedRoad){
      roadFoot(n.index,x,z);
      return lerp(footY-.18,base,smooth((footD-inner)/(outer-inner)));
    }
    return lerp(n.p.y,base,smooth((n.distance-inner)/(outer-inner)));
  }
  const S=game.track.samples,n=game.track.count,list=samplesNear(x,z,GH_REACH,ghTmp),N=list.length;
  if(!ghP){ghP=new Float64Array(GH_MAX);ghY=new Float64Array(GH_MAX);ghO=new Float64Array(GH_MAX);ghX=new Float64Array(GH_MAX);ghZ=new Float64Array(GH_MAX);ghK=new Float64Array(GH_MAX);ghQ=new Float64Array(GH_MAX);ghE=new Float64Array(GH_MAX);ghIdx=new Int32Array(GH_MAX)}
  if(ghDeckFor!==S){ghDeckFor=S;ghDeck=new Uint8Array(S.length);for(let i=0;i<S.length;i++)if(S[i].deck)for(let k=Math.max(0,i-LONG_SELF);k<=Math.min(S.length-1,i+LONG_SELF);k++)ghDeck[k]=1}
  const P=ghP,Y=ghY,O=ghO,X=ghX,Z=ghZ,K=ghK,Q=ghQ,E=ghE,I=ghIdx;
  let cnt=0,dmin=Infinity,multi=false,y0=0;
  for(let m=0;m<N;m++){
    const i=list[m];if(S[i].deck||cnt>=GH_MAX)continue;
    roadFoot(i,x,z);const pd=footD-(S[i].w||game.track.width)*.5-1.4;if(pd>=GH_MAXOUT)continue; // 路基内缘按各路自己的宽度（开放地图每条路不一样宽）
    let c=0;for(let k=Math.max(0,i-2);k<=Math.min(n,i+2);k++)if(S[k].cut>c)c=S[k].cut;
    P[cnt]=pd;Y[cnt]=footY;X[cnt]=footX;Z[cnt]=footZ;O[cnt]=5.8+2.2*Math.min(c,7.25);I[cnt]=i;
    if(pd<dmin){dmin=pd;y0=footY}cnt++;
  }
  if(!cnt)return base;
  let qsum=0,ksum=0;
  for(let a=0;a<cnt;a++){const q=(P[a]-dmin)/GH_LAM,k=1/(1+q*q);K[a]=k;ksum+=k;const q8=k*k*k*k;Q[a]=q8*q8;qsum+=Q[a]}
  // 是否有异层：有才做成对比较（绝大多数位置只有一条路）
  for(let a=0;a<cnt&&!multi;a++)for(let b=0;b<a;b++)if(ghLevel(Math.abs(Y[a]-Y[b]),X[a]-X[b],Z[a]-Z[b])<1){multi=true;break}
  if(multi)for(let b=0;b<cnt;b++)E[b]=Math.exp(-P[b]/GH_LM);
  let cov=0,num=0,den=0;
  for(let a=0;a<cnt;a++){
    let sameK=ksum,mask=1,ell=1,other=0,oLowE=0,oLowD=0;
    if(multi){
      let sameQ=0;sameK=0;
      for(let b=0;b<cnt;b++){
        const L=ghLevel(Math.abs(Y[a]-Y[b]),X[a]-X[b],Z[a]-Z[b]);
        sameK+=L*K[b];sameQ+=L*Q[b];
        if(L<1){
          other+=(1-L)*E[b]; // 到最近的异层样点的（软）距离
          const drop=Y[a]-Y[b];if(drop>0){oLowE+=(1-L)*E[b];oLowD+=(1-L)*E[b]*drop}
          // 别段高出本段 2 m 以上且是桥区样点（本段在下穿路）：让位带从 4 m 扩到 10 m——
          // 桥头引道填土的放坡不许贴到下穿路缘，否则下穿路驶出桥洞那段像被雪坡吞掉
          const ur=(Y[b]-Y[a]>2&&ghDeck[I[b]])?GH_URAMP:GH_RAMP;
          if(P[b]<ur)mask*=1-(1-L)*(1-smooth(Math.max(0,P[b])/ur));
        }
      }
      ell=sameQ/Math.max(1e-12,qsum);
    }
    const d=P[a]+(dmin-P[a])*ell; // 同层 → 共享最近垂距；异层 → 自己的垂距
    let o=O[a];
    // 两侧都是路堤且靠得近：过渡带至少铺满平台间距的 3/4，高差摊到整个间距上（桥台旁不放宽，桥下要留空）。
    // 但只对「别段路不比本段低 2 m 以上」的合并放行——本段高、别段低的跨越处放宽=往桥下填土，下穿路会被埋
    if(multi&&other>1e-9&&(!oLowE||oLowD/oLowE<2)&&!ghDeck[I[a]]){
      const md=-GH_LM*Math.log(other);if(md<30&&.75*md>o)o=Math.min(GH_MAXOUT,.75*md);
    }
    const t=d<o?1-smooth(Math.max(0,d)/o):0;
    if(!(t>0))continue;
    const w=K[a]*t/Math.max(1e-9,sameK),g=Math.max(0,1-P[a]/O[a])+.02;
    cov+=mask*w;num+=mask*w*g*(Y[a]-base);den+=mask*w*g;
  }
  // 平台内（离路缘 1 m 以内）路面高度直接取最近垂足处的：核平均在纵剖面的谷底 / 峰顶有 ~0.1 m 的曲率偏差；
  // 平台内最近垂足唯一，随位置连续（弯心各臂等距处不在平台内，仍用核平均）
  // 平台内直接就是最近垂足处的路面高度（多层的归一在平台上也偶有百分之几的偏差，一并消掉）
  return lerp(base+cov*(num/Math.max(1e-9,den))/Math.max(1,cov),y0,1-smooth(clamp((dmin+1)/2,0,1))); // num 累计的是 (路面高 − base)
}
function triangleHeight(x,z,vertices,a,b,c){
  const ax=vertices.getX(a),az=vertices.getZ(a);
  const bx=vertices.getX(b)-ax,bz=vertices.getZ(b)-az;
  const cx=vertices.getX(c)-ax,cz=vertices.getZ(c)-az;
  const det=bx*cz-bz*cx;
  if(Math.abs(det)<1e-8)return -Infinity;
  const u=((x-ax)*cz-(z-az)*cx)/det;
  const v=(bx*(z-az)-bz*(x-ax))/det;
  if(u<-.00001||v<-.00001||u+v>1.00001)return -Infinity;
  return vertices.getY(a)*(1-u-v)+vertices.getY(b)*u+vertices.getY(c)*v;
}
let TERRAIN_SIZE=460,TERRAIN_DIVISIONS=180; // terrainSize 大的赛段（真实赛道）在 loadStage 里改写
// 接地高度 = 地形网格上的双线性高度，路面附近再取路面 / 路肩三角的最大值。
// 长地图的地形来自已加载的瓦片高度数组（未加载则解析式兜底），路面三角由样点现算（剖分与网格一致）——车永远站在正确的地面上。
// 长地图的路面有上下层（桥）：附近各层的样点都算——桥下的车不会因为“最近样点在桥上”而漏掉脚下的路面；
// 但只接受不高于参考高度 + 0.5 m 的三角。参考高度 ref = 车当前所站的地面高度（带缓降记忆，见 updateCar）：
// 桥下的车不会被桥面托起，从高处飞出后落到桥面上也接得住
function triH(x,z,ax,ay,az,bx,by,bz,cx,cy,cz){
  const ubx=bx-ax,ubz=bz-az,ucx=cx-ax,ucz=cz-az,det=ubx*ucz-ubz*ucx;
  if(Math.abs(det)<1e-8)return -Infinity;
  const u=((x-ax)*ucz-(z-az)*ucx)/det,v=(ubx*(z-az)-ubz*(x-ax))/det;
  if(u<-.00001||v<-.00001||u+v>1.00001)return -Infinity;
  return ay*(1-u-v)+by*u+cy*v;
}
// 取路面及路肩上不超过 cap 的最高接触点。
function roadTri(x,z,A,B,W,W2,h,cap,cityShoulder=false){
  if(A.patch)return cityIntersectionHeight(A.patch,x,z,h,cap);
  const inner=cityShoulder&&A.between?.(B);
  if(inner){
    let last=A;
    for(const s of inner){
      h=roadTri(x,z,last,s,last.w*.5,W2,h,cap,true);
      last=s;
    }
    return roadTri(x,z,last,B,last.w*.5,W2,h,cap,true);
  }
  const endW=cityShoulder?(B.w||game.track.width)*.5:W;
  const leftA=cityShoulder?cityOuterHalfWidth(A,-1):W2,rightA=cityShoulder?cityOuterHalfWidth(A,1):W2;
  const leftB=cityShoulder?cityOuterHalfWidth(B,-1):W2,rightB=cityShoulder?cityOuterHalfWidth(B,1):W2;
  const ax=A.p.x-A.r.x*W,az=A.p.z-A.r.z*W,cx=A.p.x+A.r.x*W,cz=A.p.z+A.r.z*W;
  const bx=B.p.x-B.r.x*endW,bz=B.p.z-B.r.z*endW,dx=B.p.x+B.r.x*endW,dz=B.p.z+B.r.z*endW;
  const ay=A.grade||A.boundary?cityRoadHeight(A,ax,az):A.p.y,cy=A.grade||A.boundary?cityRoadHeight(A,cx,cz):A.p.y;
  const by=B.grade||B.boundary?cityRoadHeight(B,bx,bz):B.p.y,dy=B.grade||B.boundary?cityRoadHeight(B,dx,dz):B.p.y;
  let t=triH(x,z,ax,ay,az,bx,by,bz,cx,cy,cz);if(t>h&&t<=cap)h=t;
  t=triH(x,z,cx,cy,cz,bx,by,bz,dx,dy,dz);if(t>h&&t<=cap)h=t;
  const a2x=A.p.x-A.r.x*leftA,a2z=A.p.z-A.r.z*leftA,c2x=A.p.x+A.r.x*rightA,c2z=A.p.z+A.r.z*rightA;
  const b2x=B.p.x-B.r.x*leftB,b2z=B.p.z-B.r.z*leftB,d2x=B.p.x+B.r.x*rightB,d2z=B.p.z+B.r.z*rightB;
  const a2y=(A.grade||A.boundary?cityRoadHeight(A,a2x,a2z):A.p.y)-(cityShoulder?cityShoulderDrop(leftA-W):leftA>W?.09:0);
  const b2y=(B.grade||B.boundary?cityRoadHeight(B,b2x,b2z):B.p.y)-(cityShoulder?cityShoulderDrop(leftB-endW):leftB>endW?.09:0);
  if(cityShoulder){
    const c2y=(A.grade||A.boundary?cityRoadHeight(A,c2x,c2z):A.p.y)-cityShoulderDrop(rightA-W);
    const d2y=(B.grade||B.boundary?cityRoadHeight(B,d2x,d2z):B.p.y)-cityShoulderDrop(rightB-endW);
    t=triH(x,z,ax,ay,az,a2x,a2y,a2z,bx,by,bz);if(t>h&&t<=cap)h=t;
    t=triH(x,z,a2x,a2y,a2z,b2x,b2y,b2z,bx,by,bz);if(t>h&&t<=cap)h=t;
    t=triH(x,z,cx,cy,cz,dx,dy,dz,c2x,c2y,c2z);if(t>h&&t<=cap)h=t;
    t=triH(x,z,c2x,c2y,c2z,dx,dy,dz,d2x,d2y,d2z);if(t>h&&t<=cap)h=t;
  }else{
    t=triH(x,z,a2x,a2y,a2z,c2x,a2y,c2z,b2x,b2y,b2z);if(t>h&&t<=cap)h=t;
    t=triH(x,z,c2x,a2y,c2z,d2x,b2y,d2z,b2x,b2y,b2z);if(t>h&&t<=cap)h=t;
  }
  return h;
}
let contactTmp=[];
function physicsGroundHeight(x,z,hint,ref,track){
  let base=cityGroundHeight(x,z,null,track,track.physicsTerrain);
  if(track.cityMap&&ref!=null&&track.samples[hint]?.level<-1)base=Math.min(base,ref-.6);
  return track.park?track.park.height(x,z,base,ref):base;
}
function contactHeight(x,z,hint,ref,track=game.track){
  // A parking level spans the gaps between road strips. Never snap a
  // vehicle underneath up to the deck, or mask a higher overlapping road.
  const floor=track.parkingDeck?.height(x,z,ref)??-Infinity;
  if(floor!==-Infinity&&floor>=ref-.5)return floor;
  if(track.nation==='nz'&&typeof nzppPavement==='function'&&nzppPavement(x,z))return NZPP.y;
  // In road-room physics a wheel supported by its own NZ strip never
  // uses the terrain below it. Delay the verge search until a portal,
  // a layer change or a wheel off the strip actually needs that height.
  if(track.physicsTerrain){
    const defer=track.nation==='nz'&&track.cityMap&&ref!=null;
    return Math.max(floor,layeredRoadHeight(x,z,hint,ref,track,defer?-Infinity:physicsGroundHeight(x,z,hint,ref,track),defer));
  }
  let height;
  if(stream){
    const t=tileHeightAt(x,z);
    height=t==null?groundHeight(x,z)-(track.cityMap?0:.12):t;
  }else{
    const terrain=track.terrainContact,gx=(x+TERRAIN_SIZE*.5)*TERRAIN_DIVISIONS/TERRAIN_SIZE,gz=(z+TERRAIN_SIZE*.5)*TERRAIN_DIVISIONS/TERRAIN_SIZE,col=Math.floor(gx),row=Math.floor(gz);
    if(terrain&&col>=0&&col<TERRAIN_DIVISIONS&&row>=0&&row<TERRAIN_DIVISIONS){
      const a=row*(TERRAIN_DIVISIONS+1)+col,b=a+TERRAIN_DIVISIONS+1,u=gx-col,v=gz-row,y1=terrain.getY(a+1),y2=terrain.getY(b);
      height=u+v<=1?terrain.getY(a)*(1-u-v)+y1*u+y2*v:y2*(1-u)+y1*(1-v)+terrain.getY(b+1)*(u+v-1);
    }else height=groundHeight(x,z)-(track.cityMap?0:.12);
  }
  if(track.cityMap&&ref!=null&&track.samples[hint]?.level<-1)height=Math.min(height,ref-.6);
  if(track.park)height=track.park.height(x,z,height,ref);
  if(!track.roadContact&&!stream)return Math.max(floor,height);
  return Math.max(floor,layeredRoadHeight(x,z,hint,ref,track,height,false));
}
function layeredRoadHeight(x,z,hint,ref,track,height,deferred){
  const S=track.samples,n=track.count;
  if(stream||track.long||game.stageDef.streamCircuit){
    // 多层路面（流式 + 长路线的桥）：附近各层样点的三角都算，ref+0.5 cap 分层——桥下的车不会被
    // 桥面托起，从高处飞出后落到桥面上也接得住。游戏内长赛段（120 track.long 分支）与流送赛道
    // （streamCircuit，铃鹿立交）恒走流式分支（stream=makeStream()），headless 台架没有 stream，
    // 靠 track.long / stageDef.streamCircuit 进同一口径，消掉台架与游戏在桥位的接触分歧
    // （headless 下穿桥被桥面三角托起 → bayin 系统性复位实测）。
    const cap=ref==null?Infinity:ref+.5,P=track.cityMap?track.positions:null;
    const half=track.width*.5,margin=P?half+CITY_SHOULDER_WIDTH+(track.curveMargin||0):0;
    const reach=P?margin+track.spatial.maxSpan:half+9;
    const list=P?citySamplesNear(x,z,reach,contactTmp,track):samplesNear(x,z,half+3.6,contactTmp);
    const hintedRoad=track.cityMap&&ref!=null?S[hint]?.road:-1;
    // An adjacent carriageway or an overpass can overlap the driven
    // lane in plan. Prefer the current strip only where a triangle really
    // supports this wheel and is still at the car's level.
    const baseRoad=track.nation==='nz'&&hintedRoad>=0&&(track.roads||ROAM_ROADS)[hintedRoad];
    // A bridge abutment can raise interpolated terrain above the deck.
    // Give the occupied triangle the same priority as an at-grade NZ road.
    // The reference-height cap still excludes the deck when driving below.
    const through=baseRoad&&(baseRoad.structure===1||baseRoad.structure===0&&!baseRoad.boreApproach);
    let own=-Infinity,other=-Infinity;
    const shoulderWidth=track.cityMap?CITY_SHOULDER_WIDTH:1.1;
    let tunnelHeight=-Infinity,entryHeight=-Infinity,lastPatch=null;
    for(let m=0;m<list.length;m++){
      const i=list[m];if(i>=n)continue;
      if(P){
        // 先按路段包围盒剔除，避免为扩大后的搜索范围构造无关的三维样点。
        const k=i*4;
        if(Math.max(P[k],P[k+4])<x-margin||Math.min(P[k],P[k+4])>x+margin||
           Math.max(P[k+2],P[k+6])<z-margin||Math.min(P[k+2],P[k+6])>z+margin)continue;
      }
      const A=S[i],wA=A.w||track.width,j=track.roam?nextInRoad(i,track):i+1;
      if(j<0||j>n||Math.abs(A.p.x-x)>reach||Math.abs(A.p.z-z)>reach)continue;
      if(A.patch){
        if(A.patch===lastPatch)continue;
        lastPatch=A.patch;
      }
      // A front wheel can enter a bore before the chassis changes roads.
      // Only accept the tube at the car's level. A car on top of the hill
      // must retain its terrain or its own road above the same footprint.
      const rd=P&&(track.roads||ROAM_ROADS)[A.road];
      if(through&&rd&&A.road===hintedRoad){
        own=roadTri(x,z,A,S[j],wA*.5,wA*.5+shoulderWidth,own,cap,true);
        continue;
      }
      if(through&&rd&&(rd.structure===1||rd.structure===0&&!rd.boreApproach)){
        other=roadTri(x,z,A,S[j],wA*.5,wA*.5+shoulderWidth,other,cap,true);
        continue;
      }
      if(deferred&&rd&&(rd.boreEnds||rd.boreApproach?.has(i))){
        height=Math.max(height,physicsGroundHeight(x,z,hint,ref,track));
        deferred=false;
      }
      if(A.road===hintedRoad&&rd&&(rd.structure===-1||rd.boreApproach?.has(i))){
        const y=roadTri(x,z,A,S[j],wA*.5,wA*.5+shoulderWidth,tunnelHeight,cap,true);
        if(y>=ref-.8||rd.structure===-1)tunnelHeight=y;
        else height=Math.max(height,y);
      }else if(rd&&ref!=null&&height>cap&&(rd.boreEnds||rd.boreApproach?.has(i))){
        const y=roadTri(x,z,A,S[j],wA*.5,wA*.5+shoulderWidth,entryHeight,cap,true);
        if(y>=ref-.8)entryHeight=y;
      }else height=roadTri(x,z,A,S[j],wA*.5,wA*.5+shoulderWidth,height,cap,track.cityMap);
    }
    // At the portal, a surface shoulder can overlap the first part of the ramp.
    // Use the ramp triangle while it is the current road and covers this wheel.
    if(tunnelHeight!==-Infinity)return tunnelHeight;
    if(entryHeight!==-Infinity)return entryHeight;
    if(through&&own!==-Infinity&&Math.abs(own-ref)<.65)return own;
    if(deferred)height=Math.max(height,physicsGroundHeight(x,z,hint,ref,track));
    return through?Math.max(height,own,other):height;
  }
  const nearest=track.nearest(x,z,hint);
  if(nearest.distance>track.width*.5+3)return height;
  const [road,shoulder]=track.roadContact;
  for(let offset=-4;offset<=3;offset++){
    let i=nearest.index+offset;
    if(track.loop)i=(i+track.count)%track.count;
    if(i<0||i>=track.count)continue;
    const a=i*2;
    height=Math.max(height,triangleHeight(x,z,road,a,a+2,a+1),triangleHeight(x,z,road,a+1,a+2,a+3),triangleHeight(x,z,shoulder,a,a+1,a+2),triangleHeight(x,z,shoulder,a+1,a+3,a+2));
  }
  return height;
}
// 接地法线（6-DOF 悬挂力方向用）：contactHeight 的两点前向差分（+x/+z 各 0.6 m）→ n=(−∂h/∂x,1,−∂h/∂z) 归一化。
// 复合高度场（路面三角取最大 + ref+0.5 cap）经同一口径差分，自动继承桥上/桥下分层语义；
// 层界跳变被分量钳幅（~31°）限制——更陡的高差是台阶或悬崖，不是坡道
const CONTACT_EPS=.6;
function contactNormal(x,z,hint,ref,out,track=game.track){
  const h0=contactHeight(x,z,hint,ref,track);
  const nx=clamp((h0-contactHeight(x+CONTACT_EPS,z,hint,ref,track))/CONTACT_EPS,-.6,.6);
  const nz=clamp((h0-contactHeight(x,z+CONTACT_EPS,hint,ref,track))/CONTACT_EPS,-.6,.6);
  const l=Math.hypot(nx,1,nz);
  out.h=h0;out.nx=nx/l;out.ny=1/l;out.nz=nz/l;
  return out;
}
