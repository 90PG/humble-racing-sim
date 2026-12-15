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
async function readNationGzip(url,format){
  const key=Array.isArray(url)?JSON.stringify(url):url;
  const decompress=bytes=>{
    if(format==='survey'||format==='arrayBuffer')return decodeNationData(bytes,format==='arrayBuffer');
    const stream=new Blob(Array.isArray(bytes)?bytes:[bytes]).stream();
    return new Response(stream.pipeThrough(new DecompressionStream('gzip')))[format]();
  };
  const cached=await jidb.get(key);
  if(cached)try{return await decompress(cached)}catch(e){console.warn('地图缓存解压失败，重新下载',url,e)}
  const download=async path=>{
    const res=await fetch(path,{cache:'no-cache'});
    if(!res.ok)throw new Error('地图包拉取失败 '+res.status+' '+path);
    // Blobs can be shared with both IndexedDB and a decoder worker.
    return res.blob();
  };
  const bytes=Array.isArray(url)?await Promise.all(url.map(download)):await download(url);
  const decoded=await decompress(bytes);
  jidb.put(key,bytes);
  return decoded;
}
window.gzCachedText=url=>readNationGzip(url,'text');

function nationFetchPack(url){return readNationGzip(url,'arrayBuffer')}
