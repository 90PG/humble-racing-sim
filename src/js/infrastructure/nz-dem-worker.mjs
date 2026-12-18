import {nativeBlockReader} from '../world/terrain/nz-native-source.mjs';
import {readDemBlock} from '../world/terrain/nz-dem-source.mjs';
import {demRaster} from '../world/terrain/nz-dem-window.mjs';
const native=nativeBlockReader();

self.onmessage=async ({data:{id,block,source}})=>{
  try{
    if(block.raster){
      const {u,v,blocks,half,fade}=block;
      const raster=demRaster(u,v,blocks,half,fade);
      self.postMessage({id,buffer:raster},[raster.pixels.buffer,raster.distance.buffer]);
      return;
    }
    const data=block.native?await native(block):(await readDemBlock(block,source)).data;
    self.postMessage({id,buffer:data.buffer},[data.buffer]);
  }catch(error){
    self.postMessage({id,error:error.message});
  }
};
