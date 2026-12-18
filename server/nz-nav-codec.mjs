// Shared by the static builder and the ZCode navigation worker.
import {gzipSync} from 'node:zlib';

// A road-only RCPK v1, using the same delta stream as tools/pack_codec.py.
// Inputs already came through the decoder, so coordinates are whole metres.
export function roadTile(names,rows){
  const local=new Map();
  for(const row of rows){
    const name=names[row[1]];
    if(!local.has(name))local.set(name,local.size);
  }
  const meta=Buffer.from(JSON.stringify({names:[...local.keys()]}));
  const header=Buffer.alloc(12);
  header.write('RCPK');header[4]=1;header.writeUInt32LE(meta.length,8);
  // A typical 42k-point tile fits in this buffer. A single unsplit long
  // way may be larger, so grow as needed without an array of boxed bytes.
  let bytes=Buffer.alloc(256*1024),offset=4; // zero elevation count
  function byte(v){
    if(offset===bytes.length){
      const grown=Buffer.alloc(bytes.length*2);
      bytes.copy(grown);
      bytes=grown;
    }
    bytes[offset++]=v;
  }
  const zig=v=>v<0?-2*v-1:2*v;
  function write(v){
    while(v>127){byte(128+(v%128));v=Math.floor(v/128)}
    byte(v);
  }
  let way=0,x=0,z=0,y=0,key=0;
  write(rows.length);
  for(const [id,name,width,structure,rank,oneway,lanes,p] of rows){
    write(zig(id-way));way=id;
    write(Math.round(width*10));
    byte((structure+1)|(oneway<<2)|(rank<<3));byte(lanes);
    write(local.get(names[name]));write(p.length/4);
    for(let k=0;k<p.length;k+=4){
      const h=Math.round(p[k+2]*10);
      write(zig(p[k]-x));write(zig(p[k+1]-z));write(zig(h-y));
      x=p[k];z=p[k+1];y=h;
      if(p[k+3]){write(1+zig(p[k+3]-key));key=p[k+3]}
      else write(0);
    }
  }
  write(0); // building count
  return gzipSync(Buffer.concat([header,meta,bytes.subarray(0,offset)]));
}

// RCPK v1 stores each road relative to the preceding one. Keep only the
// byte offset and five delta bases at each row boundary. A preview then
// allocates points for the selected roads, in the original tile order.
export function indexRoads(data,{namesStart,namesEnd}){
  if(data.toString('ascii',0,4)!=='RCPK'||data[4]!==1)throw Error('Expected RCPK v1');
  const end=12+data.readUInt32LE(8);
  const names=JSON.parse(data.toString('utf8',namesStart,namesEnd));
  let p=end+4+2*data.readUInt32LE(end);
  // IDs can exceed 32 bits.
  function uv(){
    let v=0,m=1,b;
    do{b=data[p++];v+=(b&127)*m;m*=128}while(b&128);
    return v;
  }
  const signed=v=>v&1?-(v+1)/2:v/2;
  const n=uv(),index=new Float64Array(n*6);
  let way=0,x=0,z=0,y=0,key=0;
  function read(keep){
    way+=signed(uv());
    const width=uv(),flags=data[p++],lanes=data[p++],name=uv(),count=uv();
    const points=keep?new Array(4*count):null;
    for(let j=0;j<count;j++){
      x+=signed(uv());z+=signed(uv());y+=signed(uv());
      const delta=uv();
      if(delta)key+=signed(delta-1);
      if(keep){
        points[4*j]=x;points[4*j+1]=z;points[4*j+2]=y/10;points[4*j+3]=delta?key:0;
      }
    }
    if(keep)return [way,name,width/10,(flags&3)-1,(flags>>3)&15,(flags>>2)&1,lanes,points];
  }
  for(let a=0;a<index.length;a+=6){
    index[a]=p;index[a+1]=way;index[a+2]=x;index[a+3]=z;index[a+4]=y;index[a+5]=key;
    read(false);
  }
  return order=>roadTile(names,order.map(i=>{
    const a=i*6;
    p=index[a];way=index[a+1];x=index[a+2];z=index[a+3];y=index[a+4];key=index[a+5];
    return read(true);
  }));
}
