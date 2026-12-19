import { clamp } from '../math.mjs';
import { v3Add, qRot, qRotInv, v3Dot, v3Sub, v3Scale, v3Cross, v3Len } from '../physics-world/rigid-body.mjs';

export function createCollisions(context, { bodyContactPoints }){
  const { roadClear, inLake } = context;
  const obstacles=[],placedZones=[];
  const COLLISION_CELL=8;
  function indexObstacles(){
    const grid=new Map();
    for(const o of obstacles){
      // 同时索引障碍物所在格及其周围可能与车身重叠的格。
      const rx=o.r+3+Math.abs(o.rail?.x||0),rz=o.r+3+Math.abs(o.rail?.z||0);
      for(let x=Math.floor((o.x-rx)/COLLISION_CELL);x<=Math.floor((o.x+rx)/COLLISION_CELL);x++){
        for(let z=Math.floor((o.z-rz)/COLLISION_CELL);z<=Math.floor((o.z+rz)/COLLISION_CELL);z++){
          const key=x*65536+z;
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(o);
        }
      }
    }
    context.track.obstacleGrid=grid;
  }
  // Test the actual lining triangles against the oriented vehicle envelope.
  // Include triangle edges so a wheel-width opening or a portal remains passable.
  function tunnelFaceContact(car,face,body){
    const rb=car.rb,center=v3Add(rb.p,qRot(rb.q,body.center)),half=body.half;
    for(let j=0;j<3;j++){
      if(center[j]<face.lo[j]-body.radius||center[j]>face.hi[j]+body.radius)return;
    }
    const n=qRotInv(rb.q,face.normal);
    const signed=v3Dot(face.normal,v3Sub(center,face.face[0]));
    const reach=v3Dot(half,n.map(Math.abs)),depth=reach-Math.abs(signed);
    if(depth<=0)return;
    const points=face.face.map(p=>qRotInv(rb.q,v3Sub(p,center)));
    const ab=v3Sub(points[1],points[0]),bc=v3Sub(points[2],points[1]);
    const separated=axis=>{
      const r=half[0]*Math.abs(axis[0])+half[1]*Math.abs(axis[1])+half[2]*Math.abs(axis[2]);
      const a=v3Dot(points[0],axis),b=v3Dot(points[1],axis),c=v3Dot(points[2],axis);
      return Math.min(a,b,c)>r||Math.max(a,b,c)<-r;
    };
    for(let j=0;j<3;j++){
      if(points.every(p=>p[j]>half[j])||points.every(p=>p[j]<-half[j]))return;
    }
    for(const [x,y,z] of [ab,bc,v3Sub(points[0],points[2])]){
      if(separated([0,z,-y])||separated([-z,0,x])||separated([y,-x,0]))return;
    }
    const normal=v3Scale(n,signed<0?-1:1),world=qRot(rb.q,normal);
    const shift=depth+.001;
    for(let j=0;j<3;j++)rb.p[j]+=world[j]*shift;
    car.position.x=rb.p[0];car.position.y=rb.p[1]-car.spec.cgHeight;car.position.z=rb.p[2];
    // Midpoint of the supporting edge on a flat impact, corner for an oblique one.
    const arm=body.center.map((c,j)=>c-(Math.abs(normal[j])<.005?0:Math.sign(normal[j])*half[j]));
    const lever=v3Cross(arm,normal);
    const incoming=v3Dot(rb.v,world)+v3Dot(rb.w,lever);
    if(incoming>=0)return;
    const inverseMass=1/car.spec.mass;
    const impulse=-incoming/(inverseMass+lever.reduce((v,x,j)=>v+x*x/rb.I[j],0));
    for(let j=0;j<3;j++){
      rb.v[j]+=world[j]*impulse*inverseMass;
      rb.w[j]+=lever[j]*impulse/rb.I[j];
    }
    if(-incoming>car.impactSpeed){car.impactSpeed=-incoming;car.impactObject=face.label}
  }
  const tunnelBodyBounds=new WeakMap();
  function tunnelBody(spec){
    let bounds=tunnelBodyBounds.get(spec);
    if(!bounds){
      const points=bodyContactPoints(spec);
      const lo=points[0].map((_,j)=>Math.min(...points.map(p=>p[j])));
      const hi=points[0].map((_,j)=>Math.max(...points.map(p=>p[j])));
      const half=hi.map((v,j)=>(v-lo[j])*.5);
      bounds={center:hi.map((v,j)=>(v+lo[j])*.5),half,radius:v3Len(half)};
      tunnelBodyBounds.set(spec,bounds);
    }
    return bounds;
  }
  // 栏杆用中点和半段向量表示。车身坐标系内对车宽、车长和栏杆法线做分离轴测试，
  // 保留整段的连续接触面，擦碰时不会在一串离散圆桩之间反复弹跳。
  function railContact(o,x,z,fx,fz,halfW,halfL,y){
    const h=o.rail,hx=h.x*fz-h.z*fx,hz=h.x*fx+h.z*fz;
    const ex=halfW+Math.abs(hx)+o.r-Math.abs(x),ez=halfL+Math.abs(hz)+o.r-Math.abs(z);
    if(ex<=0||ez<=0)return;
    const len=Math.hypot(hx,hz);
    if(len<1e-6)return;
    let nx=hz/len,nz=-hx/len;
    const d=x*nx+z*nz;
    let depth=halfW*Math.abs(nx)+halfL*Math.abs(nz)+o.r-Math.abs(d);
    if(depth<=0)return;
    if(d>0){nx=-nx;nz=-nz}
    // 正面/平行碰撞选支承边中间，斜撞选角点。端头接触取有限线段上最近的一端。
    let cx=Math.abs(nx)<.005?0:-Math.sign(nx)*halfW;
    let cz=Math.abs(nz)<.005?0:-Math.sign(nz)*halfL;
    const t=clamp(((cx-x)*hx+(cz-z)*hz)/(len*len),-1,1);
    const base=o.y+t*h.y;
    if(y+.9<base||y-.8>base+h.height)return;
    if(ex<depth||ez<depth){
      depth=Math.min(ex,ez);
      nx=ex<ez?-Math.sign(x):0;nz=ex<ez?0:-Math.sign(z);
    }
    cx=clamp(x+t*hx,-halfW,halfW);
    cz=clamp(z+t*hz,-halfL,halfL);
    return {nx,nz,depth,cx,cz};
  }
  function resolveVehicleContacts(car,fx,fz,track=context.track){
    const rb=car.rb;
    if(!rb)return;
    resolvePart(track,car,fx,fz,car.position,car.spec.tw*.5+.15,car.spec.bodyLength*.5,car.spec.bodyCenterZ);
    if(car.trailer){
      // The obstacle index has a three-metre margin. Split the long body
      // into short adjoining sections so neither end can miss a grid cell.
      const t=car.trailer,len=t.halfLength/3;
      for(const d of [-2*len,0,2*len]){
        resolvePart(track,car,t.fx,t.fz,{x:t.x+d*t.fx,z:t.z+d*t.fz},t.halfWidth,len);
      }
    }
  }
  function resolvePart(track,car,fx,fz,center,halfW,halfL,offsetZ=0){
    const rb=car.rb;
    const key=Math.floor(center.x/COLLISION_CELL)*65536+Math.floor(center.z/COLLISION_CELL);
    const nearby=track.obstacleGrid?.get(key);
    if(!nearby)return;
    const q=rb.q,m=car.spec.mass,I=rb.I;
    const fwd=[fx,0,fz],rgt=[fz,0,-fx];
    // 有效质量因子（3D 张量版）：dir 为本体系单位向量，((I⁻¹(rc×dir))×rc)·dir 是接触点绕 dir 方向的转动柔顺项
    const effFac=(rcb,dir)=>{
      const rx=v3Cross(rcb,dir),ir=[rx[0]/I[0],rx[1]/I[1],rx[2]/I[2]],t=v3Cross(ir,rcb);
      return v3Dot(t,dir);
    };
    for(const o of nearby){
      if(o.face){
        if(center===car.position)tunnelFaceContact(car,o,tunnelBody(car.spec));
        continue;
      }
      const dx=o.x-center.x-fx*offsetZ,dz=o.z-center.z-fz*offsetZ;
      // 带高度范围的障碍物（桥面护栏 / 桥墩）：车身所在高度与它不重叠就不碰——桥下的车不被桥上的栏杆挡住，桥上的车不撞桥墩
      if(o.y0!=null&&(car.position.y+.9<o.y0||car.position.y-.8>o.y1))continue;
      // 桥墩的墙顶按桩位处的桥面高度算：纵坡上车在桩前 3 m 就已经比它低不到 0.8 m，会被自己桥的桥墩迎面拦停
      // （实测红岩 7.5% 上桥坡 17.7 m/s 撞停）。车正停在这座桥面的样点上时直接不碰
      if(o.k!=null&&track.samples[car.trackIndex|0]?.deck&&Math.abs((car.trackIndex|0)-o.k)<=6)continue;
      const localX=dx*fz-dz*fx,localZ=dx*fx+dz*fz;
      let nx,nz,depth,cx,cz;
      if(o.rail){
        const hit=railContact(o,localX,localZ,fx,fz,halfW,halfL,car.position.y);
        if(!hit)continue;
        ({nx,nz,depth,cx,cz}=hit);
      }else{
        if(Math.abs(dx)>halfL+o.r+.25||Math.abs(dz)>halfL+o.r+.25)continue;
        cx=clamp(localX,-halfW,halfW);cz=clamp(localZ,-halfL,halfL);
        nx=cx-localX;nz=cz-localZ;
        const distance=Math.hypot(nx,nz);
        if(distance>=o.r)continue;
        depth=o.r-distance;
        if(distance>1e-6){
          nx/=distance;nz/=distance;
        }else{
          const edgeX=halfW-Math.abs(localX),edgeZ=halfL-Math.abs(localZ);
          nx=edgeX<edgeZ?-Math.sign(localX||1):0;
          nz=edgeX<edgeZ?0:-Math.sign(localZ||1);
          depth+=Math.min(edgeX,edgeZ);
        }
      }
      // 位置推出：rb.p（质心）与 car.position（地面点）同步水平平移
      const px=(nx*fz+nz*fx)*(depth+.005),pz=(nz*fz-nx*fx)*(depth+.005);
      car.position.x+=px;car.position.z+=pz;rb.p[0]+=px;rb.p[2]+=pz;
      // 接触点速度取世界系 v+ω×r。碰撞冲量 J 的单位是 N·s，Δv=J/m，Δω=I⁻¹(r×J)。
      cz+=offsetZ;
      const rc=[rgt[0]*cx+fwd[0]*cz+(center.x-car.position.x),0,rgt[2]*cx+fwd[2]*cz+(center.z-car.position.z)],rcb=qRotInv(q,rc);
      let wW=qRot(q,rb.w);
      const vc=v3Add(rb.v,v3Cross(wW,rc));
      const nw=[rgt[0]*nx+fwd[0]*nz,0,rgt[2]*nx+fwd[2]*nz],nb=qRotInv(q,nw);
      const incoming=v3Dot(vc,nw);
      if(incoming>=0)continue;
      const jn=-incoming*1.08/(1/m+effFac(rcb,nb)); // 法向轻微回弹（分离速度为撞入速度的 8%）
      const normalDv=jn/m;
      rb.v[0]+=nw[0]*normalDv;rb.v[1]+=nw[1]*normalDv;rb.v[2]+=nw[2]*normalDv;
      const an=v3Scale(v3Cross(rcb,nb),jn);
      rb.w[0]+=an[0]/I[0];rb.w[1]+=an[1]/I[1];rb.w[2]+=an[2]/I[2];
      // 切向按库仑摩擦 |j_t| ≤ 0.3·|j_n| 跟随：法向冲量是事件性的，持续贴着护栏滑行时法向冲量≈0、切向也≈0，
      // 所以擦碰可以沿护栏滑行（按"每子步切掉固定比例切向速度"写会在持续接触时把车磨停）
      const tw=[rgt[0]*(-nz)+fwd[0]*nx,0,rgt[2]*(-nz)+fwd[2]*nx],tb=qRotInv(q,tw);
      wW=qRot(q,rb.w);
      const vt=v3Dot(v3Add(rb.v,v3Cross(wW,rc)),tw);
      const jt=clamp(-vt/(1/m+effFac(rcb,tb)),-.3*Math.abs(jn),.3*Math.abs(jn));
      const tangentDv=jt/m;
      rb.v[0]+=tw[0]*tangentDv;rb.v[1]+=tw[1]*tangentDv;rb.v[2]+=tw[2]*tangentDv;
      const at=v3Scale(v3Cross(rcb,tb),jt);
      rb.w[0]+=at[0]/I[0];rb.w[1]+=at[1]/I[1];rb.w[2]+=at[2]/I[2];
      if(-incoming>car.impactSpeed){
        car.impactSpeed=-incoming;
        car.impactObject=o.label||'路边障碍物';
      }
    }
  }
  function zoneFree(x,z,r,pad=.35){for(let i=0;i<placedZones.length;i++){const p=placedZones[i],d=p.r+r+pad;if((p.x-x)**2+(p.z-z)**2<d*d)return false}return true}
  function addZone(x,z,r){placedZones.push({x,z,r})}
  function rectPts(origin,ang,lx,lz,w,d){const ca=Math.cos(ang),sa=Math.sin(ang),pts=[],nx=Math.max(2,Math.ceil(w/4)),nz=Math.max(2,Math.ceil(d/4));for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){const px=lx+(ix/nx-.5)*w,pz=lz+(iz/nz-.5)*d;pts.push([origin.x+px*ca+pz*sa,origin.z-px*sa+pz*ca])}return pts}
  function rectClear(origin,ang,lx,lz,w,d,margin=3){const pts=rectPts(origin,ang,lx,lz,w,d);for(const[x,z]of pts)if(!roadClear(x,z,margin)||inLake(x,z)||!zoneFree(x,z,1.2,.4))return false;return true}
  function addRectZone(origin,ang,lx,lz,w,d){const ca=Math.cos(ang),sa=Math.sin(ang),r=Math.min(w,d)*.55,nx=Math.max(1,Math.ceil(w/(r*1.3))),nz=Math.max(1,Math.ceil(d/(r*1.3)));for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){const px=lx+((ix+.5)/nx-.5)*w,pz=lz+((iz+.5)/nz-.5)*d;addZone(origin.x+px*ca+pz*sa,origin.z-px*sa+pz*ca,r)}}

  return { obstacles, placedZones, COLLISION_CELL, indexObstacles, resolveVehicleContacts, zoneFree, addZone, rectClear, addRectZone };
}
