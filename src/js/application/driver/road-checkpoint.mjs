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

export async function compressCheckpoint(data,raw){
  if(raw.length<4096||typeof CompressionStream!=='function')return data;
  try{
    const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    if(bytes.length*4/3+96>=raw.length)return data;
    let text='';
    for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {v:2,tick:data.tick,bytes:raw.length,zip:btoa(text)};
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
    return data?.v===1&&data.tick===packet.tick?data:null;
  }catch{return null}
}
