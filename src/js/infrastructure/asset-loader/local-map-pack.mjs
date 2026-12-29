import {sha256} from '@noble/hashes/sha2.js';
import {boundedInflate,mapDirectory,mapFiles,mapZip} from './map-pack-files.mjs';

const tileBytes=512*512*2,limit=26*1024*1024;
const terrainName=key=>'dem8/'+key+'.gz';

export async function mapHash(bytes){
  // A plain HTTP LAN origin has no SubtleCrypto. Still enforce the full hash.
  const digest=globalThis.crypto?.subtle?
    new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)):sha256(new Uint8Array(bytes));
  return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
}
async function verify(blob,sha,maximum){
  if(!(blob instanceof Blob)||!blob.size||blob.size>maximum)throw Error('size');
  const bytes=await blob.arrayBuffer();
  if(await mapHash(bytes)!==sha)throw Error('mismatch');
  // Pin exactly the verified bytes, even when the original File is replaced.
  return new Blob([bytes]);
}

export async function readCatalog(config,source,cache,fetcher=fetch){
  const {url,sha}=config;
  const local=source.get('local-map-index-'+sha+'.gz')||source.get('local-map-index.gz');
  let bytes;
  if(local)try{bytes=await verify(await local.read(),sha,4*1024*1024)}catch{}
  if(!bytes&&cache)try{
    const cached=await cache.get(url);
    if(cached)bytes=await verify(cached,sha,4*1024*1024);
  }catch{}
  if(!bytes){
    const res=await fetcher(url,{signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw Error('catalog');
    bytes=await verify(await res.blob(),sha,4*1024*1024);
    try{Promise.resolve(cache?.put(url,bytes)).catch(()=>{})}catch{}
  }
  const {version,files}=JSON.parse(await (await boundedInflate(bytes,'gzip',12*1024*1024)).text());
  if(version!==1||!files||Array.isArray(files)||typeof files!=='object')throw Error('catalog');
  return files;
}

// This database stores ONE browser-granted read handle, not file contents.
// Never open it on an origin that cannot restore file permissions.
export async function savedMapHandle(mode,handle){
  const db=await new Promise((resolve,reject)=>{
    const open=indexedDB.open('racing-map-link',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('links');
    open.onsuccess=()=>resolve(open.result);
    open.onblocked=open.onerror=()=>reject(Error('storage'));
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('links',mode==='get'?'readonly':'readwrite');
      const store=tx.objectStore('links');
      const req=mode==='get'?store.get('active'):handle?store.put(handle,'active'):store.delete('active');
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close()}
}

async function openSource(input,active){
  if(input.kind==='directory')return mapDirectory(input,active);
  if(input.kind==='file')return mapZip(await input.getFile());
  if(input instanceof Blob)return mapZip(input);
  return mapFiles(input);
}

export function createMapPack(loadCatalog,changed=()=>{}){
  let current=null,version=0;
  const isTile=name=>name.startsWith('dem8/');
  function status(){
    if(!current)return null;
    return {tiles:current.tiles,maps:current.entries.size-current.tiles,skipped:current.skipped};
  }
  function discard(pack,name){
    if(!pack.entries.delete(name))return;
    if(isTile(name))pack.tiles--;
    pack.skipped++;
    if(pack===current)changed(status());
  }
  async function readEntry(pack,name){
    const entry=pack.entries.get(name);
    if(!entry)return null;
    const [length,sha]=pack.catalog[name];
    try{
      const file=await entry.read();
      if(length&&file.size!==length)throw Error('size');
      return await verify(file,sha,isTile(name)?tileBytes+65536:limit);
    }catch{
      discard(pack,name);return null;
    }
  }
  async function attach(input){
    const token=++version,files=await openSource(input,()=>token===version);
    if(token!==version)return null;
    if(!files.size)throw Error('empty');
    let catalog;
    try{catalog=await loadCatalog(files)}catch{throw Error('catalog')}
    if(token!==version)return null;
    const pack={entries:new Map(),catalog,tiles:0,skipped:0};
    for(const [name,[length,sha]] of Object.entries(catalog)){
      // A single folder can hold a different map revision for another site.
      const entry=files.get('map-alternative-'+sha+'.gz')||files.get(name);
      if(!entry)continue;
      if(!Number.isSafeInteger(length)||length<0||length>limit||!/^[a-f0-9]{64}$/.test(sha)||
          (length&&entry.size!=null&&length!==entry.size)){pack.skipped++;continue}
      pack.entries.set(name,entry);
      if(isTile(name))pack.tiles++;
    }
    // A bad replacement must not evict a working pack. Verify a sample up
    // front. Subsequent lookups validate their own bytes before every use.
    let valid=false;
    // Prefer small samples. Never scan gigabytes of stale data on open.
    const samples=[...pack.entries.keys()].sort((a,b)=>catalog[a][0]-catalog[b][0]);
    for(const name of samples.slice(0,16)){
      if(token!==version)return null;
      if(await readEntry(pack,name)){valid=true;break}
    }
    if(!valid)throw Error(pack.skipped?'mismatch':'empty');
    if(token!==version)return null;
    current=pack;
    changed(status());
    return status();
  }
  async function read(url){
    const pack=current;
    if(!pack)return null;
    const names=[];
    for(const item of Array.isArray(url)?url:[url]){
      if(typeof item!=='string'||!item.startsWith('data/'))return null;
      const name=item.slice(5).split('?')[0];
      if(!pack.entries.has(name))return null;
      names.push(name);
    }
    const pieces=[];
    for(const name of names){
      const piece=await readEntry(pack,name);
      if(!piece||pack!==current)return null;
      pieces.push(piece);
    }
    return Array.isArray(url)?pieces:pieces[0];
  }
  async function tile(key){
    const pack=current,name=terrainName(key);
    if(!pack?.entries.has(name))return null;
    const gzip=await readEntry(pack,name);
    if(!gzip||pack!==current)return null;
    try{
      const raw=await boundedInflate(gzip,'gzip',tileBytes);
      if(raw.size!==tileBytes)throw Error('size');
      const bytes=await raw.arrayBuffer();
      return pack===current?new Int16Array(bytes):null;
    }catch{discard(pack,name);return null}
  }
  return {
    attach,read,tile,status,
    has:key=>current?.entries.has(terrainName(key))||false,
    cancel(){version++},
    detach(){version++;current=null;changed(null)}
  };
}
