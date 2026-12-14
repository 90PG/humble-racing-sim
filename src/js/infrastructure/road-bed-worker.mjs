import {nzRoadBed} from '../world/terrain/nz-road-bed.mjs';

self.onmessage=({data:{tile,edges,faces}})=>{
  try{
    // The live DEM sampler is a closure. Replay on the main thread only
    // for steep banks that actually require it.
    const missing={};
    tile.terrain=()=>{throw missing};
    const bed=nzRoadBed(tile);
    for(let i=0;i<edges.length;i+=6)bed.edge(...edges.subarray(i,i+6));
    for(let i=0;i<faces.length;i+=9)bed.face(...faces.subarray(i,i+9));
    try{
      self.postMessage({bed:bed.finish(),h:tile.h},[tile.h.buffer]);
    }catch(e){
      if(e!==missing)throw e;
      self.postMessage({local:true});
    }
  }catch(e){self.postMessage({error:e.message})}
};
