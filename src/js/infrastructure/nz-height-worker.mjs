import {decodeHeightGrid} from '../world/terrain/height-grid.mjs';

self.onmessage=({data:{grid,w,h,options}})=>{
  try{
    const values=decodeHeightGrid(grid,w,h,options);
    self.postMessage({values},[values.buffer]);
  }catch(error){self.postMessage({error:error.message})}
};
