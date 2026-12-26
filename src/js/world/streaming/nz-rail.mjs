// One small OSM topology pack for New Zealand. Bin the *segments* once,
// then build only the neighbourhood of each incoming terrain tile.
const bucket=(i,j)=>i*131072+j;
const node=(x,z)=>x+','+z;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const mix=(a,b,t)=>a+(b-a)*t;
// Measured LINZ 1 m DSM track-deck heights for rail bridges outside survey blocks
// whose chords would otherwise drop to coarse water/ground endpoints. 904075303 is
// the Wellington Interislander wharf rail bridge; values fit the clean main span
// before the ferry linkspan/gantry returns (rail surface ~8.6 m, deck underside ~7.8 m).
const NZ_RAIL_BRIDGE_DECKS={904075303:[8.65,8.35,90]};
const smooth=t=>t*t*(3-2*t);

// Retain only original OSM nodes nationwide. Expand curves and sample
// heights for visible tiles only, with a unique owner for each segment.
export function nzRailIndex(data,size){
  if(data?.format!=='NZRL1'||!Array.isArray(data.lines))throw Error('Invalid NZ rail pack');
  const bins=new Map(),joins=new Map();
  for(const [id,structure,gauge,tram,...xy] of data.lines){
    if(structure<0||xy.length<4||xy.length%2||!xy.every(Number.isFinite))continue;
    const keys=new Set();
    for(let i=0;i<xy.length-2;i+=2){
      const x=xy[i],z=xy[i+1],u=xy[i+2],v=xy[i+3];
      for(let a=Math.floor(Math.min(x,u)/size);a<=Math.floor(Math.max(x,u)/size);a++)
        for(let b=Math.floor(Math.min(z,v)/size);b<=Math.floor(Math.max(z,v)/size);b++)keys.add(bucket(a,b));
    }
    const road={id,structure,gauge:gauge/1000,tram,xy};
    if(structure){
      for(const side of [0,1]){
        const k=node(xy.at(-2*side),xy.at(1-2*side));
        if(!joins.has(k))joins.set(k,[]);
        joins.get(k).push([road,side]);
      }
    }
    for(const key of keys){
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(road);
    }
  }
  function segments(ix,iz,expand){
    const result=[];
    for(const source of bins.get(bucket(ix,iz))||[]){
      const road=expand(source),points=road.points;
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j];
        if(Math.floor((a.x+b.x)/(2*size))===ix&&Math.floor((a.z+b.z)/(2*size))===iz)result.push([road,j]);
      }
    }
    return result;
  }
  return {segments,joins};
}

function subdivide(source){
  const {xy}=source,points=[];
  let length=0;
  for(let i=0;i<xy.length-2;i+=2){
    const x=xy[i],z=xy[i+1],u=xy[i+2],v=xy[i+3],run=Math.hypot(u-x,v-z);
    if(run<.025)continue;
    const count=Math.ceil(run/6);
    for(let j=0;j<count;j++)points.push({x:mix(x,u,j/count),z:mix(z,v,j/count),d:length+run*j/count});
    length+=run;
  }
  points.push({x:xy.at(-2),z:xy.at(-1),d:length});
  for(let j=0;j<points.length;j++){
    const a=points[Math.max(j-1,0)],b=points[Math.min(j+1,points.length-1)];
    const d=Math.hypot(b.x-a.x,b.z-a.z)||1;
    points[j].rx=(b.z-a.z)/d;points[j].rz=(a.x-b.x)/d;
  }
  return {...source,points,length};
}

function deck(road,environment){
  const {elevation,terrain,crossing}=environment;
  const measured=elevation?.(road.id)||NZ_RAIL_BRIDGE_DECKS[road.id];
  const a=road.points[0],b=road.points.at(-1);
  let low=terrain(a.x,a.z)+.12,high=terrain(b.x,b.z)+.12;
  const fit=measured?.[2]>=74&&Math.abs(measured[0]-low)<30&&Math.abs(measured[1]-high)<30;
  if(fit)[low,high]=measured;
  else{
    // Coarse terrain may sample the valley under both bridge endpoints.
    const mean=(low+high)*.5,drop=clamp(high-low,-road.length*.05,road.length*.05);
    low=mean-drop*.5;high=mean+drop*.5;
  }
  let lift=0;
  for(const p of road.points){
    const below=crossing(p.x,p.z,3.2);
    if(Number.isFinite(below))lift=Math.max(lift,below+4.65+.84-mix(low,high,p.d/road.length));
  }
  return [low+lift,high+lift,!!fit];
}

export function nzRailTile(index,tile,environment){
  const expanded=new Map();
  const expand=source=>{
    if(!expanded.has(source))expanded.set(source,subdivide(source));
    return expanded.get(source);
  };
  const segments=index.segments(tile.ix,tile.iz,expand);
  if(!segments.length)return null;
  const decks=new Map(),heights=new Map(),pos=[],color=[],profiles=new Map();
  const heightOf=road=>{
    if(!decks.has(road))decks.set(road,deck(road,environment));
    return decks.get(road);
  };
  const joint=(p,base)=>{
    const linked=index.joins.get(node(p.x,p.z));
    if(!linked)return base;
    return Math.max(...linked.map(([r,s])=>heightOf(expand(r))[s]));
  };
  function railY(road,p){
    if(heights.has(p))return heights.get(p);
    const first=road.points[0],last=road.points.at(-1);
    let y;
    if(road.structure){
      const [start,end,fit]=heightOf(road);
      const a=joint(first,start),b=joint(last,end);
      y=mix(a,b,p.d/road.length);
      profiles.set(road.id,[a,b,fit]);
    }else{
      // Ballast rides the rendered surface, not raw terrain. Road grading
      // (cuts, verge blending) reshapes the ground beside corridors, and
      // sampling raw terrain left mid-run track floating beside level
      // crossings. Bridged spans keep their own endpoint chords above it.
      y=(environment.ground||environment.terrain)(p.x,p.z)+.12;
      for(const [tip,gap] of [[first,p.d],[last,road.length-p.d]]){
        if(gap>=52)continue;
        const h=joint(tip,null);
        if(h!=null)y=mix(h,y,smooth(gap/52));
      }
      const pavement=environment.crossing(p.x,p.z,.18);
      if(Number.isFinite(pavement))y=pavement+.014;
    }
    heights.set(p,y);return y;
  }
  const ballast=[.16,.15,.135],girder=[.145,.17,.18],concrete=[.35,.35,.32],steel=[.53,.55,.54];
  const fill=new Map();
  // Retain the embankment where terrain shaping for the underpass would
  // otherwise leave the approach floating. Never close a road under it.
  const footing=(p,y,side)=>{
    if(!fill.has(p)){
      const ground=environment.ground||environment.terrain;
      const bottom=[-1,1].map(i=>Math.min(y-.5,ground(p.x+i*p.rx*1.56,p.z+i*p.rz*1.56)-.48));
      fill.set(p,bottom);
    }
    return fill.get(p)[side<0?0:1];
  };
  for(const [road,j] of segments){
    const a=road.points[j-1],b=road.points[j];
    const y=railY(road,a),v=railY(road,b);
    const section=(u,h,w,k,tint)=>{
      for(const [p,l,dx,dy] of [[a,y,u,h],[b,v,u,h],[a,y,w,k],[b,v,u,h],[b,v,w,k],[a,y,w,k]]){
        pos.push(p.x-tile.x0+p.rx*dx,l+dy,p.z-tile.z0+p.rz*dx);
        color.push(...tint);
      }
    };
    const end=(p,h,sink,top,r,tint)=>{
      for(const [dx,dy] of [[-r,sink],[r,sink],[-r,top],[r,sink],[r,top],[-r,top]]){
        pos.push(p.x-tile.x0+p.rx*dx,h+dy,p.z-tile.z0+p.rz*dx);
        color.push(...tint);
      }
    };
    if(road.structure){
      section(-1.86,-.08,1.86,-.08,ballast);
      section(-1.86,-.84,1.86,-.84,concrete);
      if(j===1)end(a,y,-.84,-.08,1.86,concrete);
      if(j===road.points.length-1)end(b,v,-.84,-.08,1.86,concrete);
      for(const side of [-1,1]){
        section(1.86*side,-.84,1.86*side,.08,girder);
        section(1.85*side,.08,1.66*side,.08,concrete);
        section(1.66*side,.08,1.66*side,-.08,girder);
        section(1.83*side,.84,1.83*side,.93,steel);
        section(1.83*side,.43,1.83*side,.49,steel);
        // Uprights at surveyed stations, including each bridge extremity.
        for(const [p,h] of j===1?[[a,y],[b,v]]:[[b,v]]){
          for(const [dx,dy] of [[-.05,0],[.05,0],[-.05,.93],[.05,0],[.05,.93],[-.05,.93]]){
            pos.push(p.x-tile.x0+p.rx*1.83*side-p.rz*dx,h+dy,p.z-tile.z0+p.rz*1.83*side+p.rx*dx);
            color.push(...girder);
          }
        }
      }
    }else if(!road.tram){
      section(-1.42,-.08,1.42,-.08,ballast);
      for(const side of [-1,1])section(side*1.42,-.08,side*1.56,-.5,ballast);
      const begin=road.points[0],last=road.points.at(-1);
      const nearA=a.d<52&&index.joins.has(node(begin.x,begin.z));
      const nearB=last.d-b.d<52&&index.joins.has(node(last.x,last.z));
      if((nearA||nearB)&&[a,b,{x:(a.x+b.x)/2,z:(a.z+b.z)/2}].every(p=>!Number.isFinite(environment.crossing(p.x,p.z,2)))){
        for(const side of [-1,1]){
          const bottomA=footing(a,y,side),bottomB=footing(b,v,side);
          for(const [p,h] of [[a,y-.5],[a,bottomA],[b,v-.5],[b,v-.5],[a,bottomA],[b,bottomB]]){
            pos.push(p.x-tile.x0+p.rx*1.56*side,h,p.z-tile.z0+p.rz*1.56*side);
            color.push(...concrete);
          }
        }
        const cap=(p,h)=>end(p,h,Math.min(...fill.get(p))-h,-.5,1.56,concrete);
        if(nearA&&j===1)cap(a,y);
        if(nearB&&j===road.points.length-1)cap(b,v);
      }
    }
    for(const side of [-1,1]){
      const x=side*road.gauge*.5;
      section(x-.041,.022,x+.041,.022,steel);
      section(x-.04,-.085,x-.04,.022,girder);
      section(x+.04,.022,x+.04,-.085,girder);
    }
  }
  return {pos,color,profiles:[...profiles]};
}
