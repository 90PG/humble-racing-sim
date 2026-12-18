// ========== 长地图：大地貌 / 路面高程 ==========
// 地形仍是 (x,z) 的纯函数：主题起伏 + 低频值噪声 + 路线锚定的丘/岭（世界坐标高斯）
// + 沿路地貌带（断崖 / 谷壁：相对“最近样点”的横向偏移定义，按粗格索引查询）。
// 路面高程 = 地形沿路滑动平均 → 纵坡限制；挖填深度越大，路侧 blend 区越宽。
let land=null;
function vhash(ix,iz,s){let h=Math.imul(ix,374761393)+Math.imul(iz,668265263)+Math.imul(s,2246822519);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
function vnoise(x,z,s){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz);return lerp(lerp(vhash(ix,iz,s),vhash(ix+1,iz,s),ux),lerp(vhash(ix,iz+1,s),vhash(ix+1,iz+1,s),ux),uz)*2-1}
function prepareLandform(st,samples,rng,salt){
  const L={amp:st.land?st.land.amp||0:0,salt:salt|0,feats:[],bands:[],bandOf:null,grid:new Map()};
  land=L;
  if(!st.land||!st.land.make)return L;
  const U=(a,b)=>a+rng()*(b-a),n=samples.length-1,fin=n-LONG_RUNOFF,W=st.width;
  // 自贴近标记：沿路 ≥ LONG_SELF 且中心距 < W+40 的样点（发卡 / 跨越附近）
  const nearSelf=new Uint8Array(n+1),bandOf=new Int16Array(n+1).fill(-1),tmp=[];
  for(let i=0;i<=n;i++){const p=samples[i].p;for(const j of samplesNear(p.x,p.z,W+40,tmp)){if(Math.abs(j-i)<LONG_SELF)continue;if(Math.hypot(samples[j].p.x-p.x,samples[j].p.z-p.z)<W+40){nearSelf[i]=1;break}}}

  const ctx={
    u:U,side:()=>rng()<.5?1:-1,
    // 丘 / 岭 / 谷：锚在路线 frac 处（可横向偏移 off），沿路方向为轴；A>0 抬升，A<0 凹陷
    feat(frac,A,along,across,off){const s=samples[clamp(Math.round(frac*fin),0,n)],o=off||0;L.feats.push({x:s.p.x+s.r.x*o,z:s.p.z+s.r.z*o,ax:s.t.x,az:s.t.z,A:A,along:along,across:across})},
    // 地貌带：[f0,f1] 路段一侧(side ±1)或两侧(2)，离路心 inner 米起、宽 width 米内渐变 height。
    // 路线贴近自己的段落（发卡 / 跨越）把带切开：地貌带只挂在没有自贴近的连续段上——断崖在回头弯前收尾，
    // 不会把弯的另一臂 / 桥面当成“路侧”而在路上凭空挖出一个坑
    band(f0,f1,side,inner,width,height){
      const iEnd=clamp(Math.round(f1*fin),0,n);
      for(let a=clamp(Math.round(f0*fin),0,n);a<=iEnd;){
        if(nearSelf[a]){a++;continue}
        let b=a;while(b+1<=iEnd&&!nearSelf[b+1])b++;
        if(b-a>=8){
          L.bands.push({i0:a,i1:b,side:side,inner:inner,width:width,height:height,reach:inner+width+24});
          const bIdx=L.bands.length-1,R=inner+width+24; // 影响半径：带到哪，参考样点就登记到哪（多出一圈保证核在边界处为 0）
          for(let i=a;i<=b;i++){
            if(bandOf[i]>=0)continue; // 重叠的带只算先登记的
            bandOf[i]=bIdx;
            const px=samples[i].p.x,pz=samples[i].p.z;
            for(let ix=Math.floor((px-R)/BAND_CELL);ix<=Math.floor((px+R)/BAND_CELL);ix++)for(let iz=Math.floor((pz-R)/BAND_CELL);iz<=Math.floor((pz+R)/BAND_CELL);iz++){
              const k=(ix+32768)*65536+(iz+32768);let l=L.grid.get(k);if(!l){l=[];L.grid.set(k,l)}l.push(i);
            }
          }
        }
        a=b+1;
      }
    }
  };
  st.land.make(ctx);
  return L;
}
// 地貌带高度：带上每个样点都是一个参考系（给出该点的侧向偏移 → 带高），多个参考系按紧支撑核加权平均。
// 核在影响半径处为 0、登记范围覆盖整个半径：参考系进出候选集时权重为 0，结果处处连续
// （硬选“最近”或按格登记后归一化，都会在路线折返 / 两段路相近处撕出台阶）。分母带一个很小的本底项，
// 避免远处权重都趋近 0 时平均值发散
function bandHeight(x,z,samples){
  const L=land,B=L.bandOf;if(!B)return 0;
  const l=L.grid.get((Math.floor(x/BAND_CELL)+32768)*65536+(Math.floor(z/BAND_CELL)+32768));if(!l)return 0;
  let num=0,den=.02;
  for(let m=0;m<l.length;m++){
    const i=l[m],bIdx=B[i],b=L.bands[bIdx],s=samples[i],dx=x-s.p.x,dz=z-s.p.z,d=Math.sqrt(dx*dx+dz*dz),q=1-d/b.reach;
    if(q<=0)continue;
    const w=q*q,lat=dx*s.r.x+dz*s.r.z;
    if(b.side===2||Math.sign(lat)===b.side)num+=w*b.height*smooth(clamp((Math.abs(lat)-b.inner)/b.width,0,1))*clamp(Math.min(i-b.i0,b.i1-i)/4,0,1);
    den+=w;
  }
  return num/den;
}
const BAND_CELL=32;
function landHeight(x,z,samples,ox,oz){
  const L=land;
  if(!L)return 0;
  // 起伏项随种子做相位偏移；路线锚定的丘/岭（含抬升丘）与地貌带固定在世界坐标
  const nx=x+ox,nz=z+oz;
  let h=L.amp*(vnoise(nx/1900,nz/1900,L.salt)*.62+vnoise(nx/950+31.7,nz/950-17.3,L.salt+1)*.26+vnoise(nx/475-8.1,nz/475+44.9,L.salt+2)*.12);
  for(const f of L.feats){const dx=x-f.x,dz=z-f.z;if(Math.abs(dx)>3*Math.max(f.along,f.across)||Math.abs(dz)>3*Math.max(f.along,f.across))continue;const u=dx*f.ax+dz*f.az,v=dx*f.az-dz*f.ax;h+=f.A*Math.exp(-(u/f.along)*(u/f.along)-(v/f.across)*(v/f.across))}
  return h+(L.bands.length?bandHeight(x,z,samples):0);
}
// 等弧长样点 → samples（切向 / 右法向 / 累计弧长），高度随后由 applyLongProfile 填入
function makeLongSamples(route,V){
  const n=route.n,pts=route.pts,samples=[];let len=0;
  for(let i=0;i<=n;i++){const p=new V();p.x=pts[i*2];p.y=0;p.z=pts[i*2+1];samples.push({p:p,t:new V(),r:new V(),length:0,cut:0})}
  for(let i=0;i<=n;i++){
    const a=samples[Math.max(0,i-1)].p,b=samples[Math.min(n,i+1)].p,s=samples[i];
    s.t.set(b.x-a.x,0,b.z-a.z);s.t.normalize();s.r.set(s.t.z,0,-s.t.x);
    if(i)len+=Math.hypot(s.p.x-samples[i-1].p.x,s.p.z-samples[i-1].p.z);
    s.length=len;
  }
  return samples;
}
// 路面高程：地形沿路取值 → 滑动平均 + 纵坡限制 → 写回 p.y，并记录挖填深度 cut。
// 路线贴近 / 跨越自己时做高程分离：对每对“沿路 ≥ LONG_SELF 且中心距 < W+30”的样点 (a 前, b 后)，
// 要求 y_b ≥ y_a + liftNeed(中心距)（贴近 → 路堤；跨过 → 桥面高出下穿路面 6.5 m），以纵向下界进入剖面。
function applyLongProfile(st,samples,heightAt){
  const n=samples.length-1,W=st.width,H=new Float64Array(n+1),pa=[],pb=[],ph=[],tmp=[];
  for(let i=0;i<=n;i++)H[i]=heightAt(samples[i].p.x,samples[i].p.z);
  for(let i=0;i<=n;i++){
    const p=samples[i].p,list=samplesNear(p.x,p.z,W+30,tmp);
    for(const j of list){
      if(j-i<LONG_SELF)continue;
      const h=liftNeed(Math.hypot(samples[j].p.x-p.x,samples[j].p.z-p.z),W);
      if(h>0){pa.push(i);pb.push(j);ph.push(h)}
    }
  }
  const y=buildRoadProfile(H,LONG_DS,38,st.maxGrade||.09,pa,pb,ph),y0=buildRoadProfile(H,LONG_DS,38,st.maxGrade||.09,[],[],[]);
  for(let i=0;i<=n;i++)samples[i].p.y=y[i];
  const decks=markDecks(st,samples),lift=addLiftFeats(st,samples,y,y0,heightAt);
  let maxCut=0,climb=0,drop=0;
  for(let i=0;i<=n;i++){const c=Math.abs(y[i]-heightAt(samples[i].p.x,samples[i].p.z));samples[i].cut=c;if(c>maxCut)maxCut=c;if(i){const d=y[i]-y[i-1];if(d>0)climb+=d;else drop-=d}}
  return{H:H,y:y,y0:y0,maxCut:maxCut,climb:climb,drop:drop,pairs:pa.length,iters:y.iters,decks:decks,lift:lift};
}
// 抬升并入大地貌：后一段被抬高的部分（y 相对自然剖面 y0 的增量）沿路锚定一串长圆高斯丘，
// 让地面跟着路一起抬成真实的山包 / 路堤，而不是靠路侧过渡带硬撑出陡墙。
// 丘的横向尺度随抬升量放大（边坡约 1:1.5）；桥面前方按 1.5×抬升 + 6 m 渐收（桥台处路堤结束、桥下不抬）
function addLiftFeats(st,samples,y,y0,heightAt){
  const L=land,n=samples.length-1,lift=new Float64Array(n+1);let maxLift=0,count=0;
  for(let i=0;i<=n;i++){lift[i]=Math.max(0,y[i]-y0[i]);if(lift[i]>maxLift)maxLift=lift[i]}
  if(!L||maxLift<.3)return{max:maxLift,feats:0};
  // 到最近桥面样点的沿路距离（m）
  const toDeck=new Float64Array(n+1);let d=1e9;
  for(let i=0;i<=n;i++){toDeck[i]=d;d=samples[i].deck?0:d+LONG_DS}
  d=1e9;for(let i=n;i>=0;i--){if(d<toDeck[i])toDeck[i]=d;d=samples[i].deck?0:d+LONG_DS}
  if(!L.feats)L.feats=[];
  const tmp=[];
  for(let i=0;i<=n;i+=12){
    if(samples[i].deck||lift[i]<.3)continue;
    const A=lift[i]*clamp(toDeck[i]/(1.5*lift[i]+6),0,1);if(A<.3)continue;
    const s=samples[i],ac=Math.max(8,st.width*.5+1.4+1.5*A);
    // 抬升丘不砸进更低的其他路段：支撑范围内若有一段 ≥1.5 m 低的别段路（跨越的下穿路），
    // 放弃这个丘——否则下穿路的路缘被垫高埋进雪坡，看起来像路被吞掉。路堤改由 groundHeight
    // 的路基合成独自放坡（cut 随之变大、过渡带自动加宽），坡照样有，只是不再罩住别人
    let bury=false;
    for(const j of samplesNear(s.p.x,s.p.z,ac+st.width+4,tmp)){
      if(Math.abs(j-i)<LONG_SELF)continue;
      const q=samples[j].p;
      if(q.y<s.p.y-1.5&&Math.hypot(q.x-s.p.x,q.z-s.p.z)<ac+st.width*.5+4){bury=true;break}
    }
    if(bury)continue;
    L.feats.push({x:s.p.x,z:s.p.z,ax:s.t.x,az:s.t.z,A:A*.68,along:30,across:ac,lift:true});count++;
  }
  return{max:maxLift,feats:count};
}
