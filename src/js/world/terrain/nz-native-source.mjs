import {BLOCK,MISSING} from './nz-dem-grid.mjs';
import {decodePixels,fetchRange} from './nz-dem-source.mjs';

// Pinned NZ national and regional COGs are classic little-endian TIFF.
// Only read the first IFD (full resolution). Never interpret an overview
// or a changed layout as a list of native LERC byte ranges.
export function nativeDirectory(buffer,regional){
  const view=new DataView(buffer),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  if(u32(0)!==0x002a4949)throw Error('Unexpected LINZ TIFF format');
  const start=u32(4),tags=new Map();
  for(let i=0;i<u16(start);i++){
    const k=start+2+12*i;
    tags.set(u16(k),k);
  }
  const value=tag=>{
    const k=tags.get(tag);
    if(!k||u32(k+4)!==1)return;
    return u16(k+2)===3?u16(k+8):u32(k+8);
  };
  const width=regional?4800:24000,height=regional?7200:36000;
  if(value(256)!==width||value(257)!==height||value(259)!==34887||
     value(322)!==BLOCK||value(323)!==BLOCK)throw Error('Unexpected LINZ native raster');
  const n=Math.ceil(width/BLOCK)*Math.ceil(height/BLOCK);
  const array=tag=>{
    const k=tags.get(tag);
    if(!k||u16(k+2)!==4||u32(k+4)!==n)throw Error('Invalid LINZ tile directory');
    const at=u32(k+8);
    return Uint32Array.from({length:n},(_,i)=>u32(at+i*4));
  };
  return {offsets:array(324),lengths:array(325)};
}

export function nativeBlockReader(read=fetchRange){
  const headers=new Map();
  return async function({url,etag,tile,overlay}){
    if(!headers.has(etag)){
      const header=read(url,[0,overlay?16384:65536],etag)
        .then(bytes=>nativeDirectory(bytes,overlay))
        .catch(error=>{headers.delete(etag);throw error});
      headers.set(etag,header);
      if(headers.size>12)headers.delete(headers.keys().next().value);
    }
    const {offsets,lengths}=await headers.get(etag);
    if(!(tile>=0&&tile<lengths.length))throw Error('Invalid LINZ tile');
    if(!lengths[tile])return new Int16Array(BLOCK*BLOCK).fill(MISSING);
    return decodePixels(await read(url,[offsets[tile],lengths[tile]],etag));
  };
}
