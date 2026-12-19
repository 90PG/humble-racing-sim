import {resolveBodyPair} from './traffic-body.mjs';
import {tailReach} from '../vehicle-dynamics/articulation.mjs';
import { clamp } from '../math.mjs';
import { qRot, v3Cross, v3Dot, qRotInv, v3Scale } from '../physics-world/rigid-body.mjs';
export function bodyOverlap(dx,dz,faX,faZ,haL,haW,fbX,fbZ,hbL,hbW){
  const raX=faZ,raZ=-faX,rbX=fbZ,rbZ=-fbX; // 右法线
  // 箱 k 在轴 u 上的半投影：halfL|f·u| + halfW|r·u|
  const proj=(fx,fz,halfL,halfW,ux,uz)=>halfL*Math.abs(fx*ux+fz*uz)+halfW*Math.abs(fz*ux-fx*uz);
  let bestDepth=Infinity,nx=0,nz=0;
  for(const[ux,uz]of[[faX,faZ],[raX,raZ],[fbX,fbZ],[rbX,rbZ]]){
    const dist=dx*ux+dz*uz,overlap=proj(faX,faZ,haL,haW,ux,uz)+proj(fbX,fbZ,hbL,hbW,ux,uz)-Math.abs(dist);
    if(overlap<=0)return;
    if(overlap<bestDepth){bestDepth=overlap;const s=dist>=0?1:-1;nx=ux*s;nz=uz*s} // n 从 a 指向 b
  }
  return {bestDepth,nx,nz};
}

// A tractor and its semitrailer occupy two independently oriented boxes.
// Use the same footprint for speculative lane checks and fallback impacts.
export function footprintContact(a,b,pad=0){
  const dx=b.x-a.x,dz=b.z-a.z;
  const ra=a.rearLength??a.halfLength??2.25,rb=b.rearLength??b.halfLength??2.25;
  if(dx*dx+dz*dz>(ra+rb+2+pad)**2)return;
  // Split clearance between the bodies. Padding only the mover makes a
  // stopped diagonal trailer obstruct its own departure from a close car.
  const margin=pad*.5;
  function contact(x,y){
    return bodyOverlap(y.x-x.x,y.z-x.z,x.fx,x.fz,(x.halfLength||2.25)+margin,
      (x.halfWidth||.93)+margin,y.fx,y.fz,(y.halfLength||2.25)+margin,(y.halfWidth||.93)+margin);
  }
  return contact(a,b)||(a.trailer&&contact(a.trailer,b))||(b.trailer&&contact(a,b.trailer))||
    (a.trailer&&b.trailer&&contact(a.trailer,b.trailer));
}

// Store motion relative to the lane driver, so steering can recover over time.
export function displaceTraffic(c,x,z,vx,vz){
  const p=c.impact??={x:0,z:0,vx:0,vz:0};
  p.x+=x;p.z+=z;p.vx+=vx;p.vz+=vz;
  c.x+=x;c.z+=z;
  if(c.trailer){
    c.trailer.x+=x;c.trailer.z+=z;c.trailer.px+=x;c.trailer.pz+=z;
  }
}

export function resolveTrafficContacts(car,fx,fz,cars){
  const {rb,position,spec}=car;
  const offset=spec.bodyCenterZ??0;
  for(const other of cars){
    if(Math.abs(other.y-position.y)>1.65)continue;
    const hit=footprintContact({x:position.x+fx*offset,z:position.z+fz*offset,fx,fz,halfLength:spec.bodyLength*.5,
      halfWidth:spec.tw*.5+.15,trailer:car.trailer,rearLength:spec.rig&&tailReach(spec.rig)},other);
    if(!hit)continue;
    const {nx,nz,bestDepth}=hit;
    const share=(spec.mass||1400)/((spec.mass||1400)+(other.mass||1400));
    const push=(bestDepth+.005)*(1-share);
    position.x-=nx*push;position.z-=nz*push;
    rb.p[0]-=nx*push;rb.p[2]-=nz*push;
    const vx=other.fx*other.speed+(other.impact?.vx||0);
    const vz=other.fz*other.speed+(other.impact?.vz||0);
    const approach=Math.max(0,(rb.v[0]-vx)*nx+(rb.v[2]-vz)*nz);
    const impulse=approach*1.08;
    rb.v[0]-=nx*impulse*(1-share);
    rb.v[2]-=nz*impulse*(1-share);
    const shift=(bestDepth+.005)*share;
    displaceTraffic(other,nx*shift,nz*shift,nx*impulse*share,nz*impulse*share);
    if(approach>0){
      car.impactSpeed=Math.max(car.impactSpeed||0,approach);
      other.braking=true;
    }
  }
}

// 冲量含两车转动柔顺项（同 160 障碍碰撞的 effFac 口径），法向回弹 8%、切向库仑 0.35 ——
// 水平面每对每步只解一次。垂直方向由悬挂处理。
function collideCarPair(a,b,bodyContactPoints){
  const A=a.rb,B=b.rb;if(!A||!B)return;
  let dx=b.position.x-a.position.x,dz=b.position.z-a.position.z;
  const haW=a.spec.tw*.5+.15,haL=a.spec.bodyLength*.5,hbW=b.spec.tw*.5+.15,hbL=b.spec.bodyLength*.5;
  if(a.spec.rig||b.spec.rig){
    const extent=(a.spec.rig?tailReach(a.spec.rig):haL)+(b.spec.rig?tailReach(b.spec.rig):hbL)+2;
    if(dx*dx+dz*dz<=extent*extent)return resolveBodyPair(a,b,bodyContactPoints);
    return;
  }
  const offsetA=a.spec.bodyCenterZ??0,offsetB=b.spec.bodyCenterZ??0;
  const reach=haL+hbL+.5+Math.abs(offsetA)+Math.abs(offsetB);
  if(dx*dx+dz*dz>reach*reach)return;
  const faX=Math.sin(a.yaw),faZ=Math.cos(a.yaw),fbX=Math.sin(b.yaw),fbZ=Math.cos(b.yaw);
  // 外挂备胎使碰撞盒后移。先用盒心算重叠量，再把力臂换回车辆原点。
  dx+=fbX*offsetB-faX*offsetA;
  dz+=fbZ*offsetB-faZ*offsetA;
  const hit=bodyOverlap(dx,dz,faX,faZ,haL,haW,fbX,fbZ,hbL,hbW);
  if(!hit)return;
  const {bestDepth,nx,nz}=hit;
  const raX=faZ,raZ=-faX,rbX=fbZ,rbZ=-fbX;
  // 接触点：两箱各自把对方中心 clamp 进自己包络（同 160 的臂长口径），取两世界点平均
  const dax=dx*raX+dz*raZ,daz=dx*faX+dz*faZ,dbx=-dx*rbX-dz*rbZ,dbz=-dx*fbX-dz*fbZ;
  const cx=raX*clamp(dax,-haW,haW)+faX*clamp(daz,-haL,haL)+rbX*clamp(dbx,-hbW,hbW)+fbX*clamp(dbz,-hbL,hbL);
  const cz=raZ*clamp(dax,-haW,haW)+faZ*clamp(daz,-haL,haL)+rbZ*clamp(dbx,-hbW,hbW)+fbZ*clamp(dbz,-hbL,hbL);
  const rcAx=cx*.5+faX*offsetA-(A.p[0]-a.position.x),rcAz=cz*.5+faZ*offsetA-(A.p[2]-a.position.z);
  const rcBx=cx*.5+fbX*offsetB-(B.p[0]-b.position.x),rcBz=cz*.5+fbZ*offsetB-(B.p[2]-b.position.z);
  const rcA=[rcAx,0,rcAz],rcB=[rcBx,0,rcBz];
  // 位置推出（质心与地面点同步平移； car.position 语义=地面点）
  const m1=a.spec.mass,m2=b.spec.mass,invM=1/m1+1/m2,depth=bestDepth;
  const pA=depth*(1/m1)/invM+.008,pB=depth*(1/m2)/invM+.008;
  a.position.x-=nx*pA;a.position.z-=nz*pA;A.p[0]-=nx*pA;A.p[2]-=nz*pA;
  b.position.x+=nx*pB;b.position.z+=nz*pB;B.p[0]+=nx*pB;B.p[2]+=nz*pB;
  // 冲量（法向回弹 8%）：相对速度沿 n 的分量 <0 才有碰撞；两车柔顺项相加
  const wWA=qRot(A.q,A.w),wWB=qRot(B.q,B.w);
  const vAx=A.v[0]+wWA[1]*rcA[2]-wWA[2]*rcA[1],vAz=A.v[2]+wWA[0]*rcA[1]-wWA[1]*rcA[0];
  const vBx=B.v[0]+wWB[1]*rcB[2]-wWB[2]*rcB[1],vBz=B.v[2]+wWB[0]*rcB[1]-wWB[1]*rcB[0];
  const vn=(vBx-vAx)*nx+(vBz-vAz)*nz;
  if(vn>=0)return true;
  const I1=A.I,I2=B.I,n3=[nx,0,nz];
  const effFac=(rc,dir,I)=>{const rx=v3Cross(rc,dir),ir=[rx[0]/I[0],rx[1]/I[1],rx[2]/I[2]],t=v3Cross(ir,rc);return v3Dot(t,dir)};
  const nA=qRotInv(A.q,n3),nB=qRotInv(B.q,n3),rAb=qRotInv(A.q,rcA),rBb=qRotInv(B.q,rcB);
  const jn=-vn*1.08/(invM+effFac(rAb,nA,I1)+effFac(rBb,nB,I2));
  const dv1=jn/m1;A.v[0]-=nx*dv1;A.v[2]-=nz*dv1;
  const aa=v3Scale(v3Cross(rAb,nA),jn);A.w[0]-=aa[0]/I1[0];A.w[1]-=aa[1]/I1[1];A.w[2]-=aa[2]/I1[2];
  const dv2=jn/m2;B.v[0]+=nx*dv2;B.v[2]+=nz*dv2;
  const ab=v3Scale(v3Cross(rBb,nB),jn);B.w[0]+=ab[0]/I2[0];B.w[1]+=ab[1]/I2[1];B.w[2]+=ab[2]/I2[2];
  // 切向摩擦（库仑 0.35，事件性冲量——贴着滑行时法向冲量趋零，切向自然趋零，同 160 注释口径）
  const t3=[-nz,0,nx],tA=qRotInv(A.q,t3),tB=qRotInv(B.q,t3);
  const wWA2=qRot(A.q,A.w),wWB2=qRot(B.q,B.w);
  const vAx2=A.v[0]+wWA2[1]*rcA[2]-wWA2[2]*rcA[1],vAz2=A.v[2]+wWA2[0]*rcA[1]-wWA2[1]*rcA[0];
  const vBx2=B.v[0]+wWB2[1]*rcB[2]-wWB2[2]*rcB[1],vBz2=B.v[2]+wWB2[0]*rcB[1]-wWB2[1]*rcB[0];
  const vt=(vBx2-vAx2)*t3[0]+(vBz2-vAz2)*t3[2];
  const jt=clamp(-vt/(invM+effFac(rAb,tA,I1)+effFac(rBb,tB,I2)),-.35*jn,.35*jn);
  const dt1=jt/m1;A.v[0]-=t3[0]*dt1;A.v[2]-=t3[2]*dt1;
  const ta=v3Scale(v3Cross(rAb,tA),jt);A.w[0]-=ta[0]/I1[0];A.w[1]-=ta[1]/I1[1];A.w[2]-=ta[2]/I1[2];
  const dt2=jt/m2;B.v[0]+=t3[0]*dt2;B.v[2]+=t3[2]*dt2;
  const tb=v3Scale(v3Cross(rBb,tB),jt);B.w[0]+=tb[0]/I2[0];B.w[1]+=tb[1]/I2[1];B.w[2]+=tb[2]/I2[2];
  const imp=-vn;
  if(imp>a.impactSpeed)a.impactSpeed=imp;
  if(imp>b.impactSpeed)b.impactSpeed=imp;
  return true;
}

export { collideCarPair };
