// ND3 canvas only. Mazda Spirit Racing Roadster catalogue pp. 24, 28, 45,
// 60–63. The kit is fitted to the same body; dimensions here are in shell mm.
import {ndMesh} from './nd-mesh.mjs';

const standard={front:'stock',sides:'stock',rear:'stock',spoiler:'none',seats:'stock',graphics:'none'};
const msr={front:'msr',sides:'msr',rear:'msr',spoiler:'msr',seats:'semi',graphics:'none'};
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
function skirt(m,key,rim,anchors,profile){
  const patch=new Set([...rim,...anchors]),edges=new Map(),floor=[],keep=[];
  for(let i=0;i<m.trim.length;i+=3){
    const f=m.trim.slice(i,i+3);
    if(!f.every(v=>patch.has(v))){keep.push(...f);continue}
    floor.push(...f);
    for(let j=0;j<3;j++){
      const a=f[j],b=f[(j+1)%3];
      if(!edges.delete(b+','+a))edges.set(a+','+b,[a,b]);
    }
  }
  if(floor.length!==3*(patch.size-2))throw Error('ND3 mounting patch changed: '+key);
  const out=m[key]??=[],rings=new Map(rim.map(i=>[i,[i,...profile(...point(m,i)).map(p=>vertex(m,...p))]]));
  const at=(i,k)=>rings.get(i)?.[k]??i;
  for(const [a,b] of edges.values()){
    for(let k=1;k<rings.get(rim[0]).length;k++)
      bridge(out,at(a,k-1),at(b,k-1),at(b,k),at(a,k));
  }
  m.trim=keep.concat(floor.map(i=>rings.get(i)?.at(-1)??i));
}

function front(m){
  skirt(m,'frontLip',[166,97,93,91,88,86,92,94,164,165],[260,265],(x,y,z)=>{
    const t=Math.max(0,(Math.abs(x)-430)/376);
    const lip=(drop,reach)=>[x+Math.sign(x)*t*reach*.48,y-drop,z+reach*(1-t)];
    return [lip(13,36),lip(26,27),lip(33,49),lip(47,47)];
  });
}
function sides(m){
  for(const [a,b,c,d] of [[213,220,258,268],[215,221,261,271]]){
    skirt(m,'sideSkirts',[a,b],[c,d],(x,y,z)=>{
      const blade=(width,drop)=>[Math.sign(x)*width,y-drop,z];
      return [blade(851,6),blade(841,17),blade(861,22),blade(859,35)];
    });
  }
}
function rear(m){
  // Lift the lower edge of the black insert under the plate and let the
  // outer blades turn down towards the wheel wells (catalogue p. 24).
  for(const i of [253,254,255,256,257]){
    const lift=i>=256?18:34;
    m.xyz[3*i+1]+=lift;
    m.xyz[3*i+2]-=lift*.47;
  }
  skirt(m,'rearSkirt',[174,59,55,49,48,257,255,253,254,256,45,47,54,58,172],[266,270],(x,y,z)=>{
    const t=Math.max(0,(Math.abs(x)-420)/386);
    const lip=(drop,reach)=>[x+Math.sign(x)*t*reach*.55,y-drop,z-reach*(1-t)];
    return [lip(12,34),lip(35,23),lip(45,48),lip(60,43)];
  });
  // Two narrow vanes under the number plate, tapering into the lower blade.
  for(const cx of [-89,89]){
    const section=x=>[[200,-1900],[200,-1968],[282,-1940],[273,-1901]]
      .map(([y,z])=>vertex(m,x,y,z));
    const a=section(cx-6),b=section(cx+6);
    quad(m.rearSkirt,...a.slice().reverse());
    quad(m.rearSkirt,...b);
    for(let i=0;i<4;i++)quad(m.rearSkirt,a[i],a[(i+1)%4],b[(i+1)%4],b[i]);
  }
}

// A separate, closed ducktail. It follows both the arc of the trailing
// edge and the break in slope at the shoulders. The original lid stays intact.
function spoiler(m){
  const out=m.wing=[];
  let prev;
  for(const [x,y,z,h] of [[-480,828,-1824,12],[-405,836,-1840,30],[-225,847,-1906,38],
    [0,846,-1918,40],[225,847,-1906,38],[405,836,-1840,30],[480,828,-1824,12]]){
    const row=[[0,6],[h,-10],[h,16],[6,74]].map(([dy,dz])=>vertex(m,x,y+dy-6,z+dz));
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
  if(m.frontLip)decal(m,'vinylRed',m.frontLip,[[0,-23,23]],[0,0,2]);
}

// Build from the clean ND3 every time. No previous accessory or cut can leak
// into the next combination, including a return to the stock specification.
export function assembleND(packageName='stock',overrides={}){
  if(!Object.hasOwn(ndPackages,packageName))throw Error('Unknown ND package '+packageName);
  const equipment={...ndPackages[packageName],...overrides};
  for(const [slot,value] of Object.entries(equipment)){
    if(!Object.hasOwn(standard,slot)||!Object.values(ndPackages).some(p=>p[slot]===value))
      throw Error('Unknown ND part '+slot+' / '+value);
  }
  if(Object.keys(standard).every(k=>standard[k]===equipment[k]))return {mesh:ndMesh,equipment};
  const mesh={...ndMesh,xyz:ndMesh.xyz.slice()};
  if(equipment.front!=='stock')front(mesh);
  if(equipment.sides!=='stock')sides(mesh);
  if(equipment.rear!=='stock')rear(mesh);
  if(equipment.spoiler!=='none')spoiler(mesh);
  if(equipment.seats!=='stock')seats(mesh,equipment.seats==='bucket');
  if(equipment.graphics==='12r')graphics(mesh);
  return {mesh,equipment};
}
