// The survey grid is NZTM, but all runtime geometry (including height
// sampling) uses the same AEQD x/z frame as the national road network.
// A core is at most 440 m from its export cell centre. Include this halo
// when selecting packs and evict by the same rule after each move.
function nearby(manifest,prefix,span,x,z,radius){
  const files=[];
  const low=v=>Math.floor((v-radius)/span)+1024;
  const high=v=>Math.floor((v+radius)/span)+1024;
  for(let i=low(x);i<=high(x);i++)for(let j=low(z);j<=high(z);j++){
    const name=prefix+'-'+i+'-'+j;
    if(manifest[name])files.push(name);
  }
  return files;
}

const key=(x,z)=>(x+65536)*131072+z;
const insert=(map,k,item)=>{
  let rows=map.get(k);
  if(!rows)map.set(k,rows=[]);
  rows.push(item);
};
function visit(x,z,radius,size,fn){
  for(let i=Math.floor((x-radius)/size);i<=Math.floor((x+radius)/size);i++)
    for(let j=Math.floor((z-radius)/size);j<=Math.floor((z+radius)/size);j++)fn(key(i,j));
}

function lineBins(map,points,offset,record){
  const keys=new Set();
  for(let i=offset;i<points.length-2;i+=2){
    const x=points[i],z=points[i+1],dx=points[i+2]-x,dz=points[i+3]-z;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/8));
    for(let j=0;j<=steps;j++)visit(x+dx*j/steps,z+dz*j/steps,5,32,k=>keys.add(k));
  }
  for(const k of keys)insert(map,k,record);
}

export function nzSurveyIndex(packs,tileSize=160){
  const owners=new Map(),lots=new Map(),paint=new Map(),walks=new Map(),ids=new Set(),trees=new Map(),clear=new Map();
  const bridges=new Map(),cover=new Map(),credits=new Map(),drives=new Map();
  const neighbours=new Map();
  for(const pack of packs){
    for(const [title,provider] of pack.credits||[])if(title&&provider)credits.set(title,provider);
    for(const [i,j,encoded] of pack.cover||[]){
      if(typeof encoded==='string'&&encoded.length===8536)insert(cover,key(i,j),encoded);
    }
    for(const [way,profile] of Object.entries(pack.railBridges||{})){
      const id=Number(way);
      if(Array.isArray(profile)&&profile.length===3&&profile.every(Number.isFinite)
        &&profile[2]>(bridges.get(id)?.[2]||0))bridges.set(id,profile);
    }
    for(const home of pack.houses||[]){
      const {x,z,ring,id}=home;
      if(ids.has(id)||!Array.isArray(ring)||ring.length<6||ring.length%2||
          ![x,z,...ring,home.eave,home.ridge].every(Number.isFinite)||home.ridge<home.eave)continue;
      let radius=0;
      for(let j=0;j<ring.length;j+=2)radius=Math.max(radius,Math.hypot(ring[j],ring[j+1]));
      if(radius>34)continue;
      ids.add(id);
      insert(owners,key(Math.floor(x/tileSize),Math.floor(z/tileSize)),home);
      const lot={x,z,radius,home,ring};
      visit(x,z,radius+12,32,k=>insert(lots,k,lot));
      // One mapped access way can serve several households. Each keeps
      // its frontage evidence, but only one paves the common section.
      const path=home.drive;
      if(path?.length>=4&&path.length%2===0&&path.every(Number.isFinite)){
        const points=path.map((v,k)=>v+(k%2?z:x));
        let length=0;
        for(let k=0;k<points.length-2;k+=2)length+=Math.hypot(points[k+2]-points[k],points[k+3]-points[k+1]);
        if(length>0&&length<240)lineBins(drives,points,0,{home,points,rank:Math.round(length*10)});
      }
    }
    for(const [x,z,w,d,outline,preserve=true,id] of pack.other||[]){
      if(![x,z,w,d].every(Number.isFinite)||w<=0||d<=0)continue;
      const ring=Array.isArray(outline)&&outline.length>=6&&outline.length%2===0&&
        outline.every(v=>Number.isFinite(v)&&Math.abs(v)<190)?outline:null;
      const radius=Math.min(ring?135:32,Math.hypot(w,d)*.5);
      const tag=id??(x+','+z);
      if(!neighbours.has(tag)||preserve&&!neighbours.get(tag).preserve)
        neighbours.set(tag,{x,z,radius,home:false,ring,preserve});
    }
    for(const mark of pack.paint||[])lineBins(paint,mark,4,mark);
    for(const line of pack.clear||[])lineBins(clear,line,1,line);
    for(const path of pack.walks||[])lineBins(walks,path,1,path);
    for(const row of pack.trees||[])insert(trees,key(Math.floor(row[0]/tileSize),Math.floor(row[1]/tileSize)),row);
  }
  for(const [id,lot] of neighbours){
    if(!ids.has(id))visit(lot.x,lot.z,lot.radius+12,32,k=>insert(lots,k,lot));
  }
  const bin=(x,z)=>key(Math.floor(x/32),Math.floor(z/32));
  function lookup(x,z,radius){
    let best=Infinity,match=null;
    for(const row of lots.get(bin(x,z))||[]){
      const d=(row.x-x)**2+(row.z-z)**2;
      if(d>=best||d>(Math.abs(radius-row.radius)<1.6?2.45:1.55)**2)continue;
      if(Math.max(radius,row.radius)>2.1*Math.min(radius,row.radius)+2)continue;
      best=d;match=row;
    }
    return match;
  }
  return {
    size:ids.size,
    credits:[...credits.entries()],
    groundCover:(i,j)=>cover.get(key(i,j))||[],
    elevation:way=>bridges.get(way),
    tiles:(i,j)=>owners.get(key(i,j))||[],
    trees:(i,j)=>trees.get(key(i,j))||[],
    lots:(x,z)=>lots.get(bin(x,z))||[],
    paths:(x,z)=>walks.get(bin(x,z))||[],
    driveways:(x,z)=>drives.get(bin(x,z))||[],
    surveyed(way,x,z){
      for(const [map,offset] of [[clear,1],[paint,4]]){
        for(const item of map.get(bin(x,z))||[]){
          if(item[0]!==way)continue;
          for(let i=offset;i<item.length-2;i+=2){
            const dx=item[i+2]-item[i],dz=item[i+3]-item[i+1],u=x-item[i],v=z-item[i+1];
            const f=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)));
            if((u-f*dx)**2+(v-f*dz)**2<25)return true;
          }
        }
      }
      return false;
    },
    // The existing box and detail packs use the same minimum-area rectangle
    // centre rounded to 1 m and 0.1 m. Never replace an unrelated neighbour.
    lookup,
    match:(x,z,radius)=>lookup(x,z,radius)?.home??null,
    markings(x,z,radius){
      const lines=new Set();
      visit(x,z,radius,32,k=>{for(const line of paint.get(k)||[])lines.add(line)});
      return lines;
    }
  };
}

export function nzSurveyWindow(manifest,read,tileSize){
  if(!manifest||!Object.keys(manifest).some(k=>k.startsWith('nz-survey-')||k.startsWith('nz-width-')))return null;
  const inflight=new Map();
  let active=new Map(),profiles=new Map(),index=null,last='',serial=0;
  let cx=Infinity,cz=Infinity;
  async function get(name){
    if(inflight.has(name))return inflight.get(name);
    const task=(async()=>{
      try{
        const data=await read(name);
        if(data.format!=='NZRS1'||data.block!==name||(
          name.startsWith('nz-width-')?!data.widths:!Array.isArray(data.houses)
        ))throw new Error('区块格式或坐标不匹配');
        return data;
      }catch(e){
        console.warn('无法加载测绘图块，沿用基础地图',name,e);
        return null;
      }
    })();
    inflight.set(name,task);
    try{return await task}finally{inflight.delete(name)}
  }
  async function load(x,z,valid=()=>true){
    const token=++serial;
    const names=nearby(manifest,'nz-survey',1600,x,z,1860),sig=names.join();
    if(sig!==last){
      const data=await Promise.all(names.map(k=>active.get(k)||get(k)));
      if(token!==serial||!valid())return;
      const packs=data.filter(Boolean);
      index=packs.length?nzSurveyIndex(packs,tileSize):null;
      active=new Map(packs.map(p=>[p.block,p]));
      last=packs.length===names.length?sig:'retry';
    }
    if(token===serial&&valid()){cx=x;cz=z}
  }
  async function widths(x,z){
    const names=nearby(manifest,'nz-width',16000,x,z,11500);
    const packs=(await Promise.all(names.map(k=>profiles.get(k)||get(k)))).filter(Boolean);
    profiles=new Map(packs.map(p=>[p.block,p]));
    const all=new Map();
    for(const pack of packs)for(const [id,points] of Object.entries(pack.widths))for(const point of points)
      insert(all,Number(id),point);
    return all;
  }
  return {load,widths,get index(){return index},moved:(x,z)=>Math.hypot(x-cx,z-cz)>415};
}
