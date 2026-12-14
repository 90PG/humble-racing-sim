

// 手动驾驶用当前车速与路况判断是否需要制动；自动驾驶展示驾驶计划的制动段。
const GUIDE_LO=1.0,GUIDE_HI=1.6,GUIDE_SMOOTH=2; // 刹车踏板需求（m/s²）：≤GUIDE_LO 不画红（滑行 + 坡度就够），到 GUIDE_HI 全红；红强度沿 ±GUIDE_SMOOTH 个样点平均
// 颜色按 sRGB 十六进制定义（T.Color 转成线性存进顶点）。红必须偏洋红（#ff0059）：画面后处理（bloom 合成 + ACES）
// 会把偏橙的红洗成土黄——实测 #ff2440 渲染成橙、#ff00b8 太粉、#ff0059 才是正红
const GUIDE_GREEN=new T.Color(0x2fd069),GUIDE_RED=new T.Color(0xff0059);
let lineGuide=null,manualGuideRed=null,guideRefreshTime=0;
// 每个样点的红强度：剖面在 i→i+1 段的净减速度扣掉“不踩踏板也会有的减速度”（滚阻 + 空气阻力 + 上坡的重力分量），
// 剩下的才是踏板需求（环线用飞驰圈剖面——发车段的静止起步不算刹车）。按驾驶计划的 key 缓存，换车自动重算
function lineGuideRed(){
  // 手动驾驶没有现成计划：按当前车现算一份用于配色（起步牌/换车时 460 demoPlanWarm 已会建，这里是兜底——
  // 流式首块建标注可能发生在 race.start 之前）。自动驾驶的计划归 460 管（含圈状态），这里不越权
  if(!demo.on){const sp=CAR_SPECS[settings.car];
    if(!demo.plan||demo.plan.key!==planKey(sp.id))demo.plan=buildDrivePlan(sp)}
  const P=demo.plan;
  if(!P||P.n!==game.track.count)return null;
  if(!demo.on)return manualGuideRed;
  if(lineGuideRed.key===P.key)return lineGuideRed.val;
  const n=P.n,LP=!!game.track.loop,g=P.geo,V=P.vFly||P.v,sp=CAR_SPECS[P.sid],wr=i=>LP?((i%n)+n)%n:i,t=new Float32Array(n+1);
  for(let i=0;i<n;i++){
    const j=LP?wr(i+1):i+1,a=(V[j]*V[j]-V[i]*V[i])/(2*Math.max(.5,g.ds[i+1])),
      pedal=-a-(SURFACE_PARAMS[P.sf[i]].rollDrag+sp.aeroDrag*REF_MASS/sp.mass*V[i]*V[i])-9.81*g.grade[i]; // 上坡段坡度帮着减速，下坡要刹得更狠
    t[i]=clamp((pedal-GUIDE_LO)/(GUIDE_HI-GUIDE_LO),0,1);
  }
  if(LP)t[n]=t[0];
  const out=new Float32Array(n+1);
  for(let i=0;i<=n;i++){let s=0;for(let d=-GUIDE_SMOOTH;d<=GUIDE_SMOOTH;d++)s+=t[LP?wr(i+d):clamp(i+d,0,n)];out[i]=s/(2*GUIDE_SMOOTH+1)}
  return lineGuideRed.val=out,lineGuideRed.key=P.key,out;
}
// 从前方限速向后传播制动距离。每一段的颜色表示维持当前车速驶到那里时的制动需求。
function manualBrakeGuide(out,P,loop,start,speed,gripRatios){
  out.fill(0);
  if(speed<3||(!loop&&start>=P.n))return;
  const {n,geo}=P,V=P.vFly||P.v,horizon=clamp(speed*2.2+speed*speed/4.4,65,240);
  const wrap=i=>loop?i%n:i;
  let end=start,distance=0;
  while(end<start+n-1&&(loop||end<n)&&distance<horizon){
    distance+=geo.ds[wrap(end)+1];
    end++;
  }
  let allowedSq=Infinity;
  for(let j=end;j>=start;j--){
    const i=wrap(j),ratio=gripRatios[P.sf[i]];
    const localLimitSq=V[i]*V[i]*Math.min(1,ratio);
    if(j<end){
      const decel=Math.max(.55,.68*P.G[i]*ratio+9.81*geo.grade[i]);
      allowedSq+=2*decel*geo.ds[i+1];
    }
    allowedSq=Math.min(allowedSq,localLimitSq);
    out[i]=smooth((speed-Math.sqrt(allowedSq)-.65)/2.4);
  }
  if(loop)out[n]=out[0];
}

function updateLineGuide(dt){
  guideRefreshTime+=dt;
  if(demo.on||guideRefreshTime<.08)return;
  guideRefreshTime=0;
  const P=demo.plan;
  if(!P||P.n!==game.track.count||P.sid!==game.car.spec.id)return;
  if(manualGuideRed?.length!==P.n+1)manualGuideRed=new Float32Array(P.n+1);
  const ratios={},tyre=tyreAvgFac(game.car);
  for(let i=0;i<=P.n;i++){
    const sf=P.sf[i];
    if(ratios[sf]==null)ratios[sf]=tireGrip(game.car.spec,sf)*9.81*tyre/Math.max(.1,P.G[i]);
  }
  manualBrakeGuide(manualGuideRed,P,game.track.loop,clamp(game.car.trackIndex,0,game.track.loop?P.n-1:P.n),game.car.speed,ratios);
  paintLineGuides(manualGuideRed);
}
// 红绿插值走“快进饱和”的 S 形：中段直接压过去——线性插值会路过土黄色，刹车带看起来像没刷红的黄泥
function guideCol(t,c){t=clamp((t-.15)/.45,0,1);t=t*t*(3-2*t);c.push(lerp(GUIDE_GREEN.r,GUIDE_RED.r,t),lerp(GUIDE_GREEN.g,GUIDE_RED.g,t),lerp(GUIDE_GREEN.b,GUIDE_RED.b,t))}
function paintLineGuides(red){
  const meshes=stream?stream.guides:lineGuide?[lineGuide]:[];
  const col=[];
  for(const mesh of meshes){
    const color=mesh.geometry.getAttribute('color'),start=mesh.userData.guideStart;
    let changed=false;
    for(let v=0;v<color.count;v+=2){
      col.length=0;guideCol(red?.[start+v/2]??0,col);
      if(Math.abs(color.getX(v)-col[0])<1e-5)continue;
      color.setXYZ(v,...col);color.setXYZ(v+1,...col);changed=true;
    }
    if(changed)color.needsUpdate=true;
  }
}
function buildLineGuide(){
  lineGuide=null;
  try{
    const line=demoLine(),{samples,count:n}=game.track,half=.4,red=lineGuideRed();
    const pos=[],col=[],idx=[];
    for(let i=0;i<=n;i++){
      const s=samples[i],y=s.p.y+.05,t=red?red[i]:0;
      pos.push(line.qx[i]-s.r.x*half,y,line.qz[i]-s.r.z*half,line.qx[i]+s.r.x*half,y,line.qz[i]+s.r.z*half);
      guideCol(t,col);guideCol(t,col);
    }
    for(let i=0;i<n;i++){
      const a=i*2;
      idx.push(a,a+1,a+2,a+1,a+3,a+2);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));
    g.setAttribute('color',new T.BufferAttribute(new Float32Array(col),3));
    g.setIndex(idx);
    // polygonOffset 比路面（-2,-2）多拉 2 个量化单位：否则 ~150 m 外深度量化追平 5 cm 高度差，标注带被路面淹没（见 226 同款修复）
    lineGuide=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.62,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
    lineGuide.userData.guideStart=0;
    lineGuide.renderOrder=4;lineGuide.frustumCulled=false;
    game.stageGroup.add(lineGuide);
  }catch(e){lineGuide=null}
}
// 换车或计划变更时只更新已有顶点颜色，流式新块直接读最新颜色。
function lineGuideTint(){
  if(demo.on)paintLineGuides(lineGuideRed());
  else if(game.car)updateLineGuide(.08);
}
