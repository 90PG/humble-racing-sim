// National 8 m road terrain. Reuse versioned offline blocks where available.
// The worker reads only the LERC ranges for missing blocks, off the render thread.
async function nzRoadTerrain(config,project){
  const index=JSON.parse(await window.gzCachedText(config.index));
  const {remote}=nzDemReader(config);
  const coarse=RallyRuntime.nzDemWindow(index,project,async (block,source)=>{
    const file=await window.localMaps?.tile(block.key);
    if(file)return file;
    const local=config.local[block.key];
    if(local)try{
      const bytes=await nationFetchPack(local);
      if(bytes.byteLength===512*512*2)return new Int16Array(bytes);
    }catch(e){console.warn('本地高程读取失败',block.key,e)}
    const key=nzDemKey(block,source);
    let bytes=await jidb.get(key);
    if(bytes?.byteLength!==512*512*2){
      bytes=await remote(block,source);
      jidb.put(key,bytes);
    }
    return new Int16Array(bytes);
  });
  const local=RallyRuntime.localTerrain(coarse,window.CITY_WEB_PACKS,nationFetchPack);
  return RallyRuntime.nativeTerrain(local,index,project,nzNativeReader(remote));
}

// Only the most recent drives need native tiles. Keep the much smaller
// nationwide overview and explicit offline downloads outside this budget.
function nzNativeReader(remote){
  const prefix='nz-dem1-v1/',pending=new Map();
  const record=prefix+'recent';
  async function load(block){
    const key=prefix+block.key;
    const bytes=await jidb.get(key);
    if(bytes?.byteLength===512*512*2)return new Int16Array(bytes);
    return new Int16Array(await remote({...block,native:true}));
  }
  function remember(blocks){
    if(!jidb.db)return;
    // Touch cache hits too. Update every tile in the window atomically,
    // so a busy city cannot evict the road we are still driving on.
    return jidb.edit(store=>{
      const request=store.get(record);
      request.onsuccess=()=>{
        const keys=new Set(request.result);
        for(const b of blocks){
          const key=prefix+b.key;
          if(!keys.delete(key))store.put(b.data.buffer,key);
          keys.add(key);
        }
        while(keys.size>128){
          const oldest=keys.values().next().value;
          store.delete(oldest);
          keys.delete(oldest);
        }
        store.put([...keys],record);
      };
    }).catch(()=>{});
  }
  let current;
  return async plan=>{
    current=plan;
    // Prioritise nearby data, preserving survey order in the raster.
    const distance=b=>(b.u+b.width/2-plan.u)**2+(b.v+b.height/2-plan.v)**2;
    const queue=plan.blocks.slice().sort((a,b)=>distance(a)-distance(b));
    let next=0;
    async function worker(){
      while(current===plan&&next<queue.length){
        const block=queue[next++],key=block.key;
        if(!pending.has(key))pending.set(key,load(block).finally(()=>pending.delete(key)));
        try{block.data=await pending.get(key)}
        catch{ /* An unavailable sheet fades to the installed terrain. */ }
      }
    }
    await Promise.all(Array.from({length:5},worker));
    // A single timed-out range should not leave a hole in a usable sheet.
    // When offline, back off instead of repeating every failed request.
    const missing=queue.filter(b=>!b.data);
    if(current===plan&&missing.length&&missing.length<=3&&missing.length<queue.length){
      queue.splice(0,queue.length,...missing);
      next=0;
      await Promise.all(missing.map(worker));
    }
    if(current!==plan)return;
    const blocks=plan.blocks.filter(b=>b.data);
    if(!blocks.length)return;
    const [raster]=await Promise.all([remote({...plan,blocks,raster:true}),remember(blocks)]);
    return {...raster,count:blocks.length,missed:plan.blocks.length-blocks.length,
      revision:blocks.map(b=>b.key).join(',')};
  };
}

const nzDemPrefix='nz-dem8-v2/';
function nzDemKey(block,source){
  return nzDemPrefix+block.key+'/'+RallyRuntime.demRevision(block.index,source);
}
function nzDemReader(config){
  let worker,seq=0;
  const jobs=new Map();
  function remote(block,source){
    if(!worker){
      worker=new Worker(config.worker);
      worker.onmessage=({data:{id,error,buffer}})=>{
        const job=jobs.get(id);
        jobs.delete(id);
        if(error)job.reject(Error(error));else job.resolve(buffer);
      };
      worker.onerror=()=>{
        worker.terminate();worker=null;
        for(const job of jobs.values())job.reject(Error('NZ DEM worker failed'));
        jobs.clear();
      };
    }
    return new Promise((resolve,reject)=>{
      const id=++seq;
      jobs.set(id,{resolve,reject});
      worker.postMessage({id,block,source});
    });
  }
  function stop(){
    worker?.terminate();
    worker=null;
    for(const job of jobs.values())job.reject(Error('Stopped'));
    jobs.clear();
  }
  return {remote,stop};
}

async function nzDemKeys(index){
  const current=new Set(RallyRuntime.demPlan(index,null,0).map(row=>nzDemKey(row.block,row.source)));
  const keys=new Set();
  await jidb.edit(store=>{
    const request=store.getAllKeys(IDBKeyRange.bound('nz-dem8-','nz-dem8-\uffff'));
    request.onsuccess=()=>{
      for(const key of request.result){
        if(current.has(key))keys.add(key);
        else store.delete(key);
      }
    };
  });
  return keys;
}
function nzStoreDem(key,buffer){
  return jidb.edit(store=>store.put(buffer,key));
}

// 走廊瓦片流式层（NZ HD 试点 · Remutaka SH2）：12m LiDAR 微地形按车窗流式取用，LRU 驻留。
// 烘焙管线 tools/corridor/bake-corridor.py：4km 瓦片 335² @12m，走廊格（距 cls0-2 中心线 ≤150m）
// 取 LiDAR 真值，其余格回填 180m 区域格上采样值——与 N.terrain 分层链的 180m 层逐值一致，
// 瓦片边缘天然无缝；瓦片间重叠 8m（4008m 跨度），交界处双线性取样有完整邻列。
// 分层位置：N.terrain 内插在 HD 城市层之后、180m 分区格之前（061-japan 挂钩）。
// 到货一批后由 N.tick 触发一次强制窗口重建——路面 y 与地形网格都在重建时从 N.terrain 采样，
// 重建后路带与 12m 地形重新贴合。清单由 build.js 注入 window.CORRIDOR_PACKS（仅 NZ HD 构建）。
(function(){
  const MAN=window.CORRIDOR_PACKS;
  if(!MAN||!MAN.base||!MAN.tiles)return;
  const LIMIT=MAN.limit||48, REACH=MAN.reach||6000, TILE=MAN.tile||4000;
  const cache=new Map(), inflight=new Map();   // key -> {g,data,seq}
  let seq=0, dirty=false;
  // 瓦片进 NATION_CACHE（061-japan 的 jidb，URL 带 build 注入的 ?r=MAN.rev 版本参）：
  // 走廊 ~25MB 之前每次访问都重下，现在重访零下载。无此全局时退回直连流式解压。
  async function gzText(url){
    if(window.gzCachedText)return await window.gzCachedText(url);
    const res=await fetch(url);
    if(!res.ok)throw new Error('HTTP '+res.status+' '+url);
    return await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text();
  }
  async function fetchTile(key,info){
    if(cache.has(key)||inflight.has(key))return;
    const base=MAN.base+info.url;
    const url=base+(MAN.rev?(base.includes('?')?'&':'?')+'r='+MAN.rev:'');
    const p=(async()=>{
      try{
        const js=JSON.parse(await gzText(url));
        const bin=atob(js.b), bytes=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
        cache.set(key,{g:js.g,data:new Int16Array(bytes.buffer),seq:++seq});
        dirty=true;
      }catch(e){console.warn('走廊瓦片拉取失败',key,e);}
      inflight.delete(key);
    })();
    inflight.set(key,p);
  }
  // N.tick 每 ~1s 调：预取车周 3×3 瓦片、LRU 驱逐；一批拉齐返回 true（触发一次窗口重建）
  window.CORRIDOR_tick=function(x,z){
    const ix=Math.floor(x/TILE), iz=Math.floor(z/TILE);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const key='c'+(ix+a)+'_'+(iz+b), info=MAN.tiles[key];
      if(info&&!cache.has(key)&&!inflight.has(key)){
        const dx=info.x0+info.nx*6-x, dz=info.z0+info.nz*6-z;   // 6=step/2 → 瓦片中心
        if(dx*dx+dz*dz<(REACH+TILE*0.7)*(REACH+TILE*0.7))fetchTile(key,info);
      }
    }
    if(cache.size>LIMIT){
      const old=[...cache.entries()].sort((a,b)=>a[1].seq-b[1].seq);
      for(let i=0;i<old.length-LIMIT;i++)cache.delete(old[i][0]);
    }
    if(dirty&&!inflight.size){dirty=false;return true}
    return false;
  };
  // 旧图继续使用上一次快照，直到同一批路面和地形一起提交。
  window.CORRIDOR_snapshot=function(){
    const active=new Map(cache);
    return (x,z)=>sample(active,x,z);
  };
  window.CORRIDOR_prepare=async(x,z)=>{
    const changed=window.CORRIDOR_tick(x,z);
    await Promise.race([Promise.all([...inflight.values()]),new Promise(done=>setTimeout(done,3000))]);
    if(!changed&&!dirty)return null;
    dirty=false;
    return window.CORRIDOR_snapshot();
  };
  function sample(active,x,z){
    const t=active.get('c'+Math.floor(x/TILE)+'_'+Math.floor(z/TILE));
    if(!t)return null;
    const x0=t.g[0],z0=t.g[1],step=t.g[2],nx=t.g[3],nz=t.g[4],base=t.g[5]||0,k=1/(t.g[6]||1),H=t.data;
    const gx=(x-x0)/step, gz=(z-z0)/step;
    if(gx<0||gz<0||gx>=nx-1||gz>=nz-1)return null;
    const ix=Math.min(nx-2,Math.floor(gx)), iz=Math.min(nz-2,Math.floor(gz));
    const i=iz*nx+ix, f=gx-ix, g=gz-iz;
    const h=(H[i]*(1-f)*(1-g)+H[i+1]*f*(1-g)+H[i+nx]*(1-f)*g+H[i+nx+1]*f*g)*k+base;
    const edge=Math.min(x-x0,(x0+(nx-1)*step)-x,z-z0,(z0+(nz-1)*step)-z);
    return {h,edge};
  }
})();
