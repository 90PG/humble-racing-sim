import { clamp } from '../math.mjs';
// ===== 6-DOF 刚体数学：最小 vec3 / 四元数纯函数 =====
// sim 层保持 Three-free（verify.js 的 headless 沙箱里 window.THREE 只是空壳桩，这里不能用 T.Vector3/T.Quaternion）。
// 约定与 300/320 视觉侧一致：车体系 +x 右 / +y 上 / +z 前；四元数存 [x,y,z,w]，方向 body→world。
// 向量一律 [x,y,z] 数组，避免对象分配（每子步 ~几十次调用）。
const v3=(x=0,y=0,z=0)=>[x,y,z];
const v3Add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const v3Sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const v3Scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const v3Dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const v3Cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const v3Len=a=>Math.hypot(a[0],a[1],a[2]);
const v3Norm=a=>{const l=v3Len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
const qIdent=()=>[0,0,0,1];
// 航向角（绕世界 +y）的四元数：qRot(q,[0,0,1]) = [sin θ,0,cos θ]，与旧模型 car.yaw 语义一致
const qYawA=a=>[0,Math.sin(a*.5),0,Math.cos(a*.5)];
const qConj=q=>[-q[0],-q[1],-q[2],q[3]];
function qMul(a,b){const[ax,ay,az,aw]=a,[bx,by,bz,bw]=b;
  return[aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz]}
function qNorm(q){const l=Math.hypot(q[0],q[1],q[2],q[3])||1;q[0]/=l;q[1]/=l;q[2]/=l;q[3]/=l;return q}
// 旋转作用：v 为本体系向量时返回世界系（body→world）
function qRot(q,v){const[x,y,z,w]=q,vx=v[0],vy=v[1],vz=v[2],
  tx=2*(y*vz-z*vy),ty=2*(z*vx-x*vz),tz=2*(x*vy-y*vx);
  return[vx+w*tx+y*tz-z*ty,vy+w*ty+z*tx-x*tz,vz+w*tz+x*ty-y*tx]}
const qRotInv=(q,v)=>qRot(qConj(q),v); // world→body
// 本体系角速度积分一步：q̇ = ½·q⊗[ω,0]，欧拉 + 归一（240 Hz 下四元数漂移可忽略，归一保底）
function qInteg(q,wb,h){const d=qMul(q,[wb[0]*.5*h,wb[1]*.5*h,wb[2]*.5*h,0]);
  q[0]+=d[0];q[1]+=d[1];q[2]+=d[2];q[3]+=d[3];return qNorm(q)}
// 由姿态取欧拉（物理约定：pitch 机头上正，roll 右侧抬起为正——与 320 旧视觉的 pitch 符号相反，视觉层换装时处理）
function rbAttitude(q){const f=qRot(q,[0,0,1]),r=qRot(q,[1,0,0]),u=qRot(q,[0,1,0]);
  return{yaw:Math.atan2(f[0],f[2]),pitch:Math.asin(clamp(f[1],-1,1)),roll:Math.atan2(r[1],Math.max(.05,u[1]))}}

// 冲量改变刚体速度后立即同步驾驶控制与遥测使用的投影。
export function syncFleetVelocity(c){
  const {q,v,w,contactNormal:n=[0,1,0]}=c.rb;
  const f=qRot(q,[0,0,1]),d=v3Dot(f,n);
  const x=f[0]-n[0]*d,y=f[1]-n[1]*d,z=f[2]-n[2]*d,len=Math.hypot(x,y,z);
  c.speed=len>1e-6?(v[0]*x+v[1]*y+v[2]*z)/len:0;
  const h=v3Norm([f[0],0,f[2]]);
  c.lateral=v[0]*h[2]-v[2]*h[0];
  c.yawRate=qRot(q,w)[1];
  if(c.velocity)c.velocity.set(...v);
}

// 用车顶轴与世界竖直方向的夹角判定翻覆，车顶朝下时也会触发。
function vehicleTipped(rb){return !!rb&&qRot(rb.q,[0,1,0])[1]<Math.cos(.96)}

export { v3Add, v3Sub, v3Scale, v3Dot, v3Cross, v3Len, v3Norm, qYawA, qMul, qRot, qRotInv, qInteg, rbAttitude, vehicleTipped };
