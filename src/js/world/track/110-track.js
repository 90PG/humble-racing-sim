function makeTrack(st,ptsOverride=null,rng=Math.random){st=st||game.stageDef;
  if(st.cityMap){if(st.nation)return nationAttach(st);return makeCityTrack(CITY_API[st.id])}
  if(ptsOverride&&ptsOverride.long)return makeLongTrack(st,ptsOverride,rng);
  const isLoop=!!st.circuit,rawPts=ptsOverride||st.points,points=rawPts.map(p=>new T.Vector3(p[0],0,p[1]));// 样条张力：随机生成的场地赛道是等距密采样点，自带标准张力 .5；手工控制点用赛段自己的 curve（场地手工环是 .36 的折角风格）
  const curve=new T.CatmullRomCurve3(points,isLoop,st.real?'centripetal':'catmullrom',ptsOverride?.tension||st.curve||.34);
  // 真实中心线在弯道取点密、直道取点疏。按弧长铺路，让样点间距和检查点进度保持一致。
  if(st.real)curve.arcLengthDivisions=st.roadHeight?16384:4096;
  const count=st.samples||(rawPts.length<22?920:840),samples=[];
  let length=0;
  for(let i=0;i<=count;i++){
    const fraction=isLoop?(i%count)/count:i/count;
    const p=st.real?curve.getPointAt(fraction):curve.getPoint(fraction);
    p.y=(st.roadHeight?st.roadHeight(fraction):baseHeight(p.x,p.z))+.16;
    if(i)length+=p.distanceTo(samples[i-1].p);
    const deck=!!st.overpass&&i>=Math.round(st.overpass[0]*count)&&i<=Math.round(st.overpass[1]*count);
    samples.push({p,t:new T.Vector3(),r:new T.Vector3(),length,deck});
  }
  for(let i=0;i<=count;i++){
    const a=samples[isLoop?(i-1+count)%count:Math.max(0,i-1)].p,b=samples[isLoop?(i+1)%count:Math.min(count,i+1)].p;
    samples[i].t.subVectors(b,a).setY(0).normalize();
    samples[i].r.set(samples[i].t.z,0,-samples[i].t.x);
  }
  game.track={samples,count,length,width:st.width,loop:isLoop,real:!!st.real,checkpoints:[0,.16,.33,.5,.66,.83,1].map((f,i)=>({index:Math.round(f*count),name:i===0?'起点':i===6?'终点':'CP '+i})),nearest:nearestSample,surface:sampleSurface};
  indexSamples();
  if(st.streamCircuit)game.track.chunks=Math.ceil(count/LONG_CHUNK);
  else{
    buildRoad();
    if(st.venue?.model==='tc2000')game.track.gates=[]; // 专用计时桥和 Dunlop 拱桥在布景时注册
    else buildGates();
    placeLake(st);buildTerrain();buildScenery();
  }
  return game.track;
}
// 长地图赛道：点即等弧长样点；先建样点空间哈希，再做大地貌（地貌带要用到样点）与路面高程剖面。
// 世界网格与道具不在这里建——由流式管理器按块加载（见“流式长地图”）
function makeLongTrack(st,route,rng){
  const samples=makeLongSamples(route,T.Vector3),n=route.n,fin=n-LONG_RUNOFF;
  game.track={samples,count:n,length:samples[fin].length,width:st.width,loop:false,long:true,finish:fin,sep:route.sep,chunks:Math.ceil(n/LONG_CHUNK),checkpoints:[0,.16,.33,.5,.66,.83,1].map((f,i)=>({index:Math.round(f*fin),name:i===0?'起点':i===6?'终点':'CP '+i})),nearest:nearestSample,surface:sampleSurface};
  indexSamples();
  prepareLandform(st,samples,rng,(stageSeed^game.stageIndex*7919)|0);
  applyLongProfile(st,samples,(x,z)=>baseHeight(x,z));
  return game.track;
}
// 就近样点：带索引提示时只扫 hint 前后 101 个样点（车在附近时足够），否则走空间哈希。
// 给了参考高度 y（车所站的地面高度）时按“平面距离² + (4 × 高差)²”计分：桥上的车不会被正下方 / 正上方的另一层路抢走进度
function nearestSample(x,z,hint=-1,y=null){
  const S=game.track.samples,count=game.track.count;let best=Infinity,index=0,plan=Infinity;
  if(hint>=0){
    for(let off=-45;off<=55;off++){
      let i=hint+off;if(game.track.loop)i=(i+count)%count;else if(i<0||i>count)continue;
      const p=S[i].p,dx=p.x-x,dz=p.z-z,d=dx*dx+dz*dz,sc=y==null?d:d+((p.y-y)*4)**2;
      if(sc<best){best=sc;index=i;plan=d}
    }
    if(plan<=2500)return{index,distance:Math.sqrt(plan),sample:S[index]};
  }
  return nearestRaw(x,z,1);
}
function sampleSurface(i,d){if(d>game.track.width*.55)return game.track.cityMap?'tarmac':'grass';const f=i/game.track.count;for(const s of activeSurfaces){if(f>=s[1]&&f<s[2])return s[0]}return game.stageDef.baseSurf}
// 城市图路外（广场/空地/楼间）按铺装算：城市地图不导入地物覆盖，广场停车场在大数据里本来就是铺装面，
// 草地物理（μ.50+滚阻.80）让「看着是广场开起来像草皮」；日本全国赛段同走 cityMap 通道一并覆盖
// 样点空间哈希（32 m 格）：nearestRaw 由全程线性扫描变成 O(1)，长地图靠它把“离路多远”的查询做到与里程无关
const SAMPLE_CELL=32;
let sampleGrid=new Map();
let sampleCells=[]; // 已占用格清单（indexSamples 时收集）——环扫只摸这些格，空格探查成本整类消掉
const sampleKey=(ix,iz)=>(ix+32768)*65536+(iz+32768);
function indexSamples(){
  sampleGrid=new Map();
  sampleCells=[];
  const S=game.track.samples,n=game.track.count;
  for(let i=0;i<=n;i++){const ix=Math.floor(S[i].p.x/SAMPLE_CELL),iz=Math.floor(S[i].p.z/SAMPLE_CELL),k=sampleKey(ix,iz);let l=sampleGrid.get(k);if(!l){l=[];sampleGrid.set(k,l);sampleCells.push({ix,iz})}l.push(i)}
}
// 半径 radius 内的样点索引（去重）；不给半径时返回所在格及邻格的候选，用于“这块地离路多远”
function samplesNear(x,z,radius,out){
  if(game.track?.cityMap)return citySamplesNear(x,z,radius,out);
  out.length=0;
  const r=radius?Math.ceil(radius/SAMPLE_CELL):0,cx=Math.floor(x/SAMPLE_CELL),cz=Math.floor(z/SAMPLE_CELL);
  for(let ix=cx-r;ix<=cx+r;ix++)for(let iz=cz-r;iz<=cz+r;iz++){const l=sampleGrid.get(sampleKey(ix,iz));if(l)for(let m=0;m<l.length;m++)out.push(l[m])}
  return out;
}
function nearestRaw(x,z,step=6){
  if(game.track?.cityMap)return cityNearest(x,z);
  const S=game.track&&game.track.samples;
  if(!S)return{distance:1e9,p:null,index:0,sample:null};
  if(!sampleGrid.size){let best=Infinity,index=0;for(let i=0;i<=game.track.count;i+=step){const d=(S[i].p.x-x)**2+(S[i].p.z-z)**2;if(d<best){best=d;index=i}}return{distance:Math.sqrt(best),p:S[index].p,index,sample:S[index]}}
  const cx=Math.floor(x/SAMPLE_CELL),cz=Math.floor(z/SAMPLE_CELL);let best=Infinity,index=0;
  // 环扫只过占用格：原实现逐格探查（第 r 环 8r 次 Map.get，命中与否都付），车迷航到 1.5 km 外时
  // 每帧十几次查询把模拟拖到 1/30 速率、一格墙钟 13–40 min（bang-gryaris-muchen 实测，CPU 剖析
  // 75% 在空格 Map.get 上）。先把占用格按切比雪夫环分桶（一遍 O(占用格数)，与离路距离无关），
  // 再按环升序只扫有样点的格。候选集、环内遍历序（行主序 ix↑ iz↑，平局取先者）、早停条件与
  // 原实现逐位一致；占用格全在 400 环外时按原 cap 语义返回 1e9
  const byRing=new Map();
  for(let c=0;c<sampleCells.length;c++){const q=sampleCells[c],r=Math.max(Math.abs(q.ix-cx),Math.abs(q.iz-cz));if(r>400)continue;let b=byRing.get(r);if(!b){b=[];byRing.set(r,b)}b.push(q)}
  if(!byRing.size)return{distance:1e9,p:null,index,sample:null};
  const rings=[...byRing.keys()].sort((a,b)=>a-b);
  for(let ri=0;ri<rings.length;ri++){
    const ring=rings[ri],b=byRing.get(ring);
    if(b.length>1)b.sort((p,q)=>p.ix-q.ix||p.iz-q.iz); // 行主序：与原实现环内 (ix 升序, iz 升序) 一致
    for(let c=0;c<b.length;c++){const l=sampleGrid.get(sampleKey(b[c].ix,b[c].iz));
      for(let m=0;m<l.length;m++){const i=l[m],d=(S[i].p.x-x)**2+(S[i].p.z-z)**2;if(d<best){best=d;index=i}}
    }
    // 查到第 ring 圈为止：还没查的格最近也在 ring×格宽之外（查询点贴着格边时相邻那圈可能只有几厘米远，
    // 所以本圈有候选也不能停）——候选距离不超过它才保证没有更近的样点。早停一格会把路边的点判成“离路 9 m”，树上路
    if(ring>0&&Math.sqrt(best)<=ring*SAMPLE_CELL)break;
  }
  return{distance:Math.sqrt(best),p:S[index].p,index,sample:S[index]};
}
