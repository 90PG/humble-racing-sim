async function readNationGzip(url,format){
  const key=Array.isArray(url)?JSON.stringify(url):url;
  const decompress=bytes=>{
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
