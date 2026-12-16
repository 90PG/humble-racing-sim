// LINZ 1 m COGs use the same NZTM origin as the 8 m overview, but their
// internal 512 px tiles restart at each national or regional sheet edge.
import {BLOCK,COLS,ROWS,DEM_STEP,demSheet,gridPoint,demUrl} from './nz-dem-grid.mjs';
import {demLookup} from './nz-dem-window.mjs';

// Keep the native window close to the driven route. Its smaller byte range
// finishes promptly, while overlapping windows reuse cached blocks on move.
const RADIUS=640,INNER=520,MOVE=300,FADE=32;
export function nativePlan(index,east,north){
  const [u,v]=gridPoint(east,north).map(coord=>coord*DEM_STEP);
  const half=Math.ceil(RADIUS*1.02)+FADE+2,blocks=[];
  const w=COLS*DEM_STEP,h=ROWS*DEM_STEP;
  for(let row=Math.floor((v-half)/h);row<=Math.floor((v+half)/h);row++){
    for(let col=Math.floor((u-half)/w);col<=Math.floor((u+half)/w);col++){
      const sheet=demSheet(col,row),source=index[sheet];
      if(!source)continue;
      for(const patch of [null,...source.updates||[]]){
        const etag=patch?patch.etag:source.etags[0];
        if(!etag)continue;
        const url=patch?'https://nz-elevation.s3-ap-southeast-2.amazonaws.com/'+patch.key:demUrl(sheet,false);
        const left=col*w+(patch?.x||0)*DEM_STEP,top=row*h+(patch?.y||0)*DEM_STEP;
        const width=patch?4800:w,height=patch?7200:h;
        for(let y=Math.max(0,Math.floor((v-half-top)/BLOCK));y*BLOCK<height&&top+y*BLOCK<=v+half;y++){
          for(let x=Math.max(0,Math.floor((u-half-left)/BLOCK));x*BLOCK<width&&left+x*BLOCK<=u+half;x++){
            const a=left+x*BLOCK,b=top+y*BLOCK;
            const dx=Math.max(a-u,0,u-a-BLOCK),dz=Math.max(b-v,0,v-b-BLOCK);
            if(dx*dx+dz*dz>half*half)continue;
            const tile=y*Math.ceil(width/BLOCK)+x;
            blocks.push({url,etag,tile,key:etag+'/'+tile,u:a,v:b,overlay:!!patch,
              width:Math.min(width-x*BLOCK,BLOCK),height:Math.min(height-y*BLOCK,BLOCK)});
          }
        }
      }
    }
  }
  return {u,v,half,fade:FADE,blocks};
}

// Start the native request with the base map. A slow connection must not
// withhold a ready offline DEM. Publish late data with a new road build.
export function nativeTerrain(base,index,project,read,now=Date.now,initialWait=900){
  let last;
  async function prepare(x,z,previous){
    const plan=nativePlan(index,...project(x,z));
    if(!plan.blocks.length){
      last=null;
      return base.prepare(x,z);
    }
    const job={x,z};
    last=job;
    const native=Promise.resolve().then(()=>read(plan)).then(result=>{
      job.result=result;
      return result;
    }).catch(error=>{
      console.warn('NZ native terrain',error.message);
      return null;
    });
    const coarse=await base.prepare(x,z);
    const surface={...coarse};
    job.base=surface;
    let timer;
    // During a drive the current native surface still covers this area.
    // Keep it live while the next window loads, avoiding a temporary
    // downgrade and a second build of the same road network.
    const covered=previous?.native&&Math.hypot(previous.x-x,previous.z-z)<INNER;
    const result=job.result||await (covered?native:
      Promise.race([native,new Promise(done=>{timer=setTimeout(done,initialWait)})]));
    clearTimeout(timer);
    if(result?.pixels)attach(surface,result,x,z);
    else surface.nativeRetry=now()+60000;
    return surface;
  }
  function attach(surface,result,x,z){
    const sample=demLookup(x,z,project,result,DEM_STEP,RADIUS,INNER,FADE);
    const baseSample=surface.sample;
    surface.overview=baseSample;
    surface.nativeSample=sample;
    surface.sample=(px,pz,h)=>sample(px,pz,baseSample(px,pz,h));
    surface.native=result.count;
    surface.nativeRevision=result.revision;
    surface.keys=surface.keys.concat('linz-1m/'+x+'/'+z);
    if(result.missed)surface.nativeRetry=now()+60000;
  }
  return {
    prepare(x,z,previous){
      if(last?.result?.pixels&&last.base&&!last.base.native&&Math.hypot(last.x-x,last.z-z)<MOVE){
        const surface={...last.base,nativeRetry:Infinity};
        attach(surface,last.result,last.x,last.z);
        last=null;
        return Promise.resolve(surface);
      }
      return prepare(x,z,previous);
    },
    unchanged(previous,next){
      if(!previous||Math.hypot(previous.x-next.x,previous.z-next.z)>=MOVE)return false;
      const sameBase=previous.keys.length===next.keys.length&&previous.keys.every((k,i)=>
        k===next.keys[i]||(k.startsWith('linz-1m/')&&next.keys[i].startsWith('linz-1m/')));
      return sameBase&&previous.native===next.native&&previous.nativeRevision===next.nativeRevision;
    },
    moved(surface,x,z){
      return !surface||base.moved(surface,x,z)||surface.nativeRetry<=now()||
        (surface.native&&Math.hypot(surface.x-x,surface.z-z)>MOVE)||
        (surface===last?.base&&!!last?.result?.pixels&&!surface.native);
    }
  };
}
