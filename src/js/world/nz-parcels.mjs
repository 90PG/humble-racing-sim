// Final road triangles and sidewalks are shared by all façades in a tile.
// A local 16 m index keeps clearance checks independent of city density.
const cell=v=>Math.floor(v/16);
const key=(x,z)=>x*131072+z;

function inside(x,z,ring){
  let odd=false;
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    if((ring[i+1]>z)!==(ring[j+1]>z)&&
        x<(ring[j]-ring[i])*(z-ring[i+1])/(ring[j+1]-ring[i+1])+ring[i])odd=!odd;
  }
  return odd;
}

// Local vertical references may differ between a coarse regional DEM and
// the LiDAR survey. Keep a measured floor where the two surfaces agree.
export function nzHouseDatum(home,terrain){
  const base=terrain(home.x,home.z);
  if(!Number.isFinite(home.ground))return base;
  const tolerance=Math.min(2.5,.68+(home.relief||0)*.65);
  return Math.abs(base-home.ground)<=tolerance?home.ground:base;
}

function distance2(x,z,ax,az,bx,bz){
  const u=x-ax,v=z-az,a=bx-ax,b=bz-az;
  const t=Math.max(0,Math.min(1,(u*a+v*b)/(a*a+b*b||1)));
  return (u-a*t)**2+(v-b*t)**2;
}

function gap(x,z,ring){
  if(inside(x,z,ring))return 0;
  let best=Infinity;
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    best=Math.min(best,distance2(x,z,ring[j],ring[j+1],ring[i],ring[i+1]));
  }
  return Math.sqrt(best);
}

// Interpolate the measured bare-earth fall along the closest edge. Even
// in deep cuttings a graded street cannot substitute for the house pad.
function siteHeight(home,x,z){
  const {ring,site}=home;
  if(!Array.isArray(site)||site.length*2!==ring.length)return null;
  let nearest=Infinity,level=null;
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    const u=x-ring[j],v=z-ring[j+1],a=ring[i]-ring[j],b=ring[i+1]-ring[j+1];
    const t=Math.max(0,Math.min(1,(u*a+v*b)/(a*a+b*b||1)));
    const d=(u-a*t)**2+(v-b*t)**2;
    if(d>=nearest)continue;
    const h=site[j/2]*(1-t)+site[i/2]*t;
    if(!Number.isFinite(h)||Math.abs(h)>12)continue;
    nearest=d;level=h;
  }
  return level;
}

// Contain every correction on its lot. The nearest valid outline wins,
// including across a streaming boundary. Preserve paths and landmarks.
export function nzHouseBeds(index,terrain,excluded){
  const datums=new Map();
  return (x,z,y,roadDistance=Infinity)=>{
    let cut=0,nearest=Infinity,owner=null;
    for(const {home,radius} of index.lots(x,z)){
      if(!home||!Number.isFinite(home.ground)||(x-home.x)**2+(z-home.z)**2>(radius+3.5)**2)continue;
      if(!datums.has(home))datums.set(home,excluded(home.x,home.z)?Infinity:nzHouseDatum(home,terrain));
      const base=datums.get(home),rise=y-base;
      if(!Number.isFinite(base)||rise<.1&&!home.site)continue;
      const u=x-home.x,v=z-home.z,dist=gap(u,v,home.ring);
      if(dist>=3.5||dist>nearest||dist===nearest&&home.id>=owner)continue;
      const fall=siteHeight(home,u,v);
      // On the uphill side keep the finished floor above the garden.
      // Downslope, restore an erased bench only where the DEM supports it.
      const low=fall==null?-Infinity:Math.min(.045,fall-.09);
      const target=Math.min(.045,Math.max(low,rise));
      const t=Math.max(0,(dist-1.25)/2.25);
      const correction=Math.max(-3.8,Math.min(2.65,rise-target));
      if(correction<0&&fall==null)continue;
      const blend=Math.min(1,Math.max(0,(roadDistance-1.1)/2.5));
      cut=(1-t*t*(3-2*t))*blend*correction;
      nearest=dist;owner=home.id;
    }
    if(cut)for(const path of index.paths(x,z)){
      for(let i=1;i<path.length-2;i+=2){
        const dx=path[i+2]-path[i],dz=path[i+3]-path[i+1],a=x-path[i],b=z-path[i+1];
        const t=Math.max(0,Math.min(1,(a*dx+b*dz)/(dx*dx+dz*dz||1)));
        if((a-dx*t)**2+(b-dz*t)**2<(path[0]+.4)**2)return y;
      }
    }
    return y-cut;
  };
}

export function nzParcelSpace(triangleHitsBox,outerWidth){
  const grid=new Map();
  function add(ax,az,bx,bz,cx,cz){
    const tri=[ax,az,bx,bz,cx,cz];
    for(let i=cell(Math.min(ax,bx,cx));i<=cell(Math.max(ax,bx,cx));i++){
      for(let j=cell(Math.min(az,bz,cz));j<=cell(Math.max(az,bz,cz));j++){
        const id=key(i,j);
        let rows=grid.get(id);
        if(!rows)grid.set(id,rows=[]);
        rows.push(tri);
      }
    }
  }
  function section(a,b){
    const u=-outerWidth(a,-1),v=outerWidth(a,1),p=-outerWidth(b,-1),q=outerWidth(b,1);
    const ax=a.p.x+a.r.x*u,az=a.p.z+a.r.z*u,bx=a.p.x+a.r.x*v,bz=a.p.z+a.r.z*v;
    const cx=b.p.x+b.r.x*p,cz=b.p.z+b.r.z*p,dx=b.p.x+b.r.x*q,dz=b.p.z+b.r.z*q;
    add(ax,az,cx,cz,bx,bz);add(bx,bz,cx,cz,dx,dz);
  }
  const seen=new Set();
  function road(a,b){
    const patch=a.patch;
    if(patch){
      if(seen.has(patch))return;
      seen.add(patch);
      const {x,z}=patch.center;
      for(const row of [patch.asphalt,patch.shoulder,patch.island])if(row){
        for(let i=0;i<row.length;i+=9)add(x+row[i],z+row[i+2],x+row[i+3],z+row[i+5],x+row[i+6],z+row[i+8]);
      }
    }else{
      let prev=a;
      for(const p of a.between?.(b)||[]){section(prev,p);prev=p}
      section(prev,b);
    }
  }

  // Test the surveyed polygon itself. Padding a rotated edge by a walk's
  // radius creates square end caps that erase nearby but disjoint houses.
  // Include fully contained roads and path ends on concave lots, too.
  function footprint(index,home){
    const {x,z,ring}=home;
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(let i=0;i<ring.length;i+=2){
      left=Math.min(left,x+ring[i]);right=Math.max(right,x+ring[i]);
      top=Math.min(top,z+ring[i+1]);bottom=Math.max(bottom,z+ring[i+1]);
    }
    const walks=new Set();
    for(let i=cell(left);i<=cell(right);i++)for(let j=cell(top);j<=cell(bottom);j++){
      for(const path of index.paths(i*16+8,j*16+8))walks.add(path);
      for(const tri of grid.get(key(i,j))||[]){
        const [ax,az,bx,bz,cx,cz]=tri;
        if(Math.max(ax,bx,cx)<left||Math.min(ax,bx,cx)>right||
           Math.max(az,bz,cz)<top||Math.min(az,bz,cz)>bottom)continue;
        if(inside(ax-x,az-z,ring))return 'road';
        for(let a=0,b=ring.length-2;a<ring.length;b=a,a+=2){
          const dx=ring[a]-ring[b],dz=ring[a+1]-ring[b+1],length=Math.hypot(dx,dz);
          if(!length)continue;
          const u=x+(ring[a]+ring[b])*.5,v=z+(ring[a+1]+ring[b+1])*.5;
          const c=dx/length,s=dz/length;
          if(triangleHitsBox((ax-u)*c+(az-v)*s,(az-v)*c-(ax-u)*s,
              (bx-u)*c+(bz-v)*s,(bz-v)*c-(bx-u)*s,
              (cx-u)*c+(cz-v)*s,(cz-v)*c-(cx-u)*s,length*.5,.0001))return 'road';
        }
      }
    }
    for(const path of walks)for(let i=1;i<path.length-2;i+=2){
      const ax=path[i],az=path[i+1],bx=path[i+2],bz=path[i+3],r=path[0];
      if(Math.max(ax,bx)+r<left||Math.min(ax,bx)-r>right||
         Math.max(az,bz)+r<top||Math.min(az,bz)-r>bottom)continue;
      if(gap(ax-x,az-z,ring)<=r||gap(bx-x,bz-z,ring)<=r)return 'walk';
      for(let a=0,b=ring.length-2;a<ring.length;b=a,a+=2){
        const u=x+ring[a],v=z+ring[a+1],p=x+ring[b],q=z+ring[b+1];
        if(distance2(u,v,ax,az,bx,bz)<=r*r)return 'walk';
        const det=(p-u)*(bz-az)-(q-v)*(bx-ax);
        if(Math.abs(det)<1e-10)continue;
        const t=((ax-u)*(bz-az)-(az-v)*(bx-ax))/det;
        const k=((ax-u)*(q-v)-(az-v)*(p-u))/det;
        if(t>=0&&t<=1&&k>=0&&k<=1)return 'walk';
      }
    }
    return null;
  }

  function obstacle(index,owner,x,z,along,w,d,paving=false){
    const c=along.x,s=-along.y,radius=Math.hypot(w,d);
    const hits=(ax,az,bx,bz,cx,cz,width=w,depth=d)=>{
      ax-=x;az-=z;bx-=x;bz-=z;cx-=x;cz-=z;
      return triangleHitsBox(ax*c-az*s,ax*s+az*c,bx*c-bz*s,bx*s+bz*c,cx*c-cz*s,cx*s+cz*c,width,depth);
    };
    for(let i=cell(x-radius);i<=cell(x+radius);i++)for(let j=cell(z-radius);j<=cell(z+radius);j++){
      const rows=grid.get(key(i,j));
      if(rows)for(const tri of rows)if(hits(...tri))return 'road';
    }
    if(!index)return null;
    for(const path of index.paths(x,z)){
      const buffer=path[0];
      for(let i=1;i<path.length-2;i+=2){
        if(hits(path[i],path[i+1],path[i+2],path[i+3],path[i],path[i+1],w+buffer,d+buffer))return 'walk';
      }
    }
    const nearby=index.driveways?.(x,z)||[];
    const self=paving&&nearby.find(r=>r.home===owner);
    if(paving&&!self)return 'driveway';
    for(const drive of nearby){
      if(drive.home===owner)continue;
      if(self&&(self.rank>drive.rank||self.rank===drive.rank&&owner.id<drive.home.id))continue;
      const path=drive.points;
      for(let i=0;i<path.length-2;i+=2){
        if(hits(path[i],path[i+1],path[i+2],path[i+3],path[i],path[i+1],w+1.26,d+1.26))return 'driveway';
      }
    }
    for(const lot of index.lots(x,z)){
      if(lot.home===owner)continue;
      const dx=x-lot.x,dz=z-lot.z;
      // With no parcel polygon, meet midway in a narrow side yard.
      // This leaves clearance for the eaves on both facades, including
      // across tile boundaries. Shared access has its own test above.
      const reach=owner&&!paving?Math.max(2.5,2*d+.4):0;
      if(dx*dx+dz*dz>(lot.radius+radius+reach)**2)continue;
      if(!lot.ring){
        if(dx*dx+dz*dz<=(lot.radius+radius)**2)return 'building';
        continue;
      }
      const {ring}=lot;
      if(inside(dx,dz,ring))return 'building';
      if(owner?.ring&&!paving){
        for(const u of [-w,0,w])for(const v of [-d,d]){
          const a=x+c*u+s*v,b=z-s*u+c*v;
          const dist=gap(a-lot.x,b-lot.z,ring);
          if(dist<gap(a-owner.x,b-owner.z,owner.ring)+.035)return 'yard';
        }
      }
      for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
        const ax=lot.x+ring[i],az=lot.z+ring[i+1];
        if(hits(ax,az,lot.x+ring[j],lot.z+ring[j+1],ax,az))return 'building';
      }
    }
    return null;
  }
  return {road,footprint,obstacle,clear:(...args)=>!obstacle(...args)};
}
