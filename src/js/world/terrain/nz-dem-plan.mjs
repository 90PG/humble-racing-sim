import {BLOCK,COLS,ROWS,blockAt,demSheet,demBlocks,gridPoint,regionalBlocks} from './nz-dem-grid.mjs';

// Allow for the optional contour fallback and regional overlays in the budget.
export function demPlan(index,center,radius){
  const rows=[];
  function add(block){
    const source=index[block.sheet],ranges=source?.tiles[block.index];
    if(!ranges)return;
    let bytes=0;
    for(const range of ranges)bytes+=range?.[1]||0;
    for(const patch of regionalBlocks(block.index,source)){
      for(const range of patch.ranges)bytes+=range?.[1]||0;
    }
    rows.push({block,source,bytes});
  }
  if(center){
    for(const block of demBlocks(...gridPoint(...center),radius))add(block);
  }else{
    for(let y=-26;y<=20;y++)for(let x=-30;x<=20;x++){
      const sheet=demSheet(x,y);
      for(const i of Object.keys(index[sheet]?.tiles||{})){
        add(blockAt(x*COLS+i%6*BLOCK,y*ROWS+Math.floor(i/6)*BLOCK));
      }
    }
  }
  return rows;
}
