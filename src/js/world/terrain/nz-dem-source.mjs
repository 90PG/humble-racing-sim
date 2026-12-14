// Toitu Te Whenua LINZ, NZ DEM 1 m (8 m overview) and NZ Contour DEM 8 m.
// CC BY 4.0. Use the same decoder in the offline builder and browser worker.
import Lerc from 'lerc';
import {BLOCK,MISSING,demUrl,regionalBlocks} from './nz-dem-grid.mjs';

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
// Each regional 1:10k sheet is 600 by 900 cells at 8 m. Its four
// LERC tiles have their own origin and padded east and south margins.
export async function overlayRegions(block,source,data,load,coverage){
  const u=block.index%6*BLOCK,v=Math.floor(block.index/6)*BLOCK;
  for(const p of regionalBlocks(block.index,source)){
    const url='https://nz-elevation.s3-ap-southeast-2.amazonaws.com/'+p.key;
    for(const [k,range] of p.ranges.entries()){
      if(!range)continue;
      const x=p.x+k%2*BLOCK,y=p.y+Math.floor(k/2)*BLOCK;
      const left=Math.max(x,u),top=Math.max(y,v);
      const right=Math.min(x+BLOCK,u+block.width,p.x+600);
      const bottom=Math.min(y+BLOCK,v+block.height,p.y+900);
      if(left>=right||top>=bottom)continue;
      const values=await load(url,range,p.etag);
      for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
        const h=values[(j-y)*BLOCK+i-x];
        if(h===MISSING)continue;
        const position=(j-v)*BLOCK+i-u;
        data[position]=h;
        if(coverage)coverage[position]=3+source.updates.indexOf(p);
      }
    }
  }
}
export async function readDemBlock(block,source,read=fetchRange,coverage=null){
  const {sheet,index,width,height}=block;
  const ranges=source.tiles[index];
  const get=async c=>decodePixels(await read(demUrl(sheet,c),ranges[c],source.etags[c]));
  const data=ranges[0]?await get(0):new Int16Array(BLOCK*BLOCK).fill(MISSING);
  if(source.updates)await overlayRegions(block,source,data,async(...args)=>decodePixels(await read(...args)),coverage);
  let lidar=0,fallback=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const k=y*BLOCK+x;
    if(data[k]!==MISSING){
      lidar++;
      if(coverage&&!coverage[k])coverage[k]=1;
    }
  }
  if(lidar<width*height&&ranges[1]){
    const contour=await get(1);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const k=y*BLOCK+x;
      if(data[k]===MISSING&&contour[k]!==MISSING){
        data[k]=contour[k];fallback++;
        if(coverage)coverage[k]=2;
      }
    }
  }
  return {data,lidar,fallback};
}
