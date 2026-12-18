// 进场：清掉上一赛段的走线 / 驾驶计划 / 标注条状态；走线随后在 loadStage 里整条算好
function lineGuideInit(){lineGuide=null;manualGuideRed=null;guideRefreshTime=0;demo.line=null;demo.plan=null;if(stream){stream.extra=[];stream.guides=[]}}
// ===== 长地图：过渡路面 =====
// 比基础路面滑的路段（泥泞 / 薄冰…）只能放在所有车都爬得上的纵坡上——
// 后驱跑车在 12% 的泥坡 / 9% 的冰坡上后轮打滑、根本爬不上去，再怎么预计算也开不过去；段与段之间至少隔 300 m
const PLAN_GRADE_MARGIN=.65;
// 直线匀速爬坡：驱动轮的附着力（后驱只有后轴，按坡道上的轴荷转移算）要盖住重力分量 + 滚阻；二分求最大纵坡
function climbGradeLimit(sp,sf){
  const road=SURFACE_PARAMS[sf],mu=road.mu*tyreGripFac(sp,sf)*Math.pow(REF_MASS/sp.mass,.14),wb=sp.wheelbase,cg=sp.cgHeight,g0=9.81;
  const ok=q=>{
    const F=g0*q+road.rollDrag,load=g0*Math.sqrt(1-q*q),front=load*sp.wdF-F*cg/wb;
    const frontGrip=sp.drive==='rwd'?0:mu*Math.max(0,front);
    const rearGrip=sp.drive==='fwd'?0:mu*tyreDriveFac(sp.id)*Math.max(0,load-front);
    return frontGrip+rearGrip>=F;
  };
  let lo=0,hi=.5;
  for(let k=0;k<40;k++){const m=(lo+hi)/2;if(ok(m))lo=m;else hi=m}
  return lo;
}
function placeLongSurfaces(st,trng){
  const S=game.track.samples,n=game.track.count,grade=new Float32Array(n+1),out=[];
  for(let i=1;i<=n;i++)grade[i]=(S[i].p.y-S[i-1].p.y)/Math.max(.01,S[i].length-S[i-1].length);
  for(const sp of st.surfaces||[]){
    const lim=PLAN_GRADE_MARGIN*Math.min(...Object.values(CAR_SPECS).map(c=>climbGradeLimit(c,sp[0])));
    for(let k=Math.max(1,Math.round(st.km/6));k>0;k--){
      const count=Math.round(clamp(120+trng()*230,120,350)/LONG_DS),hi=Math.round(.94*n)-count,cands=[];
      for(let a=Math.round(.04*n);a<=hi;a++){
        let ok=true;
        for(let i=a;i<=a+count&&ok;i++)if(Math.abs(grade[i])>lim)ok=false;
        if(ok&&!out.some(b=>a/n<b[2]+300/game.track.length&&(a+count)/n>b[1]-300/game.track.length))cands.push(a);
      }
      if(!cands.length)continue; // 这条路线找不到足够平缓的位置：宁可不放，也不放一段有车上不去的坡
      const a=cands[Math.floor(trng()*cands.length)];
      out.push([sp[0],a/n,(a+count)/n]);
    }
  }
  return out;
}
