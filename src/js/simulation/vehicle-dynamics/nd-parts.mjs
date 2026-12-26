// ND underbody and ND3 canvas equipment. Mazda Spirit Racing Roadster catalogue pp. 24, 28, 45,
// 60–63. The kit is fitted to the same body; dimensions here are in shell mm.
import {buildTailpipe,ndTips} from './exhausts.mjs';
import {ndMesh} from './nd-mesh.mjs';

const standard={front:'stock',sides:'stock',rear:'stock',spoiler:'none',seats:'stock',graphics:'none'};
const msr={front:'msr',sides:'msr',rear:'msr',spoiler:'msr',seats:'semi',graphics:'none',exhaust:'twin'};
// Optional A-RM titanium finisher, catalogue pp. 24 and 71–72.
// Approximate diameter and protrusion from the photograph.
export const spiritExhausts=['twin','titanium'];
const singleTip={x:-286,y:205,depth:1980,rx:51,ry:51,wallThickness:4};
export const ndPackages={
  stock:standard,msr,
  '12r':{...msr,front:'12r',sides:'12r',rear:'12r',spoiler:'12r',seats:'bucket',graphics:'12r'}
};

const point=(m,i)=>m.xyz.slice(3*i,3*i+3);
const vertex=(m,x,y,z)=>m.xyz.push(x,y,z)/3-1;
const quad=(out,a,b,c,d)=>out.push(a,b,c,a,c,d);
function bridge(out,a,b,c,d){
  if(b!==c)out.push(a,b,c);
  if(a!==d)out.push(a,c,d);
}

// The exported floor fans terminate at the painted bumper / rocker edge.
// Remove the original patch, keep its inboard anchors and sweep the exposed
// perimeter. Edge cancellation includes the wheel well returns at both ends.
function skirt(m,key,rim,anchors,profile,stations=[]){
  const patch=new Set([...rim,...anchors]),edges=new Map(),floor=[],keep=[];
  for(let i=0;i<m.trim.length;i+=3){
    const f=m.trim.slice(i,i+3);
    if(!f.every(v=>patch.has(v))){keep.push(...f);continue}
    floor.push(f);
    for(let j=0;j<3;j++){
      const a=f[j],b=f[(j+1)%3];
      if(!edges.delete(b+','+a))edges.set(a+','+b,[a,b]);
    }
  }
  if(floor.length!==patch.size-2)throw Error('ND3 mounting patch changed: '+key);
  const out=m[key]??=[];
  const row=(p,id)=>profile(...p).map(v=>v?vertex(m,...v):id);
  const rings=new Map(rim.map(i=>[i,row(point(m,i),i)]));
  const base=i=>rings.get(i)?.at(-1)??i;
  const levels=rings.get(rim[0]).length;
  // Intermediate sections belong only to the accessory. Keep the original
  // paint edge whole, and split the matching floor fan at the last section.
  for(const [a,b] of edges.values()){
    const span=stations.find(s=>s.a===a&&s.b===b);
    if(span){
      const cols=[rings.get(a),...span.points.map(p=>row(p)),rings.get(b)];
      const mid=Math.floor(cols.length/2);
      out.push(a,b,cols[mid][0]);
      for(let j=1;j<cols.length;j++){
        const u=cols[j-1],v=cols[j];
        out.push(j<=mid?a:b,v[0],u[0]);
        for(let k=1;k<levels;k++)quad(out,u[k-1],v[k-1],v[k],u[k]);
      }
      const i=floor.findIndex(f=>f.includes(a)&&f.includes(b));
      if(i<0)throw Error('Missing sill or lip floor span');
      const c=base(floor.splice(i,1)[0].find(v=>v!==a&&v!==b));
      // A fan from the far corner would cut across the raised centre.
      const hub=span.hub?vertex(m,...span.hub):c;
      if(span.hub)keep.push(base(a),hub,c,hub,base(b),c);
      for(let j=1;j<cols.length;j++)keep.push(cols[j-1].at(-1),cols[j].at(-1),hub);
      continue;
    }
    let u=a,v=b;
    for(let k=0;k<levels;k++){
      const nextU=rings.get(a)?.[k]??a,nextV=rings.get(b)?.[k]??b;
      bridge(out,u,v,nextV,nextU);
      u=nextU;v=nextV;
    }
  }
  m.trim=keep.concat(floor.flat().map(base));
  return rings;
}

function front(m){
  // The two inner blades rise and tuck back either side of the centre
  // mark. Only the outer corners carry the projecting lower step (p. 60).
  const points=[52,26,0,-26,-52].map(x=>[x,...point(m,86).slice(1)]);
  skirt(m,'frontLip',[166,97,93,91,88,86,92,94,164,165],[260,265],(x,y,z)=>{
    const centre=Math.abs(x)<=26;
    const t=Math.max(0,(Math.abs(x)-432)/374);
    const lip=(height,reach)=>[x+Math.sign(x)*t*reach*.58,height,z+reach*(1-t)];
    if(centre)return [lip(165,15),lip(160,17),lip(155,18)];
    return [lip(163,19-6*t),lip(148-7*t,40+9*t),lip(136-6*t,42+9*t)];
  },[{a:86,b:88,points,hub:[0,156,1840]}]);
}
function sides(m){
  // The sill blade narrows ahead of the rear tyre. Keep both returns
  // inside the original wheel openings, including at full steering lock.
  for(const [a,b,c,d] of [[213,220,258,268],[215,221,261,271]]){
    const sign=Math.sign(point(m,a)[0]);
    const [start,end]=sign>0?[b,a]:[a,b];
    const points=[-645,-524,655].map(z=>[797*sign,151,z]);
    if(sign<0)points.reverse();
    skirt(m,'sideSkirts',[a,b],[c,d],(x,y,z)=>{
      const width=z< -600?846:Math.abs(z)===795?842:856;
      const blade=(w,h)=>[sign*w,h,z];
      return [blade(width-13,148),blade(width,z< -600?145:140),blade(width-2,130)];
    },[{a:start,b:end,points}]);
  }
}
function rear(m,notch){
  // The factory twin-exit view (catalogue p. 60) shows one dark
  // opening under the plate. Leave it in the insert and edge it once.
  for(const i of [253,254,256,257]){
    m.xyz[3*i+1]=i>=256?203:221;
    m.xyz[3*i+2]-=18;
  }
  const rings=skirt(m,'rearSkirt',[174,59,55,49,48,257,...notch.slice().reverse(),253,254,256,45,47,54,58,172],[266,270],(x,y,z)=>{
    const t=Math.max(0,Math.min(1,(Math.abs(x)-316)/335));
    const reach=1-Math.max(0,(Math.abs(x)-420)/386);
    const arch=y===284;
    // A narrow return beneath the bumper rises towards the wheel arch.
    const turn=Math.max(0,(Math.abs(x)-700)/106);
    const outer=x+Math.sign(x)*t*(21-12*turn);
    const height=arch?268:205-t*34+turn*13;
    // The lower bevel ends at the inboard edge of each painted corner.
    // Reuse the stock edge across the dark opening to avoid a second rail.
    const bevel=Math.abs(x)>418?[outer,height+12,z-25*reach]:null;
    return [bevel,[outer,height,z-(arch?6:27*reach)]];
  });
  // Short ramps sit either side of the narrow central pad.
  for(const cx of [-44,44]){
    // Seat each ramp on the actual bottom edge and upper insert. The
    // exhaust notch shortens the right-hand span, so the slopes differ.
    const side=cx<0?notch[0]:254;
    const centre=point(m,253),top=point(m,84);
    const gradient=(a,b)=>(b[2]-a[2])/(b[0]-a[0]);
    const lower=gradient(centre,point(m,side));
    const upper=cx<0?lower:gradient(top,point(m,73));
    const base=point(m,rings.get(253).at(-1));
    const section=x=>{
      const foot=base[2]+x*lower;
      const contact=centre[2]+(256-centre[1])*(top[2]-centre[2])/(top[1]-centre[1])+x*upper;
      return [vertex(m,x,base[1],foot),vertex(m,x,base[1],foot-12),vertex(m,x,256,contact)];
    };
    const a=section(cx-4),b=section(cx+4);
    m.rearSkirt.push(...a.slice().reverse(),...b);
    for(let i=0;i<3;i++)quad(m.rearSkirt,a[i],a[(i+1)%3],b[(i+1)%3],b[i]);
  }
  return [253,...notch].map(i=>rings.get(i).at(-1));
}

// ND rear elevations: 80 mm pitch, 66 mm outlets, vehicle right (-X).
// Rebuild the lower insert and the two floor triangles behind it. The RF
// export has ten extra vertices before this otherwise identical floor fan.
export function ndUnderbody(base,rf=false,sport=false,single=false){
  const m={...base,xyz:base.xyz.slice(),trim:[],metal:[],grille:base.grille.slice()};
  const [centre,old,corner,apex]=[253,255,257,270].map(i=>rf?i+10:i);
  for(let i=0;i<base.trim.length;i+=3){
    const face=base.trim.slice(i,i+3);
    if(face.includes(old)||face.includes(centre)&&face.includes(74)&&face.includes(84))continue;
    m.trim.push(...face);
  }
  if(base.trim.length-m.trim.length!==18||point(m,old)[0]!==-316)throw Error('ND rear insert changed');
  const notch=[[-187,230,-1887],[-215,268,-1904],[-286,268,-1900],[-357,268,-1884],[-385,228,-1863]]
    .map(([x,y,z])=>vertex(m,x,sport?(y===268?284:221):y,sport?z-14:z));
  const edge=[centre,...notch,corner];
  for(let i=0;i<6;i++){
    // Fan out from the plate centre until the crest so no face spans the cutout.
    const upper=i<2?84:i<4?74:72;
    m.trim.push(edge[i],edge[i+1],upper,apex,edge[i+1],edge[i]);
  }
  m.trim.push(edge[2],74,84,74,edge[4],72);
  const [centreLip,...lip]=sport?rear(m,notch):[centre,...notch];
  // Turn the scallop inward to a transverse wall. Both rear valances
  // terminate on the same wall, so garage swaps never move the barrels.
  const floorFaces=[];
  for(let i=0;i<m.trim.length;i+=3){
    const [a,b,c]=m.trim.slice(i,i+3);
    if(a!==apex||!lip.includes(b))floorFaces.push(a,b,c);
  }
  if(floorFaces.length!==m.trim.length-15)throw Error('ND rear floor changed');
  m.trim=floorFaces;
  const wall=-1770;
  const row=y=>[-203,-286,-369].map(x=>vertex(m,x,y,wall));
  const top=row(266),bottom=row(single?142:174),back=[bottom[0],...top,bottom[2]];
  // Both side walls fold along the outer lip to upper socket diagonal.
  // The opposite diagonal runs across the edge of the adjacent tube.
  quad(m.trim,lip[0],back[0],back[1],lip[1]);
  for(let i=1;i<4;i++)quad(m.trim,lip[i+1],lip[i],back[i],back[i+1]);
  // Route the centre floor around the recess rather than across the bore.
  m.trim.push(bottom[0],lip[0],centreLip);
  const floor=[centreLip,...bottom,lip[4]];
  for(let i=0;i<4;i++)m.trim.push(apex,floor[i+1],floor[i]);
  const grilleStart=m.grille.length;
  const tips=single?[singleTip]:ndTips;
  for(const [i,tip] of tips.entries()){
    const root=buildTailpipe(m,tip,tip.depth+wall);
    // Ten-sided tube to rectangular socket. Adjacent sockets share a web.
    const left=single?2:i+1;
    const tr=top[i],tl=top[left],br=bottom[i],bl=bottom[left];
    const corners=[tr,tr,tl,tl,tl,bl,bl,br,br,br];
    for(let j=0;j<10;j++){
      const k=(j+1)%10;
      m.trim.push(root[j],root[k],corners[j]);
      if(corners[k]===corners[j])continue;
      // One wide opening removes the divider but keeps the two shared
      // midpoints where the socket meets the floor and the top return.
      if(single&&(j===1||j===6)){
        const mid=j===1?top[1]:bottom[1];
        m.trim.push(root[k],corners[k],mid,root[k],mid,corners[j]);
      }else m.trim.push(root[k],corners[k],corners[j]);
    }
  }
  return {mesh:m,exhaustStart:{trim:m.trim.length,metal:0,grille:grilleStart}};
}

// A separate, closed ducktail. It follows both the arc of the trailing
// edge and the break in slope at the shoulders. The original lid stays intact.
function spoiler(m){
  // Catalogue pp. 6, 12 and 24: low centre between raised outer ends.
  // Trace the actual trailing vertices, including the turnover at the lamp.
  const out=m.wing=[];
  const path=[108,113,101,241].map(i=>point(m,i));
  function station(x,h,chord){
    const i=path.findIndex((p,k)=>k>0&&p[0]>=Math.abs(x));
    const a=path[i-1],b=path[i],t=(Math.abs(x)-a[0])/(b[0]-a[0]);
    const y=a[1]+t*(b[1]-a[1]),z=a[2]+t*(b[2]-a[2]);
    // The centre and shoulder panels have different longitudinal slopes.
    // Sink both feet slightly into the deck, without overhanging its edge.
    const slope=Math.abs(x)<=225?.1265:.194;
    return [[-1.5,1],[h,3],[h,14],[chord*slope-2,chord]].map(([dy,dz])=>vertex(m,x,y+dy,z+dz));
  }
  const half=[[176,21,55],[202,38,76],[225,39,80],[420,37,74],[478,12,43]];
  const rows=[...half.slice().reverse().map(([x,h,c])=>[-x,h,c]),[0,21,55],...half];
  let prev;
  for(const args of rows){
    const row=station(...args);
    if(prev)for(let j=0;j<4;j++)quad(out,prev[j],prev[(j+1)%4],row[(j+1)%4],row[j]);
    else quad(out,...row.slice().reverse());
    prev=row;
  }
  quad(out,...prev);
}

// Same rails, different backrests. The full bucket wraps around the shoulders
// and splits into three uprights around two open harness passages.
function seats(m,bucket){
  const out=m.seat=[];
  for(const cx of [-300,300]){
    const row=(y,z,w,bolster)=>[[-w,bolster],[-w*.62,0],[w*.62,0],[w,bolster],[w,-65],[-w,-65]]
      .map(([x,d])=>vertex(m,cx+x,y,z+d));
    const bottom=row(342,-532,232,40),waist=row(660,-615,208,bucket?129:67);
    const shoulder=row(851,-669,bucket?244:215,bucket?133:68);
    const neck=row(968,-700,bucket?165:124,24),head=row(1127,-732,96,0);
    for(const [a,b] of [[bottom,waist],[waist,shoulder],[shoulder,neck],[neck,head]]){
      for(let i=0;i<6;i++){
        const j=(i+1)%6;
        if(bucket&&a!==bottom&&(i===1||i===4))continue;
        quad(out,a[i],a[j],b[j],b[i]);
      }
    }
    if(bucket){
      const opening=(r,w)=>{
        const [,y,z]=point(m,r[1]);
        const front=[r[1],...[-w,-27,27,w].map(x=>vertex(m,cx+x,y,z)),r[2]];
        const back=[r[5],...[-w,-27,27,w].map(x=>vertex(m,cx+x,y,z-65)),r[4]];
        return {front,back};
      };
      const a=opening(shoulder,99),b=opening(neck,84);
      // Share the vertices around the holes with the panels above and below.
      for(const [lower,upper,i,j] of [[a.front,b.front,1,2],[a.back.slice().reverse(),b.back.slice().reverse(),4,5]]){
        out.push(waist[i],waist[j],lower[5],upper[0],head[j],head[i]);
        for(let k=0;k<5;k++){
          out.push(waist[i],lower[k+1],lower[k]);
          out.push(upper[k],upper[k+1],head[j]);
        }
      }
      for(const i of [0,2,4]){
        quad(out,a.front[i],a.front[i+1],b.front[i+1],b.front[i]);
        quad(out,a.back[i+1],a.back[i],b.back[i],b.back[i+1]);
      }
      for(const i of [1,3]){
        for(const r of [a,b]){
          const face=[r.front[i],r.front[i+1],r.back[i+1],r.back[i]];
          quad(out,...(r===a?face:face.reverse()));
        }
        for(const j of [i,i+1]){
          const face=[a.front[j],a.back[j],b.back[j],b.front[j]];
          quad(out,...(j===i?face:face.reverse()));
        }
      }
    }
    for(const r of [bottom,head]){
      const ring=r===bottom?r.slice().reverse():r;
      for(let j=1;j<5;j++)out.push(ring[5],ring[j-1],ring[j]);
    }
  }
}

// Cut the vinyl against the actual panel triangles so it follows the bonnet
// crease and the two blades. Coordinates and clip limits are in millimetres.
function decal(m,key,source,limits,offset){
  const out=m[key]??=[];
  for(let i=0;i<source.length;i+=3){
    let poly=source.slice(i,i+3).map(j=>point(m,j));
    for(const [axis,lo,hi] of limits){
      for(const bound of [lo,hi]){
        const inside=p=>bound===lo?p[axis]>=lo:p[axis]<=hi;
        const clipped=[];
        poly.forEach((a,j)=>{
          const b=poly[(j+1)%poly.length];
          if(inside(a))clipped.push(a);
          if(inside(a)!==inside(b)){
            const t=(bound-a[axis])/(b[axis]-a[axis]);
            if(t>0&&t<1)clipped.push(a.map((v,k)=>v+(b[k]-v)*t));
          }
        });
        poly=clipped;
      }
    }
    if(poly.length<3)continue;
    const ids=poly.map(p=>vertex(m,...p.map((v,k)=>v+offset[k])));
    for(let j=2;j<ids.length;j++)out.push(ids[0],ids[j-1],ids[j]);
  }
}
function graphics(m){
  const stripe=(x1,x2,z1,z2)=>decal(m,'vinyl',m.paint,[[0,x1,x2],[2,z1,z2],[1,650,945]],[0,1.8,0]);
  stripe(-104,104,527,1520);
  for(let z=1536;z<=1620;z+=28)stripe(-104,104,z,z+14);
  for(const s of [-1,1]){
    stripe(s<0?-104:6,s<0?-6:104,-1844,-1450);
    decal(m,'vinylRed',m.housing,[[0,s<0?-980:838,s<0?-838:980],[1,856,876],[2,0,142]],[s,0,1.5]);
    decal(m,'doorMark',m.paint,[[0,s<0?-890:800,s<0?-800:890],[1,373,624],[2,238,492]],[s*2,0,0]);
  }
  decal(m,'vinylRed',m.paint,[[0,-23,23],[1,172,235],[2,1800,1950]],[0,0,2]);
  if(m.frontLip)decal(m,'vinylRed',m.frontLip,[[0,-23,23],[1,165,174]],[0,1,1]);
}

// Build from the clean ND3 every time. No previous accessory or cut can leak
// into the next combination, including a return to the stock specification.
export function assembleND(packageName='stock',overrides={}){
  if(!Object.hasOwn(ndPackages,packageName))throw Error('Unknown ND package '+packageName);
  const equipment={...ndPackages[packageName],...overrides};
  for(const [slot,value] of Object.entries(equipment)){
    const valid=slot==='exhaust'?spiritExhausts.includes(value):Object.values(ndPackages).some(p=>p[slot]===value);
    if(!Object.hasOwn(ndPackages[packageName],slot)||!valid)
      throw Error('Unknown ND part '+slot+' / '+value);
  }
  const {mesh,exhaustStart}=ndUnderbody(ndMesh,false,equipment.rear!=='stock',equipment.exhaust==='titanium');
  if(equipment.front!=='stock')front(mesh);
  if(equipment.sides!=='stock')sides(mesh);
  if(equipment.spoiler!=='none')spoiler(mesh);
  if(equipment.seats!=='stock')seats(mesh,equipment.seats==='bucket');
  if(equipment.graphics==='12r')graphics(mesh);
  return {mesh,equipment,exhaustStart};
}
