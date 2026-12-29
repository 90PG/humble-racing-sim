// NZH1 — lossless integer grids for the NZ web build. A tile predicts from
// west + north - northwest. Flat, sloping and shared samples have different
// residual distributions. A mismatch at a shared edge still has a residual.
export const BITS=12, SCALE=1<<BITS, LOW=1<<23, CONTEXTS=13;
const HEADER=CONTEXTS*256*2+4;
function invalid(){throw Error('Invalid NZH1 terrain grid')}

export function scanGrid(values,w,h,links,overlap,visit){
  const size=w*h,count=links?.length??1;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!count||values.length!==size*count||
    (links&&(!Number.isInteger(overlap)||overlap<0||overlap>=Math.min(w,h))))invalid();
  let p=0;
  for(let i=0;i<count;i++){
    // Bit zero refers to the previous tile on the left. Higher bits give
    // the number of tiles back to the tile directly above (zero if absent).
    const ref=links?links[i]:0,top=ref>>>1,left=ref&1;
    if(ref!==(ref>>>0)||top>i||left>i||(ref&&!overlap))invalid();
    const fromTop=top*size-(h-overlap)*w,fromLeft=size-w+overlap;
    for(let y=0;y<h;y++){
      let west=0,corner=0;
      for(let x=0;x<w;x++,p++){
        const north=y?values[p-w]:0;
        if(top&&y<overlap)visit(p,values[p-fromTop],CONTEXTS-1);
        else if(left&&x<overlap)visit(p,values[p-fromLeft],CONTEXTS-1);
        else {
          const slope=Math.abs(west-corner)+Math.abs(north-corner);
          visit(p,west+north-corner,Math.min(CONTEXTS-2,31-Math.clz32(slope+1)));
        }
        west=values[p];corner=north;
      }
    }
  }
}

export function gridBytes(text){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
  const raw=atob(text),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}

// Static byte rANS. Each context has 4096 slots, followed by a single
// initial state and byte stream. See tools/nz-terrain-pack.mjs for encoding.
export function decodeHeightGrid(data,w,h,{links,overlap,byte=false}={}){
  const n=w*h*(links?.length??1);
  if(data?.format!=='NZH1'||data.n!==n||data.w!==w||data.h!==h||
     !Number.isSafeInteger(n)||n<=0||n>32*1024*1024)invalid();
  const bytes=gridBytes(data.b);
  if(bytes.length<HEADER)invalid();
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const symbols=new Int8Array(CONTEXTS*SCALE);
  const starts=new Uint16Array(CONTEXTS*256),freq=new Uint16Array(starts.length);
  let i=0;
  for(let ctx=0;ctx<CONTEXTS;ctx++){
    let sum=0;
    for(let s=0;s<256;s++){
      const f=view.getUint16(i,true);i+=2;
      if(!f)continue;
      if(sum+f>SCALE)invalid();
      const k=ctx*256+s;
      starts[k]=sum;freq[k]=f;
      symbols.fill(s,ctx*SCALE+sum,ctx*SCALE+sum+f);
      sum+=f;
    }
    if(sum!==SCALE)invalid();
  }
  let state=view.getUint32(i,true);i+=4;
  if(state<LOW||state>=256*LOW)invalid();
  const values=byte?new Uint8Array(n):new Int16Array(n);
  // An escaped absolute value can be corrupted without changing the final
  // entropy state. Check the decoded samples too, including shared edges.
  let check=2166136261;
  scanGrid(values,w,h,links,overlap,(p,pred,ctx)=>{
    const slot=state&(SCALE-1),s=symbols[ctx*SCALE+slot],k=ctx*256+(s&255);
    state=(state>>>BITS)*freq[k]+slot-starts[k];
    while(state<LOW){
      if(i>=bytes.length)invalid();
      state=state*256+bytes[i++];
    }
    let value=pred+s;
    if(s===-128){
      if(i+2>bytes.length)invalid();
      value=view.getInt16(i,true);i+=2;
    }
    values[p]=value;
    if(values[p]!==value)invalid();
    check=Math.imul(check^value,16777619);
  });
  if(i!==bytes.length||state!==LOW||data.check!==(check>>>0))invalid();
  return values;
}
