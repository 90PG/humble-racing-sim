// Toitu Te Whenua LINZ, NZ DEM 1 m (8 m overview) and NZ Contour DEM 8 m.
// CC BY 4.0. Use the same decoder in the offline builder and browser worker.
import Lerc from 'lerc';
import {BLOCK,MISSING,demUrl} from './nz-dem-grid.mjs';

export function decodePixels(buffer){
  const d=Lerc.decode(buffer);
  if(d.width!==BLOCK||d.height!==BLOCK||d.pixels.length!==1||d.dimCount!==1)
    throw Error('Unexpected elevation block');
  const data=new Int16Array(BLOCK*BLOCK),p=d.pixels[0];
  for(let i=0;i<data.length;i++){
    data[i]=(!d.mask||d.mask[i])&&p[i]>=-200&&p[i]<=4000?Math.round((p[i]-1000)*10):MISSING;
  }
  return data;
}
export async function fetchRange(url,range,etag){
  const [start,size]=range;
  const res=await fetch(url,{headers:{Range:'bytes='+start+'-'+(start+size-1)},signal:AbortSignal.timeout(18000)});
  // CORS exposes the ETag but not necessarily Content-Range.
  const actual=res.headers.get('content-range');
  if(res.status!==206||res.headers.get('etag')!==etag||
    actual&&!actual.startsWith('bytes '+start+'-'+(start+size-1)+'/')){
    await res.body?.cancel();
    throw Error('Unexpected elevation source or range '+res.status);
  }
  const buf=await res.arrayBuffer();
  if(buf.byteLength!==size)throw Error('Short elevation block');
  return buf;
}
export async function readDemBlock(block,source,read=fetchRange){
  const {sheet,index,width,height}=block;
  const ranges=source.tiles[index];
  const get=async c=>decodePixels(await read(demUrl(sheet,c),ranges[c],source.etags[c]));
  const data=ranges[0]?await get(0):new Int16Array(BLOCK*BLOCK).fill(MISSING);
  let lidar=0,fallback=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[y*BLOCK+x]!==MISSING)lidar++;
  if(lidar<width*height&&ranges[1]){
    const contour=await get(1);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const k=y*BLOCK+x;
      if(data[k]===MISSING&&contour[k]!==MISSING){data[k]=contour[k];fallback++}
    }
  }
  return {data,lidar,fallback};
}
