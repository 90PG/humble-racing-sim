// Keep construction geometry out of the drivable graph and its route planner.
let nzWorksIndex;
function nzWorksNear(x,z){
  if(game.track.nation!=='nz')return;
  if(!nzWorksIndex){
    nzWorksIndex=new Map();
    for(const way of NZ_PATH_WORKS){
      let prev,station=0;
      for(const [lon,lat] of way.points){
        const [u,n]=nationGeoToAeqd(lon,lat,NZ_AEQ),v=-n;
        if(prev){
          const [a,b]=prev,len=Math.hypot(u-a,v-b);
          if(len<.01)continue;
          const s={a,b,u,v,len,station,dx:(u-a)/len,dz:(v-b)/len,way};
          station+=len;
          for(let i=Math.floor((Math.min(a,u)-12)/TILE);i<=Math.floor((Math.max(a,u)+12)/TILE);i++)
            for(let j=Math.floor((Math.min(b,v)-12)/TILE);j<=Math.floor((Math.max(b,v)+12)/TILE);j++){
              const key=tileKey(i,j);
              if(!nzWorksIndex.has(key))nzWorksIndex.set(key,[]);
              nzWorksIndex.get(key).push(s);
            }
        }
        prev=[u,v];
      }
    }
  }
  return nzWorksIndex.get(tileKey(Math.floor(x/TILE),Math.floor(z/TILE)));
}
function nzWorksLabel(){
  const {x,z}=game.car.position,segments=nzWorksNear(x,z);
  if(!segments)return '';
  let near=10,kind;
  for(const s of segments){
    if(s.way.elevated)continue;
    const d=clamp((x-s.a)*s.dx+(z-s.b)*s.dz,0,s.len);
    const dist=Math.hypot(x-s.a-d*s.dx,z-s.b-d*s.dz);
    if(dist<near){near=dist;kind=s.way.kind}
  }
  if(!kind)return '';
  const ground=tileHeightAt(x,z);
  if(ground==null||Math.abs(game.car.refY-ground)>2)return '';
  const sample=game.track.samples[game.car.trackIndex];
  if(sample&&Math.hypot(sample.p.x-x,sample.p.z-z)<near)return '';
  return t(kind==='road'?'minimap.roadWorks':kind==='cycleway'?'minimap.cycleWorks':'minimap.pathWorks');
}
function drawNzWorks(ctx,x,z,reach,scale,width=2.3){
  if(game.track.nation!=='nz')return;
  const seen=new Set();
  for(let i=Math.floor((x-reach)/TILE);i<=Math.floor((x+reach)/TILE);i++)
    for(let j=Math.floor((z-reach)/TILE);j<=Math.floor((z+reach)/TILE);j++){
      const list=nzWorksNear(i*TILE,j*TILE);
      if(list)for(const s of list)seen.add(s);
    }
  if(!seen.size)return;
  ctx.save();ctx.beginPath();
  for(const s of seen){ctx.moveTo(s.a,s.b);ctx.lineTo(s.u,s.v)}
  ctx.setLineDash([5/scale,3/scale]);ctx.strokeStyle='#ff993e';ctx.lineWidth=width/scale;
  ctx.stroke();ctx.restore();return true;
}
function buildNzWorks(tile){
  const {x0,z0}=tile,segments=nzWorksNear(x0,z0);
  if(!segments)return;
  const pos=[],colors=[],orange=new T.Color(0xff6514),white=new T.Color(0xfff6dd),
    rubber=new T.Color(0x383735),gravel=new T.Color(0xb69b76);
  function quad(a,b,c,d,color){
    pos.push(...a,...b,...c,...a,...c,...d);
    for(let k=0;k<6;k++)colors.push(color.r,color.g,color.b);
  }
  const owns=(x,z)=>x>=x0&&x<x0+TILE&&z>=z0&&z<z0+TILE;
  function cone(x,z){
    if(!owns(x,z))return;
    const y=tileSurfaceHeight(tile,x,z);
    if(y==null)return;
    const point=(i,h,r)=>[x-x0+r*Math.cos(i*Math.PI/4),y+h,z-z0+r*Math.sin(i*Math.PI/4)];
    for(const [lo,hi,r,R,color] of [[-.09,.09,.32,.32,rubber],[.09,.1,.32,.21,rubber],
      [.1,.39,.21,.135,orange],[.39,.56,.135,.09,white],[.56,.82,.09,.025,orange]]){
      for(let i=0;i<8;i++)quad(point(i,lo,r),point(i,hi,R),point(i+1,hi,R),point(i+1,lo,r),color);
    }
  }
  function barrier(x,z,dx,dz){
    if(!owns(x,z))return;
    const y=tileSurfaceHeight(tile,x,z);
    if(y==null)return;
    const point=(u,h,v=0)=>[x-x0+dx*u-dz*v,y+h,z-z0+dz*u+dx*v];
    for(const u of [-.85,.85]){
      for(const v of [-.05,.05])
        quad(point(u-.06,-.18,v),point(u+.06,-.18,v),point(u+.06,1,v),point(u-.06,1,v),rubber);
      quad(point(u,.06,-.38),point(u,.06,.38),point(u,1,.05),point(u,1,-.05),rubber);
    }
    for(let i=0;i<8;i++){
      const u=i*.27-1.16;
      quad(point(u,.58),point(u+.27,.58),point(u+.43,1),point(u+.16,1),i%2?orange:white);
    }
  }
  for(const s of segments){
    // A bridge or tunnel requires its own deck elevation. Show only its map line.
    if(s.way.elevated)continue;
    const width=s.way.kind==='road'?3.2:s.way.kind==='cycleway'?1.6:1.25;
    function edge(d,side){
      const x=s.a+s.dx*d-s.dz*side,z=s.b+s.dz*d+s.dx*side;
      return [x-x0,(tileSurfaceHeight(tile,x,z)??cityGroundHeight(x,z))+.055,z-z0];
    }
    const count=Math.ceil(s.len/1.2),step=s.len/count;
    for(let i=0;i<count;i++){
      const d=i*step,m=d+step/2;
      if(!owns(s.a+s.dx*m,s.b+s.dz*m))continue;
      const strips=Math.ceil(width*2);
      for(let j=0;j<strips;j++){
        const left=width*(2*j/strips-1),right=width*(2*(j+1)/strips-1);
        quad(edge(d,left),edge(d,right),edge(d+step,right),edge(d+step,left),gravel);
      }
    }
    for(let k=Math.ceil(s.station/12);k*12<s.station+s.len;k++){
      const d=k*12-s.station,side=(k%2?1:-1)*(width-.22);
      const x=s.a+s.dx*d-s.dz*side,z=s.b+s.dz*d+s.dx*side;
      if(k%5===0)barrier(x,z,s.dx,s.dz);
      else cone(x,z);
    }
  }
  if(!pos.length)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,asset('mat:pathWorks',()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  mesh.position.set(x0,0,z0);mesh.name='NZ path works';mesh.receiveShadow=true;
  tile.geos.push(geo);tile.meshes.push(mesh);stream.tileRoot.add(mesh);
}

// Inspection link: place the car halfway along the longest straight of a ground worksite.
async function inspectNzWorks(id,view){
  const way=NZ_PATH_WORKS.find(w=>w.id===id&&!w.elevated);
  if(!way||!game.race.canTeleport())return;
  let prev,best=0,target;
  for(const [lon,lat] of way.points){
    const [x,n]=nationGeoToAeqd(lon,lat,NZ_AEQ),z=-n;
    if(prev){
      const dx=x-prev.x,dz=z-prev.z,len=Math.hypot(dx,dz);
      if(len>best){
        best=len;
        target={x:x-dx/2,z:z-dz/2,yaw:Math.atan2(dx,dz)};
      }
    }
    prev={x,z};
  }
  // Allow an adjacent viewpoint on a level shoulder when the mapped line lies on a bank.
  if(target&&view){
    const [x,z]=view.split(',').map(Number);
    if(Number.isFinite(x)&&Number.isFinite(z)&&nzWorksNear(x,z)?.some(s=>{
      const d=clamp((x-s.a)*s.dx+(z-s.b)*s.dz,0,s.len);
      return s.way===way&&Math.hypot(x-s.a-d*s.dx,z-s.b-d*s.dz)<10;
    }))Object.assign(target,{x,z});
  }
  if(target)await nationTeleport(target.x,target.z,null,undefined,undefined,{worksYaw:target.yaw});
}
