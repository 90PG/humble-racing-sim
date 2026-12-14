import {nzRoadBed} from '../world/terrain/nz-road-bed.mjs';
import {geometry} from '../world/nz-buildings.mjs';

self.onmessage=({data:{tile,edges,faces,buildings}})=>{
  try{
    if(buildings){
      for(const b of buildings.rows)b.points=b.points.map(p=>new self.THREE.Vector2(p.x,p.y));
      const g=geometry(self.THREE,buildings),attributes={},index=g.index.array;
      const transfer=[index.buffer];
      for(const [name,{array,itemSize,normalized}] of Object.entries(g.attributes)){
        attributes[name]={array,itemSize,normalized};
        transfer.push(array.buffer);
      }
      self.postMessage({attributes,index},transfer);
      return;
    }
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
