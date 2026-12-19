// Physics owns no scene objects. A window is shared until its last seat
// moves away. Keep the previous set usable during an asynchronous handoff.
const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const covers=({x,z,reach},[l,t,r,b])=>x-reach<=l&&z-reach<=t&&x+reach>=r&&z+reach>=b;

export function roadWindowRequests(players,{seconds=5,margin=440,reach=1450,padding=750}={}){
  const groups=[],seen=new Set();
  for(const {seat,x,z,vx=0,vz=0} of [...players].sort((a,b)=>a.seat-b.seat)){
    if(!Number.isInteger(seat)||seen.has(seat))throw Error('Invalid road seat');
    if(![x,z,vx,vz].every(Number.isFinite))throw Error('Invalid road position');
    seen.add(seat);
    const endX=x+vx*seconds,endZ=z+vz*seconds;
    let bounds=[Math.min(x,endX)-margin,Math.min(z,endZ)-margin,Math.max(x,endX)+margin,Math.max(z,endZ)+margin];
    const seats=[seat];
    // Coalesce overlapping corridors, including chains, without letting
    // four distant cars stretch one high-detail grid across the region.
    for(let i=groups.length-1;i>=0;i--){
      const other=groups[i],b=union(other.bounds,bounds);
      if(b[2]-b[0]>2*reach-300||b[3]-b[1]>2*reach-300)continue;
      bounds=b;
      seats.push(...other.seats);
      groups.splice(i,1);
    }
    const size=Math.max(reach,(bounds[2]-bounds[0])/2,(bounds[3]-bounds[1])/2);
    groups.push({x:(bounds[0]+bounds[2])/2,z:(bounds[1]+bounds[3])/2,
      reach:size,radius:size+padding,bounds,seats:seats.sort((a,b)=>a-b)});
  }
  return groups.sort((a,b)=>a.seats[0]-b.seats[0]);
}

export function createRoadWindows({load,release=()=>{},...options}){
  let active=new Map(),pending=null,serial=0;
  const pool=new Set();
  function dropUnused(){
    const retained=new Set([...active.values(),...pending?.seats.values()||[]]);
    for(const item of pool){
      if(retained.has(item))continue;
      pool.delete(item);
      if(item.data!=null)release(item.data);
    }
  }
  function start(plan){
    const item={plan,id:++serial};
    const current=()=>pool.has(item);
    pool.add(item);
    item.ready=Promise.resolve().then(()=>load({...plan,id:item.id},current)).then(data=>{
      if(!current()){
        if(data!=null)release(data);
        return;
      }
      if(data==null)throw Error('No usable road window');
      item.data=data;
    });
    return item;
  }
  function update(players){
    const seats=new Map();
    for(const plan of roadWindowRequests(players,options)){
      let best,dist=Infinity;
      for(const item of pool){
        if(!covers(item.plan,plan.bounds))continue;
        const d=Math.hypot(item.plan.x-plan.x,item.plan.z-plan.z);
        if(d<dist){dist=d;best=item}
      }
      const item=best||start(plan);
      for(const seat of plan.seats)seats.set(seat,item);
    }
    const same=old=>seats.size===old.size&&[...seats].every(([s,i])=>old.get(s)===i);
    if(pending&&same(pending.seats))return pending.ready;
    if(same(active)){
      pending=null;
      dropUnused();
      return Promise.resolve(true);
    }
    const request=pending={seats};
    dropUnused();
    request.ready=Promise.all([...new Set(seats.values())].map(i=>i.ready)).then(()=>{
      if(pending!==request)return false;
      active=seats;
      pending=null;
      dropUnused();
      return true;
    },error=>{
      if(pending!==request)return false;
      pending=null;
      dropUnused();
      throw error;
    });
    return request.ready;
  }
  function stats(){
    const counts=new Map();
    for(const item of active.values())counts.set(item,(counts.get(item)||0)+1);
    return {count:counts.size,references:[...counts.values()],pending:!!pending,resident:pool.size};
  }
  return {update,stats,get:seat=>active.get(seat)?.data??null,
    values:()=>[...new Set(active.values())].map(item=>item.data),
    clear(){pending=null;active.clear();dropUnused()}};
}

// Resolve a small patch of static contacts on demand. Match the existing
// collision world's 8 m key, including negative z and straddling segments.
export function roadStaticGrid(collect,cell=8){
  const cells=new Map(),span=8;
  function load(ix,iz){
    const left=Math.floor(ix/span)*span,top=Math.floor(iz/span)*span;
    for(let a=left;a<left+span;a++)for(let b=top;b<top+span;b++)cells.set(a*65536+b,[]);
    const half=span*cell*.5;
    const obstacles=collect(left*cell+half,top*cell+half,half);
    for(const o of obstacles){
      const dx=o.r+3+Math.abs(o.rail?.x||0),dz=o.r+3+Math.abs(o.rail?.z||0);
      const l=Math.max(left,Math.floor((o.face?o.lo[0]-4:o.x-dx)/cell));
      const t=Math.max(top,Math.floor((o.face?o.lo[2]-4:o.z-dz)/cell));
      const r=Math.min(left+span-1,Math.floor((o.face?o.hi[0]+4:o.x+dx)/cell));
      const b=Math.min(top+span-1,Math.floor((o.face?o.hi[2]+4:o.z+dz)/cell));
      for(let i=l;i<=r;i++)for(let j=t;j<=b;j++)cells.get(i*65536+j).push(o);
    }
  }
  return {
    get size(){return cells.size},
    get(key){
      if(!cells.has(key)){
        const ix=Math.round(key/65536);
        load(ix,key-ix*65536);
      }
      return cells.get(key);
    },
    near(x,z){return this.get(Math.floor(x/cell)*65536+Math.floor(z/cell))},
    clear(){cells.clear()}
  };
}
