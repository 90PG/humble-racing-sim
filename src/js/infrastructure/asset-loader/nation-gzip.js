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
// tools/preview.mjs serves these files from this computer, even on a
// direct race link that skips the picker. LAN clients still need a cache.
const previewMapOnDisk=path=>window.LOCAL_MAP_INDEX&&
  ['localhost','127.0.0.1','[::1]'].includes(window.location?.hostname)&&
  ['8137','8138','8139','8140'].includes(window.location.port)&&
  typeof path==='string'&&path.startsWith('data/');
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
      const cache=previewMapOnDisk(path)?'no-store':reloadNationMaps||attempt?'reload':'no-cache';
      res=await fetch(path,{cache,signal:controller.signal});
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
  if(!reloadNationMaps&&window.localMaps){
    const supplied=await window.localMaps.read(url);
    // Keep user-selected data in place. Never copy it into the site database.
    if(supplied)try{return await decompress(supplied)}catch(e){console.warn('Local map decode failed',e)}
  }
  const cached=await cachedNationPack(key);
  if(cached)try{return await decompress(cached)}catch(e){console.warn('地图缓存解压失败，重新下载',url,e)}
  const bytes=Array.isArray(url)?await Promise.all(url.map(downloadNationPart)):await downloadNationPart(url);
  const decoded=await decompress(bytes);
  const onDisk=Array.isArray(url)?url.every(previewMapOnDisk):previewMapOnDisk(url);
  if(!onDisk&&!nationCacheStalled)jidb.put(key,bytes);
  return decoded;
}
window.gzCachedText=url=>readNationGzip(url,'text');

function nationFetchPack(url){return readNationGzip(url,'arrayBuffer')}
