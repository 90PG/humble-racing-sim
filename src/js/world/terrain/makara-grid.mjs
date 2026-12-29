import {gridBytes,decodeHeightGrid} from './height-grid.mjs';

// The source survey and single-file builds use byte runs and row deltas.
function unpackGrid(text,rle){
  const bytes=gridBytes(text);
  if(!rle)return bytes;
  let length=0;
  for(let i=0;i<bytes.length;i++){
    if(bytes[i]===255){
      if(!bytes[i+1]||i+2>=bytes.length)throw Error('Invalid Mākara run');
      length+=bytes[i+1];i+=2;
    }else length++;
  }
  const out=new Uint8Array(length);
  for(let i=0,k=0;i<bytes.length;i++){
    if(bytes[i]!==255){out[k++]=bytes[i];continue}
    const count=bytes[++i];
    out.fill(bytes[++i],k,k+count);
    k+=count;
  }
  return out;
}

// Derive shared edges from the original sparse mask. No neighbour table
// needs to be shipped. Offsets still refer to complete cells including edges.
export function makaraGrid(data){
  const {w,h,block,sparse}=data,cols=(w-1)/block+1,rows=(h-1)/block+1;
  const weights=typeof data.weight==='string'?gridBytes(data.weight):
    decodeHeightGrid(data.weight,cols,rows,{byte:true});
  if(!Number.isInteger(cols)||!Number.isInteger(rows)||weights.length!==cols*rows)
    throw Error('Mākara mask dimensions');
  const offsets=sparse?new Uint32Array(weights.length):null;
  const links=[],previous=new Uint32Array(cols);
  if(sparse)for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const k=j*cols+i;
    if(!(weights[k]||weights[k+1]||weights[k+cols]||weights[k+cols+1])){
      previous[i]=0;continue;
    }
    offsets[k]=links.length;
    const top=previous[i]?links.length+1-previous[i]:0;
    links.push(2*top+(i&&previous[i-1]?1:0));
    previous[i]=links.length;
  }
  function heights(decode=decodeHeightGrid){
    const width=sparse?block+1:w,height=sparse?links.length*width:h;
    if(typeof data.data!=='string')return decode(data.data,width,width,{links,overlap:1});
    const grid=new Int16Array(width*height),bytes=unpackGrid(data.data,data.rle);
    let k=0;
    for(let j=0;j<height;j++){
      let y=0;
      for(let i=0;i<width;i++){
        const code=bytes[k++];
        y=code===255?bytes[k++]|bytes[k++]<<8:y+code-127;
        grid[j*width+i]=y;
      }
    }
    if(k!==bytes.length)throw Error('Mākara terrain length');
    return grid;
  }
  function cover(decode=decodeHeightGrid){
    if(typeof data.cover==='string')return unpackGrid(data.cover,data.rle);
    const side=block/2+1;
    return decode(data.cover,side,side,{links,overlap:1,byte:true});
  }
  return {cols,rows,offsets,weights,links,heights,cover};
}
