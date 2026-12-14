import {readDemBlock} from '../world/terrain/nz-dem-source.mjs';

self.onmessage=async ({data:{id,block,source}})=>{
  try{
    const {data}=await readDemBlock(block,source);
    self.postMessage({id,buffer:data.buffer},[data.buffer]);
  }catch(error){
    self.postMessage({id,error:error.message});
  }
};
