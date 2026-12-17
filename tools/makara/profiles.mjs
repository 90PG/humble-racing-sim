import {distance,mix,gamePoint} from './sources.mjs';
import {project} from './layout.mjs';

const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
function chain(line){
  const lengths=[0];
  for(let i=1;i<line.length;i++)lengths.push(lengths[i-1]+distance(line[i-1],line[i]));
  function at(u){
    let lo=0,hi=line.length-1;
    while(hi>lo+1){
      const mid=(lo+hi)>>1;
      if(lengths[mid]<u)lo=mid;else hi=mid;
    }
    return mix(line[lo],line[hi],bound((u-lengths[lo])/(lengths[hi]-lengths[lo]||1),0,1));
  }
  function along(index){
    const i=Math.floor(index);
    return lengths[i]+(index-i)*((lengths[i+1]??lengths[i])-lengths[i]);
  }
  return {at,along,total:lengths.at(-1)};
}

// Only explicit through-junctions and endpoint contacts connect routes.
// A bridge, a switchback or a nearby trail may cross in plan alone.
export function connect(sections,council){
  for(const s of sections){
    s.path=chain(s.points);
    s.pins=[];
  }
  const anchors=[];
  function junction(p,tolerance=.26){
    const near=[];
    for(const s of sections){
      const hit=project(p,s.points);
      if(hit.d<=tolerance)near.push([s,s.path.along(hit.index)]);
    }
    if(near.length<2)return;
    let anchor=anchors.find(a=>distance(a.point,p)<.34);
    if(!anchor){
      anchor={point:p,id:anchors.length};
      anchors.push(anchor);
    }
    for(const [s,u] of near){
      if(s.pins.some(q=>Math.abs(q.u-u)<.34))continue;
      const snapped=u<.34?0:u>s.path.total-.34?s.path.total:u;
      s.pins.push({u:snapped,anchor});
    }
  }
  for(const s of sections){
    const tolerance=s.id==='930.1'?.62:s.id==='osm.529057222'?.75:
      s.id==='563.0'||s.id==='912.0'?1.55:.26;
    junction(s.points[0],tolerance);
    junction(s.points.at(-1),tolerance);
  }
  for(const [id,part,k] of [[1012,0,153],[126,0,12],[1457,0,24],[1457,0,3],
    [145,1,111],[930,0,89],[491,0,65],[916,0,187]]){
    junction(council.get(id).geometry.paths[part][k]);
  }
  return anchors;
}

function stations(section,ground){
  const {path,pins,bridges}=section;
  const stops=[...pins];
  for(const u of [0,path.total])if(!pins.some(p=>p.u===u))stops.push({u});
  for(const b of bridges){
    const middle=(path.along(b.start.index)+path.along(b.end.index))/2;
    // Span in plan, independent of the GPS wiggles over the valley.
    let half=b.metres/2;
    for(let j=0;j<6;j++){
      const gap=b.metres-distance(path.at(middle-half),path.at(middle+half));
      half+=gap*.5;
    }
    b.lo=Math.max(0,middle-half);b.hi=Math.min(path.total,middle+half);
    if(stops.some(p=>p.u>b.lo&&p.u<b.hi))throw Error('Junction on bridge '+b.way);
    stops.push({u:b.lo,begin:b},{u:b.hi,end:b});
  }
  stops.sort((a,b)=>a.u-b.u);
  const rows=[];
  const add=({u,anchor,begin,end},point)=>{
    if(begin)begin.from=rows.length;
    if(end)end.to=rows.length;
    const xy=anchor?.point||point||path.at(u);
    const y=ground(xy);
    rows.push({u,xy,y,raw:y,anchor});
  };
  for(let i=0;i<stops.length;i++){
    const a=stops[i],b=stops[i+1];
    add(a);
    if(!b)continue;
    const span=b.u-a.u,step=a.begin?.way===484163269?1:a.begin?1.3:1.65;
    const n=Math.max(1,Math.ceil(span/step));
    for(let j=1;j<n;j++){
      const u=a.u+span*j/n;
      let xy;
      if(a.begin)xy=mix(path.at(a.u),path.at(b.u),j/n);
      else{
        const radius=Math.min(section.provisional?3.2:1.3,u-a.u,b.u-u);
        xy=mix(path.at(u),mix(path.at(u-radius),path.at(u+radius),.5),.42);
        for(const pin of [a,b])if(pin.anchor){
          const orig=path.at(pin.u);
          const w=1-Math.min(1,Math.abs(u-pin.u)/Math.min(5,span));
          xy[0]+=(pin.anchor.point[0]-orig[0])*w;
          xy[1]+=(pin.anchor.point[1]-orig[1])*w;
        }
      }
      add({u},xy);
    }
  }
  return rows;
}

function bridgeProfile(rows,b){
  const a=rows[b.from],z=rows[b.to],over=b.way===1331486738,swing=b.way===484163269;
  // Bare-earth LiDAR sees the stream under a deck. Use dry approaches to
  // estimate the landings. Allow headroom over Aratihi separately.
  const slope=Math.min(.16,Math.abs(a.raw-z.raw)/(b.hi-b.lo));
  const f=rows[Math.max(0,b.from-1)],l=rows[Math.min(rows.length-1,b.to+1)];
  let h0=Math.max(a.raw,f.raw-.3)+.15,h1=Math.max(z.raw,l.raw-.3)+.15;
  if(over){h0=Math.max(393.15,h0);h1=Math.max(393.05,h1)}
  if(swing){h0=a.raw+.12;h1=z.raw+.12}
  const limit=(b.hi-b.lo)*Math.max(.08,slope);
  h0=Math.max(h0,h1-limit);h1=Math.max(h1,h0-limit);
  for(let j=b.from;j<=b.to;j++){
    const t=(rows[j].u-a.u)/(z.u-a.u);
    rows[j].y=h0+(h1-h0)*t-(swing?1.05:0)*4*t*(1-t);
    rows[j].fixed=true;
  }
}

export function profile(s,ground){
  const rows=stations(s,ground);
  for(const b of s.bridges)bridgeProfile(rows,b);
  const sigma=s.style==='tech'?2.4:s.provisional?5:3.8;
  for(let i=0;i<rows.length;i++){
    const p=rows[i];
    if(p.anchor){p.fixed=true;continue}
    if(p.fixed)continue;
    let w=0,y=0;
    for(let j=Math.max(0,i-12);j<=Math.min(rows.length-1,i+12);j++){
      const r=rows[j],v=Math.exp(-.5*((p.u-r.u)/sigma)**2);
      w+=v;y+=v*(r.fixed?r.y:r.raw);
    }
    p.y=y/w;
  }
  // Blend measured intersections and decks smoothly into the approach.
  const cap=s.style==='shared'?.38:({2:.3,3:.38,4:.52,5:.66,6:.78}[s.grade]||.35);
  for(let j=1;j<rows.length;j++)rows[j].ds=distance(rows[j].xy,rows[j-1].xy);
  for(let pass=0;pass<22;pass++){
    for(let k=1;k<rows.length;k++){
      const j=pass%2?rows.length-k:k,a=rows[j-1],b=rows[j],dy=b.y-a.y;
      const delta=dy-bound(dy,-cap*b.ds,cap*b.ds);
      if(!a.fixed)a.y+=delta*(b.fixed?1:.5);
      if(!b.fixed)b.y-=delta*(a.fixed?1:.5);
    }
    if(pass<7)for(let j=1;j<rows.length-1;j++){
      const a=rows[j-1],b=rows[j],c=rows[j+1];
      if(!b.fixed)b.y+=.35*((a.y*c.ds+c.y*b.ds)/(b.ds+c.ds)-b.y);
    }
  }
  return rows.map(({xy,y,anchor})=>{
    const [x,z]=gamePoint(xy);
    return {x:Math.round(x*100),z:Math.round(z*100),y:Math.round(y*100),junction:anchor?.id};
  });
}
