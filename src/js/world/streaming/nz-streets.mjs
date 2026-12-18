// The national OSM layer is independent of the much smaller LINZ survey areas.
// Positions are metres in the road frame. Each pole belongs to exactly one tile.
const key=(i,j)=>(i+65536)*131072+j;
const radians=Math.PI/180;
const special=new Set(['emergency','runway','bridge','bus_priority','cyclist_crossing','crossing_only']);

// Direction follows the imported road, including normalized oneway=-1 ways.
// Keep numeric limits packed. Avoid retaining a JS array per national road.
export function nzTrafficIndex(data){
  if(!data)return null;
  if(data.format!=='NZTR1'||![data.limits,data.stops,data.turns].every(Array.isArray))
    throw new Error('Invalid NZ traffic package');
  const caps=new Map(),stops=new Map(),turns=new Map(),chains=new Map(),lanes=new Map();
  for(const [id,dir,...masks] of data.lanes||[]){
    if(!Number.isSafeInteger(id)||id<=0||Math.abs(dir)!==1||!masks.length||masks.length>12||
      masks.some(v=>!Number.isInteger(v)||v<0||v>7))throw new Error('Invalid NZ lane permissions');
    lanes.set(id*dir,masks);
  }
  for(const [id,forward,back] of data.limits){
    if(!Number.isSafeInteger(id)||![forward,back].every(v=>Number.isInteger(v)&&v>=-1&&v<=110))
      throw new Error('Invalid NZ directional speed');
    caps.set(id,forward+1+((back+1)<<8));
  }
  function add(index,id,value){
    if(!index.has(id))index.set(id,[]);
    index.get(id).push(value);
  }
  for(const [id,x,z,dir,stop] of data.stops)add(stops,id,{x,z,dir,stop});
  for(const [from,to,only,x,z] of data.turns)add(turns,from,{to,only,x,z});
  for(const [only,...ways] of data.chains||[]){
    // A mandatory manoeuvre has to take each intermediate way as well.
    for(let k=only?1:ways.length-1;k<ways.length;k++)
      add(chains,ways[k-1],{via:ways.slice(0,k-1),to:ways[k],only});
  }
  return {
    stops,
    lanes(id,dir){return lanes.get(id*dir)},
    limit(id,dir){
      const pair=caps.get(id);
      return pair==null?0:((dir<0?pair>>8:pair)&255)-1;
    },
    allows(from,to,point,history=[]){
      let required=false,allowed=false;
      if(from!==to)for(const rule of chains.get(from)||[]){
        if(!rule.via.every((id,i)=>history[history.length-rule.via.length+i]===id))continue;
        if(rule.only){required=true;if(rule.to===to)allowed=true}
        else if(rule.to===to)return false;
      }
      if(required&&!allowed)return false;
      required=allowed=false;
      for(const rule of turns.get(from)||[]){
        if((rule.x-point.x)**2+(rule.z-point.z)**2>5.5**2)continue;
        if(rule.only){required=true;if(rule.to===to)allowed=true}
        else if(rule.to===to)return false;
      }
      return !required||allowed;
    },
  };
}

export function nzStreetIndex(pack,size=160){
  if(pack?.format!=='NZST1'||!Array.isArray(pack.lamps)||!Array.isArray(pack.signals))
    throw new Error('Invalid NZ street package');
  const lights=new Map(),nodes=new Map(),ids=new Set(),positions=new Set();
  function add(map,x,z,row){
    const k=key(Math.floor(x/size),Math.floor(z/size));
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(row);
  }
  for(const row of pack.lamps){
    if(!Array.isArray(row))continue;
    const [id,x,z,h]=row;
    if(!Number.isSafeInteger(id)||ids.has(id)||![x,z,h].every(Number.isFinite)||h<0||h>24||h&&h<2.5)continue;
    const xy=x+','+z;
    if(positions.has(xy))continue;
    ids.add(id);positions.add(xy);
    add(lights,x,z,[x,z,h]);
  }
  const count=ids.size;
  ids.clear();
  for(const row of pack.signals){
    if(!Array.isArray(row))continue;
    const [id,x,z,flags,type,direction,links,controller,axes]=row;
    if(!Number.isSafeInteger(id)||ids.has(id)||![x,z].every(Number.isFinite)||!Number.isSafeInteger(controller)
       ||!Number.isInteger(axes)||axes<0||!Array.isArray(links)||!(flags&3))continue;
    ids.add(id);
    const roads=links.filter(l=>Array.isArray(l)&&Number.isSafeInteger(l[0])&&Number.isFinite(l[1])
      &&Number.isInteger(l[2])&&l[2]>=-1&&l[2]<axes);
    if(!roads.length)continue;
    const vehicle=!!(flags&1)&&!special.has(type),walk=!!(flags&2);
    if(vehicle||walk)add(nodes,x,z,{id,x,z,vehicle,walk,type,direction,roads,controller,axes});
  }
  for(const row of pack.signs||[]){
    if(!Array.isArray(row))continue;
    const [id,x,z,sign,limit,,links,bearing]=row;
    if(!Number.isSafeInteger(id)||![x,z].every(Number.isFinite)||!Array.isArray(links)
       ||!['stop','give_way','speed'].includes(sign)
       ||sign==='speed'&&(!Number.isInteger(limit)||limit<5||limit>110))continue;
    const roads=links.filter(l=>Array.isArray(l)&&Number.isSafeInteger(l[0])&&Number.isFinite(l[1]));
    if(roads.length)add(nodes,x,z,{id,x,z,sign,limit,roads});
    else if(sign==='speed'&&Number.isFinite(bearing)&&bearing>=0&&bearing<360)
      add(nodes,x,z,{id,x,z,sign,limit,roads,bearing});
  }
  if(pack.stats?.streetLamps&&!count)throw new Error('NZ street package has no usable lamps');
  return {
    count,stats:pack.stats,traffic:nzTrafficIndex(pack.traffic),
    lamps:(i,j)=>lights.get(key(i,j))||[],
    nodes:(i,j)=>nodes.get(key(i,j))||[],
    near(i,j){
      const rows=[];
      for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
        for(const node of nodes.get(key(a,b))||[]){
          if(node.x>=i*size-36&&node.z>=j*size-36&&node.x<(i+1)*size+36&&node.z<(j+1)*size+36)
            rows.push(node);
        }
      }
      return rows;
    }
  };
}

// 0 red, 1 amber, 2 green. Shared controller and simulation time keep both
// sides of a tile boundary in step. These timings are simulated, not OSM data.
export function nzSignalState(head,seconds){
  const {controller,axes,phase,walk,ramp}=head;
  const time=seconds+controller%127;
  if(ramp&&!walk)return time%8<1.8?2:0;
  const n=Math.max(1,axes),t=time%(n*23+11);
  if(walk)return t>=n*23&&t<n*23+8?2:0;
  const local=t-phase*23;
  return local<0||local>=21?0:local>=18?1:2;
}

// Find a matching game road by OSM way ID, never by its proximity alone.
// Use the final section width and check every adjacent road before placing a pole.
export function nzSignalSites(index,tile,{segments,clear,outer},size=160){
  const sites=[],taken=[];
  const priority=n=>n.sign?2:n.vehicle?0:1;
  const candidates=index.near(tile.ix,tile.iz).sort((a,b)=>priority(a)-priority(b)||a.id-b.id);
  for(const node of candidates){
    const lines=segments(node.x,node.z),done=[];
    if(node.bearing!=null){
      // Keep the post at its mapped location and only use the nearby
      // pavement for a ground check. Never infer a traffic rule from it.
      const {x,z,id,sign,limit}=node,yaw=(180-node.bearing)*radians;
      if(!clear(x,z,lines)||taken.some(p=>(p.x-x)**2+(p.z-z)**2<1.1**2))continue;
      let best=16,y;
      for(const {a,b} of lines){
        const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,len=Math.hypot(dx,dz);
        if(len<.1||Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw))<len*.8)continue;
        const u=Math.max(0,Math.min(1,((x-a.p.x)*dx+(z-a.p.z)*dz)/(len*len)));
        const distance=Math.hypot(x-a.p.x-u*dx,z-a.p.z-u*dz);
        if(distance<best){best=distance;y=a.p.y+u*(b.p.y-a.p.y)}
      }
      if(y==null)continue;
      const site={id,x,z,y,yaw,sign,limit};
      taken.push(site);
      if(Math.floor(x/size)===tile.ix&&Math.floor(z/size)===tile.iz)sites.push(site);
      continue;
    }
    for(const [way,angle,phase] of node.roads){
      const vx=Math.sin(angle*radians),vz=Math.cos(angle*radians);
      let best=5.5,match;
      for(const {a,b,id} of lines){
        if(id!==way)continue;
        const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,len=Math.hypot(dx,dz);
        if(len<.1||Math.abs(dx*vx+dz*vz)<len*.62)continue;
        const u=Math.max(0,Math.min(1,((node.x-a.p.x)*dx+(node.z-a.p.z)*dz)/(len*len)));
        const x=a.p.x+u*dx,z=a.p.z+u*dz,error=Math.hypot(node.x-x,node.z-z);
        if(error>=best)continue;
        best=error;
        const sign=dx*vx+dz*vz>0?1:-1;
        match={x,z,fx:dx/len*sign,fz:dz/len*sign,
          y:a.p.y+u*(b.p.y-a.p.y),width:outer(a)*(1-u)+outer(b)*u};
      }
      if(!match)continue;
      const {x,z,fx,fz,y,width}=match;
      if(done.some(d=>d.fx*fx+d.fz*fz>.91))continue;
      done.push(match);
      function place(walk,side){
        // A centre-of-junction signal needs a setback on the incoming arm.
        const start=walk?0:node.roads.length>2?Math.max(6,width+1.5):.5;
        for(const back of walk?[0,1.2,-1.2]:[0,2,4,7,10,13]){
          const along=start+back,offset=side*(width+(node.sign?.85:.48));
          const sx=x-fx*along,sz=z-fz*along,px=sx+fz*offset,pz=sz-fx*offset;
          if(Math.hypot(px-node.x,pz-node.z)>32||taken.some(p=>(p.x-px)**2+(p.z-pz)**2<1.1**2)
            ||!clear(px,pz,lines))continue;
          const site={id:node.id,x:px,z:pz,sx,sz,y,fx,fz,way,phase,walk,sign:node.sign,limit:node.limit,ramp:node.type==='ramp_meter',
            yaw:walk?Math.atan2(-fz*side,fx*side):Math.atan2(-fx,-fz),
            controller:node.controller,axes:node.axes};
          taken.push(site);
          if(Math.floor(px/size)===tile.ix&&Math.floor(pz/size)===tile.iz)sites.push(site);
          return;
        }
      }
      if(node.sign||node.vehicle&&phase>=0)place(false,1);
      if(node.walk&&done.length===1){place(true,1);place(true,-1)}
    }
  }
  return sites;
}

// The automatic driver sees only heads actually built for its current track.
// Maintain a way index on tile attach/detach instead of scanning the entire
// city, or trying to stop for a signal on a parallel carriageway.
export function nzAttachStops(track,heads){
  const stops=track.signalStops??=new Map();
  for(const head of heads){
    if(head.walk||head.sign)continue;
    if(!stops.has(head.way))stops.set(head.way,new Set());
    stops.get(head.way).add(head);
  }
  return ()=>{
    for(const head of heads){
      const set=stops.get(head.way);
      if(set?.delete(head)&&!set.size)stops.delete(head.way);
    }
  };
}

export function nzSignalDistance(track,nav,car,seconds){
  const {route,cum,ptr=0}=nav,{samples,roads,signalStops}=track;
  if(!signalStops?.size||!route?.length)return Infinity;
  const {x,z}=car.position;
  // Project the car onto the two segments bracketing the navigation pointer.
  // Using a rounded sample alone can shift the stop by half a block.
  let progress=cum[ptr],nearest=Infinity,answer=Infinity;
  for(let i=Math.max(0,ptr-1);i<=ptr&&i+1<route.length;i++){
    const a=samples[route[i]].p,b=samples[route[i+1]].p,dx=b.x-a.x,dz=b.z-a.z;
    const k=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const d=(x-a.x-dx*k)**2+(z-a.z-dz*k)**2;
    if(d<nearest){progress=cum[i]+(cum[i+1]-cum[i])*k;nearest=d}
  }
  for(let i=Math.max(0,ptr-1);i+1<route.length&&cum[i]-progress<175;i++){
    const a=samples[route[i]],b=samples[route[i+1]];
    if(a.road!==b.road||a.deck||a.level<-.8)continue;
    const controls=signalStops.get(roads[a.road].id);
    if(!controls)continue;
    const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,len=Math.hypot(dx,dz);
    if(len<.1)continue;
    for(const h of controls){
      if(dx*h.fx+dz*h.fz<len*.7)continue;
      const along=((h.sx-a.p.x)*dx+(h.sz-a.p.z)*dz)/len;
      if(along<-.4||along>len+.4||Math.abs((h.sx-a.p.x)*dz-(h.sz-a.p.z)*dx)>len*2.5)continue;
      const distance=cum[i]+along/len*(cum[i+1]-cum[i])-progress;
      if(distance<.1||distance>=answer)continue;
      const state=nzSignalState(h,seconds);
      if(state===2||state===1&&distance<car.speed**2/9+3)continue;
      answer=distance;
    }
  }
  return answer;
}
