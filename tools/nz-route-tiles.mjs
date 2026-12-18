import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {roadTile,indexRoads} from '../server/nz-nav-codec.mjs';

// Use the runtime decoder for both versions of the source road pack.
const source=readFileSync(new URL('../src/js/world/road-network/061-japan.js',import.meta.url),'utf8');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();

// The ZCode server can reproduce v1 tiles from the region and their row
// numbers. Keep static files for JSON, v2 or noncanonical name tables.
function compactIndex(data,names){
  if(data.toString('ascii',0,4)!=='RCPK'||data[4]!==1)return;
  const raw=Buffer.from(JSON.stringify(names));
  const namesStart=data.subarray(0,12+data.readUInt32LE(8)).indexOf(raw,12);
  if(namesStart<0)return;
  return {namesStart,namesEnd:namesStart+raw.length,tiles:[]};
}

export function routeTiles(bytes,emit,saveIndex){
  const data=gunzipSync(bytes);
  const {roads,names}=decode(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
  const index=saveIndex&&compactIndex(data,names);
  const restore=index&&indexRoads(data,index);
  if(index)roads.forEach((row,i)=>row.push(i));
  const tiles=[];
  function split(rows){
    // Split by street density. Index the entire footprint of every way,
    // including any vertices beyond the partition boundary.
    const b=[Infinity,Infinity,-Infinity,-Infinity];
    let points=0;
    for(const row of rows){
      const p=row[7];
      points+=p.length/4;
      for(let k=0;k<p.length;k+=4){
        b[0]=Math.min(b[0],p[k]);b[1]=Math.min(b[1],p[k+1]);
        b[2]=Math.max(b[2],p[k]);b[3]=Math.max(b[3],p[k+1]);
      }
    }
    if(points>42000&&rows.length>1){
      const axis=b[2]-b[0]>b[3]-b[1]?0:1;
      rows.sort((a,b)=>a[7][axis]-b[7][axis]);
      const mid=rows.length>>1;
      split(rows.slice(0,mid));split(rows.slice(mid));
      return;
    }
    const gz=roadTile(names,rows);
    if(index){
      const order=rows.map(row=>row[8]);
      if(!gz.equals(restore(order)))throw Error('Navigation tile differs from source at '+tiles.length);
      index.tiles.push(order);
    }
    tiles.push({b,url:emit(tiles.length,gz,!!index)});
  }
  if(roads.length)split(roads);
  if(index)saveIndex(index);
  return tiles;
}
