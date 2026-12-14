import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';

// Use the runtime decoder for both versions of the source road pack.
const source=readFileSync(new URL('../src/js/world/road-network/061-japan.js',import.meta.url),'utf8');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();

// A road-only RCPK v1, using the same delta stream as tools/pack_codec.py.
// Inputs already came through the decoder, so coordinates are whole metres.
function roadPack(names,rows){
  const meta=Buffer.from(JSON.stringify({names}));
  const header=Buffer.alloc(12);
  header.write('RCPK');header[4]=1;header.writeUInt32LE(meta.length,8);
  const bytes=[0,0,0,0]; // elevation count
  const zig=v=>v<0?-2*v-1:2*v;
  function write(v){
    while(v>127){bytes.push(128+(v%128));v=Math.floor(v/128)}
    bytes.push(v);
  }
  let way=0,x=0,z=0,y=0,key=0;
  write(rows.length);
  for(const [id,name,width,structure,rank,oneway,lanes,p] of rows){
    write(zig(id-way));way=id;
    write(Math.round(width*10));
    bytes.push((structure+1)|(oneway<<2)|(rank<<3),lanes);
    write(name);write(p.length/4);
    for(let k=0;k<p.length;k+=4){
      const h=Math.round(p[k+2]*10);
      write(zig(p[k]-x));write(zig(p[k+1]-z));write(zig(h-y));
      x=p[k];z=p[k+1];y=h;
      if(p[k+3]){write(1+zig(p[k+3]-key));key=p[k+3]}
      else write(0);
    }
  }
  write(0); // building count
  return gzipSync(Buffer.concat([header,meta,Buffer.from(bytes)]));
}

export function routeTiles(bytes,emit){
  const data=gunzipSync(bytes);
  const {roads,names}=decode(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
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
    const local=new Map();
    for(const row of rows){
      const name=names[row[1]];
      if(!local.has(name))local.set(name,local.size);
      row[1]=local.get(name);
    }
    const gz=roadPack([...local.keys()],rows);
    tiles.push({b,url:emit(tiles.length,gz)});
  }
  if(roads.length)split(roads);
  return tiles;
}
