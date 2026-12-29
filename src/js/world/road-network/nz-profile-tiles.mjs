import {profileDirection,profileHeight} from './nz-hill-profiles.mjs';

// NZP1. A whole OSM way belongs to one tile, even across cell and
// region boundaries. Decode into the hill-profile layout (millimetres)
// so matching and interpolation agree with the hand-checked routes.
export function decodeProfileTile(buffer){
  const bytes=new Uint8Array(buffer);
  let pos=4;
  const fail=()=>{throw Error('Invalid NZ pavement profiles')};
  if(bytes[0]!==78||bytes[1]!==90||bytes[2]!==80||bytes[3]!==49)fail();
  function read(){
    let value=0,factor=1;
    while(pos<bytes.length&&factor<=2**35){
      const digit=bytes[pos++];
      value+=(digit&127)*factor;
      if(digit<128)return value;
      factor*=128;
    }
    fail();
  }
  const signed=()=>{const v=read();return v%2?-(v+1)/2:v/2};
  const count=read(),rows=new Map();
  let id=0,x=0,z=0;
  for(let i=0;i<count;i++){
    id+=read();x+=signed();z+=signed();
    const endX=x+signed(),endZ=z+signed(),length=read(),n=read();
    if(!id||rows.has(id)||length<1||length>1e8||n<2||n>bytes.length-pos||
       n>length/400+2.01||Math.abs(n-1-length/400)>1.01)fail();
    const p=new Int32Array(6+n);
    p.set([x,z,endX,endZ,0,length]);
    let h=signed(),slope=0;
    for(let j=0;j<n;j++){
      if(j){slope+=signed();h+=slope}
      if(h< -20000||h>400000)fail();
      p[6+j]=10*h;
    }
    rows.set(id,p);
  }
  if(pos!==bytes.length)fail();
  return rows;
}

// Keep only the current window. An older transfer may still complete, but
// it cannot discard a newer window or install a partial tile on failure.
export function profileWindow(tiles,load,now=Date.now,timeout=3500){
  const cache=new Map(),retry=new Map();
  function get(url){
    if(cache.has(url))return cache.get(url);
    if(retry.get(url)>now())return null;
    let timer;
    const expiry=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Profile request timed out')),timeout);
    });
    const job=Promise.race([Promise.resolve().then(()=>load(url)),expiry])
      .finally(()=>clearTimeout(timer)).then(decodeProfileTile).catch(e=>{
      if(cache.get(url)===job){
        cache.delete(url);
        retry.set(url,now()+30000);
        console.warn('NZ road profiles',url,e.message);
      }
      return null;
    });
    cache.set(url,job);
    return job;
  }
  return async (x,z,radius)=>{
    const urls=new Set();
    for(const {b,url} of tiles){
      if(b[0]<=x+radius&&b[2]>=x-radius&&b[1]<=z+radius&&b[3]>=z-radius)urls.add(url);
    }
    for(const url of cache.keys())if(!urls.has(url))cache.delete(url);
    for(const url of retry.keys())if(!urls.has(url)||retry.get(url)<=now())retry.delete(url);
    const parts=await Promise.all([...urls].map(get));
    const profiles=new Map();
    for(const rows of parts)if(rows)for(const [id,p] of rows)profiles.set(id,p);
    return profiles;
  };
}

// Only a complete reassembled way can use the national distance axis.
// Keep the city's survey and seam controls fixed. The existing seam
// smoothing pass joins them to the replacement samples on the outside.
export function applyStitchedProfile(profile,road,P,cuts){
  const dir=profileDirection(profile,road,P);
  if(!dir)return;
  const length=P[4*road._end+3];
  const first=road.anchors.find(i=>cuts.has(i));
  let outside=cuts.get(first)===-1;
  const anchors=new Set(road.anchors);
  for(let i=road._start;i<=road._end;i++){
    if(cuts.has(i)){
      outside=cuts.get(i)===1;
      anchors.delete(i);
    }else if(outside){
      const u=P[4*i+3]/length;
      P[4*i+1]=profileHeight(profile,dir>0?u:1-u);
    }else anchors.delete(i);
  }
  if(anchors.size)road.profileAnchors=anchors;
}

// Keep authored bridge ramps, open cuts and survey overrides. The
// national road pack stores their relative offsets in centimetres.
// Distinct layers crossing in plan do not share a junction group.
export function* applyRoadProfiles(profiles,P,levels,owner,roads,joins,due){
  const active=[],targets=new Map();
  for(const road of roads){
    if(due?.())yield;
    if(road.profileAnchors){
      // Corrections to a national junction must stop at the next city cut.
      for(const i of road.anchors)if(!road.profileAnchors.has(i))targets.set(i,P[4*i+1]);
      active.push(road);
      continue;
    }
    if(road.structure||road.passage||road.fixedProfile||road.datum||road.scenic)continue;
    const p=profiles.get(road.id);
    if(!p)continue;
    const dir=profileDirection(p,road,P);
    if(!dir)continue;
    const length=P[4*road._end+3];
    // The Waikato repair is supported by a 1 m survey along this section.
    // Pin only the audited interval, and only when the installed profile
    // matches the corrected controls. Old or different maps stay unchanged.
    const audited=road.id===810653629&&p.length===879&&p[0]===189636&&p[1]===-278383&&
      p[2]===192542&&p[3]===-278755&&p[5]===348771&&p[106]===264900&&
      p[131]===246660&&p[156]===220000&&p[181]===189860&&p[206]===161870;
    if(audited)road.surveyed??=new Uint8Array(road._end-road._start+1);
    for(let i=road._start;i<=road._end;i++){
      const k=4*i,u=P[k+3]/length;
      P[k+1]=profileHeight(p,dir>0?u:1-u)+levels[i]*.01;
      if(audited){
        const station=(dir>0?u:1-u)*p[5]*.01;
        if(station>=340&&station<=852)road.surveyed[i-road._start]=1;
      }
    }
    road.roadProfile=true;
    active.push(road);
  }
  const at=i=>roads[owner[i]];
  const profiled=i=>!!(at(i).roadProfile||at(i).profileAnchors?.has(i));
  const end=(i,r)=>i===r._start||i===r._end;
  // An unsurveyed deck, building passage or short missing way can be
  // surrounded by surveyed pavement. Anchor both ends before fitting
  // the structure so a coarse terrain pixel cannot pull the approaches
  // up a hillside. Keep the original rise and the bridge clearance pass.
  for(const road of roads){
    if(due?.())yield;
    if(road.roadProfile||road.datum||road.fixedProfile||road.scenic||road.surveyed||
       road.structure<0||road.openApproach||!road.anchors.length)continue;
    const a=road._start,b=road._end,length=P[4*b+3];
    if(!length||length>180&&road.structure!==1||road.anchors.some(i=>i!==a&&i!==b&&joins.has(i)))continue;
    const ground=i=>{
      const group=joins.get(i);
      if(!group)return;
      // At a fork on a viaduct, preserve the common deck height. The
      // other end can still use its measured connection to dry land.
      if(road.structure===1&&length<=180&&group.every(j=>at(j).structure===1))return P[4*i+1]-levels[i]*.01;
      if(group.some(j=>j!==i&&!profiled(j)))return;
      const k=group.find(j=>j!==i);
      if(k!=null)return P[4*k+1]-levels[i]*.01;
    };
    const left=ground(a),right=ground(b);
    const cap=road.structure===1?(road.rank===0?.095:.15):.27;
    if(left==null||right==null||Math.abs(left-right)>length*cap)continue;
    if(Math.abs(P[4*a+1]-levels[a]*.01-left)<.5&&Math.abs(P[4*b+1]-levels[b]*.01-right)<.5)continue;
    for(let i=a;i<=b;i++)P[4*i+1]=left+(right-left)*P[4*i+3]/length+levels[i]*.01;
    if(road.gRef!=null)road.gRef=Math.max(left,right);
  }
  for(const road of active){
    if(due?.())yield;
    for(const i of road.anchors){
      const group=joins.get(i);
      if(!group||targets.has(i))continue;
      // At the boundary of a measured area, hold the untouched arm.
      // Within the area use the through carriageway as the reference.
      const reference=group.reduce((best,k)=>{
        const a=at(best),b=at(k);
        if(profiled(best)!==profiled(k))return profiled(best)?k:best;
        if(a.rank!==b.rank)return b.rank<a.rank?k:best;
        if(end(best,a)!==end(k,b))return end(best,a)?k:best;
        return b.id<a.id?k:best;
      });
      for(const k of group)if(profiled(k))targets.set(k,P[4*reference+1]);
    }
  }
  const distance=i=>P[4*i+3];
  const taper=(d,change)=>{
    const f=Math.min(1,d/Math.max(24,Math.min(300,Math.abs(change)*18)));
    return 1-f*f*(3-2*f);
  };
  for(const road of active){
    if(due?.())yield;
    const pins=road.anchors.filter(i=>targets.has(i));
    if(!pins.length)continue;
    // Compute both changes before writing any heights. For a very short
    // connector interpolate between its two pins, with no middle spike.
    const change=pins.map(i=>targets.get(i)-P[4*i+1]);
    let right=0;
    for(let k=road._start;k<=road._end;k++){
      if(k===pins[right]){
        P[4*k+1]=targets.get(k);right++;continue;
      }
      const left=right-1;
      const a=left<0?0:change[left],b=change[right]??0;
      if(!a&&!b)continue;
      const l=left<0?Infinity:distance(k)-distance(pins[left]);
      const r=right>=pins.length?Infinity:distance(pins[right])-distance(k);
      const wl=taper(l,a),wr=taper(r,b);
      if(!wl&&!wr)continue;
      const share=wl&&wr?l/(l+r||1):wr?1:0;
      P[4*k+1]+=a*wl*(1-wr*share)+b*wr*(1-wl*(1-share));
    }
  }
}
