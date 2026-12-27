import {survey} from './makara-survey.mjs';
import {mtbRoute,advanceRide} from './mtb-route.mjs';
import {features,detail} from './mtb-features.mjs';
// WCC trail geometry, LINZ bare earth, OSM structures. All operations use
// metre-scale doubles until a tile-local render buffer is produced.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>t*t*(3-2*t);
const key=(x,z)=>x*65536+z;
const colors={1:'#bce891',2:'#70c57b',3:'#59aef4',4:'#ec9c55',5:'#d7d9de',6:'#db7bb5'};
const entries=[
  ['Mākara Peak MTB Park · Koru','563.0',160718.25,-20757.51,'Makara Mountain Bike Park 马卡拉山地车公园 南入口'],
  ['Mākara Peak · Peak Flow','985.0',159515.52,-21766.92,'Makara Summit 山顶'],
  ['Wild at Heart · Upswing','1161.0',159569.49,-21309.95,'Makara Swing Bridge 吊桥'],
  ['Mākara Peak · Gnarleys','36452.0',160173.1,-22301.46,'Makara Gnarlies 北入口'],
  ['Wrights Hill · Salvation','562.0',160978.37,-20711.92,'赖茨山 Wrights Hill'],
  ['Wrights Hill · Deliverance','1105.0',161749.91,-21198.13,'赖茨山'],
  ['Zealandia Fenceline','1190.0',162303.18,-20873.63,'Sanctuary Fenceline 西兰蒂亚 围栏线'],
  ['Polhill Reserve · Transient','1121.0',164022.67,-21097.83,'Waimapihi 波尔希尔'],
  ['Polhill Reserve · Rollercoaster','135.0',162997.26,-20182.45,'Waimapihi 波尔希尔'],
  ['Skyline Walkway · Mākara Saddle','1330.0',160407.21,-22470.82,'Karori 天际线 南入口'],
  ['Skyline · Mount Kaukau','1336.0',165776.63,-27645.09,'Mt Kaukau 考考山 天际线'],
  ['Old Coach Road · Johnsonville','32041.0',167009.46,-29253.16,'Skyline 约翰逊维尔'],
  ['Old Coach Road · Ohariu Valley','603.0',165710.27,-29403.21,'Skyline Ōhāriu'],
  ['Skyline · Churton Park','8833.0',167398.09,-31215.62,'Erlestoke Crescent 天际线 北入口'],
  // Start inside the branch so a shared fork cannot select a different trail.
  ['Karori Park · K Hole','964.0',160998,-22741.87,'98DH 98 Downhill 卡罗里 速降'],
  ['Karori Park · Wahine Track','1142.0',160543.6,-22550.32,'Skyline 卡罗里'],
  ['Kilmister Block · Chartwell Drive','900.0',163880.31,-24694.13,'Skyline Crofton Downs'],
  ['Kilmister Block · Silversky','1011.0',163801.5,-25339.85,'Skyline Silversky Track'],
  ['Mount Kaukau · North Ridge','1224.0',166497.04,-27574.75,'Khandallah North Ridge Track'],
  ['Hawkins Hill · Car Parts','919.0',162581.18,-19161.17,'Brooklyn Wind Turbine 风机'],
  ['Hawkins Hill · Track 16','32061.0',162706.93,-19162.06,'Brooklyn Waimapihi'],
  ['Te Kopahou · Tip Track','19.0',163575.48,-16877.81,'Happy Valley 南海岸'],
  ['Te Kopahou · Red Rocks','23.0',161387.76,-17059.91,'Pari-Whero 红岩 南海岸'],
  ['Red Rocks · Ōwhiro Bay','1220.0',162875.05,-15109.68,'Te Kopahou Coastal Track 红岩 海岸'],
  ['Mount Victoria · Super D','20039.0',166655.62,-20624.28,'Mt Victoria Mt Vic 维多利亚山'],
  ['Mount Victoria · Te Tuarā o Matairangi','12838.0',166684.62,-20563.64,'Mt Vic 维多利亚山'],
  ['Miramar · Jail Brake','702.0',169296.98,-20404.62,'Centennial Reserve 米拉马'],
  ['Miramar · Con Air','983.0',169453.95,-20553.65,'Centennial Reserve 米拉马'],
  ['Rangituhi · Spicer Link','regional-88',169937.09,-37880.2,'Porirua Colonial Knob Spicer 波里鲁阿'],
  ['Rangituhi · Te Ara Utiwai - Section 1','regional-117',169991.04,-38479.6,'Porirua Colonial Knob Spicer 波里鲁阿'],
  ['Rangituhi · Chimney Sweep','regional-107',169271.67,-37737.51,'Porirua Colonial Knob Spicer 波里鲁阿'],
  ['Belmont · 4 Degrees','regional-77',175161.55,-34034.75,'Belmont Regional Park 贝尔蒙特'],
  ['Belmont · Bull Run','regional-45',176023.86,-33755.26,'Belmont Regional Park 贝尔蒙特'],
  ['Belmont · Weta','regional-151',175554.46,-33835.11,'Belmont Regional Park 贝尔蒙特'],
  ['Belmont · Kilmister Track','regional-18',176755.43,-34086.9,'Belmont Regional Park 贝尔蒙特'],
  ['Wainuiomata · Jungle Gym','regional-26',177946.64,-25692.6,'Waiu Park Lower Hutt 怀努约马塔'],
  ['Wainuiomata · Freewheel','regional-61',178245.55,-27423.81,'Waiu Park Lower Hutt 怀努约马塔'],
  ['Wainuiomata · Bee Line','regional-28',177705.32,-26400.76,'Waiu Park Lower Hutt 怀努约马塔'],
  ['Wainuiomata · Labyrinth','regional-73',177721.32,-26439.97,'Waiu Park Lower Hutt 怀努约马塔'],
  ['Miramar · Pump Track','1158.0',169250.32,-20410.18,'Centennial Reserve 米拉马 泵道']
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
    hits.push({kind:'poi',label,area:data.routes.find(r=>r.id===trail)?.area||'Mākara Peak',x:px,z:pz,region:'wellington',trail,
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
function unpack(text){
  const raw=atob(text),out=new Uint8Array(raw.length);
  for(let i=0;i<out.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
function unpackGrid(text,rle){
  const bytes=unpack(text);
  if(!rle)return bytes;
  let length=0;
  for(let i=0;i<bytes.length;i++){
    if(bytes[i]===255){length+=bytes[i+1];i+=2}
    else length++;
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
function sample(grid,w,u,v,offset=0){
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=offset+j*w+i;
  return ((1-a)*grid[k]+a*grid[k+1])*(1-b)+((1-a)*grid[k+w]+a*grid[k+w+1])*b;
}
function terrain(data){
  const {x,z,w,h,step,block}=data,weights=unpack(data.weight),cols=(w-1)/block+1;
  // A bounding box alone now covers much of urban Wellington. A summed
  // mask rejects off-trail queries before the expensive profile decode.
  const rows=(h-1)/block+1,stride=cols+1,area=new Uint32Array(stride*(rows+1));
  for(let j=0;j<rows;j++){
    let sum=0;
    for(let i=0;i<cols;i++){
      if(weights[j*cols+i])sum++;
      area[(j+1)*stride+i+1]=area[j*stride+i+1]+sum;
    }
  }
  function intersects(px,pz,r){
    const cell=step*block;
    const l=Math.max(0,Math.floor((px-x-r)/cell)),t=Math.max(0,Math.floor((pz-z-r)/cell));
    const e=Math.min(cols,Math.ceil((px-x+r)/cell)+1),b=Math.min(rows,Math.ceil((pz-z+r)/cell)+1);
    return area[b*stride+e]-area[t*stride+e]>area[b*stride+l]-area[t*stride+l];
  }
  const offsets=data.sparse?new Uint32Array(weights.length):null;
  let cells=0;
  if(offsets)for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const k=j*cols+i;
    if(weights[k]||weights[k+1]||weights[k+cols]||weights[k+cols+1])offsets[k]=cells++;
  }
  function field(values,px,pz,scale){
    const u=(px-x)/(step*scale),v=(pz-z)/(step*scale);
    if(!offsets)return sample(values,(w-1)/scale+1,u,v);
    const size=block/scale,i=Math.floor(u/size),j=Math.floor(v/size);
    return sample(values,size+1,u-i*size,v-j*size,offsets[j*cols+i]*(size+1)**2);
  }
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
      const width=offsets?block+1:w,height=offsets?cells*width:h;
      grid=new Int16Array(width*height);
      const bytes=unpackGrid(data.data,data.rle);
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
    }
    const y=field(grid,px,pz,1)*.05;
    return Number.isFinite(base)?base+(y-base)*a:y;
  }
  let canopy;
  function cover(px,pz){
    if(!data.cover||weight(px,pz)<.24)return null;
    canopy??=unpackGrid(data.cover,data.rle);
    return field(canopy,px,pz,2)*.25;
  }
  return {height,weight,cover,intersects};
}
// Approximate Peak Flow banks from ride 110fEacDGuA. Metres from start,
// signed outside rise (+ right turn), approach and exit lengths in metres.
// Keep the surveyed crossfall and only reinforce matching bends.
const peakBanks=[
  [232,.30,15,15],[688,.34,10,9],[708,-.34,9,9],[741,-.29,8,7],
  [809,.32,9,8],[833,-.33,7,7],[848,-.32,7,6],[869,.31,9,8],
  [1145,-.30,10,9],[1217,.25,9,8],[1284,-.25,7,7],[1401,.28,9,8],
  [1551,-.30,10,8],[1662,.28,8,7],[1678,-.29,7,8],[1699,.32,9,8],[1720,-.28,8,7]
];
function peakBank(metre,turn){
  for(const [centre,rise,entry,exit] of peakBanks){
    const delta=metre-centre;
    if(delta<=-entry||delta>=exit||turn*rise<=0)continue;
    return Math.abs(rise)*smooth(1-Math.abs(delta)/(delta<0?entry:exit));
  }
  return 0;
}

export function makaraTrails(data){
  const [west,north,east,south]=data.bounds,dem=terrain(data.terrain);
  const contains=(x,z,r=0)=>x>=west-r&&x<=east+r&&z>=north-r&&z<=south+r&&dem.intersects(x,z,r);
  // The rest of New Zealand pays no cost for decoding the park's profiles.
  let loaded;
  const get=()=>loaded??=decode(data,dem);
  return {dem,contains,bounds:data.bounds,entries,advanceRide,
    planRide:(x,z,y,id)=>mtbRoute(get().trails,get().nearest(x,z,25,y),id),
    search:(raw,x,z)=>search(data,raw,x,z),
    get trails(){return get().trails},get segments(){return get().segments},
    get bridges(){return get().bridges},get junctions(){return get().junctions},
    nearest:(x,z,r=12,y=null,id)=>contains(x,z,r)?get().nearest(x,z,r,y,id):null,
    near:(x,z,r=8)=>contains(x,z,r)?get().near(x,z,r):[],
    hit:(...args)=>get().hit(...args),triangles:(...args)=>get().triangles(...args),
    pose:hit=>{
      // Face the ridge at Erlestoke even with the new street connection.
      const t=hit.trail,reverse=t.dir==='both'&&t.length-hit.metres<1&&(t.id==='8833.0'||!t.pins.some(([i])=>i===t.count-1));
      return {point:{x:hit.x,y:hit.y+.025,z:hit.z},yaw:hit.yaw+(reverse?Math.PI:0),trail:hit.id};
    },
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
    const review=survey[source.id];
    if(review&&review.mm.length!==count)throw Error('Resample LiDAR for '+source.id);
    if(review)trail.review=review;
    trails.push(trail);
    trail.bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(let i=0;i<p.length;i+=3){
      trail.bounds[0]=Math.min(trail.bounds[0],p[i]);trail.bounds[1]=Math.min(trail.bounds[1],p[i+2]);
      trail.bounds[2]=Math.max(trail.bounds[2],p[i]);trail.bounds[3]=Math.max(trail.bounds[3],p[i+2]);
    }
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
    // Estimate curvature over several metres rather than amplifying
    // individual digitisation corners. Positive curvature means the
    // outside of the bend lies along (tz,-tx).
    const turns=new Float64Array(count);
    for(let i=1;i<count;i++){
      const k=3*i;
      trail.metres[i]=trail.metres[i-1]+Math.hypot(p[k]-p[k-3],p[k+2]-p[k-1]);
    }
    const m=trail.metres;
    for(let i=1;i<count-1;i++){
      let a=i-1,b=i+1;
      while(a>0&&m[i]-m[a]<3)a--;
      while(b<count-1&&m[b]-m[i]<3)b++;
      const dx=p[3*i]-p[3*a],dz=p[3*i+2]-p[3*a+2];
      const ex=p[3*b]-p[3*i],ez=p[3*b+2]-p[3*i+2];
      turns[i]=2*Math.atan2(dx*ez-dz*ex,dx*ex+dz*ez)/(m[b]-m[a]||1);
    }
    // Ease back to level at decks, junctions and trail ends.
    const fade=new Float64Array(count).fill(6);
    fade[0]=fade[count-1]=0;
    for(let i=1;i<count;i++)fade[i]=pins.has(i)||decks[i]?0:Math.min(6,fade[i-1]+m[i]-m[i-1]);
    for(let i=count-2;i>=0;i--)fade[i]=Math.min(fade[i],fade[i+1]+m[i+1]-m[i]);
    // Use the same adjusted centre for wheel contact, position queries
    // and rendering. Pins, deck edges and trailheads remain fixed.
    if(review)for(let i=0;i<count;i++)p[3*i+1]+=smooth(fade[i]/6)*review.mm[i][2]/1000;
    for(let i=0;i<count;i++){
      const q=at(p,i),a=at(p,Math.max(0,i-1)),b=at(p,Math.min(count-1,i+1));
      const inLen=Math.hypot(q.x-a.x,q.z-a.z),outLen=Math.hypot(b.x-q.x,b.z-q.z);
      const ix=inLen?(q.x-a.x)/inLen:(b.x-q.x)/outLen,iz=inLen?(q.z-a.z)/inLen:(b.z-q.z)/outLen;
      const ox=outLen?(b.x-q.x)/outLen:ix,oz=outLen?(b.z-q.z)/outLen:iz;
      let tx=ix+ox,tz=iz+oz;
      const len=Math.hypot(tx,tz)||1;tx/=len;tz/=len;
      const miter=Math.min(1.55,1/Math.max(.4,tx*ox+tz*oz));
      const rx=tz,rz=-tx,half=trail.width*.5*miter;
      const deck=!!decks[i],blend=smooth(fade[i]/6);
      const base=dem.height(q.x,q.z,q.y),left=dem.height(q.x-rx,q.z-rz,base),right=dem.height(q.x+rx,q.z+rz,base);
      const turn=(turns[i-1]||0)*.25+turns[i]*.5+(turns[i+1]||0)*.25;
      // Estimate the hillside across a wider baseline than the DEM pixel.
      // A traversing bench retains a small outslope. Technical trails
      // retain more of the natural hillside than machine-built flow lines.
      const shared=trail.style==='shared',flow=trail.style==='flow',tech=trail.style==='tech';
      const hillside=review?review.mm[i][0]/1000:(dem.height(q.x+rx*3,q.z+rz*3,right)-dem.height(q.x-rx*3,q.z-rz*3,left))/6;
      const strength=smooth(clamp((Math.abs(turn)-.018)/.215,0,1));
      const cross=blend*clamp(hillside*(shared?.09:tech?.28:.19),-.12,.12)*(1-strength*(flow?1:.52));
      // Widen the tread and raise the outer lip through a sustained hairpin.
      // A rising outside hillside needs less additional fill.
      const arc=(turns[i-2]||0)+(turns[i-1]||0)+turns[i]+(turns[i+1]||0)+(turns[i+2]||0);
      const bend=shared?0:smooth(clamp((Math.abs(arc)-.32)/.72,0,1));
      const support=clamp(1-hillside*Math.sign(turn)*.32,.78,1.17);
      const bank=blend*strength*Math.sign(turn)*((flow?1:shared?.08:tech?.27:.42)+bend*support*(flow?.24:.32));
      // The trail-specific cap is a visual estimate. Modulate it by
      // sustained curvature, raised shoulders and outside slope.
      const outer=review?clamp(.44+.32*bend+review.mm[i][1]/500+
        hillside*Math.sign(turn)*.24,.2,1):0;
      let wall=review?review.cap*outer*blend*strength:0;
      if(review&&trail.id==='985.0')wall=Math.max(wall,peakBank(m[i],turn)*blend);
      const crown=deck?0:shared?.025:.009;
      for(let j=0;j<4;j++){
        const side=[-1,-.28,.28,1][j],d=side*half*(1+.12*bend*blend);
        const lip=Math.max(0,Math.sign(bank)*side-.28)/.72;
        const rise=review?wall*(.20*Math.sign(turn)*side+.80*lip):trail.width*.5*(.16*bank*side+.37*Math.abs(bank)*lip);
        const y=q.y+cross*d+rise-Math.abs(side)*crown+.025;
        trail.sections.set([q.x+rx*d,y,q.z+rz*d],i*12+j*3);
      }
    }
    // Nine lateral samples. Keep survey stations, pins and bridge
    // indices intact. The centre is anchored to the longitudinal profile.
    trail.profile=new Float64Array(count*27);
    for(let i=0;i<count;i++){
      const k=i*12,v=trail.sections;
      const mid=(v[k+4]+v[k+7])*.5;
      const slope=(v[k+7]-v[k+4])/.56;
      for(let j=0;j<=8;j++){
        const side=(j-4)/4,u=j/8;
        const edge=v[k+(side<0?1:10)];
        const residual=edge-mid-Math.sign(side)*slope;
        const lip=Math.max(0,(Math.abs(side)-.25)/.75);
        const y=mid+side*slope+residual*lip*(.55+.45*lip);
        trail.profile.set([v[k]*(1-u)+v[k+9]*u,y,v[k+2]*(1-u)+v[k+11]*u],i*27+j*3);
      }
    }
    const patches=features(trail,turns,fade);
    for(let i=0;i<count-1;i++){
      const a=at(p,i),b=at(p,i+1);
      const s={trail,i,a,b,dx:b.x-a.x,dz:b.z-a.z,deck:!!decks[i]&&!!decks[i+1],id:segments.length};
      if(patches.has(i))detail(s,patches.get(i));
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
    let y=s.a.y+(s.b.y-s.a.y)*t;
    if(s.detail){
      const {n,rows}=s.detail,u=t*n,k=Math.min(n-1,Math.floor(u)),j=27*k+13;
      y=rows[j]+(rows[j+27]-rows[j])*(u-k)-.025;
    }
    return {s,t,x:px,z:pz,y,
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
    if(s.trail.paved&&!s.trail.offlineRoad)return; // Existing street deck owns tyre contact.
    const p=s.detail?.rows||s.trail.profile,start=s.detail?0:s.i*27;
    for(let k=0;k<(s.detail?.n||1);k++){
      const a=start+k*27,b=a+27;
      const step=outer||s.deck?24:3;
      for(let l=0;l<24;l+=step){
        const r=l+step;
        visit(p,a+l,a+r,b+l);visit(p,a+r,b+r,b+l);
      }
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
        // Overlapping switchbacks can both be below the bridge cutoff.
        // Keep contact on the level closest to the current tyre.
        if(y<=cap&&(ref==null?y>own:Math.abs(y-ref)<Math.abs(own-ref)))own=y;
      });
    }
    // A constrained trail is the contact surface even when it cuts the DEM.
    return own>-Infinity?own:base;
  }
  function bed(ix,iz,{edge,face}){
    for(const s of tiles.get(key(ix,iz))||[]){
      // A chord across the berm intersects the lower riding line.
      triangles(s,(v,a,b,c)=>face(...v.subarray(a,a+3),...v.subarray(b,b+3),...v.subarray(c,c+3)));
      if(s.deck||(s.trail.paved&&!s.trail.offlineRoad))continue;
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
      if(s.deck||(s.trail.paved&&!s.trail.offlineRoad))continue;
      const p=hit(s,x,z),d=Math.max(0,p.distance-s.trail.width*.5);
      if(d>=2.8||best&&d>=best.d)continue;
      const section=s.trail.sections,k=s.i*12;
      const edge=(x-p.x)*s.dz-(z-p.z)*s.dx>0?10:1;
      const y=section[k+edge]*(1-p.t)+section[k+12+edge]*p.t;
      const offset=y-p.y-.025;
      // Keep the coarse terrain grid below the concave lip. The mesh
      // supplies the riding surface all the way to the outer rail.
      best={d,y:p.y-.06+Math.min(offset,0)};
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
    if(h?.trail.paved)return base;
    if(h&&h.distance<h.trail.width*.5+.25&&(y==null||Math.abs(h.y-y)<2.5))return 'gravel';
    return dem.weight(x,z)>.8?'grass':base;
  }
  return {trails,segments,bridges,junctions,bounds:data.bounds,dem,nearest,near,hit,triangles,height,
    bed,bedHeight,clear,fine,surface,tile:(ix,iz)=>tiles.get(key(ix,iz))||[]};
}
