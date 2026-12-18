import {nzRoadBed} from '../world/terrain/nz-road-bed.mjs';
import {waterMask} from '../world/terrain/water-surface.mjs';
import {geometry} from '../world/nz-buildings.mjs';

self.onmessage=({data:{tile,edges,faces,buildings,sampled,water}})=>{
  try{
    if(water){
      self.postMessage({mask:waterMask(water.tile,water.faces,water.lines,water.roads)});
      return;
    }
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
    // Discover the exact DEM coordinates used by steep banks. Never
    // publish the provisional bed until all its elevations are known.
    const missing=new Map();
    tile.terrain=(x,z)=>{
      const key=x+','+z;
      if(sampled?.has(key))return sampled.get(key);
      missing.set(key,[x,z]);
      return NaN;
    };
    const bed=nzRoadBed(tile);
    for(let i=0;i<edges.length;i+=6)bed.edge(...edges.subarray(i,i+6));
    for(let i=0;i<faces.length;i+=9)bed.face(...faces.subarray(i,i+9));
    const result=bed.finish(()=>missing.size>0);
    if(missing.size)self.postMessage({missing});
    else self.postMessage({bed:result,h:tile.h},[tile.h.buffer]);
  }catch(e){self.postMessage({error:e.message})}
};
