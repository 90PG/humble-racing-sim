// Called only on explicit confirmation with a linked pack. All reads are
// local. Keep browser-only tiles (including native 1 m), saves and settings.
function sameBytes(a,b){
  if(a.byteLength!==b.byteLength)return false;
  const left=new Uint8Array(a),right=new Uint8Array(b);
  for(let i=0;i<left.length;i++)if(left[i]!==right[i])return false;
  return true;
}
function candidate(key,pack){
  if(typeof key!=='string')return null;
  const tile=/^nz-dem8-v\d+\/([A-Z]{2}\d{2}-\d{1,2})\//.exec(key);
  if(tile)return pack.has(tile[1])?{tile:tile[1]}:null;
  let paths;
  try{paths=key.startsWith('[')?JSON.parse(key):[key]}catch{return null}
  if(!Array.isArray(paths)||!paths.length||!paths.every(p=>typeof p==='string'&&
      /^data\/[\w./-]+\.gz(?:\.part\d+)?\?[vr]=[\w-]+$/.test(p)))return null;
  return {paths};
}

async function matchingSize(row,cached,pack){
  if(row.tile){
    if(!(cached instanceof ArrayBuffer)||cached.byteLength!==524288)return 0;
    const terrain=await pack.tile(row.tile);
    return terrain&&sameBytes(cached,terrain.buffer)?cached.byteLength:0;
  }
  const pieces=Array.isArray(cached)?cached:[cached];
  if(row.paths.length!==pieces.length||!pieces.every(b=>b instanceof Blob))return 0;
  const local=await pack.read(row.paths);
  if(!local)return 0;
  let size=0;
  for(let i=0;i<local.length;i++){
    if(local[i].size!==pieces[i].size||
        !sameBytes(await local[i].arrayBuffer(),await pieces[i].arrayBuffer()))return 0;
    size+=local[i].size;
  }
  return size;
}

export async function cleanMapDuplicates(cache,pack,active,progress){
  let keys;
  await cache.edit(store=>{
    const request=store.getAllKeys();
    request.onsuccess=()=>{keys=request.result};
  });
  const rows=[];
  for(const key of keys){
    const row=candidate(key,pack);
    if(row)rows.push({key,...row});
  }
  let removed=0,bytes=0,done=0;
  for(const row of rows){
    if(!active())break;
    if(done%10===0)progress(done,rows.length);
    // Cache keys are versioned. Delete only the exact key we compared.
    const size=await matchingSize(row,await cache.get(row.key),pack);
    if(!active())break;
    if(size){
      await cache.edit(store=>store.delete(row.key));
      removed++;bytes+=size;
    }
    done++;
  }
  return {removed,bytes};
}
