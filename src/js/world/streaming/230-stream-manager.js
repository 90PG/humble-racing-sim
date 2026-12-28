
'use strict';
// ========== 流式长地图：管理器 / 远景 / 环境氛围 ==========
// 已加载集合 = 车后 300 m ~ 车前 600 m 的沿路块 ∪ 空间上离车 300 m 内的任何块（盘山道上下层都有树）
// + 可见半径内的地形瓦片。每帧按时间预算跑生成器；出窗（带 80 m 滞回）卸载。
const MTN_CELL=260,MTN_CAP=120;
function streamView(base,q){
  // Match the phone's low-quality terrain to the 300 m local road window.
  if(q==='low'&&typeof isPhone!=='undefined'&&isPhone)return Math.min(base*.7,300);
  return base*(q==='low'?.7:q==='medium'?.85:1);
}
function makeStream(){
  const baseView=game.stageDef.view||620,view=streamView(baseView,settings.quality);
  const S={baseView,view,detailRadius:{value:view},budget:6,deadline:0,tiles:new Map(),chunks:new Map(),jobs:[],obstacleCells:new Map(),lakes:[],cornerEv:roamCornerEvents(),root:new T.Group(),tileRoot:new T.Group(),chunkRoot:new T.Group(),wantChunks:new Set(),keepChunks:new Set(),wantTiles:new Set(),lastWant:-1e9,wx:1e9,wz:1e9,_near:[],rng:mulberry32((stageSeed^0x5bd1e995)>>>0),pcx:1e9,pcz:1e9,extra:[],guides:[],clouds:[],birds:null,mtn:null,far:null,mtnAx:1e9,mtnAz:1e9,geos:[]};
  S.root.add(S.tileRoot,S.chunkRoot);game.scene.add(S.root);game.track.obstacleGrid=S.obstacleCells;game.track.gates=[];
  return S;
}
function streamDispose(){
  const S=stream;
  if(!S)return;
  while(S.retired?.length)releaseRetired(S,Infinity);
  for(const t of S.tiles.values())tileUnload(t,true);
  for(const c of S.chunks.values())chunkUnload(c.ctx);
  S.harbourBridge?.geometry.dispose();
  S.wind?.towers.dispose();S.wind?.rotors.dispose();
  for(const g of S.geos)g.dispose();
  for(const {im} of S.clouds){im.material.dispose();im.dispose()}
  if(S.far&&!Array.isArray(S.far.material))S.far.material.dispose();
  S.margin?.material.dispose();
  S.margin?.geometry.dispose();
  if(S.skyline){S.skyline.material.dispose();S.skyline.dispose()}
  // 山体、飞鸟的几何和材质由 asset 缓存持有，实例缓冲属于本赛段。
  S.mtn?.dispose();
  S.birds?.im.dispose();
  S.jobs.length=0;
  game.scene.remove(S.root);
  stream=null;
}
// 换 track（全国窗口重建）：道路块/地形瓦片全部引用旧样点，必须清掉重铺；远景（山/雾面/云/鸟）与天空
// 只跟位置走，保留不动——否则每 9km 重建都要重建远景，refreshCityBackdrop 读 S.far.position 会空指针。
// The legacy mesh generators read the current world. Scope those bindings
// to one synchronous slice, restoring them before rendering or awaiting.
function withStreamWindow(next,fn){
  const previous=stream,track=game.track,roads=ROAM_ROADS,api=cityApi;
  try{
    stream=next;
    game.track=next.track;ROAM_ROADS=next.track.roads;cityApi=next.api;
    return fn();
  }finally{
    stream=previous;
    game.track=track;ROAM_ROADS=roads;cityApi=api;
  }
}
function releaseRetired(S,deadline){
  const old=S.retired[0],previous=stream;
  try{
    stream=old;
    for(const [key,t] of old.tiles){
      tileUnload(t,true);old.tiles.delete(key);
      if(performance.now()>=deadline)return;
    }
    for(const [key,c] of old.chunks){
      chunkUnload(c.ctx);old.chunks.delete(key);
      if(performance.now()>=deadline)return;
    }
    old.harbourBridge?.geometry.dispose();
    S.retired.shift();
  }finally{stream=previous}
}
function retireWindow(S,old){
  (S.retired??=[]).push(old);
  if(stream!==S)while(S.retired.length)releaseRetired(S,Infinity);
}
async function prepareStreamWindow(track,api,current,prepareRoute,arriving=false){
  const S=stream;
  const pause=()=>new Promise(done=>RallyRuntime.scheduleFrame(done,arriving?4:45));
  const next={track,api,tiles:new Map(),chunks:new Map(),root:new T.Group(),guides:[],
    tileRoot:new T.Group(),chunkRoot:new T.Group(),obstacleCells:new Map(),_near:[],lakes:S.lakes};
  track.obstacleGrid=next.obstacleCells;track.gates=[];
  let complete=false;
  try{
    await pause();
    if(!current()||stream!==S)return;
    withStreamWindow(next,()=>{
      api.prepareOverlays?.();
      nzRefreshHarbourBridge(next);
    });
    while(current()&&stream===S){
      const ready=withStreamWindow(next,()=>{
        const {x,z}=(typeof carFocus==="function"?carFocus():game.car).position;
        next.deadline=performance.now()+(arriving?2.5:1.25);
        // Recheck the footprint each frame as the car continues moving.
        // Start with the same road footprint as the live queue. At
        // 200 km/h this leaves over five seconds for the next chunks.
        for(const k of cityLocalChunks(x,z,300)){
          let chunk=next.chunks.get(k);
          if(!chunk){
            const ctx=chunkCtx(k);
            next.chunks.set(k,chunk={ctx,it:buildChunk(ctx),done:false});
          }
          if(chunk.done)continue;
          if(!chunk.it.next().done)return false;
          chunk.done=chunk.ctx.done=true;chunk.it=null;
          game.post?.prepare?.(chunk.ctx.group.children);
          if(performance.now()>=next.deadline)return false;
        }
        const radius=140;
        let waiting=false;
        for(let ix=Math.floor((x-radius)/TILE);ix<=Math.floor((x+radius)/TILE);ix++){
          for(let iz=Math.floor((z-radius)/TILE);iz<=Math.floor((z+radius)/TILE);iz++){
            const dx=Math.max(ix*TILE-x,0,x-(ix+1)*TILE),dz=Math.max(iz*TILE-z,0,z-(iz+1)*TILE);
            if(dx*dx+dz*dz>radius*radius)continue;
            const key=tileKey(ix,iz);
            const t=queueStreamTile(next,ix,iz);
            if(t.h)continue;
            const step=t.job.it.next();
            if(!step.done){
              // Let the second terrain worker take a neighbour. Never poll
              // either generator twice in this slice or publish a partial tile.
              if(!arriving||waiting||step.value!=='worker'||performance.now()>=next.deadline)return false;
              waiting=true;
              continue;
            }
            next.tiles.set(key,step.value);
            game.post?.prepare?.(step.value.meshes);
            if(performance.now()>=next.deadline)return false;
          }
        }
        return !waiting;
      });
      if(ready&&prepareRoute){
        await prepareRoute(next);
        prepareRoute=null;
        // A few more road sections may have entered the footprint.
      }else if(ready){complete=true;return next}
      await pause();
    }
  }finally{if(!complete)retireWindow(S,next)}
}
function streamRetrack(next){
  const S=stream;if(!S)return;
  if(S.tsukuba)removeTsukuba(S);
  S.pendingFar=null;
  if(next){
    const old={};
    S.root.remove(S.tileRoot,S.chunkRoot);
    if(S.harbourBridge)S.root.remove(S.harbourBridge);
    for(const key of ['tileRoot','chunkRoot','tiles','chunks','obstacleCells','nzBuildings','harbourBridge','modelPiers','guides']){
      old[key]=S[key];S[key]=next[key];
    }
    S.root.add(S.tileRoot,S.chunkRoot);
    if(S.harbourBridge)S.root.add(S.harbourBridge);
    retireWindow(S,old);
    S.refreshFar=S.farCoverageDirty=true;
    S.jobs.length=0;S.lastWant=-1e9;S.wx=S.wz=1e9;
    const f0=typeof carFocus==="function"?carFocus():game.car;S.pcx=f0.position.x;S.pcz=f0.position.z;
    return;
  }
  for(const t of S.tiles.values())tileUnload(t,true);
  for(const c of S.chunks.values())chunkUnload(c.ctx);
  S.tiles.clear();if(S.skyline){S.skyline.count=0;S.towers=[]}S.farReady=false;S.farCoverageDirty=true;S.chunks.clear();S.obstacleCells.clear();
  S.jobs.length=0;
  S.wantChunks.clear();S.keepChunks.clear();S.wantTiles.clear();
  S.pcx=S.pcz=S.wx=S.wz=1e9;S.lastWant=-1e9;
  game.track.gates=[];game.track.obstacleGrid=S.obstacleCells;
  if(game.track.nation==='nz')nzRefreshHarbourBridge(S);
  if(game.track.cityMap&&game.car)streamBuildNow(S,game.car.position.x,game.car.position.z,110,cityLocalChunks(game.car.position.x,game.car.position.z,125));
  else syncCityBackdropCoverage(S);
}
function streamWants(S,cx,cz,ci){
  S.wantChunks.clear();S.keepChunks.clear();S.wantTiles.clear();
  const addC=(set,i0,i1)=>{
    const addRange=(a,b)=>{
      for(let k=Math.floor(a/LONG_CHUNK);k<=Math.floor(b/LONG_CHUNK);k++)set.add(k);
    };
    addRange(Math.max(0,i0),Math.min(game.track.count-1,i1));
    if(game.track.loop&&i0<0)addRange(game.track.count+i0,game.track.count-1);
    if(game.track.loop&&i1>=game.track.count)addRange(0,i1-game.track.count);
  };
  if(!game.track.cityMap){addC(S.wantChunks,ci-100,ci+200);addC(S.keepChunks,ci-150,ci+250)}
  const positions=game.track.nation==='nz'&&game.track.positions;
  const pts=samplesNear(cx,cz,420,S._near);
  for(const i of pts){
    if(i>=game.track.count)continue;
    const p=positions?null:game.track.samples[i].p,k=Math.floor(i/LONG_CHUNK);
    const dx=(positions?positions[4*i]:p.x)-cx,dz=(positions?positions[4*i+2]:p.z)-cz,d2=dx*dx+dz*dz;
    if(d2<=300*300)S.wantChunks.add(k);
    if(d2<=420*420)S.keepChunks.add(k);
  }
  const R=S.view;
  if(positions)cityApi.landmarkTerrain?.want(cx,cz,(i,j)=>S.wantTiles.add(tileKey(i,j)));
  // A second, narrow window at ten seconds of travel. Always retain
  // the full local window for junctions, reversing and emergency stops.
  if(positions&&S.lead){
    const x=cx+S.lead.x,z=cz+S.lead.z;
    for(const i of samplesNear(x,z,155,S._ahead??=[])){
      if(i>=game.track.count||(positions[4*i]-x)**2+(positions[4*i+2]-z)**2>155**2)continue;
      const k=Math.floor(i/LONG_CHUNK);
      S.wantChunks.add(k);S.keepChunks.add(k);
    }
    for(let ix=Math.floor((x-120)/TILE);ix<=Math.floor((x+120)/TILE);ix++)
      for(let iz=Math.floor((z-120)/TILE);iz<=Math.floor((z+120)/TILE);iz++)
        S.wantTiles.add(tileKey(ix,iz));
  }
  for(let ix=Math.floor((cx-R)/TILE);ix<=Math.floor((cx+R)/TILE);ix++)for(let iz=Math.floor((cz-R)/TILE);iz<=Math.floor((cz+R)/TILE);iz++){
    const dx=Math.max(ix*TILE-cx,0,cx-(ix+1)*TILE),dz=Math.max(iz*TILE-cz,0,cz-(iz+1)*TILE);
    if(dx*dx+dz*dz<=R*R)S.wantTiles.add(tileKey(ix,iz));
  }
}
function queueStreamTile(S,ix,iz){
  const key=tileKey(ix,iz);
  let t=S.tiles.get(key);
  if(!t){
    t={queued:true,ix,iz};
    t.job={tile:t,it:buildTile(ix,iz)};
    S.tiles.set(key,t);
  }
  return t;
}
function streamQueue(S,cx,cz){
  const jobs=S.jobs;
  const priority=(dx,dz)=>{
    const d=dx*dx+dz*dz;
    if(!S.lead||d<=140**2)return d;
    return Math.min(d,140**2+(dx-S.lead.x)**2+(dz-S.lead.z)**2);
  };
  jobs.length=0;
  for(const k of S.wantChunks){
    if(S.chunks.has(k))continue;
    const ctx=chunkCtx(k);
    S.chunks.set(k,{ctx,done:false,it:buildChunk(ctx)});
  }
  for(const key of S.wantTiles){
    if(S.tiles.has(key))continue;
    const hi=Math.floor(key/16384),ix=hi-8192,iz=key-hi*16384-8192;
    queueStreamTile(S,ix,iz);
  }
  // 只在窗口改变时按当前距离排队。先建最近的路，已出窗的生成器不再调度。
  for(const [key,c] of S.chunks){
    if(!c.it||!S.keepChunks.has(key))continue;
    const P=game.track.nation==='nz'&&game.track.positions;
    if(P){
      // One chunk can span unrelated ways. Its first sample can be
      // kilometres from the segment which actually entered the view.
      let nearest=Infinity;
      for(let i=c.ctx.a*4;i<c.ctx.b*4;i+=4)
        nearest=Math.min(nearest,priority(P[i]-cx,P[i+2]-cz));
      c.prio=nearest;
    }else{
      const p=game.track.samples[c.ctx.a].p;
      c.prio=priority(p.x-cx,p.z-cz);
    }
    jobs.push(c);
  }
  for(const [key,t] of S.tiles){
    if(!t.job||!S.wantTiles.has(key))continue;
    t.job.prio=priority((t.ix+.5)*TILE-cx,(t.iz+.5)*TILE-cz);
    jobs.push(t.job);
  }
  jobs.sort((a,b)=>a.prio-b.prio).reverse();
}
function streamSweep(S,cx,cz){
  const phone=typeof isPhone!=='undefined'&&isPhone;
  const keepR=S.view+(phone?48:80);
  let spare=game.track.nation==='nz'?(phone?2:6):0;
  let unloaded=0;
  for(const [key,t] of S.tiles){
    if(unloaded>=2)break;
    const dx=Math.max(t.ix*TILE-cx,0,cx-(t.ix+1)*TILE),dz=Math.max(t.iz*TILE-cz,0,cz-(t.iz+1)*TILE);
    if(S.wantTiles.has(key)||dx*dx+dz*dz<=keepR*keepR)continue;
    if(t.h&&!t.job&&spare>0&&dx*dx+dz*dz<=(keepR+TILE)**2){spare--;continue}
    S.tiles.delete(key);
    tileUnload(t);
    if(t.h||t.partial?.h)S.farCoverageDirty=true;
    unloaded++;
  }
  for(const [k,c] of S.chunks){
    if(unloaded>=4)break;
    if(S.keepChunks.has(k))continue;
    S.chunks.delete(k);
    chunkUnload(c.ctx);
    if(game.track.gates.length)game.track.gates=game.track.gates.filter(g=>g.userData.chunk!==k);
    unloaded++;
  }
  S.sweeping=unloaded>=2;
}
function streamRunJobs(S,cruising){
  const jobs=S.jobs;
  let waiting=0;
  while(jobs.length>waiting&&performance.now()<=S.deadline){
    const index=jobs.length-1-waiting,job=jobs[index],result=job.it.next();
    if(!result.done){
      // Use the second worker while the closest park tile is waiting.
      // A normal yield means this frame's CPU budget is exhausted.
      if(!waiting&&result.value==='worker'&&game.track.park?.contains(S.pcx,S.pcz)){
        waiting++;
        continue;
      }
      break;
    }
    jobs.splice(index,1);
    job.it=null;
    if(job.tile){
      const t=result.value;
      S.tiles.set(tileKey(t.ix,t.iz),t);
      if(game.track.nation==='nz')game.post?.prepare?.(t.meshes);
      S.farCoverageDirty=true;
    }else{
      job.done=job.ctx.done=true;
      if(game.track.nation==='nz')game.post?.prepare?.(job.ctx.group.children);
    }
    // Limit new mesh batches submitted to the renderer per driving frame.
    if(cruising)break;
  }
}
function streamTick(focus=game.car){
  const S=stream;if(!S)return;
  if(S.retired?.length)releaseRetired(S,performance.now()+.6);
  // A room transfer moves the physics car before its destination map is
  // published. Let displayRoadTransfer prepare the tiles on the new track.
  if(focus===game.car&&game.roadWorld?.me?.transferring)return;
  if(game.track.streets){
    const time=game.race?.signalTime||0,tick=Math.floor(time*5);
    if(tick!==S.signalTick){
      S.signalTick=tick;
      for(const tile of S.tiles.values())tile.updateSignals?.(time);
    }
  }
  const now=performance.now();
  const cruising=game.track.nation==='nz'&&S.budget===6;
  const busy=cruising&&game.reduceDistance;
  if(cruising&&S.baseView){
    // Keep the road and collision windows intact. Existing terrain materials
    // share the radius so their fade follows the new tile boundary.
    const target=streamView(S.baseView,settings.quality);
    S.view=S.detailRadius.value=busy?Math.min(target,Math.max(300,target*.85)):target;
  }
  const phone=typeof isPhone!=='undefined'&&isPhone;
  // Reserve time for rendering and input on high-refresh displays. Keep
  // the full budget for the road immediately under a moving car.
  const here=cruising&&S.chunks.get(Math.floor(focus.trackIndex/LONG_CHUNK));
  const budget=here?.done?(busy?1:1.25):busy?1.4:phone?1.8:2.4;
  S.deadline=now+(cruising?budget:S.budget);
  const cx=focus.position.x,cz=focus.position.z,ci=Math.max(0,focus.trackIndex|0);
  if(game.track.nation==='japan')streamTsukuba(S,cx,cz);
  if((cx-S.pcx)**2+(cz-S.pcz)**2>60*60){
    const chunks=game.track.cityMap?cityLocalChunks(cx,cz,125):[Math.floor(ci/LONG_CHUNK)];
    streamBuildNow(S,cx,cz,110,chunks);
  }
  S.pcx=cx;S.pcz=cz;
  const d2=(cx-S.wx)**2+(cz-S.wz)**2;
  const moved=cruising?d2>10*10||S.view!==S.lastView:
    d2>30*30||now-S.lastWant>150&&(d2>=1||S.wi!==ci||S.view!==S.lastView);
  if(moved){
    const distance=Math.sqrt(d2);
    const lead=cruising&&distance>1&&distance<60?Math.min(360,Math.abs(focus.speed||0)*10):0;
    S.lead=lead>70?{x:(cx-S.wx)*lead/distance,z:(cz-S.wz)*lead/distance}:null;
    S.lastWant=now;S.wx=cx;S.wz=cz;S.wi=ci;S.lastView=S.view;
    streamWants(S,cx,cz,ci);
  }
  if(moved||S.sweeping)streamSweep(S,cx,cz);
  if(moved)streamQueue(S,cx,cz);
  streamRunJobs(S,cruising);
  let builtGuides=0;
  syncCityBackdropCoverage(S);
  if(demo.line)for(const c of S.chunks.values()){
    if(builtGuides>=2)break;
    if(c.done&&c.ctx.guideDirty){buildLineGuideChunk(c.ctx);builtGuides++}
  }
}
// 进场 / 传送：车周必要集合同步建好，其余交给分帧
function streamBuildNow(S,cx,cz,radius,chunks){
  const keep=S.deadline;S.deadline=Infinity;
  for(let ix=Math.floor((cx-radius)/TILE);ix<=Math.floor((cx+radius)/TILE);ix++)for(let iz=Math.floor((cz-radius)/TILE);iz<=Math.floor((cz+radius)/TILE);iz++){
    const dx=Math.max(ix*TILE-cx,0,cx-(ix+1)*TILE),dz=Math.max(iz*TILE-cz,0,cz-(iz+1)*TILE);
    if(dx*dx+dz*dz>radius*radius)continue;
    const key=tileKey(ix,iz),old=S.tiles.get(key);
    if(old&&old.h)continue;
    S.tiles.set(key,runNow(old?.job?.it||buildTile(ix,iz)));
    S.farCoverageDirty=true;
  }
  for(const k of chunks){
    if(k<0||k>=game.track.chunks)continue;
    const old=S.chunks.get(k);
    if(old&&old.done)continue;
    if(old){runNow(old.it);old.it=null;old.done=true;old.ctx.done=true}
    else{const ctx=chunkCtx(k);runNow(buildChunk(ctx));S.chunks.set(k,{ctx:ctx,done:true,it:null,prio:0})}
  }
  syncCityBackdropCoverage(S);
  if(game.track.nation==='nz')game.post?.prepare?.([S.root]);
  S.jobs.length=0;
  S.deadline=keep;S.lastWant=-1e9;S.wx=1e9;
  S.pcx=cx;S.pcz=cz;
}
function streamInit(){
  const S=stream,p=game.track.samples[game.track.startIndex??9].p;
  if(game.track.nation==='japan')streamTsukuba(S,p.x,p.z);
  if(game.track.nation==='nz')nzRefreshHarbourBridge(S);
  if(game.track.cityMap){
    if(!game.car&&game.track.park&&game.track.startPose?.trail!=null){
      // On first entry the nearest road sample can be several tiles away
      // from the trail. Wait for reset() to position the rider instead.
      S.parkStartPending=true;
      return;
    }
    streamBuildNow(S,p.x,p.z,160,cityLocalChunks(p.x,p.z,155));return
  }
  streamBuildNow(S,p.x,p.z,200,game.track.loop?[0,1,game.track.chunks-1]:[0,1]);
}
async function streamPrepareParkStart(){
  const S=stream;
  if(!S?.parkStartPending||!game.car)return;
  const {x,z}=game.car.position,ix=Math.floor(x/TILE),iz=Math.floor(z/TILE),key=tileKey(ix,iz);
  const previous=S.deadline;
  S.pcx=x;S.pcz=z;
  // Warm the nearest adjoining slope at the same time if the rider is
  // close to a seam. The normal queue resumes it as soon as play begins.
  const dx=x-(ix+.5)*TILE,dz=z-(iz+.5)*TILE;
  const start=queueStreamTile(S,ix,iz);
  try{
    if(start.h)return;
    if(Math.max(Math.abs(dx),Math.abs(dz))>TILE/2-24){
      const side=Math.abs(dx)>Math.abs(dz);
      const near=queueStreamTile(S,ix+(side?Math.sign(dx):0),iz+(side?0:Math.sign(dz)));
      if(near.job)S.jobs.push(near.job);
    }
    S.jobs.push(start.job);
    while(stream===S&&S.tiles.get(key)===start){
      S.deadline=performance.now()+4;
      streamRunJobs(S,true);
      if(S.tiles.get(key)===start)await new Promise(done=>RallyRuntime.scheduleFrame(done,45));
    }
  }catch(error){
    console.warn('Mākara 初始瓦片稍后重试',error);
    if(stream===S)for(const {tile} of S.jobs){
      if(!tile)continue;
      tileUnload(tile,true);
      S.tiles.delete(tileKey(tile.ix,tile.iz));
    }
  }finally{
    S.jobs.length=0;
    S.parkStartPending=false;
    S.deadline=previous;
    S.wx=S.wz=1e9;S.lastWant=-1e9;
  }
}
function cityLocalChunks(x,z,radius){
  const chunks=new Set(),limit=radius*radius;
  for(const i of samplesNear(x,z,radius,stream._near)){
    const p=game.track.samples[i].p;
    if(i<game.track.count&&(p.x-x)**2+(p.z-z)**2<=limit)chunks.add(Math.floor(i/LONG_CHUNK));
  }
  return chunks;
}
function streamJump(){const S=stream,f=typeof carFocus==="function"?carFocus():game.car;streamBuildNow(S,f.position.x,f.position.z,110,game.track.cityMap?cityLocalChunks(f.position.x,f.position.z,125):[Math.floor((game.car.trackIndex??0)/LONG_CHUNK)])}
