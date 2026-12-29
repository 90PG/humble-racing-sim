// Web outputs only. Keep the original DEMs, surveys and offline game intact.
import {makaraGrid} from '../src/js/world/terrain/makara-grid.mjs';
import {SCALE,LOW,CONTEXTS,scanGrid,decodeHeightGrid} from '../src/js/world/terrain/height-grid.mjs';

// Reserve one slot per observed symbol and distribute the rest according to
// the cumulative counts. Integer boundaries always partition SCALE exactly.
function model(counts){
  const freq=new Uint16Array(counts.length),starts=new Uint16Array(counts.length);
  for(let base=0;base<counts.length;base+=256){
    const row=counts.subarray(base,base+256);
    const total=row.reduce((a,b)=>a+b,0);
    if(!total){freq[base]=SCALE;continue}
    const extra=SCALE-row.filter(Boolean).length;
    let cumulative=0,start=0,seen=0;
    for(let k=base;k<base+256;k++){
      if(!counts[k])continue;
      cumulative+=counts[k];
      const end=++seen+Math.floor(cumulative*extra/total);
      starts[k]=start;freq[k]=end-start;start=end;
    }
  }
  return {starts,freq};
}

export function encodeHeightGrid(values,w,h,{links,overlap}={}){
  const counts=new Uint32Array(CONTEXTS*256),stream=new Uint16Array(values.length);
  let check=2166136261;
  scanGrid(values,w,h,links,overlap,(p,pred,ctx)=>{
    check=Math.imul(check^values[p],16777619);
    const d=values[p]-pred;
    const k=ctx*256+(Math.abs(d)>127?128:d&255);
    counts[k]++;stream[p]=k;
  });
  const {starts,freq}=model(counts);
  // Write backwards so decoding follows the grid scan. At most two
  // normalization bytes plus an exact little-endian Int16 on escape.
  const header=Buffer.alloc(freq.length*2+4),out=Buffer.allocUnsafe(4*values.length);
  for(let k=0;k<freq.length;k++)header.writeUInt16LE(freq[k],k*2);
  let state=LOW,i=out.length;
  for(let p=values.length-1;p>=0;p--){
    const k=stream[p],f=freq[k];
    if((k&255)===128){i-=2;out.writeInt16LE(values[p],i)}
    while(state>=f*(LOW/SCALE)*256){out[--i]=state;state>>>=8}
    state=Math.floor(state/f)*SCALE+state%f+starts[k];
  }
  header.writeUInt32LE(state,header.length-4);
  const data={format:'NZH1',w,h,n:values.length,check:check>>>0,b:Buffer.concat([header,out.subarray(i)]).toString('base64')};
  const decoded=decodeHeightGrid(data,w,h,{links,overlap,byte:values instanceof Uint8Array});
  if(!Buffer.from(values.buffer,values.byteOffset,values.byteLength).equals(Buffer.from(decoded.buffer)))
    throw Error('Terrain grid did not round-trip');
  return data;
}

export function packMakaraTerrain(text){
  const marker='Object.assign(NZ_MAKARA,{terrain:',start=text.indexOf(marker);
  if(start<0||!text.trimEnd().endsWith('});'))throw Error('Unknown Mākara terrain script');
  const terrain=JSON.parse(text.trimEnd().slice(start+marker.length,-3));
  if(!terrain.sparse)return text;
  const {cols,rows,weights,links,heights,cover}=makaraGrid(terrain);
  const side=terrain.block+1,canopy=terrain.block/2+1;
  const options={links,overlap:1};
  const packed={...terrain,weight:encodeHeightGrid(weights,cols,rows),rle:undefined,
    data:encodeHeightGrid(heights(),side,side,options),
    cover:terrain.cover?encodeHeightGrid(cover(),canopy,canopy,options):undefined};
  return text.slice(0,start)+marker+JSON.stringify(packed)+'});\n';
}

function int16(bytes){
  if(bytes.length%2)throw Error('Odd terrain byte length');
  const out=new Int16Array(bytes.length/2);
  for(let i=0;i<out.length;i++)out[i]=bytes.readInt16LE(2*i);
  return out;
}

export function packCityTerrain(g,bytes){
  return {g,b:encodeHeightGrid(int16(bytes),g[3],g[4])};
}

// Survey windows have a 160 m pitch and overlap at their margins. Group
// them spatially for lazy decoding, retaining the original iteration order
// in tiles so that equally weighted samples still resolve to the same one.
export function packPortalGrids(grids,{side,step}){
  const pitch=160,offset=pitch/step;
  const overlap=Number.isInteger(offset)&&offset>0&&offset<side?side-offset:0;
  const groups=new Map(),tiles=new Array(grids.length),blocks=[];
  for(const [i,[x,z,data,mask]] of grids.entries()){
    const key=Math.floor(x/3200)+','+Math.floor(z/3200);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({i,x,z,data,mask});
  }
  for(const group of groups.values()){
    group.sort((a,b)=>a.z-b.z||a.x-b.x);
    const index=new Map(),links=[],values=new Int16Array(group.length*side*side);
    for(const [j,{i,x,z,data,mask}] of group.entries()){
      const top=index.get(x+','+(z-pitch));
      const left=j>0&&group[j-1].z===z&&group[j-1].x===x-pitch;
      links.push(overlap?(top===undefined?0:2*(j-top))+(left?1:0):0);
      index.set(x+','+z,j);
      const samples=int16(Buffer.from(data,'base64'));
      if(samples.length!==side*side||(mask&&Buffer.from(mask,'base64').length!==side*side))
        throw Error('Invalid portal window '+i);
      values.set(samples,j*side*side);
      tiles[i]=[x,z,[blocks.length,j],mask];
    }
    blocks.push({links,heights:encodeHeightGrid(values,side,side,{links,overlap})});
  }
  return {tiles,blocks,overlap};
}
