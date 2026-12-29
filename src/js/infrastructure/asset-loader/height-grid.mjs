import {WorkerPool} from '../worker-pool.mjs';
import {decodeHeightGrid} from '../../world/terrain/height-grid.mjs';

// Large city and trail surveys share two workers. The caller still gets
// the identical checked grid when workers are unavailable or blocked.
let pool;
export async function loadHeightGrid(grid,w,h,options){
  if(globalThis.NZ_HEIGHT_WORKER&&typeof Worker!=='undefined'){
    pool??=new WorkerPool(globalThis.NZ_HEIGHT_WORKER,2,10000);
    try{return (await pool.run({grid,w,h,options})).values}
    catch(error){console.warn('Terrain worker fallback',error)}
  }
  return decodeHeightGrid(grid,w,h,options);
}
