// WCC trail geometry, LINZ bare earth, OSM structures. All operations use
// metre-scale doubles until a tile-local render buffer is produced.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>t*t*(3-2*t);
const key=(x,z)=>x*65536+z;
const colors={2:'#70c57b',3:'#59aef4',4:'#ec9c55',5:'#d7d9de',6:'#db7bb5'};
const entries=[
  ['Mākara Peak MTB Park · Koru','563.0',160718.25,-20757.51,'Makara Mountain Bike Park 马卡拉山地车公园 南入口'],
  ['Mākara Peak · Peak Flow','985.0',159515.52,-21766.92,'Makara Summit 山顶'],
  ['Wild at Heart · Upswing','1161.0',159569.49,-21309.95,'Makara Swing Bridge 吊桥'],
  ['Mākara Peak · Gnarleys','36452.0',160173.1,-22301.46,'Makara Gnarlies 北入口']
].map(([n,trail,x,z,aliases])=>({n,trail,x,z,aliases,region:'wellington'}));
const normalize=s=>s.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f'’\s.·\/-]/g,'');
function search(data,raw,x,z){
  const q=normalize(raw);
  if(q.length<2)return [];
  const hits=[],seen=new Set();
  function add(label,aliases,trail,px,pz,rank){
    const name=normalize(label);
    if(seen.has(name)||!(name.includes(q)||normalize(aliases).includes(q)))return;
    seen.add(name);
    hits.push({kind:'poi',label,area:'Mākara Peak',x:px,z:pz,region:'wellington',trail,
      distance2:(x-px)**2+(z-pz)**2,zoomWidth:820,rank:name===q?0:name.startsWith(q)?1:rank});
  }
  for(const mark of entries)add(mark.n,mark.aliases,mark.trail,mark.x,mark.z,2);
  for(const t of [...data.routes].sort((a,b)=>b.length-a.length)){
    if(t.access||t.inferred)continue;
    const name=t.name+(t.part?' '+t.part:'')+(t.provisional?' · 2026':'');
    const alias=t.name==='Super Kanuka'?'Supa Kanuka':t.name==='Gnarleys'?'Gnarlies':'';
    add(name,alias,t.id,t.origin[0]/100,t.origin[2]/100,3);
  }
  return hits.sort((a,b)=>a.rank-b.rank||a.distance2-b.distance2).slice(0,6);
}
const at=(p,i)=>({x:p[i*3],y:p[i*3+1],z:p[i*3+2]});
const unpack=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
function sample(grid,w,u,v){
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*w+i;
  return ((1-a)*grid[k]+a*grid[k+1])*(1-b)+((1-a)*grid[k+w]+a*grid[k+w+1])*b;
}
function terrain(data){
  const {x,z,w,h,step,block}=data,weights=unpack(data.weight),cols=(w-1)/block+1;
  let grid;
  function weight(px,pz){
    const u=(px-x)/(step*block),v=(pz-z)/(step*block);
    if(u<0||v<0||u>=(w-1)/block||v>=(h-1)/block)return 0;
    return smooth(sample(weights,cols,u,v)/255);
  }
  function height(px,pz,base=NaN){
    const a=weight(px,pz);
    if(!a)return base;
    if(!grid){
      grid=new Int16Array(w*h);
      const bytes=unpack(data.data);
      let k=0;
      for(let j=0;j<h;j++){
        let y=0;
        for(let i=0;i<w;i++){
          const code=bytes[k++];
          y=code===255?bytes[k++]|bytes[k++]<<8:y+code-127;
          grid[j*w+i]=y;
        }
      }
      if(k!==bytes.length)throw Error('Mākara terrain length');
    }
    const y=sample(grid,w,(px-x)/step,(pz-z)/step)*.05;
    return Number.isFinite(base)?base+(y-base)*a:y;
  }
  let canopy;
  function cover(px,pz){
    if(!data.cover||weight(px,pz)<.24)return null;
    canopy??=unpack(data.cover);
    return sample(canopy,(w-1)/2+1,(px-x)/(2*step),(pz-z)/(2*step))*.25;
  }
  return {height,weight,cover};
}
export function makaraTrails(data){
  const [west,north,east,south]=data.bounds,dem=terrain(data.terrain);
  const contains=(x,z,r=0)=>x>=west-r&&x<=east+r&&z>=north-r&&z<=south+r;
  // The rest of New Zealand pays no cost for decoding the park's profiles.
  let loaded;
  const get=()=>loaded??=decode(data,dem);
  return {dem,contains,bounds:data.bounds,entries,search:(raw,x,z)=>search(data,raw,x,z),
    get trails(){return get().trails},get segments(){return get().segments},
    get bridges(){return get().bridges},get junctions(){return get().junctions},
    nearest:(x,z,r=12,y=null,id)=>contains(x,z,r)?get().nearest(x,z,r,y,id):null,
    near:(x,z,r=8)=>contains(x,z,r)?get().near(x,z,r):[],
    hit:(...args)=>get().hit(...args),triangles:(...args)=>get().triangles(...args),
    pose:hit=>({point:{x:hit.x,y:hit.y+.025,z:hit.z},yaw:hit.yaw,trail:hit.id}),
    height:(x,z,base,ref)=>contains(x,z,4)?get().height(x,z,base,ref):base,
    surface:(x,z,base,y,roadDistance=Infinity)=>contains(x,z,50)&&roadDistance>3.5?get().surface(x,z,base,y):base,
    bedHeight:(x,z,base)=>contains(x,z,6)?get().bedHeight(x,z,base):base,
    clear:(x,z,r=1.8)=>!contains(x,z,r+3)||get().clear(x,z,r),
    bed:(i,j,ops)=>{if(contains(i*160+80,j*160+80,88))get().bed(i,j,ops)},
    fine:(i,j)=>contains(i*160+80,j*160+80,110)&&get().fine(i,j),
    tile:(i,j)=>contains(i*160+80,j*160+80,88)?get().tile(i,j):[],
    color:grade=>colors[grade]||'#acb7ba'};
}
function decode(data,dem){
  const cell=24,bins=new Map(),tiles=new Map();
  const trails=[],segments=[],bridges=[],junctions=new Map();
  for(const source of data.routes){
    const b=unpack(source.delta),count=1+b.length/6,p=new Float64Array(count*3);
    p.set(source.origin.map(v=>v*.01));
    const view=new DataView(b.buffer,b.byteOffset,b.byteLength);
    for(let i=1;i<count;i++)for(let j=0;j<3;j++)p[i*3+j]=p[(i-1)*3+j]+view.getInt16((i-1)*6+j*2,true)*.01;
    const trail={...source,p,count,sections:new Float64Array(count*12),metres:new Float64Array(count),index:trails.length};
    trails.push(trail);
    const pins=new Map(source.pins);
    for(const [i,id] of pins){
      if(!junctions.has(id))junctions.set(id,{...at(p,i),id,routes:new Set(),width:0});
      const j=junctions.get(id);
      j.routes.add(trail);j.width=Math.max(j.width,trail.width);
    }
    const decks=new Uint8Array(count);
    for(const b of source.bridges){
      for(let i=b.from;i<=b.to;i++)decks[i]=1;
      bridges.push({...b,trail,span:b.way===484163269});
    }
    // Mitred cross sections, capped at tight hairpins. Four vertices form
    // a shallow V. Surveyed trail width is unavailable, widths are estimates.
    for(let i=0;i<count;i++){
      const q=at(p,i),a=at(p,Math.max(0,i-1)),b=at(p,Math.min(count-1,i+1));
      const inLen=Math.hypot(q.x-a.x,q.z-a.z),outLen=Math.hypot(b.x-q.x,b.z-q.z);
      const ix=inLen?(q.x-a.x)/inLen:(b.x-q.x)/outLen,iz=inLen?(q.z-a.z)/inLen:(b.z-q.z)/outLen;
      const ox=outLen?(b.x-q.x)/outLen:ix,oz=outLen?(b.z-q.z)/outLen:iz;
      let tx=ix+ox,tz=iz+oz;
      const len=Math.hypot(tx,tz)||1;tx/=len;tz/=len;
      const miter=Math.min(1.55,1/Math.max(.4,tx*ox+tz*oz));
      const rx=tz,rz=-tx,half=trail.width*.5*miter;
      if(i)trail.metres[i]=trail.metres[i-1]+inLen;
      const nearPin=source.pins.some(([k])=>Math.abs(k-i)<=3),deck=!!decks[i];
      const base=dem.height(q.x,q.z,q.y),left=dem.height(q.x-rx,q.z-rz,base),right=dem.height(q.x+rx,q.z+rz,base);
      const cross=nearPin||deck?0:clamp((right-left)*.1,-.075,.075);
      const turn=(ix*oz-iz*ox)/Math.max(.6,(inLen+outLen)*.5);
      const berm=nearPin||deck?0:trail.style==='flow'?clamp(turn*.65,-.16,.16):0;
      const crown=deck?0:trail.style==='shared'?.018:.009;
      for(let j=0;j<4;j++){
        const side=[-1,-.28,.28,1][j],d=side*half;
        const y=q.y+cross*d-berm*d-Math.abs(side)*crown+.025;
        trail.sections.set([q.x+rx*d,y,q.z+rz*d],i*12+j*3);
      }
    }
    for(let i=0;i<count-1;i++){
      const a=at(p,i),b=at(p,i+1);
      const s={trail,i,a,b,dx:b.x-a.x,dz:b.z-a.z,deck:!!decks[i]&&!!decks[i+1],id:segments.length};
      s.len2=s.dx*s.dx+s.dz*s.dz;
      const pad=trail.width*.8+1;
      s.bounds=[Math.min(a.x,b.x)-pad,Math.min(a.z,b.z)-pad,Math.max(a.x,b.x)+pad,Math.max(a.z,b.z)+pad];
      segments.push(s);
      index(bins,cell,s.bounds,s);
      index(tiles,160,s.bounds,s);
    }
  }
  function index(map,size,[l,t,r,b],s){
    for(let i=Math.floor(l/size);i<=Math.floor(r/size);i++)for(let j=Math.floor(t/size);j<=Math.floor(b/size);j++){
      const id=key(i,j);
      if(!map.has(id))map.set(id,[]);
      map.get(id).push(s);
    }
  }
  function near(x,z,r=8){
    const seen=new Set(),out=[];
    for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++){
      for(const s of bins.get(key(i,j))||[])if(!seen.has(s.id)){seen.add(s.id);out.push(s)}
    }
    return out;
  }
  function hit(s,x,z){
    const t=clamp(((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)/s.len2,0,1);
    const px=s.a.x+s.dx*t,pz=s.a.z+s.dz*t;
    return {s,t,x:px,z:pz,y:s.a.y+(s.b.y-s.a.y)*t,
      distance:Math.hypot(x-px,z-pz)};
  }
  function nearest(x,z,r=12,y=null,id=null){
    let best=null,score=Infinity;
    for(const s of near(x,z,r)){
      if(id&&s.trail.id!==id)continue;
      const p=hit(s,x,z);
      if(p.distance>r)continue;
      const cost=p.distance**2+(y==null?0:((p.y-y)*1.5)**2);
      if(cost>=score)continue;
      best=p;score=cost;
    }
    if(!best)return null;
    const {s,t}=best,trail=s.trail;
    return {...best,trail,id:trail.id,name:trail.name,
      yaw:Math.atan2(s.dx,s.dz),metres:trail.metres[s.i]+Math.sqrt(s.len2)*t};
  }
  function triangles(s,visit,outer=false){
    const p=s.trail.sections,a=s.i*12,b=a+12;
    const indices=outer?[0,3]:[0,1,2,3];
    for(let j=0;j<indices.length-1;j++){
      const l=indices[j]*3,r=indices[j+1]*3;
      visit(p,a+l,a+r,b+l);visit(p,a+r,b+r,b+l);
    }
  }
  function height(x,z,base,ref=null){
    let own=-Infinity;
    const cap=ref==null?Infinity:ref+.55;
    for(const s of bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){
      const [l,t,r,b]=s.bounds;
      if(x<l||x>r||z<t||z>b)continue;
      triangles(s,(v,a,b,c)=>{
        const ax=v[a],az=v[a+2],dx=v[b]-ax,dz=v[b+2]-az,ex=v[c]-ax,ez=v[c+2]-az;
        const det=dx*ez-dz*ex;
        if(Math.abs(det)<1e-10)return;
        const u=((x-ax)*ez-(z-az)*ex)/det,t=((z-az)*dx-(x-ax)*dz)/det;
        if(u<-1e-6||t<-1e-6||u+t>1.000001)return;
        const y=v[a+1]+(v[b+1]-v[a+1])*u+(v[c+1]-v[a+1])*t;
        if(y<=cap)own=Math.max(own,y);
      });
    }
    // A constrained trail is the contact surface even when it cuts the DEM.
    return own>-Infinity?own:base;
  }
  function bed(ix,iz,{edge,face}){
    for(const s of tiles.get(key(ix,iz))||[]){
      triangles(s,(v,a,b,c)=>face(...v.subarray(a,a+3),...v.subarray(b,b+3),...v.subarray(c,c+3)),true);
      if(s.deck)continue;
      const p=s.trail.sections,a=s.i*12,b=a+12;
      for(const side of [0,9])edge(...p.subarray(a+side,a+side+3),...p.subarray(b+side,b+side+3));
    }
  }
  function clear(x,z,radius=1.8){
    for(const s of near(x,z,radius+3))if(hit(s,x,z).distance<s.trail.width*.5+radius)return false;
    return true;
  }
  function bedHeight(x,z,base){
    let best=null;
    for(const s of near(x,z,3)){
      if(s.deck)continue;
      const p=hit(s,x,z),d=Math.max(0,p.distance-s.trail.width*.5);
      if(d>=2.8||best&&d>=best.d)continue;
      best={d,y:p.y-.06};
    }
    if(!best)return base;
    const w=1-smooth(best.d/2.8);
    return base+(best.y-base)*w;
  }
  function fine(ix,iz){
    const x=ix*160+80,z=iz*160+80;
    return tiles.has(key(ix,iz))||dem.weight(x,z)>.1;
  }
  function surface(x,z,base,y=null){
    const h=nearest(x,z,4,y);
    if(h&&h.distance<h.trail.width*.5+.25&&(y==null||Math.abs(h.y-y)<2.5))return 'gravel';
    return dem.weight(x,z)>.8?'grass':base;
  }
  return {trails,segments,bridges,junctions,bounds:data.bounds,dem,nearest,near,hit,triangles,height,
    bed,bedHeight,clear,fine,surface,tile:(ix,iz)=>tiles.get(key(ix,iz))||[]};
}
