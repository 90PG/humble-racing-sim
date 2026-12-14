let surveyPool;
async function decodeSurvey(bytes){
  if(typeof Worker!=='undefined'&&typeof RallyRuntime!=='undefined'&&RallyRuntime.WorkerPool){
    surveyPool??=new RallyRuntime.WorkerPool(`
      self.onmessage=async({data})=>{
        try{
          const stream=new Blob(Array.isArray(data)?data:[data]).stream();
          const pack=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).json();
          self.postMessage({pack});
        }catch(e){self.postMessage({error:e.message})}
      };`,2,10000);
    try{return (await surveyPool.run(bytes)).pack}
    catch(e){console.warn('Survey worker fallback',e)}
  }
  const stream=new Blob(Array.isArray(bytes)?bytes:[bytes]).stream();
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).json();
}
async function readNationGzip(url,format){
  const key=Array.isArray(url)?JSON.stringify(url):url;
  const decompress=bytes=>{
    if(format==='survey')return decodeSurvey(bytes);
    const stream=new Blob(Array.isArray(bytes)?bytes:[bytes]).stream();
    return new Response(stream.pipeThrough(new DecompressionStream('gzip')))[format]();
  };
  const cached=await jidb.get(key);
  if(cached)try{return await decompress(cached)}catch(e){console.warn('地图缓存解压失败，重新下载',url,e)}
  const download=async path=>{
    const res=await fetch(path,{cache:'no-cache'});
    if(!res.ok)throw new Error('地图包拉取失败 '+res.status+' '+path);
    return res.arrayBuffer();
  };
  const bytes=Array.isArray(url)?await Promise.all(url.map(download)):await download(url);
  const decoded=await decompress(bytes);
  jidb.put(key,bytes);
  return decoded;
}
window.gzCachedText=url=>readNationGzip(url,'text');

function nationFetchPack(url){return readNationGzip(url,'arrayBuffer')}
