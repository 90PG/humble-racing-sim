import {BLOCK,COLS,ROWS,blockAt,demSheet,demBlocks,gridPoint,regionalBlocks} from './nz-dem-grid.mjs';

// Allow for the optional contour fallback and regional overlays in the budget.
// center+radius = 起点周边圆盘；rect = [u0,v0,u1,v1] 网格像素矩形（地区覆盖），两者都不给 = 全国。
export function demPlan(index,center,radius,rect){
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
  }else if(rect){
    for(let y=Math.floor(rect[1]);y<rect[3];){
      let bottom;
      for(let x=Math.floor(rect[0]);x<rect[2];){
        const b=blockAt(x,y);
        bottom=b.v+b.height;
        x=b.u+b.width;
        if(b.u<rect[2]&&rect[0]<b.u+b.width&&b.v<rect[3]&&rect[1]<b.v+b.height)add(b);
      }
      y=bottom;
    }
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
