// Only the active standby receives checkpoints. Keep enough headroom for
// the room/round envelope of the relay's 160 KiB control-frame budget.
const limit=160*1024-512;

// The input is a disposable copy, ordered with real contacts and buses first.
// Never shorten the running world's car or event arrays.
export function boundedCheckpoint(data){
  const encoder=new TextEncoder();
  let bytes=encoder.encode(JSON.stringify(data));
  const cars=data.traffic?.cars;
  while(bytes.length>limit&&cars?.length){
    const keep=Math.min(.94,limit/bytes.length);
    cars.length=Math.floor(cars.length*keep);
    bytes=encoder.encode(JSON.stringify(data));
  }
  return bytes.length<=limit?bytes:null;
}

// packTrafficCar caches each immutable journey's packed path. Share only
// identical paths from the exact full checkpoint the standby acknowledged.
// The host retains the full state, never a chain of references.
function referencePaths(data,base){
  const previous=base?.traffic?.cars,cars=data.traffic?.cars;
  if(!previous?.length||!cars?.length||!Number.isSafeInteger(base.seq)||base.seq<=0||
    !Number.isSafeInteger(data.seq)||data.seq<=base.seq)return data;
  const paths=new Map(previous.map((car,i)=>[car.path,i]));
  let shared=false;
  const rows=cars.map(car=>{
    const i=paths.get(car.path);
    if(i===undefined||!Array.isArray(car.path)||previous[i].residentId!==car.residentId||
        previous[i].sourceTrip!==car.sourceTrip)return car;
    shared=true;
    return {...car,path:i};
  });
  return shared?{...data,base:base.seq,traffic:{...data.traffic,cars:rows}}:data;
}

export function restoreCheckpointPaths(data,previous){
  if(!Object.hasOwn(data,'base'))return data;
  const old=previous?.traffic?.cars,cars=data.traffic?.cars;
  if(!Number.isSafeInteger(data.base)||data.base<=0||data.base!==previous?.seq||
      !Number.isSafeInteger(data.seq)||data.seq<=data.base||!Array.isArray(old)||old.length>192||
      !Array.isArray(cars)||cars.length>192)return null;
  const used=new Set();
  for(const car of cars){
    if(Array.isArray(car?.path))continue;
    const i=car?.path;
    if(!Number.isInteger(i)||i<0||i>=old.length||used.has(i))return null;
    const source=old[i];
    if(!Array.isArray(source?.path)||source.residentId!==car.residentId||source.sourceTrip!==car.sourceTrip)return null;
    used.add(i);
    car.path=source.path;
  }
  // Even one valid reference must not let a run of packets grow the
  // reconstructed state beyond the original control-frame budget.
  try{return new TextEncoder().encode(JSON.stringify(data)).length<=160*1024?data:null}
  catch{return null}
}

export async function compressCheckpoint(data,raw,base){
  const shared=referencePaths(data,base);
  if(shared!==data){
    const compact=new TextEncoder().encode(JSON.stringify(shared));
    if(compact.length<raw.length){data=shared;raw=compact}
  }
  if(raw.length<4096||typeof CompressionStream!=='function')return data;
  try{
    const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    if(bytes.length*4/3+96>=raw.length)return data;
    let text='';
    for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {v:2,tick:data.tick,seq:data.seq,bytes:raw.length,zip:btoa(text)};
  }catch{return data}
}

export async function decompressCheckpoint(packet){
  if(packet?.v!==2||!Number.isSafeInteger(packet.bytes)||packet.bytes<=0||packet.bytes>limit||
    typeof packet.zip!=='string'||packet.zip.length>limit)return null;
  try{
    const packed=Uint8Array.from(atob(packet.zip),c=>c.charCodeAt(0));
    const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const reader=stream.getReader();
    const decoded=new Uint8Array(packet.bytes);
    let offset=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if(value.length>decoded.length-offset){await reader.cancel();return null}
      decoded.set(value,offset);
      offset+=value.length;
    }
    if(offset!==decoded.length)return null;
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
    return data?.v===1&&data.tick===packet.tick&&data.seq===packet.seq?data:null;
  }catch{return null}
}
