let nationGzipPool;
async function decodeNationData(bytes,binary){
  const blob=new Blob(Array.isArray(bytes)?bytes:[bytes]);
  if(typeof Worker!=='undefined'&&typeof RallyRuntime!=='undefined'&&RallyRuntime.WorkerPool){
    nationGzipPool??=new RallyRuntime.WorkerPool(`
      self.onmessage=async({data:{blob,binary}})=>{
        try{
          const response=new Response(blob.stream().pipeThrough(new DecompressionStream('gzip')));
          const pack=binary?await response.arrayBuffer():await response.json();
          self.postMessage({pack},binary?[pack]:[]);
        }catch(e){self.postMessage({error:e.message})}
      };`,2,10000);
    try{return (await nationGzipPool.run({blob,binary})).pack}
    catch(e){console.warn('Map worker fallback',e)}
  }
  const response=new Response(blob.stream().pipeThrough(new DecompressionStream('gzip')));
  return binary?response.arrayBuffer():response.json();
}
const reloadNationMaps=params.has('mapRetry');
let nationCacheStalled=false;
async function cachedNationPack(key){
  // Stop waiting on a blocked database once per page, not once per pack.
  if(reloadNationMaps||nationCacheStalled)return;
  let timer;
  try{
    const timeout=new Promise(resolve=>{
      timer=setTimeout(()=>{nationCacheStalled=true;resolve()},1800);
    });
    return await Promise.race([jidb.get(key),timeout]);
  }catch(error){console.warn('Map cache unavailable',error)}
  finally{clearTimeout(timer)}
}

async function downloadNationPart(path){
  for(let attempt=0;attempt<2;attempt++){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),25000);
    let res;
    try{
      res=await fetch(path,{cache:reloadNationMaps||attempt?'reload':'no-cache',signal:controller.signal});
      if(res.ok)return await res.blob();
    }catch(error){
      if(attempt)throw error;
      continue;
    }finally{clearTimeout(timer)}
    if(attempt||res.status<500&&res.status!==408)throw new Error('Map HTTP '+res.status+' '+path);
  }
}

async function readNationGzip(url,format){
  const key=Array.isArray(url)?JSON.stringify(url):url;
  const decompress=bytes=>{
    if(format==='survey'||format==='arrayBuffer')return decodeNationData(bytes,format==='arrayBuffer');
    const stream=new Blob(Array.isArray(bytes)?bytes:[bytes]).stream();
    return new Response(stream.pipeThrough(new DecompressionStream('gzip')))[format]();
  };
  const cached=await cachedNationPack(key);
  if(cached)try{return await decompress(cached)}catch(e){console.warn('地图缓存解压失败，重新下载',url,e)}
  const bytes=Array.isArray(url)?await Promise.all(url.map(downloadNationPart)):await downloadNationPart(url);
  const decoded=await decompress(bytes);
  if(!nationCacheStalled)jidb.put(key,bytes);
  return decoded;
}
window.gzCachedText=url=>readNationGzip(url,'text');

function nationFetchPack(url){return readNationGzip(url,'arrayBuffer')}
